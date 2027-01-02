import { authenticateRequest, getInternalApiBase } from '../lib/auth.js';
import { handleCors, handleError, requireMethod, sendJson } from '../lib/http.js';

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (!requireMethod(req, res, 'GET')) return;

  try {
    const session = await authenticateRequest(req);
    if (!session) {
      sendJson(res, 401, { code: 'UNAUTHORIZED', error: '登入階段已失效，請重新登入' });
      return;
    }
    if (session.row && session.row.is_admin) {
      const internalApiBase = await getInternalApiBase();
      sendJson(res, 200, { user: session.user, internalApiBase });
      return;
    }
    sendJson(res, 200, { user: session.user });
  } catch (err) {
    handleError(res, err, '無法取得帳號狀態');
  }
}
