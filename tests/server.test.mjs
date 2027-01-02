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
  formatAccountId,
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
import gameDataHandler from '../server/api/game-data.js';
import adminHandler from '../server/api/admin.js';
import {
  __setMailSender,
  __setSmtpTransportFactory,
  getMailTransportMode,
  isMailConfigured,
  sendPasswordResetEmail
} from '../server/lib/mail.js';
import {
  ITEM_SUBCATEGORIES,
  GLOSSARY_TERM_CATEGORIES,
  buildGlossaryMap,
  computeGlossaryUsage,
  generateTermKey,
  GLOSSARY_CATEGORY_RULES,
  normalizeLang,
  resolveGlossaryText,
  validateBannerInput,
  validateGlossaryInput,
  validateItemProps
} from '../server/lib/cms.js';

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
  const resetCodes = [];
  let resetSeq = 1;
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

    if (q.startsWith('DELETE FROM public.sessions WHERE user_id = $1')) {
      const userId = params[0];
      for (const [k, s] of sessions.entries()) {
        if (s.user_id === userId) sessions.delete(k);
      }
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
      const onlyExpired = q.includes('expires_at <= NOW()');
      const nowMs = Date.now();
      for (const [k, tk] of portalTickets.entries()) {
        if (tk.user_id === params[0] && (!onlyExpired || new Date(tk.expires_at).getTime() <= nowMs)) {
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

    if (q.includes('FROM public.password_reset_codes') && q.includes("channel = 'email'")) {
      const matches = resetCodes
        .filter(r => r.user_id === params[0] && r.channel === 'email')
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      return matches.slice(0, 1).map(r => ({ created_at: r.created_at }));
    }

    if (q.includes('FROM public.password_reset_codes') && q.includes('consumed_at IS NULL AND expires_at > NOW()')) {
      const nowMs = Date.now();
      const matches = resetCodes
        .filter(r => r.user_id === params[0] && !r.consumed_at && new Date(r.expires_at).getTime() > nowMs)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      return matches.slice(0, 1).map(r => ({ ...r }));
    }

    if (q.startsWith('UPDATE public.password_reset_codes SET consumed_at = NOW() WHERE user_id = $1')) {
      const now = new Date().toISOString();
      resetCodes.forEach(r => {
        if (r.user_id === params[0] && !r.consumed_at) r.consumed_at = now;
      });
      return [];
    }

    if (q.startsWith('INSERT INTO public.password_reset_codes')) {
      const [userId, codeHash, targetHint, maxAttempts, expiresAt] = params;
      const row = {
        id: `rst-${resetSeq++}`,
        user_id: userId,
        code_hash: codeHash,
        channel: q.includes("'admin'") ? 'admin' : 'email',
        target_hint: targetHint,
        attempts: 0,
        max_attempts: maxAttempts,
        created_at: new Date().toISOString(),
        expires_at: expiresAt,
        consumed_at: null
      };
      resetCodes.push(row);
      return [{ id: row.id, expires_at: row.expires_at }];
    }

    if (q.startsWith('UPDATE public.password_reset_codes SET consumed_at = NOW() WHERE id = $1 AND consumed_at IS NULL')) {
      const row = resetCodes.find(r => r.id === params[0]);
      if (!row || row.consumed_at || new Date(row.expires_at).getTime() <= Date.now() || row.attempts >= row.max_attempts) {
        return [];
      }
      row.consumed_at = new Date().toISOString();
      return [{ id: row.id }];
    }

    if (q.startsWith('UPDATE public.password_reset_codes SET consumed_at = NOW() WHERE id = $1')) {
      const row = resetCodes.find(r => r.id === params[0]);
      if (row) row.consumed_at = new Date().toISOString();
      return [];
    }

    if (q.startsWith('UPDATE public.password_reset_codes SET attempts = $1, consumed_at = NOW() WHERE id = $2')) {
      const row = resetCodes.find(r => r.id === params[1]);
      if (row) {
        row.attempts = params[0];
        row.consumed_at = new Date().toISOString();
      }
      return [];
    }

    if (q.startsWith('UPDATE public.password_reset_codes SET attempts = $1 WHERE id = $2')) {
      const row = resetCodes.find(r => r.id === params[1]);
      if (row) row.attempts = params[0];
      return [];
    }

    if (q.includes('FROM public.users WHERE username_lower = $1')) {
      const row = users.get(params[0]);
      return row ? [{ ...row }] : [];
    }

    if (q.includes('FROM public.users WHERE LOWER(email) = $1')) {
      const target = String(params[0] || '').toLowerCase();
      const row = Array.from(users.values()).find(u => u.email && u.email.toLowerCase() === target);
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

test('formatUid 與 formatAccountId 統一補齊 9 位前導零並將空值或 0 正規化為空字串', () => {
  assert.equal(formatUid(null), '');
  assert.equal(formatUid(undefined), '');
  assert.equal(formatUid(''), '');
  assert.equal(formatUid(0), '');
  assert.equal(formatUid('000000000'), '');
  assert.equal(formatUid(1), '000000001');
  assert.equal(formatUid('000000001'), '000000001');
  assert.equal(formatUid('000000042'), '000000042');
  assert.equal(formatUid('800000001'), '800000001');
  assert.equal(formatUid(900000012), '900000012');
  assert.equal(formatAccountId(null), '');
  assert.equal(formatAccountId(1), '000000001');
  assert.equal(formatAccountId('2'), '000000002');
  assert.equal(formatAccountId('100000001'), '100000001');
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

test('管理員派發的測試帳號固定 Develop，首次進遊戲依序得 000000001/000000002（9 位保留前導零）且不可改服', async (t) => {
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
  assert.equal(ent1.json.user.uid, '000000001');
  assert.equal(ent1.json.user.uid.length, 9);

  const login2 = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'qa_two', password: 'TestPass123!' } }, login2);
  const ent2 = makeRes();
  await enterHandler({ method: 'POST', headers: { authorization: `Bearer ${login2.json.token}` } }, ent2);
  assert.equal(ent2.statusCode, 200);
  assert.equal(ent2.json.user.uid, '000000002');
  assert.equal(ent2.json.user.uid.length, 9);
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

// ================= CMS / 不公開管理員後台與四語引用名詞同步測試 =================

function createCmsFakeDb() {
  const users = new Map();
  const sessions = new Map();
  const portalTickets = new Map();
  const resetCodes = [];
  let resetSeq = 1;
  const glossary = new Map();
  const lessons = new Map();
  const drills = new Map();
  const banners = new Map();
  const events = new Map();
  const auditLogs = [];
  let meta = { content_version: 1, internal_api_base: '', updated_at: new Date().toISOString() };
  let auditSeq = 1;

  function seedUser({ id, username, password, isAdmin = false, accountType = 'normal', server = 'Asia', email = null, accountId = null, uid = null }) {
    const lower = username.toLowerCase();
    const row = {
      id,
      account_id: accountId !== null ? String(accountId) : String(100000000 + users.size + 1),
      uid: uid !== null ? String(uid) : String(800000000 + users.size + 1),
      username,
      username_lower: lower,
      password_hash: hashPassword(password),
      password_updated_at: new Date().toISOString(),
      email,
      phone: null,
      marketing_subscribed: false,
      targeted_ads: false,
      account_type: accountType,
      is_admin: isAdmin,
      server_region: server,
      server_locked_at: new Date().toISOString(),
      character_created_at: new Date().toISOString(),
      user_data: {}
    };
    users.set(lower, row);
    return row;
  }

  async function exec(sql, params = []) {
    const q = sql.replace(/\s+/g, ' ').trim();

    if (q.includes('FROM public.users WHERE is_admin = TRUE')) {
      return Array.from(users.values())
        .filter(u => u.is_admin)
        .sort((a, b) => Number(a.account_id || 0) - Number(b.account_id || 0))
        .map(u => ({ ...u }));
    }
    if (q.includes('FROM public.users WHERE username_lower = $1')) {
      const row = users.get(params[0]);
      return row ? [{ ...row }] : [];
    }
    if (q.includes('FROM public.users WHERE LOWER(email) = $1')) {
      const target = String(params[0] || '').toLowerCase();
      const row = Array.from(users.values()).find(u => u.email && u.email.toLowerCase() === target);
      return row ? [{ ...row }] : [];
    }
    if (q.startsWith('UPDATE public.users SET password_hash = $1')) {
      const user = Array.from(users.values()).find(u => u.id === params[1]);
      if (user) {
        user.password_hash = params[0];
        user.password_updated_at = new Date().toISOString();
      }
      return [];
    }
    if (q.startsWith('INSERT INTO public.sessions')) {
      const [tokenHash, userId, deviceName, deviceModel, deviceType, expiresAt] = params;
      const id = `sess-${sessions.size + 1}`;
      sessions.set(tokenHash, { id, token_hash: tokenHash, user_id: userId, device_name: deviceName, device_model: deviceModel, device_type: deviceType, expires_at: expiresAt });
      return [{ id }];
    }
    if (q.startsWith('DELETE FROM public.sessions WHERE user_id = $1')) {
      for (const [k, s] of sessions.entries()) {
        if (s.user_id === params[0]) sessions.delete(k);
      }
      return [];
    }
    if (q.startsWith('DELETE FROM public.portal_tickets WHERE user_id = $1')) {
      for (const [k, tk] of portalTickets.entries()) {
        if (tk.user_id === params[0]) portalTickets.delete(k);
      }
      return [];
    }
    if (q.startsWith('SELECT s.id AS session_id, u.id')) {
      const sess = sessions.get(params[0]);
      if (!sess) return [];
      const user = Array.from(users.values()).find(u => u.id === sess.user_id);
      return user ? [{ session_id: sess.id, ...user }] : [];
    }
    if (q.includes('FROM public.password_reset_codes') && q.includes('consumed_at IS NULL AND expires_at > NOW()')) {
      const nowMs = Date.now();
      const matches = resetCodes
        .filter(r => r.user_id === params[0] && !r.consumed_at && new Date(r.expires_at).getTime() > nowMs)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      return matches.slice(0, 1).map(r => ({ ...r }));
    }
    if (q.startsWith('UPDATE public.password_reset_codes SET consumed_at = NOW() WHERE user_id = $1')) {
      const now = new Date().toISOString();
      resetCodes.forEach(r => {
        if (r.user_id === params[0] && !r.consumed_at) r.consumed_at = now;
      });
      return [];
    }
    if (q.startsWith('INSERT INTO public.password_reset_codes')) {
      const isAdmin = q.includes("'admin'");
      const row = isAdmin
        ? {
            id: `rst-${resetSeq++}`,
            user_id: params[0],
            code_hash: params[1],
            channel: 'admin',
            target_hint: params[2],
            attempts: 0,
            max_attempts: params[3],
            issued_by: params[4],
            created_at: new Date().toISOString(),
            expires_at: new Date(Date.now() + Number(params[5]) * 1000).toISOString(),
            consumed_at: null
          }
        : {
            id: `rst-${resetSeq++}`,
            user_id: params[0],
            code_hash: params[1],
            channel: 'email',
            target_hint: params[2],
            attempts: 0,
            max_attempts: params[3],
            issued_by: null,
            created_at: new Date().toISOString(),
            expires_at: params[4],
            consumed_at: null
          };
      resetCodes.push(row);
      return [{ id: row.id, expires_at: row.expires_at }];
    }
    if (q.startsWith('UPDATE public.password_reset_codes SET consumed_at = NOW() WHERE id = $1 AND consumed_at IS NULL')) {
      const row = resetCodes.find(r => r.id === params[0]);
      if (!row || row.consumed_at || new Date(row.expires_at).getTime() <= Date.now() || row.attempts >= row.max_attempts) {
        return [];
      }
      row.consumed_at = new Date().toISOString();
      return [{ id: row.id }];
    }
    if (q.startsWith('UPDATE public.password_reset_codes SET attempts = $1, consumed_at = NOW() WHERE id = $2')) {
      const row = resetCodes.find(r => r.id === params[1]);
      if (row) {
        row.attempts = params[0];
        row.consumed_at = new Date().toISOString();
      }
      return [];
    }
    if (q.startsWith('UPDATE public.password_reset_codes SET attempts = $1 WHERE id = $2')) {
      const row = resetCodes.find(r => r.id === params[1]);
      if (row) row.attempts = params[0];
      return [];
    }
    if (q.startsWith('SELECT internal_api_base FROM public.cms_meta')) {
      return [{ internal_api_base: meta.internal_api_base || '' }];
    }
    if (q.startsWith('SELECT content_version,')) {
      return [{ ...meta }];
    }
    if (q.includes('public.cms_meta') && q.includes('internal_api_base')) {
      meta = { content_version: 1, internal_api_base: params[0] || '', updated_at: new Date().toISOString() };
      return [{ ...meta }];
    }
    if (q.startsWith('UPDATE public.cms_meta SET content_version = 1') || q.startsWith('INSERT INTO public.cms_meta')) {
      meta = { ...meta, content_version: 1, updated_at: new Date().toISOString() };
      return [{ ...meta }];
    }
    if (q.startsWith('INSERT INTO public.cms_audit_logs')) {
      if (q.includes("'reset_code'")) {
        const [, actor_username, entity_id, summary] = params;
        auditLogs.unshift({ id: auditSeq++, actor_username, action: 'reset_code', entity_type: 'user', entity_id, summary, created_at: new Date().toISOString() });
      } else if (q.includes("'internal_config'")) {
        const [, actor_username, summary] = params;
        auditLogs.unshift({ id: auditSeq++, actor_username, action: 'update', entity_type: 'internal_config', entity_id: 'internal_api_base', summary, created_at: new Date().toISOString() });
      } else {
        const [, actor_username, action, entity_type, entity_id, summary] = params;
        auditLogs.unshift({ id: auditSeq++, actor_username, action, entity_type, entity_id, summary, created_at: new Date().toISOString() });
      }
      return [];
    }
    if (q.startsWith('SELECT id, actor_username, action, entity_type, entity_id, summary, created_at FROM public.cms_audit_logs')) {
      return auditLogs.slice(0, 100);
    }

    // glossary
    if (q.startsWith('SELECT term_key, category,')) {
      return Array.from(glossary.values());
    }
    if (q.startsWith('SELECT term_key FROM public.glossary_terms')) {
      return Array.from(glossary.keys()).map(term_key => ({ term_key }));
    }
    if (q.startsWith('INSERT INTO public.glossary_terms')) {
      const hasProps = q.includes('item_props');
      const hasSub = q.includes('sub_category');
      let term_key, category, sub_category = '', item_props = {}, label_zh, label_cn, label_en, label_pt, note;
      if (hasProps) {
        [term_key, category, sub_category] = params;
        item_props = typeof params[3] === 'string' ? JSON.parse(params[3]) : (params[3] || {});
        [, , , , label_zh, label_cn, label_en, label_pt, note] = params;
      } else {
        const [k, c, subOrZh, a, b, d, e] = params;
        term_key = k;
        category = c;
        sub_category = hasSub ? subOrZh : '';
        label_zh = hasSub ? a : subOrZh;
        label_cn = hasSub ? b : a;
        label_en = hasSub ? d : b;
        label_pt = hasSub ? e : d;
        note = hasSub ? params[7] : e;
      }
      if (q.includes('DO NOTHING') && glossary.has(term_key)) return [];
      const row = { term_key, category, sub_category, item_props, label_zh, label_cn, label_en, label_pt, note, updated_at: new Date().toISOString() };
      glossary.set(term_key, row);
      return [row];
    }
    if (q.startsWith('DELETE FROM public.glossary_terms WHERE term_key = $1')) {
      const existing = glossary.get(params[0]);
      if (!existing) return [];
      if (q.includes("category = 'item'") && existing.category !== 'item') return [];
      glossary.delete(params[0]);
      return [{ term_key: params[0] }];
    }

    // lessons
    if (q.includes('FROM public.cms_lessons')) {
      const all = Array.from(lessons.values());
      return q.includes('enabled = TRUE') ? all.filter(r => r.enabled) : all;
    }
    if (q.startsWith('INSERT INTO public.cms_lessons')) {
      const [id, category, sort_order, title, pages, enabled] = params;
      const row = { id, category, sort_order, title: JSON.parse(title), pages: JSON.parse(pages), enabled, updated_at: new Date().toISOString() };
      lessons.set(id, row);
      return [row];
    }
    if (q.startsWith('DELETE FROM public.cms_lessons WHERE id = $1')) {
      if (!lessons.has(params[0])) return [];
      lessons.delete(params[0]);
      return [{ id: params[0] }];
    }

    // drills
    if (q.includes('FROM public.cms_drills')) {
      const all = Array.from(drills.values());
      return q.includes('enabled = TRUE') ? all.filter(r => r.enabled) : all;
    }
    if (q.startsWith('INSERT INTO public.cms_drills')) {
      const [id, category, sort_order, title, image, summary, mechanic, guides, rewards, note, enabled] = params;
      const row = {
        id, category, sort_order, title: JSON.parse(title), image,
        summary: JSON.parse(summary), mechanic: JSON.parse(mechanic), guides: JSON.parse(guides),
        rewards: JSON.parse(rewards), note, enabled, updated_at: new Date().toISOString()
      };
      drills.set(id, row);
      return [row];
    }
    if (q.startsWith('DELETE FROM public.cms_drills WHERE id = $1')) {
      if (!drills.has(params[0])) return [];
      drills.delete(params[0]);
      return [{ id: params[0] }];
    }

    // banners
    if (q.includes('FROM public.cms_banners')) {
      const all = Array.from(banners.values());
      return q.includes('enabled = TRUE') ? all.filter(r => r.enabled) : all;
    }
    if (q.startsWith('INSERT INTO public.cms_banners')) {
      const [id, pool_type, title, description, image, featured_items, start_at, end_at, sort_order, enabled] = params;
      const row = {
        id, pool_type, title: JSON.parse(title), description: JSON.parse(description), image,
        featured_items: JSON.parse(featured_items), start_at, end_at, sort_order, enabled, updated_at: new Date().toISOString()
      };
      banners.set(id, row);
      return [row];
    }
    if (q.startsWith('DELETE FROM public.cms_banners WHERE id = $1')) {
      if (!banners.has(params[0])) return [];
      banners.delete(params[0]);
      return [{ id: params[0] }];
    }

    // events
    if (q.includes('FROM public.cms_events')) {
      const all = Array.from(events.values());
      return q.includes('enabled = TRUE') ? all.filter(r => r.enabled) : all;
    }
    if (q.startsWith('INSERT INTO public.cms_events')) {
      const [id, event_type, title, description, image, rewards, start_at, end_at, sort_order, enabled] = params;
      const row = {
        id, event_type, title: JSON.parse(title), description: JSON.parse(description), image,
        rewards: JSON.parse(rewards), start_at, end_at, sort_order, enabled, updated_at: new Date().toISOString()
      };
      events.set(id, row);
      return [row];
    }
    if (q.startsWith('DELETE FROM public.cms_events WHERE id = $1')) {
      if (!events.has(params[0])) return [];
      events.delete(params[0]);
      return [{ id: params[0] }];
    }

    throw new Error(`未處理的 CMS 測試 SQL: ${q}`);
  }

  return { exec, seedUser, glossary, lessons, drills, banners, events, auditLogs };
}

test('db/004_admin_cms.sql 與 db/005_cms_glossary_and_lessons.sql 與 db/001_schema.sql 結構一致且已移除填寫表', () => {
  const mig = readFileSync(path.join(repoRoot, 'db/004_admin_cms.sql'), 'utf8');
  const mig5 = readFileSync(path.join(repoRoot, 'db/005_cms_glossary_and_lessons.sql'), 'utf8');
  const schema = readFileSync(path.join(repoRoot, 'db/001_schema.sql'), 'utf8');
  for (const tbl of ['cms_meta', 'glossary_terms', 'cms_lessons', 'cms_drills', 'cms_banners', 'cms_events', 'cms_audit_logs']) {
    assert.match(mig, new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${tbl}`), `004 缺少 ${tbl}`);
    assert.match(schema, new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${tbl}`), `001 缺少 ${tbl}`);
  }
  assert.match(mig, /ADD COLUMN IF NOT EXISTS is_admin BOOLEAN/);
  assert.match(schema, /is_admin BOOLEAN NOT NULL DEFAULT FALSE/);
  assert.match(schema, /label_zh TEXT NOT NULL CHECK \(btrim\(label_zh\) <> ''\)/);
  assert.match(mig5, /chk_glossary_label_zh_nonempty/);
  for (const sql of [mig, mig5]) {
    assert.doesNotMatch(sql, /INSERT INTO public\.(glossary_terms|cms_lessons|cms_drills)/, '內容只可由 006 寫入，避免重跑復活已刪除項目');
  }
  const mig6 = readFileSync(path.join(repoRoot, 'db/006_cms_final_content.sql'), 'utf8');
  assert.match(mig6, /IF EXISTS \(SELECT 1 FROM public\.cms_audit_logs\) THEN[\s\S]*?RETURN;/, '006 不可覆寫人手編修');
  assert.equal(existsSync(path.join(repoRoot, 'docs/DM-2G-教學填寫表.xlsx')), false, '填寫表匯入後應刪除');
  const apiFiles = readdirSync(path.join(repoRoot, 'server/api')).filter(f => f.endsWith('.js'));
  assert.equal(apiFiles.length, 12, `預期剛好 12 個 API 檔案（Hobby 上限），實際 ${apiFiles.length}`);
});

test('cms.js 四語解析、繁體必填、系統鍵值生成、驗證與引用統計正常', () => {
  assert.equal(normalizeLang('zh-TW'), 'zh');
  assert.equal(normalizeLang('zh_Hans'), 'cn');
  assert.equal(normalizeLang('en-US'), 'en');
  assert.equal(normalizeLang('pt-BR'), 'pt');
  assert.equal(normalizeLang('ja-JP'), 'zh');

  const g = buildGlossaryMap([{
    term_key: 'skill_point', category: 'battle',
    label_zh: '戰技點', label_cn: '战技点', label_en: 'Skill Point', label_pt: 'Ponto de Perícia'
  }]);
  assert.equal(resolveGlossaryText('需要{{term:skill_point}}與{{term:unknown_key}}', g, 'pt'), '需要Ponto de Perícia與{{term:unknown_key}}');
  assert.equal(resolveGlossaryText('需要{{term:skill_point}}', g, 'cn'), '需要战技点');

  // 僅繁體中文必填，其餘語系可留空日後補
  const partialTerm = validateGlossaryInput({
    category: 'system',
    labels: { zh: '智樞', cn: '', en: '', pt: '' }
  }, { allowMissingKey: true });
  assert.equal(partialTerm.key, '');
  assert.equal(partialTerm.labels.zh, '智樞');
  assert.equal(partialTerm.labels.cn, '');

  assert.throws(() => validateGlossaryInput({
    key: 'bad_term', category: 'battle',
    labels: { zh: '', cn: '简中', en: 'English', pt: 'Português' }
  }), /繁體中文/);

  // 系統鍵值生成：英文轉蛇形並自動避撞；無英文產生 term_<8hex>
  assert.equal(generateTermKey({ zh: '戰技點', en: 'Skill Point' }, new Set()), 'skill_point');
  assert.equal(generateTermKey({ zh: '戰技點', en: 'Skill Point' }, new Set(['skill_point'])), 'skill_point_2');
  assert.match(generateTermKey({ zh: '智樞', en: '' }, new Set()), /^term_[0-9a-f]{8}$/);

  assert.throws(() => validateBannerInput({
    id: 'b1', poolType: 'character', title: { zh: '卡池' },
    startAt: '2027-02-01T00:00:00Z', endAt: '2027-01-01T00:00:00Z'
  }), /結束時間/);

  const usage = computeGlossaryUsage(
    [{ term_key: 'skill_point' }, { term_key: 'unused_key' }],
    {
      lessons: [{ id: 'points', title: { zh: '{{term:skill_point}}' }, pages: [] }],
      drills: [{ id: 'F001', title: { zh: '訓練' }, summary: { zh: '［{{term:skill_point}}］' }, mechanic: { zh: '' }, guides: [] }],
      banners: [],
      events: []
    }
  );
  assert.equal(usage.skill_point.length, 2);
  assert.equal(usage.unused_key.length, 0);
});

test('/api/admin 權限驗證、系統自動生成鍵值、引用刪除保護與 /api/game-data 即時同步', async (t) => {
  const db = createCmsFakeDb();
  db.seedUser({ id: 'u-admin', username: 'Rimuru', password: 'AdminPass123!', isAdmin: true });
  db.seedUser({ id: 'u-user', username: 'PlayerOne', password: 'UserPass123!', isAdmin: false });
  __setQueryExecutor(db.exec);
  const prevKey = process.env.ADMIN_ACCESS_KEY;
  delete process.env.ADMIN_ACCESS_KEY;
  t.after(() => {
    __setQueryExecutor(null);
    if (prevKey === undefined) delete process.env.ADMIN_ACCESS_KEY;
    else process.env.ADMIN_ACCESS_KEY = prevKey;
  });

  // 未登入 -> 401 且仍帶 noindex
  const unauth = makeRes();
  await adminHandler({ method: 'GET', headers: {} }, unauth);
  assert.equal(unauth.statusCode, 401);
  assert.equal(unauth.headers['x-robots-tag'], 'noindex, nofollow, noarchive');
  assert.equal(unauth.headers['cache-control'], 'no-store');

  // 普通帳號 -> 403
  const userLogin = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'PlayerOne', password: 'UserPass123!' } }, userLogin);
  assert.equal(userLogin.json.user.isAdmin, false);
  const forbidden = makeRes();
  await adminHandler({ method: 'GET', headers: { authorization: `Bearer ${userLogin.json.token}` } }, forbidden);
  assert.equal(forbidden.statusCode, 403);

  // 管理員登入並測試可選 ADMIN_ACCESS_KEY
  const adminLogin = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'Rimuru', password: 'AdminPass123!' } }, adminLogin);
  assert.equal(adminLogin.json.user.isAdmin, true);
  const adminAuth = { authorization: `Bearer ${adminLogin.json.token}` };

  process.env.ADMIN_ACCESS_KEY = 'secret-cms-key';
  const badKey = makeRes();
  await adminHandler({ method: 'GET', headers: { ...adminAuth, 'x-admin-key': 'wrong' } }, badKey);
  assert.equal(badKey.statusCode, 403);
  assert.equal(badKey.json.code, 'ADMIN_KEY_REQUIRED');
  const okKey = makeRes();
  await adminHandler({ method: 'GET', headers: { ...adminAuth, 'x-admin-key': 'secret-cms-key' } }, okKey);
  assert.equal(okKey.statusCode, 200);
  delete process.env.ADMIN_ACCESS_KEY;

  // 新增僅填繁體中文且不傳 key 的引用名詞 -> 系統自動生成鍵值並支援回退
  const autoRes = makeRes();
  await adminHandler({
    method: 'POST', headers: adminAuth,
    body: { entity: 'glossary', action: 'upsert', data: { category: 'system', labels: { zh: '命途', cn: '', en: '', pt: '' } } }
  }, autoRes);
  assert.equal(autoRes.statusCode, 200);
  assert.match(autoRes.json.id, /^term_[0-9a-f]{8}$/);
  assert.equal(autoRes.json.item.labels.zh, '命途');
  assert.equal(autoRes.json.item.labels.en, '');

  const autoGdEn = makeRes();
  await gameDataHandler({ method: 'GET', url: '/api/game-data?lang=en' }, autoGdEn);
  assert.equal(autoGdEn.json.glossary[autoRes.json.id], '命途');

  // 新增四語引用名詞 + 教學 + 訓練 + 卡池 + 活動
  for (const body of [
    { entity: 'glossary', action: 'upsert', data: { key: 'skill_point', category: 'battle', labels: { zh: '戰技點', cn: '战技点', en: 'Skill Point', pt: 'Ponto de Perícia' } } },
    { entity: 'glossary', action: 'upsert', data: { key: 'temp_term', category: 'general', labels: { zh: '暫時詞', cn: '暂时词', en: 'Temp', pt: 'Temp' } } },
    { entity: 'lesson', action: 'upsert', data: { id: 'points', category: 'battle', sortOrder: 1, title: { zh: '{{term:skill_point}}' }, pages: [{ image: '/assets/lesson/points.jpg', text: { zh: '消耗{{term:skill_point}}' } }], enabled: true } },
    { entity: 'drill', action: 'upsert', data: { id: 'F001', category: 'basic', sortOrder: 1, title: { zh: '{{term:skill_point}}訓練' }, image: '/assets/lesson/points.jpg', summary: { zh: '［{{term:skill_point}}］說明' }, mechanic: { zh: '使用［{{term:skill_point}}］' }, guides: [{ step: 1, text: { zh: '引導{{term:skill_point}}' } }], enabled: true } },
    { entity: 'banner', action: 'upsert', data: { id: 'b01', poolType: 'character', title: { zh: '{{term:skill_point}}UP池' }, featuredItems: ['角色A'], enabled: true } },
    { entity: 'event', action: 'upsert', data: { id: 'e01', eventType: 'limited', title: { zh: '{{term:skill_point}}活動' }, rewards: [{ label: '{{term:skill_point}}禮包', count: 1 }], enabled: true } }
  ]) {
    const r = makeRes();
    await adminHandler({ method: 'POST', headers: adminAuth, body }, r);
    assert.equal(r.statusCode, 200, JSON.stringify(r.json));
  }

  // 刪除引用中的引用名詞 -> 409 TERM_IN_USE
  const delInUse = makeRes();
  await adminHandler({ method: 'POST', headers: adminAuth, body: { entity: 'glossary', action: 'delete', id: 'skill_point' } }, delInUse);
  assert.equal(delInUse.statusCode, 409);
  assert.equal(delInUse.json.code, 'TERM_IN_USE');
  assert.equal(delInUse.json.references.length, 4);

  // 刪除未引用的引用名詞 -> 200
  const delUnused = makeRes();
  await adminHandler({ method: 'POST', headers: adminAuth, body: { entity: 'glossary', action: 'delete', id: 'temp_term' } }, delUnused);
  assert.equal(delUnused.statusCode, 200);

  // 修改引用名詞 -> /api/game-data 所有引用全部自動同步
  const updTerm = makeRes();
  await adminHandler({
    method: 'POST', headers: adminAuth,
    body: { entity: 'glossary', action: 'upsert', data: { key: 'skill_point', category: 'battle', labels: { zh: '星魂點', cn: '星魂点', en: 'Soul Point', pt: 'Ponto de Alma' } } }
  }, updTerm);
  assert.equal(updTerm.statusCode, 200);

  const gdZh = makeRes();
  await gameDataHandler({ method: 'GET', url: '/api/game-data?lang=zh' }, gdZh);
  assert.equal(gdZh.statusCode, 200);
  assert.equal(gdZh.json.lessons[0].title, '星魂點');
  assert.equal(gdZh.json.drills[0].summary, '［星魂點］說明');
  assert.equal(gdZh.json.banners[0].title, '星魂點UP池');
  assert.equal(gdZh.json.events[0].rewards[0].label, '星魂點禮包');
  assert.equal(gdZh.json.templates.lessons[0].title.zh, '{{term:skill_point}}');

  const gdPt = makeRes();
  await gameDataHandler({ method: 'GET', url: '/api/game-data?lang=pt' }, gdPt);
  assert.equal(gdPt.json.lessons[0].title, 'Ponto de Alma');
  assert.equal(gdPt.json.drills[0].title, 'Ponto de Alma訓練');
});

test('不公開後台具 noindex、分類篩選與帳號中心未登入顯示登入按鈕', () => {
  const adminForbidden = [/HoYoverse/i, /COGNOSPHERE/i, /miHoYo/i, /米哈遊|米哈游/, /innerHTML/, /outerHTML/, /https?:\/\/cdn\./i];
  for (const name of ['admin.html', 'admin.css', 'admin.js']) {
    const text = readFileSync(path.join(repoRoot, 'server/public', name), 'utf8');
    for (const pat of adminForbidden) {
      assert.doesNotMatch(text, pat, `server/public/${name} 不應含 ${pat}`);
    }
  }
  const adminHtml = readFileSync(path.join(repoRoot, 'server/public/admin.html'), 'utf8');
  const adminCss = readFileSync(path.join(repoRoot, 'server/public/admin.css'), 'utf8');
  const adminJs = readFileSync(path.join(repoRoot, 'server/public/admin.js'), 'utf8');
  assert.match(adminHtml, /id="categoryFilterSelect"/);
  assert.match(adminHtml, /data-tab="items"/);
  assert.match(adminHtml, /道具管理/);
  assert.match(adminCss, /\.admin-shell\s*\{[^}]*overflow-x:\s*clip;/);
  assert.doesNotMatch(adminCss, /\.admin-shell\s*\{[^}]*overflow-x:\s*hidden;/);
  assert.match(adminCss, /\.sidebar\s*\{[^}]*position:\s*sticky;[^}]*align-self:\s*flex-start;/);
  assert.match(adminCss, /100dvh/);
  assert.match(adminJs, /glossaryCategory/);
  assert.match(adminJs, /itemSubCategory/);
  assert.match(adminJs, /itemPropFilter/);
  assert.match(adminJs, /待補/);
  assert.match(adminJs, /儲存後由系統自動生成/);
  assert.deepEqual(GLOSSARY_CATEGORY_RULES, {
    system: '各種按鈕點擊的名稱',
    item: '可以放進背包的算道具（細分：養成素材、智樞、載道、其他素材、消耗品、任務、貴重物）',
    battle: '與戰鬥系統計算相關的算戰鬥',
    story: '只在劇情中使用的算劇情',
    adventure: '會在平時遊玩的時候（非戰鬥）使用的算冒險',
    general: '其他分類到一般'
  });
  for (const [cat, rule] of Object.entries(GLOSSARY_CATEGORY_RULES)) {
    assert.match(adminCss, new RegExp(`\\.chip\\.cat-${cat}\\b`), `admin.css 缺少 .chip.cat-${cat}`);
    assert.match(adminCss, new RegExp(`\\.filter-pill\\.cat-${cat}\\b`), `admin.css 缺少 .filter-pill.cat-${cat}`);
    assert.ok(adminJs.includes(rule), `admin.js 缺少分類規則：${rule}`);
  }
  for (const cls of ['prop-use', 'prop-upgrade', 'prop-return']) {
    assert.match(adminCss, new RegExp(`\\.chip\\.${cls}\\b`), `admin.css 缺少 .chip.${cls}`);
  }
  assert.match(adminJs, /cat-/);
  assert.match(adminJs, /ui:\s*'遊戲介面'/);
  assert.match(adminJs, /item:\s*'道具返還'/);

  const accountHtml = readFileSync(path.join(repoRoot, 'server/public/index.html'), 'utf8');
  const accountJs = readFileSync(path.join(repoRoot, 'server/public/account.js'), 'utf8');
  assert.match(accountHtml, /id="topbarLoginBtn" hidden/);
  assert.match(accountHtml, /id="quickMenuBtn"[^>]*hidden/);
  assert.match(accountJs, /el\('topbarLoginBtn'\)\.hidden = !\(isLogin \|\| isForgot\)/);
  assert.match(accountJs, /el\('quickLogoutBtn'\)\.hidden = !isPortal/);

  assert.match(adminHtml, /noindex,\s*nofollow,\s*noarchive/);
  assert.match(readFileSync(path.join(repoRoot, 'server/public/robots.txt'), 'utf8'), /Disallow:\s*\/admin/);

  const vercelJson = JSON.parse(readFileSync(path.join(repoRoot, 'server/vercel.json'), 'utf8'));
  assert.ok(vercelJson.rewrites.some(r => r.source === '/admin' && r.destination === '/admin.html'));
  assert.ok(vercelJson.headers.some(h => h.source === '/api/admin'));
  for (const src of ['/admin.js', '/admin.css', '/account.js', '/account.css']) {
    const entry = vercelJson.headers.find(h => h.source === src);
    assert.ok(entry && entry.headers.some(kv => kv.key === 'Cache-Control' && kv.value === 'no-store'), `${src} 應設定 Cache-Control: no-store`);
  }

  for (const name of ['index.html', 'account.js', 'account.css']) {
    const text = readFileSync(path.join(repoRoot, 'server/public', name), 'utf8');
    assert.doesNotMatch(text, /\/admin\b/, `公開帳號中心 ${name} 不應連結不公開後台`);
  }
  function walkMini(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkMini(full);
      else if (/\.(js|wxml|wxss|json)$/.test(entry.name)) {
        const text = readFileSync(full, 'utf8');
        assert.doesNotMatch(text, /\/api\/admin|\/admin\.html|["']\/admin["']/, `小程序 ${entry.name} 不應暴露 /admin`);
      }
    }
  }
  walkMini(path.join(repoRoot, 'miniprogram'));
});

test('health 端點支援 ?ping=1 輕量探測（不查資料庫、帶 no-store），一般模式維持資料庫檢查', async (t) => {
  const oldDb = process.env.DATABASE_URL;
  const oldPg = process.env.POSTGRES_URL;
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;
  let dbCalls = 0;
  __setQueryExecutor(async () => {
    dbCalls += 1;
    return [{ ok: 1 }];
  });
  __resetClientCache();
  t.after(() => {
    if (oldDb !== undefined) process.env.DATABASE_URL = oldDb;
    if (oldPg !== undefined) process.env.POSTGRES_URL = oldPg;
    __setQueryExecutor(null);
    __resetClientCache();
  });

  const pingRes = makeRes();
  await healthHandler({ method: 'GET', url: '/api/health?ping=1&t=123' }, pingRes);
  assert.equal(pingRes.statusCode, 200);
  assert.equal(pingRes.headers['cache-control'], 'no-store');
  assert.equal(pingRes.json.ok, true);
  assert.equal(pingRes.json.mode, 'ping');
  assert.equal(typeof pingRes.json.serverTime, 'number');
  assert.equal(dbCalls, 0);

  const dbRes = makeRes();
  await healthHandler({ method: 'GET', url: '/api/health' }, dbRes);
  assert.equal(dbRes.statusCode, 200);
  assert.equal(dbRes.headers['cache-control'], 'no-store');
  assert.equal(dbRes.json.database, 'neon');
  assert.equal(dbCalls, 1);
});

test('/api/admin 的 glossaryUsage 與刪除保護納入遊戲介面（ui）引用', async (t) => {
  const db = createCmsFakeDb();
  db.seedUser({ id: 'u-admin', username: 'Rimuru', password: 'AdminPass123!', isAdmin: true });
  __setQueryExecutor(db.exec);
  const prevKey = process.env.ADMIN_ACCESS_KEY;
  delete process.env.ADMIN_ACCESS_KEY;
  t.after(() => {
    __setQueryExecutor(null);
    if (prevKey === undefined) delete process.env.ADMIN_ACCESS_KEY;
    else process.env.ADMIN_ACCESS_KEY = prevKey;
  });

  const loginRes = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'Rimuru', password: 'AdminPass123!' } }, loginRes);
  const adminAuth = { authorization: `Bearer ${loginRes.json.token}` };

  for (const data of [
    { key: 'lesson_catalog', category: 'system', labels: { zh: '教學目錄', cn: '教学目录', en: '', pt: '' } },
    { key: 'tactical_training', category: 'system', labels: { zh: '戰術訓練', cn: '战术训练', en: '', pt: '' } }
  ]) {
    const r = makeRes();
    await adminHandler({ method: 'POST', headers: adminAuth, body: { entity: 'glossary', action: 'upsert', data } }, r);
    assert.equal(r.statusCode, 200);
  }

  const listRes = makeRes();
  await adminHandler({ method: 'GET', headers: adminAuth }, listRes);
  assert.equal(listRes.statusCode, 200);
  assert.ok(listRes.json.glossaryUsage.lesson_catalog.some(r => r.type === 'ui'));
  assert.ok(listRes.json.glossaryUsage.tactical_training.some(r => r.type === 'ui'));

  const delRes = makeRes();
  await adminHandler({
    method: 'POST', headers: adminAuth,
    body: { entity: 'glossary', action: 'delete', id: 'lesson_catalog' }
  }, delRes);
  assert.equal(delRes.statusCode, 409);
  assert.equal(delRes.json.code, 'TERM_IN_USE');
  assert.ok(delRes.json.references.some(r => r.type === 'ui'));
});

test('管理後台側欄固定顯示 v1.0，Neon content_version 永久保持 1 且內容變更即時同步', async (t) => {
  const adminHtml = readFileSync(path.join(repoRoot, 'server/public/admin.html'), 'utf8');
  const adminJs = readFileSync(path.join(repoRoot, 'server/public/admin.js'), 'utf8');
  assert.match(adminHtml, /id="sidebarVersion"[^>]*>v1\.0<\/span>/);
  assert.doesNotMatch(adminHtml, /id="sidebarVersion"[^>]*>版本 v/);
  assert.match(adminJs, /var ADMIN_APP_VERSION = 'v1\.0';/);
  assert.match(adminJs, /el\('sidebarVersion'\)\.textContent = ADMIN_APP_VERSION;/);
  assert.doesNotMatch(adminJs, /'版本 v'\s*\+/);

  const mig6 = readFileSync(path.join(repoRoot, 'db/006_cms_final_content.sql'), 'utf8');
  assert.match(mig6, /INSERT INTO public\.cms_meta \(id, content_version, updated_at\)\s*VALUES \(1, 1, NOW\(\)\)/);
  assert.match(mig6, /content_version = 1,/);
  assert.doesNotMatch(mig6, /cms_meta\.content_version,\s*37/);

  const ciYml = readFileSync(path.join(repoRoot, '.github/workflows/ci.yml'), 'utf8');
  assert.match(ciYml, /contents:\s*read/);
  assert.match(ciYml, /actions\/checkout@[0-9a-f]{40}/);
  assert.match(ciYml, /actions\/setup-node@[0-9a-f]{40}/);
  assert.match(ciYml, /run:\s*node --test/);

  const db = createCmsFakeDb();
  db.seedUser({ id: 'u-admin', username: 'Rimuru', password: 'AdminPass123!', isAdmin: true });
  __setQueryExecutor(db.exec);
  const prevKey = process.env.ADMIN_ACCESS_KEY;
  delete process.env.ADMIN_ACCESS_KEY;
  t.after(() => {
    __setQueryExecutor(null);
    if (prevKey === undefined) delete process.env.ADMIN_ACCESS_KEY;
    else process.env.ADMIN_ACCESS_KEY = prevKey;
  });

  const loginRes = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'Rimuru', password: 'AdminPass123!' } }, loginRes);
  const adminAuth = { authorization: `Bearer ${loginRes.json.token}` };

  const beforeRes = makeRes();
  await gameDataHandler({ method: 'GET', url: '/api/game-data?lang=zh' }, beforeRes);
  assert.equal(beforeRes.statusCode, 200);
  assert.equal(beforeRes.json.version, 1);

  const upRes = makeRes();
  await adminHandler({
    method: 'POST', headers: adminAuth,
    body: { entity: 'glossary', action: 'upsert', data: { key: 'version_check', category: 'general', labels: { zh: '測試詞' } } }
  }, upRes);
  assert.equal(upRes.statusCode, 200);

  const afterRes = makeRes();
  await gameDataHandler({ method: 'GET', url: '/api/game-data?lang=zh' }, afterRes);
  assert.equal(afterRes.statusCode, 200);
  assert.equal(afterRes.json.version, 1);
  assert.equal(afterRes.json.glossary.version_check, '測試詞');
});

test('專有名詞已全面改名為引用名詞，且忘記密碼資料表與靜態頁就緒', () => {
  for (const rel of ['server/public/admin.html', 'server/public/admin.js', 'server/api/admin.js', 'server/lib/cms.js']) {
    const text = readFileSync(path.join(repoRoot, rel), 'utf8');
    assert.match(text, /引用名詞/, `${rel} 應使用「引用名詞」`);
    assert.doesNotMatch(text, /專有名詞|专有名词/, `${rel} 不應殘留「專有名詞」`);
  }
  const mig7 = readFileSync(path.join(repoRoot, 'db/007_password_reset.sql'), 'utf8');
  const schema = readFileSync(path.join(repoRoot, 'db/001_schema.sql'), 'utf8');
  assert.match(mig7, /CREATE TABLE IF NOT EXISTS public\.password_reset_codes/);
  assert.match(schema, /CREATE TABLE IF NOT EXISTS public\.password_reset_codes/);

  const accountHtml = readFileSync(path.join(repoRoot, 'server/public/index.html'), 'utf8');
  const accountJs = readFileSync(path.join(repoRoot, 'server/public/account.js'), 'utf8');
  for (const id of ['forgotPasswordBtn', 'forgotView', 'sendResetCodeBtn', 'forgotForm']) {
    assert.ok(accountHtml.includes(id), `index.html 缺少 ${id}`);
    assert.ok(accountJs.includes(id), `account.js 缺少 ${id}`);
  }
  assert.doesNotMatch(accountJs, /innerHTML|outerHTML/);
});

test('忘記密碼（電子郵件軌）：503 未設定郵件、冷卻 429、防枚舉統一 200、短密碼不消費、成功後撤銷舊工作階段與票券且可用信箱登入、錯滿 5 次鎖定', async (t) => {
  const db = createFakeDb();
  __setQueryExecutor(db.exec);
  const oldApiKey = process.env.RESEND_API_KEY;
  const oldMailFrom = process.env.MAIL_FROM;
  const oldResendFrom = process.env.RESEND_FROM;
  delete process.env.RESEND_API_KEY;
  delete process.env.MAIL_FROM;
  delete process.env.RESEND_FROM;
  __setMailSender(null);

  t.after(() => {
    __setQueryExecutor(null);
    __setMailSender(null);
    if (oldApiKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = oldApiKey;
    if (oldMailFrom === undefined) delete process.env.MAIL_FROM;
    else process.env.MAIL_FROM = oldMailFrom;
    if (oldResendFrom === undefined) delete process.env.RESEND_FROM;
    else process.env.RESEND_FROM = oldResendFrom;
  });

  // 註冊 Alice（綁定信箱）與 Bob（未綁定信箱）
  const regAlice = makeRes();
  await registerHandler({ method: 'POST', body: { account: 'Alice', password: 'OldPassword1!' } }, regAlice);
  assert.equal(regAlice.statusCode, 201);
  const aliceToken = regAlice.json.token;

  const bindRes = makeRes();
  await accountHandler({
    method: 'PATCH',
    headers: { authorization: `Bearer ${aliceToken}` },
    body: { action: 'updateEmail', email: 'alice@example.com' }
  }, bindRes);
  assert.equal(bindRes.statusCode, 200);

  const ticketRes = makeRes();
  await portalTicketHandler({ method: 'POST', headers: { authorization: `Bearer ${aliceToken}` } }, ticketRes);
  assert.equal(ticketRes.statusCode, 201);
  const oldTicket = ticketRes.json.ticket;

  const regBob = makeRes();
  await registerHandler({ method: 'POST', body: { account: 'Bob', password: 'BobPassword1!' } }, regBob);
  assert.equal(regBob.statusCode, 201);

  // 未設定郵件服務 -> 誠實回 503
  const noMailRes = makeRes();
  await accountHandler({ method: 'POST', body: { action: 'requestPasswordReset', account: 'alice@example.com' } }, noMailRes);
  assert.equal(noMailRes.statusCode, 503);
  assert.equal(noMailRes.json.code, 'MAIL_NOT_CONFIGURED');

  // 設定模擬寄信器
  const sentEmails = [];
  __setMailSender(async (msg) => { sentEmails.push(msg); });

  const reqUnknown = makeRes();
  await accountHandler({ method: 'POST', body: { action: 'requestPasswordReset', account: 'nobody_here' } }, reqUnknown);
  assert.equal(reqUnknown.statusCode, 200);
  const reqUnbound = makeRes();
  await accountHandler({ method: 'POST', body: { action: 'requestPasswordReset', account: 'Bob' } }, reqUnbound);
  assert.equal(reqUnbound.statusCode, 200);
  assert.equal(reqUnknown.json.message, reqUnbound.json.message);
  assert.equal(sentEmails.length, 0);

  const reqAlice = makeRes();
  await accountHandler({ method: 'POST', body: { action: 'requestPasswordReset', account: 'alice@example.com' } }, reqAlice);
  assert.equal(reqAlice.statusCode, 200);
  assert.equal(reqAlice.json.code, undefined, 'API 回應不可洩漏驗證碼');
  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0].to, 'alice@example.com');
  const firstCode = sentEmails[0].code;
  assert.match(firstCode, /^\d{6}$/);

  // 60 秒內重複發送 -> 429 RESET_COOLDOWN
  const cooldownRes = makeRes();
  await accountHandler({ method: 'POST', body: { action: 'requestPasswordReset', account: 'Alice' } }, cooldownRes);
  assert.equal(cooldownRes.statusCode, 429);
  assert.equal(cooldownRes.json.code, 'RESET_COOLDOWN');
  assert.ok(cooldownRes.json.retryAfter > 0);

  // 短密碼 -> 400 且不得消費驗證碼
  const shortPwRes = makeRes();
  await accountHandler({
    method: 'POST',
    body: { action: 'resetPassword', account: 'alice@example.com', code: firstCode, newPassword: '123' }
  }, shortPwRes);
  assert.equal(shortPwRes.statusCode, 400);

  // 錯 1 次 -> 400，之後正確碼仍成功
  const wrongOnce = makeRes();
  await accountHandler({
    method: 'POST',
    body: { action: 'resetPassword', account: 'Alice', code: '000000' === firstCode ? '999999' : '000000', newPassword: 'NewPassword1!' }
  }, wrongOnce);
  assert.equal(wrongOnce.statusCode, 400);

  const resetOk = makeRes();
  await accountHandler({
    method: 'POST',
    body: { action: 'resetPassword', account: 'alice@example.com', code: firstCode, newPassword: 'NewPassword1!' }
  }, resetOk);
  assert.equal(resetOk.statusCode, 200);
  assert.equal(resetOk.json.reset, true);

  // 不可重放
  const replay = makeRes();
  await accountHandler({
    method: 'POST',
    body: { action: 'resetPassword', account: 'alice@example.com', code: firstCode, newPassword: 'AnotherPassword1!' }
  }, replay);
  assert.equal(replay.statusCode, 400);

  // 舊 session 與舊 portal_ticket 皆已撤銷
  const oldAccRes = makeRes();
  await accountHandler({ method: 'GET', headers: { authorization: `Bearer ${aliceToken}` } }, oldAccRes);
  assert.equal(oldAccRes.statusCode, 401);

  const oldTicketRes = makeRes();
  await portalTicketHandler({ method: 'POST', body: { ticket: oldTicket } }, oldTicketRes);
  assert.equal(oldTicketRes.statusCode, 401);

  // 支援以已綁定信箱登入新密碼
  const emailLogin = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'alice@example.com', password: 'NewPassword1!' } }, emailLogin);
  assert.equal(emailLogin.statusCode, 200);
  assert.equal(emailLogin.json.user.username, 'Alice');

  // 測試 5 次錯誤鎖定：直接插入一筆有效測試碼驗證錯 5 次後正確碼失效（避開 60 秒冷卻等待）
  const aliceDbId = (await db.exec('SELECT id FROM public.users WHERE username_lower = $1', ['alice']))[0].id;
  const { generateEmailResetCode, hashResetCode } = await import('../server/lib/auth.js');
  const lockCode = generateEmailResetCode();
  const wrongCode = lockCode === '111111' ? '222222' : '111111';
  await db.exec(
    `INSERT INTO public.password_reset_codes (user_id, code_hash, channel, target_hint, max_attempts, expires_at)
     VALUES ($1, $2, 'email', $3, $4, $5::timestamptz) RETURNING id`,
    [aliceDbId, hashResetCode(aliceDbId, lockCode), 'a***@example.com', 5, new Date(Date.now() + 600000).toISOString()]
  );
  for (let i = 0; i < 5; i++) {
    const r = makeRes();
    await accountHandler({
      method: 'POST',
      body: { action: 'resetPassword', account: 'Alice', code: wrongCode, newPassword: 'LockTestPassword1!' }
    }, r);
    assert.equal(r.statusCode, 400);
  }
  const afterLock = makeRes();
  await accountHandler({
    method: 'POST',
    body: { action: 'resetPassword', account: 'Alice', code: lockCode, newPassword: 'LockTestPassword1!' }
  }, afterLock);
  assert.equal(afterLock.statusCode, 400);
});

test('忘記密碼（管理員軌）：未登入 401、非管理員 403、不留明碼審計且不升版本、可重設未綁定信箱普通帳號與 beta 測試帳號', async (t) => {
  const db = createCmsFakeDb();
  db.seedUser({ id: 'u-admin', username: 'Rimuru', password: 'AdminPass123!', isAdmin: true });
  db.seedUser({ id: 'u-unbound', username: 'UnboundUser', password: 'OldUserPass1!', isAdmin: false, accountType: 'normal', server: 'Asia', email: null });
  db.seedUser({ id: 'u-beta', username: 'BetaBot', password: 'OldBetaPass1!', isAdmin: false, accountType: 'test', server: 'Develop', email: null });
  __setQueryExecutor(db.exec);
  const prevKey = process.env.ADMIN_ACCESS_KEY;
  delete process.env.ADMIN_ACCESS_KEY;
  t.after(() => {
    __setQueryExecutor(null);
    if (prevKey === undefined) delete process.env.ADMIN_ACCESS_KEY;
    else process.env.ADMIN_ACCESS_KEY = prevKey;
  });

  // 未登入 -> 401
  const unauth = makeRes();
  await adminHandler({ method: 'POST', headers: {}, body: { entity: 'accountReset', action: 'issue', account: 'UnboundUser' } }, unauth);
  assert.equal(unauth.statusCode, 401);

  // 普通帳號登入 -> 403，同時保留舊 session 驗證重設後撤銷
  const userLogin = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'UnboundUser', password: 'OldUserPass1!' } }, userLogin);
  assert.equal(userLogin.statusCode, 200);
  const oldUserToken = userLogin.json.token;

  const nonAdmin = makeRes();
  await adminHandler({
    method: 'POST',
    headers: { authorization: `Bearer ${oldUserToken}` },
    body: { entity: 'accountReset', action: 'issue', account: 'UnboundUser' }
  }, nonAdmin);
  assert.equal(nonAdmin.statusCode, 403);

  // 管理員登入
  const adminLogin = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'Rimuru', password: 'AdminPass123!' } }, adminLogin);
  const adminAuth = { authorization: `Bearer ${adminLogin.json.token}` };

  const beforeMeta = makeRes();
  await adminHandler({ method: 'GET', headers: adminAuth }, beforeMeta);
  const v0 = beforeMeta.json.meta.version;

  // 為未綁定信箱普通帳號簽發一次性重設碼
  const issueNormal = makeRes();
  await adminHandler({
    method: 'POST',
    headers: adminAuth,
    body: { entity: 'accountReset', action: 'issue', account: 'UnboundUser' }
  }, issueNormal);
  assert.equal(issueNormal.statusCode, 200);
  const normalCode = issueNormal.json.code;
  assert.match(normalCode, /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/);
  assert.equal(issueNormal.json.user.hasEmail, false);

  // 不遞增 content_version，且 auditLogs 不留明碼重設碼
  const afterMeta = makeRes();
  await adminHandler({ method: 'GET', headers: adminAuth }, afterMeta);
  assert.equal(afterMeta.json.meta.version, v0);
  const resetLog = afterMeta.json.auditLogs.find(a => a.action === 'reset_code');
  assert.ok(resetLog);
  assert.ok(!resetLog.summary.includes(normalCode));
  assert.ok(!resetLog.summary.includes(normalCode.replace('-', '')));

  // 小寫無連字號亦可正規化通過
  const resetNormal = makeRes();
  await accountHandler({
    method: 'POST',
    body: { action: 'resetPassword', account: 'UnboundUser', code: normalCode.replace('-', '').toLowerCase(), newPassword: 'NewUserPass9!' }
  }, resetNormal);
  assert.equal(resetNormal.statusCode, 200);

  // 舊 session 失效、新密碼可登入
  const oldMe = makeRes();
  await meHandler({ method: 'GET', headers: { authorization: `Bearer ${oldUserToken}` } }, oldMe);
  assert.equal(oldMe.statusCode, 401);

  const newNormalLogin = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'UnboundUser', password: 'NewUserPass9!' } }, newNormalLogin);
  assert.equal(newNormalLogin.statusCode, 200);

  // 開發測試帳號（beta）亦可由管理員簽發重設碼並完成重設
  const issueBeta = makeRes();
  await adminHandler({
    method: 'POST',
    headers: adminAuth,
    body: { entity: 'accountReset', action: 'issue', account: 'BetaBot' }
  }, issueBeta);
  assert.equal(issueBeta.statusCode, 200);
  assert.equal(issueBeta.json.user.accountType, 'test');

  const resetBeta = makeRes();
  await accountHandler({
    method: 'POST',
    body: { action: 'resetPassword', account: 'BetaBot', code: issueBeta.json.code, newPassword: 'NewBetaPass9!' }
  }, resetBeta);
  assert.equal(resetBeta.statusCode, 200);

  const newBetaLogin = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'BetaBot', password: 'NewBetaPass9!' } }, newBetaLogin);
  assert.equal(newBetaLogin.statusCode, 200);
});

test('mail.js 支援 B 方案 SMTP（含 Gmail 預設、應用程式密碼去空白與 Resend 向下相容）', async (t) => {
  const keys = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM', 'RESEND_API_KEY', 'RESEND_FROM'];
  const saved = Object.fromEntries(keys.map(k => [k, process.env[k]]));
  t.after(() => {
    __setMailSender(null);
    __setSmtpTransportFactory(null);
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });
  for (const k of keys) delete process.env[k];
  __setMailSender(null);

  assert.equal(getMailTransportMode(), 'none');
  assert.equal(isMailConfigured(), false);

  // Gmail App Password 自動推斷 smtp.gmail.com:465 secure=true 並移除密碼空白
  process.env.SMTP_USER = 'tester@gmail.com';
  process.env.SMTP_PASS = 'abcd efgh ijkl mnop';
  assert.equal(getMailTransportMode(), 'smtp');
  assert.equal(isMailConfigured(), true);

  let capturedOpts = null;
  let capturedMail = null;
  __setSmtpTransportFactory((opts) => {
    capturedOpts = opts;
    return {
      async sendMail(msg) {
        capturedMail = msg;
        return { messageId: 'fake-id' };
      }
    };
  });
  const sent = await sendPasswordResetEmail({ to: 'player@example.com', username: 'Hero', code: '123456' });
  assert.deepEqual(sent, { sent: true, mode: 'smtp' });
  assert.equal(capturedOpts.host, 'smtp.gmail.com');
  assert.equal(capturedOpts.port, 465);
  assert.equal(capturedOpts.secure, true);
  assert.equal(capturedOpts.auth.pass, 'abcdefghijklmnop');
  assert.match(capturedMail.from, /tester@gmail\.com/);
  assert.equal(capturedMail.to, 'player@example.com');
  assert.match(capturedMail.text, /123456/);

  // 寄信失敗回傳 502 MAIL_SEND_FAILED
  __setSmtpTransportFactory(() => ({ async sendMail() { throw new Error('SMTP auth failed'); } }));
  await assert.rejects(
    () => sendPasswordResetEmail({ to: 'player@example.com', username: 'Hero', code: '654321' }),
    (err) => err && err.status === 502 && err.code === 'MAIL_SEND_FAILED'
  );

  // 未設 SMTP 時仍兼容既有 Resend 設定
  delete process.env.SMTP_USER;
  delete process.env.SMTP_PASS;
  process.env.RESEND_API_KEY = 're_test_key';
  process.env.MAIL_FROM = 'noreply@example.com';
  assert.equal(getMailTransportMode(), 'resend');
  assert.equal(isMailConfigured(), true);
});

test('道具細分驗證、db/008 遷移檔結構與 /api/game-data glossaryMeta 同步正常', async (t) => {
  assert.deepEqual(
    Array.from(ITEM_SUBCATEGORIES),
    ['upgrade_material', 'zhishu', 'zaidao', 'other_material', 'consumable', 'mission', 'valuable']
  );

  // 非 item 不可設定 subCategory
  assert.throws(
    () => validateGlossaryInput({ category: 'system', subCategory: 'consumable', labels: { zh: '按鈕' } }, { allowMissingKey: true }),
    (err) => err && err.code === 'INVALID_SUB_CATEGORY'
  );
  // item 不可傳無效 subCategory
  assert.throws(
    () => validateGlossaryInput({ category: 'item', subCategory: 'pets', labels: { zh: '隨寵' } }, { allowMissingKey: true }),
    (err) => err && err.code === 'INVALID_SUB_CATEGORY'
  );
  // item 合法 subCategory 正常通過
  const okItem = validateGlossaryInput({ category: 'item', subCategory: 'zhishu', labels: { zh: '測試智樞' } }, { allowMissingKey: true });
  assert.equal(okItem.subCategory, 'zhishu');

  // db/008 遷移檔驗證：含 210 筆道具、維持 content_version = 1、無第三方品牌字樣
  const mig8 = readFileSync(path.join(repoRoot, 'db/008_glossary_item_subcategories.sql'), 'utf8');
  assert.match(mig8, /ADD COLUMN IF NOT EXISTS sub_category/);
  assert.match(mig8, /chk_glossary_sub_category/);
  assert.match(mig8, /content_version = 1/);
  assert.doesNotMatch(mig8, /miHoYo|HoYoverse|米哈遊|崩坏：星穹铁道|崩壞：星穹鐵道/);
  const itemsRaw = mig8.match(/\$items\$([\s\S]*?)\$items\$/)[1];
  const parsedItems = JSON.parse(itemsRaw);
  assert.equal(parsedItems.length, 210);

  // /api/game-data 與 /api/admin 保留 subCategory 與 glossaryMeta
  const db = createCmsFakeDb();
  const prev = __setQueryExecutor(db.exec);
  t.after(() => __setQueryExecutor(prev));
  const admin = db.seedUser({ id: 'adm-sub', username: 'AdminSub', password: 'AdminPass1!', isAdmin: true });
  const adminLogin = makeRes();
  await loginHandler({ method: 'POST', body: { account: admin.username, password: 'AdminPass1!' } }, adminLogin);
  const authHeaders = { authorization: `Bearer ${adminLogin.json.token}` };
  const createRes = makeRes();
  await adminHandler({
    method: 'POST',
    headers: authHeaders,
    body: {
      entity: 'glossary',
      action: 'upsert',
      data: { key: 'item_demo_cone', category: 'item', subCategory: 'zhishu', labels: { zh: '範例智樞' }, note: '測試' }
    }
  }, createRes);
  assert.equal(createRes.statusCode, 200);
  assert.equal(createRes.json.item.subCategory, 'zhishu');

  const gd = makeRes();
  await gameDataHandler({ method: 'GET', query: { lang: 'zh' } }, gd);
  assert.equal(gd.statusCode, 200);
  assert.deepEqual(gd.json.glossaryMeta.item_demo_cone, {
    category: 'item',
    subCategory: 'zhishu',
    note: '測試',
    itemProps: {
      canDirectUse: false,
      canUpgrade: false,
      returnOnUse: { enabled: false, itemKey: '', itemLabel: '', count: 0 }
    }
  });
});

test('道具獨立管理 API、三項屬性驗證、返還引用防誤刪與 db/009 遷移結構正常', async (t) => {
  assert.deepEqual(
    Array.from(GLOSSARY_TERM_CATEGORIES),
    ['battle', 'adventure', 'system', 'story', 'general']
  );

  // 非 item 不可設定任何道具屬性
  assert.throws(
    () => validateItemProps({ canDirectUse: true }, 'battle'),
    (err) => err && err.code === 'INVALID_ITEM_PROPS'
  );
  assert.throws(
    () => validateItemProps({ returnOnUse: { enabled: true, itemKey: 'item_11', count: 1 } }, 'system'),
    (err) => err && err.code === 'INVALID_ITEM_PROPS'
  );
  // forceCategory: glossary 拒絕 item
  assert.throws(
    () => validateGlossaryInput({ category: 'item', labels: { zh: '誤投道具' } }, { allowMissingKey: true, forceCategory: 'glossary' }),
    (err) => err && err.code === 'INVALID_CATEGORY'
  );
  // 勾選 returnOnUse 但缺物件或數量非法 -> 錯誤
  assert.throws(
    () => validateItemProps({ returnOnUse: { enabled: true, itemKey: '', itemLabel: '', count: 10 } }, 'item'),
    (err) => err && err.code === 'MISSING_RETURN_ITEM'
  );
  assert.throws(
    () => validateItemProps({ returnOnUse: { enabled: true, itemKey: 'item_11', itemLabel: '', count: 0 } }, 'item'),
    (err) => err && err.code === 'INVALID_RETURN_COUNT'
  );
  assert.throws(
    () => validateItemProps({ returnOnUse: { enabled: true, itemKey: 'item_11', itemLabel: '', count: 1.5 } }, 'item'),
    (err) => err && err.code === 'INVALID_RETURN_COUNT'
  );

  // 合法道具屬性與返還引用
  const validItem = validateGlossaryInput({
    category: 'general',
    subCategory: 'valuable',
    labels: { zh: '星軌燃料測試' },
    itemProps: {
      canDirectUse: true,
      canUpgrade: false,
      returnOnUse: { enabled: true, itemKey: 'item_11', itemLabel: '', count: 60 }
    }
  }, { allowMissingKey: true, forceCategory: 'item' });
  assert.equal(validItem.category, 'item');
  assert.equal(validItem.subCategory, 'valuable');
  assert.deepEqual(validItem.itemProps, {
    canDirectUse: true,
    canUpgrade: false,
    returnOnUse: { enabled: true, itemKey: 'item_11', itemLabel: '', count: 60 }
  });

  // db/009 遷移檔驗證：冪等新增 item_props、保留 content_version = 1、無第三方品牌字樣
  const mig9 = readFileSync(path.join(repoRoot, 'db/009_item_properties.sql'), 'utf8');
  assert.match(mig9, /ADD COLUMN IF NOT EXISTS item_props JSONB/);
  assert.match(mig9, /chk_glossary_item_props/);
  assert.match(mig9, /item_201/);
  assert.match(mig9, /item_800/);
  assert.match(mig9, /content_version = 1/);
  assert.doesNotMatch(mig9, /miHoYo|HoYoverse|米哈遊|崩坏：星穹铁道|崩壞：星穹鐵道/);

  // 透過 /api/admin entity:'item' 建立目標道具與返還來源道具，驗證防誤刪與 /api/game-data 同步
  const db = createCmsFakeDb();
  const prev = __setQueryExecutor(db.exec);
  t.after(() => __setQueryExecutor(prev));
  const admin = db.seedUser({ id: 'adm-item', username: 'AdminItem', password: 'AdminPass1!', isAdmin: true });
  const adminLogin = makeRes();
  await loginHandler({ method: 'POST', body: { account: admin.username, password: 'AdminPass1!' } }, adminLogin);
  const authHeaders = { authorization: `Bearer ${adminLogin.json.token}` };

  const targetRes = makeRes();
  await adminHandler({
    method: 'POST',
    headers: authHeaders,
    body: {
      entity: 'item',
      action: 'upsert',
      data: { key: 'item_11', subCategory: 'valuable', labels: { zh: '開拓力' }, note: '能量' }
    }
  }, targetRes);
  assert.equal(targetRes.statusCode, 200);
  assert.equal(targetRes.json.item.category, 'item');

  const fuelRes = makeRes();
  await adminHandler({
    method: 'POST',
    headers: authHeaders,
    body: {
      entity: 'item',
      action: 'upsert',
      data: {
        key: 'item_201',
        subCategory: 'valuable',
        labels: { zh: '燃料' },
        itemProps: {
          canDirectUse: true,
          canUpgrade: false,
          returnOnUse: { enabled: true, itemKey: 'item_11', itemLabel: '', count: 60 }
        }
      }
    }
  }, fuelRes);
  assert.equal(fuelRes.statusCode, 200);

  // GET /api/admin 回傳 glossaryTermCategories 與獨立 items 陣列及 item 引用統計
  const snapRes = makeRes();
  await adminHandler({ method: 'GET', headers: authHeaders }, snapRes);
  assert.equal(snapRes.statusCode, 200);
  assert.deepEqual(snapRes.json.glossaryTermCategories, ['battle', 'adventure', 'system', 'story', 'general']);
  assert.equal(snapRes.json.items.length, 2);
  assert.ok(snapRes.json.glossaryUsage.item_11.some(r => r.type === 'item' && r.id === 'item_201'));

  // 嘗試刪除仍被返還引用的 item_11 -> 409 TERM_IN_USE
  const delBlocked = makeRes();
  await adminHandler({
    method: 'POST',
    headers: authHeaders,
    body: { entity: 'item', action: 'delete', id: 'item_11' }
  }, delBlocked);
  assert.equal(delBlocked.statusCode, 409);
  assert.equal(delBlocked.json.code, 'TERM_IN_USE');
  assert.ok(delBlocked.json.references.some(r => r.type === 'item' && r.id === 'item_201'));

  // /api/game-data 同步 glossaryMeta[key].itemProps 且 version 保持 1
  const gd = makeRes();
  await gameDataHandler({ method: 'GET', query: { lang: 'zh' } }, gd);
  assert.equal(gd.statusCode, 200);
  assert.equal(gd.json.version, 1);
  assert.deepEqual(gd.json.glossaryMeta.item_201.itemProps, {
    canDirectUse: true,
    canUpgrade: false,
    returnOnUse: { enabled: true, itemKey: 'item_11', itemLabel: '', count: 60 }
  });

  // 先刪除返還來源 item_201，再刪除 item_11 -> 皆成功
  const delFuel = makeRes();
  await adminHandler({
    method: 'POST',
    headers: authHeaders,
    body: { entity: 'item', action: 'delete', id: 'item_201' }
  }, delFuel);
  assert.equal(delFuel.statusCode, 200);

  const delTarget = makeRes();
  await adminHandler({
    method: 'POST',
    headers: authHeaders,
    body: { entity: 'item', action: 'delete', id: 'item_11' }
  }, delTarget);
  assert.equal(delTarget.statusCode, 200);
});

test('db/010 管理員 0 開頭 ID、Develop 測試服約束、promote_user_to_admin 與 internal_api_base 結構一致', () => {
  const apiFiles = readdirSync(path.join(repoRoot, 'server/api')).filter(f => f.endsWith('.js'));
  assert.equal(apiFiles.length, 12, `預期維持 12 個 API 檔案，實際 ${apiFiles.length}`);

  const mig10 = readFileSync(path.join(repoRoot, 'db/010_admin_ids_and_beta_routing.sql'), 'utf8');
  const schema = readFileSync(path.join(repoRoot, 'db/001_schema.sql'), 'utf8');
  for (const sql of [mig10, schema]) {
    assert.match(sql, /CREATE SEQUENCE IF NOT EXISTS public\.admin_account_id_seq/i);
    assert.match(sql, /users_admin_beta_rules/i);
    assert.match(sql, /promote_user_to_admin/i);
    assert.match(sql, /dm2g\.allow_admin_promotion/i);
    assert.match(sql, /internal_api_base/i);
    assert.match(sql, /chk_cms_meta_internal_api_base/i);
    assert.doesNotMatch(sql, /miHoYo|HoYoverse|米哈遊|崩坏：星穹铁道|崩壞：星穹鐵道/);
  }
  assert.match(mig10, /shimianyizhimiao/i);
  assert.match(mig10, /content_version\s*=\s*1/i);
});

test('/api/login 與 /api/me 僅對管理員回傳 internalApiBase，且 /api/enter 與 /api/server 保留 accountId 與 isAdmin', async (t) => {
  const db = createCmsFakeDb();
  const prev = __setQueryExecutor(db.exec);
  const prevEnv = process.env.INTERNAL_API_BASE;
  delete process.env.INTERNAL_API_BASE;
  t.after(() => {
    __setQueryExecutor(prev);
    if (prevEnv === undefined) delete process.env.INTERNAL_API_BASE;
    else process.env.INTERNAL_API_BASE = prevEnv;
  });

  db.seedUser({ id: 'u-adm1', username: 'Rimuru', password: 'AdminPass1!', isAdmin: true, accountType: 'test', server: 'Develop', accountId: 1, uid: 1 });
  db.seedUser({ id: 'u-nor1', username: 'NormalP1', password: 'UserPass1!', isAdmin: false, accountType: 'normal', server: 'Asia', accountId: 100000005, uid: 800000005 });

  // 寫入 cms_meta.internal_api_base
  await db.exec(`INSERT INTO public.cms_meta (id, content_version, internal_api_base, updated_at, updated_by) VALUES (1, 1, $1, NOW(), $2)`, [
    'https://dm-2g-git-feat-admin-beta-rimuru0417tempest-9362.vercel.app',
    'u-adm1'
  ]);

  const norLogin = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'NormalP1', password: 'UserPass1!' } }, norLogin);
  assert.equal(norLogin.statusCode, 200);
  assert.equal('internalApiBase' in norLogin.json, false);
  assert.equal(norLogin.json.user.accountId, '100000005');
  assert.equal(norLogin.json.user.uid, '800000005');

  const norMe = makeRes();
  await meHandler({ method: 'GET', headers: { authorization: `Bearer ${norLogin.json.token}` } }, norMe);
  assert.equal(norMe.statusCode, 200);
  assert.equal('internalApiBase' in norMe.json, false);

  const admLogin = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'Rimuru', password: 'AdminPass1!' } }, admLogin);
  assert.equal(admLogin.statusCode, 200);
  assert.equal(admLogin.json.internalApiBase, 'https://dm-2g-git-feat-admin-beta-rimuru0417tempest-9362.vercel.app');
  assert.equal(admLogin.json.user.accountId, '000000001');
  assert.equal(admLogin.json.user.uid, '000000001');
  assert.equal(admLogin.json.user.accountType, 'test');
  assert.equal(admLogin.json.user.server, 'Develop');
  assert.equal(admLogin.json.user.isAdmin, true);

  const admMe = makeRes();
  await meHandler({ method: 'GET', headers: { authorization: `Bearer ${admLogin.json.token}` } }, admMe);
  assert.equal(admMe.statusCode, 200);
  assert.equal(admMe.json.internalApiBase, 'https://dm-2g-git-feat-admin-beta-rimuru0417tempest-9362.vercel.app');
  assert.equal(admMe.json.user.accountId, '000000001');
  assert.equal(admMe.json.user.uid, '000000001');

  // 檢查 /api/server 與 /api/enter SQL 皆回傳 account_id 與 is_admin
  const fake = createFakeDb();
  __setQueryExecutor(fake.exec);
  const reg = makeRes();
  await registerHandler({ method: 'POST', body: { account: 'CheckCols', password: 'Password1!' } }, reg);
  const headers = { authorization: `Bearer ${reg.json.token}` };
  const srvRes = makeRes();
  await serverHandler({ method: 'POST', headers, body: { server: 'Asia' } }, srvRes);
  assert.equal(srvRes.statusCode, 200);
  assert.equal(srvRes.json.user.accountId, '100000001');
  assert.equal(srvRes.json.user.isAdmin, false);
  const entRes = makeRes();
  await enterHandler({ method: 'POST', headers }, entRes);
  assert.equal(entRes.statusCode, 200);
  assert.equal(entRes.json.user.accountId, '100000001');
  assert.equal(entRes.json.user.isAdmin, false);
  assert.ok(fake.seenSql.some(c => /RETURNING id, account_id, uid, username, account_type, is_admin/.test(c.sql)));
});

test('/api/admin internalConfig 讀寫清除與驗證、admins 名單、accountReset 9 位補零及 admin 介面無 innerHTML', async (t) => {
  const db = createCmsFakeDb();
  const prev = __setQueryExecutor(db.exec);
  const prevKey = process.env.ADMIN_ACCESS_KEY;
  const prevEnv = process.env.INTERNAL_API_BASE;
  delete process.env.ADMIN_ACCESS_KEY;
  delete process.env.INTERNAL_API_BASE;
  t.after(() => {
    __setQueryExecutor(prev);
    if (prevKey === undefined) delete process.env.ADMIN_ACCESS_KEY;
    else process.env.ADMIN_ACCESS_KEY = prevKey;
    if (prevEnv === undefined) delete process.env.INTERNAL_API_BASE;
    else process.env.INTERNAL_API_BASE = prevEnv;
  });

  db.seedUser({ id: 'u-adm1', username: 'Rimuru', password: 'AdminPass1!', isAdmin: true, accountType: 'test', server: 'Develop', accountId: 1, uid: 1 });
  db.seedUser({ id: 'u-adm2', username: 'shimianyizhimiao', password: 'AdminPass2!', isAdmin: true, accountType: 'test', server: 'Develop', accountId: 2, uid: 2 });
  db.seedUser({ id: 'u-nor1', username: 'PlayerNine', password: 'UserPass1!', isAdmin: false, accountType: 'normal', server: 'Asia', accountId: 100000009, uid: 800000009 });

  const userLogin = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'PlayerNine', password: 'UserPass1!' } }, userLogin);
  const userPost = makeRes();
  await adminHandler({
    method: 'POST',
    headers: { authorization: `Bearer ${userLogin.json.token}` },
    body: { entity: 'internalConfig', action: 'update', data: { internalApiBase: 'https://example.vercel.app' } }
  }, userPost);
  assert.equal(userPost.statusCode, 403);

  const admLogin = makeRes();
  await loginHandler({ method: 'POST', body: { account: 'Rimuru', password: 'AdminPass1!' } }, admLogin);
  const admHeaders = { authorization: `Bearer ${admLogin.json.token}` };

  // 拒絕非法網址
  for (const badUrl of ['http://example.vercel.app', 'https://localhost', 'https://127.0.0.1', 'https://a.vercel.app/api', 'https://a.vercel.app?x=1', 'https://u:p@a.vercel.app']) {
    const badRes = makeRes();
    await adminHandler({
      method: 'POST',
      headers: admHeaders,
      body: { entity: 'internalConfig', action: 'update', data: { internalApiBase: badUrl } }
    }, badRes);
    assert.equal(badRes.statusCode, 400, badUrl);
    assert.equal(badRes.json.code, 'INVALID_INTERNAL_API_BASE', badUrl);
  }

  // 合法寫入並維持 content_version = 1
  const nextUrl = 'https://dm-2g-git-internal-v2-rimuru0417tempest-9362.vercel.app';
  const saveRes = makeRes();
  await adminHandler({
    method: 'POST',
    headers: admHeaders,
    body: { entity: 'internalConfig', action: 'update', data: { internalApiBase: `${nextUrl}/` } }
  }, saveRes);
  assert.equal(saveRes.statusCode, 200);
  assert.equal(saveRes.json.internalApiBase, nextUrl);
  assert.equal(saveRes.json.effectiveInternalApiBase, nextUrl);
  assert.equal(saveRes.json.internalApiBaseSource, 'db');
  assert.equal(saveRes.json.meta.version, 1);

  // GET /api/admin 回傳 admins 名單（9 位 0 開頭）與 internalApiBase
  const snapRes = makeRes();
  await adminHandler({ method: 'GET', headers: admHeaders }, snapRes);
  assert.equal(snapRes.statusCode, 200);
  assert.equal(snapRes.json.internalApiBase, nextUrl);
  assert.equal(snapRes.json.effectiveInternalApiBase, nextUrl);
  assert.equal(snapRes.json.internalApiBaseSource, 'db');
  assert.deepEqual(
    snapRes.json.admins.map(a => ({ username: a.username, accountId: a.accountId, uid: a.uid, server: a.server, accountType: a.accountType })),
    [
      { username: 'Rimuru', accountId: '000000001', uid: '000000001', server: 'Develop', accountType: 'test' },
      { username: 'shimianyizhimiao', accountId: '000000002', uid: '000000002', server: 'Develop', accountType: 'test' }
    ]
  );
  assert.ok(snapRes.json.auditLogs.some(l => l.entityType === 'internal_config' && l.summary.includes(nextUrl)));

  // accountReset 回傳 9 位補零 accountId/uid
  const rstRes = makeRes();
  await adminHandler({
    method: 'POST',
    headers: admHeaders,
    body: { entity: 'accountReset', action: 'issue', account: 'shimianyizhimiao' }
  }, rstRes);
  assert.equal(rstRes.statusCode, 200);
  assert.equal(rstRes.json.user.accountId, '000000002');
  assert.equal(rstRes.json.user.uid, '000000002');

  // 清除覆寫恢復 none（或 env）
  const clrRes = makeRes();
  await adminHandler({
    method: 'POST',
    headers: admHeaders,
    body: { entity: 'internalConfig', action: 'update', data: { internalApiBase: '' } }
  }, clrRes);
  assert.equal(clrRes.statusCode, 200);
  assert.equal(clrRes.json.internalApiBase, '');
  assert.equal(clrRes.json.internalApiBaseSource, 'none');

  // 靜態頁面檢查：含「內測連線」分頁且不使用 innerHTML
  const adminHtml = readFileSync(path.join(repoRoot, 'server/public/admin.html'), 'utf8');
  const adminJs = readFileSync(path.join(repoRoot, 'server/public/admin.js'), 'utf8');
  assert.match(adminHtml, /data-tab="internal"/);
  assert.match(adminHtml, /內測連線/);
  assert.match(adminJs, /internalConfig/);
  assert.doesNotMatch(adminHtml, /innerHTML/);
  assert.doesNotMatch(adminJs, /innerHTML/);
});
