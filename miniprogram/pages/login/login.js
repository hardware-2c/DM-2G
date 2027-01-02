const { detectLanguageCode } = require('../../utils/lang.js');
const { updateSafeArea, watchSafeArea, unwatchSafeArea } = require('../../utils/safe.js');

const LOGO_HOLD = 2000;
const WARN_HOLD = 2500;
const FADE = 450;
const FADE_GAP = 60;
const NEXT_PAGE = '/pages/main/main';

Page({
  data: {
    stage: 'logo',
    show: true,
    safeStyle: ''
  },

  onReady: updateSafeArea,
  onResize: updateSafeArea,
  onShow() {
    watchSafeArea(this);
  },
  onHide() {
    unwatchSafeArea(this);
  },

  onLoad() {
    updateSafeArea.call(this);
    // 啟動時靜默識別裝置語言並寫入全域資料，不在畫面顯示
    const langCode = detectLanguageCode();
    const app = typeof getApp === 'function' ? getApp() : null;
    if (app && app.globalData) app.globalData.langCode = langCode;

    this._timers = [];
    const after = (ms, fn) => {
      const id = setTimeout(fn, ms);
      this._timers.push(id);
    };

    let t = LOGO_HOLD;
    // LOGO 漸出
    after(t, () => this.setData({ show: false }));

    t += FADE;
    // 切去警告（先以透明渲染），下一拍再漸入
    after(t, () => this.setData({ stage: 'warning', show: false }));
    t += FADE_GAP;
    after(t, () => this.setData({ show: true }));

    // 警告停留 2.5 秒後自動漸出
    t += WARN_HOLD;
    after(t, () => this.setData({ show: false }));

    t += FADE;
    after(t, () => this.goNext());
  },

  onUnload() {
    unwatchSafeArea(this);
    (this._timers || []).forEach((id) => clearTimeout(id));
    this._timers = [];
  },

  goNext() {
    if (this._navigated) return;
    this._navigated = true;
    wx.redirectTo({
      url: NEXT_PAGE
    });
  }
});
