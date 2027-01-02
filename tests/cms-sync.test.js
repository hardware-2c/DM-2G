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

test('預設模板以 {{term:...}} 使用引用名詞，且繁體解析結果與既有文案一致', () => {
  const f001 = content.drills.find(d => d.id === 'F001');
  assert.ok(f001);
  assert.equal(f001.title, '戰技與戰技點');
  assert.equal(f001.summary, '［戰技點］為［全隊共用］，施放［戰技］需要［消耗戰技點］，發動［普通攻擊］則可以［恢復戰技點］。');
  assert.equal(f001.mechanic, '敵方只會受到［戰技］傷害，使用［戰技］擊敗敵人');
  assert.deepEqual(f001.rewards, []);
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
  assert.deepEqual([final.glossary.length, final.lessons.length, final.drills.length], [222, 4, 1]);

  const labels = Object.fromEntries(final.glossary.map(t =>
    [t.term_key, { zh: t.label_zh, cn: t.label_cn, en: t.label_en, pt: t.label_pt }]));
  const metas = Object.fromEntries(final.glossary.map(t => {
    const entry = { category: t.category, subCategory: t.sub_category || '', note: t.note || '' };
    if (t.category === 'item') entry.itemProps = t.item_props;
    return [t.term_key, entry];
  }));
  assert.deepEqual(glossary.DEFAULT_GLOSSARY, labels);
  assert.deepEqual(glossary.DEFAULT_GLOSSARY_META, metas);
  assert.equal(labels.term_sys_001.cn, '智枢');
  assert.equal(labels.term_sys_004.cn, '讯息');
  assert.equal(metas.item_213.subCategory, 'upgrade_material');
  assert.equal(metas.item_400006.subCategory, 'consumable');
  assert.equal(metas.item_400006.itemProps.canDirectUse, true);
  assert.equal(metas.item_201.itemProps.returnOnUse.enabled, true);
  assert.equal(metas.item_201.itemProps.returnOnUse.itemKey, 'item_11');
  assert.equal(metas.item_201.itemProps.returnOnUse.count, 60);
  assert.equal(metas.item_89004.itemProps.canUpgrade, true);
  assert.equal(metas.item_140000.subCategory, 'mission');
  assert.equal(metas.item_101.subCategory, 'valuable');
  assert.equal(metas.item_89004.subCategory, 'zaidao');
  assert.doesNotMatch(raw, /miHoYo|HoYoverse|米哈遊|米哈游|崩坏：星穹铁道|崩壞：星穹鐵道/);
  assert.deepEqual(content.lessonTemplates, final.lessons.map(l => (
    { id: l.id, category: l.category, sortOrder: l.sort_order, title: l.title, pages: l.pages })));
  assert.deepEqual(content.drillTemplates, final.drills.map(d => ({
    id: d.id, category: d.category, sortOrder: d.sort_order, title: d.title, image: d.image,
    summary: d.summary, mechanic: d.mechanic, guides: d.guides.map(({ step, text }) => ({ step, text })),
    rewards: d.rewards
  })));
  for (const [, key] of raw.matchAll(/\{\{term:([a-z0-9_]+)\}\}/g)) assert.ok(labels[key], `缺少名詞 ${key}`);
});

test('game-data 修改單一引用名詞時，lesson 頁即時同步更新且保留當前訓練與引導進度', (t) => {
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

function loadMiniPage(t, route, wxObj, extras = {}) {
  global.wx = wxObj;
  const file = require.resolve(`../miniprogram/pages/${route}/${route}.js`);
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
    setTimeout: extras.setTimeout || setTimeout,
    clearTimeout: extras.clearTimeout || clearTimeout,
    setInterval: extras.setInterval || setInterval,
    clearInterval: extras.clearInterval || clearInterval,
    console
  });
  page.setData = function (patch) { Object.assign(this.data, patch); };
  return page;
}

test('resolveUiLabel 支援顯式 {{term:...}} 引用、人手名詞完全比對，且不誤配部分字串', () => {
  const customMap = {
    lesson_catalog: { zh: '教學指南', cn: '教学指南', en: 'Guides', pt: 'Guias' },
    bag_custom: { zh: '背包', cn: '背包', en: 'Inventory', pt: 'Mochila' },
    basic_attack: { zh: '普通攻擊', cn: '普通攻击', en: 'Basic ATK', pt: 'ATQ Básico' }
  };
  assert.equal(glossary.resolveUiLabel('{{term:lesson_catalog}}', customMap, 'zh'), '教學指南');
  assert.equal(glossary.resolveUiLabel('{{term:lesson_catalog}}', customMap, 'pt'), 'Guias');
  assert.equal(glossary.resolveUiLabel('背包', customMap, 'en'), 'Inventory');
  // 「攻擊」不得誤配「普通攻擊」；未收錄名詞維持原字
  assert.equal(glossary.resolveUiLabel('攻擊', customMap, 'en'), '攻擊');
  assert.equal(glossary.resolveUiLabel('商店', customMap, 'en'), '商店');
  assert.deepEqual(
    glossary.resolveUiLabels({ a: '背包', b: '攻擊', c: '{{term:lesson_catalog}}' }, customMap, 'en'),
    { a: 'Inventory', b: '攻擊', c: 'Guides' }
  );
});

test('game / lesson / main 三頁按鈕皆即時同步人手引用名詞，離頁解除訂閱後不再更新', (t) => {
  const store = new Map();
  const wxObj = makeWx(store);
  gameData.__resetForTests();

  const game = loadMiniPage(t, 'game', wxObj);
  const lesson = loadMiniPage(t, 'lesson', wxObj);
  const main = loadMiniPage(t, 'main', wxObj);
  game.onLoad(); game.onShow();
  lesson.onLoad(); lesson.onShow();
  main.onLoad(); main.onShow();

  const customGlossary = {
    ...glossary.DEFAULT_GLOSSARY,
    lesson_catalog: { zh: '冒險手冊', cn: '冒险手册', en: 'Manual', pt: 'Manual PT' },
    tactical_training: { zh: '實戰演練', cn: '实战演练', en: 'Drills', pt: 'Treinos' },
    custom_bag: { zh: '背包', cn: '背包', en: 'Inventory', pt: 'Mochila' },
    custom_notice: { zh: '公告', cn: '公告', en: 'News', pt: 'Avisos' },
    custom_sound: { zh: '聲音', cn: '声音', en: 'Audio', pt: 'Áudio' }
  };

  gameData.applyPayload({
    version: 29,
    updatedAt: '2027-01-01T14:00:00.000Z',
    lang: 'zh',
    glossaryFull: customGlossary,
    lessons: content.resolveLessons(content.lessonTemplates, customGlossary, 'zh'),
    drills: content.resolveDrills(content.drillTemplates, customGlossary, 'zh'),
    banners: [],
    events: [],
    templates: { lessons: content.lessonTemplates, drills: content.drillTemplates, banners: [], events: [] }
  });

  assert.equal(game.data.mapTools.find(i => i.id === 'lesson').label, '冒險手冊');
  assert.equal(game.data.shortcuts.find(i => i.id === 'bag').label, '背包');
  assert.equal(lesson.data.sectionName, '冒險手冊');
  assert.equal(lesson.data.sections.find(s => s.id === 'training').name, '實戰演練');
  assert.equal(lesson.data.trainingLabel, '實戰演練');
  assert.equal(main.data.uiLabels.notice, '公告');
  assert.equal(main.data.tabLabel, '聲音');

  gameData.setActiveLang('en');
  assert.equal(game.data.mapTools.find(i => i.id === 'lesson').label, 'Manual');
  assert.equal(game.data.shortcuts.find(i => i.id === 'bag').label, 'Inventory');
  assert.equal(game.data.uiLabels.attack, '攻擊');
  assert.equal(lesson.data.sectionName, 'Manual');
  assert.equal(lesson.data.sections.find(s => s.id === 'training').name, 'Drills');
  assert.equal(main.data.uiLabels.notice, 'News');
  assert.equal(main.data.tabLabel, 'Audio');
  main.onTabTap({ currentTarget: { dataset: { key: 'sound' } } });
  assert.equal(main.data.tabLabel, 'Audio');

  game.onHide();
  lesson.onHide();
  main.onHide();
  gameData.setActiveLang('pt');
  assert.equal(game.data.shortcuts.find(i => i.id === 'bag').label, 'Inventory');
  assert.equal(lesson.data.sectionName, 'Manual');
  assert.equal(main.data.uiLabels.notice, 'News');
});

test('game 頁即時延遲 ms 探測：依 RTT 切換訊號格、斷網立即回 — ms、離頁清計時器並忽略遲到回應', async (t) => {
  const flushMicro = () => new Promise(r => setImmediate(r));
  const store = new Map();

  // 無 wx.request 環境保持 idle / — ms / 0 格
  gameData.__resetForTests();
  const offlineEnvGame = loadMiniPage(t, 'game', makeWx(store));
  offlineEnvGame.onLoad();
  offlineEnvGame.onShow();
  assert.equal(offlineEnvGame.data.latencyText, '— ms');
  assert.equal(offlineEnvGame.data.signalLevel, 'idle');
  assert.equal(offlineEnvGame.data.signalBars, 0);
  offlineEnvGame.onUnload();

  // 有 wx.request 環境：模擬 RTT 與斷網 / 復網 / 離頁
  const realDateNow = Date.now;
  let fakeNow = 1798810000000;
  Date.now = () => fakeNow;
  t.after(() => { Date.now = realDateNow; });

  const requestedUrls = [];
  const pendingRequests = [];
  const activeTimers = new Set();
  let timerSeq = 1;
  let netCallback = null;
  let offCalls = 0;

  const wxObj = {
    ...makeWx(store),
    onNetworkStatusChange(cb) { netCallback = cb; },
    offNetworkStatusChange(cb) {
      offCalls += 1;
      if (cb === netCallback) netCallback = null;
    },
    request(opts) {
      requestedUrls.push(opts.url);
      if (opts.url.includes('/api/game-data')) {
        opts.fail();
        return;
      }
      pendingRequests.push(opts);
    }
  };

  gameData.__resetForTests();
  const game = loadMiniPage(t, 'game', wxObj, {
    setTimeout(fn) {
      const id = timerSeq++;
      activeTimers.add({ id, fn });
      return id;
    },
    clearTimeout(id) {
      for (const item of activeTimers) {
        if (item.id === id) activeTimers.delete(item);
      }
    }
  });

  game.onLoad();
  game.onShow();
  assert.equal(pendingRequests.length, 1);
  assert.match(pendingRequests[0].url, /^https:\/\/dm-2g-git-develop-rimuru0417tempest-9362\.vercel\.app\/api\/health\?ping=1&t=\d+$/);

  // 45 ms -> good / 3 格
  fakeNow += 45;
  pendingRequests.shift().success({ statusCode: 200, data: { ok: true, mode: 'ping' } });
  await flushMicro();
  assert.equal(game.data.latencyText, '45 ms');
  assert.equal(game.data.signalLevel, 'good');
  assert.equal(game.data.signalBars, 3);
  assert.equal(activeTimers.size, 1);

  // 模擬定時觸發 -> 180 ms -> fair / 2 格
  const t1 = Array.from(activeTimers)[0];
  activeTimers.delete(t1);
  t1.fn();
  fakeNow += 180;
  pendingRequests.shift().success({ statusCode: 200, data: { ok: true, mode: 'ping' } });
  await flushMicro();
  assert.equal(game.data.latencyText, '180 ms');
  assert.equal(game.data.signalLevel, 'fair');
  assert.equal(game.data.signalBars, 2);

  // 模擬定時觸發 -> 350 ms -> poor / 1 格
  const t2 = Array.from(activeTimers)[0];
  activeTimers.delete(t2);
  t2.fn();
  fakeNow += 350;
  pendingRequests.shift().success({ statusCode: 200, data: { ok: true, mode: 'ping' } });
  await flushMicro();
  assert.equal(game.data.latencyText, '350 ms');
  assert.equal(game.data.signalLevel, 'poor');
  assert.equal(game.data.signalBars, 1);

  // 模擬 503 失敗 -> 立即清除舊數值顯示 — ms / offline / 0 格
  const t3 = Array.from(activeTimers)[0];
  activeTimers.delete(t3);
  t3.fn();
  pendingRequests.shift().success({ statusCode: 503, data: { ok: false } });
  await flushMicro();
  assert.equal(game.data.latencyText, '— ms');
  assert.equal(game.data.signalLevel, 'offline');
  assert.equal(game.data.signalBars, 0);

  // 復網觸發重測，期間斷網 -> 遲到回應須被丟棄
  netCallback({ isConnected: true });
  const staleReq = pendingRequests.shift();
  netCallback({ isConnected: false });
  assert.equal(game.data.latencyText, '— ms');
  assert.equal(game.data.signalLevel, 'offline');
  fakeNow += 20;
  staleReq.success({ statusCode: 200, data: { ok: true, mode: 'ping' } });
  await flushMicro();
  assert.equal(game.data.latencyText, '— ms');
  assert.equal(game.data.signalLevel, 'offline');

  // 復網新探測後離頁 -> 清計時器、解除監聽並忽略遲到回應
  netCallback({ isConnected: true });
  const leaveReq = pendingRequests.shift();
  game.onHide();
  assert.equal(activeTimers.size, 0);
  assert.equal(offCalls, 1);
  fakeNow += 30;
  leaveReq.success({ statusCode: 200, data: { ok: true, mode: 'ping' } });
  await flushMicro();
  assert.equal(game.data.latencyText, '— ms');
});

test('syncGameData 帶 _t 防快取，嚴格採用伺服器資料（空陣列、空獎勵與已刪除名詞不回滲）', async (t) => {
  const store = new Map();
  const urls = [];
  const serverPayload = {
    version: 37,
    updatedAt: '2027-01-01T13:47:07.967Z',
    lang: 'zh',
    glossaryFull: {
      combat_skill: { zh: '戰技', cn: '战技', en: '', pt: '' },
      skill_point: { zh: '戰技點', cn: '战技点', en: '', pt: '' },
      basic_attack: { zh: '普通攻擊', cn: '普通攻击', en: '', pt: '' }
    },
    lessons: [],
    drills: [
      {
        id: 'F001',
        category: 'basic',
        sortOrder: 1,
        title: '戰技與戰技點',
        image: '/assets/lesson/points.jpg',
        summary: '［戰技點］說明',
        mechanic: '敵方只會受到［戰技］傷害',
        guides: [{ step: 1, text: '引導 1' }],
        rewards: []
      }
    ],
    banners: [],
    events: [],
    templates: {
      lessons: [],
      drills: [
        {
          id: 'F001',
          category: 'basic',
          sortOrder: 1,
          title: { zh: '{{term:combat_skill}}與{{term:skill_point}}', cn: '', en: '', pt: '' },
          image: '/assets/lesson/points.jpg',
          summary: { zh: '［{{term:skill_point}}］說明', cn: '', en: '', pt: '' },
          mechanic: { zh: '敵方只會受到［{{term:combat_skill}}］傷害', cn: '', en: '', pt: '' },
          guides: [{ step: 1, text: { zh: '引導 1', cn: '', en: '', pt: '' } }],
          rewards: []
        }
      ],
      banners: [],
      events: []
    }
  };
  const wxObj = {
    ...makeWx(store),
    request(opts) {
      urls.push(opts.url);
      opts.success({ statusCode: 200, data: serverPayload });
    }
  };
  gameData.__resetForTests();
  const page = loadLessonPage(t, wxObj);
  page.onLoad();
  await gameData.syncGameData('zh');
  page.applyGameData();

  assert.match(urls[0], /\/api\/game-data\?lang=zh&_t=\d+$/);
  assert.equal(gameData.getGlossaryMap().break_effect, undefined, '已刪除名詞不得從 DEFAULT_GLOSSARY 回滲');
  assert.equal(page.data.rows.length, 0, '伺服器回傳空陣列不可退回離線預設教學');
  assert.equal(page.data.current, null);

  page.onSection({ currentTarget: { dataset: { key: 'training' } } });
  assert.equal(page.data.current.id, 'F001');
  assert.deepEqual(page.data.rewards, [], '伺服器空 rewards 不可被寫死獎勵覆蓋');
  page.onUnload();
});

test('startLiveSync 駐留期間定期輪詢、相同內容不重複通知，離頁徹底停止', async (t) => {
  const flushMicro = () => new Promise(r => setImmediate(r));
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const store = new Map();
  let version = 30;
  let notifyCount = 0;
  const reqUrls = [];
  const makePayload = (v, titleZh) => ({
    version: v,
    updatedAt: `2027-01-01T14:00:0${v}.000Z`,
    lang: 'zh',
    glossaryFull: {
      term_sys_001: { zh: titleZh, cn: '', en: '', pt: '' }
    },
    lessons: [{ id: 'T001', category: 'system', sortOrder: 1, title: titleZh, pages: [] }],
    drills: [],
    banners: [],
    events: [],
    templates: {
      lessons: [{ id: 'T001', category: 'system', sortOrder: 1, title: { zh: '{{term:term_sys_001}}', cn: '', en: '', pt: '' }, pages: [] }],
      drills: [],
      banners: [],
      events: []
    }
  });
  let currentPayload = makePayload(version, '智樞');
  const wxObj = {
    ...makeWx(store),
    request(opts) {
      reqUrls.push(opts.url);
      opts.success({ statusCode: 200, data: currentPayload });
    }
  };
  gameData.__resetForTests();
  const unsub = gameData.subscribe(() => { notifyCount += 1; });
  t.after(() => unsub());

  const page = loadLessonPage(t, wxObj);
  page.onLoad();
  page.onShow();
  await flushMicro();
  assert.equal(reqUrls.length, 1);
  assert.equal(notifyCount, 1);
  assert.equal(page.data.current.title, '智樞');

  // 相同內容再次輪詢 -> 不重複通知
  t.mock.timers.tick(gameData.LIVE_SYNC_INTERVAL_MS);
  await flushMicro();
  assert.equal(reqUrls.length, 2);
  assert.equal(notifyCount, 1);

  // 伺服器內容更新 -> 下一輪自動同步至畫面
  version = 31;
  currentPayload = makePayload(version, '星核樞紐');
  t.mock.timers.tick(gameData.LIVE_SYNC_INTERVAL_MS);
  await flushMicro();
  assert.equal(reqUrls.length, 3);
  assert.equal(notifyCount, 2);
  assert.equal(page.data.current.title, '星核樞紐');

  // 離頁後不再發送輪詢請求
  page.onHide();
  t.mock.timers.tick(gameData.LIVE_SYNC_INTERVAL_MS * 3);
  await flushMicro();
  assert.equal(reqUrls.length, 3);
});

test('lesson.js onShow 透過 /api/me 同步最新 UID 與伺服器 trainingDone 進度', async (t) => {
  const flushMicro = () => new Promise(r => setImmediate(r));
  const store = new Map();
  store.set('dm2g_session', {
    token: 'tok_sync',
    user: { uid: '800000001', username: 'Rimuru', accountType: 'normal', server: 'Asia', serverLocked: true, userData: { trainingDone: {} } }
  });
  const seenPaths = [];
  const wxObj = {
    ...makeWx(store),
    request(opts) {
      const u = new URL(opts.url);
      seenPaths.push(u.pathname);
      if (u.pathname === '/api/me') {
        assert.ok(u.searchParams.get('_t'), '/api/me 應帶 _t 防快取');
        opts.success({
          statusCode: 200,
          data: {
            user: {
              uid: '800000001',
              username: 'Rimuru',
              accountType: 'normal',
              server: 'Asia',
              serverLocked: true,
              userData: { trainingDone: { F001: true } }
            }
          }
        });
        return;
      }
      opts.fail();
    }
  };
  gameData.__resetForTests();
  const page = loadLessonPage(t, wxObj);
  page.onLoad();
  page.onShow();
  await flushMicro();
  assert.ok(seenPaths.includes('/api/me'));
  assert.equal(page.data.uid, '800000001');
  assert.equal(page.data.done.F001, true);
  page.onHide();
});
