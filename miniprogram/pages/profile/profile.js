const api = require('../../services/api')

Page({
  data: {
    user: null,
    stats: { done: 0, expected: 0, total: 0, ratePercent: 0, streak: 0 },
    todayUndone: 0,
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
    api.listToday().then((items) => {
      this.setData({ todayUndone: items.filter((c) => !c.done).length })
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

  onReset() {
    wx.showModal({
      title: '清空本機資料',
      content: '會刪掉所有家務與打卡紀錄（目前資料只存這台手機）。',
      confirmText: '清空',
      confirmColor: '#D9534F',
      success: (r) => {
        if (!r.confirm) return
        wx.clearStorageSync()
        wx.reLaunch({ url: '/pages/today/today' })
      }
    })
  }
})
