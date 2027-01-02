import { query } from '../lib/db.js';
import { authenticateRequest, formatUser } from '../lib/auth.js';
import { handleCors, handleError, requireMethod, sendJson } from '../lib/http.js';

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (!requireMethod(req, res, 'POST')) return;

  try {
    const session = await authenticateRequest(req);
    if (!session) {
      sendJson(res, 401, { code: 'UNAUTHORIZED', error: '登入階段已失效，請重新登入' });
      return;
    }

    if (!session.user.server) {
      sendJson(res, 409, { code: 'SERVER_REQUIRED', error: '請先選擇伺服器後再進入遊戲' });
      return;
    }

    if (session.user.uid) {
      sendJson(res, 200, { user: session.user, created: false });
      return;
    }

    const updated = await query(
      `UPDATE public.users
       SET uid = public.allocate_server_uid(server_region),
           character_created_at = NOW(),
           updated_at = NOW()
       WHERE id = $1 AND server_region IS NOT NULL AND uid IS NULL
       RETURNING id, account_id, uid, username, account_type, is_admin, server_region, server_locked_at, character_created_at, user_data`,
      [session.row.id]
    );

    if (updated.length) {
      sendJson(res, 200, { user: formatUser(updated[0]), created: true });
      return;
    }

    const currentRows = await query(
      `SELECT id, account_id, uid, username, account_type, is_admin, server_region, server_locked_at, character_created_at, user_data
       FROM public.users
       WHERE id = $1
       LIMIT 1`,
      [session.row.id]
    );
    const current = currentRows[0];
    if (!current || !current.server_region) {
      sendJson(res, 409, { code: 'SERVER_REQUIRED', error: '請先選擇伺服器後再進入遊戲' });
      return;
    }

    sendJson(res, 200, { user: formatUser(current), created: false });
  } catch (err) {
    handleError(res, err, '建立角色失敗，請稍後再試');
  }
}
