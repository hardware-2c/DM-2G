const LOGIN_KEY = 'dm2g_logged_in';
const { computeSafe } = require('../../utils/safe.js');

const TAB_LABELS = {
  sound: '聲音',
  lang: '語言',
  account: '帳號'
};

Page({
  data: {
    tapCount: 0,
    navTop: 0,
    navRight: 0,
    padLeftPx: 0,
    padRightPx: 0,
    padTopPx: 0,
    showLogin: false,
    loggedIn: false,
    showEntry: false,
    entryPressed: false,
    showLogoutConfirm: false,
    showWelcomeBanner: false,
    bannerIn: false,
    accountLabel: '',
    account: '',
    password: '',
    // 設定（本頁覆蓋顯示，不另開頁）
    showSettings: false,
    tab: 'sound',
    tabLabel: '聲音',
    closeTop: 0,
    closeRight: 0,
    volAll: 10,
    volMusic: 10,
    volVoice: 10,
    volSfx: 10,
    gameLangs: ['繁體中文', '简体中文', 'English'],
    gameLangIndex: 0,
    voiceLangs: ['華語', '英語'],
    voiceLangIndex: 0
  },

  onLoad() {
    const safe = computeSafe();
    this._safe = safe;
    this.setData({
      padLeftPx: safe.left,
      padRightPx: safe.right,
      padTopPx: safe.top,
      closeTop: safe.top,
      closeRight: safe.right
    });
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

  onHide() {
    if (this.data.entryPressed) this.setData({ entryPressed: false });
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

  // 右上角按鈕：避開微信膠囊（下方）與靈動島（左右安全區）
  layoutCornerNav() {
    const safe = this._safe || computeSafe();
    let navTop = safe.top;
    let navRight = safe.right;
    if (safe.rect && safe.rect.height > 0 && safe.width > 0) {
      navTop = Math.round(safe.rect.bottom + Math.max(4, safe.height * 0.025));
      navRight = Math.max(safe.right, safe.insetRight, Math.max(0, Math.round(safe.width - safe.rect.right)));
    }
    this.setData({ navTop, navRight });
  },

  onBlankTap(e) {
    const tapCount = this.data.tapCount + 1;
    this.setData({ tapCount });
    const detail = (e && e.detail) || {};
    console.log('[main] tap', tapCount, 'x=' + detail.x, 'y=' + detail.y);
    // 已登入「開始遊戲」頁點擊空白處 → 進入點選進入頁
    if (this.data.loggedIn && !this.data.showEntry && !this.data.showSettings && !this.data.showLogin) {
      this.setData({ showEntry: true });
    }
  },

  canEnterGame() {
    const { loggedIn, showEntry, showLogin, showSettings, showLogoutConfirm } = this.data;
    return loggedIn && showEntry && !showLogin && !showSettings && !showLogoutConfirm && !this._entering;
  },

  onEntryTouch(e) {
    this.setData({ entryPressed: e.type === 'touchstart' && this.canEnterGame() });
  },

  // 只在微信判定為 tap 後進入；滑動或取消觸控不會換頁。
  onEntryTap() {
    if (!this.canEnterGame()) return;
    this._entering = true;
    wx.redirectTo({
      url: '/pages/game/game',
      fail: () => {
        this._entering = false;
        wx.showToast({ title: '未能進入遊戲，請重試', icon: 'none' });
      }
    });
  },

  noop() {},

  // 右上角按鈕
  onAnnounceTap() {
    console.log('[main] tap 公告');
  },

  onFeedbackTap() {
    console.log('[main] tap 意見回饋');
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
    this.setData({ loggedIn: true, showLogin: false, showEntry: false });
    this.playWelcomeBanner();
  },

  // ---------- 設定（覆蓋層，直接顯示） ----------
  onSettingsTap() {
    console.log('[main] tap 設定');
    const safe = this._safe || computeSafe();
    let closeTop = safe.top;
    let closeRight = safe.right;
    if (safe.rect && safe.rect.height > 0 && safe.width > 0) {
      // 放在微信膠囊（右上角關閉／更多）的正下方，右緣對齊膠囊
      closeTop = Math.round(safe.rect.bottom + 8);
      closeRight = Math.max(0, Math.round(safe.width - safe.rect.right));
    }
    this.setData({ showSettings: true, closeTop, closeRight });
  },

  onSettingsCloseTap() {
    console.log('[main] settings close');
    this.setData({ showSettings: false });
  },

  onTabTap(e) {
    const tab = e.currentTarget.dataset.tab;
    if (!tab || !TAB_LABELS[tab]) return;
    this.setData({ tab, tabLabel: TAB_LABELS[tab] });
  },

  onVolumeChange(e) {
    const key = e.currentTarget.dataset.key;
    if (!key) return;
    this.setData({ [key]: e.detail.value });
  },

  onGameLangChange(e) {
    this.setData({ gameLangIndex: Number(e.detail.value) });
  },

  onVoiceLangChange(e) {
    this.setData({ voiceLangIndex: Number(e.detail.value) });
  },

  onUserCenterTap() {
    console.log('[settings] tap 使用者中心');
  },

  // ---------- 登出 ----------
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
    this.setData({ showLogoutConfirm: false, loggedIn: false, showLogin: true, showWelcomeBanner: false, bannerIn: false, showEntry: false, showSettings: false });
  }
});
