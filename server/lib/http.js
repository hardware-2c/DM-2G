export class HttpError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Key');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  res.setHeader('Cache-Control', 'no-store');
}

export function sendJson(res, status, payload) {
  setCorsHeaders(res);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export function handleCors(req, res) {
  if (req && req.method === 'OPTIONS') {
    setCorsHeaders(res);
    res.statusCode = 204;
    res.end();
    return true;
  }
  return false;
}

export function requireMethod(req, res, allowed) {
  const methods = Array.isArray(allowed) ? allowed : [allowed];
  if (!methods.includes(req && req.method)) {
    sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: '不支援的請求方法' });
    return false;
  }
  return true;
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export async function readJsonBody(req, maxBytes = 65536) {
  if (req && req.body !== undefined) {
    if (req.body === null || req.body === '') return {};
    if (Buffer.isBuffer(req.body)) {
      if (req.body.length === 0) return {};
      if (req.body.length > maxBytes) {
        throw new HttpError(413, 'PAYLOAD_TOO_LARGE', '請求內容過大');
      }
      return parseJsonObject(req.body.toString('utf8'));
    }
    if (typeof req.body === 'string') {
      if (!req.body.trim()) return {};
      if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
        throw new HttpError(413, 'PAYLOAD_TOO_LARGE', '請求內容過大');
      }
      return parseJsonObject(req.body);
    }
    if (isPlainObject(req.body)) {
      if (Buffer.byteLength(JSON.stringify(req.body), 'utf8') > maxBytes) {
        throw new HttpError(413, 'PAYLOAD_TOO_LARGE', '請求內容過大');
      }
      return req.body;
    }
    throw new HttpError(400, 'INVALID_JSON', '請求內容格式錯誤');
  }

  if (!req || typeof req.on !== 'function') return {};

  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
    total += buf.length;
    if (total > maxBytes) {
      throw new HttpError(413, 'PAYLOAD_TOO_LARGE', '請求內容過大');
    }
    chunks.push(buf);
  }
  if (total === 0) return {};
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return {};
  return parseJsonObject(raw);
}

function parseJsonObject(raw) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'INVALID_JSON', '請求內容格式錯誤');
  }
  if (!isPlainObject(parsed)) {
    throw new HttpError(400, 'INVALID_JSON', '請求內容格式錯誤');
  }
  return parsed;
}

export function handleError(res, err, fallbackMessage = '伺服器暫時無法處理請求') {
  if (err instanceof HttpError) {
    sendJson(res, err.status, { code: err.code, error: err.message, ...err.extra });
    return;
  }
  if (err && err.code === 'DB_NOT_CONFIGURED') {
    sendJson(res, 503, { code: 'DB_NOT_CONFIGURED', error: '資料庫尚未設定' });
    return;
  }
  sendJson(res, 500, { code: 'INTERNAL_ERROR', error: fallbackMessage });
}
