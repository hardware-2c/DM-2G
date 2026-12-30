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
  hashPassword,
  hashToken,
  NORMAL_SERVERS,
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
import userDataHandler from '../server/api/user-data.js';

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
  let nextUid = 100000001;
  let seqId = 1;
  const seenSql = [];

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
      const row = {
        id: `uuid-${seqId++}`,
        uid: String(nextUid++),
        username,
        username_lower: usernameLower,
        password_hash: passwordHash,
        account_type: 'normal',
        server_region: null,
        server_locked_at: null,
        user_data: {}
      };
      users.set(usernameLower, row);
      return [{ ...row }];
    }

    if (q.startsWith('INSERT INTO public.sessions')) {
      const [tokenHash, userId, expiresAt] = params;
      sessions.set(tokenHash, { token_hash: tokenHash, user_id: userId, expires_at: expiresAt });
      return [];
    }

    if (q.startsWith('DELETE FROM public.sessions')) {
      sessions.delete(params[0]);
      return [];
    }

    if (q.includes('FROM public.users WHERE username_lower = $1')) {
      const row = users.get(params[0]);
      return row ? [{ ...row }] : [];
    }

    if (q.includes('FROM public.sessions s INNER JOIN public.users u')) {
      const session = sessions.get(params[0]);
      if (!session || new Date(session.expires_at).getTime() <= Date.now()) return [];
      const user = Array.from(users.values()).find(u => u.id === session.user_id);
      return user ? [{ ...user }] : [];
    }

    if (q.startsWith('UPDATE public.users SET server_region = $1')) {
      const [server, userId] = params;
      const user = Array.from(users.values()).find(u => u.id === userId);
      if (!user || user.account_type !== 'normal' || user.server_region !== null) return [];
      user.server_region = server;
      user.server_locked_at = new Date().toISOString();
      return [{ ...user }];
    }

    if (q.includes('SELECT account_type, server_region FROM public.users WHERE id = $1')) {
      const user = Array.from(users.values()).find(u => u.id === params[0]);
      return user ? [{ account_type: user.account_type, server_region: user.server_region }] : [];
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
    seenSql,
    exec: runQuery,
    seedTestAccount(username, password) {
      const row = {
        id: `uuid-${seqId++}`,
        uid: String(nextUid++),
        username,
        username_lower: username.toLowerCase(),
        password_hash: hashPassword(password),
        account_type: 'test',
        server_region: TEST_SERVER,
        server_locked_at: new Date().toISOString(),
        user_data: {}
      };
      users.set(row.username_lower, row);
      return row;
    }
  };
}

test('資料庫綱要包含帳號類型約束、伺服器鎖定約束與不可逆觸發器', () => {
  const sql = readFileSync(path.join(repoRoot, 'db/001_schema.sql'), 'utf8');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.users/i);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.sessions/i);
  assert.match(sql, /account_type IN \('normal', 'test'\)/);
  assert.match(sql, /server_region = 'Develop'/);
  assert.match(sql, /'Asia', 'Europe', 'America', 'TW,HK,MO'/);
  assert.match(sql, /CREATE TRIGGER trg_users_server_immutable/i);
  assert.match(sql, /ERRCODE = '23514'/);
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

test('API 全流程：普通註冊→拒絕 Develop→首次選服鎖定→拒絕改服→資料合併→登出', async (t) => {
  const db = createFakeDb();
  __setQueryExecutor(db.exec);
  t.after(() => { __setQueryExecutor(null); __resetClientCache(); });

  const healthRes = makeRes();
  await healthHandler({ method: 'GET' }, healthRes);
  assert.equal(healthRes.statusCode, 200);
  assert.equal(healthRes.json.database, 'neon');

  const regRes = makeRes();
  await registerHandler({ method: 'POST', body: { account: 'PlayerOne', password: 'password123' } }, regRes);
  assert.equal(regRes.statusCode, 201);
  assert.equal(regRes.json.user.accountType, 'normal');
  assert.equal(regRes.json.user.server, '');
  assert.equal(regRes.json.user.serverLocked, false);
  assert.ok(!('password_hash' in regRes.json.user));
  const token = regRes.json.token;

  const dupRes = makeRes();
  await registerHandler({ method: 'POST', body: { account: 'playerone', password: 'password123' } }, dupRes);
  assert.equal(dupRes.statusCode, 409);

  const authHeader = { authorization: `Bearer ${token}` };

  const devTry = makeRes();
  await serverHandler({ method: 'POST', headers: authHeader, body: { server: 'Develop' } }, devTry);
  assert.equal(devTry.statusCode, 400);

  const lockRes = makeRes();
  await serverHandler({ method: 'POST', headers: authHeader, body: { server: 'Asia' } }, lockRes);
  assert.equal(lockRes.statusCode, 200);
  assert.equal(lockRes.json.user.server, 'Asia');
  assert.equal(lockRes.json.user.serverLocked, true);

  const changeTry = makeRes();
  await serverHandler({ method: 'POST', headers: authHeader, body: { server: 'Europe' } }, changeTry);
  assert.equal(changeTry.statusCode, 409);
  assert.equal(changeTry.json.server, 'Asia');

  const patchRes = makeRes();
  await userDataHandler({ method: 'PATCH', headers: authHeader, body: { settings: { volAll: 7 } } }, patchRes);
  assert.equal(patchRes.statusCode, 200);
  assert.deepEqual(patchRes.json.userData, { settings: { volAll: 7 } });

  const meRes = makeRes();
  await meHandler({ method: 'GET', headers: authHeader }, meRes);
  assert.equal(meRes.statusCode, 200);
  assert.equal(meRes.json.user.server, 'Asia');
  assert.deepEqual(meRes.json.user.userData, { settings: { volAll: 7 } });

  const logoutRes = makeRes();
  await logoutHandler({ method: 'POST', headers: authHeader }, logoutRes);
  assert.equal(logoutRes.statusCode, 200);
  assert.ok(!db.sessions.has(hashToken(token)));

  const afterLogout = makeRes();
  await meHandler({ method: 'GET', headers: authHeader }, afterLogout);
  assert.equal(afterLogout.statusCode, 401);

  assert.deepEqual(NORMAL_SERVERS, ['Asia', 'Europe', 'America', 'TW,HK,MO']);
  for (const call of db.seenSql) {
    assert.ok(!call.sql.includes('PlayerOne'), '使用者輸入不得拼入 SQL 字串');
    assert.ok(!call.sql.includes('password123'), '密碼不得拼入 SQL 字串');
  }
});

test('管理員派發的測試帳號登入固定顯示 Develop 且不可改服', async (t) => {
  const db = createFakeDb();
  db.seedTestAccount('qa_member', 'TestPass123!');
  __setQueryExecutor(db.exec);
  t.after(() => __setQueryExecutor(null));

  const badLogin = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'qa_member', password: 'wrongpassword' } }, badLogin);
  assert.equal(badLogin.statusCode, 401);

  const okLogin = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'qa_member', password: 'TestPass123!' } }, okLogin);
  assert.equal(okLogin.statusCode, 200);
  assert.equal(okLogin.json.user.accountType, 'test');
  assert.equal(okLogin.json.user.server, 'Develop');
  assert.equal(okLogin.json.user.serverLocked, true);

  const tryChange = makeRes();
  await serverHandler({
    method: 'POST',
    headers: { authorization: `Bearer ${okLogin.json.token}` },
    body: { server: 'Asia' }
  }, tryChange);
  assert.equal(tryChange.statusCode, 403);
  assert.equal(tryChange.json.server, 'Develop');
});
