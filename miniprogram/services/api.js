// 後端介面層：頁面只能透過這裡拿資料，不准直接寫 wx.request
// 目前是本機版（store.js，資料存在手機 storage，關掉再開還在），
// 欄位與 API 契約一致：M2 接上 Neon 時把 store 換成 request 即可，頁面不用改。
const store = require('./store')
const sch = require('../utils/schedule')

function ready() {
  store.seed(sch.todayStr())
}

function decorate(chore, today) {
  return Object.assign({}, chore, {
    done: !!chore.done,
    overdue: sch.overdueDays(chore, today)
  })
}

function listToday(date) {
  ready()
  const today = date || sch.todayStr()
  const chores = store.readChores().filter((c) => c.active)
  const logs = store.readLogs().filter((l) => l.done_on === today)
  const doneIds = logs.map((l) => l.chore_id)

  const due = chores.filter((c) => c.next_due && c.next_due <= today)
  const doneToday = chores.filter((c) => doneIds.indexOf(c.id) >= 0)
  const seen = {}
  const merged = []
  due.concat(doneToday).forEach((c) => {
    if (seen[c.id]) return
    seen[c.id] = true
    merged.push(decorate(Object.assign({}, c, { done: doneIds.indexOf(c.id) >= 0 }), today))
  })
  return Promise.resolve(merged)
}

function listAll() {
  ready()
  const today = sch.todayStr()
  return Promise.resolve(store.readChores().map((c) => decorate(Object.assign({}, c, { done: false }), today)))
}

function createChore(payload) {
  ready()
  const today = sch.todayStr()
  const list = store.readChores()
  const chore = {
    id: store.nextId(list),
    title: String(payload.title || '').trim(),
    place: payload.place || '',
    rule_kind: payload.rule_kind || 'daily',
    rule_payload: payload.rule_payload || {},
    anchor: today,
    active: true
  }
  chore.next_due = sch.firstDue(chore, today)
  list.push(chore)
  store.writeChores(list)
  return Promise.resolve(chore)
}

function updateChore(id, patch) {
  ready()
  const today = sch.todayStr()
  const list = store.readChores()
  const i = list.findIndex((c) => c.id === id)
  if (i < 0) return Promise.reject(new Error('NOT_FOUND'))
  const merged = Object.assign({}, list[i], patch)
  if (patch.rule_kind || patch.rule_payload) {
    merged.next_due = sch.firstDue(merged, today) // 規則改了要重算下一次
  }
  list[i] = merged
  store.writeChores(list)
  return Promise.resolve(merged)
}

function removeChore(id) {
  ready()
  store.writeChores(
    store.readChores().map((c) => (c.id === id ? Object.assign({}, c, { active: false }) : c))
  )
  return Promise.resolve({ ok: true })
}

function completeChore(id, via) {
  ready()
  const today = sch.todayStr()
  const list = store.readChores()
  const i = list.findIndex((c) => c.id === id)
  if (i < 0) return Promise.reject(new Error('NOT_FOUND'))

  const logs = store.readLogs()
  const already = logs.some((l) => l.chore_id === id && l.done_on === today)
  if (!already) {
    logs.push({
      id: logs.length + 1,
      chore_id: id,
      done_on: today,
      done_at: Date.now(),
      via: via || 'app'
    })
    store.writeLogs(logs)
    list[i].next_due = sch.nextDue(list[i], today) // 打卡後推進到期日
    store.writeChores(list)
  }
  return Promise.resolve({ ok: true })
}

// 本週（週一起算）已做 / 應做
function stats(range) {
  ready()
  const today = sch.todayStr()
  const dow = sch.isoWeekday(today)
  const start = sch.addDays(today, -(dow - 1))

  const chores = store.readChores().filter((c) => c.active)
  const logs = store.readLogs()
  const done = logs.filter((l) => l.done_on >= start && l.done_on <= today).length

  let expected = 0
  chores.forEach((c) => {
    // 只從「家務建立那天」開始算，不然剛裝就顯示一堆沒做的
    const from = c.anchor && c.anchor > start ? c.anchor : start
    let d = from
    while (d <= today) {
      if (sch.matches(c, d)) expected++
      d = sch.addDays(d, 1)
    }
  })

  let streak = 0
  let cursor = logs.some((l) => l.done_on === today) ? today : sch.addDays(today, -1)
  while (logs.some((l) => l.done_on === cursor)) {
    streak++
    cursor = sch.addDays(cursor, -1)
    if (streak > 365) break
  }

  const total = Math.max(expected, done)
  return Promise.resolve({
    start,
    today,
    done,
    expected,
    total,
    rate: total ? Math.min(1, done / total) : 0,
    streak,
    weekStartLabel: start
  })
}

function me() {
  return Promise.resolve({ nickname: '本機使用者', role: 'member' })
}

module.exports = { listToday, listAll, createChore, updateChore, removeChore, completeChore, stats, me }
