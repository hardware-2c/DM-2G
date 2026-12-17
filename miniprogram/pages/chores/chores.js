const api = require('../../services/api')
const fmt = require('../../utils/format')

const PLACES = ['廚房', '客廳', '浴室', '房間', '陽台', '玄關']

function weekdayList(selected) {
  const names = ['一', '二', '三', '四', '五', '六', '日']
  return names.map((t, i) => ({ v: i + 1, t, on: (selected || []).indexOf(i + 1) >= 0 }))
}

function emptyForm() {
  return { title: '', place: '廚房', rule_kind: 'daily', weeklyDays: [], intervalDays: 3 }
}

Page({
  data: {
    items: [],
    loading: true,
    showForm: false,
    editingId: null,
    places: PLACES,
    weekdays: weekdayList([]),
    form: emptyForm()
  },

  onShow() {
    this.load()
  },

  load() {
    this.setData({ loading: true })
    return api.listAll().then((items) => {
      this.setData({
        items: items.map((c) => ({
          ...c,
          ruleText: fmt.ruleText(c),
          nextText: c.active ? '下次 ' + (c.next_due || '—') : '已停用'
        })),
        loading: false
      })
    }).catch(() => {
      this.setData({ loading: false })
      wx.showToast({ title: '載入失敗', icon: 'none' })
    })
  },

  onAdd() {
    this.setData({ showForm: true, editingId: null, form: emptyForm(), weekdays: weekdayList([]) })
  },

  onCancel() {
    this.setData({ showForm: false, editingId: null, form: emptyForm(), weekdays: weekdayList([]) })
  },

  onEdit(e) {
    const id = e.currentTarget.dataset.id
    const c = this.data.items.find((x) => x.id === id)
    if (!c) return
    const p = c.rule_payload || {}
    this.setData({
      showForm: true,
      editingId: id,
      weekdays: weekdayList(c.rule_kind === 'weekly' ? p.days : []),
      form: {
        title: c.title,
        place: c.place,
        rule_kind: c.rule_kind,
        weeklyDays: c.rule_kind === 'weekly' ? (p.days || []) : [],
        intervalDays: c.rule_kind === 'interval' ? (p.days || 3) : 3
      }
    })
  },

  onTitle(e) {
    this.setData({ 'form.title': e.detail.value })
  },

  onPlace(e) {
    this.setData({ 'form.place': e.currentTarget.dataset.place })
  },

  onRule(e) {
    this.setData({ 'form.rule_kind': e.currentTarget.dataset.kind })
  },

  onWeekday(e) {
    const v = Number(e.currentTarget.dataset.v)
    const days = this.data.form.weeklyDays.slice()
    const i = days.indexOf(v)
    if (i >= 0) days.splice(i, 1)
    else days.push(v)
    days.sort((a, b) => a - b)
    this.setData({ 'form.weeklyDays': days, weekdays: weekdayList(days) })
  },

  onInterval(e) {
    const n = Math.max(1, Math.min(90, Number(e.detail.value) || 1))
    this.setData({ 'form.intervalDays': n })
  },

  onSave() {
    const f = this.data.form
    const title = String(f.title || '').trim()
    if (!title) {
      wx.showToast({ title: '請輸入家務名稱', icon: 'none' })
      return
    }
    if (f.rule_kind === 'weekly' && !f.weeklyDays.length) {
      wx.showToast({ title: '選一個星期', icon: 'none' })
      return
    }
    let payload = {}
    if (f.rule_kind === 'weekly') payload = { days: f.weeklyDays }
    if (f.rule_kind === 'interval') payload = { days: f.intervalDays }

    const body = { title, place: f.place, rule_kind: f.rule_kind, rule_payload: payload }
    const job = this.data.editingId
      ? api.updateChore(this.data.editingId, body)
      : api.createChore(body)

    job.then(() => {
      this.setData({ showForm: false, editingId: null, form: emptyForm() })
      wx.showToast({ title: '已儲存', icon: 'none' })
      this.load()
    }).catch(() => wx.showToast({ title: '儲存失敗', icon: 'none' }))
  },

  onDelete(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '刪除家務',
      content: '刪除後不再出現在今日清單，過往紀錄保留。',
      confirmText: '刪除',
      confirmColor: '#D9534F',
      success: (r) => {
        if (!r.confirm) return
        api.removeChore(id).then(() => this.load())
      }
    })
  }
})
