const { updateSafeArea, watchSafeArea, unwatchSafeArea } = require('../../utils/safe.js');
const { onPress, onRelease } = require('../../utils/press.js');
const {
  catalog,
  training,
  lessonTemplates,
  drillTemplates,
  lessons,
  drills,
  resolveLessons,
  resolveDrills,
  parseRichText
} = require('./content.js');
const auth = require('../../utils/auth.js');
const gameData = require('../../utils/game-data.js');
const gameState = require('../../utils/game-state.js');
const { langFromIndex, resolveUiLabel, resolveUiLabels } = require('../../utils/glossary.js');
const progressKey = 'dm2g_training_local';

const DEFAULT_REWARDS = [
  { icon: 'special', count: 30 },
  { icon: 'catalog', count: 5 },
  { icon: 'adventure', count: 1500 }
];

const SECTION_TEMPLATES = [
  { id: 'catalog', name: '{{term:lesson_catalog}}' },
  { id: 'training', name: '{{term:tactical_training}}' }
];

const LESSON_UI_TEMPLATES = {
  prev: '上一頁',
  next: '下一頁',
  challenge: '挑戰',
  backPreview: '返回預覽',
  guidePrev: '上一則',
  guideNext: '下一則',
  close: '關閉教學',
  advancedRank: '進階訓練'
};

function buildLessonUi(section, glossaryMap, lang) {
  const sections = SECTION_TEMPLATES.map(item => ({
    id: item.id,
    name: resolveUiLabel(item.name, glossaryMap, lang)
  }));
  const catalogTabs = catalog.map(item => ({
    id: item.id,
    name: resolveUiLabel(item.name, glossaryMap, lang)
  }));
  const trainingTabs = training.map(item => ({
    id: item.id,
    name: resolveUiLabel(item.name, glossaryMap, lang)
  }));
  const activeSection = sections.find(item => item.id === section) || sections[0];
  const trainingSection = sections.find(item => item.id === 'training') || sections[1];
  return {
    sections,
    catalogTabs,
    trainingTabs,
    tabs: section === 'training' ? trainingTabs : catalogTabs,
    sectionName: activeSection.name,
    trainingLabel: trainingSection.name,
    uiLabels: resolveUiLabels(LESSON_UI_TEMPLATES, glossaryMap, lang)
  };
}

function activeLessons(page) {
  return page && Array.isArray(page._lessons) ? page._lessons : lessons;
}

function activeDrills(page) {
  return page && Array.isArray(page._drills) ? page._drills : drills;
}

function selection(current, index = 0, rows = [], preserveStage = null) {
  const slide = current && current.pages ? current.pages[index] : null;
  const safeIndex = slide ? index : 0;
  const activeSlide = current && current.pages ? current.pages[safeIndex] : null;
  const slideParts = activeSlide && activeSlide.text ? parseRichText(activeSlide.text) : [];
  const summary = current && current.summary ? parseRichText(current.summary) : [];
  const mechanic = current && current.mechanic ? parseRichText(current.mechanic) : [];
  const guides = current && Array.isArray(current.guides)
    ? current.guides.map(item => ({ step: item.step, parts: parseRichText(item.text) }))
    : [];
  const rewards = !current
    ? []
    : (Array.isArray(current.rewards) ? current.rewards : DEFAULT_REWARDS);
  const dots = activeSlide ? current.pages.map((_, i) => i) : [];
  const rowIndex = current ? rows.findIndex(row => row.id === current.id) : -1;
  const hasNext = Boolean(activeSlide && (safeIndex + 1 < current.pages.length || (rowIndex >= 0 && rowIndex + 1 < rows.length)));
  const inStage = Boolean(preserveStage && preserveStage.inStage && guides.length);
  const guideIndex = inStage
    ? Math.max(0, Math.min(guides.length - 1, Number(preserveStage.guideIndex) || 0))
    : 0;
  return {
    current, index: safeIndex, slide: activeSlide, slideParts, dots, summary, mechanic, guides,
    rewards, guideIndex, guideItem: guides[guideIndex] || null, hasNext, inStage
  };
}

function listFor(tab, query = '', sources = null, preferId = '', preferIndex = 0, preserveStage = null) {
  const term = query.trim().toLowerCase();
  const isTraining = training.some(t => t.id === tab.id);
  const source = isTraining
    ? (sources && Array.isArray(sources.drills) ? sources.drills : drills)
    : (sources && Array.isArray(sources.lessons) ? sources.lessons : lessons);
  const matches = source.filter(item => (tab.id === 'all' || item.category === tab.id) &&
    (!term || item.title.toLowerCase().includes(term) || (item.pages && item.pages.some(p => {
      const raw = String(p.text || '').toLowerCase();
      return raw.includes(term) || raw.replace(/[［］]/g, '').includes(term);
    }))));
  const rows = matches.map(({ id, title }) => ({ id, title }));
  const picked = (preferId && matches.find(item => item.id === preferId)) || matches[0] || null;
  const keptIndex = picked && picked.id === preferId ? preferIndex : 0;
  return {
    tabId: tab.id,
    tabName: tab.name,
    rows,
    query,
    ...selection(picked, keptIndex, rows, picked && picked.id === preferId ? preserveStage : null)
  };
}

function computeResolvedSources() {
  const snapshot = gameData.getSnapshot();
  if (snapshot && Array.isArray(snapshot.lessons) && Array.isArray(snapshot.drills)) {
    return {
      lessons: snapshot.lessons,
      drills: snapshot.drills
    };
  }
  const glossaryMap = gameData.getGlossaryMap();
  const lang = gameData.getActiveLang();
  return {
    lessons: resolveLessons(lessonTemplates, glossaryMap, lang),
    drills: resolveDrills(drillTemplates, glossaryMap, lang)
  };
}

function cleanupSubscription(page) {
  if (typeof page._unsubGameData === 'function') {
    page._unsubGameData();
    page._unsubGameData = null;
  }
}

const initialUi = buildLessonUi('catalog', gameData.getGlossaryMap(), gameData.getActiveLang());

Page({
  data: {
    safeStyle: '', pressed: '', uid: '', section: 'catalog',
    sections: initialUi.sections,
    sectionName: initialUi.sectionName,
    trainingLabel: initialUi.trainingLabel,
    tabs: initialUi.tabs,
    uiLabels: initialUi.uiLabels,
    done: {},
    ...listFor(initialUi.catalogTabs[0])
  },
  applyGameData() {
    const resolved = computeResolvedSources();
    const ui = buildLessonUi(this.data.section, gameData.getGlossaryMap(), gameData.getActiveLang());
    this._lessons = resolved.lessons;
    this._drills = resolved.drills;
    this._catalogTabs = ui.catalogTabs;
    this._trainingTabs = ui.trainingTabs;
    const tab = ui.tabs.find(t => t.id === this.data.tabId) || ui.tabs[0];
    const currentId = this.data.current ? this.data.current.id : '';
    const preserveStage = {
      inStage: this.data.inStage,
      guideIndex: this.data.guideIndex
    };
    this.setData({
      sections: ui.sections,
      sectionName: ui.sectionName,
      trainingLabel: ui.trainingLabel,
      tabs: ui.tabs,
      uiLabels: ui.uiLabels,
      ...listFor(tab, this.data.query || '', resolved, currentId, this.data.index || 0, preserveStage)
    });
  },
  syncUserSession() {
    if (this._syncingUser) return Promise.resolve(null);
    if (!auth.getStoredSession()) return Promise.resolve(null);
    if (typeof wx === 'undefined' || typeof wx.request !== 'function') return Promise.resolve(null);
    this._syncingUser = true;
    return auth.fetchSession()
      .then((session) => {
        this._syncingUser = false;
        if (!this._pageActive || !session || !session.user) return null;
        const user = session.user;
        const patch = {};
        const uid = user.uid ? String(user.uid) : '';
        if (uid !== this.data.uid) patch.uid = uid;
        const cloudDone = user.userData && user.userData.trainingDone;
        if (cloudDone && typeof cloudDone === 'object') {
          let localDone = {};
          try {
            const saved = wx.getStorageSync ? wx.getStorageSync(progressKey) : null;
            if (saved && typeof saved === 'object') localDone = saved;
          } catch (e) { /* ignore storage errors */ }
          patch.done = { ...cloudDone, ...localDone };
        }
        if (Object.keys(patch).length) this.setData(patch);
        const settings = user.userData && user.userData.settings;
        if (settings && Number.isInteger(settings.gameLangIndex) && settings.gameLangIndex >= 0 && settings.gameLangIndex < 4) {
          gameData.setActiveLang(langFromIndex(settings.gameLangIndex));
        }
        return session;
      })
      .catch(() => {
        this._syncingUser = false;
        return null;
      });
  },
  onLoad() {
    updateSafeArea.call(this);
    const session = auth.getStoredSession();
    const cloudDone = session && session.user && session.user.userData && session.user.userData.trainingDone;
    if (session && session.user && session.user.uid) this.setData({ uid: String(session.user.uid) });
    this.applyGameData();
    if (!wx.getStorageSync) return;
    try {
      const done = wx.getStorageSync(progressKey);
      const merged = { ...(cloudDone && typeof cloudDone === 'object' ? cloudDone : {}), ...(done && typeof done === 'object' ? done : {}) };
      if (Object.keys(merged).length) this.setData({ done: merged });
    } catch (e) {
      wx.showToast({ title: '無法讀取訓練進度', icon: 'none' });
    }
  },
  onShow() {
    this._pageActive = true;
    this._closing = false;
    watchSafeArea(this);
    const session = auth.getStoredSession();
    const uid = session && session.user && session.user.uid ? String(session.user.uid) : '';
    if (uid !== this.data.uid) this.setData({ uid });
    const cloudDone = session && session.user && session.user.userData && session.user.userData.trainingDone;
    if (cloudDone && typeof cloudDone === 'object') {
      let localDone = {};
      try {
        const saved = wx.getStorageSync ? wx.getStorageSync(progressKey) : null;
        if (saved && typeof saved === 'object') localDone = saved;
      } catch (e) { /* ignore storage errors */ }
      const merged = { ...cloudDone, ...localDone };
      if (Object.keys(merged).length) this.setData({ done: merged });
    }
    this.applyGameData();
    if (!this._unsubGameData) {
      this._unsubGameData = gameData.subscribe(() => this.applyGameData());
    }
    if (typeof wx !== 'undefined' && typeof wx.request === 'function') {
      gameData.startLiveSync(this);
      this.syncUserSession();
    }
  },
  onReady: updateSafeArea,
  onResize: updateSafeArea,
  onHide() {
    this._pageActive = false;
    unwatchSafeArea(this);
    gameData.stopLiveSync(this);
    cleanupSubscription(this);
    onRelease.call(this);
  },
  onUnload() {
    this._pageActive = false;
    unwatchSafeArea(this);
    gameData.stopLiveSync(this);
    cleanupSubscription(this);
  },
  onPress,
  onRelease,

  onSection(event) {
    const section = event.currentTarget.dataset.key;
    if (section === this.data.section) return;
    const ui = buildLessonUi(section, gameData.getGlossaryMap(), gameData.getActiveLang());
    this._catalogTabs = ui.catalogTabs;
    this._trainingTabs = ui.trainingTabs;
    this.setData({
      section,
      sections: ui.sections,
      sectionName: ui.sectionName,
      trainingLabel: ui.trainingLabel,
      tabs: ui.tabs,
      uiLabels: ui.uiLabels,
      ...listFor(ui.tabs[0], '', { lessons: activeLessons(this), drills: activeDrills(this) })
    });
  },

  onTab(event) {
    const tabs = this.data.section === 'training'
      ? (this._trainingTabs || training)
      : (this._catalogTabs || catalog);
    const tab = tabs.find(t => t.id === event.currentTarget.dataset.key);
    if (tab) {
      this.setData(listFor(tab, '', { lessons: activeLessons(this), drills: activeDrills(this) }));
    }
  },

  onSearch(event) {
    const tabs = this._catalogTabs || catalog;
    const tab = tabs.find(t => t.id === this.data.tabId);
    if (tab) {
      this.setData(listFor(tab, event.detail.value, { lessons: activeLessons(this), drills: activeDrills(this) }));
    }
  },

  onClear() {
    const tabs = this._catalogTabs || catalog;
    const tab = tabs.find(t => t.id === this.data.tabId);
    if (tab) {
      this.setData(listFor(tab, '', { lessons: activeLessons(this), drills: activeDrills(this) }));
    }
  },

  onSelect(event) {
    const key = event.currentTarget.dataset.key;
    if (!this.data.rows.some(row => row.id === key)) return;
    const source = this.data.section === 'training' ? activeDrills(this) : activeLessons(this);
    this.setData(selection(source.find(item => item.id === key), 0, this.data.rows));
  },

  onTurn(event) {
    const { current, index, rows } = this.data;
    if (!current || !current.pages) return;
    if (event.currentTarget.dataset.key === 'next') {
      if (index + 1 < current.pages.length) {
        this.setData(selection(current, index + 1, rows));
        return;
      }
      const rowIndex = rows.findIndex(row => row.id === current.id);
      if (rowIndex >= 0 && rowIndex + 1 < rows.length) {
        const nextLesson = activeLessons(this).find(item => item.id === rows[rowIndex + 1].id);
        if (nextLesson) this.setData(selection(nextLesson, 0, rows));
      }
      return;
    }
    if (index > 0) this.setData(selection(current, index - 1, rows));
  },

  onChallenge() {
    if (this.data.section !== 'training' || !this.data.current) return;
    const inStage = !this.data.inStage;
    const guides = this.data.guides || [];
    this.setData({ inStage, guideIndex: 0, guideItem: guides[0] || null });
  },

  onGuideTurn(event) {
    const { inStage, guides, guideIndex } = this.data;
    if (!inStage || !Array.isArray(guides) || !guides.length) return;
    const delta = event.currentTarget.dataset.key === 'guideNext' ? 1 : -1;
    const next = guideIndex + delta;
    if (next >= 0 && next < guides.length) {
      this.setData({ guideIndex: next, guideItem: guides[next] });
    }
  },

  onClose() {
    if (this._closing) return;
    this._closing = true;
    gameState.switchInGamePage('/pages/game/game', {
      onFail: () => {
        this._closing = false;
        wx.showToast({ title: '無法返回，請重試', icon: 'none' });
      }
    });
  }
});
