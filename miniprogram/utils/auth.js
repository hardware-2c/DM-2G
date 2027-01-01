const PROD_API_BASE = 'https://dm-2g.vercel.app';
const DEVELOP_PREVIEW_API_BASE = 'https://dm-2g-git-develop-rimuru0417tempest-9362.vercel.app';
// 開發與測試階段暫連 develop (Preview)，待全部功能完成並合入 main 後改回 PROD_API_BASE。
const DEFAULT_API_BASE = DEVELOP_PREVIEW_API_BASE;
const API_BASE_KEY = 'dm2g_api_base';
const SESSION_KEY = 'dm2g_session';
const LEGACY_LOGIN_KEY = 'dm2g_logged_in';

const SERVER_OPTIONS = [
  { id: 'Asia', key: 'server_Asia' },
  { id: 'Europe', key: 'server_Europe' },
  { id: 'America', key: 'server_America' },
  { id: 'TW,HK,MO', key: 'server_TW_HK_MO' }
];

function isValidApiUrl(url) {
  return typeof url === 'string' && /^https:\/\/[^\s/]+/i.test(url.trim());
}

function getApiBaseUrl() {
  try {
    if (typeof wx !== 'undefined' && wx.getStorageSync) {
      const saved = wx.getStorageSync(API_BASE_KEY);
      if (isValidApiUrl(saved)) return saved.trim().replace(/\/+$/, '');
    }
  } catch (e) {
    // ignore storage errors
  }
  return DEFAULT_API_BASE;
}

function setApiBaseUrl(url) {
  if (typeof wx === 'undefined') return;
  if (!url && wx.removeStorageSync) {
    wx.removeStorageSync(API_BASE_KEY);
    return;
  }
  if (!isValidApiUrl(url)) {
    throw new Error('API 位址必須為有效的 HTTPS 網址');
  }
  if (wx.setStorageSync) {
    wx.setStorageSync(API_BASE_KEY, url.trim().replace(/\/+$/, ''));
  }
}

function syncGlobalUser(user) {
  try {
    if (typeof getApp === 'function') {
      const app = getApp();
      if (app && app.globalData) app.globalData.user = user || null;
    }
  } catch (e) {
    // ignore when app instance is not ready
  }
}

function clearSession() {
  try {
    if (typeof wx !== 'undefined' && wx.removeStorageSync) {
      wx.removeStorageSync(SESSION_KEY);
      wx.removeStorageSync(LEGACY_LOGIN_KEY);
    }
  } catch (e) {
    // ignore storage errors
  }
  syncGlobalUser(null);
}

function getStoredSession() {
  try {
    if (typeof wx === 'undefined' || !wx.getStorageSync) return null;
    if (wx.removeStorageSync && wx.getStorageSync(LEGACY_LOGIN_KEY)) {
      wx.removeStorageSync(LEGACY_LOGIN_KEY);
    }
    const raw = wx.getStorageSync(SESSION_KEY);
    if (!raw || typeof raw !== 'object') return null;
    if (typeof raw.token !== 'string' || !raw.token || !raw.user || typeof raw.user !== 'object') {
      return null;
    }
    syncGlobalUser(raw.user);
    return { token: raw.token, user: raw.user };
  } catch (e) {
    return null;
  }
}

function saveSession(token, user) {
  try {
    if (typeof wx !== 'undefined' && wx.setStorageSync) {
      wx.setStorageSync(SESSION_KEY, { token, user });
    }
    if (typeof wx !== 'undefined' && wx.removeStorageSync) {
      wx.removeStorageSync(LEGACY_LOGIN_KEY);
    }
  } catch (e) {
    // ignore storage errors
  }
  syncGlobalUser(user);
  return { token, user };
}

function makeError(message, { status = 0, code = 'NETWORK_ERROR', server = '', retryAfter = 0 } = {}) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  if (server) err.server = server;
  if (retryAfter) err.retryAfter = retryAfter;
  return err;
}

function request(path, { method = 'GET', data, token } = {}) {
  if (typeof wx === 'undefined' || typeof wx.request !== 'function') {
    return Promise.reject(makeError('目前環境不支援網路請求', { code: 'REQUEST_UNAVAILABLE' }));
  }
  const header = { 'Content-Type': 'application/json' };
  if (token) header.Authorization = `Bearer ${token}`;

  return new Promise((resolve, reject) => {
    wx.request({
      url: `${getApiBaseUrl()}${path}`,
      method,
      data,
      header,
      timeout: 15000,
      success(res) {
        const status = Number(res && res.statusCode) || 0;
        const payload = res && res.data && typeof res.data === 'object' ? res.data : {};
        if (status >= 200 && status < 300) {
          resolve(payload);
          return;
        }
        reject(makeError(payload.error || '伺服器暫時無法處理請求', {
          status,
          code: payload.code || 'HTTP_ERROR',
          server: typeof payload.server === 'string' ? payload.server : '',
          retryAfter: Number(payload.retryAfter) || 0
        }));
      },
      fail() {
        reject(makeError('無法連線至伺服器，請檢查網路後再試', { code: 'NETWORK_ERROR' }));
      }
    });
  });
}

function getClientDeviceInfo() {
  try {
    if (typeof wx === 'undefined') return undefined;
    const info = typeof wx.getDeviceInfo === 'function'
      ? wx.getDeviceInfo()
      : (typeof wx.getSystemInfoSync === 'function' ? wx.getSystemInfoSync() : null);
    if (!info || typeof info !== 'object') return undefined;
    const brand = typeof info.brand === 'string' ? info.brand.trim() : '';
    const model = typeof info.model === 'string' ? info.model.trim() : '';
    const platform = typeof info.platform === 'string' ? info.platform.trim() : '';
    const system = typeof info.system === 'string' ? info.system.trim() : '';
    const name = brand && model && model.toLowerCase().indexOf(brand.toLowerCase()) === -1
      ? `${brand} ${model}`
      : (model || brand || 'WeChat');
    return { name, model: model || system, platform, system };
  } catch (e) {
    return undefined;
  }
}

async function register(account, password) {
  const device = getClientDeviceInfo();
  const data = device ? { account, password, device } : { account, password };
  const payload = await request('/api/register', {
    method: 'POST',
    data
  });
  if (!payload || !payload.token || !payload.user) {
    throw makeError('伺服器回應格式異常', { code: 'INVALID_RESPONSE' });
  }
  return saveSession(payload.token, payload.user);
}

async function login(account, password) {
  const device = getClientDeviceInfo();
  const data = device ? { account, password, device } : { account, password };
  const payload = await request('/api/login', {
    method: 'POST',
    data
  });
  if (!payload || !payload.token || !payload.user) {
    throw makeError('伺服器回應格式異常', { code: 'INVALID_RESPONSE' });
  }
  return saveSession(payload.token, payload.user);
}

async function createPortalTicket() {
  const current = getStoredSession();
  if (!current) {
    throw makeError('請先登入帳號', { status: 401, code: 'UNAUTHORIZED' });
  }
  try {
    const payload = await request('/api/portal-ticket', {
      method: 'POST',
      token: current.token
    });
    if (!payload || !payload.ticket) {
      throw makeError('無法取得帳號中心登入憑證', { code: 'INVALID_RESPONSE' });
    }
    return payload.ticket;
  } catch (err) {
    if (err && (err.status === 401 || err.code === 'UNAUTHORIZED')) {
      clearSession();
    }
    throw err;
  }
}

async function fetchSession() {
  const current = getStoredSession();
  if (!current) return null;
  try {
    const payload = await request(`/api/me?_t=${Date.now()}`, {
      method: 'GET',
      token: current.token
    });
    if (!payload || !payload.user) {
      throw makeError('伺服器回應格式異常', { code: 'INVALID_RESPONSE' });
    }
    return saveSession(current.token, payload.user);
  } catch (err) {
    if (err && (err.status === 401 || err.code === 'UNAUTHORIZED')) {
      clearSession();
      throw makeError(err.message || '登入階段已失效，請重新登入', { status: 401, code: 'UNAUTHORIZED' });
    }
    throw err;
  }
}

async function selectServer(server) {
  const current = getStoredSession();
  if (!current) {
    throw makeError('請先登入帳號', { status: 401, code: 'UNAUTHORIZED' });
  }
  try {
    const payload = await request('/api/server', {
      method: 'POST',
      token: current.token,
      data: { server }
    });
    if (!payload || !payload.user) {
      throw makeError('伺服器回應格式異常', { code: 'INVALID_RESPONSE' });
    }
    return saveSession(current.token, payload.user);
  } catch (err) {
    if (err && (err.status === 401 || err.code === 'UNAUTHORIZED')) {
      clearSession();
    } else if (err && (err.status === 409 || err.status === 403) && err.server) {
      saveSession(current.token, {
        ...current.user,
        server: err.server,
        serverLocked: true
      });
    }
    throw err;
  }
}

async function enterGame() {
  const current = getStoredSession();
  if (!current) {
    throw makeError('請先登入帳號', { status: 401, code: 'UNAUTHORIZED' });
  }
  try {
    const payload = await request('/api/enter', {
      method: 'POST',
      token: current.token
    });
    if (!payload || !payload.user) {
      throw makeError('伺服器回應格式異常', { code: 'INVALID_RESPONSE' });
    }
    saveSession(current.token, payload.user);
    return {
      token: current.token,
      user: payload.user,
      created: Boolean(payload.created)
    };
  } catch (err) {
    if (err && (err.status === 401 || err.code === 'UNAUTHORIZED')) {
      clearSession();
    }
    throw err;
  }
}

async function saveUserData(patch) {
  const current = getStoredSession();
  if (!current) {
    throw makeError('請先登入帳號', { status: 401, code: 'UNAUTHORIZED' });
  }
  try {
    const payload = await request('/api/user-data', {
      method: 'PATCH',
      token: current.token,
      data: patch
    });
    const nextUserData = payload && payload.userData && typeof payload.userData === 'object'
      ? payload.userData
      : current.user.userData;
    saveSession(current.token, { ...current.user, userData: nextUserData });
    return nextUserData;
  } catch (err) {
    if (err && (err.status === 401 || err.code === 'UNAUTHORIZED')) {
      clearSession();
    }
    throw err;
  }
}

function pingServer({ timeout = 5000 } = {}) {
  if (typeof wx === 'undefined' || typeof wx.request !== 'function') {
    return Promise.resolve({ ok: false, latencyMs: null, status: 0, unavailable: true });
  }
  const startedAt = Date.now();
  return new Promise((resolve) => {
    wx.request({
      url: `${getApiBaseUrl()}/api/health?ping=1&t=${startedAt}`,
      method: 'GET',
      timeout,
      success(res) {
        const status = Number(res && res.statusCode) || 0;
        const ok = status >= 200 && status < 300 && !(res && res.data && res.data.ok === false);
        if (ok) {
          resolve({
            ok: true,
            latencyMs: Math.max(1, Math.round(Date.now() - startedAt)),
            status
          });
          return;
        }
        resolve({ ok: false, latencyMs: null, status });
      },
      fail() {
        resolve({ ok: false, latencyMs: null, status: 0 });
      }
    });
  });
}

function logout() {
  const current = getStoredSession();
  clearSession();
  if (current && current.token && typeof wx !== 'undefined' && typeof wx.request === 'function') {
    request('/api/logout', { method: 'POST', token: current.token }).catch(() => {});
  }
}

async function requestPasswordReset(account) {
  return request('/api/account', {
    method: 'POST',
    data: { action: 'requestPasswordReset', account }
  });
}

async function resetPassword(account, code, newPassword) {
  return request('/api/account', {
    method: 'POST',
    data: { action: 'resetPassword', account, code, newPassword }
  });
}

module.exports = {
  PROD_API_BASE,
  DEVELOP_PREVIEW_API_BASE,
  DEFAULT_API_BASE,
  API_BASE_KEY,
  SESSION_KEY,
  SERVER_OPTIONS,
  getApiBaseUrl,
  setApiBaseUrl,
  getStoredSession,
  saveSession,
  clearSession,
  register,
  login,
  requestPasswordReset,
  resetPassword,
  createPortalTicket,
  fetchSession,
  selectServer,
  enterGame,
  saveUserData,
  pingServer,
  logout
};
