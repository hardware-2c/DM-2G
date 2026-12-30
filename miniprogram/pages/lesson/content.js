// 依 DM-2G 現有操作及規格編寫的示例。正式文案由 docs/DM-2G-教學填寫表.xlsx 整理。
const catalog = [
  { id: 'all', name: '全部' },
  { id: 'battle', name: '戰鬥' },
  { id: 'adventure', name: '冒險' },
  { id: 'system', name: '系統' }
];

const lessons = [
  { id: 'points', category: 'battle', title: '戰技點', pages: [
    { image: '/assets/lesson/points.jpg', text: '戰技點由全隊共用。戰鬥開始時有 3 點，最多可累積至 5 點。' },
    { image: '/assets/lesson/gain.jpg', text: '一般情況下，普攻恢復 1 點，戰技消耗 1 點。若下一位隊員需要使用戰技，可以先用普攻留下戰技點。' }
  ] },
  { id: 'shield', category: 'battle', title: '弱點擊破', pages: [
    { image: '/assets/lesson/shield.jpg', text: '部分敵人在同一階段有多條韌性。擊破一條後會接上下一條，直到最後一條耗盡，敵人才會進入弱點擊破狀態。' }
  ] },
  { id: 'speed', category: 'battle', title: '行動順序', pages: [
    { image: '/assets/lesson/speed.jpg', text: '敵人的初始行動值越小，首次行動越早。初始延遲率相同時，速度較快的敵人會先行動。' }
  ] },
  { id: 'move', category: 'adventure', title: '移動搖桿', pages: [
    { image: '/assets/lesson/move.jpg', text: '在畫面左下方按住搖桿，朝想走的方向滑動。推得越遠，走得越快。將搖桿推回中心或放手就會停下。' }
  ] },
  { id: 'alert', category: 'adventure', title: '小地圖與警戒範圍', pages: [
    { image: '/assets/lesson/alert.jpg', text: '小地圖白框表示一般區域，藍框表示安全區。靠近守衛時，邊框變成黃橙色；變成紅色表示你已被發現。' }
  ] },
  { id: 'team', category: 'system', title: '切換隊員', pages: [
    { image: '/assets/lesson/team.jpg', text: '點右側隊員列即可切換操作角色。移動時也能用另一隻手切換，隊伍的位置和朝向不會改變。' }
  ] },
  { id: 'news', category: 'system', title: '未讀提示', pages: [
    { image: '/assets/lesson/news.jpg', text: '入口亮起紅點時，代表還有新內容。若同一入口有多項未讀，全部看完後紅點才會消失。' }
  ] }
];

const training = [
  { id: 'basic', name: '基礎機制' },
  { id: 'break', name: '弱點擊破與減益效果' },
  { id: 'special', name: '特殊機制' }
];

// 將【】框住的文字標記為橙色重點，其餘維持白色；未閉合的括號不誤染色。
function parseRichText(text) {
  if (typeof text !== 'string' || !text) return [];
  const parts = [];
  const pattern = /【([^【】]+)】/g;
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

// 戰術訓練關卡：T001 來自 docs/DM-2G-教學填寫表.xlsx，其餘為機制示意，未接入實際戰鬥。
const drills = [
  {
    id: 'T001', category: 'basic', title: '戰技與戰技點', image: '/assets/lesson/points.jpg',
    summary: '【戰技】為【全隊共用】，施放【戰技】需要【消耗戰技點】，發動【普通攻擊】則可以【恢復戰技點】。',
    mechanic: '敵方只會受到【戰技】傷害傷害，使用【戰技】擊敗敵人',
    guides: [
      { step: 1, text: '【戰技點】是【全隊共用】的戰鬥資源' },
      { step: 2, text: '【消耗戰技點】可以使用【戰技】' },
      { step: 3, text: '這裏是關卡的【目標提示】，點選可以了解【機制說明】' }
    ]
  },
  {
    id: 'limit', category: 'basic', title: '恢復戰技點', image: '/assets/lesson/gain.jpg',
    summary: '【普攻】通常恢復【1 點戰技點】，全隊最多累積【5 點】。',
    mechanic: '本關卡開局為【0 點戰技點】，需透過【普攻】累積點數後再施放【戰技】擊破敵方。',
    guides: [
      { step: 1, text: '目前【戰技點】不足，先發動【普通攻擊】' },
      { step: 2, text: '【戰技點】上限為【5 點】，滿點時先施放【戰技】' }
    ]
  },
  {
    id: 'last', category: 'break', title: '弱點擊破・多條韌性', image: '/assets/lesson/shield.jpg',
    summary: '部分敵人在同一階段擁有多條韌性，耗盡【最後一條韌性】才會進入【弱點擊破】狀態。',
    mechanic: '敵方擁有【2 條韌性】，擊破第一條後會立即接上第二條。',
    guides: [
      { step: 1, text: '優先使用對應屬性攻擊削減【韌性條】' },
      { step: 2, text: '注意剩餘韌性層數，【最後一條】歸零才會觸發【弱點擊破】' }
    ]
  },
  {
    id: 'bonus', category: 'break', title: '擊破傷害・擊破特攻', image: '/assets/lesson/shield.jpg',
    summary: '其他條件相同時，角色的【擊破特攻】越高，觸發【弱點擊破】的傷害越高。',
    mechanic: '敵方在【弱點擊破】狀態下承受的【擊破傷害】大幅提升。',
    guides: [
      { step: 1, text: '由【擊破特攻】較高的隊員完成【最後一擊破韌】' },
      { step: 2, text: '觀察【擊破傷害】數值與普通攻擊的差異' }
    ]
  },
  {
    id: 'order', category: 'special', title: '行動順序變化', image: '/assets/lesson/speed.jpg',
    summary: '初始延遲率相同時，【速度較快】的單位會先進入行動序列。',
    mechanic: '敵方即將發動高傷害技能，須在【行動條】到達前完成對應操作。',
    guides: [
      { step: 1, text: '留意左上角的【行動順序】，確認下一名行動單位' },
      { step: 2, text: '於敵方行動前調整輸出節奏或進行【弱點擊破】' }
    ]
  },
  {
    id: 'delay', category: 'special', title: '初始延遲率', image: '/assets/lesson/alert.jpg',
    summary: '速度相同時，【初始延遲率較低】的敵人會擁有較小的初始【行動值】並較早出手。',
    mechanic: '同場兩名速度相同的敵人擁有不同的【初始延遲率】。',
    guides: [
      { step: 1, text: '先對【初始延遲率較低】的敵人進行壓制' },
      { step: 2, text: '利用【行動值】差異安排全隊出手順序' }
    ]
  }
];

module.exports = { catalog, lessons, training, drills, parseRichText };
