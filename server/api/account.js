import { getPgErrorCode, query } from '../lib/db.js';
import {
  authenticateRequest,
  EMAIL_RESET_TTL_SECONDS,
  formatAccountProfile,
  formatDevice,
  generateEmailResetCode,
  hashPassword,
  hashResetCode,
  maskEmail,
  normalizeResetCode,
  RESET_COOLDOWN_SECONDS,
  RESET_MAX_ATTEMPTS,
  validateEmail,
  validatePassword,
  validatePhone,
  validateResetIdentifier,
  verifyPassword,
  verifyResetCodeHash
} from '../lib/auth.js';
import { isMailConfigured, sendPasswordResetEmail } from '../lib/mail.js';
import { handleCors, handleError, readJsonBody, requireMethod, sendJson } from '../lib/http.js';

const DEVICE_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;
const UNIFIED_RESET_MESSAGE = '若該帳號存在且已綁定電子郵件，系統已寄出 6 位驗證碼（10 分鐘內有效）；若未綁定信箱，請聯繫管理員取得一次性重設碼。';
const INVALID_RESET_MESSAGE = '帳號或驗證碼無效，或驗證碼已過期';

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

async function findUserByIdentifier(ident) {
  if (ident.type === 'email') {
    const byEmail = await query(
      `SELECT id, username, email, account_type FROM public.users WHERE LOWER(email) = $1 LIMIT 1`,
      [ident.value]
    );
    if (byEmail.length) return byEmail[0];
    const byName = await query(
      `SELECT id, username, email, account_type FROM public.users WHERE username_lower = $1 LIMIT 1`,
      [ident.value]
    );
    return byName[0] || null;
  }
  const byName = await query(
    `SELECT id, username, email, account_type FROM public.users WHERE username_lower = $1 LIMIT 1`,
    [ident.value]
  );
  return byName[0] || null;
}

async function handleRequestPasswordReset(body, res) {
  const ident = validateResetIdentifier(body.account);
  if (!isMailConfigured()) {
    sendJson(res, 503, {
      code: 'MAIL_NOT_CONFIGURED',
      error: '伺服器尚未設定郵件發送服務，暫無法自動寄送驗證碼。如需立即重設密碼，請聯繫管理員取得一次性重設碼。'
    });
    return;
  }

  const user = await findUserByIdentifier(ident);
  if (!user || !user.email) {
    sendJson(res, 200, {
      ok: true,
      sent: true,
      cooldownSeconds: RESET_COOLDOWN_SECONDS,
      expiresIn: EMAIL_RESET_TTL_SECONDS,
      message: UNIFIED_RESET_MESSAGE
    });
    return;
  }

  const recentRows = await query(
    `SELECT created_at
     FROM public.password_reset_codes
     WHERE user_id = $1 AND channel = 'email'
     ORDER BY created_at DESC
     LIMIT 1`,
    [user.id]
  );
  if (recentRows.length && recentRows[0].created_at) {
    const elapsedMs = Date.now() - new Date(recentRows[0].created_at).getTime();
    const cooldownMs = RESET_COOLDOWN_SECONDS * 1000;
    if (Number.isFinite(elapsedMs) && elapsedMs >= 0 && elapsedMs < cooldownMs) {
      const retryAfter = Math.max(1, Math.ceil((cooldownMs - elapsedMs) / 1000));
      sendJson(res, 429, {
        code: 'RESET_COOLDOWN',
        retryAfter,
        error: `驗證碼發送過於頻繁，請於 ${retryAfter} 秒後再試`
      });
      return;
    }
  }

  await query(
    `UPDATE public.password_reset_codes
     SET consumed_at = NOW()
     WHERE user_id = $1 AND consumed_at IS NULL`,
    [user.id]
  );

  const code = generateEmailResetCode();
  const codeHash = hashResetCode(user.id, code);
  const expiresAt = new Date(Date.now() + EMAIL_RESET_TTL_SECONDS * 1000).toISOString();
  const inserted = await query(
    `INSERT INTO public.password_reset_codes (user_id, code_hash, channel, target_hint, max_attempts, expires_at)
     VALUES ($1, $2, 'email', $3, $4, $5::timestamptz)
     RETURNING id`,
    [user.id, codeHash, maskEmail(user.email), RESET_MAX_ATTEMPTS, expiresAt]
  );
  const resetRowId = inserted[0] ? inserted[0].id : '';

  try {
    await sendPasswordResetEmail({
      to: user.email,
      username: user.username,
      code,
      expiresMinutes: Math.round(EMAIL_RESET_TTL_SECONDS / 60)
    });
  } catch (err) {
    if (resetRowId) {
      await query(
        `UPDATE public.password_reset_codes SET consumed_at = NOW() WHERE id = $1`,
        [resetRowId]
      ).catch(() => {});
    }
    throw err;
  }

  sendJson(res, 200, {
    ok: true,
    sent: true,
    cooldownSeconds: RESET_COOLDOWN_SECONDS,
    expiresIn: EMAIL_RESET_TTL_SECONDS,
    message: UNIFIED_RESET_MESSAGE
  });
}

async function handleResetPassword(body, res) {
  const ident = validateResetIdentifier(body.account);
  const normalizedCode = normalizeResetCode(body.code);
  const newPassword = validatePassword(body.newPassword);

  const user = await findUserByIdentifier(ident);
  if (!user) {
    sendJson(res, 400, { code: 'INVALID_RESET_CODE', error: INVALID_RESET_MESSAGE });
    return;
  }

  const codeRows = await query(
    `SELECT id, code_hash, attempts, max_attempts, expires_at
     FROM public.password_reset_codes
     WHERE user_id = $1 AND consumed_at IS NULL AND expires_at > NOW()
     ORDER BY created_at DESC
     LIMIT 1`,
    [user.id]
  );
  const record = codeRows[0];
  if (!record || Number(record.attempts) >= Number(record.max_attempts || RESET_MAX_ATTEMPTS)) {
    sendJson(res, 400, { code: 'INVALID_RESET_CODE', error: INVALID_RESET_MESSAGE });
    return;
  }

  const ok = verifyResetCodeHash(user.id, normalizedCode, record.code_hash);
  if (!ok) {
    const nextAttempts = Number(record.attempts || 0) + 1;
    const maxAttempts = Number(record.max_attempts || RESET_MAX_ATTEMPTS);
    if (nextAttempts >= maxAttempts) {
      await query(
        `UPDATE public.password_reset_codes SET attempts = $1, consumed_at = NOW() WHERE id = $2`,
        [nextAttempts, record.id]
      );
    } else {
      await query(
        `UPDATE public.password_reset_codes SET attempts = $1 WHERE id = $2`,
        [nextAttempts, record.id]
      );
    }
    sendJson(res, 400, { code: 'INVALID_RESET_CODE', error: INVALID_RESET_MESSAGE });
    return;
  }

  const consumed = await query(
    `UPDATE public.password_reset_codes
     SET consumed_at = NOW()
     WHERE id = $1 AND consumed_at IS NULL AND expires_at > NOW() AND attempts < max_attempts
     RETURNING id`,
    [record.id]
  );
  if (!consumed.length) {
    sendJson(res, 400, { code: 'INVALID_RESET_CODE', error: INVALID_RESET_MESSAGE });
    return;
  }

  const nextHash = hashPassword(newPassword);
  await query(
    `UPDATE public.users SET password_hash = $1, password_updated_at = NOW(), updated_at = NOW() WHERE id = $2`,
    [nextHash, user.id]
  );
  await query(`DELETE FROM public.sessions WHERE user_id = $1`, [user.id]);
  await query(`DELETE FROM public.portal_tickets WHERE user_id = $1`, [user.id]);

  sendJson(res, 200, {
    ok: true,
    reset: true,
    message: '密碼已重設，請使用新密碼登入'
  });
}

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (!requireMethod(req, res, ['GET', 'PATCH', 'POST'])) return;

  try {
    let body = null;
    let action = '';
    if (req.method === 'POST') {
      body = await readJsonBody(req);
      action = typeof body.action === 'string' ? body.action.trim() : '';
      if (action === 'requestPasswordReset') {
        await handleRequestPasswordReset(body, res);
        return;
      }
      if (action === 'resetPassword') {
        await handleResetPassword(body, res);
        return;
      }
    }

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

    if (body === null) {
      body = await readJsonBody(req);
      action = typeof body.action === 'string' ? body.action.trim() : '';
    }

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
