const auth = require('./auth.js');
const glossary = require('./glossary.js');

const CACHE_KEY = 'dm2g_game_data';
const LANG_KEY = 'dm2g_game_lang';

let cachedPayload = null;
let loadedFromStorage = false;
let activeLang = '';
let inflight = null;
const listeners = new Set();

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
    ? { ...glossary.DEFAULT_GLOSSARY, ...payload.glossaryFull }
    : (payload.glossary && typeof payload.glossary === 'object'
        ? { ...glossary.DEFAULT_GLOSSARY, ...payload.glossary }
        : glossary.DEFAULT_GLOSSARY);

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
    return { ...glossary.DEFAULT_GLOSSARY, ...cachedPayload.glossaryFull };
  }
  return glossary.DEFAULT_GLOSSARY;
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
  cachedPayload = payload;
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
  return activeLang;
}

function syncGameData(langOverride) {
  ensureLoaded();
  const lang = langOverride ? glossary.normalizeLang(langOverride) : activeLang;
  if (typeof wx === 'undefined' || typeof wx.request !== 'function') {
    return Promise.resolve(getSnapshot());
  }
  if (inflight) return inflight;

  inflight = new Promise((resolve) => {
    wx.request({
      url: `${auth.getApiBaseUrl()}/api/game-data?lang=${encodeURIComponent(lang)}`,
      method: 'GET',
      header: { 'Content-Type': 'application/json' },
      timeout: 12000,
      success(res) {
        inflight = null;
        const status = Number(res && res.statusCode) || 0;
        const data = res && res.data;
        if (status >= 200 && status < 300 && data && typeof data === 'object' && Array.isArray(data.lessons)) {
          resolve(applyPayload(data));
          return;
        }
        resolve(getSnapshot());
      },
      fail() {
        inflight = null;
        resolve(getSnapshot());
      }
    });
  });
  return inflight;
}

function __resetForTests() {
  cachedPayload = null;
  loadedFromStorage = false;
  activeLang = '';
  inflight = null;
  listeners.clear();
}

module.exports = {
  CACHE_KEY,
  LANG_KEY,
  getActiveLang,
  setActiveLang,
  getGlossaryMap,
  getSnapshot,
  applyPayload,
  syncGameData,
  subscribe,
  __resetForTests
};
