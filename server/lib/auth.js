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
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_ALLOWED_PATTERN = /^\+?[0-9\s\-()]{6,24}$/;
const TOKEN_PATTERN = /^[a-f0-9]{64}$/i;
const DEVICE_TYPES = new Set(['desktop', 'ios', 'android', 'wechat', 'web']);
const SCRYPT_KEYLEN = 64;

const DUMMY_PASSWORD_HASH = (() => {
  const salt = '00000000000000000000000000000000';
  const hash = crypto.scryptSync('dm2g-dummy-password', salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt$${salt}$${hash}`;
})();

function safeDecode(value) {
  const text = String(value || '');
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

function cleanText(value, maxLen = 80) {
  return safeDecode(value).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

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

export function validateEmail(raw) {
  if (typeof raw !== 'string') {
    throw new HttpError(400, 'INVALID_EMAIL', '請輸入有效的電子郵件地址');
  }
  const email = raw.trim().toLowerCase();
  if (email.length < 5 || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new HttpError(400, 'INVALID_EMAIL', '請輸入有效的電子郵件地址');
  }
  return email;
}

export function validatePhone(raw) {
  if (typeof raw !== 'string') {
    throw new HttpError(400, 'INVALID_PHONE', '請輸入有效的手機號碼');
  }
  const trimmed = raw.trim();
  if (!PHONE_ALLOWED_PATTERN.test(trimmed)) {
    throw new HttpError(400, 'INVALID_PHONE', '手機號碼格式錯誤（需為 6 至 15 位數字）');
  }
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 6 || digits.length > 15) {
    throw new HttpError(400, 'INVALID_PHONE', '手機號碼格式錯誤（需為 6 至 15 位數字）');
  }
  return hasPlus ? `+${digits}` : digits;
}

export function maskUsername(name) {
  const chars = Array.from(String(name || '').trim());
  if (!chars.length) return '';
  if (chars.length === 1) return chars[0];
  if (chars.length === 2) return `${chars[0]}*`;
  if (chars.length <= 4) return `${chars[0]}${'*'.repeat(chars.length - 2)}${chars[chars.length - 1]}`;
  return `${chars[0]}****${chars.slice(-2).join('')}`;
}

export function maskEmail(email) {
  const text = String(email || '').trim();
  if (!text) return '';
  const at = text.indexOf('@');
  if (at <= 0) return '****';
  const local = Array.from(text.slice(0, at));
  const domain = text.slice(at);
  if (local.length <= 2) return `${local[0]}****${domain}`;
  if (local.length <= 4) return `${local[0]}****${local[local.length - 1]}${domain}`;
  return `${local.slice(0, 2).join('')}****${local.slice(-2).join('')}${domain}`;
}

export function maskPhone(phone) {
  const text = String(phone || '').trim();
  if (!text) return '';
  const hasPlus = text.startsWith('+');
  const digits = text.replace(/\D/g, '');
  if (digits.length <= 3) return `${hasPlus ? '+' : ''}${digits}`;
  if (digits.length < 6) return `${hasPlus ? '+' : ''}${digits.slice(0, 2)}****${digits.slice(-1)}`;
  return `${hasPlus ? '+' : ''}${digits.slice(0, 3)}****${digits.slice(-2)}`;
}

export function parseDeviceInfo(req, body) {
  const input = body && body.device && typeof body.device === 'object' && !Array.isArray(body.device)
    ? body.device
    : null;
  if (input) {
    const rawType = cleanText(input.type || input.deviceType || '', 20).toLowerCase();
    const rawName = cleanText(input.name || input.deviceName || input.brand || '', 64);
    const rawModel = cleanText(input.model || input.deviceModel || '', 80);
    const rawPlatform = cleanText(input.platform || '', 24).toLowerCase();
    let deviceType = DEVICE_TYPES.has(rawType) ? rawType : '';
    if (!deviceType) {
      if (rawPlatform === 'ios' || /iphone|ipad/i.test(rawModel)) deviceType = 'ios';
      else if (rawPlatform === 'android') deviceType = 'android';
      else if (rawPlatform === 'mac' || rawPlatform === 'windows' || rawPlatform === 'devtools') deviceType = 'desktop';
      else if (rawPlatform === 'wechat') deviceType = 'wechat';
      else deviceType = 'web';
    }
    return {
      deviceName: rawName || rawModel || 'DM-2G 裝置',
      deviceModel: rawModel || cleanText(input.system || '', 80),
      deviceType
    };
  }

  const headers = (req && req.headers) || {};
  const ua = cleanText(headers['user-agent'] || headers['User-Agent'] || '', 240);
  if (!ua) {
    return { deviceName: '網頁瀏覽器', deviceModel: '', deviceType: 'web' };
  }
  const lower = ua.toLowerCase();
  if (/micromessenger/i.test(ua)) {
    const isIos = /iphone|ipad|ipod/i.test(ua);
    const isAndroid = /android/i.test(ua);
    return {
      deviceName: '微信內建瀏覽器',
      deviceModel: isIos ? 'iOS WeChat' : isAndroid ? 'Android WeChat' : 'WeChat WebView',
      deviceType: isIos ? 'ios' : isAndroid ? 'android' : 'wechat'
    };
  }
  if (/iphone/i.test(ua)) {
    return { deviceName: 'iPhone', deviceModel: 'iOS Safari / 瀏覽器', deviceType: 'ios' };
  }
  if (/ipad/i.test(ua)) {
    return { deviceName: 'iPad', deviceModel: 'iPadOS 瀏覽器', deviceType: 'ios' };
  }
  if (/android/i.test(ua)) {
    return { deviceName: 'Android 裝置', deviceModel: 'Android 瀏覽器', deviceType: 'android' };
  }
  if (lower.includes('macintosh') || lower.includes('mac os x')) {
    return { deviceName: 'Mac 電腦', deviceModel: 'macOS 瀏覽器', deviceType: 'desktop' };
  }
  if (lower.includes('windows')) {
    return { deviceName: 'Windows 電腦', deviceModel: 'Windows 瀏覽器', deviceType: 'desktop' };
  }
  return { deviceName: '網頁瀏覽器', deviceModel: '', deviceType: 'web' };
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

export async function createSession(userId, deviceInfo = {}) {
  const token = generateSessionToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const deviceName = cleanText(deviceInfo.deviceName || '網頁瀏覽器', 64) || '網頁瀏覽器';
  const deviceModel = cleanText(deviceInfo.deviceModel || '', 80);
  const rawType = cleanText(deviceInfo.deviceType || 'web', 20).toLowerCase();
  const deviceType = DEVICE_TYPES.has(rawType) ? rawType : 'web';
  const rows = await query(
    `INSERT INTO public.sessions (token_hash, user_id, device_name, device_model, device_type, last_used_at, expires_at)
     VALUES ($1, $2, $3, $4, $5, NOW(), $6::timestamptz)
     RETURNING id`,
    [tokenHash, userId, deviceName, deviceModel, deviceType, expiresAt]
  );
  return {
    id: rows && rows[0] ? rows[0].id || '' : '',
    token,
    expiresAt
  };
}

const INTERNAL_API_HOSTNAME_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
const IPV4_PATTERN = /^\d{1,3}(?:\.\d{1,3}){3}$/;

export function formatNineDigitId(rawValue) {
  if (rawValue === null || rawValue === undefined) return '';
  const text = String(rawValue).trim();
  if (!text) return '';
  if (/^\d+$/.test(text)) {
    const stripped = text.replace(/^0+/, '');
    if (!stripped) return '';
    return stripped.length >= 9 ? stripped : stripped.padStart(9, '0');
  }
  return text;
}

export function formatAccountId(rawAccountId) {
  return formatNineDigitId(rawAccountId);
}

export function formatUid(rawUid) {
  return formatNineDigitId(rawUid);
}

export function normalizeInternalApiBase(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 255 || /\s/.test(trimmed)) return '';
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return '';
  }
  if (parsed.protocol !== 'https:') return '';
  if (parsed.username || parsed.password) return '';
  if ((parsed.pathname && parsed.pathname !== '/') || parsed.search || parsed.hash) return '';
  const host = String(parsed.hostname || '').toLowerCase();
  if (!host || host === 'localhost' || IPV4_PATTERN.test(host) || host.includes(':')) return '';
  if (!INTERNAL_API_HOSTNAME_PATTERN.test(host)) return '';
  return parsed.origin.toLowerCase();
}

export function validateInternalApiBase(raw) {
  if (raw === null || raw === undefined) return '';
  if (typeof raw !== 'string') {
    throw new HttpError(400, 'INVALID_INTERNAL_API_BASE', '內測伺服器網址須為有效的 HTTPS 網域（不可含路徑、查詢參數或帳密）');
  }
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const normalized = normalizeInternalApiBase(trimmed);
  if (!normalized) {
    throw new HttpError(400, 'INVALID_INTERNAL_API_BASE', '內測伺服器網址須為有效的 HTTPS 網域（不可含路徑、查詢參數或帳密）');
  }
  return normalized;
}

export async function getInternalApiBaseConfig() {
  const envValue = normalizeInternalApiBase(process.env.INTERNAL_API_BASE || '');
  let dbValue = '';
  try {
    const rows = await query(`SELECT internal_api_base FROM public.cms_meta WHERE id = 1 LIMIT 1`);
    dbValue = normalizeInternalApiBase(rows && rows[0] ? rows[0].internal_api_base : '');
  } catch {
    dbValue = '';
  }
  const effective = dbValue || envValue;
  const source = dbValue ? 'db' : (envValue ? 'env' : 'none');
  return {
    dbValue,
    envValue,
    effective,
    source
  };
}

export async function getInternalApiBase() {
  const cfg = await getInternalApiBaseConfig();
  return cfg.effective;
}

export function formatUser(row) {
  const rawData = row && row.user_data;
  const userData = rawData && typeof rawData === 'object' && !Array.isArray(rawData) ? rawData : {};
  const uid = formatUid(row && row.uid);
  return {
    uid,
    accountId: formatAccountId(row && row.account_id),
    characterCreated: Boolean(uid),
    username: row.username,
    accountType: row.account_type,
    isAdmin: Boolean(row && row.is_admin),
    server: row.server_region || '',
    serverLocked: Boolean(row.server_region),
    userData
  };
}

export function formatDevice(row, currentSessionId) {
  return {
    id: String(row.id || ''),
    deviceName: cleanText(row.device_name || '未知裝置', 64) || '未知裝置',
    deviceModel: cleanText(row.device_model || '', 80),
    deviceType: DEVICE_TYPES.has(row.device_type) ? row.device_type : 'web',
    lastUsedAt: row.last_used_at ? new Date(row.last_used_at).toISOString() : '',
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : '',
    isCurrent: Boolean(currentSessionId && String(row.id) === String(currentSessionId))
  };
}

export function formatAccountProfile(row, devices = [], currentSessionId = '') {
  const hasEmail = Boolean(row && row.email);
  const hasPhone = Boolean(row && row.phone);
  return {
    accountId: formatAccountId(row && row.account_id),
    uid: formatUid(row && row.uid),
    server: row && row.server_region ? row.server_region : '',
    accountType: row && row.account_type === 'test' ? 'test' : 'normal',
    username: row ? row.username : '',
    usernameMasked: maskUsername(row ? row.username : ''),
    emailMasked: hasEmail ? maskEmail(row.email) : '',
    hasEmail,
    phoneMasked: hasPhone ? maskPhone(row.phone) : '',
    hasPhone,
    passwordUpdatedAt: row && row.password_updated_at
      ? new Date(row.password_updated_at).toISOString()
      : '',
    preferences: {
      marketingSubscribed: Boolean(row && row.marketing_subscribed),
      targetedAds: Boolean(row && row.targeted_ads)
    },
    devices: Array.isArray(devices) ? devices.map(d => formatDevice(d, currentSessionId)) : []
  };
}

export async function authenticateRequest(req) {
  const token = extractBearerToken(req);
  if (!token) return null;
  const tokenHash = hashToken(token);
  const rows = await query(
    `SELECT s.id AS session_id, u.id, u.account_id, u.uid, u.username, u.account_type, u.is_admin, u.server_region,
            u.server_locked_at, u.character_created_at, u.user_data, u.email, u.phone,
            u.password_updated_at, u.marketing_subscribed, u.targeted_ads
     FROM public.sessions s
     INNER JOIN public.users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > NOW()
     LIMIT 1`,
    [tokenHash]
  );
  if (!rows.length) return null;
  return {
    sessionId: rows[0].session_id || '',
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

export const EMAIL_RESET_TTL_SECONDS = 600;
export const ADMIN_RESET_TTL_SECONDS = 900;
export const RESET_COOLDOWN_SECONDS = 60;
export const RESET_MAX_ATTEMPTS = 5;

const ADMIN_RESET_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const RESET_CODE_PATTERN = /^(\d{6}|[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8})$/;
const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/i;

export function validateResetIdentifier(raw) {
  if (typeof raw !== 'string') {
    throw new HttpError(400, 'INVALID_ACCOUNT', '請輸入帳號名稱或已綁定的電子郵件');
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new HttpError(400, 'INVALID_ACCOUNT', '請輸入帳號名稱或已綁定的電子郵件');
  }
  if (trimmed.includes('@')) {
    return { type: 'email', value: validateEmail(trimmed) };
  }
  const { username, usernameLower } = validateAccount(trimmed);
  return { type: 'username', value: usernameLower, username };
}

export function normalizeResetCode(raw) {
  if (typeof raw !== 'string') {
    throw new HttpError(400, 'INVALID_RESET_CODE', '請輸入 6 位驗證碼或 8 碼一次性重設碼');
  }
  const normalized = raw.replace(/[\s-]+/g, '').toUpperCase();
  if (!RESET_CODE_PATTERN.test(normalized)) {
    throw new HttpError(400, 'INVALID_RESET_CODE', '驗證碼格式錯誤（須為 6 位數字或 8 碼重設碼）');
  }
  return normalized;
}

export function generateEmailResetCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

export function generateAdminResetCode() {
  let raw = '';
  for (let i = 0; i < 8; i++) {
    raw += ADMIN_RESET_ALPHABET[crypto.randomInt(0, ADMIN_RESET_ALPHABET.length)];
  }
  return {
    raw,
    formatted: `${raw.slice(0, 4)}-${raw.slice(4)}`
  };
}

export function hashResetCode(userId, normalizedCode) {
  return crypto
    .createHash('sha256')
    .update(`dm2g-reset:${String(userId)}:${String(normalizedCode)}`, 'utf8')
    .digest('hex');
}

export function verifyResetCodeHash(userId, normalizedCode, storedHash) {
  if (typeof storedHash !== 'string' || !SHA256_HEX_PATTERN.test(storedHash)) {
    return false;
  }
  const actual = Buffer.from(hashResetCode(userId, normalizedCode), 'hex');
  const expected = Buffer.from(storedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}
