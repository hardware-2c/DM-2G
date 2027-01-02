import { getPgErrorCode, query } from '../lib/db.js';
import { authenticateRequest, formatUser, NORMAL_SERVERS, TEST_SERVER } from '../lib/auth.js';
import { handleCors, handleError, readJsonBody, requireMethod, sendJson } from '../lib/http.js';

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (!requireMethod(req, res, 'POST')) return;

  try {
    const session = await authenticateRequest(req);
    if (!session) {
      sendJson(res, 401, { code: 'UNAUTHORIZED', error: '登入階段已失效，請重新登入' });
      return;
    }
    if (session.user.accountType === 'test') {
      sendJson(res, 403, {
        code: 'SERVER_LOCKED_DEVELOP',
        error: '測試帳號伺服器固定為 Develop，無法更改',
        server: TEST_SERVER
      });
      return;
    }

    const body = await readJsonBody(req);
    const server = typeof body.server === 'string' ? body.server.trim() : '';
    if (!NORMAL_SERVERS.includes(server)) {
      sendJson(res, 400, { code: 'INVALID_SERVER', error: '無效的伺服器選項' });
      return;
    }

    const updated = await query(
      `UPDATE public.users
       SET server_region = $1, server_locked_at = NOW()
       WHERE id = $2 AND account_type = 'normal' AND server_region IS NULL
       RETURNING id, account_id, uid, username, account_type, is_admin, server_region, server_locked_at, character_created_at, user_data`,
      [server, session.row.id]
    );

    if (!updated.length) {
      const currentRows = await query(
        `SELECT account_type, server_region FROM public.users WHERE id = $1 LIMIT 1`,
        [session.row.id]
      );
      const current = currentRows[0];
      if (current && current.account_type === 'test') {
        sendJson(res, 403, {
          code: 'SERVER_LOCKED_DEVELOP',
          error: '測試帳號伺服器固定為 Develop，無法更改',
          server: TEST_SERVER
        });
        return;
      }
      sendJson(res, 409, {
        code: 'SERVER_ALREADY_LOCKED',
        error: '伺服器選定後無法更改',
        server: current ? current.server_region || '' : session.user.server
      });
      return;
    }

    sendJson(res, 200, { user: formatUser(updated[0]) });
  } catch (err) {
    if (getPgErrorCode(err) === '23514') {
      sendJson(res, 409, { code: 'SERVER_ALREADY_LOCKED', error: '伺服器選定後無法更改' });
      return;
    }
    handleError(res, err, '設定伺服器失敗，請稍後再試');
  }
}
