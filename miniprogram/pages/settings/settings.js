const TAB_LABELS = {
  sound: '聲音',
  lang: '語言',
  account: '帳號'
};

Page({
  data: {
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
