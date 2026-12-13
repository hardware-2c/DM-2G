const api = require('../../services/api')
const fmt = require('../../utils/format')

Page({
  data: {
    items: [],
    loading: true
  },

  onShow() {
    this.load()
  },

  load() {
    this.setData({ loading: true })
    return api.listAll().then((items) => {
      this.setData({
        items: items.map((c) => ({ ...c, ruleText: fmt.ruleText(c) })),
        loading: false
      })
    }).catch(() => {
      this.setData({ loading: false })
      wx.showToast({ title: '載入失敗', icon: 'none' })
    })
  },

  onAdd() {
    // 表單與 API 在 #18 接上；先明確告訴使用者還沒開
    wx.showToast({ title: '新增家務開發中（#18）', icon: 'none' })
  },

  back() {
    wx.navigateBack()
  }
})
