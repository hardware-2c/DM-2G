import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import {
  __resetClientCache,
  __setQueryExecutor,
  getPgErrorCode
} from '../server/lib/db.js';
import {
  formatUid,
  hashPassword,
  hashToken,
  NORMAL_SERVERS,
  SERVER_UID_PREFIX,
  TEST_SERVER,
  validateAccount,
  validatePassword,
  validateUserDataPatch,
  verifyPassword
} from '../server/lib/auth.js';
import healthHandler from '../server/api/health.js';
import registerHandler from '../server/api/register.js';
import loginHandler from '../server/api/login.js';
import logoutHandler from '../server/api/logout.js';
import meHandler from '../server/api/me.js';
import serverHandler from '../server/api/server.js';
import enterHandler from '../server/api/enter.js';
import userDataHandler from '../server/api/user-data.js';
import accountHandler from '../server/api/account.js';
import portalTicketHandler from '../server/api/portal-ticket.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

function makeRes() {
  const headers = {};
  let body = '';
  return {
    statusCode: 200,
    headers,
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    end(chunk) { body += chunk ? String(chunk) : ''; },
    get json() { return body ? JSON.parse(body) : null; },
    get raw() { return body; }
  };
}

function createFakeDb() {
  const users = new Map();
  const sessions = new Map();
  const portalTickets = new Map();
  const seqs = {
    Develop: 0,
    CN_Official: 0,
    CN_Channel: 0,
    America: 0,
    Europe: 0,
    Asia: 0,
    'TW,HK,MO': 0
  };
  let seqId = 1;
  let accountSeq = 100000000;
  let sessionSeq = 1;
  const seenSql = [];

  function allocateUid(serverRegion) {
    const prefix = SERVER_UID_PREFIX[serverRegion];
    if (prefix === undefined) {
      const err = new Error(`unsupported server_region for uid allocation: ${serverRegion}`);
      err.code = '23514';
      throw err;
    }
    seqs[serverRegion] += 1;
    return String(prefix * 100000000 + seqs[serverRegion]);
  }

  async function runQuery(sql, params = []) {
    seenSql.push({ sql, params });
    const q = sql.replace(/\s+/g, ' ').trim();

    if (q === 'SELECT 1 AS ok') return [{ ok: 1 }];

    if (q.startsWith('INSERT INTO public.users')) {
      const [username, usernameLower, passwordHash] = params;
      if (users.has(usernameLower)) {
        const err = new Error('duplicate key');
        err.code = '23505';
        throw err;
      }
      accountSeq += 1;
      const now = new Date().toISOString();
      const row = {
        id: `uuid-${seqId++}`,
        account_id: String(accountSeq),
        uid: null,
        username,
        username_lower: usernameLower,
        password_hash: passwordHash,
        password_updated_at: now,
        email: null,
        phone: null,
        marketing_subscribed: false,
        targeted_ads: false,
        account_type: 'normal',
        server_region: null,
        server_locked_at: null,
        character_created_at: null,
        user_data: {}
      };
      users.set(usernameLower, row);
      return [{ ...row }];
    }

    if (q.startsWith('INSERT INTO public.sessions')) {
      const [tokenHash, userId, deviceName, deviceModel, deviceType, expiresAt] = params;
      const now = new Date().toISOString();
      const id = `sess-0000-${String(sessionSeq++).padStart(4, '0')}`;
      sessions.set(tokenHash, {
        id,
        token_hash: tokenHash,
        user_id: userId,
        device_name: deviceName || '網頁瀏覽器',
        device_model: deviceModel || '',
        device_type: deviceType || 'web',
        last_used_at: now,
        created_at: now,
        expires_at: expiresAt
      });
      return [{ id }];
    }

    if (q.startsWith('DELETE FROM public.sessions WHERE token_hash = $1')) {
      sessions.delete(params[0]);
      return [];
    }

    if (q.startsWith('DELETE FROM public.sessions WHERE id = $1 AND user_id = $2')) {
      const [devId, userId] = params;
      for (const [k, s] of sessions.entries()) {
        if (s.id === devId && s.user_id === userId) {
          sessions.delete(k);
          return [{ id: s.id }];
        }
      }
      return [];
    }

    if (q.includes('FROM public.sessions WHERE user_id = $1 AND expires_at > NOW()')) {
      const nowMs = Date.now();
      return Array.from(sessions.values())
        .filter(s => s.user_id === params[0] && new Date(s.expires_at).getTime() > nowMs)
        .sort((a, b) => new Date(b.last_used_at).getTime() - new Date(a.last_used_at).getTime())
        .map(s => ({ ...s }));
    }

    if (q.startsWith('DELETE FROM public.portal_tickets WHERE user_id = $1')) {
      const nowMs = Date.now();
      for (const [k, tk] of portalTickets.entries()) {
        if (tk.user_id === params[0] && new Date(tk.expires_at).getTime() <= nowMs) {
          portalTickets.delete(k);
        }
      }
      return [];
    }

    if (q.startsWith('INSERT INTO public.portal_tickets')) {
      const [ticketHash, userId, expiresAt] = params;
      portalTickets.set(ticketHash, { ticket_hash: ticketHash, user_id: userId, expires_at: expiresAt });
      return [];
    }

    if (q.startsWith('DELETE FROM public.portal_tickets WHERE ticket_hash = $1 AND expires_at > NOW()')) {
      const tk = portalTickets.get(params[0]);
      if (!tk || new Date(tk.expires_at).getTime() <= Date.now()) return [];
      portalTickets.delete(params[0]);
      return [{ user_id: tk.user_id }];
    }

    if (q.includes('FROM public.users WHERE username_lower = $1')) {
      const row = users.get(params[0]);
      return row ? [{ ...row }] : [];
    }

    if (q.includes('FROM public.sessions s INNER JOIN public.users u')) {
      const session = sessions.get(params[0]);
      if (!session || new Date(session.expires_at).getTime() <= Date.now()) return [];
      const user = Array.from(users.values()).find(u => u.id === session.user_id);
      return user ? [{ session_id: session.id, ...user }] : [];
    }

    if (q.startsWith('UPDATE public.users SET server_region = $1')) {
      const [server, userId] = params;
      const user = Array.from(users.values()).find(u => u.id === userId);
      if (!user || user.account_type !== 'normal' || user.server_region !== null) return [];
      user.server_region = server;
      user.server_locked_at = new Date().toISOString();
      return [{ ...user }];
    }

    if (q.startsWith('UPDATE public.users SET uid = public.allocate_server_uid(server_region)')) {
      const [userId] = params;
      const user = Array.from(users.values()).find(u => u.id === userId);
      if (!user || !user.server_region || user.uid !== null) return [];
      user.uid = allocateUid(user.server_region);
      user.character_created_at = new Date().toISOString();
      return [{ ...user }];
    }

    if (q.startsWith('UPDATE public.users SET email = $1')) {
      const [email, userId] = params;
      const clash = Array.from(users.values()).find(u => u.id !== userId && u.email && u.email.toLowerCase() === email.toLowerCase());
      if (clash) {
        const err = new Error('duplicate email');
        err.code = '23505';
        throw err;
      }
      const user = Array.from(users.values()).find(u => u.id === userId);
      if (user) user.email = email;
      return [];
    }

    if (q.startsWith('UPDATE public.users SET email = NULL')) {
      const user = Array.from(users.values()).find(u => u.id === params[0]);
      if (user) user.email = null;
      return [];
    }

    if (q.startsWith('UPDATE public.users SET phone = $1')) {
      const [phone, userId] = params;
      const user = Array.from(users.values()).find(u => u.id === userId);
      if (user) user.phone = phone;
      return [];
    }

    if (q.startsWith('UPDATE public.users SET phone = NULL')) {
      const user = Array.from(users.values()).find(u => u.id === params[0]);
      if (user) user.phone = null;
      return [];
    }

    if (q.startsWith('UPDATE public.users SET password_hash = $1')) {
      const [hash, userId] = params;
      const user = Array.from(users.values()).find(u => u.id === userId);
      if (user) {
        user.password_hash = hash;
        user.password_updated_at = new Date().toISOString();
      }
      return [];
    }

    if (q.startsWith('UPDATE public.users SET marketing_subscribed = $1')) {
      const [marketing, targeted, userId] = params;
      const user = Array.from(users.values()).find(u => u.id === userId);
      if (user) {
        user.marketing_subscribed = Boolean(marketing);
        user.targeted_ads = Boolean(targeted);
      }
      return [];
    }

    if (q.startsWith('DELETE FROM public.users WHERE id = $1')) {
      const userId = params[0];
      for (const [k, u] of users.entries()) {
        if (u.id === userId) users.delete(k);
      }
      for (const [k, s] of sessions.entries()) {
        if (s.user_id === userId) sessions.delete(k);
      }
      for (const [k, tk] of portalTickets.entries()) {
        if (tk.user_id === userId) portalTickets.delete(k);
      }
      return [];
    }

    if (q.includes('SELECT password_hash FROM public.users WHERE id = $1')) {
      const user = Array.from(users.values()).find(u => u.id === params[0]);
      return user ? [{ password_hash: user.password_hash }] : [];
    }

    if (q.includes('SELECT account_type, server_region FROM public.users WHERE id = $1')) {
      const user = Array.from(users.values()).find(u => u.id === params[0]);
      return user ? [{ account_type: user.account_type, server_region: user.server_region }] : [];
    }

    if (q.includes('FROM public.users WHERE id = $1')) {
      const user = Array.from(users.values()).find(u => u.id === params[0]);
      return user ? [{ ...user }] : [];
    }

    if (q.startsWith('UPDATE public.users SET user_data =')) {
      const [patchJson, userId] = params;
      const user = Array.from(users.values()).find(u => u.id === userId);
      if (!user) return [];
      user.user_data = { ...user.user_data, ...JSON.parse(patchJson) };
      return [{ user_data: { ...user.user_data } }];
    }

    throw new Error(`Unhandled fake SQL: ${q}`);
  }

  return {
    users,
    sessions,
    portalTickets,
    seqs,
    seenSql,
    exec: runQuery,
    seedTestAccount(username, password) {
      accountSeq += 1;
      const now = new Date().toISOString();
      const row = {
        id: `uuid-${seqId++}`,
        account_id: String(accountSeq),
        uid: null,
        username,
        username_lower: username.toLowerCase(),
        password_hash: hashPassword(password),
        password_updated_at: now,
        email: null,
        phone: null,
        marketing_subscribed: false,
        targeted_ads: false,
        account_type: 'test',
        server_region: TEST_SERVER,
        server_locked_at: now,
        character_created_at: null,
        user_data: {}
      };
      users.set(row.username_lower, row);
      return row;
    }
  };
}

test('資料庫綱要與遷移檔包含七組獨立序列、建角分配函式與 UID 不可逆約束', () => {
  const expectedSeqs = [
    'uid_seq_develop',
    'uid_seq_cn_official',
    'uid_seq_cn_channel',
    'uid_seq_america',
    'uid_seq_europe',
    'uid_seq_asia',
    'uid_seq_tw_hk_mo'
  ];
  for (const rel of ['db/001_schema.sql', 'db/002_server_uid_rules.sql']) {
    const sql = readFileSync(path.join(repoRoot, rel), 'utf8');
    for (const seq of expectedSeqs) {
      assert.match(sql, new RegExp(`CREATE SEQUENCE IF NOT EXISTS public\\.${seq}\\b`, 'i'), `${rel}: ${seq}`);
    }
    assert.match(sql, /CREATE OR REPLACE FUNCTION public\.allocate_server_uid/i, rel);
    assert.match(sql, /users_uid_consistency/i, rel);
    assert.match(sql, /uid cannot be changed once assigned/i, rel);
    assert.match(sql, /account_type IN \('normal', 'test'\)|'CN_Official', 'CN_Channel', 'America', 'Europe', 'Asia', 'TW,HK,MO'/, rel);
    assert.match(sql, /ERRCODE = '23514'/, rel);
  }
  const schema = readFileSync(path.join(repoRoot, 'db/001_schema.sql'), 'utf8');
  assert.match(schema, /CREATE TABLE IF NOT EXISTS public\.users/i);
  assert.match(schema, /CREATE TABLE IF NOT EXISTS public\.sessions/i);
  assert.match(schema, /CREATE TRIGGER trg_users_server_immutable/i);
  assert.doesNotMatch(schema, /user_uid_seq/i);
});

test('前端 miniprogram 目錄絕不包含資料庫連線字串或後端密鑰', () => {
  const forbidden = [/DATABASE_URL/i, /postgres(?:ql)?:\/\//i, /neon\.tech/i, /npg_/];
  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|wxml|wxss|json)$/i.test(entry.name)) {
        const content = readFileSync(full, 'utf8');
        for (const pat of forbidden) {
          assert.doesNotMatch(content, pat, `${full} 不應含 ${pat}`);
        }
      }
    }
  }
  walk(path.join(repoRoot, 'miniprogram'));
  assert.ok(existsSync(path.join(repoRoot, 'server/api/server.js')));
  assert.ok(existsSync(path.join(repoRoot, 'server/api/enter.js')));
});

test('formatUid 隱藏前導零並將尚未建角正規化為空字串', () => {
  assert.equal(formatUid(null), '');
  assert.equal(formatUid(undefined), '');
  assert.equal(formatUid(''), '');
  assert.equal(formatUid(1), '1');
  assert.equal(formatUid('000000001'), '1');
  assert.equal(formatUid('000000042'), '42');
  assert.equal(formatUid('800000001'), '800000001');
  assert.equal(formatUid(900000012), '900000012');
});

test('密碼雜湊與輸入驗證可擋下 SQLi、空字元、超長字串且不回顯輸入', () => {
  const hash = hashPassword('CorrectHorseBattery!');
  assert.ok(verifyPassword('CorrectHorseBattery!', hash));
  assert.equal(verifyPassword('wrong-password', hash), false);
  assert.equal(verifyPassword('CorrectHorseBattery!', null), false);

  for (const bad of ["' OR 1=1 --", "'; DROP TABLE users; --", 'ab', 'a'.repeat(80), 'bad\0name']) {
    assert.throws(() => validateAccount(bad), err => !err.message.includes(bad));
  }
  assert.deepEqual(validateAccount('  Gary_01  '), { username: 'Gary_01', usernameLower: 'gary_01' });
  assert.throws(() => validatePassword('12345'));
  assert.throws(() => validatePassword('      '));
  assert.throws(() => validatePassword('p'.repeat(200)));
  assert.throws(() => validateUserDataPatch({ forbidden: true }));
  assert.throws(() => validateUserDataPatch({ settings: { big: 'x'.repeat(40000) } }));
  assert.equal(getPgErrorCode({ cause: { code: '23505' } }), '23505');
});

test('health 端點在缺少資料庫連線設定時明確回傳 503 DB_NOT_CONFIGURED', async (t) => {
  const oldDb = process.env.DATABASE_URL;
  const oldPg = process.env.POSTGRES_URL;
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;
  __setQueryExecutor(null);
  __resetClientCache();
  t.after(() => {
    if (oldDb !== undefined) process.env.DATABASE_URL = oldDb;
    if (oldPg !== undefined) process.env.POSTGRES_URL = oldPg;
    __setQueryExecutor(null);
    __resetClientCache();
  });

  const res = makeRes();
  await healthHandler({ method: 'GET' }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.json.ok, false);
  assert.equal(res.json.code, 'DB_NOT_CONFIGURED');
});

test('API 全流程：註冊不發 UID→未選服 enter 409→選服鎖定仍不發 UID→按進遊戲順序發 9 碼 UID 且冪等', async (t) => {
  const db = createFakeDb();
  __setQueryExecutor(db.exec);
  t.after(() => { __setQueryExecutor(null); __resetClientCache(); });

  const healthRes = makeRes();
  await healthHandler({ method: 'GET' }, healthRes);
  assert.equal(healthRes.statusCode, 200);
  assert.equal(healthRes.json.database, 'neon');

  // UserA 先註冊，UserB 後註冊
  const regA = makeRes();
  await registerHandler({ method: 'POST', body: { account: 'UserA', password: 'password123' } }, regA);
  assert.equal(regA.statusCode, 201);
  assert.equal(regA.json.user.accountType, 'normal');
  assert.equal(regA.json.user.server, '');
  assert.equal(regA.json.user.serverLocked, false);
  assert.equal(regA.json.user.uid, '');
  assert.equal(regA.json.user.characterCreated, false);
  assert.ok(!('password_hash' in regA.json.user));
  const authA = { authorization: `Bearer ${regA.json.token}` };

  const dupRes = makeRes();
  await registerHandler({ method: 'POST', body: { account: 'usera', password: 'password123' } }, dupRes);
  assert.equal(dupRes.statusCode, 409);

  const regB = makeRes();
  await registerHandler({ method: 'POST', body: { account: 'UserB', password: 'password123' } }, regB);
  assert.equal(regB.statusCode, 201);
  assert.equal(regB.json.user.uid, '');
  const authB = { authorization: `Bearer ${regB.json.token}` };

  // 未選服呼叫 /api/enter 回 409 SERVER_REQUIRED
  const enterNoServer = makeRes();
  await enterHandler({ method: 'POST', headers: authA }, enterNoServer);
  assert.equal(enterNoServer.statusCode, 409);
  assert.equal(enterNoServer.json.code, 'SERVER_REQUIRED');

  // 普通帳號拒絕 Develop
  const devTry = makeRes();
  await serverHandler({ method: 'POST', headers: authA, body: { server: 'Develop' } }, devTry);
  assert.equal(devTry.statusCode, 400);

  // 兩人都選 Asia，此時仍未生成 UID
  const lockA = makeRes();
  await serverHandler({ method: 'POST', headers: authA, body: { server: 'Asia' } }, lockA);
  assert.equal(lockA.statusCode, 200);
  assert.equal(lockA.json.user.server, 'Asia');
  assert.equal(lockA.json.user.serverLocked, true);
  assert.equal(lockA.json.user.uid, '');

  const lockB = makeRes();
  await serverHandler({ method: 'POST', headers: authB, body: { server: 'Asia' } }, lockB);
  assert.equal(lockB.statusCode, 200);
  assert.equal(lockB.json.user.uid, '');

  // UserB 先進遊戲建角 → 800000001；UserA 後進遊戲 → 800000002
  const enterB1 = makeRes();
  await enterHandler({ method: 'POST', headers: authB }, enterB1);
  assert.equal(enterB1.statusCode, 200);
  assert.equal(enterB1.json.created, true);
  assert.equal(enterB1.json.user.uid, '800000001');
  assert.equal(enterB1.json.user.characterCreated, true);

  // 重複呼叫 /api/enter 為冪等，不跳號
  const enterB2 = makeRes();
  await enterHandler({ method: 'POST', headers: authB }, enterB2);
  assert.equal(enterB2.statusCode, 200);
  assert.equal(enterB2.json.created, false);
  assert.equal(enterB2.json.user.uid, '800000001');

  const enterA = makeRes();
  await enterHandler({ method: 'POST', headers: authA }, enterA);
  assert.equal(enterA.statusCode, 200);
  assert.equal(enterA.json.created, true);
  assert.equal(enterA.json.user.uid, '800000002');
  assert.equal(db.seqs.Asia, 2);

  // 鎖定後拒絕改服
  const changeTry = makeRes();
  await serverHandler({ method: 'POST', headers: authA, body: { server: 'Europe' } }, changeTry);
  assert.equal(changeTry.statusCode, 409);
  assert.equal(changeTry.json.server, 'Asia');

  // user-data 與 /api/me
  const patchRes = makeRes();
  await userDataHandler({ method: 'PATCH', headers: authA, body: { settings: { volAll: 7 } } }, patchRes);
  assert.equal(patchRes.statusCode, 200);
  assert.deepEqual(patchRes.json.userData, { settings: { volAll: 7 } });

  const meRes = makeRes();
  await meHandler({ method: 'GET', headers: authA }, meRes);
  assert.equal(meRes.statusCode, 200);
  assert.equal(meRes.json.user.uid, '800000002');
  assert.equal(meRes.json.user.server, 'Asia');
  assert.deepEqual(meRes.json.user.userData, { settings: { volAll: 7 } });

  const logoutRes = makeRes();
  await logoutHandler({ method: 'POST', headers: authA }, logoutRes);
  assert.equal(logoutRes.statusCode, 200);
  assert.ok(!db.sessions.has(hashToken(regA.json.token)));

  const afterLogout = makeRes();
  await meHandler({ method: 'GET', headers: authA }, afterLogout);
  assert.equal(afterLogout.statusCode, 401);

  assert.deepEqual(NORMAL_SERVERS, ['Asia', 'Europe', 'America', 'TW,HK,MO']);
  for (const call of db.seenSql) {
    assert.ok(!call.sql.includes('UserA'), '使用者輸入不得拼入 SQL 字串');
    assert.ok(!call.sql.includes('password123'), '密碼不得拼入 SQL 字串');
  }
});

test('四個國際服 UID 首位數分別為 6/7/8/9，且各自獨立遞增', async (t) => {
  const db = createFakeDb();
  __setQueryExecutor(db.exec);
  t.after(() => __setQueryExecutor(null));

  const cases = [
    ['America', '600000001'],
    ['Europe', '700000001'],
    ['Asia', '800000001'],
    ['TW,HK,MO', '900000001']
  ];
  for (const [server, expectedUid] of cases) {
    const account = `p_${server.replace(/[^A-Za-z]/g, '')}`;
    const reg = makeRes();
    await registerHandler({ method: 'POST', body: { account, password: 'password123' } }, reg);
    const headers = { authorization: `Bearer ${reg.json.token}` };
    const sel = makeRes();
    await serverHandler({ method: 'POST', headers, body: { server } }, sel);
    assert.equal(sel.statusCode, 200);
    assert.equal(sel.json.user.uid, '');
    const ent = makeRes();
    await enterHandler({ method: 'POST', headers }, ent);
    assert.equal(ent.statusCode, 200);
    assert.equal(ent.json.user.uid, expectedUid);
  }
  assert.equal(SERVER_UID_PREFIX.CN_Official, 1);
  assert.equal(SERVER_UID_PREFIX.CN_Channel, 5);
  assert.equal(SERVER_UID_PREFIX.Develop, 0);
});

test('管理員派發的測試帳號固定 Develop，首次進遊戲依序得 1/2（隱藏前導零）且不可改服', async (t) => {
  const db = createFakeDb();
  db.seedTestAccount('qa_one', 'TestPass123!');
  db.seedTestAccount('qa_two', 'TestPass123!');
  __setQueryExecutor(db.exec);
  t.after(() => __setQueryExecutor(null));

  const badLogin = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'qa_one', password: 'wrongpassword' } }, badLogin);
  assert.equal(badLogin.statusCode, 401);

  const login1 = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'qa_one', password: 'TestPass123!' } }, login1);
  assert.equal(login1.statusCode, 200);
  assert.equal(login1.json.user.accountType, 'test');
  assert.equal(login1.json.user.server, 'Develop');
  assert.equal(login1.json.user.serverLocked, true);
  assert.equal(login1.json.user.uid, '');
  const h1 = { authorization: `Bearer ${login1.json.token}` };

  const tryChange = makeRes();
  await serverHandler({ method: 'POST', headers: h1, body: { server: 'Asia' } }, tryChange);
  assert.equal(tryChange.statusCode, 403);
  assert.equal(tryChange.json.server, 'Develop');

  const ent1 = makeRes();
  await enterHandler({ method: 'POST', headers: h1 }, ent1);
  assert.equal(ent1.statusCode, 200);
  assert.equal(ent1.json.user.uid, '1');
  assert.ok(ent1.json.user.uid.length < 9);

  const login2 = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'qa_two', password: 'TestPass123!' } }, login2);
  const ent2 = makeRes();
  await enterHandler({ method: 'POST', headers: { authorization: `Bearer ${login2.json.token}` } }, ent2);
  assert.equal(ent2.statusCode, 200);
  assert.equal(ent2.json.user.uid, '2');
  assert.ok(ent2.json.user.uid.length < 9);
});

test('帳號中心遷移檔與 schema 包含 account_id、portal_tickets 與裝置欄位', () => {
  for (const rel of ['db/001_schema.sql', 'db/003_account_center.sql']) {
    const sql = readFileSync(path.join(repoRoot, rel), 'utf8');
    assert.match(sql, /account_id_seq/i, rel);
    assert.match(sql, /marketing_subscribed/i, rel);
    assert.match(sql, /targeted_ads/i, rel);
    assert.match(sql, /password_updated_at/i, rel);
    assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.portal_tickets/i, rel);
    assert.match(sql, /account_id cannot be changed once assigned/i, rel);
  }
});

test('帳號管理 API 支援信箱、手機、改密、推薦偏好、裝置撤銷與帳號註銷保護', async (t) => {
  const db = createFakeDb();
  db.seedTestAccount('dev_qa', 'DevPass123!');
  __setQueryExecutor(db.exec);
  t.after(() => __setQueryExecutor(null));

  const reg = makeRes();
  await registerHandler({
    method: 'POST',
    body: {
      account: 'PlayerOne',
      password: 'password123',
      device: { name: 'MacBook Pro', model: 'Mac16%2C8%20%28Apple%20Inc.%29', type: 'desktop' }
    }
  }, reg);
  assert.equal(reg.statusCode, 201);
  assert.equal(reg.json.user.accountId, '100000002');
  const h1 = { authorization: `Bearer ${reg.json.token}` };

  const login2 = makeRes();
  await loginHandler({
    method: 'POST',
    body: {
      account: 'PlayerOne',
      password: 'password123',
      device: { name: 'iPhone SE', model: 'iPhone SE', type: 'ios' }
    }
  }, login2);
  assert.equal(login2.statusCode, 200);
  const h2 = { authorization: `Bearer ${login2.json.token}` };

  const getRes = makeRes();
  await accountHandler({ method: 'GET', headers: h1 }, getRes);
  assert.equal(getRes.statusCode, 200);
  assert.equal(getRes.json.account.accountId, '100000002');
  assert.equal(getRes.json.account.devices.length, 2);
  assert.ok(!JSON.stringify(getRes.json).includes('token_hash'));
  assert.ok(!JSON.stringify(getRes.json).includes('%2C'), '裝置型號不應留存 URL 編碼');
  assert.ok(getRes.json.account.devices.some(d => d.isCurrent));

  // 綁定信箱／手機／更新偏好／改密碼
  const emailRes = makeRes();
  await accountHandler({ method: 'PATCH', headers: h1, body: { action: 'updateEmail', email: 'player01@example.com' } }, emailRes);
  assert.equal(emailRes.statusCode, 200);
  assert.equal(emailRes.json.account.hasEmail, true);
  assert.match(emailRes.json.account.emailMasked, /\*{4}.*@example\.com$/);

  const phoneRes = makeRes();
  await accountHandler({ method: 'PATCH', headers: h1, body: { action: 'updatePhone', phone: '+853 6688 1234' } }, phoneRes);
  assert.equal(phoneRes.statusCode, 200);
  assert.equal(phoneRes.json.account.hasPhone, true);
  assert.match(phoneRes.json.account.phoneMasked, /^\+853\*{4}34$/);

  const prefRes = makeRes();
  await accountHandler({
    method: 'PATCH',
    headers: h1,
    body: { action: 'updatePreferences', marketingSubscribed: true, targetedAds: true }
  }, prefRes);
  assert.equal(prefRes.statusCode, 200);
  assert.deepEqual(prefRes.json.account.preferences, { marketingSubscribed: true, targetedAds: true });

  const badPw = makeRes();
  await accountHandler({
    method: 'PATCH',
    headers: h1,
    body: { action: 'updatePassword', currentPassword: 'wrongpassword', newPassword: 'newpassword456' }
  }, badPw);
  assert.equal(badPw.statusCode, 401);

  const okPw = makeRes();
  await accountHandler({
    method: 'PATCH',
    headers: h1,
    body: { action: 'updatePassword', currentPassword: 'password123', newPassword: 'newpassword456' }
  }, okPw);
  assert.equal(okPw.statusCode, 200);

  // 移除另一台裝置（h2）
  const otherDevice = getRes.json.account.devices.find(d => !d.isCurrent);
  const rmRes = makeRes();
  await accountHandler({ method: 'POST', headers: h1, body: { action: 'removeDevice', deviceId: otherDevice.id } }, rmRes);
  assert.equal(rmRes.statusCode, 200);
  assert.equal(rmRes.json.removed, true);
  assert.equal(rmRes.json.revokedCurrent, false);
  const afterRm = makeRes();
  await meHandler({ method: 'GET', headers: h2 }, afterRm);
  assert.equal(afterRm.statusCode, 401);

  // 解除手機綁定
  const unbindPhone = makeRes();
  await accountHandler({ method: 'PATCH', headers: h1, body: { action: 'unbindPhone' } }, unbindPhone);
  assert.equal(unbindPhone.statusCode, 200);
  assert.equal(unbindPhone.json.account.hasPhone, false);

  // 開發帳號拒絕自助註銷
  const devLogin = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'dev_qa', password: 'DevPass123!' } }, devLogin);
  const devDel = makeRes();
  await accountHandler({
    method: 'POST',
    headers: { authorization: `Bearer ${devLogin.json.token}` },
    body: { action: 'deleteAccount', password: 'DevPass123!', confirmText: '註銷' }
  }, devDel);
  assert.equal(devDel.statusCode, 403);
  assert.equal(devDel.json.code, 'TEST_ACCOUNT_PROTECTED');

  // 普通帳號註銷需正確確認文字與密碼
  const badConfirm = makeRes();
  await accountHandler({
    method: 'POST',
    headers: h1,
    body: { action: 'deleteAccount', password: 'newpassword456', confirmText: 'delete' }
  }, badConfirm);
  assert.equal(badConfirm.statusCode, 400);

  const okDel = makeRes();
  await accountHandler({
    method: 'POST',
    headers: h1,
    body: { action: 'deleteAccount', password: 'newpassword456', confirmText: '註銷' }
  }, okDel);
  assert.equal(okDel.statusCode, 200);
  assert.equal(okDel.json.deleted, true);

  const afterDel = makeRes();
  await meHandler({ method: 'GET', headers: h1 }, afterDel);
  assert.equal(afterDel.statusCode, 401);
});

test('portal-ticket 簽發 60 秒單次票券並拒絕重放', async (t) => {
  const db = createFakeDb();
  __setQueryExecutor(db.exec);
  t.after(() => __setQueryExecutor(null));

  const reg = makeRes();
  await registerHandler({ method: 'POST', body: { account: 'TicketUser', password: 'password123' } }, reg);
  const authHeader = { authorization: `Bearer ${reg.json.token}` };

  const issueRes = makeRes();
  await portalTicketHandler({ method: 'POST', headers: authHeader, body: {} }, issueRes);
  assert.equal(issueRes.statusCode, 201);
  assert.equal(issueRes.json.expiresIn, 60);
  assert.match(issueRes.json.ticket, /^[a-f0-9]{64}$/);

  const exchangeRes = makeRes();
  await portalTicketHandler({
    method: 'POST',
    headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) MicroMessenger/8.0' },
    body: { ticket: issueRes.json.ticket }
  }, exchangeRes);
  assert.equal(exchangeRes.statusCode, 200);
  assert.match(exchangeRes.json.token, /^[a-f0-9]{64}$/);
  assert.equal(exchangeRes.json.user.username, 'TicketUser');

  const replayRes = makeRes();
  await portalTicketHandler({ method: 'POST', body: { ticket: issueRes.json.ticket } }, replayRes);
  assert.equal(replayRes.statusCode, 401);
  assert.equal(replayRes.json.code, 'INVALID_TICKET');
});

test('帳號中心靜態頁面不含第三方品牌與綁定帳號區塊，且 API 函數數不超過 Hobby 上限 12', () => {
  const apiFiles = readdirSync(path.join(repoRoot, 'server/api')).filter(f => f.endsWith('.js'));
  assert.ok(apiFiles.length <= 12, `預期 <= 12 個 API 檔案，實際 ${apiFiles.length}`);

  const forbidden = [
    /HoYoverse/i,
    /COGNOSPHERE/i,
    /miHoYo/i,
    /米哈遊|米哈游/,
    /已綁定帳號|已绑定账号|Linked Accounts/i,
    /Facebook|Game Center|PlayStation|Xbox|Steam|Discord|Twitter/i,
    /innerHTML/
  ];
  for (const name of ['index.html', 'account.css', 'account.js']) {
    const content = readFileSync(path.join(repoRoot, 'server/public', name), 'utf8');
    for (const pat of forbidden) {
      assert.doesNotMatch(content, pat, `server/public/${name} 不應含 ${pat}`);
    }
  }
});
