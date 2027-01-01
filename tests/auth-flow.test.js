const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const { test } = require('node:test');
const vm = require('node:vm');

function createStorage() {
  const map = new Map();
  return {
    map,
    getStorageSync: key => map.get(key),
    setStorageSync: (key, val) => map.set(key, val),
    removeStorageSync: key => map.delete(key)
  };
}

function loadPage(t, route, wx, app = { globalData: {} }) {
  global.wx = wx;
  global.getApp = () => app;
  t.after(() => { delete global.wx; delete global.getApp; });
  const file = require.resolve(`../miniprogram/pages/${route}/${route}.js`);
  const req = createRequire(file);
  let page;
  vm.runInNewContext(readFileSync(file, 'utf8'), {
    Page(config) { page = config; },
    getApp: () => app,
    require: req,
    wx,
    setTimeout,
    clearTimeout,
    console
  });
  page.setData = function (changes) { Object.assign(this.data, changes); };
  return page;
}

function flush() {
  return new Promise(resolve => setImmediate(resolve));
}

test('普通帳號註冊→選服鎖定皆無 UID→點選進入呼叫 /api/enter 獲 900000001→同步遊戲頁／教學頁', async (t) => {
  const storage = createStorage();
  const toasts = [];
  const urls = [];
  const apiPaths = [];
  const userState = {
    uid: '',
    characterCreated: false,
    username: 'normal01',
    accountType: 'normal',
    server: '',
    serverLocked: false,
    userData: {}
  };
  const wx = {
    ...storage,
    showToast: ({ title }) => toasts.push(title),
    redirectTo: ({ url }) => urls.push(url),
    request(opts) {
      const url = new URL(opts.url);
      apiPaths.push(url.pathname);
      if (url.pathname === '/api/register') {
        opts.success({ statusCode: 201, data: { token: 'tok_normal', user: { ...userState } } });
      } else if (url.pathname === '/api/server') {
        if (userState.server) {
          opts.success({ statusCode: 409, data: { code: 'SERVER_ALREADY_LOCKED', error: '伺服器選定後無法更改', server: userState.server } });
        } else {
          userState.server = opts.data.server;
          userState.serverLocked = true;
          opts.success({ statusCode: 200, data: { user: { ...userState } } });
        }
      } else if (url.pathname === '/api/enter') {
        userState.uid = '900000001';
        userState.characterCreated = true;
        opts.success({ statusCode: 200, data: { user: { ...userState }, created: true } });
      } else if (url.pathname === '/api/me') {
        opts.success({ statusCode: 200, data: { user: { ...userState } } });
      } else if (url.pathname === '/api/logout') {
        opts.success({ statusCode: 200, data: { ok: true } });
      } else {
        opts.fail();
      }
    }
  };
  const app = { globalData: {} };
  const main = loadPage(t, 'main', wx, app);
  main.onLoad();
  assert.equal(main.data.showLogin, true);

  main.onSwitchAuthMode();
  assert.equal(main.data.authMode, 'register');
  main.setData({ account: 'normal01', password: 'password123', confirmPassword: 'password123' });
  await main.onEnterGameTap();
  await flush();

  assert.equal(main.data.loggedIn, true);
  assert.equal(main.data.showServerModal, true);
  assert.equal(main.data.server, '');
  assert.equal(main.data.uid, '');
  assert.equal(main.data.accountTypeLabel, '');

  main.onServerCancelTap();
  assert.equal(main.data.showServerModal, false);
  main.onBlankTap();
  assert.equal(main.data.showEntry, false);
  assert.equal(main.data.showServerModal, true);

  main.onServerOptionTap({ currentTarget: { dataset: { server: 'TW,HK,MO' } } });
  assert.equal(main.data.pendingServer, 'TW,HK,MO');
  await main.onServerConfirmTap();
  await flush();

  assert.equal(main.data.showServerModal, false);
  assert.equal(main.data.server, 'TW,HK,MO');
  assert.equal(main.data.serverLocked, true);
  assert.equal(main.data.uid, '', '選服完成後仍應等首次進遊戲建角才配發 UID');

  main.onServerPillTap();
  assert.equal(main.data.showServerModal, false);
  assert.equal(toasts.at(-1), '伺服器選定後無法更改');

  main.onBlankTap();
  assert.equal(main.data.showEntry, true);
  await main.onEntryTap();
  await flush();

  assert.ok(apiPaths.includes('/api/enter'));
  assert.equal(main.data.uid, '900000001');
  assert.deepEqual(urls, ['/pages/game/game']);

  const game = loadPage(t, 'game', wx, app);
  game.onShow();
  assert.equal(game.data.uid, '900000001');
  game.onUnload();

  const lesson = loadPage(t, 'lesson', wx, app);
  lesson.onLoad();
  assert.equal(lesson.data.uid, '900000001');

  main.onUnload();
});

test('管理員派發的測試帳號登入直接顯示 Develop（未建角無 UID），進遊戲獲 1（隱藏前導零）', async (t) => {
  const storage = createStorage();
  const toasts = [];
  const urls = [];
  const userState = {
    uid: '',
    characterCreated: false,
    username: 'qa_bot',
    accountType: 'test',
    server: 'Develop',
    serverLocked: true,
    userData: { settings: { volAll: 4, gameLangIndex: 1 } }
  };
  const wx = {
    ...storage,
    showToast: ({ title }) => toasts.push(title),
    redirectTo: ({ url }) => urls.push(url),
    request(opts) {
      if (opts.url.endsWith('/api/login')) {
        opts.success({ statusCode: 200, data: { token: 'tok_test', user: { ...userState } } });
      } else if (opts.url.endsWith('/api/enter')) {
        userState.uid = '1';
        userState.characterCreated = true;
        opts.success({ statusCode: 200, data: { user: { ...userState }, created: true } });
      } else {
        opts.fail();
      }
    }
  };
  const app = { globalData: {} };
  const main = loadPage(t, 'main', wx, app);
  main.setData({ showLogin: true, account: 'qa_bot', password: 'password123' });
  await main.onEnterGameTap();
  await flush();

  assert.equal(main.data.loggedIn, true);
  assert.equal(main.data.showServerModal, false);
  assert.equal(main.data.server, 'Develop');
  assert.equal(main.data.accountType, 'test');
  assert.equal(main.data.accountTypeLabel, '（beta）');
  assert.equal(main.data.uid, '');
  assert.equal(main.data.volAll, 4);
  assert.equal(main.data.gameLangIndex, 1);

  main.onServerPillTap();
  assert.equal(toasts.at(-1), '測試帳號伺服器固定為 Develop，無法更改');

  main.onBlankTap();
  await main.onEntryTap();
  await flush();

  assert.equal(main.data.uid, '1');
  assert.ok(main.data.uid.length < 9);
  assert.deepEqual(urls, ['/pages/game/game']);

  const game = loadPage(t, 'game', wx, app);
  game.onShow();
  assert.equal(game.data.uid, '1');
  game.onUnload();
  main.onUnload();
});

test('後端錯誤或斷線時絕不靜默假登入，並清楚顯示錯誤', async (t) => {
  const storage = createStorage();
  storage.setStorageSync('dm2g_logged_in', '1');
  const toasts = [];
  const wx = {
    ...storage,
    showToast: ({ title }) => toasts.push(title),
    request(opts) { opts.fail(); }
  };
  const main = loadPage(t, 'main', wx);
  main.onLoad();
  assert.equal(main.data.loggedIn, false, '不可信任舊版無 token 標記');
  assert.equal(storage.getStorageSync('dm2g_logged_in'), undefined);

  main.setData({ account: 'someone', password: 'password123' });
  await main.onEnterGameTap();
  await flush();
  assert.equal(main.data.loggedIn, false);
  assert.match(main.data.authError, /無法連線/);
  assert.match(toasts.at(-1), /無法連線/);
  main.onUnload();
});

test('設定頁使用者中心導向帳號中心（防連點），並透過單次票券組裝網址或降級複製', async (t) => {
  const storage = createStorage();
  const navs = [];
  const toasts = [];
  const copied = [];
  const apiCalls = [];
  let shouldFailTicket = false;

  const wx = {
    ...storage,
    showToast: ({ title }) => toasts.push(title),
    navigateTo: (opts) => navs.push(opts),
    navigateBack: () => {},
    setClipboardData: ({ data, success }) => { copied.push(data); if (success) success(); },
    request(opts) {
      apiCalls.push({ url: opts.url, method: opts.method, auth: opts.header && opts.header.Authorization });
      if (opts.url.endsWith('/api/portal-ticket')) {
        if (shouldFailTicket) {
          opts.fail();
          return;
        }
        opts.success({ statusCode: 201, data: { ticket: 'a'.repeat(64), expiresIn: 60 } });
        return;
      }
      opts.fail();
    }
  };
  const app = { globalData: {} };
  storage.setStorageSync('dm2g_session', {
    token: 'b'.repeat(64),
    user: { uid: '800000001', username: 'Rimuru', accountType: 'normal', server: 'Asia', serverLocked: true, userData: {} }
  });

  const main = loadPage(t, 'main', wx, app);
  main.checkLogin();
  main.onUserCenterTap();
  main.onUserCenterTap();
  assert.deepEqual(navs.map(n => n.url), ['/pages/account/account']);
  assert.ok(require('../miniprogram/app.json').pages.includes('pages/account/account'));
  navs[0].fail();
  main.onUserCenterTap();
  assert.equal(navs.length, 2);
  main.onShow();
  main.onUnload();

  const accountPage = loadPage(t, 'account', wx, app);
  await accountPage.onLoad();
  await flush();
  assert.equal(accountPage.data.webError, false);
  assert.match(accountPage.data.url, /^https:\/\/dm-2g-git-develop-rimuru0417tempest-9362\.vercel\.app\/account#ticket=[a-f0-9]{64}$/);
  assert.ok(apiCalls.some(c => c.url.endsWith('/api/portal-ticket') && c.auth === `Bearer ${'b'.repeat(64)}`));

  shouldFailTicket = true;
  await accountPage.onLoad();
  await flush();
  assert.equal(accountPage.data.webError, true);
  accountPage.onCopyUrl();
  assert.deepEqual(copied, ['https://dm-2g-git-develop-rimuru0417tempest-9362.vercel.app/account']);
  assert.equal(toasts.at(-1), '已複製網址');
});

test('微信小程序所有伺服器連線預設皆指向 develop (Preview)', async (t) => {
  const expectedBase = 'https://dm-2g-git-develop-rimuru0417tempest-9362.vercel.app';
  const auth = require('../miniprogram/utils/auth.js');
  const gameData = require('../miniprogram/utils/game-data.js');
  const storage = createStorage();
  const requestedUrls = [];
  const wx = {
    ...storage,
    request(opts) {
      requestedUrls.push(opts.url);
      if (opts.url.endsWith('/api/login')) {
        opts.success({
          statusCode: 200,
          data: { token: 'tok_preview', user: { uid: '800000001', username: 'Rimuru', accountType: 'normal', server: 'Asia', serverLocked: true, userData: {} } }
        });
        return;
      }
      if (opts.url.includes('/api/game-data?lang=zh')) {
        opts.success({
          statusCode: 200,
          data: { version: 28, lang: 'zh', glossary: {}, glossaryFull: {}, lessons: [], drills: [], banners: [], events: [] }
        });
        return;
      }
      opts.fail();
    }
  };
  global.wx = wx;
  global.getApp = () => ({ globalData: {} });
  gameData.__resetForTests();
  t.after(() => {
    gameData.__resetForTests();
    delete global.wx;
    delete global.getApp;
  });

  assert.equal(auth.DEFAULT_API_BASE, auth.DEVELOP_PREVIEW_API_BASE);
  assert.equal(auth.getApiBaseUrl(), expectedBase);
  assert.equal(auth.PROD_API_BASE, 'https://dm-2g.vercel.app');

  await auth.login('Rimuru', 'password123');
  await gameData.syncGameData('zh');

  assert.equal(requestedUrls.length, 2);
  assert.equal(requestedUrls[0], `${expectedBase}/api/login`);
  assert.match(requestedUrls[1], /^https:\/\/dm-2g-git-develop-rimuru0417tempest-9362\.vercel\.app\/api\/game-data\?lang=zh&_t=\d+$/);
  for (const url of requestedUrls) {
    assert.ok(url.startsWith(`${expectedBase}/`), url);
  }
});

test('忘記密碼流程：MAIL_NOT_CONFIGURED 誠實提示、寄送冷卻、密碼不一致攔截與重設成功清空狀態', async (t) => {
  const storage = createStorage();
  const toasts = [];
  const calls = [];
  let sendMode = 'unconfigured';
  let clearedIntervals = 0;

  const wx = {
    ...storage,
    showToast: ({ title }) => toasts.push(title),
    request(opts) {
      calls.push({ url: opts.url, method: opts.method, data: opts.data });
      if (opts.url.endsWith('/api/account') && opts.data && opts.data.action === 'requestPasswordReset') {
        if (sendMode === 'unconfigured') {
          opts.success({
            statusCode: 503,
            data: { code: 'MAIL_NOT_CONFIGURED', error: '伺服器尚未設定郵件發送服務' }
          });
          return;
        }
        opts.success({
          statusCode: 200,
          data: { ok: true, sent: true, cooldownSeconds: 60, message: '若已綁定信箱，驗證碼已寄出' }
        });
        return;
      }
      if (opts.url.endsWith('/api/account') && opts.data && opts.data.action === 'resetPassword') {
        opts.success({ statusCode: 200, data: { ok: true, reset: true, message: '密碼已重設' } });
        return;
      }
      opts.fail();
    }
  };

  global.wx = wx;
  global.getApp = () => ({ globalData: {} });
  const file = require.resolve('../miniprogram/pages/main/main.js');
  const req = createRequire(file);
  let main;
  t.after(() => { delete global.wx; delete global.getApp; });
  vm.runInNewContext(readFileSync(file, 'utf8'), {
    Page(config) { main = config; },
    getApp: () => ({ globalData: {} }),
    require: req,
    wx,
    setTimeout,
    clearTimeout,
    setInterval: () => 99,
    clearInterval: () => { clearedIntervals += 1; },
    console
  });
  main.setData = function (changes) { Object.assign(this.data, changes); };

  main.onLoad();
  main.onForgotTap();
  assert.equal(main.data.authMode, 'forgot');

  main.onAccountInput({ detail: { value: 'Rimuru' } });
  await main.onSendResetCodeTap();
  await flush();
  assert.match(main.data.authError, /尚未設定郵件/);
  assert.equal(main.data.resetCooldown, 0);

  sendMode = 'ok';
  await main.onSendResetCodeTap();
  await flush();
  assert.equal(main.data.resetCooldown, 60);
  assert.match(main.data.resetNotice, /驗證碼已寄出/);

  main.onResetCodeInput({ detail: { value: 'ABCD-EFGH' } });
  main.onPasswordInput({ detail: { value: 'NewPass123!' } });
  main.onConfirmPasswordInput({ detail: { value: 'Mismatch123!' } });
  await main.onEnterGameTap();
  assert.match(main.data.authError, /不一致/);

  main.onConfirmPasswordInput({ detail: { value: 'NewPass123!' } });
  await main.onEnterGameTap();
  await flush();
  assert.equal(main.data.authMode, 'login');
  assert.equal(main.data.resetCode, '');
  assert.equal(main.data.password, '');
  assert.equal(main.data.confirmPassword, '');
  assert.equal(main.data.resetCooldown, 0);
  assert.ok(clearedIntervals >= 1);
  assert.equal(toasts.at(-1), '密碼已重設，請使用新密碼登入');
  assert.ok(calls.some(c => c.data && c.data.action === 'resetPassword' && c.data.code === 'ABCD-EFGH'));
  main.onUnload();
});
