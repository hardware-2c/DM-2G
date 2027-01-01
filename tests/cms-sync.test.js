const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const { test } = require('node:test');
const vm = require('node:vm');

const glossary = require('../miniprogram/utils/glossary.js');
const content = require('../miniprogram/pages/lesson/content.js');
const gameData = require('../miniprogram/utils/game-data.js');

function makeWx(storageMap) {
  return {
    getStorageSync: key => storageMap.get(key),
    setStorageSync: (key, val) => storageMap.set(key, val),
    removeStorageSync: key => storageMap.delete(key)
  };
}

function loadLessonPage(t, wxObj) {
  global.wx = wxObj;
  const file = require.resolve('../miniprogram/pages/lesson/lesson.js');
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

test('預設模板以 {{term:...}} 引用專有名詞，且繁體解析結果與既有文案一致', () => {
  const f001 = content.drills.find(d => d.id === 'F001');
  assert.ok(f001);
  assert.equal(f001.title, '戰技與戰技點');
  assert.equal(f001.summary, '［戰技點］為［全隊共用］，施放［戰技］需要［消耗戰技點］，發動［普通攻擊］則可以［恢復戰技點］。');
  assert.equal(f001.mechanic, '敵方只會受到［戰技］傷害傷害，使用［戰技］擊敗敵人');
  assert.equal(f001.guides[0].text, '［戰技點］是［全隊共用］的戰鬥資源');

  const ptGlossary = {
    ...glossary.DEFAULT_GLOSSARY,
    combat_skill: { zh: '戰技', pt: 'Perícia' },
    skill_point: { zh: '戰技點', pt: 'Ponto de Perícia' },
    basic_attack: { zh: '普通攻擊', pt: 'ATQ Básico' }
  };
  const ptF001 = content.resolveDrills(content.drillTemplates, ptGlossary, 'pt').find(d => d.id === 'F001');
  assert.match(ptF001.title, /Perícia/);
  assert.match(ptF001.summary, /Ponto de Perícia/);
  assert.match(ptF001.summary, /ATQ Básico/);
  assert.doesNotMatch(ptF001.summary, /\{\{term:/);

  // 未補齊其他語系的系統名詞在各語言皆安全回退至繁體中文
  const t001En = content.resolveLessons(content.lessonTemplates, glossary.DEFAULT_GLOSSARY, 'en').find(l => l.id === 'T001');
  assert.equal(t001En.title, '智樞');
  assert.match(t001En.pages[0].text, /［命途一致］/);
});

test('小程序離線備援與 db/006 最終精簡版逐欄一致，且所有引用都有對應名詞', () => {
  const sql = readFileSync(require.resolve('../db/006_cms_final_content.sql'), 'utf8');
  const raw = sql.match(/\$cms\$([\s\S]*?)\$cms\$/)[1];
  const final = JSON.parse(raw);
  assert.deepEqual([final.glossary.length, final.lessons.length, final.drills.length], [12, 5, 1]);

  const labels = Object.fromEntries(final.glossary.map(t =>
    [t.term_key, { zh: t.label_zh, cn: t.label_cn, en: t.label_en, pt: t.label_pt }]));
  assert.deepEqual(glossary.DEFAULT_GLOSSARY, labels);
  assert.deepEqual(content.lessonTemplates, final.lessons.map(l => (
    { id: l.id, category: l.category, sortOrder: l.sort_order, title: l.title, pages: l.pages })));
  assert.deepEqual(content.drillTemplates, final.drills.map(d => ({
    id: d.id, category: d.category, sortOrder: d.sort_order, title: d.title, image: d.image,
    summary: d.summary, mechanic: d.mechanic, guides: d.guides.map(({ step, text }) => ({ step, text }))
  })));
  for (const [, key] of raw.matchAll(/\{\{term:([a-z0-9_]+)\}\}/g)) assert.ok(labels[key], `缺少名詞 ${key}`);
});

test('game-data 修改單一專有名詞時，lesson 頁即時同步更新且保留當前訓練與引導進度', (t) => {
  const store = new Map();
  const wxObj = makeWx(store);
  gameData.__resetForTests();
  const page = loadLessonPage(t, wxObj);
  page.onLoad();
  page.onShow();

  page.onSection({ currentTarget: { dataset: { key: 'training' } } });
  assert.equal(page.data.current.id, 'F001');
  page.onChallenge();
  page.onGuideTurn({ currentTarget: { dataset: { key: 'guideNext' } } });
  assert.equal(page.data.inStage, true);
  assert.equal(page.data.guideIndex, 1);

  const customGlossary = {
    ...glossary.DEFAULT_GLOSSARY,
    skill_point: { zh: '能量點', cn: '能量点', en: 'Energy Point', pt: 'Ponto de Energia' },
    combat_skill: { zh: '主動技', cn: '主动技', en: 'Active Skill', pt: 'Habilidade Ativa' },
    term_sys_001: { zh: '智樞', cn: '智枢', en: 'Core Axis', pt: 'Eixo Central' }
  };
  gameData.applyPayload({
    version: 2,
    updatedAt: '2027-01-01T00:00:00.000Z',
    lang: 'zh',
    glossaryFull: customGlossary,
    lessons: content.resolveLessons(content.lessonTemplates, customGlossary, 'zh'),
    drills: content.resolveDrills(content.drillTemplates, customGlossary, 'zh'),
    banners: [],
    events: [],
    templates: {
      lessons: content.lessonTemplates,
      drills: content.drillTemplates,
      banners: [],
      events: []
    }
  });

  // 狀態保留且名詞即時同步
  assert.equal(page.data.inStage, true);
  assert.equal(page.data.guideIndex, 1);
  assert.equal(page.data.current.id, 'F001');
  assert.equal(page.data.current.title, '主動技與能量點');
  assert.ok(page.data.summary.some(p => p.highlight && p.text === '消耗能量點'));
  assert.ok(page.data.mechanic.some(p => p.highlight && p.text === '主動技'));
  assert.ok(page.data.guideItem.parts.some(p => p.highlight && p.text === '消耗能量點'));

  // 離線切換四種語言即時重新解析
  gameData.setActiveLang('cn');
  assert.equal(page.data.current.title, '主动技與能量点');
  gameData.setActiveLang('en');
  assert.equal(page.data.current.title, 'Active Skill與Energy Point');
  gameData.setActiveLang('pt');
  assert.equal(page.data.current.title, 'Habilidade Ativa與Ponto de Energia');
  assert.equal(gameData.getSnapshot().lessons.find(l => l.id === 'T001').title, 'Eixo Central');

  // 關閉／離頁解除訂閱後不再更新
  page.onHide();
  gameData.setActiveLang('zh');
  assert.equal(page.data.current.title, 'Habilidade Ativa與Ponto de Energia');
});

test('main.js 支援四種遊戲語言並同步切換至 game-data', (t) => {
  const store = new Map();
  const wxObj = makeWx(store);
  gameData.__resetForTests();
  global.wx = wxObj;
  const file = require.resolve('../miniprogram/pages/main/main.js');
  const req = createRequire(file);
  let main;
  t.after(() => { delete global.wx; gameData.__resetForTests(); });
  vm.runInNewContext(readFileSync(file, 'utf8'), {
    Page(config) { main = config; },
    require: req,
    wx: wxObj,
    setTimeout,
    clearTimeout,
    console
  });
  main.setData = function (patch) { Object.assign(this.data, patch); };
  assert.deepEqual(Array.from(main.data.gameLangs), ['繁體中文', '简体中文', 'English', 'Português']);
  main.onGameLangChange({ detail: { value: 3 } });
  assert.equal(main.data.gameLangIndex, 3);
  assert.equal(gameData.getActiveLang(), 'pt');
  main.onUnload();
});
