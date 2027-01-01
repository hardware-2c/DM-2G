import { getPgErrorCode, query } from '../lib/db.js';
import { createSession, formatUser, hashPassword, parseDeviceInfo, validateAccount, validatePassword } from '../lib/auth.js';
import { handleCors, handleError, readJsonBody, requireMethod, sendJson } from '../lib/http.js';

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (!requireMethod(req, res, 'POST')) return;

  try {
    const body = await readJsonBody(req);
    const { username, usernameLower } = validateAccount(body.account);
    const password = validatePassword(body.password);
    const passwordHash = hashPassword(password);

    const rows = await query(
      `INSERT INTO public.users (username, username_lower, password_hash, account_type, server_region)
       VALUES ($1, $2, $3, 'normal', NULL)
       RETURNING id, account_id, uid, username, account_type, is_admin, server_region, server_locked_at, character_created_at, user_data`,
      [username, usernameLower, passwordHash]
    );
    const row = rows[0];
    const { token } = await createSession(row.id, parseDeviceInfo(req, body));

    sendJson(res, 201, {
      token,
      user: formatUser(row)
    });
  } catch (err) {
    if (getPgErrorCode(err) === '23505') {
      sendJson(res, 409, { code: 'ACCOUNT_EXISTS', error: '此帳號已被註冊' });
      return;
    }
    handleError(res, err, '註冊失敗，請稍後再試');
  }
}
