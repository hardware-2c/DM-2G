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
  } catch {
    sendJson(res, 503, {
      ok: false,
      database: 'neon',
      error: '資料庫連線異常'
    });
  }
}
