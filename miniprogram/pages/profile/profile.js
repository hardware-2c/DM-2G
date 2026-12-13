const api = require('../../services/api')
const auth = require('../../services/auth')

Page({
  data: {
    user: null,
    stats: null,
    devices: []
  },

  onShow() {
    api.me().then((user) => this.setData({ user })).catch(() => {})
    api.stats('week').then((s) => {
      this.setData({
        stats: {
          ...s,
          ratePercent: Math.round((s.rate || 0) * 100)
        }
      })
    }).catch(() => {})
    // 已綁定裝置：M3 (#19) 接上 /api/me 的 devices 欄位
    this.setData({ devices: [] })
  },

  goChores() {
    wx.navigateTo({ url: '/pages/chores/chores' })
  },

  onPair() {
    wx.showToast({ title: '配對功能開發中（#19）', icon: 'none' })
  },

  onLogout() {
    auth.logout()
  }
})
