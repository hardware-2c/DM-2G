const { updateSafeArea, watchSafeArea, unwatchSafeArea } = require('../../utils/safe.js');
const { onPress, onRelease, onPreviewTap } = require('../../utils/press.js');
const { locate } = require('./field.js');
const notices = require('../../utils/notices.js');
const auth = require('../../utils/auth.js');
const gameData = require('../../utils/game-data.js');
const gameState = require('../../utils/game-state.js');
const { langFromIndex, resolveUiLabel, resolveUiLabels } = require('../../utils/glossary.js');

const stickRadius = 6; // vmin，16vmin 底座扣除搖桿頭的半徑
const walkSpeed = 28; // 訓練場每秒移動單位
const PING_INTERVAL_MS = 5000;

const SHORTCUT_TEMPLATES = [
  { id: 'store', label: '商店' },
  { id: 'events', label: '萬國行旅' },
  { id: 'warp', label: '世界之門' },
  { id: 'guide', label: '指南' },
  { id: 'bag', label: '背包' },
  { id: 'team', label: '編隊' },
  { id: 'hero', label: '角色' }
];

const MAP_TOOL_TEMPLATES = [
  { id: 'menu', label: '選單' },
  { id: 'lesson', label: '{{term:lesson_catalog}}' },
  { id: 'tasks', label: '任務' }
];

const HUD_LABEL_TEMPLATES = {
  minimap: '小地圖',
  map: '地圖',
  status: '狀態效果',
  chat: '聊天',
  summon: '召喚',
  attack: '攻擊',
  sprint: '跑步'
};

function buildHudLabels() {
  const glossaryMap = gameData.getGlossaryMap();
  const lang = gameData.getActiveLang();
  return {
    shortcuts: SHORTCUT_TEMPLATES.map(item => ({ id: item.id, label: resolveUiLabel(item.label, glossaryMap, lang) })),
    mapTools: MAP_TOOL_TEMPLATES.map(item => ({ id: item.id, label: resolveUiLabel(item.label, glossaryMap, lang) })),
    uiLabels: resolveUiLabels(HUD_LABEL_TEMPLATES, glossaryMap, lang)
  };
}

function classifyLatency(result) {
  if (result && result.unavailable) {
    return {
      latencyMs: null,
      latencyText: '— ms',
      signalLevel: 'idle',
      signalBars: 0,
      signalAriaLabel: '未有延遲資料'
    };
  }
  if (!result || !result.ok || !Number.isFinite(result.latencyMs)) {
    return {
      latencyMs: null,
      latencyText: '— ms',
      signalLevel: 'offline',
      signalBars: 0,
      signalAriaLabel: '伺服器連線異常'
    };
  }
  const ms = Math.min(9999, Math.max(1, Math.round(result.latencyMs)));
  if (ms <= 120) {
    return {
      latencyMs: ms,
      latencyText: `${ms} ms`,
      signalLevel: 'good',
      signalBars: 3,
      signalAriaLabel: `伺服器延遲 ${ms} 毫秒`
    };
  }
  if (ms <= 280) {
    return {
      latencyMs: ms,
      latencyText: `${ms} ms`,
      signalLevel: 'fair',
      signalBars: 2,
      signalAriaLabel: `伺服器延遲 ${ms} 毫秒`
    };
  }
  return {
    latencyMs: ms,
    latencyText: `${ms} ms`,
    signalLevel: 'poor',
    signalBars: 1,
    signalAriaLabel: `伺服器延遲 ${ms} 毫秒`
  };
}

function clearLatencyTimer(page) {
  if (page._latencyTimer) {
    clearTimeout(page._latencyTimer);
    page._latencyTimer = null;
  }
}

function stopLatencyMonitor(page) {
  page._latencyActive = false;
  page._pingSeq = (page._pingSeq || 0) + 1;
  clearLatencyTimer(page);
  if (page._netListener && typeof wx !== 'undefined' && typeof wx.offNetworkStatusChange === 'function') {
    wx.offNetworkStatusChange(page._netListener);
  }
  page._netListener = null;
}

function startLatencyMonitor(page) {
  if (typeof wx === 'undefined' || typeof wx.request !== 'function') return;
  if (page._latencyActive) return;
  page._latencyActive = true;
  page._pingSeq = (page._pingSeq || 0) + 1;

  const scheduleNext = () => {
    clearLatencyTimer(page);
    if (!page._latencyActive) return;
    page._latencyTimer = setTimeout(probe, PING_INTERVAL_MS);
  };

  const probe = () => {
    if (!page._latencyActive) return;
    clearLatencyTimer(page);
    const seq = (page._pingSeq || 0) + 1;
    page._pingSeq = seq;
    auth.pingServer().then((result) => {
      if (!page._latencyActive || page._pingSeq !== seq) return;
      page.setData(classifyLatency(result));
      scheduleNext();
    });
  };

  if (typeof wx.onNetworkStatusChange === 'function') {
    page._netListener = (res) => {
      if (!page._latencyActive) return;
      if (res && res.isConnected === false) {
        page._pingSeq = (page._pingSeq || 0) + 1;
        clearLatencyTimer(page);
        page.setData(classifyLatency({ ok: false, latencyMs: null }));
        return;
      }
      gameData.syncGameData();
      probe();
    };
    wx.onNetworkStatusChange(page._netListener);
  }

  probe();
}

function advanceStick(page) {
  const stick = page._stick;
  if (!stick || stick.timer === null) return;
  const now = Date.now();
  const elapsed = Math.min(100, Math.max(0, now - stick.last));
  stick.last = now;
  if (!elapsed) return;
  const step = elapsed * walkSpeed / 1000;
  const { x, y } = page.data.position;
  page.setPosition({ x: x + stick.vx * step, y: y + stick.vy * step });
}

function stopStick(page) {
  if (!page._stick) return;
  clearInterval(page._stick.timer);
  page._stick = null;
  page.setData({ dragging: false, knobX: 0, knobY: 0 });
}

function persistGameState(page) {
  if (!page || !page.data) return;
  gameState.saveState({
    position: page.data.position,
    heading: page.data.heading,
    activeMember: page.data.activeMember,
    actionIcons: page.data.actionIcons
  });
}

function restoreGameState(page) {
  const saved = gameState.getState();
  if (!saved) return;
  page.setData({
    ...locate(saved.position),
    heading: saved.heading,
    activeMember: page.data.members.some(m => m.id === saved.activeMember) ? saved.activeMember : page.data.activeMember,
    actionIcons: saved.actionIcons
  });
}

function leaveGame() {
  persistGameState(this);
  this._pageActive = false;
  unwatchSafeArea(this);
  gameData.stopLiveSync(this);
  stopStick(this);
  stopLatencyMonitor(this);
  onRelease.call(this);
  if (this._unsubscribe) this._unsubscribe();
  this._unsubscribe = null;
  if (this._unsubGameData) this._unsubGameData();
  this._unsubGameData = null;
}

Page({
  data: {
    safeStyle: '',
    pressed: '',
    uid: '',
    ...classifyLatency({ unavailable: true }),
    ...locate({ x: 50, y: 50 }),
    heading: 0,
    dragging: false,
    knobX: 0,
    knobY: 0,
    unread: {},
    ...buildHudLabels(),
    // 暫用隊員，動作圖示以角色 id 為索引，不依賴排列順序。
    members: [
      { id: 'slot1', name: '隊員 01' },
      { id: 'slot2', name: '隊員 02' },
      { id: 'slot3', name: '隊員 03' },
      { id: 'slot4', name: '隊員 04' }
    ],
    activeMember: 'slot1',
    actionIcons: {}
  },

  applyGameData() {
    this.setData(buildHudLabels());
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
    restoreGameState(this);
    this.applyGameData();
  },
  onReady: updateSafeArea,
  onShow() {
    this._pageActive = true;
    this._openingLesson = false;
    this._openingBag = false;
    restoreGameState(this);
    watchSafeArea(this, () => stopStick(this));
    this.applyGameData();
    const session = auth.getStoredSession();
    const uid = session && session.user && session.user.uid ? String(session.user.uid) : '';
    if (uid !== this.data.uid) this.setData({ uid });
    if (!this._unsubscribe) {
      this._unsubscribe = notices.subscribe(unread => this.setData({ unread }));
    }
    if (!this._unsubGameData) {
      this._unsubGameData = gameData.subscribe(() => this.applyGameData());
    }
    if (typeof wx !== 'undefined' && typeof wx.request === 'function') {
      gameData.startLiveSync(this);
      startLatencyMonitor(this);
      if (session) {
        this.syncUserSession();
      }
    }
  },
  onResize(event) {
    stopStick(this);
    updateSafeArea.call(this, event);
  },
  onHide: leaveGame,
  onUnload: leaveGame,
  onPress,
  onRelease,
  onPreviewTap,

  onMapToolTap(event) {
    if (event.currentTarget.dataset.key !== 'lesson') return onPreviewTap(event);
    if (this._openingLesson) return;
    this._openingLesson = true;
    stopStick(this);
    persistGameState(this);
    gameState.switchInGamePage('/pages/lesson/lesson', {
      onFail: () => {
        this._openingLesson = false;
        wx.showToast({ title: '無法開啟教學，請重試', icon: 'none' });
      }
    });
  },

  onShortcutTap(event) {
    if (event.currentTarget.dataset.key !== 'bag') return onPreviewTap(event);
    if (this._openingBag) return;
    this._openingBag = true;
    stopStick(this);
    persistGameState(this);
    gameState.switchInGamePage('/pages/bag/bag', {
      onFail: () => {
        this._openingBag = false;
        wx.showToast({ title: '無法開啟背包，請重試', icon: 'none' });
      }
    });
  },

  setPosition(position) {
    if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) return;
    const next = locate(position);
    const { x, y } = this.data.position;
    if (next.position.x !== x || next.position.y !== y) {
      this.setData(next);
      persistGameState(this);
    }
  },

  onStickStart(event) {
    if (this._stick) return;
    const touch = event.changedTouches[0];
    let win;
    try {
      win = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
    } catch (e) {
      return; // 旋轉中取不到尺寸時，不以錯誤的半徑開始拖動。
    }
    if (!touch || !win || !(win.windowHeight > 0)) return;
    const rotated = win.windowWidth > 0 && win.windowWidth < win.windowHeight;
    const shortSide = rotated ? win.windowWidth : win.windowHeight;
    this._stick = {
      id: touch.identifier, x: touch.clientX, y: touch.clientY,
      rotated, radius: shortSide * stickRadius / 100, timer: null
    };
    this.setData({ dragging: true });
  },

  onStickMove(event) {
    const stick = this._stick;
    if (!stick) return;
    const touch = event.changedTouches.find(point => point.identifier === stick.id);
    if (!touch) return;
    const rawDx = touch.clientX - stick.x;
    const rawDy = touch.clientY - stick.y;
    const dx = stick.rotated ? rawDy : rawDx;
    const dy = stick.rotated ? (rawDx === 0 ? 0 : -rawDx) : rawDy;
    const distance = Math.hypot(dx, dy);
    // 先結算上一方向的時間，快速轉向或回中也不會漏掉短滑。
    advanceStick(this);
    if (distance < stick.radius * 0.12) {
      clearInterval(stick.timer);
      stick.timer = null;
      this.setData({ knobX: 0, knobY: 0 });
      return;
    }

    const scale = Math.max(stick.radius, distance);
    stick.vx = dx / scale;
    stick.vy = dy / scale;
    this.setData({
      knobX: stick.vx * stickRadius, knobY: stick.vy * stickRadius,
      heading: Math.atan2(dx, -dy) * 180 / Math.PI
    });
    persistGameState(this);
    if (stick.timer !== null) return;
    // 手指保持偏移時不會再收到 touchmove，仍須按經過時間連續行走。
    stick.last = Date.now();
    stick.timer = setInterval(() => advanceStick(this), 33);
  },

  onStickEnd(event) {
    if (!this._stick) return;
    const changed = event.changedTouches;
    if (changed && changed.length && !changed.some(point => point.identifier === this._stick.id)) return;
    advanceStick(this);
    stopStick(this);
  },

  setActionIcons(id, { attack = '', summon = '' } = {}) {
    if (!this.data.members.some(member => member.id === id)) return;
    this.setData({ actionIcons: { ...this.data.actionIcons, [id]: { attack, summon } } });
    persistGameState(this);
  },

  onMemberTap(e) {
    const id = e.currentTarget.dataset.key;
    if (this.data.members.some(member => member.id === id)) {
      this.setData({ activeMember: id });
      persistGameState(this);
    }
  }
});
