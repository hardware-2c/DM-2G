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

// 本機練習題與獎勵預覽，不寫入遊戲背包。
const drills = [
  {
    id: 'shared', category: 'basic', title: '戰技與戰技點', image: '/assets/lesson/points.jpg',
    hint: '戰技點是【全隊共用】的資源。', question: '開戰時有 3 點，使用一次普通戰技後，全隊還有幾點？',
    A: '2 點', B: '3 點', answer: 'A'
  },
  {
    id: 'limit', category: 'basic', title: '恢復戰技點', image: '/assets/lesson/gain.jpg',
    hint: '普攻通常恢復【1 點】，最多累積【5 點】。', question: '已經有 5 點戰技點，再普攻一次，現在有幾點？',
    A: '6 點', B: '5 點', answer: 'B'
  },
  {
    id: 'last', category: 'break', title: '弱點擊破・多條韌性', image: '/assets/lesson/shield.jpg',
    hint: '耗盡【最後一條韌性】才會使敵人進入弱點擊破狀態。', question: '敵人有兩條韌性，第一條耗盡時會怎樣？',
    A: '立即弱點擊破', B: '接上第二條韌性', answer: 'B'
  },
  {
    id: 'bonus', category: 'break', title: '擊破傷害・擊破特攻', image: '/assets/lesson/shield.jpg',
    hint: '其他條件相同時，【擊破特攻】越高，擊破傷害越高。', question: '其餘數值不變，哪個擊破特攻會帶來較高的擊破傷害？',
    A: '50%', B: '10%', answer: 'A'
  },
  {
    id: 'order', category: 'special', title: '行動順序變化', image: '/assets/lesson/speed.jpg',
    hint: '初始延遲率相同時，【速度較快】的敵人先行動。', question: '兩名敵人的初始延遲率相同，哪一位先行動？',
    A: '速度 120', B: '速度 100', answer: 'A'
  },
  {
    id: 'delay', category: 'special', title: '初始延遲率', image: '/assets/lesson/alert.jpg',
    hint: '速度相同時，【初始延遲率較低】的敵人先行動。', question: '兩名敵人速度相同，哪一位的初始行動值較小？',
    A: '延遲率 1.00', B: '延遲率 0.50', answer: 'B'
  }
];

module.exports = { catalog, lessons, training, drills };
