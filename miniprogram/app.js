App({
  globalData: {
    user: null,
    token: ''
  },

  onLaunch() {
    // 目前是本機版：資料存在 storage，不需要登入。
    // M2 接上 /api/login 後，這裡改成 auth.login() 取得 token（services/auth.js 已備好）。
    this.globalData.token = wx.getStorageSync('token') || ''
  }
})
