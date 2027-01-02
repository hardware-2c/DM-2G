const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { existsSync, readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const glossary = require('../miniprogram/utils/glossary.js');
const gameData = require('../miniprogram/utils/game-data.js');
const bagItems = require('../miniprogram/pages/bag/items.js');

const root = path.join(__dirname, '../miniprogram');
const compiler = process.env.WCC || '/Applications/wechatwebdevtools.app/Contents/Resources/app.asar.unpacked/node_modules/wcc-exec/wcc';
const needsWcc = { skip: !existsSync(compiler) && '需微信開發者工具的編譯器或設定 WCC 環境變數' };

function makeWx(store) {
  return {
    getStorageSync: key => store.get(key),
    setStorageSync: (key, val) => store.set(key, val),
    removeStorageSync: key => store.delete(key),
    showToast: () => {}
  };
}

function loadBagPage(t, wxObj) {
  global.wx = wxObj;
  const file = require.resolve('../miniprogram/pages/bag/bag.js');
  const req = createRequire(file);
  let page;
  t.after(() => {
    delete global.wx;
    gameData.__resetForTests();
  });
  vm.runInNewContext(readFileSync(file, 'utf8'), {
    Page(config) { page = config; },
    require: req,
    wx: wxObj,
    setTimeout,
    clearTimeout,
    console
  });
  page.setData = function (patch) { Object.assign(this.data, patch); };
  return page;
}

test('背包頁依序顯示 7 個道具細分，不包含左下角鈴鐺／隨寵分頁', () => {
  assert.deepEqual(
    bagItems.BAG_TABS.map(t => t.id),
    ['upgrade_material', 'zhishu', 'zaidao', 'other_material', 'consumable', 'mission', 'valuable']
  );
  assert.equal(bagItems.BAG_TABS.length, 7);
  for (const t of bagItems.BAG_TABS) {
    assert.doesNotMatch(t.id + t.label + t.icon, /bell|pet|隨寵|鈴鐺/i);
  }
  const wxml = readFileSync(path.join(root, 'pages/bag/bag.wxml'), 'utf8');
  assert.doesNotMatch(wxml, /隨寵|bell\.png|pet\.png/i);
  assert.doesNotMatch(wxml, /miHoYo|HoYoverse|米哈遊|崩坏：星穹铁道|崩壞：星穹鐵道/);
});

test('背包切換分頁、篩選、排序、收藏與未開放按鈕提示皆正常', (t) => {
  const store = new Map();
  const toasts = [];
  const redirects = [];
  const wxObj = {
    ...makeWx(store),
    showToast: ({ title }) => toasts.push(title),
    redirectTo: (opts) => redirects.push(opts.url),
    navigateBack: () => assert.fail('遊戲內切頁不可使用 navigateBack 滑動返回')
  };
  gameData.__resetForTests();
  const page = loadBagPage(t, wxObj);
  page.onLoad();
  page.onShow();

  // 預設在養成素材分頁
  assert.equal(page.data.activeTabId, 'upgrade_material');
  assert.equal(page.data.items.length, 24);
  assert.ok(page.data.selected);

  // 切換至智樞（目前 0 筆）與載道（4 筆位面飾品，預設可升級）
  page.onTabTap({ currentTarget: { dataset: { key: 'zhishu' } } });
  assert.equal(page.data.activeTabMode, 'equipment');
  assert.equal(page.data.items.length, 0);
  assert.equal(page.data.selected, null);

  page.onTabTap({ currentTarget: { dataset: { key: 'zaidao' } } });
  assert.equal(page.data.items.length, 4);
  assert.equal(page.data.items[0].rarity, 5);
  assert.equal(page.data.selected.itemProps.canUpgrade, true);
  assert.ok(page.data.selected.propTags.some(tag => tag.text === '可升級'));
  page.onSortOrderToggle();
  assert.equal(page.data.items[0].rarity, 2);

  // 貴重物中的燃料預設可直接使用並返還開拓力 ×60
  page.onTabTap({ currentTarget: { dataset: { key: 'valuable' } } });
  const fuel = page.data.items.find(it => it.id === '201');
  assert.ok(fuel);
  assert.equal(fuel.itemProps.canDirectUse, true);
  assert.ok(fuel.propTags.some(tag => tag.text === '可直接使用'));
  assert.ok(fuel.propTags.some(tag => tag.text === '使用後返還 開拓力 ×60'));

  // 切換至消耗品並測試收藏＋篩選＋排序循環
  page.onTabTap({ currentTarget: { dataset: { key: 'consumable' } } });
  assert.equal(page.data.items.length, 131);
  assert.equal(page.data.canFilter, true);

  const snack = page.data.items.find(it => it.id === '400006');
  assert.ok(snack);
  page.onSelectItem({ currentTarget: { dataset: { id: '400006' } } });
  assert.equal(page.data.selected.name, '奇巧零食');
  page.onFavoriteTap();
  assert.equal(page.data.selected.favorite, true);
  assert.equal(store.get('dm2g_bag_favorites')['400006'], true);

  page.onFilterToggle();
  assert.equal(page.data.showFilterBar, true);
  page.onFilterSelect({ currentTarget: { dataset: { value: 'favorite' } } });
  assert.deepEqual(page.data.items.map(it => it.id), ['400006']);

  page.onFilterSelect({ currentTarget: { dataset: { value: 'formula' } } });
  assert.equal(page.data.items.length, 50);

  page.onSortCycle();
  assert.equal(page.data.sortBy, 'rarity');
  page.onSortCycle();
  assert.equal(page.data.sortBy, 'name');

  // 誠實提示未開放功能與無滑動返回
  page.onActionTap({ currentTarget: { dataset: { label: '使用' } } });
  page.onCurrencyAddTap();
  page.onClose();
  page.onClose();
  assert.equal(toasts[0], '使用尚未開放');
  assert.match(toasts[1], /尚未開放$/);
  assert.deepEqual(redirects, ['/pages/game/game']);

  page.onHide();
});

test('背包即時同步：修改名稱／細分／屬性、新增與刪除道具引用名詞皆立即反映', (t) => {
  const store = new Map();
  gameData.__resetForTests();
  const page = loadBagPage(t, makeWx(store));
  page.onLoad();
  page.onShow();

  const customGlossary = {
    ...glossary.DEFAULT_GLOSSARY,
    term_sys_001: { zh: '核心智樞', cn: '核心智枢', en: '', pt: '' },
    item_11: { zh: '星能值', cn: '星能值', en: '', pt: '' },
    item_213: { zh: '進階旅者指南', cn: '进阶旅者指南', en: '', pt: '' },
    item_custom_01: { zh: '測試新智樞', cn: '测试新智枢', en: '', pt: '' }
  };
  delete customGlossary.item_211;

  const customMeta = {
    ...glossary.DEFAULT_GLOSSARY_META,
    item_212: { category: 'item', subCategory: 'other_material', note: '移至其他素材' },
    item_213: {
      category: 'item',
      subCategory: 'upgrade_material',
      note: '已開放使用並返還星能值',
      itemProps: {
        canDirectUse: true,
        canUpgrade: true,
        returnOnUse: { enabled: true, itemKey: 'item_11', itemLabel: '', count: 25 }
      }
    },
    item_custom_01: {
      category: 'item',
      subCategory: 'zhishu',
      note: '由後台動態新增',
      itemProps: {
        canDirectUse: false,
        canUpgrade: true,
        returnOnUse: { enabled: false, itemKey: '', itemLabel: '', count: 0 }
      }
    }
  };
  delete customMeta.item_211;

  gameData.applyPayload({
    version: 1,
    updatedAt: '2027-01-02T00:00:00.000Z',
    lang: 'zh',
    glossaryFull: customGlossary,
    glossaryMeta: customMeta,
    lessons: [],
    drills: [],
    banners: [],
    events: []
  });

  // 養成素材中：item_211 已刪除、item_212 已移出、item_213 名稱與屬性即時更新（且返還名詞隨 item_11 解析）
  assert.equal(page.data.items.find(it => it.id === '211'), undefined);
  assert.equal(page.data.items.find(it => it.id === '212'), undefined);
  const updated213 = page.data.items.find(it => it.id === '213');
  assert.equal(updated213.name, '進階旅者指南');
  assert.deepEqual(
    updated213.propTags.map(tag => tag.text),
    ['可直接使用', '可升級', '使用後返還 星能值 ×25']
  );

  // 智樞分頁名稱隨 term_sys_001 更新，且出現動態新增的 item_custom_01
  page.onTabTap({ currentTarget: { dataset: { key: 'zhishu' } } });
  assert.equal(page.data.activeTabName, '核心智樞');
  assert.deepEqual(page.data.items.map(it => it.name), ['測試新智樞']);
  assert.equal(page.data.items[0].itemProps.canUpgrade, true);

  // 其他素材分頁收到被移動過來的 item_212
  page.onTabTap({ currentTarget: { dataset: { key: 'other_material' } } });
  assert.ok(page.data.items.find(it => it.id === '212'));
});

test('pages/bag/bag.wxml 可通過微信 wcc 編譯並正確渲染', needsWcc, (t) => {
  const file = './pages/bag/bag.wxml';
  const ctx = { window: {}, console };
  const output = execFileSync(compiler, ['-d', file], { cwd: root, encoding: 'utf8' });
  vm.runInNewContext(output, ctx);
  const renderFn = ctx.$gwx(file);
  const page = loadBagPage(t, makeWx(new Map()));
  page.onLoad();
  const tree = renderFn(page.data);
  const serialized = JSON.stringify(tree);
  assert.match(serialized, /養成素材/);
  assert.match(serialized, /UID: —/);
  assert.doesNotMatch(serialized, /\{\{term:/);
});
