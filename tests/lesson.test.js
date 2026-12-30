const assert = require('node:assert/strict');
const { test } = require('node:test');
const { existsSync } = require('node:fs');
const path = require('node:path');

function open(t, wx = {}) {
  let page;
  const file = require.resolve('../miniprogram/pages/lesson/lesson.js');
  global.Page = config => { page = config; };
  global.wx = wx;
  t.after(() => { delete global.Page; delete global.wx; delete require.cache[file]; });
  require(file);
  page.setData = patch => Object.assign(page.data, patch);
  page.onLoad();
  return page;
}

const tap = key => ({ currentTarget: { dataset: { key } } });
const input = value => ({ detail: { value } });

test('全部自動合併三類，沒有重複項目；每一頁都有圖文', t => {
  const page = open(t);
  const data = page.data;
  assert.equal(data.section, 'catalog');
  assert.deepEqual(data.tabs.map(tab => tab.name), ['全部', '戰鬥', '冒險', '系統']);
  const all = data.rows.map(r => r.id);
  const ids = [];
  for (const tab of data.tabs.slice(1)) {
    page.onTab(tap(tab.id));
    assert.ok(data.rows.length);
    for (const row of data.rows) {
      ids.push(row.id);
      page.onSelect(tap(row.id));
      assert.equal(data.current.title, row.title);
      assert.equal(data.index, 0);
      for (const slide of data.current.pages) {
        assert.ok(slide.text.trim());
        assert.ok(existsSync(path.join(__dirname, '../miniprogram', slide.image)), slide.image);
      }
    }
  }
  assert.equal(ids.length, new Set(ids).size);
  assert.deepEqual(all.sort(), ids.sort());
});

test('搜尋標題及內文、無結果清空、換分類重置；翻頁不越界且下一篇從第一頁開始', t => {
  const page = open(t);
  const data = page.data;
  assert.ok(data.current.pages.length > 1);
  page.onTurn(tap('prev'));
  assert.equal(data.index, 0);
  const first = data.slide;
  page.onTurn(tap('next'));
  assert.equal(data.index, 1);
  assert.notDeepEqual(data.slide, first);
  for (let i = 0; i < 10; i++) page.onTurn(tap('next'));
  assert.equal(data.index, data.current.pages.length - 1);
  page.onSelect(tap(data.rows[1].id));
  assert.equal(data.index, 0);
  page.onSearch(input('  搖桿  '));
  assert.ok(data.rows.some(r => r.title.includes('搖桿')));
  page.onSearch(input('黃橙'));
  assert.ok(data.current.pages.some(s => s.text.includes('黃橙')));
  page.onSearch(input('無此條目9999'));
  assert.equal(data.current, null);
  assert.equal(data.rows.length, 0);
  assert.equal(data.slide, null);
  page.onTurn(tap('next'));
  page.onTab(tap('system'));
  assert.equal(data.query, '');
  assert.equal(data.tabName, '系統');
  assert.ok(data.current);
});

test('戰術訓練三類可切換，答錯能重試，答對只記錄該項完成而不發獎', t => {
  const saved = new Map();
  const page = open(t, {
    showToast: ({ title }) => assert.equal(title, '挑戰成功'),
    getStorageSync: key => saved.get(key),
    setStorageSync: (key, value) => saved.set(key, value)
  });
  page.onSection(tap('training'));
  const data = page.data;
  assert.deepEqual(data.tabs.map(tab => tab.name), ['基礎機制', '弱點擊破與減益效果', '特殊機制']);
  for (const tab of data.tabs) {
    page.onTab(tap(tab.id));
    assert.ok(data.current && data.current.question);
    assert.equal(data.current.category, tab.id);
    assert.equal(data.slide, null);
    assert.ok(existsSync(path.join(__dirname, '../miniprogram', data.current.image)));
    page.onChallenge();
    assert.equal(data.testing, true);
    page.onAnswer(tap(data.current.answer === 'A' ? 'B' : 'A'));
    assert.equal(data.wrong, true);
    assert.ok(!data.done[data.current.id]);
    page.onAnswer(tap(data.current.answer));
    assert.equal(data.testing, false);
    assert.equal(data.done[data.current.id], true);
    page.onChallenge();
  }
  assert.equal(saved.size, 1);
  page.onSection(tap('catalog'));
  assert.equal(data.testing, false);
  assert.equal(data.tabName, '全部');
  assert.ok(data.slide);
});
