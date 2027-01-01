const { DEFAULT_GLOSSARY, resolveLocalized } = require('../../utils/glossary.js');

// 依 DM-2G 現有操作及規格編寫的預設模板（離線備援，與 db/006_cms_final_content.sql 一致）。正式內容由 /admin 後台與 /api/game-data 動態同步。
const catalog = [
  { id: 'all', name: '全部' },
  { id: 'battle', name: '戰鬥' },
  { id: 'adventure', name: '冒險' },
  { id: 'system', name: '系統' }
];

const lessonTemplates = [
  {
    id: 'points', category: 'battle', sortOrder: 1,
    title: { zh: '{{term:skill_point}}', cn: '', en: '', pt: '' },
    pages: [
      { image: '/assets/lesson/points.jpg', text: { zh: '{{term:skill_point}}由全隊共用。戰鬥開始時有 3 點，最多可累積至 5 點。', cn: '', en: '', pt: '' } },
      { image: '/assets/lesson/gain.jpg', text: { zh: '一般情況下，普攻恢復 1 點，{{term:combat_skill}}消耗 1 點。若下一位隊員需要使用{{term:combat_skill}}，可以先用普攻留下{{term:skill_point}}。', cn: '', en: '', pt: '' } }
    ]
  },
  {
    id: 'T001', category: 'system', sortOrder: 8,
    title: { zh: '{{term:term_sys_001}}', cn: '', en: '', pt: '' },
    pages: [
      { image: '', text: { zh: '使用後可以提升各項能力。當{{term:term_sys_001}}與使用者的［{{term:term_sys_002}}一致］時，會覺醒額外的力量⋯⋯', cn: '', en: '', pt: '' } }
    ]
  },
  {
    id: 'T002', category: 'system', sortOrder: 9,
    title: { zh: '{{term:term_sys_003}}', cn: '', en: '', pt: '' },
    pages: [
      { image: '', text: { zh: '在探索的過程中，會遇到各式各樣的玩法。這些玩法會收錄在［{{term:term_sys_003}}］中，以供快速檢索和體驗。', cn: '', en: '', pt: '' } }
    ]
  },
  {
    id: 'T003', category: 'system', sortOrder: 10,
    title: { zh: '{{term:term_sys_004}}', cn: '', en: '', pt: '' },
    pages: [
      { image: '', text: { zh: '探索中結交的夥伴，可以透過［{{term:term_sys_004}}］一同分享各種見聞和趣事。', cn: '', en: '', pt: '' } },
      { image: '', text: { zh: '點選夥伴的名字即可查看{{term:term_sys_004}}。', cn: '', en: '', pt: '' } }
    ]
  },
  {
    id: 'T004', category: 'system', sortOrder: 11,
    title: { zh: '{{term:term_sys_005}}', cn: '', en: '', pt: '' },
    pages: [
      { image: '', text: { zh: '隨着故事進行，你將有機會以其他角色視覺繼續推進故事。首次進入對應視覺時，隊伍首位將自動切換為對應視覺角色。', cn: '', en: '', pt: '' } },
      { image: '', text: { zh: '在【{{term:term_sys_006}}】頁面下，你可以查看目前正在進行的任務或已完成的任務分別屬於哪一角色視角。', cn: '', en: '', pt: '' } },
      { image: '', text: { zh: '若需要切換視角繼續推進故事，請點選此處以進入【{{term:term_sys_005}}】。', cn: '', en: '', pt: '' } },
      { image: '', text: { zh: '在命', cn: '', en: '', pt: '' } }
    ]
  }
];

const training = [
  { id: 'basic', name: '基礎機制' },
  { id: 'break', name: '弱點擊破與減益效果' },
  { id: 'special', name: '特殊機制' }
];

// 將［］框住的文字標記為橙色重點，其餘維持一般色；保留【】原文與未閉合括號。
function parseRichText(text) {
  if (typeof text !== 'string' || !text) return [];
  const parts = [];
  const pattern = /［([^［］]+)］/g;
  let lastIndex = 0;
  let id = 0;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ id: id++, text: text.slice(lastIndex, match.index), highlight: false });
    }
    parts.push({ id: id++, text: match[1], highlight: true });
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) {
    parts.push({ id: id++, text: text.slice(lastIndex), highlight: false });
  }
  return parts;
}

// 戰術訓練關卡模板：F001 已匯入最新內容並以 {{term:...}} 引用專有名詞。
const drillTemplates = [
  {
    id: 'F001', category: 'basic', sortOrder: 1,
    title: { zh: '{{term:combat_skill}}與{{term:skill_point}}', cn: '', en: '', pt: '' },
    image: '/assets/lesson/points.jpg',
    summary: { zh: '［{{term:skill_point}}］為［全隊共用］，施放［{{term:combat_skill}}］需要［消耗{{term:skill_point}}］，發動［{{term:basic_attack}}］則可以［恢復{{term:skill_point}}］。', cn: '', en: '', pt: '' },
    mechanic: { zh: '敵方只會受到［{{term:combat_skill}}］傷害傷害，使用［{{term:combat_skill}}］擊敗敵人', cn: '', en: '', pt: '' },
    guides: [
      { step: 1, text: { zh: '［{{term:skill_point}}］是［全隊共用］的戰鬥資源', cn: '', en: '', pt: '' } },
      { step: 2, text: { zh: '［消耗{{term:skill_point}}］可以使用［{{term:combat_skill}}］', cn: '', en: '', pt: '' } },
      { step: 3, text: { zh: '這裏是關卡的［目標提示］，點選可以了解［機制說明］', cn: '', en: '', pt: '' } }
    ]
  }
];

function resolveLessons(templates, glossaryMap, lang) {
  const list = Array.isArray(templates) ? templates : lessonTemplates;
  return list.map(item => ({
    id: item.id,
    category: item.category,
    title: resolveLocalized(item.title, glossaryMap, lang),
    pages: Array.isArray(item.pages)
      ? item.pages.map(p => ({
          image: p.image,
          text: resolveLocalized(p.text, glossaryMap, lang)
        }))
      : []
  }));
}

function resolveDrills(templates, glossaryMap, lang) {
  const list = Array.isArray(templates) ? templates : drillTemplates;
  return list.map(item => ({
    id: item.id,
    category: item.category,
    title: resolveLocalized(item.title, glossaryMap, lang),
    image: item.image,
    summary: resolveLocalized(item.summary, glossaryMap, lang),
    mechanic: resolveLocalized(item.mechanic, glossaryMap, lang),
    guides: Array.isArray(item.guides)
      ? item.guides.map(g => ({
          step: g.step,
          text: resolveLocalized(g.text, glossaryMap, lang)
        }))
      : []
  }));
}

const lessons = resolveLessons(lessonTemplates, DEFAULT_GLOSSARY, 'zh');
const drills = resolveDrills(drillTemplates, DEFAULT_GLOSSARY, 'zh');

module.exports = {
  catalog,
  training,
  lessonTemplates,
  drillTemplates,
  lessons,
  drills,
  resolveLessons,
  resolveDrills,
  parseRichText
};
