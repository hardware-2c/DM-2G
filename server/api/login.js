import { query } from '../lib/db.js';
import {
  createSession,
  formatUser,
  getInternalApiBase,
  parseDeviceInfo,
  validatePassword,
  validateResetIdentifier,
  verifyPassword
} from '../lib/auth.js';
import { handleCors, handleError, readJsonBody, requireMethod, sendJson } from '../lib/http.js';

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (!requireMethod(req, res, 'POST')) return;

  try {
    const body = await readJsonBody(req);
    const ident = validateResetIdentifier(body.account);
    const password = validatePassword(body.password);

    let rows = await query(
      `SELECT id, account_id, uid, username, password_hash, account_type, is_admin, server_region, server_locked_at, character_created_at, user_data
       FROM public.users
       WHERE username_lower = $1
       LIMIT 1`,
      [ident.value]
    );
    if (!rows.length && ident.type === 'email') {
      rows = await query(
        `SELECT id, account_id, uid, username, password_hash, account_type, is_admin, server_region, server_locked_at, character_created_at, user_data
         FROM public.users
         WHERE LOWER(email) = $1
         LIMIT 1`,
        [ident.value]
      );
    }

    const row = rows[0];
    const ok = verifyPassword(password, row ? row.password_hash : null);
    if (!row || !ok) {
      sendJson(res, 401, { code: 'INVALID_CREDENTIALS', error: '帳號或密碼錯誤' });
      return;
    }

    const { token } = await createSession(row.id, parseDeviceInfo(req, body));
    if (row.is_admin) {
      const internalApiBase = await getInternalApiBase();
      sendJson(res, 200, {
        token,
        user: formatUser(row),
        internalApiBase
      });
      return;
    }
    sendJson(res, 200, {
      token,
      user: formatUser(row)
    });
  } catch (err) {
    handleError(res, err, '登入失敗，請稍後再試');
  }
}
