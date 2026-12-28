const LOGIN_KEY = 'dm2g_logged_in';

Page({
  data: {
    tapCount: 0,
    navTop: 0,
    navRight: 0,
    showLogin: false,
    loggedIn: false,
    showLogoutConfirm: false,
    showWelcomeBanner: false,
    bannerIn: false,
    accountLabel: '',
    account: '',
    password: ''
  },

  onLoad() {
    this.layoutCornerNav();
    const loggedIn = this.checkLogin();
    if (loggedIn) this.playWelcomeBanner();
  },

  onUnload() {
    ['_bannerDownTimer', '_bannerUpTimer', '_bannerHideTimer'].forEach((k) => {
      if (this[k]) clearTimeout(this[k]);
    });
  },

  onShow() {
    this.checkLogin();
  },

  // 已登入進入背景頁／登入成功：頂部歡迎提示滑下 → 停 2 秒 → 收回（每次登入都可重播）
  playWelcomeBanner() {
    ['_bannerDownTimer', '_bannerUpTimer', '_bannerHideTimer'].forEach((k) => {
      if (this[k]) {
        clearTimeout(this[k]);
        this[k] = null;
      }
    });
    this.setData({ showWelcomeBanner: true, bannerIn: false });
    this._bannerDownTimer = setTimeout(() => {
      this.setData({ bannerIn: true });
    }, 50);
    // 滑下 400ms + 停留 2000ms 後收回
    this._bannerUpTimer = setTimeout(() => {
      this.setData({ bannerIn: false });
      this._bannerHideTimer = setTimeout(() => {
        this.setData({ showWelcomeBanner: false });
      }, 420);
    }, 50 + 400 + 2000);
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
    return loggedIn;
  },

  // 所有按鈕默認要避開右上角微信膠囊（「離開」）與靈動島；
  // 左右預設預留空間 = 「公告」寬度 × 1.25（公告 = 2 字 × 1.95vh = 3.9vh，×1.25 = 4.875vh）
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
      const reservedX = height > 0 ? Math.round(height * 0.04875) : 0;
      // 系統安全區（橫屏時會避開靈動島／瀏海的左右缺口）
      let safeRight = 0;
      let safeLeft = 0;
      if (win.safeArea && typeof win.safeArea.right === 'number' && width > 0) {
        safeRight = Math.max(0, Math.round(width - win.safeArea.right));
        safeLeft = Math.max(0, Math.round(win.safeArea.left || 0));
      }
      const safeReserve = Math.max(reservedX, Math.max(safeRight, safeLeft) + reservedX);
      if (rect && rect.height > 0 && width > 0) {
        navTop = Math.round(rect.bottom + 10);        // 移到膠囊下方
        const capsuleRight = Math.max(0, Math.round(width - rect.right));
        navRight = Math.max(safeReserve, capsuleRight); // 預留空間 + 安全區（避開靈動島）
      } else if (width > 0 && height > 0) {
        navTop = Math.round(height * 0.16);
        navRight = safeReserve || Math.round(width * 0.05);
      }
    } catch (e) {
      // 用預設值
    }
    this.setData({ navTop, navRight });
  },


  onBlankTap(e) {
    const tapCount = this.data.tapCount + 1;
    this.setData({ tapCount });
    const detail = (e && e.detail) || {};
    console.log('[main] tap', tapCount, 'x=' + detail.x, 'y=' + detail.y);
  },

  noop() {},

  // 右上角按鈕
  onAnnounceTap() {
    console.log('[main] tap 公告');
  },

  onLoginTap() {
    console.log('[main] tap 登入');
    this.setData({ showLogin: true });
  },

  // ---------- 登入面板 ----------
  onLoginBackTap() {
    console.log('[main] login back');
  },

  onLoginCloseTap() {
    // 按叉：收起登入面板，回到「背景」頁（未登入狀態）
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
    console.log('[main] tap 立即註冊');
  },

  onForgotTap() {
    console.log('[main] tap 忘記密碼');
  },

  onEnterGameTap() {
    // 暫時不用輸入帳密：直接當作已登入（之後才做每人帳號分開與登入驗證）
    console.log('[main] tap 進入遊戲');
    try {
      wx.setStorageSync(LOGIN_KEY, '1');
    } catch (e) {
      // ignore
    }
    this.setData({ loggedIn: true, showLogin: false });
    this.playWelcomeBanner();
  },

  onSettingsTap() {
    console.log('[main] tap 設定');
    wx.navigateTo({ url: '/pages/settings/settings' });
  },

  onLogoutTap() {
    console.log('[main] tap 登出');
    this.setData({ showLogoutConfirm: true });
  },

  onLogoutCancelTap() {
    console.log('[main] logout cancel');
    this.setData({ showLogoutConfirm: false });
  },

  onLogoutConfirmTap() {
    console.log('[main] logout confirm');
    try {
      wx.removeStorageSync(LOGIN_KEY);
    } catch (e) {
      // ignore
    }
    // 確定切換帳號：清登入狀態並回到登入面板
    this.setData({ showLogoutConfirm: false, loggedIn: false, showLogin: true, showWelcomeBanner: false, bannerIn: false });
  }
});
