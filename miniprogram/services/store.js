// 本機儲存層：M2 接上 Neon 之前，資料存在手機本機，關掉再開還在
const CHORES = 'dm2g.chores'
const LOGS = 'dm2g.logs'

function readChores() {
  return wx.getStorageSync(CHORES) || []
}

function writeChores(list) {
  wx.setStorageSync(CHORES, list)
}

function readLogs() {
  return wx.getStorageSync(LOGS) || []
}

function writeLogs(list) {
  wx.setStorageSync(LOGS, list)
}

function nextId(list) {
  return list.reduce((m, x) => (x.id > m ? x.id : m), 0) + 1
}

// 第一次打開塞幾件範例，不然畫面全空看不出在做什麼
function seed(todayStr) {
  if (readChores().length) return
  const sch = require('../utils/schedule')
  const base = [
    { id: 1, title: '廚房洗碗', place: '廚房', rule_kind: 'daily', rule_payload: {}, anchor: todayStr, active: true },
    { id: 2, title: '倒垃圾', place: '廚房', rule_kind: 'weekly', rule_payload: { days: [1, 3, 5] }, anchor: todayStr, active: true },
    { id: 3, title: '拖地', place: '客廳', rule_kind: 'interval', rule_payload: { days: 3 }, anchor: todayStr, active: true }
  ]
  // 到期日一律由週期規則算，不要硬寫今天（否則週日也會冒出「一三五」的家務）
  base.forEach((c) => {
    c.next_due = sch.firstDue(c, todayStr)
  })
  writeChores(base)
}

module.exports = { readChores, writeChores, readLogs, writeLogs, nextId, seed, CHORES, LOGS }
