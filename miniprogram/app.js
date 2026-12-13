const auth = require('./services/auth')

App({
  globalData: {
    user: null,
    token: ''
  },

  onLaunch() {
    const token = wx.getStorageSync('token') || ''
    this.globalData.token = token
    if (!token) {
      // 沒 token 就靜默登入，失敗也讓使用者先看到介面（唯讀模式）
      auth.login().then((res) => {
        this.globalData.token = res.token
        this.globalData.user = res.user
      }).catch(() => {})
    }
  }
})
