const auth = require('../../utils/auth.js');
const { langFromIndex, resolveUiLabel, resolveUiLabels } = require('../../utils/glossary.js');
const gameData = require('../../utils/game-data.js');
const gameState = require('../../utils/game-state.js');
const { updateSafeArea, watchSafeArea, unwatchSafeArea } = require('../../utils/safe.js');
const { onPress, onRelease, onPreviewTap } = require('../../utils/press.js');

const TAB_LABELS = {
  sound: '聲音',
  lang: '語言',
  account: '帳號'
};

const MAIN_UI_TEMPLATES = {
  start: '開始遊戲',
  entry: '點選進入',
  notice: '公告',
  login: '登入',
  settings: '設定',
  feedback: '意見回饋',
  logout: '登出',
  userCenter: '使用者中心',
  register: '立即註冊',
  forgot: '忘記密碼',
  sendResetCode: '發送驗證碼',
  resetPassword: '重設密碼',
  enter: '進入遊戲',
  cancel: '取消',
  confirm: '確定',
  serverConfirm: '確認',
  closeSettings: '關閉設定'
};

function clearResetCooldown(page) {
  if (page._resetTimer) {
    clearInterval(page._resetTimer);
    page._resetTimer = null;
  }
}

function startResetCooldown(page, seconds = 60) {
  clearResetCooldown(page);
  let remaining = Math.max(0, Math.ceil(Number(seconds) || 0));
  page.setData({ resetCooldown: remaining });
  if (remaining <= 0) return;
  page._resetTimer = setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      clearResetCooldown(page);
      page.setData({ resetCooldown: 0 });
      return;
    }
    page.setData({ resetCooldown: remaining });
  }, 1000);
}

function buildMainUi(activeTab) {
  const glossaryMap = gameData.getGlossaryMap();
  const lang = gameData.getActiveLang();
  const tabs = Object.keys(TAB_LABELS).map(id => ({
    id,
    label: resolveUiLabel(TAB_LABELS[id], glossaryMap, lang)
  }));
  const current = tabs.find(item => item.id === activeTab) || tabs[0];
  return {
    tabs,
    tabLabel: current.label,
    uiLabels: resolveUiLabels(MAIN_UI_TEMPLATES, glossaryMap, lang)
  };
}

function cleanupGameDataSub(page) {
  if (typeof page._unsubGameData === 'function') {
    page._unsubGameData();
    page._unsubGameData = null;
  }
}

function clearBannerTimers(page) {
  ['_bannerDownTimer', '_bannerUpTimer', '_bannerHideTimer'].forEach((k) => {
    if (page[k]) {
      clearTimeout(page[k]);
      page[k] = null;
    }
  });
}

function showToast(title) {
  if (typeof wx !== 'undefined' && typeof wx.showToast === 'function') {
    wx.showToast({ title, icon: 'none' });
  }
}

function applySettingsFromUserData(userData) {
  const settings = userData && userData.settings && typeof userData.settings === 'object'
    ? userData.settings
    : null;
  if (!settings) return {};
  const patch = {};
  ['volAll', 'volMusic', 'volVoice', 'volSfx'].forEach((key) => {
    if (Number.isFinite(settings[key]) && settings[key] >= 0 && settings[key] <= 10) {
      patch[key] = settings[key];
    }
  });
  if (Number.isInteger(settings.gameLangIndex) && settings.gameLangIndex >= 0 && settings.gameLangIndex < 4) {
    patch.gameLangIndex = settings.gameLangIndex;
  }
  if (Number.isInteger(settings.voiceLangIndex) && settings.voiceLangIndex >= 0 && settings.voiceLangIndex < 2) {
    patch.voiceLangIndex = settings.voiceLangIndex;
  }
  return patch;
}

function sessionPatch(user) {
  const server = typeof user.server === 'string' ? user.server : '';
  const accountType = user.accountType === 'test' ? 'test' : 'normal';
  return {
    uid: user.uid ? String(user.uid) : '',
    accountLabel: user.username || '',
    accountType,
    accountTypeLabel: accountType === 'test' ? '（beta）' : '',
    server,
    serverLocked: Boolean(user.serverLocked || server || accountType === 'test'),
    ...applySettingsFromUserData(user.userData)
  };
}

Page({
  data: {
    pressed: '',
    safeStyle: '',
    showLogin: false,
    loggedIn: false,
    authMode: 'login',
    submitting: false,
    authError: '',
    showEntry: false,
    entryPressed: false,
    showLogoutConfirm: false,
    showWelcomeBanner: false,
    bannerIn: false,
    uid: '',
    accountLabel: '',
    accountType: 'normal',
    accountTypeLabel: '',
    account: '',
    password: '',
    confirmPassword: '',
    resetCode: '',
    resetSending: false,
    resetCooldown: 0,
    resetNotice: '',
    server: '',
    serverLocked: false,
    showServerModal: false,
    pendingServer: 'Asia',
    serverOptions: auth.SERVER_OPTIONS,
    serverSubmitting: false,
    // 設定（本頁覆蓋顯示，不另開頁）
    showSettings: false,
    ...buildMainUi('sound'),
    tab: 'sound',
    volAll: 10,
    volMusic: 10,
    volVoice: 10,
    volSfx: 10,
    gameLangs: ['繁體中文', '简体中文', 'English', 'Português'],
    gameLangIndex: 0,
    voiceLangs: ['華語', '英語'],
    voiceLangIndex: 0
  },

  applyGameData() {
    this.setData(buildMainUi(this.data.tab));
  },

  onReady: updateSafeArea,
  onResize: updateSafeArea,

  onLoad() {
    updateSafeArea.call(this);
    const session = this.checkLogin();
    gameData.setActiveLang(langFromIndex(this.data.gameLangIndex));
    this.applyGameData();
    if (session) {
      if (!session.user.server && session.user.accountType !== 'test') {
        this.setData({ showServerModal: true, pendingServer: 'Asia' });
      } else {
        this.playWelcomeBanner();
      }
      if (typeof wx !== 'undefined' && typeof wx.request === 'function') {
        this.syncSession();
      }
    }
    if (typeof wx !== 'undefined' && typeof wx.request === 'function') {
      gameData.syncGameData();
    }
  },

  onUnload() {
    this._pageActive = false;
    unwatchSafeArea(this);
    gameData.stopLiveSync(this);
    cleanupGameDataSub(this);
    clearBannerTimers(this);
    clearResetCooldown(this);
    if (this._syncTimer) {
      clearTimeout(this._syncTimer);
      this._syncTimer = null;
    }
  },

  onShow() {
    this._pageActive = true;
    this._openingAccount = false;
    watchSafeArea(this);
    const session = this.checkLogin();
    this.applyGameData();
    if (!this._unsubGameData) {
      this._unsubGameData = gameData.subscribe(() => this.applyGameData());
    }
    if (typeof wx !== 'undefined' && typeof wx.request === 'function') {
      gameData.startLiveSync(this);
      if (session && !this._syncingSession) {
        this.syncSession();
      }
    }
  },

  onPress,
  onRelease,
  onPreviewTap,

  onHide() {
    this._pageActive = false;
    unwatchSafeArea(this);
    gameData.stopLiveSync(this);
    cleanupGameDataSub(this);
    this.onRelease();
    if (this.data.entryPressed) this.setData({ entryPressed: false });
  },

  // 已登入進入背景頁／登入成功：頂部歡迎提示滑下 → 停 2 秒 → 收回
  playWelcomeBanner() {
    clearBannerTimers(this);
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

  // 進入「背景」頁前讀取本機已驗證的登入階段（不會信任舊版無 token 標記）
  checkLogin() {
    const session = auth.getStoredSession();
    if (!session) {
      this.setData({
        loggedIn: false,
        showLogin: true,
        showEntry: false,
        showServerModal: false,
        uid: '',
        accountLabel: '',
        accountType: 'normal',
        accountTypeLabel: '',
        server: '',
        serverLocked: false
      });
      return null;
    }
    this.setData({
      loggedIn: true,
      showLogin: false,
      ...sessionPatch(session.user)
    });
    return session;
  },

  syncSession() {
    if (this._syncingSession) return Promise.resolve(null);
    this._syncingSession = true;
    return auth.fetchSession()
      .then((session) => {
        this._syncingSession = false;
        if (!session) return null;
        const patch = {
          loggedIn: true,
          showLogin: false,
          ...sessionPatch(session.user)
        };
        if (session.user.accountType === 'test' || session.user.server) {
          patch.showServerModal = false;
        }
        this.setData(patch);
        if (patch.gameLangIndex !== undefined) {
          gameData.setActiveLang(langFromIndex(patch.gameLangIndex));
        }
        return session;
      })
      .catch((err) => {
        this._syncingSession = false;
        if (err && (err.status === 401 || err.code === 'UNAUTHORIZED')) {
          this.setData({
            loggedIn: false,
            showLogin: true,
            showEntry: false,
            showSettings: false,
            showServerModal: false,
            showWelcomeBanner: false,
            bannerIn: false,
            uid: '',
            accountLabel: '',
            accountType: 'normal',
            accountTypeLabel: '',
            server: '',
            serverLocked: false,
            authError: err.message || '登入階段已失效，請重新登入'
          });
          return null;
        }
        showToast((err && err.message) || '無法同步帳號狀態');
        return null;
      });
  },

  // 只允許安全區內的開始／入口層接收點按，彈窗開啟後的遲到事件無效。
  canUseSurface() {
    const { loggedIn, showLogin, showSettings, showLogoutConfirm, showServerModal, submitting } = this.data;
    return loggedIn && !showLogin && !showSettings && !showLogoutConfirm && !showServerModal && !submitting && !this._entering;
  },

  onBlankTap() {
    if (!this.canUseSurface() || this.data.showEntry) return;
    if (!this.data.server) {
      this.setData({ showServerModal: true, pendingServer: this.data.pendingServer || 'Asia' });
      showToast('請先選擇伺服器');
      return;
    }
    this.setData({ showEntry: true });
  },

  canEnterGame() {
    return this.data.showEntry && Boolean(this.data.server) && this.canUseSurface();
  },

  onEntryTouch(e) {
    this.setData({ entryPressed: e.type === 'touchstart' && this.canEnterGame() });
  },

  // 只在微信判定為 tap 後進入；滑動或取消觸控不會換頁。首次進入須先建立角色取得伺服器 UID。
  onEntryTap() {
    if (!this.canEnterGame()) return;
    this._entering = true;
    if (this.data.entryPressed) this.setData({ entryPressed: false });
    const redirect = () => {
      gameState.resetState();
      wx.redirectTo({
        url: '/pages/game/game',
        fail: () => {
          this._entering = false;
          showToast('未能進入遊戲，請重試');
        }
      });
    };
    if (this.data.uid) {
      redirect();
      return;
    }
    return auth.enterGame()
      .then(({ user }) => {
        this.setData(sessionPatch(user));
        redirect();
      })
      .catch((err) => {
        this._entering = false;
        if (err && (err.status === 401 || err.code === 'UNAUTHORIZED')) {
          this.setData({
            loggedIn: false,
            showLogin: true,
            showEntry: false,
            showSettings: false,
            showServerModal: false,
            showWelcomeBanner: false,
            bannerIn: false,
            uid: '',
            accountLabel: '',
            accountType: 'normal',
            accountTypeLabel: '',
            server: '',
            serverLocked: false,
            authError: err.message || '登入階段已失效，請重新登入'
          });
          return;
        }
        if (err && err.code === 'SERVER_REQUIRED') {
          this.setData({
            showEntry: false,
            showServerModal: true,
            pendingServer: this.data.pendingServer || 'Asia'
          });
        }
        showToast((err && err.message) || '未能建立角色，請重試');
      });
  },

  noop() {},

  // 右上角按鈕
  onLoginTap() {
    this.setData({ showLogin: true, authError: '' });
  },

  // ---------- 登入、註冊與忘記密碼面板 ----------
  onLoginCloseTap(e) {
    if (this.data.submitting) return;
    const key = e && e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.key;
    if (key === 'back' && (this.data.authMode === 'register' || this.data.authMode === 'forgot')) {
      this.setData({
        authMode: 'login',
        password: '',
        confirmPassword: '',
        resetCode: '',
        resetNotice: '',
        authError: ''
      });
      return;
    }
    this.setData({ showLogin: false, authError: '' });
  },

  onSwitchAuthMode() {
    if (this.data.submitting) return;
    const nextMode = (this.data.authMode === 'register' || this.data.authMode === 'forgot') ? 'login' : 'register';
    this.setData({
      authMode: nextMode,
      password: '',
      confirmPassword: '',
      resetCode: '',
      resetNotice: '',
      authError: ''
    });
  },

  onForgotTap() {
    if (this.data.submitting) return;
    this.setData({
      authMode: 'forgot',
      password: '',
      confirmPassword: '',
      resetCode: '',
      resetNotice: '',
      authError: ''
    });
  },

  onAccountInput(e) {
    this.setData({ account: e.detail.value, authError: '' });
  },

  onResetCodeInput(e) {
    this.setData({ resetCode: e.detail.value, authError: '' });
  },

  onPasswordInput(e) {
    this.setData({ password: e.detail.value, authError: '' });
  },

  onConfirmPasswordInput(e) {
    this.setData({ confirmPassword: e.detail.value, authError: '' });
  },

  onSendResetCodeTap() {
    if (this.data.resetSending || this.data.resetCooldown > 0 || this.data.submitting) return;
    const account = (this.data.account || '').trim();
    if (!account) {
      this.setData({ authError: '請先輸入使用者名稱或已綁定信箱' });
      return;
    }
    this.setData({ resetSending: true, authError: '', resetNotice: '' });
    return auth.requestPasswordReset(account)
      .then((payload) => {
        const notice = (payload && payload.message) || '驗證碼已送出，請查看電子郵件';
        this.setData({ resetSending: false, resetNotice: notice });
        startResetCooldown(this, (payload && payload.cooldownSeconds) || 60);
        showToast('驗證碼已送出');
      })
      .catch((err) => {
        const message = (err && err.message) || '發送驗證碼失敗，請稍後再試';
        this.setData({ resetSending: false, authError: message });
        if (err && err.code === 'RESET_COOLDOWN' && err.retryAfter > 0) {
          startResetCooldown(this, err.retryAfter);
        }
        showToast(message);
      });
  },

  onEnterGameTap() {
    if (this.data.submitting) return;
    const account = (this.data.account || '').trim();
    const password = this.data.password || '';
    const isForgot = this.data.authMode === 'forgot';
    const isRegister = this.data.authMode === 'register';

    if (isForgot) {
      const code = (this.data.resetCode || '').trim();
      if (!account || !code || !password) {
        this.setData({ authError: '請輸入帳號、驗證碼與新密碼' });
        return;
      }
      if (password.length < 6) {
        this.setData({ authError: '新密碼至少需 6 個字元' });
        return;
      }
      if (password !== this.data.confirmPassword) {
        this.setData({ authError: '兩次輸入的密碼不一致' });
        return;
      }
      this.setData({ submitting: true, authError: '' });
      return auth.resetPassword(account, code, password)
        .then(() => {
          clearResetCooldown(this);
          this.setData({
            submitting: false,
            authMode: 'login',
            resetCode: '',
            resetNotice: '',
            resetCooldown: 0,
            password: '',
            confirmPassword: '',
            authError: ''
          });
          showToast('密碼已重設，請使用新密碼登入');
        })
        .catch((err) => {
          const message = (err && err.message) || '重設密碼失敗，請稍後再試';
          this.setData({ submitting: false, authError: message });
          showToast(message);
        });
    }

    if (!account || !password) {
      this.setData({ authError: '請輸入帳號與密碼' });
      return;
    }
    if (isRegister) {
      if (password.length < 6) {
        this.setData({ authError: '密碼至少需 6 個字元' });
        return;
      }
      if (password !== this.data.confirmPassword) {
        this.setData({ authError: '兩次輸入的密碼不一致' });
        return;
      }
    }

    this.setData({ submitting: true, authError: '' });
    const request = isRegister
      ? auth.register(account, password)
      : auth.login(account, password);

    return request
      .then(({ user, switchedToInternal }) => {
        const needsServer = user.accountType !== 'test' && !user.server;
        this.setData({
          submitting: false,
          loggedIn: true,
          showLogin: false,
          showEntry: false,
          authMode: 'login',
          password: '',
          confirmPassword: '',
          resetCode: '',
          resetNotice: '',
          authError: '',
          showServerModal: needsServer,
          pendingServer: needsServer ? 'Asia' : (user.server || 'Asia'),
          ...sessionPatch(user)
        });
        if (switchedToInternal && typeof wx !== 'undefined' && typeof wx.request === 'function') {
          gameData.syncGameData();
        }
        if (!needsServer) this.playWelcomeBanner();
      })
      .catch((err) => {
        const message = (err && err.message) || '連線失敗，請稍後再試';
        this.setData({ submitting: false, authError: message });
        showToast(message);
      });
  },

  // ---------- 伺服器顯示與首次選服彈窗 ----------
  onServerPillTap() {
    const { loggedIn, showEntry, showLogin, showSettings, showLogoutConfirm, server, accountType } = this.data;
    if (!loggedIn || showEntry || showLogin || showSettings || showLogoutConfirm) return;
    if (!server) {
      this.setData({ showServerModal: true, pendingServer: this.data.pendingServer || 'Asia' });
      return;
    }
    if (accountType === 'test') {
      showToast('測試帳號伺服器固定為 Develop，無法更改');
      return;
    }
    showToast('伺服器選定後無法更改');
  },

  onServerOptionTap(e) {
    if (this.data.serverSubmitting || this.data.serverLocked || this.data.accountType === 'test') return;
    const server = e && e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.server;
    if (auth.SERVER_OPTIONS.some(opt => opt.id === server)) {
      this.setData({ pendingServer: server });
    }
  },

  onServerCancelTap() {
    if (this.data.serverSubmitting) return;
    this.setData({ showServerModal: false });
  },

  onServerConfirmTap() {
    if (this.data.serverSubmitting) return;
    if (this.data.serverLocked || this.data.accountType === 'test') {
      this.setData({ showServerModal: false });
      return;
    }
    const chosen = this.data.pendingServer;
    if (!auth.SERVER_OPTIONS.some(opt => opt.id === chosen)) {
      showToast('請先選擇伺服器');
      return;
    }
    this.setData({ serverSubmitting: true });
    return auth.selectServer(chosen)
      .then(({ user }) => {
        this.setData({
          serverSubmitting: false,
          showServerModal: false,
          ...sessionPatch(user)
        });
        this.playWelcomeBanner();
      })
      .catch((err) => {
        this.setData({ serverSubmitting: false });
        if (err && (err.status === 401 || err.code === 'UNAUTHORIZED')) {
          this.setData({
            loggedIn: false,
            showLogin: true,
            showServerModal: false,
            showEntry: false,
            uid: '',
            accountLabel: '',
            accountType: 'normal',
            accountTypeLabel: '',
            server: '',
            serverLocked: false,
            authError: err.message || '登入階段已失效，請重新登入'
          });
          return;
        }
        if (err && (err.code === 'SERVER_ALREADY_LOCKED' || err.code === 'SERVER_LOCKED_DEVELOP') && err.server) {
          this.setData({
            server: err.server,
            serverLocked: true,
            showServerModal: false
          });
        }
        showToast((err && err.message) || '設定伺服器失敗，請重試');
      });
  },

  // ---------- 設定（覆蓋層，直接顯示） ----------
  syncSettingsToCloud() {
    if (!this.data.loggedIn || !auth.getStoredSession()) return;
    if (typeof wx === 'undefined' || typeof wx.request !== 'function') return;
    if (this._syncTimer) clearTimeout(this._syncTimer);
    this._syncTimer = setTimeout(() => {
      this._syncTimer = null;
      const { volAll, volMusic, volVoice, volSfx, gameLangIndex, voiceLangIndex } = this.data;
      auth.saveUserData({
        settings: { volAll, volMusic, volVoice, volSfx, gameLangIndex, voiceLangIndex }
      }).catch(() => {});
    }, 400);
  },

  onSettingsTap() {
    this.setData({ showSettings: true });
  },

  onSettingsCloseTap() {
    this.setData({ showSettings: false });
  },

  onTabTap(e) {
    const tab = e.currentTarget.dataset.key;
    if (!tab || !TAB_LABELS[tab]) return;
    const found = Array.isArray(this.data.tabs) ? this.data.tabs.find(item => item.id === tab) : null;
    this.setData({ tab, tabLabel: found ? found.label : TAB_LABELS[tab] });
  },

  onVolumeChange(e) {
    const key = e.currentTarget.dataset.key;
    if (!key) return;
    this.setData({ [key]: e.detail.value });
    this.syncSettingsToCloud();
  },

  onGameLangChange(e) {
    const nextIndex = Number(e.detail.value);
    this.setData({ pressed: '', gameLangIndex: nextIndex });
    gameData.setActiveLang(langFromIndex(nextIndex));
    this.syncSettingsToCloud();
  },

  onVoiceLangChange(e) {
    this.setData({ pressed: '', voiceLangIndex: Number(e.detail.value) });
    this.syncSettingsToCloud();
  },

  onUserCenterTap() {
    if (!this.data.loggedIn || !auth.getStoredSession()) {
      showToast('請先登入帳號');
      this.setData({ showSettings: false, showLogin: true, authError: '' });
      return;
    }
    if (this._openingAccount) return;
    this._openingAccount = true;
    wx.navigateTo({
      url: '/pages/account/account',
      fail: () => {
        this._openingAccount = false;
        showToast('無法開啟帳號中心，請重試');
      }
    });
  },

  // ---------- 登出 ----------
  onLogoutTap() {
    this.setData({ showLogoutConfirm: true });
  },

  onLogoutCancelTap() {
    this.setData({ showLogoutConfirm: false });
  },

  onLogoutConfirmTap() {
    if (this._syncTimer) {
      clearTimeout(this._syncTimer);
      this._syncTimer = null;
    }
    clearBannerTimers(this);
    clearResetCooldown(this);
    gameState.resetState();
    auth.logout();
    // 確定切換帳號：清登入階段並回到登入面板
    this.setData({
      showLogoutConfirm: false,
      loggedIn: false,
      showLogin: true,
      authMode: 'login',
      submitting: false,
      authError: '',
      password: '',
      confirmPassword: '',
      resetCode: '',
      resetSending: false,
      resetCooldown: 0,
      resetNotice: '',
      uid: '',
      accountLabel: '',
      accountType: 'normal',
      accountTypeLabel: '',
      server: '',
      serverLocked: false,
      showServerModal: false,
      pendingServer: 'Asia',
      serverSubmitting: false,
      showWelcomeBanner: false,
      bannerIn: false,
      showEntry: false,
      showSettings: false
    });
  }
});
