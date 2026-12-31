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
