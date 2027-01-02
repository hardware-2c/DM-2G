const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { computeSafe, updateSafeArea, watchSafeArea, unwatchSafeArea } = require('../miniprogram/utils/safe');

// 參考真機截圖為 2622×1206（3x），右邊的靈動島從 x=2470 起。
const screen = { windowWidth: 874, windowHeight: 402 };
const capsule = { left: 764, right: 850, top: 6, bottom: 38, height: 32 };

function measure(win, rect = capsule) {
  const api = { getWindowInfo: () => win, getMenuButtonBoundingClientRect: () => rect };
  return computeSafe(undefined, api);
}

test('超寬橫屏即使回報全屏安全區，兩側也保留靈動島寬度', () => {
  const { left, right, top } = measure({ ...screen, safeArea: { left: 0, right: 874, top: 0, bottom: 402 } });
  assert.ok((874 - right) * 3 < 2470);
  assert.equal(left, right);
  assert.ok(top > capsule.bottom);
});

test('旋轉後安全區仍是直屏資料時，不把短邊誤當成可用寬度', () => {
  const win = { ...screen, safeArea: { left: 0, right: 402, top: 59, bottom: 840 } };
  const safe = measure(win);
  assert.equal(safe.left, 59);
  assert.equal(safe.right, 59);
  assert.ok(safe.top > capsule.bottom && safe.top < 59);
});

test('橫屏高度的像素數比直屏安全區窄時，仍辨認出上一幀的直屏資料', () => {
  // 直屏 402×874 的安全區，轉橫屏 874×401：402 比新高度 401 大，不可因此當成橫屏 inset。
  const win = { windowWidth: 402, windowHeight: 874, safeArea: { left: 0, right: 402, top: 59, bottom: 840 } };
  const api = { getWindowInfo: () => win, getMenuButtonBoundingClientRect: () => capsule };
  const safe = computeSafe({ windowWidth: 874, windowHeight: 401 }, api);
  assert.equal(safe.left, 59);
  assert.equal(safe.right, 59);
  assert.equal(safe.top, 49);
  assert.equal(safe.bottom, 0);
});

test('單側 inset 大到會佔滿半個視窗時，不套用到整條預留', () => {
  const safe = measure({ ...screen, safeArea: { left: 44, right: 402 } });
  assert.deepEqual([safe.left, safe.right], [44, 44]);
});

test('膠囊未就緒亦預留關閉列，並保留兩側較大的缺口及底部手勢區', () => {
  const win = { ...screen, safeArea: { left: 62, right: 874, top: 0, bottom: 381 } };
  for (const rect of [null, { height: 0 }, { top: 8, height: 32 }]) {
    const safe = measure(win, rect);
    assert.ok(safe.top >= 44);
    assert.equal(safe.left, 62);
    assert.equal(safe.right, 62);
    assert.equal(safe.bottom, 21);
  }
});

test('微信暫時讀不到視窗尺寸時，不以 0 覆蓋上次量度或初次顯示的預留空間', (t) => {
  t.after(() => { delete global.wx; });
  global.wx = { getWindowInfo: () => ({ windowWidth: 0, windowHeight: 0 }) };
  for (const safeStyle of ['', '--pad-right:62px;']) {
    const page = { data: { safeStyle }, setData: () => assert.fail('不可將安全區清零') };
    updateSafeArea.call(page);
  }
});

test('窗口改變後，所有頁面用同一組安全邊距，且不保留上次的量度', (t) => {
  t.after(() => { delete global.wx; delete global.Page; });
  for (const route of require('../miniprogram/app.json').pages) {
    let page;
    global.Page = (config) => { page = config; };
    let win = screen;
    global.wx = { getWindowInfo: () => win, getMenuButtonBoundingClientRect: () => capsule };
    require('../miniprogram/' + route);
    assert.equal(typeof page.onResize, 'function', route);
    page.setData = (patch) => Object.assign(page.data, patch);
    page.onResize({ size: screen });
    assert.match(page.data.safeStyle, /--pad-right:55px/);
    win = { windowWidth: 932, windowHeight: 430, safeArea: { left: 62, right: 870, bottom: 409 } };
    page.onResize({ size: win });
    assert.match(page.data.safeStyle, /--pad-left:62px/);
    assert.match(page.data.safeStyle, /--pad-right:62px/);
    assert.match(page.data.safeStyle, /--pad-top:49px/);
    assert.match(page.data.safeStyle, /--pad-bottom:21px/);
    assert.match(page.data.safeStyle, /--pad-hud-top:7px/);
    assert.match(page.data.safeStyle, /--pad-capsule-right:179px/);
  }
});

test('遊戲頁可貼頂但須左讓膠囊，異常或直屏殘留的膠囊資料改用安全預設', () => {
  const normal = measure({ ...screen, safeArea: { left: 59, right: 815, top: 0, bottom: 381 } });
  assert.equal(normal.hudTop, 7);
  assert.ok(normal.hudTop < normal.top);
  assert.equal(normal.capsuleRight, 121);
  assert.ok(874 - normal.capsuleRight < capsule.left);

  const islandRight = measure(
    { ...screen, safeArea: { left: 0, right: 815, top: 0, bottom: 381 } },
    { left: 718, right: 805, top: 6, bottom: 38, height: 32 }
  );
  assert.equal(islandRight.capsuleRight, 167);
  assert.ok(874 - islandRight.capsuleRight < 718);

  const android = measure(
    { windowWidth: 915, windowHeight: 412, safeArea: { left: 27, right: 915, top: 0, bottom: 412 } },
    { left: 820, right: 907, top: 24, bottom: 56, height: 32 }
  );
  assert.equal(android.hudTop, 24);
  assert.ok(android.hudTop < android.top);

  const staleRect = { left: 300, right: 387, top: 54, bottom: 86, height: 32 };
  for (const rect of [staleRect, null, { height: 0 }]) {
    const safe = measure({ ...screen, safeArea: { left: 0, right: 874, top: 0, bottom: 402 } }, rect);
    assert.equal(safe.hudTop, 7);
    assert.equal(safe.top, 55);
    assert.equal(safe.capsuleRight, safe.right + 104);
  }
});

test('異常直屏視窗（寬小於高）正規化為橫屏安全邊距，避免元素移位', () => {
  const portraitWin = { windowWidth: 402, windowHeight: 874, safeArea: { left: 0, right: 402, top: 59, bottom: 840 } };
  const portraitRect = { left: 292, right: 379, top: 64, bottom: 96, height: 32 };
  const safe = measure(portraitWin, portraitRect);
  assert.equal(safe.isPortrait, true);
  assert.equal(safe.left, 59);
  assert.equal(safe.right, 59);
  assert.equal(safe.top, 55);
  assert.equal(safe.bottom, 0);
  assert.equal(safe.hudTop, 7);
  assert.equal(safe.capsuleRight, 163);
});

test('watchSafeArea 監聽 wx.onWindowResize、直屏異常排程有限重量度，轉回橫屏或離頁即清除', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let win = { windowWidth: 402, windowHeight: 874, safeArea: { left: 0, right: 402, top: 59, bottom: 840 } };
  let rect = { left: 292, right: 379, top: 64, bottom: 96, height: 32 };
  let resizeCb = null;
  let offCalls = 0;
  let onResizeHookCalls = 0;
  global.wx = {
    getWindowInfo: () => win,
    getMenuButtonBoundingClientRect: () => rect,
    onWindowResize(cb) { resizeCb = cb; },
    offWindowResize(cb) {
      offCalls += 1;
      if (cb === resizeCb) resizeCb = null;
    }
  };
  t.after(() => { delete global.wx; });

  const page = { data: { safeStyle: '' }, setData(patch) { Object.assign(this.data, patch); } };
  watchSafeArea(page, () => { onResizeHookCalls += 1; });
  assert.equal(typeof resizeCb, 'function');
  assert.match(page.data.safeStyle, /--pad-left:59px;--pad-right:59px;--pad-top:55px/);
  assert.equal(page._safeTimers.length, 3);

  // 模擬微信於 120ms 後恢復正常橫屏，重量度應更新安全區並清空剩餘計時器
  win = { windowWidth: 874, windowHeight: 402, safeArea: { left: 59, right: 815, top: 0, bottom: 381 } };
  rect = capsule;
  t.mock.timers.tick(120);
  assert.match(page.data.safeStyle, /--pad-top:49px;--pad-bottom:0px|--pad-bottom:21px/);
  assert.match(page.data.safeStyle, /--pad-capsule-right:121px/);
  assert.equal(page._safeTimers.length, 0);

  // 視窗變更回呼會先執行頁面 callback，再更新安全區
  resizeCb({ size: { windowWidth: 932, windowHeight: 430 } });
  assert.equal(onResizeHookCalls, 1);

  unwatchSafeArea(page);
  assert.equal(offCalls, 1);
  assert.equal(resizeCb, null);
  assert.equal(page._safeTimers.length, 0);
});

test('app.json 與所有頁面設定皆鎖定強制橫屏與 homePage 重啟策略', () => {
  const appJson = require('../miniprogram/app.json');
  assert.equal(appJson.resizable, false);
  assert.equal(appJson.window.pageOrientation, 'landscape');
  assert.equal(appJson.window.restartStrategy, 'homePage');
  for (const route of appJson.pages) {
    const pageJson = require(`../miniprogram/${route}.json`);
    assert.equal(pageJson.pageOrientation, 'landscape', route);
  }
});

test('app.wxss 含直屏 90° 旋轉防護，所有遊戲頁面 WXSS 不再殘留原始 vh/vw', () => {
  const root = path.join(__dirname, '../miniprogram');
  const appWxss = readFileSync(path.join(root, 'app.wxss'), 'utf8');
  assert.match(appWxss, /@media\s*\(orientation:\s*portrait\)/);
  assert.match(appWxss, /rotate\(90deg\)/);
  for (const rel of [
    'app.wxss',
    'pages/login/login.wxss',
    'pages/main/main.wxss',
    'pages/main/settings.wxss',
    'pages/game/game.wxss',
    'pages/lesson/lesson.wxss',
    'pages/bag/bag.wxss'
  ]) {
    const css = readFileSync(path.join(root, rel), 'utf8');
    const stripped = rel === 'app.wxss' ? css.replace(/left:\s*100vw\s*!important;/, '') : css;
    assert.doesNotMatch(stripped, /\d+(?:\.\d+)?v[hw]\b/, `${rel} 不應殘留原始 vh/vw`);
  }
});
