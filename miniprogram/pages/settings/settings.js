const TAB_LABELS = {
  sound: '聲音',
  lang: '語言',
  account: '帳號'
};

Page({
  data: {
    tab: 'sound',
    tabLabel: '聲音',
    closeTop: 12,
    closeRight: 90,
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
    this.layoutCloseBtn();
  },

  // 右上角關閉按鈕要避開微信膠囊（⋯／◎）：放到膠囊左邊、垂直置中對齊
  layoutCloseBtn() {
    let closeTop = 12;
    let closeRight = 90;
    try {
      const win = (typeof wx.getWindowInfo === 'function' ? wx.getWindowInfo() : wx.getSystemInfoSync()) || {};
      const width = win.windowWidth || 0;
      const height = win.windowHeight || 0;
      let rect = null;
      if (typeof wx.getMenuButtonBoundingClientRect === 'function') {
        rect = wx.getMenuButtonBoundingClientRect();
      }
      const reservedX = height > 0 ? Math.round(height * 0.04875) : 0;
      const safeTopInset = (win.safeArea && typeof win.safeArea.top === 'number') ? Math.round(win.safeArea.top) : 0;
      const topMin = Math.max(reservedX, safeTopInset + reservedX);
      if (rect && rect.height > 0 && width > 0) {
        const btnSize = Math.round(height * 0.046);        // .close-x 高度 4.6vh
        const centerTop = Math.round(rect.top + (rect.height - btnSize) / 2);
        closeTop = Math.max(topMin, centerTop);
        closeRight = Math.round(width - rect.left + 10);   // 膠囊左緣再往左 10px
      } else if (width > 0 && height > 0) {
        closeTop = topMin;
        closeRight = Math.round(width * 0.12);
      }
    } catch (e) {
      // 用預設值
    }
    this.setData({ closeTop, closeRight });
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

  onCloseTap() {
    wx.navigateBack();
  }
});
