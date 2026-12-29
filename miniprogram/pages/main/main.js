const LOGIN_KEY = 'dm2g_logged_in';
const { updateSafeArea } = require('../../utils/safe.js');
const { onPress, onRelease, onPreviewTap } = require('../../utils/press.js');

const TAB_LABELS = {
  sound: '聲音',
  lang: '語言',
  account: '帳號'
};

Page({
  data: {
    pressed: '',
    safeStyle: '',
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
    tabs: Object.keys(TAB_LABELS).map(id => ({ id, label: TAB_LABELS[id] })),
    tab: 'sound',
    tabLabel: '聲音',
    volAll: 10,
    volMusic: 10,
    volVoice: 10,
    volSfx: 10,
    gameLangs: ['繁體中文', '简体中文', 'English'],
    gameLangIndex: 0,
    voiceLangs: ['華語', '英語'],
    voiceLangIndex: 0
  },

  onReady: updateSafeArea,
  onResize: updateSafeArea,

  onLoad() {
    updateSafeArea.call(this);
    const loggedIn = this.checkLogin();
    if (loggedIn) this.playWelcomeBanner();
  },

  onUnload() {
    ['_bannerDownTimer', '_bannerUpTimer', '_bannerHideTimer'].forEach((k) => {
      if (this[k]) clearTimeout(this[k]);
    });
  },

  onShow() {
    updateSafeArea.call(this);
    this.checkLogin();
  },

  onPress,
  onRelease,
  onPreviewTap,

  onHide() {
    this.onRelease();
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

  // 只允許安全區內的開始／入口層接收點按，彈窗開啟後的遲到事件無效。
  canUseSurface() {
    const { loggedIn, showLogin, showSettings, showLogoutConfirm } = this.data;
    return loggedIn && !showLogin && !showSettings && !showLogoutConfirm && !this._entering;
  },

  onBlankTap() {
    if (!this.canUseSurface() || this.data.showEntry) return;
    this.setData({ showEntry: true });
  },

  canEnterGame() {
    return this.data.showEntry && this.canUseSurface();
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
  onLoginTap() {
    console.log('[main] tap 登入');
    this.setData({ showLogin: true });
  },

  // ---------- 登入面板 ----------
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
    this.setData({ showSettings: true });
  },

  onSettingsCloseTap() {
    console.log('[main] settings close');
    this.setData({ showSettings: false });
  },

  onTabTap(e) {
    const tab = e.currentTarget.dataset.key;
    if (!tab || !TAB_LABELS[tab]) return;
    this.setData({ tab, tabLabel: TAB_LABELS[tab] });
  },

  onVolumeChange(e) {
    const key = e.currentTarget.dataset.key;
    if (!key) return;
    this.setData({ [key]: e.detail.value });
  },

  onGameLangChange(e) {
    this.setData({ pressed: '', gameLangIndex: Number(e.detail.value) });
  },

  onVoiceLangChange(e) {
    this.setData({ pressed: '', voiceLangIndex: Number(e.detail.value) });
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
