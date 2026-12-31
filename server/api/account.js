import { getPgErrorCode, query } from '../lib/db.js';
import {
  authenticateRequest,
  formatAccountProfile,
  formatDevice,
  hashPassword,
  validateEmail,
  validatePassword,
  validatePhone,
  verifyPassword
} from '../lib/auth.js';
import { handleCors, handleError, readJsonBody, requireMethod, sendJson } from '../lib/http.js';

const DEVICE_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

async function loadDevices(userId) {
  return query(
    `SELECT id, device_name, device_model, device_type, last_used_at, created_at
     FROM public.sessions
     WHERE user_id = $1 AND expires_at > NOW()
     ORDER BY last_used_at DESC, created_at DESC`,
    [userId]
  );
}

async function loadAccountPayload(userId, currentSessionId) {
  const userRows = await query(
    `SELECT id, account_id, uid, username, account_type, server_region,
            email, phone, password_updated_at, marketing_subscribed, targeted_ads
     FROM public.users
     WHERE id = $1
     LIMIT 1`,
    [userId]
  );
  if (!userRows.length) return null;
  const devices = await loadDevices(userId);
  return formatAccountProfile(userRows[0], devices, currentSessionId);
}

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (!requireMethod(req, res, ['GET', 'PATCH', 'POST'])) return;

  try {
    const session = await authenticateRequest(req);
    if (!session) {
      sendJson(res, 401, { code: 'UNAUTHORIZED', error: '登入階段已失效，請重新登入' });
      return;
    }

    const userId = session.row.id;

    if (req.method === 'GET') {
      const devices = await loadDevices(userId);
      sendJson(res, 200, {
        account: formatAccountProfile(session.row, devices, session.sessionId)
      });
      return;
    }

    const body = await readJsonBody(req);
    const action = typeof body.action === 'string' ? body.action.trim() : '';

    if (req.method === 'PATCH') {
      if (action === 'updateEmail') {
        const email = validateEmail(body.email);
        try {
          await query(
            `UPDATE public.users SET email = $1, updated_at = NOW() WHERE id = $2`,
            [email, userId]
          );
        } catch (err) {
          if (getPgErrorCode(err) === '23505') {
            sendJson(res, 409, { code: 'EMAIL_IN_USE', error: '此電子郵件地址已被其他帳號使用' });
            return;
          }
          throw err;
        }
      } else if (action === 'unbindEmail') {
        await query(
          `UPDATE public.users SET email = NULL, updated_at = NOW() WHERE id = $1`,
          [userId]
        );
      } else if (action === 'updatePhone') {
        const phone = validatePhone(body.phone);
        await query(
          `UPDATE public.users SET phone = $1, updated_at = NOW() WHERE id = $2`,
          [phone, userId]
        );
      } else if (action === 'unbindPhone') {
        await query(
          `UPDATE public.users SET phone = NULL, updated_at = NOW() WHERE id = $1`,
          [userId]
        );
      } else if (action === 'updatePassword') {
        const currentPassword = validatePassword(body.currentPassword);
        const newPassword = validatePassword(body.newPassword);
        const pwRows = await query(
          `SELECT password_hash FROM public.users WHERE id = $1 LIMIT 1`,
          [userId]
        );
        const storedHash = pwRows[0] ? pwRows[0].password_hash : null;
        if (!pwRows.length || !verifyPassword(currentPassword, storedHash)) {
          sendJson(res, 401, { code: 'INVALID_CREDENTIALS', error: '目前密碼不正確' });
          return;
        }
        const nextHash = hashPassword(newPassword);
        await query(
          `UPDATE public.users SET password_hash = $1, password_updated_at = NOW(), updated_at = NOW() WHERE id = $2`,
          [nextHash, userId]
        );
      } else if (action === 'updatePreferences') {
        const hasMarketing = typeof body.marketingSubscribed === 'boolean';
        const hasTargeted = typeof body.targetedAds === 'boolean';
        if (!hasMarketing && !hasTargeted) {
          sendJson(res, 400, { code: 'EMPTY_PREFERENCES', error: '未提供可更新的偏好設定' });
          return;
        }
        const nextMarketing = hasMarketing ? body.marketingSubscribed : Boolean(session.row.marketing_subscribed);
        const nextTargeted = hasTargeted ? body.targetedAds : Boolean(session.row.targeted_ads);
        await query(
          `UPDATE public.users
           SET marketing_subscribed = $1, targeted_ads = $2, updated_at = NOW()
           WHERE id = $3`,
          [nextMarketing, nextTargeted, userId]
        );
      } else {
        sendJson(res, 400, { code: 'INVALID_ACTION', error: '不支援的帳號操作' });
        return;
      }

      const account = await loadAccountPayload(userId, session.sessionId);
      sendJson(res, 200, { account });
      return;
    }

    if (action === 'removeDevice') {
      const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : '';
      if (!DEVICE_ID_PATTERN.test(deviceId)) {
        sendJson(res, 400, { code: 'INVALID_DEVICE_ID', error: '裝置識別碼格式錯誤' });
        return;
      }
      const removed = await query(
        `DELETE FROM public.sessions WHERE id = $1 AND user_id = $2 RETURNING id`,
        [deviceId, userId]
      );
      if (!removed.length) {
        sendJson(res, 404, { code: 'DEVICE_NOT_FOUND', error: '找不到指定的裝置工作階段' });
        return;
      }
      const devices = await loadDevices(userId);
      sendJson(res, 200, {
        removed: true,
        revokedCurrent: Boolean(session.sessionId && deviceId === String(session.sessionId)),
        devices: devices.map(d => formatDevice(d, session.sessionId))
      });
      return;
    }

    if (action === 'deleteAccount') {
      if (session.user.accountType === 'test') {
        sendJson(res, 403, { code: 'TEST_ACCOUNT_PROTECTED', error: '開發帳號無法自助註銷' });
        return;
      }
      if (body.confirmText !== '註銷') {
        sendJson(res, 400, { code: 'CONFIRM_REQUIRED', error: '請輸入「註銷」以確認操作' });
        return;
      }
      const password = validatePassword(body.password);
      const pwRows = await query(
        `SELECT password_hash FROM public.users WHERE id = $1 LIMIT 1`,
        [userId]
      );
      const storedHash = pwRows[0] ? pwRows[0].password_hash : null;
      if (!pwRows.length || !verifyPassword(password, storedHash)) {
        sendJson(res, 401, { code: 'INVALID_CREDENTIALS', error: '密碼不正確，無法註銷帳號' });
        return;
      }
      await query(`DELETE FROM public.users WHERE id = $1`, [userId]);
      sendJson(res, 200, { deleted: true });
      return;
    }

    sendJson(res, 400, { code: 'INVALID_ACTION', error: '不支援的帳號操作' });
  } catch (err) {
    handleError(res, err, '帳號操作失敗，請稍後再試');
  }
}
