// 週期計算（純函數，可獨立測試於 node）
function pad(n) {
  return n < 10 ? '0' + n : '' + n
}

function fmt(d) {
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}

function todayStr(d) {
  return fmt(d || new Date())
}

function parse(s) {
  const p = String(s).split('-').map(Number)
  return new Date(p[0], p[1] - 1, p[2])
}

function addDays(s, n) {
  const d = parse(s)
  d.setDate(d.getDate() + n)
  return fmt(d)
}

function diffDays(a, b) {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000)
}

// 1=週一 … 7=週日
function isoWeekday(s) {
  const g = parse(s).getDay()
  return g === 0 ? 7 : g
}

function matches(chore, dateStr) {
  const p = chore.rule_payload || {}
  switch (chore.rule_kind) {
    case 'daily':
      return true
    case 'weekly':
      return (p.days || []).indexOf(isoWeekday(dateStr)) >= 0
    case 'interval': {
      const step = Math.max(1, p.days || 1)
      const anchor = chore.anchor || dateStr
      const d = diffDays(anchor, dateStr)
      return d >= 0 && d % step === 0
    }
    default:
      return false
  }
}

// 嚴格晚於 fromStr 的下一次到期日
function nextDue(chore, fromStr) {
  for (let i = 1; i <= 400; i++) {
    const d = addDays(fromStr, i)
    if (matches(chore, d)) return d
  }
  return null
}

// 含當天：今天符合規則就回今天，否則回下一次
function firstDue(chore, fromStr) {
  if (matches(chore, fromStr)) return fromStr
  return nextDue(chore, fromStr)
}

function overdueDays(chore, today) {
  if (!chore.next_due) return 0
  const d = diffDays(chore.next_due, today)
  return d > 0 ? d : 0
}

module.exports = {
  pad,
  fmt,
  todayStr,
  parse,
  addDays,
  diffDays,
  isoWeekday,
  matches,
  nextDue,
  firstDue,
  overdueDays
}
