const { detectLanguageCode } = require('../../utils/lang.js');
const { computeSafe } = require('../../utils/safe.js');

const LOGO_HOLD = 2000;
const WARN_HOLD = 2500;
const FADE = 450;
const FADE_GAP = 60;
const NEXT_PAGE = '/pages/main/main';

Page({
  data: {
    stage: 'logo',
    show: true,
    langCode: 'zh',
    padLeftPx: 0,
    padRightPx: 0
  },

  onLoad() {
    const safe = computeSafe();
    this.setData({ padLeftPx: safe.left, padRightPx: safe.right });
    // LOGO 階段就開始識別裝置語言（顯示在左下角代號）
    const langCode = detectLanguageCode();
    const app = typeof getApp === 'function' ? getApp() : null;
    if (app && app.globalData) app.globalData.langCode = langCode;
    this.setData({ langCode });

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
