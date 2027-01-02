const { updateSafeArea, watchSafeArea, unwatchSafeArea } = require('../../utils/safe.js');
const { onPress, onRelease } = require('../../utils/press.js');
const auth = require('../../utils/auth.js');
const gameData = require('../../utils/game-data.js');
const gameState = require('../../utils/game-state.js');
const { langFromIndex, resolveUiLabel } = require('../../utils/glossary.js');
const { VIRTUAL_CURRENCY_KEYS, buildBagTabs, buildBagItems } = require('./items.js');

const FAVORITE_KEY = 'dm2g_bag_favorites';
const SORT_OPTIONS = [
  { id: 'default', label: '預設' },
  { id: 'rarity', label: '稀有度' },
  { id: 'name', label: '名稱' }
];

const CONSUMABLE_FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'favorite', label: '收藏' },
  { id: 'food', label: '消耗品' },
  { id: 'formula', label: '配方' },
  { id: 'gift', label: '禮包' }
];

const EQUIPMENT_FILTERS = [
  { id: 'all', label: '全部' },
  { id: '5', label: '5★' },
  { id: '4', label: '4★' },
  { id: '3', label: '3★' },
  { id: '2', label: '2★' }
];

function readFavorites() {
  try {
    if (typeof wx !== 'undefined' && wx.getStorageSync) {
      const saved = wx.getStorageSync(FAVORITE_KEY);
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) return { ...saved };
    }
  } catch (e) {
    // ignore storage errors
  }
  return {};
}

function writeFavorites(favMap) {
  try {
    if (typeof wx !== 'undefined' && wx.setStorageSync) {
      wx.setStorageSync(FAVORITE_KEY, favMap);
    }
  } catch (e) {
    // ignore storage errors
  }
}

function sortLabelFor(sortBy) {
  const hit = SORT_OPTIONS.find(o => o.id === sortBy);
  return hit ? hit.label : '預設';
}

function filterOptionsFor(tabMode) {
  if (tabMode === 'consumable') return CONSUMABLE_FILTERS;
  if (tabMode === 'equipment') return EQUIPMENT_FILTERS;
  return [];
}

function buildCurrencies(glossaryMap, lang) {
  const creditLabel = resolveUiLabel(`{{term:${VIRTUAL_CURRENCY_KEYS.credit}}}`, glossaryMap, lang);
  const jadeLabel = resolveUiLabel(`{{term:${VIRTUAL_CURRENCY_KEYS.jade}}}`, glossaryMap, lang);
  return {
    creditLabel: creditLabel && !/^\{\{term:/.test(creditLabel) ? creditLabel : '信用點',
    jadeLabel: jadeLabel && !/^\{\{term:/.test(jadeLabel) ? jadeLabel : '星瓊',
    credit: '—',
    jade: '—'
  };
}

function computeView(state, allItems, tabs, favorites) {
  const activeTab = tabs.find(t => t.id === state.activeTabId) || tabs[0];
  const tabItemsRaw = allItems
    .filter(item => item.subCategory === activeTab.id)
    .map(item => ({
      ...item,
      favorite: Boolean(favorites && favorites[item.id])
    }));

  const filterBy = state.filterBy || 'all';
  let filtered = tabItemsRaw;
  if (activeTab.mode === 'consumable') {
    if (filterBy === 'favorite') filtered = tabItemsRaw.filter(it => it.favorite);
    else if (filterBy === 'food' || filterBy === 'formula' || filterBy === 'gift') {
      filtered = tabItemsRaw.filter(it => it.kind === filterBy);
    }
  } else if (activeTab.mode === 'equipment' && filterBy !== 'all') {
    const targetRarity = Number(filterBy);
    if (Number.isInteger(targetRarity)) {
      filtered = tabItemsRaw.filter(it => it.rarity === targetRarity);
    }
  }

  const sortBy = state.sortBy || activeTab.defaultSort || 'default';
  const sortOrder = state.sortOrder === 'asc' ? 'asc' : 'desc';
  const dir = sortOrder === 'asc' ? 1 : -1;

  const sorted = filtered.slice().sort((a, b) => {
    if (sortBy === 'rarity') {
      if (a.rarity !== b.rarity) return (a.rarity - b.rarity) * dir;
      return (a.sortOrder - b.sortOrder);
    }
    if (sortBy === 'name') {
      const cmp = String(a.name).localeCompare(String(b.name), 'zh-Hant');
      if (cmp !== 0) return cmp * dir;
      return (a.sortOrder - b.sortOrder);
    }
    // default
    return (a.sortOrder - b.sortOrder) * (sortOrder === 'asc' ? -1 : 1);
  });

  const selected = sorted.find(it => it.id === state.selectedId) || sorted[0] || null;
  const filterOptions = filterOptionsFor(activeTab.mode);
  const canFilter = filterOptions.length > 0;

  return {
    tabs,
    activeTabId: activeTab.id,
    activeTabName: activeTab.label,
    activeTabMode: activeTab.mode,
    activeTabCap: activeTab.capacityCap || 0,
    tabItemCount: tabItemsRaw.length,
    sortBy,
    sortLabel: sortLabelFor(sortBy),
    sortOrder,
    filterBy: canFilter ? filterBy : 'all',
    filterOptions,
    canFilter,
    showFilterBar: canFilter ? Boolean(state.showFilterBar) : false,
    items: sorted,
    selectedId: selected ? selected.id : '',
    selected
  };
}

function makeInitialState() {
  const glossaryMap = gameData.getGlossaryMap();
  const glossaryMeta = gameData.getGlossaryMeta();
  const lang = gameData.getActiveLang();
  const synced = gameData.isServerSynced();
  const tabs = buildBagTabs(glossaryMap, lang);
  const allItems = buildBagItems({ glossaryMap, glossaryMeta, lang, isServerSynced: synced });
  const favorites = readFavorites();
  const base = {
    activeTabId: tabs[0].id,
    sortBy: tabs[0].defaultSort,
    sortOrder: 'desc',
    filterBy: 'all',
    showFilterBar: false,
    selectedId: ''
  };
  return {
    safeStyle: '',
    pressed: '',
    uid: '',
    currencies: buildCurrencies(glossaryMap, lang),
    ...computeView(base, allItems, tabs, favorites)
  };
}

Page({
  data: makeInitialState(),

  applyGameData() {
    const glossaryMap = gameData.getGlossaryMap();
    const glossaryMeta = gameData.getGlossaryMeta();
    const lang = gameData.getActiveLang();
    const synced = gameData.isServerSynced();
    const tabs = buildBagTabs(glossaryMap, lang);
    const allItems = buildBagItems({ glossaryMap, glossaryMeta, lang, isServerSynced: synced });
    this._tabs = tabs;
    this._allItems = allItems;
    this._favorites = this._favorites || readFavorites();
    this.setData({
      currencies: buildCurrencies(glossaryMap, lang),
      ...computeView(this.data, allItems, tabs, this._favorites)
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
        const uid = user.uid ? String(user.uid) : '';
        if (uid !== this.data.uid) this.setData({ uid });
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
    this._favorites = readFavorites();
    const session = auth.getStoredSession();
    if (session && session.user && session.user.uid) {
      this.setData({ uid: String(session.user.uid) });
    }
    this.applyGameData();
  },

  onReady: updateSafeArea,

  onShow() {
    this._pageActive = true;
    this._closing = false;
    watchSafeArea(this);
    this._favorites = readFavorites();
    const session = auth.getStoredSession();
    const uid = session && session.user && session.user.uid ? String(session.user.uid) : '';
    if (uid !== this.data.uid) this.setData({ uid });
    this.applyGameData();
    if (!this._unsubGameData) {
      this._unsubGameData = gameData.subscribe(() => this.applyGameData());
    }
    if (typeof wx !== 'undefined' && typeof wx.request === 'function') {
      gameData.startLiveSync(this);
      if (session) this.syncUserSession();
    }
  },

  onResize: updateSafeArea,

  onHide() {
    this._pageActive = false;
    unwatchSafeArea(this);
    gameData.stopLiveSync(this);
    onRelease.call(this);
    if (this._unsubGameData) {
      this._unsubGameData();
      this._unsubGameData = null;
    }
  },

  onUnload() {
    this._pageActive = false;
    unwatchSafeArea(this);
    gameData.stopLiveSync(this);
    onRelease.call(this);
    if (this._unsubGameData) {
      this._unsubGameData();
      this._unsubGameData = null;
    }
  },

  onPress,
  onRelease,

  _refreshView(nextPartial) {
    const tabs = this._tabs || buildBagTabs(gameData.getGlossaryMap(), gameData.getActiveLang());
    const allItems = this._allItems || buildBagItems({
      glossaryMap: gameData.getGlossaryMap(),
      glossaryMeta: gameData.getGlossaryMeta(),
      lang: gameData.getActiveLang(),
      isServerSynced: gameData.isServerSynced()
    });
    this._tabs = tabs;
    this._allItems = allItems;
    this._favorites = this._favorites || readFavorites();
    const merged = { ...this.data, ...nextPartial };
    this.setData(computeView(merged, allItems, tabs, this._favorites));
  },

  onTabTap(event) {
    const id = event && event.currentTarget && event.currentTarget.dataset && event.currentTarget.dataset.key;
    if (!id || id === this.data.activeTabId) return;
    const tabs = this._tabs || buildBagTabs(gameData.getGlossaryMap(), gameData.getActiveLang());
    const target = tabs.find(t => t.id === id);
    if (!target) return;
    this._refreshView({
      activeTabId: target.id,
      sortBy: target.defaultSort,
      sortOrder: 'desc',
      filterBy: 'all',
      showFilterBar: false,
      selectedId: ''
    });
  },

  onSelectItem(event) {
    const id = event && event.currentTarget && event.currentTarget.dataset && event.currentTarget.dataset.id;
    if (!id) return;
    const picked = (this.data.items || []).find(it => it.id === id);
    if (!picked) return;
    this.setData({ selectedId: picked.id, selected: picked });
  },

  onSortCycle() {
    const idx = SORT_OPTIONS.findIndex(o => o.id === this.data.sortBy);
    const next = SORT_OPTIONS[(idx + 1) % SORT_OPTIONS.length];
    this._refreshView({ sortBy: next.id });
  },

  onSortOrderToggle() {
    const nextOrder = this.data.sortOrder === 'desc' ? 'asc' : 'desc';
    this._refreshView({ sortOrder: nextOrder });
  },

  onFilterToggle() {
    if (!this.data.canFilter) return;
    this.setData({ showFilterBar: !this.data.showFilterBar });
  },

  onFilterSelect(event) {
    const val = event && event.currentTarget && event.currentTarget.dataset && event.currentTarget.dataset.value;
    if (!val) return;
    this._refreshView({ filterBy: val });
  },

  onFavoriteTap() {
    const sel = this.data.selected;
    if (!sel || this.data.activeTabMode !== 'consumable') return;
    const favs = { ...(this._favorites || readFavorites()) };
    if (favs[sel.id]) delete favs[sel.id];
    else favs[sel.id] = true;
    this._favorites = favs;
    writeFavorites(favs);
    this._refreshView({ selectedId: sel.id });
  },

  onActionTap(event) {
    const label = (event && event.currentTarget && event.currentTarget.dataset && event.currentTarget.dataset.label) || '此功能';
    if (typeof wx !== 'undefined' && typeof wx.showToast === 'function') {
      wx.showToast({ title: `${label}尚未開放`, icon: 'none' });
    }
  },

  onCurrencyAddTap() {
    if (typeof wx !== 'undefined' && typeof wx.showToast === 'function') {
      wx.showToast({ title: `${this.data.currencies.jadeLabel}獲取尚未開放`, icon: 'none' });
    }
  },

  onClose() {
    if (this._closing) return;
    this._closing = true;
    gameState.switchInGamePage('/pages/game/game', {
      onFail: () => {
        this._closing = false;
        if (typeof wx !== 'undefined' && typeof wx.showToast === 'function') {
          wx.showToast({ title: '無法返回，請重試', icon: 'none' });
        }
      }
    });
  }
});
