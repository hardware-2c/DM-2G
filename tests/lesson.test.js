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
    if (!data.rows.length) assert.equal(data.current, null);
    for (const row of data.rows) {
      ids.push(row.id);
      page.onSelect(tap(row.id));
      assert.equal(data.current.title, row.title);
      assert.equal(data.index, 0);
      for (const slide of data.current.pages) {
        assert.ok(slide.text.trim());
        if (slide.image) {
          assert.ok(existsSync(path.join(__dirname, '../miniprogram', slide.image)), slide.image);
        }
      }
    }
  }
  assert.equal(ids.length, new Set(ids).size);
  assert.deepEqual(all.sort(), ids.sort());
});

test('搜尋標題及內文、無結果清空、換分類重置；下一頁接續下一條，上一頁留在當前篇', t => {
  const page = open(t);
  const data = page.data;
  assert.equal(data.current.id, 'points');
  assert.ok(data.current.pages.length > 1);
  assert.equal(data.hasNext, true);
  page.onTurn(tap('prev'));
  assert.equal(data.index, 0);
  const first = data.slide;
  page.onTurn(tap('next'));
  assert.equal(data.current.id, 'points');
  assert.equal(data.index, 1);
  assert.equal(data.hasNext, true);
  assert.notDeepEqual(data.slide, first);
  page.onTurn(tap('next'));
  assert.equal(data.current.id, data.rows[1].id);
  assert.equal(data.index, 0);
  assert.equal(data.hasNext, true);
  page.onTurn(tap('prev'));
  assert.equal(data.current.id, data.rows[1].id);
  assert.equal(data.index, 0);
  page.onTurn(tap('next'));
  assert.equal(data.current.id, data.rows[2].id);
  assert.equal(data.index, 0);
  for (let i = 0; i < 24; i++) page.onTurn(tap('next'));
  const lastRow = data.rows[data.rows.length - 1];
  assert.equal(data.current.id, lastRow.id);
  const lastPageCount = data.current.pages.length;
  assert.equal(data.index, lastPageCount - 1);
  assert.equal(data.hasNext, false);
  page.onSelect(tap(lastRow.id));
  assert.equal(data.hasNext, lastPageCount > 1);
  page.onSelect(tap(data.rows[1].id));
  assert.equal(data.index, 0);
  assert.equal(data.hasNext, true);

  // 分類頁內只接續同分類條目，不會跨到下一個分類。
  page.onTab(tap('battle'));
  assert.equal(data.current.id, 'points');
  page.onTurn(tap('next'));
  assert.equal(data.index, 1);
  assert.equal(data.hasNext, false);
  page.onTurn(tap('next'));
  assert.equal(data.current.id, 'points');
  assert.equal(data.index, 1);
  page.onTab(tap('adventure'));
  assert.deepEqual(data.rows, []);
  assert.equal(data.current, null);
  assert.equal(data.hasNext, false);

  page.onTab(tap('all'));
  page.onSearch(input('  快速檢索  '));
  assert.deepEqual(data.rows.map(r => r.id), ['T002']);
  assert.equal(data.hasNext, false);
  const onlyId = data.current.id;
  page.onTurn(tap('next'));
  assert.equal(data.current.id, onlyId);
  page.onSearch(input('一般情況下'));
  assert.ok(data.current.pages.some(s => s.text.includes('一般情況下')));
  page.onSearch(input('命途一致'));
  assert.equal(data.current.id, 'T001');
  page.onSearch(input('無此條目9999'));
  assert.equal(data.current, null);
  assert.equal(data.rows.length, 0);
  assert.equal(data.slide, null);
  page.onTurn(tap('next'));
  page.onTab(tap('system'));
  assert.equal(data.query, '');
  assert.equal(data.tabName, '系統');
  assert.ok(data.current);
  page.onSelect(tap('T004'));
  assert.equal(data.current.pages.length, 4);
  page.onTurn(tap('next'));
  assert.ok(data.slideParts.some(p => p.text.includes('【命路歧途】') && !p.highlight));
  page.onSelect(tap('T001'));
  assert.ok(data.slideParts.some(p => p.text === '命途一致' && p.highlight));
});

test('［］解析將重點標記為橙色段落，保留【】原文與未閉合括號', () => {
  const { parseRichText } = require('../miniprogram/pages/lesson/content.js');
  assert.deepEqual(parseRichText('［戰技點］是［全隊共用］的戰鬥資源'), [
    { id: 0, text: '戰技點', highlight: true },
    { id: 1, text: '是', highlight: false },
    { id: 2, text: '全隊共用', highlight: true },
    { id: 3, text: '的戰鬥資源', highlight: false }
  ]);
  assert.deepEqual(parseRichText('在【命路歧途】內查看［重點］'), [
    { id: 0, text: '在【命路歧途】內查看', highlight: false },
    { id: 1, text: '重點', highlight: true }
  ]);
  assert.deepEqual(parseRichText('［甲］［乙］'), [
    { id: 0, text: '甲', highlight: true },
    { id: 1, text: '乙', highlight: true }
  ]);
  assert.deepEqual(parseRichText('前段［未閉合文字'), [
    { id: 0, text: '前段［未閉合文字', highlight: false }
  ]);
  assert.deepEqual(parseRichText(''), []);
  assert.deepEqual(parseRichText(null), []);
});

test('戰術訓練改為專屬機制與戰鬥引導，不保留選擇題且不偽造通關', t => {
  let storageWrites = 0;
  const saved = new Map();
  const page = open(t, {
    showToast: () => assert.fail('未接入戰鬥前不應跳出挑戰成功'),
    getStorageSync: key => saved.get(key),
    setStorageSync: () => { storageWrites += 1; }
  });
  assert.equal(page.onAnswer, undefined);
  page.onSection(tap('training'));
  const data = page.data;
  assert.deepEqual(data.tabs.map(tab => tab.name), ['基礎機制', '弱點擊破與減益效果', '特殊機制']);

  // F001（戰技與戰技點）已同步最新填寫表內容
  const f001 = data.current;
  assert.equal(f001.id, 'F001');
  assert.equal(f001.title, '戰技與戰技點');
  assert.match(f001.summary, /［全隊共用］/);
  assert.match(f001.mechanic, /［戰技］/);
  assert.equal(f001.guides.length, 3);
  assert.match(f001.guides[2].text, /［目標提示］/);

  for (const tab of data.tabs) {
    page.onTab(tap(tab.id));
    if (!data.rows.length) {
      assert.equal(data.current, null);
      page.onChallenge();
      assert.equal(data.inStage, false);
    }
    for (const row of data.rows) {
      page.onSelect(tap(row.id));
      const item = data.current;
      assert.equal(item.category, tab.id);
      assert.equal(data.slide, null);
      assert.equal(data.inStage, false);
      assert.equal(data.guideIndex, 0);
      assert.ok(item.summary && item.mechanic && Array.isArray(item.guides) && item.guides.length > 0);
      for (const oldField of ['question', 'A', 'B', 'answer']) {
        assert.equal(item[oldField], undefined, `${item.id} 不應殘留 ${oldField}`);
      }
      assert.ok(item.guides.every(g => typeof g.text === 'string' && g.text.trim() && g.text !== item.summary));
      assert.ok(existsSync(path.join(__dirname, '../miniprogram', item.image)));
      assert.ok(data.summary.some(p => p.highlight) && data.summary.some(p => !p.highlight));
      assert.ok(data.mechanic.some(p => p.highlight));

      page.onChallenge();
      assert.equal(data.inStage, true);
      assert.equal(data.guideIndex, 0);
      page.onGuideTurn(tap('guidePrev'));
      assert.equal(data.guideIndex, 0);
      if (item.guides.length > 1) {
        page.onGuideTurn(tap('guideNext'));
        assert.equal(data.guideIndex, 1);
        assert.deepEqual(data.guideItem, data.guides[1]);
      }
      for (let i = 0; i < 10; i++) page.onGuideTurn(tap('guideNext'));
      assert.equal(data.guideIndex, item.guides.length - 1);
      page.onGuideTurn(tap('guidePrev'));
      assert.equal(data.guideIndex, Math.max(0, item.guides.length - 2));
      assert.ok(!data.done[item.id]);
    }
  }

  // 切換條目／分類／模式皆會重置關卡預覽與引導索引
  page.onTab(tap('basic'));
  page.onChallenge();
  page.onGuideTurn(tap('guideNext'));
  assert.equal(data.inStage, true);
  assert.equal(data.guideIndex, 1);
  page.onSelect(tap(data.rows[0].id));
  assert.equal(data.inStage, false);
  assert.equal(data.guideIndex, 0);
  page.onChallenge();
  page.onTab(tap('break'));
  assert.equal(data.inStage, false);
  assert.equal(data.guideIndex, 0);
  page.onChallenge();
  page.onSection(tap('catalog'));
  assert.equal(data.inStage, false);
  assert.equal(data.guideIndex, 0);
  assert.equal(data.tabName, '全部');
  assert.ok(data.slide);
  assert.equal(storageWrites, 0);
});
