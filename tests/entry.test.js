const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const { test } = require('node:test');
const vm = require('node:vm');

function openEntry(wx = {}) {
  const file = require.resolve('../miniprogram/pages/main/main.js');
  let page;
  vm.runInNewContext(readFileSync(file, 'utf8'), {
    Page(config) { page = config; },
    require: createRequire(file),
    wx
  });
  page.setData = (values) => Object.assign(page.data, values);
  page.data.loggedIn = true;
  page.data.server = 'Asia';
  page.data.serverLocked = true;
  page.data.uid = '800000001';
  page.onBlankTap();
  assert.equal(page.data.showEntry, true);
  return page;
}

test('按住「點選進入」即亮起，放開、取消或切到背景都會復原', () => {
  const page = openEntry();
  assert.equal(page.data.entryPressed, false);
  for (const end of ['touchend', 'touchcancel', 'hide']) {
    page.onEntryTouch({ type: 'touchstart' });
    assert.equal(page.data.entryPressed, true);
    if (end === 'hide') page.onHide();
    else page.onEntryTouch({ type: end });
    assert.equal(page.data.entryPressed, false);
  }
});

test('完成點按才前往遊戲頁，連點只會跳轉一次', () => {
  const urls = [];
  const page = openEntry({ redirectTo: ({ url }) => urls.push(url) });
  page.onEntryTouch({ type: 'touchstart' });
  page.onEntryTouch({ type: 'touchend' });
  assert.deepEqual(urls, []);
  assert.equal(typeof page.onEntryTap, 'function');
  page.onEntryTap();
  page.onEntryTap();
  assert.deepEqual(urls, ['/pages/game/game']);
  assert.ok(require('../miniprogram/app.json').pages.includes(urls[0].slice(1)));
});

test('未登入、尚未到入口或正在操作彈窗時，遲到的觸控不會進入遊戲', () => {
  for (const state of [{ loggedIn: false }, { showEntry: false }, { showLogin: true },
    { showSettings: true }, { showLogoutConfirm: true }, { showServerModal: true }, { server: '' }]) {
    const page = openEntry({ redirectTo: () => assert.fail('不可穿透彈窗或跳過登入') });
    page.setData(state);
    page.onEntryTouch({ type: 'touchstart' });
    assert.equal(page.data.entryPressed, false);
    page.onEntryTap();
  }
});

test('未選服時點開始遊戲會開啟伺服器清單，不可繞過進入遊戲', () => {
  const toasts = [];
  const page = openEntry({ showToast: ({ title }) => toasts.push(title) });
  page.setData({ showEntry: false, server: '', serverLocked: false, showServerModal: false });
  page.onBlankTap();
  assert.equal(page.data.showEntry, false);
  assert.equal(page.data.showServerModal, true);
  assert.match(toasts[0], /伺服器/);
});

test('轉頁失敗會提示，下一次點按可以重試', () => {
  const requests = [];
  const messages = [];
  const page = openEntry({
    redirectTo: (options) => requests.push(options),
    showToast: ({ title }) => messages.push(title)
  });
  page.onEntryTap();
  assert.equal(typeof requests[0].fail, 'function');
  requests[0].fail();
  assert.match(messages[0], /重試/);
  page.onEntryTap();
  assert.equal(requests.length, 2);
});

test('首次進遊戲（尚無 UID）會先呼叫 /api/enter 建角取得 UID 才跳轉，失敗不跳轉且可重試', async (t) => {
  const urls = [];
  const toasts = [];
  const storage = new Map([['dm2g_session', {
    token: 'tok_first',
    user: { uid: '', username: 'first', accountType: 'normal', server: 'Asia', serverLocked: true, userData: {} }
  }]]);
  let failEnter = true;
  const wx = {
    getStorageSync: (k) => storage.get(k),
    setStorageSync: (k, v) => storage.set(k, v),
    removeStorageSync: (k) => storage.delete(k),
    redirectTo: ({ url }) => urls.push(url),
    showToast: ({ title }) => toasts.push(title),
    request(opts) {
      assert.ok(opts.url.endsWith('/api/enter'));
      if (failEnter) {
        opts.fail();
        return;
      }
      opts.success({
        statusCode: 200,
        data: {
          created: true,
          user: { uid: '800000003', characterCreated: true, username: 'first', accountType: 'normal', server: 'Asia', serverLocked: true, userData: {} }
        }
      });
    }
  };
  global.wx = wx;
  t.after(() => { delete global.wx; });
  const page = openEntry(wx);
  page.setData({ uid: '' });

  await page.onEntryTap();
  assert.deepEqual(urls, []);
  assert.match(toasts.at(-1), /無法連線/);

  failEnter = false;
  await page.onEntryTap();
  assert.equal(page.data.uid, '800000003');
  assert.deepEqual(urls, ['/pages/game/game']);
});
