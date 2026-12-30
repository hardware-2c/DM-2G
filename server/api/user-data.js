import { query } from '../lib/db.js';
import { authenticateRequest, validateUserDataPatch } from '../lib/auth.js';
import { handleCors, handleError, readJsonBody, requireMethod, sendJson } from '../lib/http.js';

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (!requireMethod(req, res, ['GET', 'PATCH'])) return;

  try {
    const session = await authenticateRequest(req);
    if (!session) {
      sendJson(res, 401, { code: 'UNAUTHORIZED', error: '登入階段已失效，請重新登入' });
      return;
    }

    if (req.method === 'GET') {
      sendJson(res, 200, { userData: session.user.userData });
      return;
    }

    const body = await readJsonBody(req);
    const patchJson = validateUserDataPatch(body);
    const rows = await query(
      `UPDATE public.users
       SET user_data = COALESCE(user_data, '{}'::jsonb) || $1::jsonb,
           updated_at = NOW()
       WHERE id = $2
       RETURNING user_data`,
      [patchJson, session.row.id]
    );
    const userData = rows[0] && rows[0].user_data && typeof rows[0].user_data === 'object'
      ? rows[0].user_data
      : {};
    sendJson(res, 200, { userData });
  } catch (err) {
    handleError(res, err, '儲存用戶資料失敗');
  }
}
