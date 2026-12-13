// 後端介面層：頁面只能透過這裡拿資料，不准直接寫 wx.request
// 後端還沒接好之前，用 MOCK 讓介面可以先跑起來（M2 完成後把 USE_MOCK 設 false）
const { request } = require('../utils/request')
const { todayStr } = require('../utils/format')

const USE_MOCK = true

const MOCK_CHORES = [
  {
    id: 1,
    title: '廚房洗碗',
    place: '廚房',
    rule_kind: 'daily',
    rule_payload: {},
    next_due: todayStr(),
    done: false
  },
  {
    id: 2,
    title: '倒垃圾',
    place: '廚房',
    rule_kind: 'weekly',
    rule_payload: { days: [1, 3, 5] },
    next_due: todayStr(),
    done: false
  },
  {
    id: 3,
    title: '拖地',
    place: '客廳',
    rule_kind: 'interval',
    rule_payload: { days: 3 },
    next_due: todayStr(),
    done: true
  }
]

function delay(data, ms = 220) {
  return new Promise((resolve) => setTimeout(() => resolve(JSON.parse(JSON.stringify(data))), ms))
}

function listToday(date) {
  if (USE_MOCK) return delay(MOCK_CHORES)
  return request({ url: '/api/chores?date=' + (date || todayStr()) })
}

function listAll() {
  if (USE_MOCK) return delay(MOCK_CHORES)
  return request({ url: '/api/chores' })
}

function completeChore(id, via = 'app') {
  if (USE_MOCK) {
    const item = MOCK_CHORES.find((c) => c.id === id)
    if (item) item.done = true
    return delay({ ok: true })
  }
  return request({ url: '/api/chores/' + id + '/complete', method: 'POST', data: { via } })
}

function createChore(payload) {
  if (USE_MOCK) return delay({ id: Date.now(), ...payload })
  return request({ url: '/api/chores', method: 'POST', data: payload })
}

function stats(range = 'week') {
  if (USE_MOCK) return delay({ total: 12, done: 9, rate: 0.75, streak: 4 })
  return request({ url: '/api/stats?range=' + range })
}

function me() {
  if (USE_MOCK) return delay({ nickname: '測試使用者', role: 'member' })
  return request({ url: '/api/me' })
}

module.exports = { listToday, listAll, completeChore, createChore, stats, me, USE_MOCK }
