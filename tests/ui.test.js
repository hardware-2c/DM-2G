const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { existsSync, readdirSync, readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '../miniprogram');
const compiler = process.env.WCC || '/Applications/wechatwebdevtools.app/Contents/Resources/app.asar.unpacked/node_modules/wcc-exec/wcc';
const needsWcc = { skip: !existsSync(compiler) && '需微信開發者工具的編譯器或設定 WCC 環境變數' };
const renders = new Map();

test('團隊換圖表涵蓋所有登入及遊戲圖示，檔名與實際 PNG 一致', () => {
  const guide = path.join(root, '../docs/HUD.md');
  assert.ok(existsSync(guide), '缺少圖示替換說明');
  const text = readFileSync(guide, 'utf8');
  const documented = Array.from(text.matchAll(/`([\w-]+\.png)`/g), m => m[1]);
  const assets = ['icons', 'hud', 'bag'].flatMap(dir => readdirSync(path.join(root, 'assets', dir)))
    .filter(file => file.endsWith('.png'));
  assert.deepEqual(new Set(documented), new Set(assets));
});

function render(route, data) {
  if (!renders.has(route)) {
    const file = `./pages/${route}/${route}.wxml`;
    const ctx = { window: {}, console };
    const output = execFileSync(compiler, ['-d', file], { cwd: root, encoding: 'utf8' });
    vm.runInNewContext(output, ctx);
    renders.set(route, ctx.$gwx(file));
  }
  const nodes = [];
  function visit(node) {
    if (node.attr) nodes.push(node.attr);
    if (node.children) node.children.forEach(visit);
  }
  visit(renders.get(route)(data));
  return nodes;
}

test('所有頁面在根節點套用安全區，選單及設定叉不會另外覆蓋定位', needsWcc, () => {
  const safeStyle = '--pad-left:62px;--pad-right:62px;--pad-top:51px;--pad-bottom:21px;';
  for (const name of ['login', 'main', 'game', 'lesson', 'bag']) {
    const nodes = render(name, { safeStyle, loggedIn: true, showEntry: true, showSettings: true });
    assert.equal(nodes[0].style, safeStyle, name);
    for (const { class: classes, style } of nodes) {
      if (/\b(corner-nav|close-x)\b/.test(classes)) assert.equal(style, undefined);
    }
  }
});

function pageFor(route, t) {
  let page;
  const file = require.resolve(`../miniprogram/pages/${route}/${route}.js`);
  delete require.cache[file];
  global.Page = config => { page = config; };
  t.after(() => { delete global.Page; delete global.wx; delete require.cache[file]; });
  require(file);
  page.setData = function (changes) { Object.assign(this.data, changes); };
  return page;
}

test('登入與遊戲頁按下即選中，放手、取消或離頁都不殘留', (t) => {
  for (const route of ['main', 'game']) {
    const page = pageFor(route, t);
    assert.equal(typeof page.onPress, 'function', route);
    for (const end of ['touchend', 'touchcancel', 'hide']) {
      page.onPress({ currentTarget: { dataset: { key: 'guide' } } });
      assert.equal(page.data.pressed, 'guide');
      if (end === 'hide') page.onHide();
      else page.onRelease({ type: end });
      assert.equal(page.data.pressed, '');
    }
  }
});

test('尚未接上的功能會顯示所按的入口，不會偽造操作成功', (t) => {
  const messages = [];
  global.wx = { showToast: value => messages.push(value.title) };
  for (const name of ['main', 'game']) {
    const page = pageFor(name, t);
    assert.equal(typeof page.onPreviewTap, 'function', name);
    page.onPreviewTap({ currentTarget: { dataset: { label: '指南' } } });
    assert.equal(messages.pop(), '指南尚未開放');
  }
});

function checkControls(route, definition, state) {
  const page = { ...definition, data: { ...definition.data, ...state } };
  const nodes = render(route, page.data);
  const pressedKeys = () => render(route, page.data)
    .filter(a => /(?:^| )is-pressed(?: |$)/.test(a.class))
    .map(a => a['data-key']);
  const keys = [];
  assert.equal(nodes[0].bindtouchend, 'onRelease');
  assert.equal(nodes[0].bindtouchcancel, 'onRelease');
  for (const attrs of nodes) {
    for (const [event, method] of Object.entries(attrs)) {
      if (/^(catch|bind)/.test(event)) assert.equal(typeof page[method], 'function', method);
    }
    if (attrs.src) assert.ok(existsSync(path.join(root, attrs.src)), attrs.src);
    if ((!attrs.catchtap || attrs.catchtap === 'noop') && !attrs.bindchange) continue;
    const key = attrs['data-key'];
    assert.ok(key && !keys.includes(key), `控制項識別碼缺失或重複：${attrs.class}`);
    keys.push(key);
    if (attrs.catchtap === 'onPreviewTap') assert.ok(attrs['data-label']);
    assert.ok(attrs.bindtouchstart, key);
    const currentTarget = { dataset: { key } };
    for (const type of ['touchend', 'touchcancel']) {
      page[attrs.bindtouchstart]({ type: 'touchstart', currentTarget });
      assert.deepEqual(pressedKeys(), [key], `按壓 ${key} 時只有該項亮起`);
      // 入口先處理自己的事件，再跟其他按鍵一樣冒泡至頁面根節點。
      const localHandler = attrs[`bind${type}`];
      if (localHandler) page[localHandler]({ type, currentTarget });
      page[nodes[0][`bind${type}`]]({ type });
      assert.deepEqual(pressedKeys(), [], `${key} 在 ${type} 後復原`);
    }
  }
  return keys;
}

test('開始遊戲限於安全區內，登出視窗開啟時不接受遲到的點按', needsWcc, (t) => {
  const page = pageFor('main', t);
  page.setData({ loggedIn: true });
  const nodes = render('main', page.data);
  const targets = nodes.filter(a => a.bindtap === 'onBlankTap' || a.catchtap === 'onBlankTap');
  assert.equal(targets.length, 1);
  assert.match(targets[0].class, /\bsafe-frame\b/);
  page.setData({ showLogoutConfirm: true });
  page.onBlankTap();
  assert.equal(page.data.showEntry, false);
});

test('各登入階段、登出及設定的按鍵都有獨立回饋，啟動畫面不接受點按', needsWcc, (t) => {
  const page = pageFor('main', t);
  const active = { loggedIn: true, server: 'Asia', serverLocked: true };
  const all = new Set();
  for (const state of [{}, { showLogin: true }, { showLogin: true, authMode: 'register' },
    { showLogin: true, authMode: 'forgot' },
    active, { ...active, showEntry: true },
    { loggedIn: true, server: '', serverLocked: false, showServerModal: true },
    { ...active, showLogoutConfirm: true },
    ...['sound', 'lang', 'account'].map(tab => ({ ...active, showSettings: true, tab }))]) {
    checkControls('main', page, state).forEach(key => all.add(key));
  }
  for (const key of ['notice', 'login', 'settings', 'feedback', 'logout', 'start', 'entry',
    'serverPill', 'server_Asia', 'server_Europe', 'server_America', 'server_TW_HK_MO',
    'serverCancel', 'serverConfirm', 'userCenter',
    'register', 'switchLogin', 'forgot', 'sendResetCode', 'enter', 'back', 'closeLogin', 'closeSettings', 'confirm', 'cancel']) {
    assert.ok(all.has(key), key);
  }
  for (const stage of ['logo', 'warning']) {
    const loginNodes = render('login', { stage, langCode: 'zh' });
    assert.ok(!loginNodes.some(a => a.bindtap || a.catchtap));
    assert.ok(!loginNodes.some(a => /\blang-code\b/.test(a.class || '')));
    const treeText = JSON.stringify(renders.get('login')({ stage, langCode: 'zh' }));
    assert.doesNotMatch(treeText, /\((zh|cn|en|pt)\)/);
  }
});

test('設定帳號資訊僅開發帳號顯示（beta），普通帳號與未登入不附標註', needsWcc, (t) => {
  const page = pageFor('main', t);
  const renderAccount = (extra) => JSON.stringify(renders.get('main')({
    ...page.data,
    loggedIn: true,
    showSettings: true,
    tab: 'account',
    ...extra
  }));
  const normalTree = renderAccount({ accountLabel: 'Rimuru', accountType: 'normal', accountTypeLabel: '' });
  assert.match(normalTree, /"Rimuru"/);
  assert.doesNotMatch(normalTree, /Rimuru（|普通帳號|測試帳號|beta/);
  const devTree = renderAccount({ accountLabel: 'qa_bot', accountType: 'test', accountTypeLabel: '（beta）' });
  assert.match(devTree, /"qa_bot（beta）"/);
  assert.doesNotMatch(devTree, /測試帳號|普通帳號/);
  const guestTree = renderAccount({ accountLabel: '', accountType: 'normal', accountTypeLabel: '' });
  assert.match(guestTree, /"—"/);
  assert.doesNotMatch(guestTree, /—（|普通帳號|測試帳號|beta/);
});

test('商店不常亮；未讀項目按入口合併，最後一項已讀才消失', needsWcc, (t) => {
  const page = pageFor('game', t);
  global.wx = {};
  page.onShow();
  const notices = require('../miniprogram/utils/notices.js');
  t.after(() => { page.onUnload(); notices.publish([]); });
  const dots = () => render('game', page.data).filter(n => n.class === 'notice-dot')
    .map(n => n['data-entry']).sort();
  assert.deepEqual(dots(), []);
  const entries = [...page.data.shortcuts, ...page.data.mapTools].map(item => item.id)
    .concat('chat', 'map', 'status');
  const items = entries.map(entry => ({ entry, read: false }));
  items.push({ entry: 'bag', read: false });
  notices.publish(items);
  assert.deepEqual(dots(), entries.sort());
  notices.publish(items.map((item, i) => ({ ...item, read: i !== items.length - 1 })));
  assert.deepEqual(dots(), ['bag']);
  page.onHide();
  notices.publish([]);
  assert.deepEqual(dots(), ['bag']);
  page.onShow();
  assert.deepEqual(dots(), []);
  page.onUnload();
  notices.publish([{ entry: 'store', read: false }]);
  assert.deepEqual(dots(), []);
});

test('四個隊員整列只能切換角色，沒有獨立終結技入口', needsWcc, (t) => {
  const page = pageFor('game', t);
  const second = render('game', page.data).find(a => a['data-key'] === 'slot2');
  const event = { currentTarget: { dataset: { key: second['data-key'] } } };
  page[second.bindtouchstart](event);
  page.onRelease({ type: 'touchcancel' });
  assert.equal(page.data.activeMember, 'slot1');
  assert.notEqual(second.catchtap, 'onPreviewTap');
  page[second.catchtap](event);
  assert.equal(page.data.activeMember, 'slot2');
  const nodes = render('game', page.data);
  assert.equal(nodes.filter(n => n.class === 'member-mark').length, 1);
  assert.equal(nodes.filter(n => n.catchtap === 'onMemberTap').length, 4);
  assert.ok(!nodes.some(n => /burst|終結技/.test(JSON.stringify(n))));
  page.onMemberTap({ currentTarget: { dataset: { key: 'unknown' } } });
  assert.equal(page.data.activeMember, 'slot2');
});

test('攻擊與召喚預設各留空圓框，圖示跟隨角色，換回時不串圖', needsWcc, (t) => {
  const page = pageFor('game', t);
  const icons = () => render('game', page.data).filter(n => /\baction-icon\b/.test(n.class)).map(n => n.src);
  const sprint = '/assets/hud/sprint.png';
  assert.deepEqual(icons(), [sprint]);
  assert.ok(!render('game', page.data).some(n => /^(counter|pip|orbit|summon-label|element)\b/.test(n.class)));
  const attack = '/assets/hud/attack.png';
  const summon = '/assets/hud/summon.png';
  page.setActionIcons('slot2', { attack, summon });
  assert.deepEqual(icons(), [sprint]);
  const select = key => page.onMemberTap({ currentTarget: { dataset: { key } } });
  select('slot2');
  assert.deepEqual(icons(), [summon, attack, sprint]);
  page.setActionIcons('slot2', { attack });
  assert.deepEqual(icons(), [attack, sprint]);
  select('slot1');
  assert.deepEqual(icons(), [sprint]);
});

test('地名只讀；小地圖不顯示底圖，位置決定區域和四種警戒框', needsWcc, (t) => {
  const page = pageFor('game', t);
  const nodes = render('game', page.data);
  const label = nodes.find(n => n.class.trim() === 'location');
  assert.ok(!label.catchtap && !label.bindtap && !label.bindtouchstart && !label.ariaRole);
  assert.ok(!nodes.some(n => n.src === '/assets/hud/minimap.png'));
  assert.equal(page.data.mapState, 'normal');
  const names = new Set();
  for (const [x, y, state] of [[10, 50, 'safe'], [50, 50, 'normal'], [65, 50, 'warning'],
    [90, 50, 'detected'], [90, 0, 'normal']]) {
    page.setPosition({ x, y });
    const frame = render('game', page.data);
    const map = frame.find(n => n['data-key'] === 'map');
    assert.ok(map.class.split(' ').includes(`map-${state}`), map.class);
    assert.equal(frame.find(n => n.class === 'location').ariaLabel, page.data.location);
    assert.ok(frame.some(n => n.src === '/assets/hud/pointer.png'));
    names.add(page.data.location);
  }
  assert.equal(names.size, 3);
});

function joystick(t) {
  const page = pageFor('game', t);
  global.wx = { getWindowInfo: () => ({ windowWidth: 880, windowHeight: 400 }) };
  const stick = render('game', page.data).find(n => n['data-key'] === 'stick');
  assert.ok(!stick.catchtap && !stick.bindtap);
  t.mock.timers.enable({ apis: ['Date', 'setInterval'] });
  t.after(() => page.onUnload());
  function touch(type, x, y, identifier = 0) {
    const handler = stick[`catchtouch${type}`] || stick[`bindtouch${type}`];
    page[handler]({ changedTouches: [{ identifier, clientX: x, clientY: y }] });
  }
  const advance = frames => {
    for (let i = 0; i < frames; i++) t.mock.timers.tick(40);
  };
  touch('start', 120, 300);
  return { page, touch, advance };
}

test('短滑在第一幀前放手亦能走動；視窗資訊失效時不啟動搖桿', needsWcc, (t) => {
  const { page, touch } = joystick(t);
  touch('move', 150, 300);
  t.mock.timers.tick(18);
  touch('end', 150, 300);
  assert.ok(page.data.position.x > 50 && page.data.position.x < 51);
  global.wx.getWindowInfo = () => { throw new Error('旋轉中'); };
  touch('start', 120, 300);
  assert.equal(page.data.dragging, false);
});

test('搖桿滑動後持續行走並轉向，輕觸不移動，跨區自動更新，放手即停', needsWcc, (t) => {
  const { page, touch, advance } = joystick(t);
  const start = page.data.position;
  const name = page.data.location;
  touch('move', 121, 300);
  advance(10);
  assert.deepEqual(page.data.position, start);
  touch('move', 400, 300);
  assert.equal(page.data.heading, 90);
  assert.equal(page.data.knobX, 6);
  advance(5);
  const first = page.data.position.x;
  assert.ok(first > start.x);
  advance(30);
  assert.ok(page.data.position.x > first);
  assert.equal(page.data.position.y, start.y);
  assert.notEqual(page.data.location, name);
  assert.equal(page.data.mapState, 'detected');
  touch('move', 0, 300);
  advance(100);
  assert.equal(page.data.position.x, 0);
  assert.equal(page.data.mapState, 'safe');
  touch('move', 120, 220);
  advance(3);
  touch('end', 120, 220);
  const end = page.data.position;
  assert.ok(end.y < start.y);
  advance(10);
  assert.deepEqual(page.data.position, end);
  assert.equal(page.data.heading, 0);
  assert.deepEqual([page.data.knobX, page.data.knobY, page.data.dragging], [0, 0, false]);
});

test('搖桿只跟首指，斜向限幅，切換隊員不打斷，回中／取消／旋轉／離頁停止', needsWcc, (t) => {
  const { page, touch, advance } = joystick(t);
  touch('move', 200, 220);
  assert.ok(Math.abs(Math.hypot(page.data.knobX, page.data.knobY) - 6) < 0.01);
  touch('start', 10, 10, 2);
  touch('move', 0, 300, 2);
  touch('end', 0, 300, 2);
  page.onMemberTap({ currentTarget: { dataset: { key: 'slot3' } } });
  advance(4);
  assert.equal(page.data.activeMember, 'slot3');
  assert.ok(page.data.position.x > 50 && page.data.position.y < 50);
  touch('move', 120, 300);
  const centered = page.data.position;
  advance(5);
  assert.deepEqual(page.data.position, centered);
  for (const stop of [() => touch('cancel', 100, 300), () => page.onResize(), () => page.onHide(), () => page.onUnload()]) {
    touch('start', 120, 300);
    touch('move', 100, 300);
    advance(2);
    assert.ok(page.data.dragging);
    stop();
    const stopped = page.data.position;
    advance(5);
    assert.deepEqual(page.data.position, stopped);
    assert.equal(page.data.dragging, false);
  }
});

test('教學燈泡以無滑動直接切頁開啟獨立頁，防連點，關閉後保留原隊員與位置', needsWcc, t => {
  const gameState = require('../miniprogram/utils/game-state.js');
  gameState.resetState();
  t.after(() => gameState.resetState());
  const game = pageFor('game', t);
  const requests = [];
  const messages = [];
  global.wx = {
    redirectTo: req => requests.push(req),
    navigateTo: () => assert.fail('遊戲內切頁不可使用 navigateTo 滑動動畫'),
    navigateBack: () => assert.fail('遊戲內返回不可使用 navigateBack 滑動動畫'),
    showToast: o => messages.push(o.title)
  };
  const tools = render('game', game.data);
  function tap(key) {
    const n = tools.find(a => a['data-key'] === key);
    game[n.catchtap]({ currentTarget: { dataset: { key, label: n['data-label'] } } });
  }
  game.setPosition({ x: 7, y: 20 });
  game.onMemberTap({ currentTarget: { dataset: { key: 'slot3' } } });
  tap('tasks');
  tap('lesson');
  tap('lesson');
  assert.deepEqual(requests.map(r => r.url), ['/pages/lesson/lesson']);
  assert.deepEqual(messages, ['任務尚未開放']);
  assert.ok(require('../miniprogram/app.json').pages.includes(requests[0].url.slice(1)));
  requests[0].fail();
  tap('lesson');
  assert.equal(requests.length, 2);
  game.onUnload();

  const lesson = pageFor('lesson', t);
  const returns = [];
  global.wx.redirectTo = req => returns.push(req);
  const close = render('lesson', lesson.data).find(a => a['data-key'] === 'close');
  lesson[close.catchtap]();
  assert.deepEqual(returns.map(r => r.url), ['/pages/game/game']);

  const gameReloaded = pageFor('game', t);
  gameReloaded.onLoad();
  gameReloaded.onShow();
  assert.deepEqual(gameReloaded.data.position, { x: 7, y: 20 });
  assert.equal(gameReloaded.data.activeMember, 'slot3');
  gameReloaded.onUnload();
});

test('教學頁兩側欄、四個目錄分類及三個訓練分類按壓及圖示正常，搜尋只在目錄', needsWcc, t => {
  const page = pageFor('lesson', t);
  const keys = () => checkControls('lesson', page, {});
  const search = () => render('lesson', page.data).find(n => n.bindinput === 'onSearch');
  assert.ok(search());
  const initial = keys();
  for (const key of ['catalog', 'training', 'all', 'battle', 'adventure', 'system', 'next', 'close']) {
    assert.ok(initial.includes(key), key);
  }
  page.onTurn({ currentTarget: { dataset: { key: 'next' } } });
  assert.equal(page.data.current.id, 'T002');
  assert.equal(page.data.index, 0);
  page.onSelect({ currentTarget: { dataset: { key: 'T003' } } });
  page.onTurn({ currentTarget: { dataset: { key: 'next' } } });
  const pageTwoKeys = keys();
  assert.ok(pageTwoKeys.includes('prev') && pageTwoKeys.includes('next'));
  page.onTurn({ currentTarget: { dataset: { key: 'next' } } });
  assert.equal(page.data.current.id, 'T004');
  assert.equal(page.data.index, 0);
  for (let i = 0; i < 3; i++) page.onTurn({ currentTarget: { dataset: { key: 'next' } } });
  assert.equal(page.data.index, 3);
  assert.ok(!keys().includes('next'));
  const rawEnd = JSON.stringify(renders.get('lesson')(page.data));
  assert.match(rawEnd, /"ariaDisabled":"true","class":"pill disabled"\},"children":\["下一頁"\]/);
  page.onSearch({ detail: { value: '不存在的關鍵字' } });
  assert.ok(!keys().includes('next'));
  page.onSection({ currentTarget: { dataset: { key: 'training' } } });
  assert.ok(!search());
  for (const key of ['basic', 'break', 'special', 'challenge']) assert.ok(keys().includes(key), key);
  const previewNodes = render('lesson', page.data);
  assert.ok(previewNodes.some(n => /\bemphasis\b/.test(n.class || '')), '關卡外說明應含橙色重點字');
  assert.ok(previewNodes.some(n => /\bplain\b/.test(n.class || '')), '關卡外說明應含白色一般字');
  assert.doesNotMatch(JSON.stringify(renders.get('lesson')(page.data)), /[［］]/);
  page.onChallenge();
  const stageKeys = keys();
  assert.ok(!stageKeys.includes('A') && !stageKeys.includes('B'), '不應殘留 A/B 選擇題按鍵');
  assert.ok(stageKeys.includes('guideNext') && !stageKeys.includes('guidePrev'), '第 1 則引導只能往後切');
  page.onGuideTurn({ currentTarget: { dataset: { key: 'guideNext' } } });
  const stepTwoKeys = keys();
  assert.ok(stepTwoKeys.includes('guidePrev'), '第 2 則引導應可往前切');
  const stageNodes = render('lesson', page.data);
  assert.ok(stageNodes.some(n => /\bemphasis\b/.test(n.class || '')), '專屬機制與戰鬥引導應含橙色重點字');
  assert.ok(stageNodes.some(n => /\bplain\b/.test(n.class || '')), '專屬機制與戰鬥引導應含白色一般字');
  assert.doesNotMatch(JSON.stringify(renders.get('lesson')(page.data)), /[［］]/);
});

test('主介面依架構排列七個捷徑，另有地圖、隊列、狀態及操作區', needsWcc, (t) => {
  const page = pageFor('game', t);
  const nodes = render('game', page.data);
  const rail = nodes.filter(n => /\bshortcut\b/.test(n.class));
  assert.deepEqual(rail.map(n => n.ariaLabel),
    ['商店', '萬國行旅', '世界之門', '指南', '背包', '編隊', '角色']);
  const keys = checkControls('game', page, {});
  assert.ok(!keys.includes('location'));
  assert.ok(!keys.includes('stick'));
  for (const key of ['map', 'menu', 'tasks', 'lesson', 'status', 'chat',
    'slot1', 'slot2', 'slot3', 'slot4', 'summon', 'attack', 'sprint']) {
    assert.ok(keys.includes(key), key);
  }
});

test('背包捷徑以無滑動直接切頁開啟獨立頁，防連點，關閉後保留原隊員與位置；其他右上捷徑仍顯示尚未開放', needsWcc, t => {
  const gameState = require('../miniprogram/utils/game-state.js');
  gameState.resetState();
  t.after(() => gameState.resetState());
  const game = pageFor('game', t);
  const requests = [];
  const messages = [];
  global.wx = {
    redirectTo: req => requests.push(req),
    navigateTo: () => assert.fail('遊戲內切頁不可使用 navigateTo 滑動動畫'),
    navigateBack: () => assert.fail('遊戲內返回不可使用 navigateBack 滑動動畫'),
    showToast: o => messages.push(o.title)
  };
  const shortcuts = render('game', game.data).filter(n => /\bshortcut\b/.test(n.class || ''));
  function tap(key) {
    const n = shortcuts.find(a => a['data-key'] === key);
    game[n.catchtap]({ currentTarget: { dataset: { key, label: n['data-label'] } } });
  }
  game.setPosition({ x: 12, y: 34 });
  game.onMemberTap({ currentTarget: { dataset: { key: 'slot2' } } });
  tap('guide');
  tap('bag');
  tap('bag');
  assert.deepEqual(requests.map(r => r.url), ['/pages/bag/bag']);
  assert.deepEqual(messages, ['指南尚未開放']);
  assert.ok(require('../miniprogram/app.json').pages.includes('pages/bag/bag'));
  requests[0].fail();
  tap('bag');
  assert.equal(requests.length, 2);
  game.onUnload();

  const gameReloaded = pageFor('game', t);
  gameReloaded.onLoad();
  gameReloaded.onShow();
  assert.deepEqual(gameReloaded.data.position, { x: 12, y: 34 });
  assert.equal(gameReloaded.data.activeMember, 'slot2');
  gameReloaded.onUnload();
});

test('遊戲內頁面不使用 navigateTo / navigateBack 滑動轉場，進入遊戲前維持原樣', () => {
  for (const rel of ['pages/game/game.js', 'pages/lesson/lesson.js', 'pages/bag/bag.js']) {
    const src = readFileSync(path.join(root, rel), 'utf8');
    assert.doesNotMatch(src, /wx\.navigateTo\b|wx\.navigateBack\b/, `${rel} 不應呼叫滑動轉場 API`);
  }
  const mainSrc = readFileSync(path.join(root, 'pages/main/main.js'), 'utf8');
  assert.match(mainSrc, /wx\.navigateTo\(\{\s*url:\s*'\/pages\/account\/account'/);
  const accountSrc = readFileSync(path.join(root, 'pages/account/account.js'), 'utf8');
  assert.match(accountSrc, /wx\.navigateBack\(/);
});

test('搖桿與移動指針不使用容器 filter，避免真機拖動出現殘影與條紋', needsWcc, (t) => {
  const css = readFileSync(path.join(root, 'pages/game/game.wxss'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g), (m) => ({
    selector: m[1].replace(/\s+/g, ' ').trim(),
    body: m[2]
  }));
  const matchesSelector = (rule, pattern) => rule.selector.split(',').some(s => pattern.test(s.trim()));

  const stickRules = rules.filter(r => matchesSelector(r, /\.stick\b|\.stick-/));
  assert.ok(stickRules.length >= 4, '應解析到完整的搖桿樣式規則');
  for (const rule of stickRules) {
    assert.doesNotMatch(rule.body, /(?:^|[;\s])filter\s*:/i, `搖桿不可使用 filter：${rule.selector}`);
  }
  for (const sel of [/^\.stick$/, /^\.stick\.dragging$/]) {
    const matched = rules.filter(r => matchesSelector(r, sel));
    assert.ok(matched.length > 0, `缺少規則 ${sel}`);
    for (const rule of matched) {
      assert.doesNotMatch(rule.body, /\binset\b/i, `搖桿容器不可使用 inset 內陰影：${rule.selector}`);
    }
  }
  const knobBody = rules.filter(r => matchesSelector(r, /^\.stick-knob$/)).map(r => r.body).join(';');
  assert.match(knobBody, /box-shadow\s*:/i, '搖桿頭應使用原生 box-shadow');
  assert.match(knobBody, /will-change\s*:\s*transform\b/i, '搖桿頭應啟用獨立合成層');

  const pointerBody = rules.filter(r => matchesSelector(r, /^\.map-pointer$/)).map(r => r.body).join(';');
  assert.match(pointerBody, /(?:^|[;\s])filter\s*:\s*none\b/i, '未按壓的小地圖指針應停用 drop-shadow');

  const page = pageFor('game', t);
  const nodes = render('game', { ...page.data, dragging: true, knobX: 3, knobY: -4 });
  assert.ok(nodes.some(n => /\bstick-arrows-shadow\b/.test(n.class || '')), '應渲染十字底影層');
  assert.ok(nodes.some(n => /\bstick-arrows\b/.test(n.class || '') && !/\bstick-arrows-shadow\b/.test(n.class || '')), '應渲染十字前景層');
  const knob = nodes.find(n => /\bstick-knob\b/.test(n.class || ''));
  assert.ok(knob && /transform:translate3d\(3vmin,-4vmin,0\)/.test(knob.style || ''), `搖桿頭應使用 translate3d：${knob && knob.style}`);
});

test('異常直屏強制 90° 橫屏旋轉時，搖桿拖動座標正確轉換', needsWcc, (t) => {
  const page = pageFor('game', t);
  global.wx = { getWindowInfo: () => ({ windowWidth: 400, windowHeight: 880 }) };
  t.mock.timers.enable({ apis: ['Date', 'setInterval'] });
  t.after(() => page.onUnload());
  const stick = render('game', page.data).find(n => n['data-key'] === 'stick');
  const start = page.data.position;
  // 頁面順時針旋轉 90° 後，畫面「向右」對應原始螢幕向下（+clientY），「向上」對應原始螢幕向右（+clientX）。
  page[stick.catchtouchstart]({ changedTouches: [{ identifier: 1, clientX: 100, clientY: 200 }] });
  page[stick.catchtouchmove]({ changedTouches: [{ identifier: 1, clientX: 100, clientY: 260 }] });
  assert.equal(page.data.knobX, 6);
  assert.equal(page.data.knobY, 0);
  assert.equal(page.data.heading, 90);
  t.mock.timers.tick(80);
  assert.ok(page.data.position.x > start.x);
  assert.equal(page.data.position.y, start.y);
  page[stick.catchtouchend]({ changedTouches: [{ identifier: 1, clientX: 100, clientY: 260 }] });
  assert.equal(page.data.dragging, false);
});
