const LOGIN_KEY = 'dm2g_logged_in';

Page({
  data: {
    tapCount: 0,
    navTop: 0,
    navRight: 0,
    showLogin: false,
    loggedIn: false,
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
    this.setData({ loggedIn, showLogin: !loggedIn });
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

  // 點擊回饋：輕震動（所有可點擊元素都用這個）
  feedback() {
    try {
      if (typeof wx.vibrateShort === 'function') {
        wx.vibrateShort({ type: 'light' });
      }
    } catch (e) {
      // ignore
    }
  },

  onBlankTap(e) {
    const tapCount = this.data.tapCount + 1;
    this.setData({ tapCount });
    const detail = (e && e.detail) || {};
    console.log('[main] tap', tapCount, 'x=' + detail.x, 'y=' + detail.y);
    this.feedback();
  },

  noop() {},

  // 右上角按鈕
  onAnnounceTap() {
    this.feedback();
    console.log('[main] tap 公告');
  },

  onLoginTap() {
    this.feedback();
    console.log('[main] tap 登入');
    this.setData({ showLogin: true });
  },

  // ---------- 登入面板 ----------
  onLoginBackTap() {
    this.feedback();
    console.log('[main] login back');
  },

  onLoginCloseTap() {
    // 按叉：收起登入面板，回到「背景」頁（未登入狀態）
    this.feedback();
    console.log('[main] login close');
    this.setData({ showLogin: false });
  },

  onAccountInput(e) {
    this.setData({ account: e.detail.value });
  },

  onPasswordInput(e) {
    this.setData({ password: e.detail.value });
  },

  onRegisterTap() {
    this.feedback();
    console.log('[main] tap 立即註冊');
  },

  onForgotTap() {
    this.feedback();
    console.log('[main] tap 忘記密碼');
  },

  onEnterGameTap() {
    // 暫時不用輸入帳密：直接當作已登入（之後才做每人帳號分開與登入驗證）
    this.feedback();
    console.log('[main] tap 進入遊戲');
    try {
      wx.setStorageSync(LOGIN_KEY, '1');
    } catch (e) {
      // ignore
    }
    this.setData({ loggedIn: true, showLogin: false });
  },

  onSettingsTap() {
    this.feedback();
    console.log('[main] tap 設定');
  },

  onLogoutTap() {
    this.feedback();
    console.log('[main] tap 登出');
    try {
      wx.removeStorageSync(LOGIN_KEY);
    } catch (e) {
      // ignore
    }
    this.setData({ loggedIn: false, showLogin: false });
  }
});
