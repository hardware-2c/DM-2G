const api = require('../../services/api')
const fmt = require('../../utils/format')

Page({
  data: {
    items: [],
    undone: 0,
    doneCount: 0,
    loading: true,
    dateText: ''
  },

  onShow() {
    const now = new Date()
    this.setData({ dateText: fmt.monthDayCN(fmt.todayStr(now)) + ' ' + fmt.weekdayCN(now) })
    this.load()
  },

  onPullDownRefresh() {
    this.load().then(() => wx.stopPullDownRefresh())
  },

  load() {
    this.setData({ loading: true })
    return api.listToday(fmt.todayStr()).then((items) => {
      const list = items.map((c) => ({ ...c, ruleText: fmt.ruleText(c) }))
      this.setData({
        items: list,
        undone: list.filter((c) => !c.done).length,
        doneCount: list.filter((c) => c.done).length,
        loading: false
      })
    }).catch(() => {
      this.setData({ loading: false })
      wx.showToast({ title: '載入失敗', icon: 'none' })
    })
  },

  onToggle(e) {
    const id = e.currentTarget.dataset.id
    const item = this.data.items.find((c) => c.id === id)
    if (!item || item.done) return
    api.completeChore(id, 'app').then(() => {
      wx.showToast({ title: '完成了', icon: 'none' })
      this.load()
    }).catch(() => {
      wx.showToast({ title: '打卡失敗', icon: 'none' })
    })
  },

  goChores() {
    wx.navigateTo({ url: '/pages/chores/chores' })
  }
})
