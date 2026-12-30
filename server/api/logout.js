import { query } from '../lib/db.js';
import { extractBearerToken, hashToken } from '../lib/auth.js';
import { handleCors, handleError, requireMethod, sendJson } from '../lib/http.js';

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (!requireMethod(req, res, 'POST')) return;

  try {
    const token = extractBearerToken(req);
    if (token) {
      await query('DELETE FROM public.sessions WHERE token_hash = $1', [hashToken(token)]);
    }
    sendJson(res, 200, { ok: true });
  } catch (err) {
    handleError(res, err, '登出處理失敗');
  }
}
