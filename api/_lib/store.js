// 資料層：本機用 JSON 檔（方便測試），部署時設了 DATABASE_URL 就自動走 Neon Postgres。
// 兩邊對外的方法完全一樣，呼叫端不用知道自己在哪一種模式。
const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

function sha(s) {
  return crypto.createHash('sha256').update(String(s)).digest('hex')
}

function token() {
  return crypto.randomBytes(24).toString('hex')
}

function code6() {
  return String(Math.floor(100000 + Math.random() * 900000))
}

/* ───────────── 檔案模式（本機 / 測試） ───────────── */
function fileStore(file) {
  const dir = path.dirname(file)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })

  function load() {
    if (!fs.existsSync(file)) {
      const empty = { seq: { users: 0, chores: 0, logs: 0, devices: 0 }, users: [], sessions: [], chores: [], logs: [], devices: [] }
      fs.writeFileSync(file, JSON.stringify(empty, null, 1))
      return empty
    }
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  }

  function save(db) {
    fs.writeFileSync(file, JSON.stringify(db, null, 1))
  }

  function nextId(db, key) {
    db.seq[key] = (db.seq[key] || 0) + 1
    return db.seq[key]
  }

  const api = {
    mode: 'file',

    async ensureUser(openid, nickname) {
      const db = load()
      let u = db.users.find((x) => x.openid === openid)
      if (!u) {
        u = { id: nextId(db, 'users'), openid, nickname: nickname || '使用者', role: 'member' }
        db.users.push(u)
        save(db)
      }
      return u
    },

    async createSession(userId) {
      const db = load()
      const t = token()
      db.sessions.push({ token: t, user_id: userId, expires_at: Date.now() + 30 * 86400000 })
      save(db)
      return t
    },

    async userByToken(t) {
      const db = load()
      const s = db.sessions.find((x) => x.token === t && x.expires_at > Date.now())
      if (!s) return null
      return db.users.find((u) => u.id === s.user_id) || null
    },

    async listChores(userId) {
      const db = load()
      return db.chores.filter((c) => c.user_id === userId)
    },

    async getChore(userId, id) {
      const db = load()
      return db.chores.find((c) => c.id === Number(id) && c.user_id === userId) || null
    },

    async createChore(userId, data) {
      const db = load()
      const c = {
        id: nextId(db, 'chores'),
        user_id: userId,
        title: data.title,
        place: data.place || null,
        rule_kind: data.rule_kind,
        rule_payload: data.rule_payload || {},
        anchor: data.anchor,
        next_due: data.next_due,
        active: true
      }
      db.chores.push(c)
      save(db)
      return c
    },

    async updateChore(userId, id, patch) {
      const db = load()
      const c = db.chores.find((x) => x.id === Number(id) && x.user_id === userId)
      if (!c) return null
      Object.assign(c, patch)
      save(db)
      return c
    },

    async complete(userId, id, via, dateStr) {
      const db = load()
      const c = db.chores.find((x) => x.id === Number(id) && x.user_id === userId)
      if (!c) return null
      const already = db.logs.some((l) => l.chore_id === c.id && l.done_on === dateStr)
      if (!already) {
        db.logs.push({ id: nextId(db, 'logs'), chore_id: c.id, user_id: userId, done_on: dateStr, done_at: Date.now(), via })
      }
      save(db)
      return { chore: c, already }
    },

    async logsBetween(userId, from, to) {
      const db = load()
      return db.logs.filter((l) => l.user_id === userId && l.done_on >= from && l.done_on <= to)
    },

    async allLogs(userId) {
      const db = load()
      return db.logs.filter((l) => l.user_id === userId)
    },

    /* ── 裝置 ── */
    async setPairCode(userId, deviceUid, code, expiresAt, name, place) {
      const db = load()
      let d = db.devices.find((x) => x.device_uid === deviceUid)
      if (!d) {
        d = { id: nextId(db, 'devices'), device_uid: deviceUid, created_at: Date.now() }
        db.devices.push(d)
      }
      d.pair_code = code
      d.pair_expires_at = expiresAt
      d.name = name || d.name || '家務機器人'
      d.place = place || d.place || null
      d.user_id = userId
      save(db)
      return d
    },

    async pairByCode(code, deviceUid) {
      const db = load()
      const d = db.devices.find((x) => x.pair_code === code && x.pair_expires_at > Date.now())
      if (!d) return null
      d.device_uid = deviceUid
      d.token_hash = sha(token())
      const raw = token()
      d.token_hash = sha(raw)
      d.pair_code = null
      d.pair_expires_at = null
      save(db)
      const user = db.users.find((u) => u.id === d.user_id)
      return { device: d, token: raw, user }
    },

    async deviceByToken(raw) {
      const db = load()
      const h = sha(raw)
      return db.devices.find((x) => x.token_hash === h) || null
    },

    async touchDevice(deviceUid, battery) {
      const db = load()
      const d = db.devices.find((x) => x.device_uid === deviceUid)
      if (!d) return null
      d.last_seen_at = Date.now()
      if (typeof battery === 'number') d.battery = battery
      save(db)
      return d
    },

    async setDeviceState(deviceUid, state, detail) {
      const db = load()
      const d = db.devices.find((x) => x.device_uid === deviceUid)
      if (!d) return null
      d.state = state
      d.state_at = Date.now()
      d.state_detail = detail || null
      d.last_seen_at = Date.now()
      save(db)
      return d
    },

    async addEvidence(userId, deviceUid, e) {
      const db = load()
      if (!db.evidence) db.evidence = []
      const row = {
        id: db.evidence.length + 1,
        device_uid: deviceUid,
        user_id: userId,
        chore_id: e.chore_id || null,
        kind: e.kind || 'motion',
        score: typeof e.score === 'number' ? e.score : null,
        detail: e.detail || {},
        created_at: Date.now()
      }
      db.evidence.push(row)
      save(db)
      return row
    },

    async listEvidence(userId, limit) {
      const db = load()
      return (db.evidence || [])
        .filter((x) => x.user_id === userId)
        .slice(-1 * (limit || 20))
        .reverse()
    },

    async listDevices(userId) {
      const db = load()
      return db.devices.filter((x) => x.user_id === userId)
    }
  }
  return api
}

/* ───────────── Neon Postgres 模式（正式環境） ───────────── */
function pgStore(url) {
  let sqlPromise = null
  function sql(strings, ...vals) {
    if (!sqlPromise) {
      const { neon } = require('@neondatabase/serverless')
      sqlPromise = Promise.resolve(neon(url))
    }
    return sqlPromise.then((q) => q(strings, ...vals))
  }

  return {
    mode: 'pg',

    async ensureUser(openid, nickname) {
      const rows = await sql`
        insert into users (openid, nickname) values (${openid}, ${nickname || '使用者'})
        on conflict (openid) do update set updated_at = now()
        returning id, openid, nickname, role`
      return rows[0]
    },

    async createSession(userId) {
      const t = token()
      await sql`insert into sessions (token, user_id, expires_at) values (${t}, ${userId}, now() + interval '30 days')`
      return t
    },

    async userByToken(t) {
      const rows = await sql`
        select u.id, u.openid, u.nickname, u.role from sessions s
        join users u on u.id = s.user_id
        where s.token = ${t} and s.expires_at > now()`
      return rows[0] || null
    },

    async listChores(userId) {
      return sql`select id, title, place, rule_kind, rule_payload, anchor::text as anchor, next_due::text as next_due, active
                 from chores where user_id = ${userId} order by id`
    },

    async getChore(userId, id) {
      const rows = await sql`select id, title, place, rule_kind, rule_payload, anchor::text as anchor, next_due::text as next_due, active
                             from chores where user_id = ${userId} and id = ${Number(id)}`
      return rows[0] || null
    },

    async createChore(userId, d) {
      const rows = await sql`
        insert into chores (user_id, title, place, rule_kind, rule_payload, anchor, next_due)
        values (${userId}, ${d.title}, ${d.place || null}, ${d.rule_kind}, ${JSON.stringify(d.rule_payload || {})}::jsonb, ${d.anchor}, ${d.next_due})
        returning id, title, place, rule_kind, rule_payload, anchor::text as anchor, next_due::text as next_due, active`
      return rows[0]
    },

    async updateChore(userId, id, p) {
      const rows = await sql`
        update chores set
          title = coalesce(${p.title || null}, title),
          place = coalesce(${p.place === undefined ? null : p.place}, place),
          rule_kind = coalesce(${p.rule_kind || null}, rule_kind),
          rule_payload = coalesce(${p.rule_payload ? JSON.stringify(p.rule_payload) : null}::jsonb, rule_payload),
          next_due = coalesce(${p.next_due || null}::date, next_due),
          active = coalesce(${p.active === undefined ? null : p.active}, active),
          updated_at = now()
        where user_id = ${userId} and id = ${Number(id)}
        returning id, title, place, rule_kind, rule_payload, anchor::text as anchor, next_due::text as next_due, active`
      return rows[0] || null
    },

    async complete(userId, id, via, dateStr) {
      const rows = await sql`select id, title, rule_kind, rule_payload, anchor::text as anchor, next_due::text as next_due
                             from chores where user_id = ${userId} and id = ${Number(id)}`
      const c = rows[0]
      if (!c) return null
      const ins = await sql`
        insert into chore_logs (chore_id, user_id, done_on, via)
        values (${c.id}, ${userId}, ${dateStr}, ${via})
        on conflict (chore_id, done_on) do nothing
        returning id`
      return { chore: c, already: ins.length === 0 }
    },

    async logsBetween(userId, from, to) {
      return sql`select chore_id, done_on::text as done_on from chore_logs
                 where user_id = ${userId} and done_on between ${from} and ${to}`
    },

    async allLogs(userId) {
      return sql`select chore_id, done_on::text as done_on from chore_logs where user_id = ${userId}`
    },

    async setPairCode(userId, deviceUid, code, expiresAt, name, place) {
      const rows = await sql`
        insert into devices (device_uid, name, place, user_id, pair_code, pair_expires_at)
        values (${deviceUid}, ${name || '家務機器人'}, ${place || null}, ${userId}, ${code}, to_timestamp(${expiresAt} / 1000.0))
        on conflict (device_uid) do update set pair_code = ${code}, pair_expires_at = to_timestamp(${expiresAt} / 1000.0),
          user_id = ${userId}, name = coalesce(${name || null}, devices.name), place = coalesce(${place || null}, devices.place)
        returning id, device_uid, name, place, user_id`
      return rows[0]
    },

    async pairByCode(code, deviceUid) {
      const rows = await sql`
        select id, device_uid, user_id, name, place from devices
        where pair_code = ${code} and pair_expires_at > now()`
      const d = rows[0]
      if (!d) return null
      const raw = token()
      const upd = await sql`
        update devices set device_uid = ${deviceUid}, token_hash = ${sha(raw)}, pair_code = null, pair_expires_at = null
        where id = ${d.id} returning id, device_uid, name, place, user_id`
      const users = await sql`select id, nickname from users where id = ${d.user_id}`
      return { device: upd[0], token: raw, user: users[0] }
    },

    async deviceByToken(raw) {
      const rows = await sql`select id, device_uid, name, place, user_id from devices where token_hash = ${sha(raw)}`
      return rows[0] || null
    },

    async touchDevice(deviceUid, battery) {
      const rows = await sql`
        update devices set last_seen_at = now(), battery = coalesce(${typeof battery === 'number' ? battery : null}, battery)
        where device_uid = ${deviceUid} returning id, device_uid, last_seen_at`
      return rows[0] || null
    },

    async setDeviceState(deviceUid, state, detail) {
      const rows = await sql`
        update devices set state = ${state}, state_at = now(), last_seen_at = now()
        where device_uid = ${deviceUid} returning id, device_uid, state`
      if (detail) await sql`update devices set state_detail = ${JSON.stringify(detail)}::jsonb where device_uid = ${deviceUid}`
      return rows[0] || null
    },

    async addEvidence(userId, deviceUid, e) {
      const rows = await sql`
        insert into device_evidence (device_uid, user_id, chore_id, kind, score, detail)
        values (${deviceUid}, ${userId}, ${e.chore_id || null}, ${e.kind || 'motion'},
                ${typeof e.score === 'number' ? e.score : null}, ${JSON.stringify(e.detail || {})}::jsonb)
        returning id, kind, score, created_at`
      return rows[0]
    },

    async listEvidence(userId, limit) {
      return sql`select id, chore_id, kind, score, detail, created_at from device_evidence
                 where user_id = ${userId} order by created_at desc limit ${limit || 20}`
    },

    async listDevices(userId) {
      return sql`select id, device_uid, name, place, last_seen_at, battery from devices where user_id = ${userId}`
    }
  }
}

function getStore() {
  const url = process.env.DATABASE_URL
  if (url && /^postgres/.test(url)) return pgStore(url)
  return fileStore(process.env.DATA_FILE || path.join(process.cwd(), '.data', 'db.json'))
}

module.exports = { getStore, token, sha, code6 }
