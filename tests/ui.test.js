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
  const assets = ['icons', 'hud'].flatMap(dir => readdirSync(path.join(root, 'assets', dir)))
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
  for (const name of ['login', 'main', 'game']) {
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
  const active = { loggedIn: true };
  const all = new Set();
  for (const state of [{}, { showLogin: true }, active, { ...active, showEntry: true },
    { ...active, showLogoutConfirm: true },
    ...['sound', 'lang', 'account'].map(tab => ({ ...active, showSettings: true, tab }))]) {
    checkControls('main', page, state).forEach(key => all.add(key));
  }
  for (const key of ['notice', 'login', 'settings', 'feedback', 'logout', 'start', 'entry',
    'register', 'forgot', 'enter', 'back', 'closeLogin', 'closeSettings', 'confirm', 'cancel']) {
    assert.ok(all.has(key), key);
  }
  for (const stage of ['logo', 'warning']) {
    assert.ok(!render('login', { stage }).some(a => a.bindtap || a.catchtap));
  }
});

test('隊員按住可取消，完成點按才移動選中標記，終結技不會切換隊員', needsWcc, (t) => {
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
  assert.equal(nodes.find(n => n['data-key'] === 'burst1').catchtap, 'onPreviewTap');
});

test('主介面依架構排列七個捷徑，另有地圖、隊列、狀態及操作區', needsWcc, (t) => {
  const page = pageFor('game', t);
  const nodes = render('game', page.data);
  const rail = nodes.filter(n => /\bshortcut\b/.test(n.class));
  assert.deepEqual(rail.map(n => n.ariaLabel),
    ['商店', '萬國行旅', '世界之門', '指南', '背包', '編隊', '角色']);
  const keys = checkControls('game', page, {});
  for (const key of ['location', 'map', 'menu', 'tasks', 'lesson', 'status', 'chat', 'stick',
    'slot1', 'slot2', 'slot3', 'slot4', 'summon', 'attack', 'sprint']) {
    assert.ok(keys.includes(key), key);
  }
});
