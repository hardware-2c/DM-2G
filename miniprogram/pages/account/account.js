const auth = require('../../utils/auth.js');
const { updateSafeArea, watchSafeArea, unwatchSafeArea } = require('../../utils/safe.js');

function showToast(title) {
  if (typeof wx !== 'undefined' && typeof wx.showToast === 'function') {
    wx.showToast({ title, icon: 'none' });
  }
}

Page({
  data: {
    safeStyle: '',
    url: '',
    portalUrl: '',
    webError: false,
    error: ''
  },

  onReady: updateSafeArea,
  onShow() {
    watchSafeArea(this);
  },
  onHide() {
    unwatchSafeArea(this);
  },
  onUnload() {
    unwatchSafeArea(this);
  },
  onResize: updateSafeArea,

  onLoad() {
    updateSafeArea.call(this);
    const portalUrl = `${auth.getApiBaseUrl()}/account`;
    this.setData({ portalUrl, webError: false, error: '' });
    if (!auth.getStoredSession()) {
      showToast('請先登入帳號');
      this.setData({ error: '請先登入帳號後再開啟帳號中心' });
      if (typeof wx !== 'undefined' && typeof wx.navigateBack === 'function') {
        wx.navigateBack({ delta: 1 });
      }
      return null;
    }
    return auth.createPortalTicket()
      .then((ticket) => {
        this.setData({
          url: `${portalUrl}#ticket=${encodeURIComponent(ticket)}`,
          webError: false,
          error: ''
        });
      })
      .catch((err) => {
        if (err && (err.status === 401 || err.code === 'UNAUTHORIZED')) {
          showToast(err.message || '登入階段已失效，請重新登入');
          this.setData({ error: err.message || '登入階段已失效，請重新登入' });
          if (typeof wx !== 'undefined' && typeof wx.navigateBack === 'function') {
            wx.navigateBack({ delta: 1 });
          }
          return;
        }
        this.setData({
          webError: true,
          error: (err && err.message) || '未能取得帳號中心登入憑證，可改複製以下網址於瀏覽器開啟'
        });
      });
  },

  onWebLoad() {
    this.setData({ webError: false, error: '' });
  },

  onWebError() {
    this.setData({
      webError: true,
      error: '此環境無法在內建視窗載入帳號中心（可能尚未設定業務域名或後端未就緒），可複製網址於瀏覽器開啟'
    });
  },

  onCopyUrl() {
    const target = this.data.portalUrl || `${auth.getApiBaseUrl()}/account`;
    if (typeof wx !== 'undefined' && typeof wx.setClipboardData === 'function') {
      wx.setClipboardData({
        data: target,
        success: () => showToast('已複製網址')
      });
    } else {
      showToast('請手動複製上方網址');
    }
  },

  onBack() {
    if (typeof wx !== 'undefined' && typeof wx.navigateBack === 'function') {
      wx.navigateBack({ delta: 1 });
    }
  }
});
