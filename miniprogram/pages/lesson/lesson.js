const { updateSafeArea } = require('../../utils/safe.js');
const { onPress, onRelease } = require('../../utils/press.js');
const { catalog, lessons, training, drills } = require('./content.js');
const progressKey = 'dm2g_training_local';

function selection(current, index = 0) {
  const slide = current && current.pages ? current.pages[index] : null;
  const hint = current && current.hint ? current.hint.split(/[【】]/).map((text, id) => ({ text, id })) : [];
  const dots = slide ? current.pages.map((_, i) => i) : [];
  return { current, index, slide, dots, hint, testing: false, wrong: false };
}

function listFor(tab, query = '') {
  const term = query.trim().toLowerCase();
  const source = training.some(t => t.id === tab.id) ? drills : lessons;
  const matches = source.filter(item => (tab.id === 'all' || item.category === tab.id) &&
    (!term || item.title.toLowerCase().includes(term) || item.pages.some(p => p.text.toLowerCase().includes(term))));
  const rows = matches.map(({ id, title }) => ({ id, title }));
  return { tabId: tab.id, tabName: tab.name, rows, query, ...selection(matches[0] || null) };
}

Page({
  data: {
    safeStyle: '', pressed: '', section: 'catalog', tabs: catalog, done: {},
    sections: [{ id: 'catalog', name: '教學目錄' }, { id: 'training', name: '戰術訓練' }],
    rewards: [{ icon: 'special', count: 30 }, { icon: 'catalog', count: 5 }, { icon: 'adventure', count: 1500 }],
    ...listFor(catalog[0])
  },
  onLoad() {
    updateSafeArea.call(this);
    if (!wx.getStorageSync) return;
    try {
      const done = wx.getStorageSync(progressKey);
      if (done && typeof done === 'object') this.setData({ done });
    } catch (e) {
      wx.showToast({ title: '無法讀取訓練進度', icon: 'none' });
    }
  },
  onShow: updateSafeArea,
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
    this.setData(selection(source.find(item => item.id === key)));
  },

  onTurn(event) {
    const { current, index } = this.data;
    const next = index + (event.currentTarget.dataset.key === 'next' ? 1 : -1);
    if (current && current.pages && next >= 0 && next < current.pages.length) this.setData(selection(current, next));
  },

  onChallenge() {
    if (this.data.section !== 'training' || !this.data.current) return;
    this.setData({ testing: !this.data.testing, wrong: false });
  },

  onAnswer(event) {
    const { testing, current } = this.data;
    if (!testing) return;
    if (event.currentTarget.dataset.key !== current.answer) {
      this.setData({ wrong: true });
      return;
    }
    const done = { ...this.data.done, [current.id]: true };
    this.setData({ done, testing: false, wrong: false });
    try {
      wx.setStorageSync(progressKey, done);
      wx.showToast({ title: '挑戰成功', icon: 'success' });
    } catch (e) {
      wx.showToast({ title: '答對了，進度未儲存', icon: 'none' });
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
