const { updateSafeArea } = require('../../utils/safe.js');
const { onPress, onRelease, onPreviewTap } = require('../../utils/press.js');
const { locate } = require('./field.js');
const notices = require('../../utils/notices.js');
const auth = require('../../utils/auth.js');

const stickRadius = 6; // vh，16vh 底座扣除搖桿頭的半徑
const walkSpeed = 28; // 訓練場每秒移動單位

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

function leaveGame() {
  stopStick(this);
  onRelease.call(this);
  if (this._unsubscribe) this._unsubscribe();
  this._unsubscribe = null;
}

Page({
  data: {
    safeStyle: '',
    pressed: '',
    uid: '',
    ...locate({ x: 50, y: 50 }),
    heading: 0,
    dragging: false,
    knobX: 0,
    knobY: 0,
    unread: {},
    shortcuts: [
      { id: 'store', label: '商店' },
      { id: 'events', label: '萬國行旅' },
      { id: 'warp', label: '世界之門' },
      { id: 'guide', label: '指南' },
      { id: 'bag', label: '背包' },
      { id: 'team', label: '編隊' },
      { id: 'hero', label: '角色' }
    ],
    mapTools: [
      { id: 'menu', label: '選單' },
      { id: 'lesson', label: '教學目錄' },
      { id: 'tasks', label: '任務' }
    ],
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

  onLoad: updateSafeArea,
  onReady: updateSafeArea,
  onShow() {
    this._openingLesson = false;
    updateSafeArea.call(this);
    const session = auth.getStoredSession();
    const uid = session && session.user && session.user.uid ? String(session.user.uid) : '';
    if (uid !== this.data.uid) this.setData({ uid });
    if (!this._unsubscribe) {
      this._unsubscribe = notices.subscribe(unread => this.setData({ unread }));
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
    wx.navigateTo({
      url: '/pages/lesson/lesson',
      fail: () => {
        this._openingLesson = false;
        wx.showToast({ title: '無法開啟教學，請重試', icon: 'none' });
      }
    });
  },

  setPosition(position) {
    if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) return;
    const next = locate(position);
    const { x, y } = this.data.position;
    if (next.position.x !== x || next.position.y !== y) this.setData(next);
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
    this._stick = {
      id: touch.identifier, x: touch.clientX, y: touch.clientY,
      radius: win.windowHeight * stickRadius / 100, timer: null
    };
    this.setData({ dragging: true });
  },

  onStickMove(event) {
    const stick = this._stick;
    if (!stick) return;
    const touch = event.changedTouches.find(point => point.identifier === stick.id);
    if (!touch) return;
    const dx = touch.clientX - stick.x;
    const dy = touch.clientY - stick.y;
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
  },

  onMemberTap(e) {
    const id = e.currentTarget.dataset.key;
    if (this.data.members.some(member => member.id === id)) {
      this.setData({ activeMember: id });
    }
  }
});
