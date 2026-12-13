// 商業邏輯：HTTP handler 與本機測試伺服器都呼叫這裡，避免兩邊行為不一致
const sch = require('./schedule')
const { code6 } = require('./store')

function bad(code, message) {
  const e = new Error(message || code)
  e.code = code
  e.status = code === 'UNAUTHORIZED' ? 401 : code === 'FORBIDDEN' ? 403 : code === 'NOT_FOUND' ? 404 : 400
  return e
}

/* ── 使用者 ── */
async function login(store, code) {
  if (!code) throw bad('NO_CODE', '缺少 code')
  // 正式環境：拿 code 去 jscode2session 換 openid（WX_APPID / WX_SECRET 只放環境變數）
  // 本機/測試：直接用 code 當 openid，方便模擬
  let openid = 'dev:' + code
  if (process.env.WX_APPID && process.env.WX_SECRET && process.env.WX_REAL_LOGIN === '1') {
    const url =
      'https://api.weixin.qq.com/sns/jscode2session?appid=' + process.env.WX_APPID +
      '&secret=' + process.env.WX_SECRET + '&js_code=' + encodeURIComponent(code) + '&grant_type=authorization_code'
    const res = await fetch(url)
    const data = await res.json()
    if (!data.openid) throw bad('LOGIN_FAIL', data.errmsg || 'jscode2session 失敗')
    openid = data.openid
  }
  const user = await store.ensureUser(openid)
  const token = await store.createSession(user.id)
  return { token, user: { id: user.id, nickname: user.nickname, role: user.role } }
}

async function requireUser(store, headers) {
  const raw = String(headers.authorization || headers.Authorization || '')
  const t = raw.replace(/^Bearer\s+/i, '')
  if (!t) throw bad('UNAUTHORIZED', '缺少 token')
  const user = await store.userByToken(t)
  if (!user) throw bad('UNAUTHORIZED', 'token 失效')
  return user
}

async function requireDevice(store, headers) {
  const raw = String(headers.authorization || headers.Authorization || '')
  const t = raw.replace(/^Bearer\s+/i, '')
  if (!t) throw bad('UNAUTHORIZED', '缺少裝置 token')
  const d = await store.deviceByToken(t)
  if (!d) throw bad('UNAUTHORIZED', '裝置 token 失效')
  return d
}

/* ── 家務 ── */
function normalizeRule(body) {
  const kind = ['daily', 'weekly', 'interval'].indexOf(body.rule_kind) >= 0 ? body.rule_kind : 'daily'
  let payload = {}
  if (kind === 'weekly') payload = { days: (body.rule_payload && body.rule_payload.days) || [] }
  if (kind === 'interval') payload = { days: Math.max(1, Number((body.rule_payload || {}).days) || 1) }
  return { kind, payload }
}

async function createChore(store, user, body) {
  const title = String(body.title || '').trim()
  if (!title) throw bad('NO_TITLE', '缺少家務名稱')
  if (title.length > 20) throw bad('TITLE_TOO_LONG', '名稱太長')
  const { kind, payload } = normalizeRule(body)
  if (kind === 'weekly' && !payload.days.length) throw bad('NO_DAYS', '每週幾至少選一天')
  const today = sch.todayStr()
  const anchor = today
  const probe = { rule_kind: kind, rule_payload: payload, anchor }
  return store.createChore(user.id, {
    title,
    place: body.place || null,
    rule_kind: kind,
    rule_payload: payload,
    anchor,
    next_due: sch.firstDue(probe, today)
  })
}

async function updateChore(store, user, id, body) {
  const existing = await store.getChore(user.id, id)
  if (!existing) throw bad('NOT_FOUND', '找不到家務')
  const patch = {}
  if (body.title !== undefined) patch.title = String(body.title).trim()
  if (body.place !== undefined) patch.place = body.place
  if (body.rule_kind !== undefined || body.rule_payload !== undefined) {
    const { kind, payload } = normalizeRule({ rule_kind: body.rule_kind || existing.rule_kind, rule_payload: body.rule_payload || existing.rule_payload })
    patch.rule_kind = kind
    patch.rule_payload = payload
    patch.next_due = sch.firstDue({ rule_kind: kind, rule_payload: payload, anchor: existing.anchor }, sch.todayStr())
  }
  if (body.active !== undefined) patch.active = !!body.active
  return store.updateChore(user.id, id, patch)
}

async function removeChore(store, user, id) {
  const c = await store.getChore(user.id, id)
  if (!c) throw bad('NOT_FOUND', '找不到家務')
  await store.updateChore(user.id, id, { active: false })
  return { ok: true }
}

// 今日：到期 + 今天已完成（兩者聯集）
async function today(store, user, dateStr) {
  const day = dateStr || sch.todayStr()
  const chores = (await store.listChores(user.id)).filter((c) => c.active)
  const logs = await store.logsBetween(user.id, day, day)
  const doneIds = logs.map((l) => l.chore_id)

  const seen = {}
  const out = []
  chores.forEach((c) => {
    const isDone = doneIds.indexOf(c.id) >= 0
    const due = c.next_due && String(c.next_due).slice(0, 10) <= day
    if (!due && !isDone) return
    if (seen[c.id]) return
    seen[c.id] = true
    const overdue = c.next_due ? Math.max(0, sch.diffDays(String(c.next_due).slice(0, 10), day)) : 0
    out.push({ ...c, done: isDone, overdue })
  })
  return { date: day, items: out }
}

async function complete(store, user, id, via) {
  const day = sch.todayStr()
  const chore = await store.getChore(user.id, id)
  if (!chore) throw bad('NOT_FOUND', '找不到家務')
  const r = await store.complete(user.id, id, via === 'device' ? 'device' : 'app', day)
  if (r.already) return { ok: true, already: true, next_due: chore.next_due }
  const next = sch.nextDue({ rule_kind: chore.rule_kind, rule_payload: chore.rule_payload, anchor: chore.anchor }, day)
  await store.updateChore(user.id, id, { next_due: next })
  return { ok: true, already: false, next_due: next }
}

async function stats(store, user, dateStr) {
  const day = dateStr || sch.todayStr()
  const dow = sch.isoWeekday(day)
  const start = sch.addDays(day, -(dow - 1))
  const chores = (await store.listChores(user.id)).filter((c) => c.active)
  const logs = await store.logsBetween(user.id, start, day)

  let expected = 0
  chores.forEach((c) => {
    const anchor = c.anchor ? String(c.anchor).slice(0, 10) : start
    let d = anchor > start ? anchor : start
    while (d <= day) {
      if (sch.matches({ rule_kind: c.rule_kind, rule_payload: c.rule_payload, anchor }, d)) expected++
      d = sch.addDays(d, 1)
    }
  })

  const done = logs.length
  const all = await store.allLogs(user.id)
  let streak = 0
  let cursor = all.some((l) => l.done_on === day) ? day : sch.addDays(day, -1)
  while (all.some((l) => l.done_on === cursor)) {
    streak++
    cursor = sch.addDays(cursor, -1)
    if (streak > 365) break
  }

  return { start, date: day, done, expected, rate: expected ? Math.min(1, done / expected) : 0, streak }
}

/* ── 裝置（機器人） ── */
async function createPairCode(store, user, body) {
  const code = code6()
  const deviceUid = 'pending-' + code
  const expiresAt = Date.now() + 5 * 60 * 1000
  await store.setPairCode(user.id, deviceUid, code, expiresAt, body.name, body.place)
  return { pair_code: code, expires_in: 300, device_uid: deviceUid }
}

async function pairDevice(store, body) {
  const code = String(body.pair_code || '').trim()
  const deviceUid = String(body.device_uid || '').trim()
  if (!code || !deviceUid) throw bad('BAD_PAIR', '缺少配對碼或裝置編號')
  const r = await store.pairByCode(code, deviceUid)
  if (!r) throw bad('PAIR_FAILED', '配對碼錯誤或已過期')
  return { device_token: r.token, device: { device_uid: r.device.device_uid, name: r.device.name, place: r.device.place }, user: { nickname: r.user && r.user.nickname } }
}

// 機器人定期拉：今天要做的 + 已完成
async function deviceTasks(store, device) {
  const user = { id: device.user_id }
  const data = await today(store, user)
  await store.touchDevice(device.device_uid)
  return {
    server_time: new Date().toISOString(),
    date: data.date,
    device: { name: device.name, place: device.place },
    tasks: data.items.map((c) => ({
      id: c.id,
      title: c.title,
      place: c.place,
      done: c.done,
      overdue: c.overdue,
      rule_kind: c.rule_kind
    })),
    pending: data.items.filter((c) => !c.done).length
  }
}

async function deviceCheckin(store, device, body) {
  const user = { id: device.user_id }
  const id = Number(body.chore_id)
  if (!id) throw bad('BAD_INPUT', '缺少 chore_id')
  const r = await complete(store, user, id, 'device')
  await store.touchDevice(device.device_uid)
  return r
}

async function deviceHeartbeat(store, device, body) {
  await store.touchDevice(device.device_uid, Number(body.battery))
  return { ok: true }
}

const STATES = ['idle', 'reminding', 'session', 'confirm', 'done', 'skip_today', 'offline']

async function deviceState(store, device, body) {
  const state = String(body.state || '')
  if (STATES.indexOf(state) < 0) throw bad('BAD_STATE', '未知狀態：' + state)
  await store.setDeviceState(device.device_uid, state, body.detail)
  return { ok: true, state }
}

async function deviceEvidence(store, device, body) {
  await store.touchDevice(device.device_uid)
  const row = await store.addEvidence(device.user_id, device.device_uid, {
    chore_id: body.chore_id ? Number(body.chore_id) : null,
    kind: body.kind,
    score: body.score,
    detail: body.detail
  })
  return { ok: true, evidence: row }
}

// 小程序用：機器人現在在幹什麼
async function deviceStatus(store, user) {
  const devices = await store.listDevices(user.id)
  const now = Date.now()
  const data = await today(store, user)
  const pending = data.items.filter((c) => !c.done).length
  return {
    pending,
    devices: devices.map((d) => {
      const last = d.last_seen_at ? new Date(d.last_seen_at).getTime() : 0
      return {
        uid: d.device_uid,
        name: d.name,
        place: d.place,
        battery: d.battery == null ? null : d.battery,
        state: d.state || 'unknown',
        online: last > 0 && now - last < 180000, // 3 分鐘沒心跳就算離線
        last_seen_seconds: last ? Math.round((now - last) / 1000) : null
      }
    })
  }
}

module.exports = {
  login, requireUser, requireDevice,
  createChore, updateChore, removeChore, today, complete, stats,
  createPairCode, pairDevice, deviceTasks, deviceCheckin, deviceHeartbeat,
  deviceState, deviceEvidence, deviceStatus, bad
}
