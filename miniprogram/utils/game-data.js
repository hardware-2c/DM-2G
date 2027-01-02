const auth = require('./auth.js');
const glossary = require('./glossary.js');

const CACHE_KEY = 'dm2g_game_data';
const LANG_KEY = 'dm2g_game_lang';
const LIVE_SYNC_INTERVAL_MS = 5000;

let cachedPayload = null;
let lastPayloadDigest = '';
let loadedFromStorage = false;
let activeLang = '';
let inflight = null;
let inflightLang = '';
let pendingSyncLang = '';
let liveActive = false;
let liveTimer = null;
let liveSeq = 0;
const liveOwners = new Set();
const listeners = new Set();

function computeDigest(payload) {
  try {
    return JSON.stringify(payload);
  } catch (e) {
    return '';
  }
}

function readStorage(key) {
  try {
    if (typeof wx !== 'undefined' && wx.getStorageSync) {
      return wx.getStorageSync(key);
    }
  } catch (e) {
    // ignore storage errors
  }
  return null;
}

function writeStorage(key, value) {
  try {
    if (typeof wx !== 'undefined' && wx.setStorageSync) {
      wx.setStorageSync(key, value);
    }
  } catch (e) {
    // ignore storage errors
  }
}

function ensureLoaded() {
  if (!loadedFromStorage) {
    loadedFromStorage = true;
    const saved = readStorage(CACHE_KEY);
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      cachedPayload = saved;
      lastPayloadDigest = computeDigest(saved);
    }
    const savedLang = readStorage(LANG_KEY);
    if (!activeLang && typeof savedLang === 'string' && savedLang) {
      activeLang = glossary.normalizeLang(savedLang);
    }
  }
  if (!activeLang) activeLang = 'zh';
}

function getActiveLang() {
  ensureLoaded();
  return activeLang;
}

function resolveSnapshot(payload, lang) {
  if (!payload || typeof payload !== 'object') return null;
  const targetLang = glossary.normalizeLang(lang || activeLang || payload.lang || 'zh');
  const glossaryMap = payload.glossaryFull && typeof payload.glossaryFull === 'object'
    ? { ...payload.glossaryFull }
    : (payload.glossary && typeof payload.glossary === 'object'
        ? { ...payload.glossary }
        : glossary.DEFAULT_GLOSSARY);

  const glossaryMeta = payload.glossaryMeta && typeof payload.glossaryMeta === 'object'
    ? { ...payload.glossaryMeta }
    : glossary.DEFAULT_GLOSSARY_META;

  const isServerSynced = Boolean(payload.glossaryFull || payload.glossary);

  const templates = payload.templates && typeof payload.templates === 'object' ? payload.templates : null;
  const lessonTemplates = templates && Array.isArray(templates.lessons) ? templates.lessons : null;
  const drillTemplates = templates && Array.isArray(templates.drills) ? templates.drills : null;
  const bannerTemplates = templates && Array.isArray(templates.banners) ? templates.banners : null;
  const eventTemplates = templates && Array.isArray(templates.events) ? templates.events : null;

  const lessons = lessonTemplates
    ? lessonTemplates.map(l => ({
        id: l.id,
        category: l.category,
        sortOrder: l.sortOrder,
        title: glossary.resolveLocalized(l.title, glossaryMap, targetLang),
        pages: Array.isArray(l.pages)
          ? l.pages.map(p => ({
              image: p.image || '',
              text: glossary.resolveLocalized(p.text, glossaryMap, targetLang)
            }))
          : []
      }))
    : (Array.isArray(payload.lessons) ? glossary.resolveObject(payload.lessons, glossaryMap, targetLang) : null);

  const drills = drillTemplates
    ? drillTemplates.map(d => ({
        id: d.id,
        category: d.category,
        sortOrder: d.sortOrder,
        title: glossary.resolveLocalized(d.title, glossaryMap, targetLang),
        image: d.image || '',
        summary: glossary.resolveLocalized(d.summary, glossaryMap, targetLang),
        mechanic: glossary.resolveLocalized(d.mechanic, glossaryMap, targetLang),
        guides: Array.isArray(d.guides)
          ? d.guides.map(g => ({
              step: g.step,
              text: glossary.resolveLocalized(g.text, glossaryMap, targetLang),
              trigger: g.trigger || ''
            }))
          : [],
        rewards: Array.isArray(d.rewards) ? d.rewards : [],
        note: d.note || ''
      }))
    : (Array.isArray(payload.drills) ? glossary.resolveObject(payload.drills, glossaryMap, targetLang) : null);

  const banners = bannerTemplates
    ? bannerTemplates.map(b => ({
        id: b.id,
        poolType: b.poolType,
        sortOrder: b.sortOrder,
        title: glossary.resolveLocalized(b.title, glossaryMap, targetLang),
        description: glossary.resolveLocalized(b.description, glossaryMap, targetLang),
        image: b.image || '',
        featuredItems: Array.isArray(b.featuredItems)
          ? b.featuredItems.map(item => glossary.resolveText(item, glossaryMap, targetLang))
          : [],
        startAt: b.startAt || null,
        endAt: b.endAt || null
      }))
    : (Array.isArray(payload.banners) ? payload.banners : []);

  const events = eventTemplates
    ? eventTemplates.map(e => ({
        id: e.id,
        eventType: e.eventType,
        sortOrder: e.sortOrder,
        title: glossary.resolveLocalized(e.title, glossaryMap, targetLang),
        description: glossary.resolveLocalized(e.description, glossaryMap, targetLang),
        image: e.image || '',
        rewards: Array.isArray(e.rewards)
          ? e.rewards.map(r => (r && r.label ? { ...r, label: glossary.resolveText(r.label, glossaryMap, targetLang) } : r))
          : [],
        startAt: e.startAt || null,
        endAt: e.endAt || null
      }))
    : (Array.isArray(payload.events) ? payload.events : []);

  return {
    version: Number(payload.version) || 1,
    updatedAt: payload.updatedAt || '',
    lang: targetLang,
    glossaryFull: glossaryMap,
    glossaryMeta,
    isServerSynced,
    lessons,
    drills,
    banners,
    events,
    templates
  };
}

function getSnapshot() {
  ensureLoaded();
  return resolveSnapshot(cachedPayload, activeLang);
}

function getGlossaryMap() {
  ensureLoaded();
  if (cachedPayload && cachedPayload.glossaryFull && typeof cachedPayload.glossaryFull === 'object') {
    return { ...cachedPayload.glossaryFull };
  }
  if (cachedPayload && cachedPayload.glossary && typeof cachedPayload.glossary === 'object') {
    return { ...cachedPayload.glossary };
  }
  return glossary.DEFAULT_GLOSSARY;
}

function getGlossaryMeta() {
  ensureLoaded();
  if (cachedPayload && cachedPayload.glossaryMeta && typeof cachedPayload.glossaryMeta === 'object') {
    return { ...cachedPayload.glossaryMeta };
  }
  return glossary.DEFAULT_GLOSSARY_META;
}

function isServerSynced() {
  ensureLoaded();
  return Boolean(cachedPayload && (cachedPayload.glossaryFull || cachedPayload.glossary));
}

function notify() {
  const snapshot = getSnapshot();
  listeners.forEach((fn) => {
    try { fn(snapshot, activeLang); } catch (e) { /* keep notifying other subscribers */ }
  });
}

function subscribe(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

function applyPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  ensureLoaded();
  const digest = computeDigest(payload);
  if (cachedPayload !== null && digest && digest === lastPayloadDigest) {
    return getSnapshot();
  }
  cachedPayload = payload;
  lastPayloadDigest = digest;
  writeStorage(CACHE_KEY, payload);
  notify();
  return getSnapshot();
}

function setActiveLang(lang) {
  ensureLoaded();
  const next = glossary.normalizeLang(lang);
  if (next === activeLang) return activeLang;
  activeLang = next;
  writeStorage(LANG_KEY, activeLang);
  notify();
  if (liveOwners.size > 0 && typeof wx !== 'undefined' && typeof wx.request === 'function') {
    syncGameData(activeLang);
  }
  return activeLang;
}

function syncGameData(langOverride) {
  ensureLoaded();
  const lang = langOverride ? glossary.normalizeLang(langOverride) : activeLang;
  if (typeof wx === 'undefined' || typeof wx.request !== 'function') {
    return Promise.resolve(getSnapshot());
  }
  if (inflight) {
    if (inflightLang !== lang) {
      pendingSyncLang = lang;
    }
    return inflight;
  }

  inflightLang = lang;
  let settled = false;
  let promise;
  promise = new Promise((resolve) => {
    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (inflight === promise) {
        inflight = null;
        inflightLang = '';
      }
      if (pendingSyncLang && pendingSyncLang !== lang) {
        const nextLang = pendingSyncLang;
        pendingSyncLang = '';
        resolve(syncGameData(nextLang));
        return;
      }
      pendingSyncLang = '';
      resolve(result);
    };

    wx.request({
      url: `${auth.getApiBaseUrl()}/api/game-data?lang=${encodeURIComponent(lang)}&_t=${Date.now()}`,
      method: 'GET',
      header: { 'Content-Type': 'application/json' },
      timeout: 12000,
      success(res) {
        const status = Number(res && res.statusCode) || 0;
        const data = res && res.data;
        const result = (status >= 200 && status < 300 && data && typeof data === 'object' && Array.isArray(data.lessons))
          ? applyPayload(data)
          : getSnapshot();
        finish(result);
      },
      fail() {
        finish(getSnapshot());
      }
    });
  });
  if (!settled) {
    inflight = promise;
  } else if (!inflight) {
    inflightLang = '';
  }
  return promise;
}

function clearLiveTimer() {
  if (liveTimer) {
    clearTimeout(liveTimer);
    liveTimer = null;
  }
}

function scheduleNextLiveSync(seq) {
  clearLiveTimer();
  if (!liveActive || liveOwners.size === 0 || liveSeq !== seq) return;
  liveTimer = setTimeout(() => {
    liveTimer = null;
    runLiveCycle(seq);
  }, LIVE_SYNC_INTERVAL_MS);
}

function runLiveCycle(seq) {
  if (!liveActive || liveOwners.size === 0 || liveSeq !== seq) return Promise.resolve(getSnapshot());
  if (typeof wx === 'undefined' || typeof wx.request !== 'function') return Promise.resolve(getSnapshot());
  return syncGameData().then((snap) => {
    scheduleNextLiveSync(seq);
    return snap;
  });
}

function startLiveSync(owner = 'default') {
  ensureLoaded();
  liveOwners.add(owner);
  if (typeof wx === 'undefined' || typeof wx.request !== 'function') {
    return Promise.resolve(getSnapshot());
  }
  if (!liveActive) {
    liveActive = true;
    liveSeq += 1;
    return runLiveCycle(liveSeq);
  }
  return syncGameData();
}

function stopLiveSync(owner = 'default') {
  liveOwners.delete(owner);
  if (liveOwners.size === 0) {
    liveActive = false;
    liveSeq += 1;
    clearLiveTimer();
  }
}

function __resetForTests() {
  clearLiveTimer();
  cachedPayload = null;
  lastPayloadDigest = '';
  loadedFromStorage = false;
  activeLang = '';
  inflight = null;
  inflightLang = '';
  pendingSyncLang = '';
  liveActive = false;
  liveSeq += 1;
  liveOwners.clear();
  listeners.clear();
}

module.exports = {
  CACHE_KEY,
  LANG_KEY,
  LIVE_SYNC_INTERVAL_MS,
  getActiveLang,
  setActiveLang,
  getGlossaryMap,
  getGlossaryMeta,
  isServerSynced,
  getSnapshot,
  applyPayload,
  syncGameData,
  startLiveSync,
  stopLiveSync,
  subscribe,
  __resetForTests
};
