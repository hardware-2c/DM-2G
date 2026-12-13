// 機器人模擬器：完全照硬體該做的事做——配對 → 每 60 秒輪詢任務 → 按鍵打卡
// 用法：
//   node tools/robot-sim.js --base http://127.0.0.1:8787 --uid robot-001 --pair 123456 --once
//   node tools/robot-sim.js --base http://127.0.0.1:8787 --uid robot-001 --loop 60
const fs = require('fs')
const path = require('path')

function arg(name, def) {
  const i = process.argv.indexOf('--' + name)
  if (i < 0) return def
  const v = process.argv[i + 1]
  return v && !v.startsWith('--') ? v : true
}

const BASE = String(arg('base', 'http://127.0.0.1:8787')).replace(/\/$/, '')
const UID = String(arg('uid', 'robot-001'))
const TOKEN_FILE = path.join(process.cwd(), '.data', 'robot-' + UID + '.token')

async function call(method, p, body, token) {
  const res = await fetch(BASE + p, {
    method,
    headers: Object.assign({ 'content-type': 'application/json' }, token ? { authorization: 'Bearer ' + token } : {}),
    body: body ? JSON.stringify(body) : undefined
  })
  const json = await res.json().catch(() => ({}))
  return { status: res.status, json }
}

function screen(state) {
  // 硬體端該做的事：把狀態畫在螢幕／亮燈
  const lines = []
  lines.push('┌─ 家務機器人 ─────────────┐')
  lines.push('│ ' + (state.device ? (state.device.name + ' @ ' + (state.device.place || '未設定')) : '未配對').padEnd(24) + '│')
  lines.push('├──────────────────────────┤')
  if (!state.tasks || !state.tasks.length) {
    lines.push('│ 今天沒有家務 ✓            │')
  } else {
    state.tasks.forEach((t) => {
      const box = t.done ? '[x]' : '[ ]'
      const n = (t.title + ' ' + box).slice(0, 24)
      lines.push('│ ' + n.padEnd(24) + '│')
    })
  }
  lines.push('├──────────────────────────┤')
  const pending = state.pending || 0
  lines.push('│ ' + ('未完成 ' + pending + ' 件').padEnd(24) + '│')
  lines.push('│ ' + (pending ? '◉ 紅燈：還有事沒做' : '◎ 綠燈：今天做完').padEnd(24) + '│')
  lines.push('└──────────────────────────┘')
  return lines.join('\n')
}

async function pair(code) {
  console.log('[robot] 配對中，pair_code =', code)
  const r = await call('POST', '/api/device/pair', { pair_code: code, device_uid: UID })
  if (r.status !== 200) {
    console.error('[robot] 配對失敗', r.status, r.json)
    process.exit(1)
  }
  fs.mkdirSync(path.dirname(TOKEN_FILE), { recursive: true })
  fs.writeFileSync(TOKEN_FILE, r.json.device_token, { mode: 0o600 })
  console.log('[robot] 配對成功，token 已存到', TOKEN_FILE)
  console.log('[robot] 綁定使用者：', (r.json.user || {}).nickname || '（未命名）')
  return r.json.device_token
}

async function poll(token) {
  const r = await call('GET', '/api/device/tasks', null, token)
  if (r.status !== 200) {
    console.error('[robot] 取任務失敗', r.status, r.json)
    return null
  }
  console.log(screen(r.json))
  return r.json
}

async function checkin(token, choreId) {
  const r = await call('POST', '/api/device/checkin', { chore_id: choreId }, token)
  if (r.status !== 200) {
    console.error('[robot] 打卡失敗', r.status, r.json)
    return null
  }
  console.log('[robot] 已打卡 chore#' + choreId, r.json.already ? '（今天已打過）' : '→ 下次 ' + r.json.next_due)
  return r.json
}

;(async () => {
  let token = fs.existsSync(TOKEN_FILE) ? fs.readFileSync(TOKEN_FILE, 'utf8').trim() : ''
  const code = arg('pair', null)
  if (code) token = await pair(code)
  if (!token) {
    console.error('[robot] 沒有 token，先給 --pair <配對碼>')
    process.exit(1)
  }
  await call('POST', '/api/device/heartbeat', { battery: 87 }, token)

  const autoCheck = arg('checkin', null)
  if (autoCheck) {
    await checkin(token, Number(autoCheck))
  }

  if (arg('once', false)) {
    await poll(token)
    return
  }

  const every = Number(arg('loop', 60))
  console.log('[robot] 每 ' + every + ' 秒輪詢一次（Ctrl+C 結束）')
  const tick = async () => {
    const data = await poll(token)
    if (data && arg('auto', false)) {
      const first = (data.tasks || []).find((t) => !t.done)
      if (first) await checkin(token, first.id)
    }
  }
  await tick()
  setInterval(tick, every * 1000)
})()
