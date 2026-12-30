import crypto from 'node:crypto';
import { query } from './db.js';
import { HttpError } from './http.js';

export const NORMAL_SERVERS = Object.freeze(['Asia', 'Europe', 'America', 'TW,HK,MO']);
export const TEST_SERVER = 'Develop';
export const SERVER_UID_PREFIX = Object.freeze({
  Develop: 0,
  CN_Official: 1,
  CN_Channel: 5,
  America: 6,
  Europe: 7,
  Asia: 8,
  'TW,HK,MO': 9
});
export const SESSION_TTL_DAYS = 30;
export const ALLOWED_USER_DATA_KEYS = Object.freeze(['settings', 'trainingDone', 'position', 'profile']);
export const MAX_USER_DATA_BYTES = 32768;

const ACCOUNT_PATTERN = /^[A-Za-z0-9_.@+\-\u4e00-\u9fff]{3,64}$/;
const TOKEN_PATTERN = /^[a-f0-9]{64}$/i;
const SCRYPT_KEYLEN = 64;

const DUMMY_PASSWORD_HASH = (() => {
  const salt = '00000000000000000000000000000000';
  const hash = crypto.scryptSync('dm2g-dummy-password', salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt$${salt}$${hash}`;
})();

export function validateAccount(raw) {
  if (typeof raw !== 'string') {
    throw new HttpError(400, 'INVALID_ACCOUNT', '請輸入有效帳號（3 至 64 個字元）');
  }
  const username = raw.trim();
  if (!ACCOUNT_PATTERN.test(username)) {
    throw new HttpError(400, 'INVALID_ACCOUNT', '帳號須為 3 至 64 個字元，僅限中英文、數字及 _.@+-');
  }
  return {
    username,
    usernameLower: username.toLowerCase()
  };
}

export function validatePassword(raw) {
  if (typeof raw !== 'string' || raw.length < 6 || raw.length > 128 || raw.trim().length === 0 || raw.includes('\0')) {
    throw new HttpError(400, 'INVALID_PASSWORD', '密碼須為 6 至 128 個字元，且不可全為空白');
  }
  return raw;
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, storedHash) {
  const candidate = typeof storedHash === 'string' ? storedHash : DUMMY_PASSWORD_HASH;
  const parts = candidate.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    crypto.scryptSync(String(password || ''), '00000000000000000000000000000000', SCRYPT_KEYLEN);
    return false;
  }
  const [, salt, hex] = parts;
  if (!salt || !/^[a-f0-9]+$/i.test(hex)) return false;
  const expected = Buffer.from(hex, 'hex');
  const actual = crypto.scryptSync(typeof password === 'string' ? password : '', salt, expected.length);
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected) && typeof storedHash === 'string';
}

export function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function extractBearerToken(req) {
  const headers = (req && req.headers) || {};
  const header = headers.authorization || headers.Authorization || '';
  if (typeof header !== 'string') return '';
  const match = header.match(/^Bearer\s+([^\s]+)$/i);
  if (!match) return '';
  const token = match[1];
  return TOKEN_PATTERN.test(token) ? token : '';
}

export async function createSession(userId) {
  const token = generateSessionToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
  await query(
    `INSERT INTO public.sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, $3::timestamptz)`,
    [tokenHash, userId, expiresAt]
  );
  return { token, expiresAt };
}

export function formatUid(rawUid) {
  if (rawUid === null || rawUid === undefined) return '';
  const text = String(rawUid).trim();
  if (!text) return '';
  if (/^\d+$/.test(text)) {
    const stripped = text.replace(/^0+/, '');
    return stripped || '';
  }
  return text;
}

export function formatUser(row) {
  const rawData = row && row.user_data;
  const userData = rawData && typeof rawData === 'object' && !Array.isArray(rawData) ? rawData : {};
  const uid = formatUid(row && row.uid);
  return {
    uid,
    characterCreated: Boolean(uid),
    username: row.username,
    accountType: row.account_type,
    server: row.server_region || '',
    serverLocked: Boolean(row.server_region),
    userData
  };
}

export async function authenticateRequest(req) {
  const token = extractBearerToken(req);
  if (!token) return null;
  const tokenHash = hashToken(token);
  const rows = await query(
    `SELECT u.id, u.uid, u.username, u.account_type, u.server_region, u.server_locked_at, u.character_created_at, u.user_data
     FROM public.sessions s
     INNER JOIN public.users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > NOW()
     LIMIT 1`,
    [tokenHash]
  );
  if (!rows.length) return null;
  return {
    tokenHash,
    row: rows[0],
    user: formatUser(rows[0])
  };
}

export function validateUserDataPatch(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'INVALID_USER_DATA', '資料格式錯誤');
  }
  const patch = {};
  for (const [key, value] of Object.entries(body)) {
    if (!ALLOWED_USER_DATA_KEYS.includes(key)) {
      throw new HttpError(400, 'INVALID_USER_DATA_KEY', '包含不允許更新的欄位');
    }
    if (value === undefined) continue;
    patch[key] = value;
  }
  if (Object.keys(patch).length === 0) {
    throw new HttpError(400, 'EMPTY_USER_DATA', '未提供可更新的資料');
  }
  const serialized = JSON.stringify(patch);
  if (Buffer.byteLength(serialized, 'utf8') > MAX_USER_DATA_BYTES) {
    throw new HttpError(413, 'USER_DATA_TOO_LARGE', '資料大小超出上限');
  }
  return serialized;
}
