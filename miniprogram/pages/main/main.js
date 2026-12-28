const LOGIN_KEY = 'dm2g_logged_in';

Page({
  data: {
    tapCount: 0,
    navTop: 0,
    navRight: 0,
    showLogin: false,
    account: '',
    password: ''
  },

  onLoad() {
    this.layoutCornerNav();
    this.checkLogin();
  },

  onShow() {
    this.checkLogin();
  },

  // 進入「背景」頁前自動檢查是否已登入（目前用本機 storage 的登入標記）
  checkLogin() {
    let loggedIn = false;
    try {
      loggedIn = !!wx.getStorageSync(LOGIN_KEY);
    } catch (e) {
      loggedIn = false;
    }
    this.setData({ showLogin: !loggedIn });
  },

  // 所有按鈕默認要避開右上角微信膠囊（「離開」）；這裡把公告／登入放到膠囊下方並靠右對齊
  layoutCornerNav() {
    let navTop = 60;
    let navRight = 32;
    try {
      const win = (typeof wx.getWindowInfo === 'function' ? wx.getWindowInfo() : wx.getSystemInfoSync()) || {};
      const width = win.windowWidth || 0;
      const height = win.windowHeight || 0;
      let rect = null;
      if (typeof wx.getMenuButtonBoundingClientRect === 'function') {
        rect = wx.getMenuButtonBoundingClientRect();
      }
      if (rect && rect.height > 0 && width > 0) {
        navTop = Math.round(rect.bottom + 10);        // 移到膠囊下方
        navRight = Math.max(0, Math.round(width - rect.right)); // 與膠囊右緣對齊（靠右）
      } else if (width > 0 && height > 0) {
        navTop = Math.round(height * 0.16);
        navRight = Math.round(width * 0.05);
      }
    } catch (e) {
      // 用預設值
    }
    this.setData({ navTop, navRight });
  },

  // 背景頁：整頁可點，有反應（目前先記錄在 console 與 tapCount）
  onBlankTap(e) {
    const tapCount = this.data.tapCount + 1;
    this.setData({ tapCount });
    const detail = (e && e.detail) || {};
    console.log('[main] tap', tapCount, 'x=' + detail.x, 'y=' + detail.y);
    if (typeof wx.vibrateShort === 'function') {
      wx.vibrateShort({ type: 'light' });
    }
  },

  noop() {},

  // 右上角按鈕：功能之後補，先用 catchtap 避免觸發整頁點擊
  onAnnounceTap() {
    console.log('[main] tap 公告');
  },

  onLoginTap() {
    console.log('[main] tap 登入');
  },

  // ---------- 登入面板 ----------
  onLoginBackTap() {
    console.log('[main] login back');
  },

  onLoginCloseTap() {
    // TODO: 依指示應顯示「登入公告」頁面（待確認該頁內容後接上）
    console.log('[main] login close');
  },

  onAccountInput(e) {
    this.setData({ account: e.detail.value });
  },

  onPasswordInput(e) {
    this.setData({ password: e.detail.value });
  },

  onRegisterTap() {
    console.log('[main] tap 立即註冊');
  },

  onForgotTap() {
    console.log('[main] tap 忘記密碼');
  },

  onEnterGameTap() {
    console.log('[main] tap 進入遊戲');
  }
});
