// 日期與文字格式化（不引入任何套件）
function pad(n) {
  return n < 10 ? '0' + n : '' + n
}

// YYYY-MM-DD（本地時區，不用 toISOString 以免跨時區差一天）
function todayStr(d = new Date()) {
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}

function weekdayCN(d = new Date()) {
  return ['週日', '週一', '週二', '週三', '週四', '週五', '週六'][d.getDay()]
}

function monthDayCN(str) {
  if (!str) return ''
  const parts = str.split('-')
  if (parts.length !== 3) return str
  return Number(parts[1]) + '月' + Number(parts[2]) + '日'
}

// daily / weekly / interval → 人話
function ruleText(chore) {
  const p = chore.rule_payload || {}
  switch (chore.rule_kind) {
    case 'daily':
      return '每天'
    case 'weekly': {
      const names = ['一', '二', '三', '四', '五', '六', '日']
      const days = (p.days || []).map((d) => names[(d - 1 + 7) % 7])
      return '每週' + days.join('、')
    }
    case 'interval':
      return '每 ' + (p.days || 1) + ' 天'
    default:
      return ''
  }
}

module.exports = { todayStr, weekdayCN, monthDayCN, ruleText, pad }
