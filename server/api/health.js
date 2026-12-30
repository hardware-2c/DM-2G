import { query } from '../lib/db.js';
import { handleCors, requireMethod, sendJson } from '../lib/http.js';

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (!requireMethod(req, res, 'GET')) return;

  const start = Date.now();
  try {
    await query('SELECT 1 AS ok');
    sendJson(res, 200, {
      ok: true,
      database: 'neon',
      latencyMs: Date.now() - start
    });
  } catch (err) {
    if (err && err.code === 'DB_NOT_CONFIGURED') {
      sendJson(res, 503, {
        ok: false,
        database: 'neon',
        code: 'DB_NOT_CONFIGURED',
        error: '資料庫尚未設定'
      });
      return;
    }
    sendJson(res, 503, {
      ok: false,
      database: 'neon',
      code: 'DB_UNREACHABLE',
      error: '資料庫連線異常'
    });
  }
}
