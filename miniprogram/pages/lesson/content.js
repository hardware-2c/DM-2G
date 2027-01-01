const { DEFAULT_GLOSSARY, resolveLocalized } = require('../../utils/glossary.js');

// 依 DM-2G 現有操作及規格編寫的預設模板。正式內容由 /admin 後台與 /api/game-data 動態同步。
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
    id: 'shield', category: 'battle', sortOrder: 2,
    title: { zh: '{{term:weakness_break}}', cn: '', en: '', pt: '' },
    pages: [
      { image: '/assets/lesson/shield.jpg', text: { zh: '部分敵人在同一階段有多條{{term:toughness}}。擊破一條後會接上下一條，直到最後一條耗盡，敵人才會進入{{term:weakness_break}}狀態。', cn: '', en: '', pt: '' } }
    ]
  },
  {
    id: 'speed', category: 'battle', sortOrder: 3,
    title: { zh: '{{term:action_order}}', cn: '', en: '', pt: '' },
    pages: [
      { image: '/assets/lesson/speed.jpg', text: { zh: '敵人的初始{{term:action_value}}越小，首次行動越早。{{term:initial_delay}}相同時，速度較快的敵人會先行動。', cn: '', en: '', pt: '' } }
    ]
  },
  {
    id: 'move', category: 'adventure', sortOrder: 4,
    title: { zh: '移動搖桿', cn: '', en: '', pt: '' },
    pages: [
      { image: '/assets/lesson/move.jpg', text: { zh: '在畫面左下方按住搖桿，朝想走的方向滑動。推得越遠，走得越快。將搖桿推回中心或放手就會停下。', cn: '', en: '', pt: '' } }
    ]
  },
  {
    id: 'alert', category: 'adventure', sortOrder: 5,
    title: { zh: '小地圖與警戒範圍', cn: '', en: '', pt: '' },
    pages: [
      { image: '/assets/lesson/alert.jpg', text: { zh: '小地圖白框表示一般區域，藍框表示安全區。靠近守衛時，邊框變成黃橙色；變成紅色表示你已被發現。', cn: '', en: '', pt: '' } }
    ]
  },
  {
    id: 'team', category: 'system', sortOrder: 6,
    title: { zh: '切換隊員', cn: '', en: '', pt: '' },
    pages: [
      { image: '/assets/lesson/team.jpg', text: { zh: '點右側隊員列即可切換操作角色。移動時也能用另一隻手切換，隊伍的位置和朝向不會改變。', cn: '', en: '', pt: '' } }
    ]
  },
  {
    id: 'news', category: 'system', sortOrder: 7,
    title: { zh: '未讀提示', cn: '', en: '', pt: '' },
    pages: [
      { image: '/assets/lesson/news.jpg', text: { zh: '入口亮起紅點時，代表還有新內容。若同一入口有多項未讀，全部看完後紅點才會消失。', cn: '', en: '', pt: '' } }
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
  },
  {
    id: 'limit', category: 'basic', sortOrder: 2,
    title: { zh: '恢復{{term:skill_point}}', cn: '', en: '', pt: '' },
    image: '/assets/lesson/gain.jpg',
    summary: { zh: '［普攻］通常恢復［1 點{{term:skill_point}}］，全隊最多累積［5 點］。', cn: '', en: '', pt: '' },
    mechanic: { zh: '本關卡開局為［0 點{{term:skill_point}}］，需透過［普攻］累積點數後再施放［{{term:combat_skill}}］擊破敵方。', cn: '', en: '', pt: '' },
    guides: [
      { step: 1, text: { zh: '目前［{{term:skill_point}}］不足，先發動［{{term:basic_attack}}］', cn: '', en: '', pt: '' } },
      { step: 2, text: { zh: '［{{term:skill_point}}］上限為［5 點］，滿點時先施放［{{term:combat_skill}}］', cn: '', en: '', pt: '' } }
    ]
  },
  {
    id: 'last', category: 'break', sortOrder: 3,
    title: { zh: '{{term:weakness_break}}・多條{{term:toughness}}', cn: '', en: '', pt: '' },
    image: '/assets/lesson/shield.jpg',
    summary: { zh: '部分敵人在同一階段擁有多條{{term:toughness}}，耗盡［最後一條{{term:toughness}}］才會進入［{{term:weakness_break}}］狀態。', cn: '', en: '', pt: '' },
    mechanic: { zh: '敵方擁有［2 條{{term:toughness}}］，擊破第一條後會立即接上第二條。', cn: '', en: '', pt: '' },
    guides: [
      { step: 1, text: { zh: '優先使用對應屬性攻擊削減［{{term:toughness}}條］', cn: '', en: '', pt: '' } },
      { step: 2, text: { zh: '注意剩餘{{term:toughness}}層數，［最後一條］歸零才會觸發［{{term:weakness_break}}］', cn: '', en: '', pt: '' } }
    ]
  },
  {
    id: 'bonus', category: 'break', sortOrder: 4,
    title: { zh: '{{term:break_damage}}・{{term:break_effect}}', cn: '', en: '', pt: '' },
    image: '/assets/lesson/shield.jpg',
    summary: { zh: '其他條件相同時，角色的［{{term:break_effect}}］越高，觸發［{{term:weakness_break}}］的傷害越高。', cn: '', en: '', pt: '' },
    mechanic: { zh: '敵方在［{{term:weakness_break}}］狀態下承受的［{{term:break_damage}}］大幅提升。', cn: '', en: '', pt: '' },
    guides: [
      { step: 1, text: { zh: '由［{{term:break_effect}}］較高的隊員完成［最後一擊破韌］', cn: '', en: '', pt: '' } },
      { step: 2, text: { zh: '觀察［{{term:break_damage}}］數值與{{term:basic_attack}}的差異', cn: '', en: '', pt: '' } }
    ]
  },
  {
    id: 'order', category: 'special', sortOrder: 5,
    title: { zh: '{{term:action_order}}變化', cn: '', en: '', pt: '' },
    image: '/assets/lesson/speed.jpg',
    summary: { zh: '{{term:initial_delay}}相同時，［速度較快］的單位會先進入行動序列。', cn: '', en: '', pt: '' },
    mechanic: { zh: '敵方即將發動高傷害技能，須在［行動條］到達前完成對應操作。', cn: '', en: '', pt: '' },
    guides: [
      { step: 1, text: { zh: '留意左上角的［{{term:action_order}}］，確認下一名行動單位', cn: '', en: '', pt: '' } },
      { step: 2, text: { zh: '於敵方行動前調整輸出節奏或進行［{{term:weakness_break}}］', cn: '', en: '', pt: '' } }
    ]
  },
  {
    id: 'delay', category: 'special', sortOrder: 6,
    title: { zh: '{{term:initial_delay}}', cn: '', en: '', pt: '' },
    image: '/assets/lesson/alert.jpg',
    summary: { zh: '速度相同時，［{{term:initial_delay}}較低］的敵人會擁有較小的初始［{{term:action_value}}］並較早出手。', cn: '', en: '', pt: '' },
    mechanic: { zh: '同場兩名速度相同的敵人擁有不同的［{{term:initial_delay}}］。', cn: '', en: '', pt: '' },
    guides: [
      { step: 1, text: { zh: '先對［{{term:initial_delay}}較低］的敵人進行壓制', cn: '', en: '', pt: '' } },
      { step: 2, text: { zh: '利用［{{term:action_value}}］差異安排全隊出手順序', cn: '', en: '', pt: '' } }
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
