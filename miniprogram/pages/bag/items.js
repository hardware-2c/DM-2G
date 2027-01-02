const glossary = require('../../utils/glossary.js');

const VIRTUAL_CURRENCY_KEYS = {
  jade: 'item_1',
  credit: 'item_2'
};

// 依需求設定 7 個道具細分頁籤（不包含左下角鈴鐺／隨寵分頁）。
const BAG_TABS = [
  { id: 'upgrade_material', label: '養成素材', icon: '/assets/bag/tab_upgrade.png', mode: 'material', defaultSort: 'default' },
  { id: 'zhishu', label: '{{term:term_sys_001}}', icon: '/assets/bag/tab_zhishu.png', mode: 'equipment', capacityCap: 1500, defaultSort: 'name' },
  { id: 'zaidao', label: '載道', icon: '/assets/bag/tab_zaidao.png', mode: 'equipment', capacityCap: 1500, defaultSort: 'rarity' },
  { id: 'other_material', label: '其他素材', icon: '/assets/bag/tab_other.png', mode: 'material', defaultSort: 'default' },
  { id: 'consumable', label: '消耗品', icon: '/assets/bag/tab_consumable.png', mode: 'consumable', defaultSort: 'default' },
  { id: 'mission', label: '任務', icon: '/assets/bag/tab_mission.png', mode: 'passive', defaultSort: 'rarity' },
  { id: 'valuable', label: '貴重物', icon: '/assets/bag/tab_valuable.png', mode: 'passive', defaultSort: 'rarity' }
];

const VALID_SUBCATS = BAG_TABS.map(t => t.id);

// 附表35：物件列表（非虛擬貨幣與去重後之 202 筆預覽道具資料）。
const APPENDIX35_ITEMS = [
  {"id": "101", "itemId": 101, "termKey": "item_101", "subCategory": "valuable", "rarity": 5, "typeLabel": "貴重物品", "desc": "", "lore": "", "cap": 99999, "kind": "valuable", "sortOrder": 1},
  {"id": "102", "itemId": 102, "termKey": "item_102", "subCategory": "valuable", "rarity": 5, "typeLabel": "貴重物品", "desc": "", "lore": "", "cap": 99999, "kind": "valuable", "sortOrder": 2},
  {"id": "170", "itemId": 170, "termKey": "item_170", "subCategory": "other_material", "rarity": 3, "typeLabel": "探索材料", "desc": "", "lore": "", "cap": 9999999, "kind": "material", "sortOrder": 3},
  {"id": "201", "itemId": 201, "termKey": "item_201", "subCategory": "valuable", "rarity": 4, "typeLabel": "貴重物品", "desc": "補充開拓力的物品，可以回復60點開拓力。", "lore": "", "cap": 99999, "kind": "valuable", "sortOrder": 4},
  {"id": "211", "itemId": 211, "termKey": "item_211", "subCategory": "upgrade_material", "rarity": 2, "typeLabel": "角色經驗素材", "desc": "角色的經驗材料，可以獲得1000點角色經驗。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 5},
  {"id": "212", "itemId": 212, "termKey": "item_212", "subCategory": "upgrade_material", "rarity": 3, "typeLabel": "角色經驗素材", "desc": "角色的經驗材料，可以獲得5000點角色經驗。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 6},
  {"id": "213", "itemId": 213, "termKey": "item_213", "subCategory": "upgrade_material", "rarity": 4, "typeLabel": "角色經驗素材", "desc": "角色的經驗材料，可以獲得20000點角色經驗。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 7},
  {"id": "221", "itemId": 221, "termKey": "item_221", "subCategory": "upgrade_material", "rarity": 2, "typeLabel": "智樞強化素材", "desc": "{{term:term_sys_001}}的強化材料，可以獲得500點{{term:term_sys_001}}經驗。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 8},
  {"id": "222", "itemId": 222, "termKey": "item_222", "subCategory": "upgrade_material", "rarity": 3, "typeLabel": "智樞強化素材", "desc": "{{term:term_sys_001}}的強化材料，可以獲得2000點{{term:term_sys_001}}經驗。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 9},
  {"id": "223", "itemId": 223, "termKey": "item_223", "subCategory": "upgrade_material", "rarity": 4, "typeLabel": "智樞強化素材", "desc": "{{term:term_sys_001}}的強化材料，可以獲得6000點{{term:term_sys_001}}經驗。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 10},
  {"id": "231", "itemId": 231, "termKey": "item_231", "subCategory": "upgrade_material", "rarity": 2, "typeLabel": "載道強化素材", "desc": "載道的強化材料，可以獲得100點載道經驗。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 11},
  {"id": "232", "itemId": 232, "termKey": "item_232", "subCategory": "upgrade_material", "rarity": 3, "typeLabel": "載道強化素材", "desc": "載道的強化材料，可以獲得500點載道經驗。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 12},
  {"id": "233", "itemId": 233, "termKey": "item_233", "subCategory": "upgrade_material", "rarity": 4, "typeLabel": "載道強化素材", "desc": "載道的強化材料，可以獲得1000點載道經驗。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 13},
  {"id": "234", "itemId": 234, "termKey": "item_234", "subCategory": "upgrade_material", "rarity": 5, "typeLabel": "載道強化素材", "desc": "載道的強化材料，可以獲得2000點載道經驗。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 14},
  {"id": "235", "itemId": 235, "termKey": "item_235", "subCategory": "valuable", "rarity": 5, "typeLabel": "貴重物品", "desc": "載道分解所獲得的產物。", "lore": "", "cap": 99999, "kind": "valuable", "sortOrder": 15},
  {"id": "236", "itemId": 236, "termKey": "item_236", "subCategory": "valuable", "rarity": 5, "typeLabel": "貴重物品", "desc": "用於定製載道的珍稀材料，能夠響應期願自我塑造。", "lore": "", "cap": 99999, "kind": "valuable", "sortOrder": 16},
  {"id": "241", "itemId": 241, "termKey": "item_241", "subCategory": "upgrade_material", "rarity": 5, "typeLabel": "行跡高階素材", "desc": "行跡升級的高階素材。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 17},
  {"id": "251", "itemId": 251, "termKey": "item_251", "subCategory": "valuable", "rarity": 4, "typeLabel": "貴重物品", "desc": "", "lore": "", "cap": 999999, "kind": "valuable", "sortOrder": 18},
  {"id": "252", "itemId": 252, "termKey": "item_252", "subCategory": "valuable", "rarity": 5, "typeLabel": "貴重物品", "desc": "", "lore": "", "cap": 999999, "kind": "valuable", "sortOrder": 19},
  {"id": "800", "itemId": 800, "termKey": "item_800", "subCategory": "valuable", "rarity": 5, "typeLabel": "貴重物品", "desc": "使用後可以獲得60點開拓力，與1：1複製品一個。", "lore": "", "cap": 99999, "kind": "valuable", "sortOrder": 20},
  {"id": "89001", "itemId": 89001, "termKey": "item_89004", "subCategory": "zaidao", "rarity": 2, "typeLabel": "位面飾品", "desc": "黑塔利用裂界原理製造的人工載道，數據來自「模擬宇宙」。", "lore": "", "cap": 99999, "kind": "equipment", "sortOrder": 21},
  {"id": "89002", "itemId": 89002, "termKey": "item_89004", "subCategory": "zaidao", "rarity": 3, "typeLabel": "位面飾品", "desc": "黑塔利用裂界原理製造的人工載道，數據來自「模擬宇宙」。", "lore": "", "cap": 99999, "kind": "equipment", "sortOrder": 22},
  {"id": "89003", "itemId": 89003, "termKey": "item_89004", "subCategory": "zaidao", "rarity": 4, "typeLabel": "位面飾品", "desc": "黑塔利用裂界原理製造的人工載道，數據來自「模擬宇宙」。", "lore": "", "cap": 99999, "kind": "equipment", "sortOrder": 23},
  {"id": "89004", "itemId": 89004, "termKey": "item_89004", "subCategory": "zaidao", "rarity": 5, "typeLabel": "位面飾品", "desc": "黑塔利用裂界原理製造的人工載道，數據來自「模擬宇宙」。", "lore": "", "cap": 99999, "kind": "equipment", "sortOrder": 24},
  {"id": "110400", "itemId": 110400, "termKey": "item_110400", "subCategory": "upgrade_material", "rarity": 4, "typeLabel": "角色晉升素材", "desc": "深邃的稜晶，開拓者的晉升素材。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 25},
  {"id": "110401", "itemId": 110401, "termKey": "item_110401", "subCategory": "upgrade_material", "rarity": 4, "typeLabel": "角色晉升素材", "desc": "自動機兵遺留的零碎鋸齒，物理屬性角色的晉升素材。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 26},
  {"id": "110402", "itemId": 110402, "termKey": "item_110402", "subCategory": "upgrade_material", "rarity": 4, "typeLabel": "角色晉升素材", "desc": "彷彿凝固火焰的滾燙晶體，火屬性角色的晉升素材。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 27},
  {"id": "110403", "itemId": 110403, "termKey": "item_110403", "subCategory": "upgrade_material", "rarity": 4, "typeLabel": "角色晉升素材", "desc": "深寒徘徊者斷折的角，冰屬性角色的晉升素材。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 28},
  {"id": "110404", "itemId": 110404, "termKey": "item_110404", "subCategory": "upgrade_material", "rarity": 4, "typeLabel": "角色晉升素材", "desc": "守護者之影佩戴的頭飾，雷屬性角色的晉升素材。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 29},
  {"id": "110405", "itemId": 110405, "termKey": "item_110405", "subCategory": "upgrade_material", "rarity": 4, "typeLabel": "角色晉升素材", "desc": "興風者殘留的箭簇，風屬性角色的晉升素材。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 30},
  {"id": "110406", "itemId": 110406, "termKey": "item_110406", "subCategory": "upgrade_material", "rarity": 4, "typeLabel": "角色晉升素材", "desc": "虛卒•踐踏者的蹄鐵，量子屬性角色的晉升素材。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 31},
  {"id": "110407", "itemId": 110407, "termKey": "item_110407", "subCategory": "upgrade_material", "rarity": 4, "typeLabel": "角色晉升素材", "desc": "蠶食者之影佩戴的頭飾，虛數屬性角色的晉升素材。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 32},
  {"id": "110413", "itemId": 110413, "termKey": "item_110413", "subCategory": "upgrade_material", "rarity": 4, "typeLabel": "角色晉升素材", "desc": "散髮著冷厲嗡鳴的寒凍晶體，冰屬性角色的晉升素材。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 33},
  {"id": "110414", "itemId": 110414, "termKey": "item_110414", "subCategory": "upgrade_material", "rarity": 4, "typeLabel": "角色晉升素材", "desc": "「藥王祕傳」煉形者遺下的槍尖木枝，雷屬性角色的晉升素材。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 34},
  {"id": "110415", "itemId": 110415, "termKey": "item_110415", "subCategory": "upgrade_material", "rarity": 4, "typeLabel": "角色晉升素材", "desc": "承露天人所遺的殘燼，風屬性角色的晉升素材。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 35},
  {"id": "110416", "itemId": 110416, "termKey": "item_110416", "subCategory": "upgrade_material", "rarity": 4, "typeLabel": "角色晉升素材", "desc": "豐饒靈獸的殘餘，量子屬性角色的晉升素材。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 36},
  {"id": "110417", "itemId": 110417, "termKey": "item_110417", "subCategory": "upgrade_material", "rarity": 4, "typeLabel": "角色晉升素材", "desc": "仙舟機巧術的部件，虛數屬性角色的晉升素材。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 37},
  {"id": "140000", "itemId": 140000, "termKey": "item_140000", "subCategory": "mission", "rarity": 1, "typeLabel": "任務道具", "desc": "", "lore": "", "cap": 99999, "kind": "mission", "sortOrder": 38},
  {"id": "180001", "itemId": 180001, "termKey": "item_180001", "subCategory": "other_material", "rarity": 1, "typeLabel": "合成材料", "desc": "1級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 39},
  {"id": "180002", "itemId": 180002, "termKey": "item_180002", "subCategory": "other_material", "rarity": 1, "typeLabel": "合成材料", "desc": "1級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 40},
  {"id": "180004", "itemId": 180004, "termKey": "item_180004", "subCategory": "other_material", "rarity": 1, "typeLabel": "合成材料", "desc": "1級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 41},
  {"id": "180005", "itemId": 180005, "termKey": "item_180005", "subCategory": "other_material", "rarity": 1, "typeLabel": "合成材料", "desc": "1級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 42},
  {"id": "180006", "itemId": 180006, "termKey": "item_180006", "subCategory": "other_material", "rarity": 1, "typeLabel": "合成材料", "desc": "1級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 43},
  {"id": "180007", "itemId": 180007, "termKey": "item_180007", "subCategory": "other_material", "rarity": 1, "typeLabel": "合成材料", "desc": "1級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 44},
  {"id": "180008", "itemId": 180008, "termKey": "item_180008", "subCategory": "other_material", "rarity": 1, "typeLabel": "合成材料", "desc": "1級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 45},
  {"id": "180009", "itemId": 180009, "termKey": "item_180009", "subCategory": "other_material", "rarity": 1, "typeLabel": "合成材料", "desc": "1級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 46},
  {"id": "181001", "itemId": 181001, "termKey": "item_181001", "subCategory": "other_material", "rarity": 2, "typeLabel": "合成材料", "desc": "2級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 47},
  {"id": "181002", "itemId": 181002, "termKey": "item_181002", "subCategory": "other_material", "rarity": 2, "typeLabel": "合成材料", "desc": "2級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 48},
  {"id": "181003", "itemId": 181003, "termKey": "item_181003", "subCategory": "other_material", "rarity": 2, "typeLabel": "合成材料", "desc": "2級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 49},
  {"id": "181004", "itemId": 181004, "termKey": "item_181004", "subCategory": "other_material", "rarity": 2, "typeLabel": "合成材料", "desc": "2級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 50},
  {"id": "181005", "itemId": 181005, "termKey": "item_181005", "subCategory": "other_material", "rarity": 2, "typeLabel": "合成材料", "desc": "2級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 51},
  {"id": "181006", "itemId": 181006, "termKey": "item_181006", "subCategory": "other_material", "rarity": 2, "typeLabel": "合成材料", "desc": "2級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 52},
  {"id": "181007", "itemId": 181007, "termKey": "item_181007", "subCategory": "other_material", "rarity": 2, "typeLabel": "合成材料", "desc": "2級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 53},
  {"id": "181008", "itemId": 181008, "termKey": "item_181008", "subCategory": "other_material", "rarity": 2, "typeLabel": "合成材料", "desc": "2級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 54},
  {"id": "181009", "itemId": 181009, "termKey": "item_181009", "subCategory": "other_material", "rarity": 2, "typeLabel": "合成材料", "desc": "2級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 55},
  {"id": "181010", "itemId": 181010, "termKey": "item_181010", "subCategory": "other_material", "rarity": 2, "typeLabel": "合成材料", "desc": "2級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 56},
  {"id": "181011", "itemId": 181011, "termKey": "item_181011", "subCategory": "other_material", "rarity": 2, "typeLabel": "合成材料", "desc": "2級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 57},
  {"id": "181012", "itemId": 181012, "termKey": "item_181012", "subCategory": "other_material", "rarity": 2, "typeLabel": "合成材料", "desc": "2級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 58},
  {"id": "181013", "itemId": 181013, "termKey": "item_181013", "subCategory": "other_material", "rarity": 2, "typeLabel": "合成材料", "desc": "2級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 59},
  {"id": "182001", "itemId": 182001, "termKey": "item_182001", "subCategory": "other_material", "rarity": 3, "typeLabel": "合成材料", "desc": "3級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 60},
  {"id": "182002", "itemId": 182002, "termKey": "item_182002", "subCategory": "other_material", "rarity": 3, "typeLabel": "合成材料", "desc": "3級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 61},
  {"id": "182003", "itemId": 182003, "termKey": "item_182003", "subCategory": "other_material", "rarity": 3, "typeLabel": "合成材料", "desc": "3級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 62},
  {"id": "182004", "itemId": 182004, "termKey": "item_182004", "subCategory": "other_material", "rarity": 3, "typeLabel": "合成材料", "desc": "3級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 63},
  {"id": "182005", "itemId": 182005, "termKey": "item_182005", "subCategory": "other_material", "rarity": 3, "typeLabel": "合成材料", "desc": "3級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 64},
  {"id": "182006", "itemId": 182006, "termKey": "item_182006", "subCategory": "other_material", "rarity": 3, "typeLabel": "合成材料", "desc": "3級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 65},
  {"id": "182007", "itemId": 182007, "termKey": "item_182007", "subCategory": "other_material", "rarity": 3, "typeLabel": "合成材料", "desc": "3級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 66},
  {"id": "182008", "itemId": 182008, "termKey": "item_182008", "subCategory": "other_material", "rarity": 3, "typeLabel": "合成材料", "desc": "3級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 67},
  {"id": "183001", "itemId": 183001, "termKey": "item_183001", "subCategory": "other_material", "rarity": 4, "typeLabel": "合成材料", "desc": "4級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 68},
  {"id": "183002", "itemId": 183002, "termKey": "item_183002", "subCategory": "other_material", "rarity": 4, "typeLabel": "合成材料", "desc": "4級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 69},
  {"id": "183003", "itemId": 183003, "termKey": "item_183003", "subCategory": "other_material", "rarity": 4, "typeLabel": "合成材料", "desc": "4級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 70},
  {"id": "183004", "itemId": 183004, "termKey": "item_183004", "subCategory": "other_material", "rarity": 4, "typeLabel": "合成材料", "desc": "4級合成材料。", "lore": "", "cap": 99999, "kind": "material", "sortOrder": 71},
  {"id": "300002", "itemId": 300002, "termKey": "item_300002", "subCategory": "consumable", "rarity": 3, "typeLabel": "禮包道具", "desc": "命途行者間互贈的禮物，可以自選一件材料。", "lore": "", "cap": 99999, "kind": "gift", "sortOrder": 72},
  {"id": "300003", "itemId": 300003, "termKey": "item_300003", "subCategory": "consumable", "rarity": 4, "typeLabel": "禮包道具", "desc": "命途行者間互贈的禮物，可以自選一件珍貴的材料。", "lore": "", "cap": 99999, "kind": "gift", "sortOrder": 73},
  {"id": "310007", "itemId": 310007, "termKey": "item_310007", "subCategory": "consumable", "rarity": 4, "typeLabel": "禮包道具", "desc": "使用後可獲取以下物品： · 星軌通票 × 2 · 信用點 × 150000 · 冒險記錄 × 80 · 稀薄以太 × 50 · 奇巧零食 × 10 · 健康炒米 × 10 · 罐裝快樂水 × 10 · 生命傳輸器 × 10 · 漫遊指南 × 15 · 提純以太 × 5 · 遺失晶塊 × 5", "lore": "", "cap": 99999, "kind": "gift", "sortOrder": 74},
  {"id": "310008", "itemId": 310008, "termKey": "item_310008", "subCategory": "consumable", "rarity": 4, "typeLabel": "禮包道具", "desc": "使用後可獲取以下物品： · 星軌通票 × 2 · 信用點 × 150000 · 冒險記錄 × 80 · 稀薄以太 × 50 · 奇巧零食 × 10 · 健康炒米 × 10 · 罐裝快樂水 × 10 · 生命傳輸器 × 10", "lore": "", "cap": 99999, "kind": "gift", "sortOrder": 75},
  {"id": "310009", "itemId": 310009, "termKey": "item_310009", "subCategory": "consumable", "rarity": 4, "typeLabel": "禮包道具", "desc": "使用後可獲取以下物品： · 信用點 × 10000 · 冒險記錄 × 5 · 凝縮以太 × 5 · {{term:term_sys_001}}【早餐的儀式感】 · 載道【野穗伴行的快槍手】4星套裝", "lore": "", "cap": 99999, "kind": "gift", "sortOrder": 76},
  {"id": "400004", "itemId": 400004, "termKey": "item_400004", "subCategory": "consumable", "rarity": 1, "typeLabel": "消耗品", "desc": "使用後立即爲我方指定單體回覆等同於自身生命上限15%的生命值，並額外回覆150點生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 77},
  {"id": "400005", "itemId": 400005, "termKey": "item_400005", "subCategory": "consumable", "rarity": 1, "typeLabel": "消耗品", "desc": "使用後立即爲我方恢復2點祕技點，並使我方全體消耗等同於各自生命上限15%的生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 78},
  {"id": "400006", "itemId": 400006, "termKey": "item_400006", "subCategory": "consumable", "rarity": 1, "typeLabel": "消耗品", "desc": "使用後立即爲我方恢復2點祕技點。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 79},
  {"id": "400007", "itemId": 400007, "termKey": "item_400007", "subCategory": "consumable", "rarity": 1, "typeLabel": "消耗品", "desc": "使用後立即使我方處於無法戰鬥狀態的指定單體，回覆等同於自身生命上限5%的生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 80},
  {"id": "400008", "itemId": 400008, "termKey": "item_400008", "subCategory": "consumable", "rarity": 1, "typeLabel": "消耗品", "desc": "使用後立即爲我方恢復2點祕技點，並使我方全體消耗等同於各自生命上限15%的生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 81},
  {"id": "401003", "itemId": 401003, "termKey": "item_401003", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後立即爲我方指定單體回覆等同於自身生命上限24%的生命值，並額外回覆300點生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 82},
  {"id": "401004", "itemId": 401004, "termKey": "item_401004", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後立即使我方全體消耗等同於各自生命上限15%的生命值，在下次戰鬥中使我方全體攻擊力提高200點。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 83},
  {"id": "401005", "itemId": 401005, "termKey": "item_401005", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後立即爲我方恢復4點祕技點，並使我方全體消耗等同於各自生命上限15%的生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 84},
  {"id": "401006", "itemId": 401006, "termKey": "item_401006", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後立即爲我方指定單體恢復等同於自身能量上限30%能量。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 85},
  {"id": "401007", "itemId": 401007, "termKey": "item_401007", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後立即使我方處於無法戰鬥狀態的指定單體，回覆等同於自身生命上限10%的生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 86},
  {"id": "401008", "itemId": 401008, "termKey": "item_401008", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中生命上限提高10%，並額外提高210點生命上限。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 87},
  {"id": "401009", "itemId": 401009, "termKey": "item_401009", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中防禦力提高25%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 88},
  {"id": "401010", "itemId": 401010, "termKey": "item_401010", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中回覆量提高18%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 89},
  {"id": "401011", "itemId": 401011, "termKey": "item_401011", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後被敵方目標發現的概率降低，持續75秒。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 90},
  {"id": "401012", "itemId": 401012, "termKey": "item_401012", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後立即爲我方指定單體回覆等同於自身生命上限28%的生命值，並額外回覆250點生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 91},
  {"id": "401013", "itemId": 401013, "termKey": "item_401013", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中攻擊力提高5%，並額外提高170點攻擊力。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 92},
  {"id": "401014", "itemId": 401014, "termKey": "item_401014", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中造成的火屬性傷害提高16%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 93},
  {"id": "401015", "itemId": 401015, "termKey": "item_401015", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後立即使我方全體消耗等同於各自生命上限5%的生命值，在下次戰鬥中抵抗凍結狀態的概率提高30%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 94},
  {"id": "401016", "itemId": 401016, "termKey": "item_401016", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中攻擊力提高190點。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 95},
  {"id": "402001", "itemId": 402001, "termKey": "item_402001", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後立即爲我方指定單體回覆等同於自身生命上限38%的生命值，並額外回覆400點生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 96},
  {"id": "402002", "itemId": 402002, "termKey": "item_402002", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中防禦力提高15%，效果抵抗提高10%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 97},
  {"id": "402003", "itemId": 402003, "termKey": "item_402003", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後立即爲我方指定單體恢復等同於自身能量上限50%能量。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 98},
  {"id": "402004", "itemId": 402004, "termKey": "item_402004", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中攻擊力提高260點，暴擊率提高8%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 99},
  {"id": "402005", "itemId": 402005, "termKey": "item_402005", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中防禦力提高15%，獲得的護盾量提高18%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 100},
  {"id": "402006", "itemId": 402006, "termKey": "item_402006", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後立即使我方全體消耗等同於各自生命上限15%的生命值，並在下次戰鬥中防禦力提高15%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 101},
  {"id": "402007", "itemId": 402007, "termKey": "item_402007", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中生命上限提高14%，並額外提高360點生命上限。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 102},
  {"id": "402008", "itemId": 402008, "termKey": "item_402008", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中速度提高12%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 103},
  {"id": "402009", "itemId": 402009, "termKey": "item_402009", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中造成的物理屬性傷害提高24%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 104},
  {"id": "402010", "itemId": 402010, "termKey": "item_402010", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中造成的風屬性傷害提高24%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 105},
  {"id": "402011", "itemId": 402011, "termKey": "item_402011", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中造成的火屬性傷害提高24%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 106},
  {"id": "402012", "itemId": 402012, "termKey": "item_402012", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中造成的冰屬性傷害提高24%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 107},
  {"id": "402013", "itemId": 402013, "termKey": "item_402013", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中造成的雷屬性傷害提高24%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 108},
  {"id": "402014", "itemId": 402014, "termKey": "item_402014", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中造成的量子屬性傷害提高24%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 109},
  {"id": "402015", "itemId": 402015, "termKey": "item_402015", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中造成的虛數屬性傷害提高24%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 110},
  {"id": "402016", "itemId": 402016, "termKey": "item_402016", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後立即使指定我方單體消耗等同於生命上限99%的生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 111},
  {"id": "402017", "itemId": 402017, "termKey": "item_402017", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後立即爲我方指定單體恢復等同於自身能量上限50%能量。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 112},
  {"id": "402018", "itemId": 402018, "termKey": "item_402018", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中受到的火屬性傷害降低16%，生命上限提高20%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 113},
  {"id": "402019", "itemId": 402019, "termKey": "item_402019", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體與敵方全體在下次戰鬥中，回合開始時均會回覆1000點生命值，持續5回合。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 114},
  {"id": "402020", "itemId": 402020, "termKey": "item_402020", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後立即使我方全體消耗等同於各自生命上限5%的生命值，在下次戰鬥中造成的祕技傷害提高100%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 115},
  {"id": "402021", "itemId": 402021, "termKey": "item_402021", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中，在3回合內不會陷入負面效果。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 116},
  {"id": "402022", "itemId": 402022, "termKey": "item_402022", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中的效果抵抗提高30%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 117},
  {"id": "402023", "itemId": 402023, "termKey": "item_402023", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中造成的火屬性傷害提高16%，攻擊力提高18%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 118},
  {"id": "403001", "itemId": 403001, "termKey": "item_403001", "subCategory": "consumable", "rarity": 4, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中攻擊力提高325點，暴擊率提高12%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 119},
  {"id": "403002", "itemId": 403002, "termKey": "item_403002", "subCategory": "consumable", "rarity": 4, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中速度提高8%，效果命中提高20%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 120},
  {"id": "403003", "itemId": 403003, "termKey": "item_403003", "subCategory": "consumable", "rarity": 4, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中攻擊力提高355點，暴擊傷害提高20%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 121},
  {"id": "403004", "itemId": 403004, "termKey": "item_403004", "subCategory": "consumable", "rarity": 4, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中抵抗凍結狀態的概率提高50%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 122},
  {"id": "403005", "itemId": 403005, "termKey": "item_403005", "subCategory": "consumable", "rarity": 4, "typeLabel": "消耗品", "desc": "使用後我方全體在後續3次戰鬥中速度提高24%，持續2回合。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 123},
  {"id": "403006", "itemId": 403006, "termKey": "item_403006", "subCategory": "consumable", "rarity": 4, "typeLabel": "消耗品", "desc": "使用後我方全體在後續3次戰鬥中生命上限提高20%，效果抵抗提高6%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 124},
  {"id": "403007", "itemId": 403007, "termKey": "item_403007", "subCategory": "consumable", "rarity": 4, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中造成的冰屬性傷害提高35%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 125},
  {"id": "403008", "itemId": 403008, "termKey": "item_403008", "subCategory": "consumable", "rarity": 4, "typeLabel": "消耗品", "desc": "使用後在下次戰鬥中會進入自動戰鬥狀態且無法解除。若成功進入自動戰鬥狀態，我方全體造成的傷害提高45%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 126},
  {"id": "404004", "itemId": 404004, "termKey": "item_404004", "subCategory": "consumable", "rarity": 1, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 127},
  {"id": "404005", "itemId": 404005, "termKey": "item_404005", "subCategory": "consumable", "rarity": 1, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 128},
  {"id": "404006", "itemId": 404006, "termKey": "item_404006", "subCategory": "consumable", "rarity": 1, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 129},
  {"id": "404007", "itemId": 404007, "termKey": "item_404007", "subCategory": "consumable", "rarity": 1, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 130},
  {"id": "404008", "itemId": 404008, "termKey": "item_404008", "subCategory": "consumable", "rarity": 1, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 131},
  {"id": "405003", "itemId": 405003, "termKey": "item_405003", "subCategory": "consumable", "rarity": 2, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 132},
  {"id": "405004", "itemId": 405004, "termKey": "item_405004", "subCategory": "consumable", "rarity": 2, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 133},
  {"id": "405005", "itemId": 405005, "termKey": "item_405005", "subCategory": "consumable", "rarity": 2, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 134},
  {"id": "405006", "itemId": 405006, "termKey": "item_405006", "subCategory": "consumable", "rarity": 2, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 135},
  {"id": "405007", "itemId": 405007, "termKey": "item_405007", "subCategory": "consumable", "rarity": 2, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 136},
  {"id": "405008", "itemId": 405008, "termKey": "item_405008", "subCategory": "consumable", "rarity": 2, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 137},
  {"id": "405009", "itemId": 405009, "termKey": "item_405009", "subCategory": "consumable", "rarity": 2, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 138},
  {"id": "405010", "itemId": 405010, "termKey": "item_405010", "subCategory": "consumable", "rarity": 2, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 139},
  {"id": "405011", "itemId": 405011, "termKey": "item_405011", "subCategory": "consumable", "rarity": 2, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 140},
  {"id": "405012", "itemId": 405012, "termKey": "item_405012", "subCategory": "consumable", "rarity": 2, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 141},
  {"id": "405013", "itemId": 405013, "termKey": "item_405013", "subCategory": "consumable", "rarity": 2, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 142},
  {"id": "405014", "itemId": 405014, "termKey": "item_405014", "subCategory": "consumable", "rarity": 2, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 143},
  {"id": "405015", "itemId": 405015, "termKey": "item_405015", "subCategory": "consumable", "rarity": 2, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 144},
  {"id": "405016", "itemId": 405016, "termKey": "item_405016", "subCategory": "consumable", "rarity": 2, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 145},
  {"id": "406001", "itemId": 406001, "termKey": "item_406001", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 146},
  {"id": "406002", "itemId": 406002, "termKey": "item_406002", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 147},
  {"id": "406003", "itemId": 406003, "termKey": "item_406003", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 148},
  {"id": "406004", "itemId": 406004, "termKey": "item_406004", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 149},
  {"id": "406005", "itemId": 406005, "termKey": "item_406005", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 150},
  {"id": "406006", "itemId": 406006, "termKey": "item_406006", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 151},
  {"id": "406007", "itemId": 406007, "termKey": "item_406007", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 152},
  {"id": "406008", "itemId": 406008, "termKey": "item_406008", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 153},
  {"id": "406009", "itemId": 406009, "termKey": "item_406009", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 154},
  {"id": "406010", "itemId": 406010, "termKey": "item_406010", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 155},
  {"id": "406011", "itemId": 406011, "termKey": "item_406011", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 156},
  {"id": "406012", "itemId": 406012, "termKey": "item_406012", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 157},
  {"id": "406013", "itemId": 406013, "termKey": "item_406013", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 158},
  {"id": "406014", "itemId": 406014, "termKey": "item_406014", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 159},
  {"id": "406015", "itemId": 406015, "termKey": "item_406015", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 160},
  {"id": "406016", "itemId": 406016, "termKey": "item_406016", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 161},
  {"id": "406017", "itemId": 406017, "termKey": "item_406017", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 162},
  {"id": "406018", "itemId": 406018, "termKey": "item_406018", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 163},
  {"id": "406019", "itemId": 406019, "termKey": "item_406019", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 164},
  {"id": "406020", "itemId": 406020, "termKey": "item_406020", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 165},
  {"id": "406021", "itemId": 406021, "termKey": "item_406021", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 166},
  {"id": "406022", "itemId": 406022, "termKey": "item_406022", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 167},
  {"id": "406023", "itemId": 406023, "termKey": "item_406023", "subCategory": "consumable", "rarity": 3, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 168},
  {"id": "407001", "itemId": 407001, "termKey": "item_407001", "subCategory": "consumable", "rarity": 4, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 169},
  {"id": "407002", "itemId": 407002, "termKey": "item_407002", "subCategory": "consumable", "rarity": 4, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 170},
  {"id": "407003", "itemId": 407003, "termKey": "item_407003", "subCategory": "consumable", "rarity": 4, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 171},
  {"id": "407004", "itemId": 407004, "termKey": "item_407004", "subCategory": "consumable", "rarity": 4, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 172},
  {"id": "407005", "itemId": 407005, "termKey": "item_407005", "subCategory": "consumable", "rarity": 4, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 173},
  {"id": "407006", "itemId": 407006, "termKey": "item_407006", "subCategory": "consumable", "rarity": 4, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 174},
  {"id": "407007", "itemId": 407007, "termKey": "item_407007", "subCategory": "consumable", "rarity": 4, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 175},
  {"id": "407008", "itemId": 407008, "termKey": "item_407008", "subCategory": "consumable", "rarity": 4, "typeLabel": "合成配方", "desc": "一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "lore": "", "cap": 99999, "kind": "formula", "sortOrder": 176},
  {"id": "408001", "itemId": 408001, "termKey": "item_408001", "subCategory": "consumable", "rarity": 1, "typeLabel": "消耗品", "desc": "使用後立即使指定我方單體消耗等同於生命上限15%的生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 177},
  {"id": "408002", "itemId": 408002, "termKey": "item_408002", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後立即爲我方恢復4點祕技點。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 178},
  {"id": "408003", "itemId": 408003, "termKey": "item_408003", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中防禦力提高20%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 179},
  {"id": "408004", "itemId": 408004, "termKey": "item_408004", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後立即爲指定我方單體回覆等同於自身生命上限100%的生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 180},
  {"id": "408005", "itemId": 408005, "termKey": "item_408005", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中造成的隨機屬性傷害提高30%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 181},
  {"id": "408201", "itemId": 408201, "termKey": "item_408201", "subCategory": "consumable", "rarity": 1, "typeLabel": "消耗品", "desc": "使用後立即爲我方指定單體回覆等同於自身生命上限20%的生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 182},
  {"id": "408202", "itemId": 408202, "termKey": "item_408202", "subCategory": "consumable", "rarity": 1, "typeLabel": "消耗品", "desc": "使用後立即爲我方指定單體回覆等同於自身生命上限15%的生命值，並額外回覆150點生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 183},
  {"id": "408203", "itemId": 408203, "termKey": "item_408203", "subCategory": "consumable", "rarity": 1, "typeLabel": "消耗品", "desc": "使用後立即爲我方指定單體回覆等同於自身生命上限15%的生命值，並額外回覆150點生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 184},
  {"id": "408204", "itemId": 408204, "termKey": "item_408204", "subCategory": "consumable", "rarity": 1, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中生命上限提高12%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 185},
  {"id": "408205", "itemId": 408205, "termKey": "item_408205", "subCategory": "consumable", "rarity": 1, "typeLabel": "消耗品", "desc": "使用後立即爲我方恢復2點祕技點。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 186},
  {"id": "408206", "itemId": 408206, "termKey": "item_408206", "subCategory": "consumable", "rarity": 1, "typeLabel": "消耗品", "desc": "使用後立即爲指定我方單體回覆10點生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 187},
  {"id": "408207", "itemId": 408207, "termKey": "item_408207", "subCategory": "consumable", "rarity": 1, "typeLabel": "消耗品", "desc": "使用後立即爲指定我方單體回覆1點生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 188},
  {"id": "408401", "itemId": 408401, "termKey": "item_408401", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中攻擊力提高5%，並額外提高170點攻擊力。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 189},
  {"id": "408402", "itemId": 408402, "termKey": "item_408402", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後立即爲我方恢復4點祕技點，並使我方全體消耗等同於各自生命上限15%的生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 190},
  {"id": "408403", "itemId": 408403, "termKey": "item_408403", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後立即使我方全體消耗等同於各自生命上限15%的生命值，在下次戰鬥中使我方全體攻擊力提高200點。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 191},
  {"id": "408404", "itemId": 408404, "termKey": "item_408404", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後立即爲我方恢復3點祕技點。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 192},
  {"id": "408405", "itemId": 408405, "termKey": "item_408405", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中攻擊力提高5%，並額外提高170點攻擊力。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 193},
  {"id": "408406", "itemId": 408406, "termKey": "item_408406", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後立即爲我方指定單體恢復等同於自身能量上限30%能量。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 194},
  {"id": "408407", "itemId": 408407, "termKey": "item_408407", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後立即爲我方指定單體恢復等同於自身能量上限30%能量。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 195},
  {"id": "408408", "itemId": 408408, "termKey": "item_408408", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後立即使我方處於無法戰鬥狀態的指定單體，回覆等同於自身生命上限10%的生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 196},
  {"id": "408409", "itemId": 408409, "termKey": "item_408409", "subCategory": "consumable", "rarity": 2, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中受到的火屬性傷害降低16%。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 197},
  {"id": "408601", "itemId": 408601, "termKey": "item_408601", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後立即爲我方指定單體恢復等同於自身能量上限50%能量。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 198},
  {"id": "408602", "itemId": 408602, "termKey": "item_408602", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後立即使我方處於無法戰鬥狀態的指定單體，回覆等同於自身生命上限30%的生命值。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 199},
  {"id": "408603", "itemId": 408603, "termKey": "item_408603", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後我方全體在下次戰鬥中攻擊力提高14%，並額外提高230點攻擊力。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 200},
  {"id": "408604", "itemId": 408604, "termKey": "item_408604", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後立即爲我方恢復2點祕技點。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 201},
  {"id": "408605", "itemId": 408605, "termKey": "item_408605", "subCategory": "consumable", "rarity": 3, "typeLabel": "消耗品", "desc": "使用後立即爲我方恢復4點祕技點。", "lore": "", "cap": 99999, "kind": "food", "sortOrder": 202}
];

function makeBadgeText(name) {
  const clean = String(name || '')
    .replace(/^配方：/, '')
    .replace(/[《》「」【】（）()•・·\s]/g, '')
    .trim();
  if (!clean) return '道具';
  return clean.slice(0, 2);
}

function makeStars(rarity) {
  const count = Math.max(1, Math.min(5, Number(rarity) || 1));
  const out = [];
  for (let i = 0; i < count; i++) out.push(i);
  return out;
}

function resolveTabMeta(subCategory, glossaryMap, lang) {
  const tab = BAG_TABS.find(t => t.id === subCategory) || BAG_TABS[0];
  return {
    id: tab.id,
    label: glossary.resolveUiLabel(tab.label, glossaryMap, lang),
    icon: tab.icon,
    mode: tab.mode,
    capacityCap: tab.capacityCap || 0,
    defaultSort: tab.defaultSort
  };
}

function buildBagTabs(glossaryMap, lang) {
  return BAG_TABS.map(t => resolveTabMeta(t.id, glossaryMap, lang));
}

function buildPropTags(itemProps, glossaryMap, lang) {
  const props = glossary.normalizeItemProps(itemProps);
  const tags = [];
  if (props.canDirectUse) {
    tags.push({ kind: 'use', text: '可直接使用' });
  }
  if (props.canUpgrade) {
    tags.push({ kind: 'upgrade', text: '可升級' });
  }
  if (props.returnOnUse && props.returnOnUse.enabled) {
    const ret = props.returnOnUse;
    let targetLabel = ret.itemLabel
      ? glossary.resolveText(ret.itemLabel, glossaryMap, lang)
      : '';
    if (!targetLabel && ret.itemKey) {
      const resolved = glossary.resolveText(`{{term:${ret.itemKey}}}`, glossaryMap, lang);
      targetLabel = resolved && !/^\{\{term:/.test(resolved) ? resolved : ret.itemKey;
    }
    if (targetLabel) {
      const countText = ret.count >= 1 ? ` ×${ret.count}` : '';
      tags.push({ kind: 'return', text: `使用後返還 ${targetLabel}${countText}` });
    }
  }
  return { itemProps: props, propTags: tags };
}

function buildBagItems({ glossaryMap, glossaryMeta, lang, isServerSynced = false } = {}) {
  const map = glossaryMap && typeof glossaryMap === 'object' ? glossaryMap : glossary.DEFAULT_GLOSSARY;
  const metaMap = glossaryMeta && typeof glossaryMeta === 'object' ? glossaryMeta : glossary.DEFAULT_GLOSSARY_META;
  const activeLang = glossary.normalizeLang(lang || 'zh');
  const seenKeys = new Set();
  const virtualSet = new Set([VIRTUAL_CURRENCY_KEYS.jade, VIRTUAL_CURRENCY_KEYS.credit]);
  const results = [];

  for (let i = 0; i < APPENDIX35_ITEMS.length; i++) {
    const base = APPENDIX35_ITEMS[i];
    seenKeys.add(base.termKey);
    const hasLiveTerm = Object.prototype.hasOwnProperty.call(map, base.termKey);
    if (isServerSynced && !hasLiveTerm) {
      // 後台已刪除該引用名詞時同步移除，避免回滲舊資料。
      continue;
    }
    const liveMeta = metaMap[base.termKey];
    const fallbackMeta = glossary.DEFAULT_GLOSSARY_META[base.termKey];
    const subCategory = (liveMeta && liveMeta.subCategory && VALID_SUBCATS.indexOf(liveMeta.subCategory) !== -1)
      ? liveMeta.subCategory
      : base.subCategory;
    const rawName = glossary.resolveText(`{{term:${base.termKey}}}`, map, activeLang);
    const name = rawName && !/^\{\{term:/.test(rawName) ? rawName : base.id;
    const desc = glossary.resolveText(base.desc || '', map, activeLang);
    const lore = glossary.resolveText(base.lore || '', map, activeLang);
    const tabMeta = resolveTabMeta(subCategory, map, activeLang);
    const isEquip = subCategory === 'zhishu' || subCategory === 'zaidao';
    const stars = makeStars(base.rarity);
    const rawProps = (liveMeta && liveMeta.itemProps !== undefined)
      ? liveMeta.itemProps
      : (fallbackMeta && fallbackMeta.itemProps !== undefined ? fallbackMeta.itemProps : null);
    const { itemProps, propTags } = buildPropTags(rawProps, map, activeLang);
    results.push({
      id: base.id,
      itemId: base.itemId,
      termKey: base.termKey,
      subCategory,
      subCategoryLabel: tabMeta.label,
      name,
      rarity: base.rarity,
      rarityClass: `r-${base.rarity}`,
      stars,
      typeLabel: base.typeLabel || tabMeta.label,
      desc: desc || (liveMeta && liveMeta.note ? liveMeta.note : '尚未填寫道具說明'),
      lore,
      cap: base.cap,
      kind: isEquip ? 'equipment' : base.kind,
      sortOrder: base.sortOrder,
      badgeText: makeBadgeText(name),
      count: 1,
      levelText: isEquip ? '等級1' : '',
      isEquipment: isEquip,
      itemProps,
      propTags,
      isSynthesized: false
    });
  }

  // 後台新增的 category='item' 且已指定 7 細分之一的新名詞，即時同步至對應背包分頁。
  if (isServerSynced) {
    const metaKeys = Object.keys(metaMap);
    let extraSeq = 10000;
    for (let i = 0; i < metaKeys.length; i++) {
      const key = metaKeys[i];
      if (seenKeys.has(key) || virtualSet.has(key)) continue;
      if (!Object.prototype.hasOwnProperty.call(map, key)) continue;
      const m = metaMap[key];
      if (!m || m.category !== 'item' || VALID_SUBCATS.indexOf(m.subCategory) === -1) continue;
      const rawName = glossary.resolveText(`{{term:${key}}}`, map, activeLang);
      const name = rawName && !/^\{\{term:/.test(rawName) ? rawName : key;
      const tabMeta = resolveTabMeta(m.subCategory, map, activeLang);
      const isEquip = m.subCategory === 'zhishu' || m.subCategory === 'zaidao';
      const { itemProps, propTags } = buildPropTags(m.itemProps, map, activeLang);
      results.push({
        id: key,
        itemId: key,
        termKey: key,
        subCategory: m.subCategory,
        subCategoryLabel: tabMeta.label,
        name,
        rarity: 3,
        rarityClass: 'r-3',
        stars: makeStars(3),
        typeLabel: tabMeta.label,
        desc: m.note || '由管理後台同步之引用名詞道具',
        lore: '',
        cap: 99999,
        kind: isEquip ? 'equipment' : (m.subCategory === 'consumable' ? 'food' : (m.subCategory === 'mission' ? 'mission' : 'material')),
        sortOrder: extraSeq++,
        badgeText: makeBadgeText(name),
        count: 1,
        levelText: isEquip ? '等級1' : '',
        isEquipment: isEquip,
        itemProps,
        propTags,
        isSynthesized: true
      });
    }
  }

  return results;
}

module.exports = {
  VIRTUAL_CURRENCY_KEYS,
  BAG_TABS,
  APPENDIX35_ITEMS,
  buildBagTabs,
  buildBagItems,
  makeBadgeText
};
