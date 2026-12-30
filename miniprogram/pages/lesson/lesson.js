const { updateSafeArea } = require('../../utils/safe.js');
const { onPress, onRelease } = require('../../utils/press.js');
const { catalog, lessons, training, drills, parseRichText } = require('./content.js');
const auth = require('../../utils/auth.js');
const progressKey = 'dm2g_training_local';

function selection(current, index = 0, rows = []) {
  const slide = current && current.pages ? current.pages[index] : null;
  const summary = current && current.summary ? parseRichText(current.summary) : [];
  const mechanic = current && current.mechanic ? parseRichText(current.mechanic) : [];
  const guides = current && Array.isArray(current.guides)
    ? current.guides.map(item => ({ step: item.step, parts: parseRichText(item.text) }))
    : [];
  const dots = slide ? current.pages.map((_, i) => i) : [];
  const rowIndex = current ? rows.findIndex(row => row.id === current.id) : -1;
  const hasNext = Boolean(slide && (index + 1 < current.pages.length || (rowIndex >= 0 && rowIndex + 1 < rows.length)));
  return {
    current, index, slide, dots, summary, mechanic, guides,
    guideIndex: 0, guideItem: guides[0] || null, hasNext, inStage: false
  };
}

function listFor(tab, query = '') {
  const term = query.trim().toLowerCase();
  const source = training.some(t => t.id === tab.id) ? drills : lessons;
  const matches = source.filter(item => (tab.id === 'all' || item.category === tab.id) &&
    (!term || item.title.toLowerCase().includes(term) || item.pages.some(p => p.text.toLowerCase().includes(term))));
  const rows = matches.map(({ id, title }) => ({ id, title }));
  return { tabId: tab.id, tabName: tab.name, rows, query, ...selection(matches[0] || null, 0, rows) };
}

Page({
  data: {
    safeStyle: '', pressed: '', uid: '', section: 'catalog', tabs: catalog, done: {},
    sections: [{ id: 'catalog', name: '教學目錄' }, { id: 'training', name: '戰術訓練' }],
    rewards: [{ icon: 'special', count: 30 }, { icon: 'catalog', count: 5 }, { icon: 'adventure', count: 1500 }],
    ...listFor(catalog[0])
  },
  onLoad() {
    updateSafeArea.call(this);
    const session = auth.getStoredSession();
    const cloudDone = session && session.user && session.user.userData && session.user.userData.trainingDone;
    if (session && session.user && session.user.uid) this.setData({ uid: String(session.user.uid) });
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
    updateSafeArea.call(this);
    const session = auth.getStoredSession();
    const uid = session && session.user && session.user.uid ? String(session.user.uid) : '';
    if (uid !== this.data.uid) this.setData({ uid });
  },
  onReady: updateSafeArea,
  onResize: updateSafeArea,
  onHide: onRelease,
  onPress,
  onRelease,

  onSection(event) {
    const section = event.currentTarget.dataset.key;
    if (section === this.data.section) return;
    const tabs = section === 'training' ? training : catalog;
    this.setData({ section, tabs, ...listFor(tabs[0]) });
  },

  onTab(event) {
    const tabs = this.data.section === 'training' ? training : catalog;
    const tab = tabs.find(t => t.id === event.currentTarget.dataset.key);
    if (tab) this.setData(listFor(tab));
  },

  onSearch(event) {
    const tab = catalog.find(t => t.id === this.data.tabId);
    if (tab) this.setData(listFor(tab, event.detail.value));
  },

  onClear() {
    const tab = catalog.find(t => t.id === this.data.tabId);
    if (tab) this.setData(listFor(tab));
  },

  onSelect(event) {
    const key = event.currentTarget.dataset.key;
    if (!this.data.rows.some(row => row.id === key)) return;
    const source = this.data.section === 'training' ? drills : lessons;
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
        const nextLesson = lessons.find(item => item.id === rows[rowIndex + 1].id);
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
    wx.navigateBack({ delta: 1, fail: () => {
      this._closing = false;
      wx.showToast({ title: '無法返回，請重試', icon: 'none' });
    } });
  }
});
