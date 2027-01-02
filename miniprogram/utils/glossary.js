const SUPPORTED_LANGS = ['zh', 'cn', 'en', 'pt'];
const ITEM_SUBCATEGORIES = [
  { id: 'upgrade_material', label: '養成素材' },
  { id: 'zhishu', label: '智樞' },
  { id: 'zaidao', label: '載道' },
  { id: 'other_material', label: '其他素材' },
  { id: 'consumable', label: '消耗品' },
  { id: 'mission', label: '任務' },
  { id: 'valuable', label: '貴重物' }
];
const DEFAULT_ITEM_PROPS = Object.freeze({
  canDirectUse: false,
  canUpgrade: false,
  returnOnUse: Object.freeze({ enabled: false, itemKey: '', itemLabel: '', count: 0 })
});

function normalizeItemProps(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      canDirectUse: false,
      canUpgrade: false,
      returnOnUse: { enabled: false, itemKey: '', itemLabel: '', count: 0 }
    };
  }
  const canDirectUse = Boolean(raw.canDirectUse);
  const canUpgrade = Boolean(raw.canUpgrade);
  const ret = raw.returnOnUse && typeof raw.returnOnUse === 'object' && !Array.isArray(raw.returnOnUse)
    ? raw.returnOnUse
    : {};
  if (!ret.enabled) {
    return {
      canDirectUse,
      canUpgrade,
      returnOnUse: { enabled: false, itemKey: '', itemLabel: '', count: 0 }
    };
  }
  const itemKey = typeof ret.itemKey === 'string' ? ret.itemKey.trim() : '';
  const itemLabel = typeof ret.itemLabel === 'string' ? ret.itemLabel.trim() : '';
  const countNum = Number(ret.count);
  const count = Number.isInteger(countNum) && countNum >= 1 ? countNum : 1;
  return {
    canDirectUse,
    canUpgrade,
    returnOnUse: { enabled: true, itemKey, itemLabel, count }
  };
}

const TERM_REF_PATTERN = /\{\{term:([a-z][a-z0-9_]{1,63})\}\}/g;

// 離線備援，與 db/006_cms_final_content.sql 一致（含既有 12 組與附表35 匯入之 210 項道具）。
const DEFAULT_GLOSSARY = {
  basic_attack: { zh: "普通攻擊", cn: "普通攻击", en: "", pt: "" },
  break_effect: { zh: "擊破特攻", cn: "击破特攻", en: "", pt: "" },
  combat_skill: { zh: "戰技", cn: "战技", en: "", pt: "" },
  lesson_catalog: { zh: "教學目錄", cn: "教学目录", en: "", pt: "" },
  skill_point: { zh: "戰技點", cn: "战技点", en: "", pt: "" },
  tactical_training: { zh: "戰術訓練", cn: "战术训练", en: "", pt: "" },
  term_sys_001: { zh: "智樞", cn: "智枢", en: "", pt: "" },
  term_sys_002: { zh: "命途", cn: "命途", en: "", pt: "" },
  term_sys_003: { zh: "常時傳略", cn: "常时传略", en: "", pt: "" },
  term_sys_004: { zh: "訊息", cn: "讯息", en: "", pt: "" },
  term_sys_005: { zh: "命路群像", cn: "命路群像", en: "", pt: "" },
  term_sys_006: { zh: "命路歧途", cn: "命路歧途", en: "", pt: "" },
  item_300002: { zh: "命途行者的贈禮", cn: "命途行者的赠礼", en: "", pt: "" },
  item_300003: { zh: "命途行者的隆重贈禮", cn: "命途行者的隆重赠礼", en: "", pt: "" },
  item_310007: { zh: "啟程禮包（限定）", cn: "启程礼包（限定）", en: "", pt: "" },
  item_310008: { zh: "啟程禮包", cn: "启程礼包", en: "", pt: "" },
  item_310009: { zh: "登入禮包", cn: "登录礼包", en: "", pt: "" },
  item_400004: { zh: "果腹糧食", cn: "果腹粮食", en: "", pt: "" },
  item_400005: { zh: "懲戒糧食", cn: "惩戒粮食", en: "", pt: "" },
  item_400006: { zh: "奇巧零食", cn: "奇巧零食", en: "", pt: "" },
  item_400007: { zh: "簡易搶救器", cn: "简易抢救器", en: "", pt: "" },
  item_400008: { zh: "星芋啵啵", cn: "星芋啵啵", en: "", pt: "" },
  item_401003: { zh: "大宇宙炒飯", cn: "大宇宙炒饭", en: "", pt: "" },
  item_401004: { zh: "難吃的炒飯", cn: "难吃的炒饭", en: "", pt: "" },
  item_401005: { zh: "懲戒能量", cn: "惩戒能量", en: "", pt: "" },
  item_401006: { zh: "能量飲料", cn: "能量饮料", en: "", pt: "" },
  item_401007: { zh: "生命傳輸器", cn: "生命传输器", en: "", pt: "" },
  item_401008: { zh: "罐裝快樂水", cn: "罐装快乐水", en: "", pt: "" },
  item_401009: { zh: "簡易護具", cn: "简易护具", en: "", pt: "" },
  item_401010: { zh: "稻花", cn: "稻花", en: "", pt: "" },
  item_401011: { zh: "迷彩油漆", cn: "迷彩油漆", en: "", pt: "" },
  item_401012: { zh: "健康炒米", cn: "健康炒米", en: "", pt: "" },
  item_401013: { zh: "憤怒拳套", cn: "愤怒拳套", en: "", pt: "" },
  item_401014: { zh: "果木炙烤夏塔恩恐鳥翅根", cn: "果木炙烤夏塔恩恐鸟翅根", en: "", pt: "" },
  item_401015: { zh: "烈焰濃茶", cn: "烈焰浓茶", en: "", pt: "" },
  item_401016: { zh: "不求人", cn: "不求人", en: "", pt: "" },
  item_402001: { zh: "癒合噴劑", cn: "愈合喷剂", en: "", pt: "" },
  item_402002: { zh: "一次性防護壁", cn: "一次性防护壁", en: "", pt: "" },
  item_402003: { zh: "能量飲料（無糖）", cn: "能量饮料（无糖）", en: "", pt: "" },
  item_402004: { zh: "反物質力場生成器", cn: "反物质力场生成器", en: "", pt: "" },
  item_402005: { zh: "科技護具", cn: "科技护具", en: "", pt: "" },
  item_402006: { zh: "劣質護具", cn: "劣质护具", en: "", pt: "" },
  item_402007: { zh: "美味快餐棒", cn: "美味快餐棒", en: "", pt: "" },
  item_402008: { zh: "疾速粉塵", cn: "疾速粉尘", en: "", pt: "" },
  item_402009: { zh: "強化膏：物理", cn: "强化膏：物理", en: "", pt: "" },
  item_402010: { zh: "強化膏：風", cn: "强化膏：风", en: "", pt: "" },
  item_402011: { zh: "強化膏：火", cn: "强化膏：火", en: "", pt: "" },
  item_402012: { zh: "強化膏：冰", cn: "强化膏：冰", en: "", pt: "" },
  item_402013: { zh: "強化膏：雷", cn: "强化膏：雷", en: "", pt: "" },
  item_402014: { zh: "強化膏：量子", cn: "强化膏：量子", en: "", pt: "" },
  item_402015: { zh: "強化膏：虛數", cn: "强化膏：虚数", en: "", pt: "" },
  item_402016: { zh: "催吐劑", cn: "催吐剂", en: "", pt: "" },
  item_402017: { zh: "你好劑", cn: "你好剂", en: "", pt: "" },
  item_402018: { zh: "雪原大亂燉", cn: "雪原大乱炖", en: "", pt: "" },
  item_402019: { zh: "念經機", cn: "念经机", en: "", pt: "" },
  item_402020: { zh: "五穀玉液", cn: "五谷玉液", en: "", pt: "" },
  item_402021: { zh: "岐黃解毒丸", cn: "岐黄解毒丸", en: "", pt: "" },
  item_402022: { zh: "玉髓風骨散", cn: "玉髓风骨散", en: "", pt: "" },
  item_402023: { zh: "帕帕炸禽肉", cn: "帕帕炸禽肉", en: "", pt: "" },
  item_403001: { zh: "一次性動力臂", cn: "一次性动力臂", en: "", pt: "" },
  item_403002: { zh: "露比沖劑", cn: "露比冲剂", en: "", pt: "" },
  item_403003: { zh: "一次性動力炮", cn: "一次性动力炮", en: "", pt: "" },
  item_403004: { zh: "永冬碑石", cn: "永冬碑石", en: "", pt: "" },
  item_403005: { zh: "拓撲加速帶", cn: "拓扑加速带", en: "", pt: "" },
  item_403006: { zh: "萬壽無情丹", cn: "万寿无情丹", en: "", pt: "" },
  item_403007: { zh: "糖球炒視肉", cn: "糖球炒视肉", en: "", pt: "" },
  item_403008: { zh: "自動木人樁", cn: "自动木人桩", en: "", pt: "" },
  item_404004: { zh: "配方：果腹糧食", cn: "配方：果腹粮食", en: "", pt: "" },
  item_404005: { zh: "配方：懲戒糧食", cn: "配方：惩戒粮食", en: "", pt: "" },
  item_404006: { zh: "配方：奇巧零食", cn: "配方：奇巧零食", en: "", pt: "" },
  item_404007: { zh: "配方：簡易搶救器", cn: "配方：简易抢救器", en: "", pt: "" },
  item_404008: { zh: "配方：星芋啵啵", cn: "配方：星芋啵啵", en: "", pt: "" },
  item_405003: { zh: "配方：大宇宙炒飯", cn: "配方：大宇宙炒饭", en: "", pt: "" },
  item_405004: { zh: "配方：難吃的炒飯", cn: "配方：难吃的炒饭", en: "", pt: "" },
  item_405005: { zh: "配方：懲戒能量", cn: "配方：惩戒能量", en: "", pt: "" },
  item_405006: { zh: "配方：能量飲料", cn: "配方：能量饮料", en: "", pt: "" },
  item_405007: { zh: "配方：生命傳輸器", cn: "配方：生命传输器", en: "", pt: "" },
  item_405008: { zh: "配方：罐裝快樂水", cn: "配方：罐装快乐水", en: "", pt: "" },
  item_405009: { zh: "配方：簡易護具", cn: "配方：简易护具", en: "", pt: "" },
  item_405010: { zh: "配方：稻花", cn: "配方：稻花", en: "", pt: "" },
  item_405011: { zh: "配方：迷彩油漆", cn: "配方：迷彩油漆", en: "", pt: "" },
  item_405012: { zh: "配方：健康炒米", cn: "配方：健康炒米", en: "", pt: "" },
  item_405013: { zh: "配方：憤怒拳套", cn: "配方：愤怒拳套", en: "", pt: "" },
  item_405014: { zh: "配方：果木炙烤夏塔恩恐鳥翅根", cn: "配方：果木炙烤夏塔恩恐鸟翅根", en: "", pt: "" },
  item_405015: { zh: "配方：烈焰濃茶", cn: "配方：烈焰浓茶", en: "", pt: "" },
  item_405016: { zh: "配方：不求人", cn: "配方：不求人", en: "", pt: "" },
  item_406001: { zh: "配方：癒合噴劑", cn: "配方：愈合喷剂", en: "", pt: "" },
  item_406002: { zh: "配方：一次性防護壁", cn: "配方：一次性防护壁", en: "", pt: "" },
  item_406003: { zh: "配方：能量飲料（無糖）", cn: "配方：能量饮料（无糖）", en: "", pt: "" },
  item_406004: { zh: "配方：反物質力場生成器", cn: "配方：反物质力场生成器", en: "", pt: "" },
  item_406005: { zh: "配方：科技護具", cn: "配方：科技护具", en: "", pt: "" },
  item_406006: { zh: "配方：劣質護具", cn: "配方：劣质护具", en: "", pt: "" },
  item_406007: { zh: "配方：美味快餐棒", cn: "配方：美味快餐棒", en: "", pt: "" },
  item_406008: { zh: "配方：疾速粉塵", cn: "配方：疾速粉尘", en: "", pt: "" },
  item_406009: { zh: "配方：強化膏：物理", cn: "配方：强化膏：物理", en: "", pt: "" },
  item_406010: { zh: "配方：強化膏：風", cn: "配方：强化膏：风", en: "", pt: "" },
  item_406011: { zh: "配方：強化膏：火", cn: "配方：强化膏：火", en: "", pt: "" },
  item_406012: { zh: "配方：強化膏：冰", cn: "配方：强化膏：冰", en: "", pt: "" },
  item_406013: { zh: "配方：強化膏：雷", cn: "配方：强化膏：雷", en: "", pt: "" },
  item_406014: { zh: "配方：強化膏：量子", cn: "配方：强化膏：量子", en: "", pt: "" },
  item_406015: { zh: "配方：強化膏：虛數", cn: "配方：强化膏：虚数", en: "", pt: "" },
  item_406016: { zh: "配方：催吐劑", cn: "配方：催吐剂", en: "", pt: "" },
  item_406017: { zh: "配方：你好劑", cn: "配方：你好剂", en: "", pt: "" },
  item_406018: { zh: "配方：雪原大亂燉", cn: "配方：雪原大乱炖", en: "", pt: "" },
  item_406019: { zh: "配方：念經機", cn: "配方：念经机", en: "", pt: "" },
  item_406020: { zh: "配方：五穀玉液", cn: "配方：五谷玉液", en: "", pt: "" },
  item_406021: { zh: "配方：岐黃解毒丸", cn: "配方：岐黄解毒丸", en: "", pt: "" },
  item_406022: { zh: "配方：玉髓風骨散", cn: "配方：玉髓风骨散", en: "", pt: "" },
  item_406023: { zh: "配方：帕帕炸禽肉", cn: "配方：帕帕炸禽肉", en: "", pt: "" },
  item_407001: { zh: "配方：一次性動力臂", cn: "配方：一次性动力臂", en: "", pt: "" },
  item_407002: { zh: "配方：露比沖劑", cn: "配方：露比冲剂", en: "", pt: "" },
  item_407003: { zh: "配方：一次性動力炮", cn: "配方：一次性动力炮", en: "", pt: "" },
  item_407004: { zh: "配方：永冬碑石", cn: "配方：永冬碑石", en: "", pt: "" },
  item_407005: { zh: "配方：拓撲加速帶", cn: "配方：拓扑加速带", en: "", pt: "" },
  item_407006: { zh: "配方：萬壽無情丹", cn: "配方：万寿无情丹", en: "", pt: "" },
  item_407007: { zh: "配方：糖球炒視肉", cn: "配方：糖球炒视肉", en: "", pt: "" },
  item_407008: { zh: "配方：自動木人樁", cn: "配方：自动木人桩", en: "", pt: "" },
  item_408001: { zh: "垃圾", cn: "垃圾", en: "", pt: "" },
  item_408002: { zh: "好看的垃圾", cn: "好看的垃圾", en: "", pt: "" },
  item_408003: { zh: "垃圾桶的尊嚴", cn: "垃圾桶的尊严", en: "", pt: "" },
  item_408004: { zh: "吉姆•羅傑麵包味汽水", cn: "吉姆•罗杰面包味汽水", en: "", pt: "" },
  item_408005: { zh: "卡利白", cn: "卡利白", en: "", pt: "" },
  item_408201: { zh: "貘饃卷", cn: "貘馍卷", en: "", pt: "" },
  item_408202: { zh: "瓊實鳥串", cn: "琼实鸟串", en: "", pt: "" },
  item_408203: { zh: "黑麵包汽水冰山", cn: "黑面包汽水冰山", en: "", pt: "" },
  item_408204: { zh: "岩燒山珍串", cn: "岩烧山珍串", en: "", pt: "" },
  item_408205: { zh: "鬥艦福牌", cn: "斗舰福牌", en: "", pt: "" },
  item_408206: { zh: "大還丹", cn: "大还丹", en: "", pt: "" },
  item_408207: { zh: "小還丹", cn: "小还丹", en: "", pt: "" },
  item_408401: { zh: "冷吃夕紅魚", cn: "冷吃夕红鱼", en: "", pt: "" },
  item_408402: { zh: "寶石蜥肉串", cn: "宝石蜥肉串", en: "", pt: "" },
  item_408403: { zh: "雜菜湯", cn: "杂菜汤", en: "", pt: "" },
  item_408404: { zh: "炸岩居蟹", cn: "炸岩居蟹", en: "", pt: "" },
  item_408405: { zh: "蘇打豆汁兒", cn: "苏打豆汁儿", en: "", pt: "" },
  item_408406: { zh: "鱗淵冰泉", cn: "鳞渊冰泉", en: "", pt: "" },
  item_408407: { zh: "鳴藕糕", cn: "鸣藕糕", en: "", pt: "" },
  item_408408: { zh: "熱浮羊奶", cn: "热浮羊奶", en: "", pt: "" },
  item_408409: { zh: "霜紋鮭麵包", cn: "霜纹鲑面包", en: "", pt: "" },
  item_408601: { zh: "貝洛伯格紅腸", cn: "贝洛伯格红肠", en: "", pt: "" },
  item_408602: { zh: "岩燒洞螈", cn: "岩烧洞螈", en: "", pt: "" },
  item_408603: { zh: "仙人快樂茶", cn: "仙人快乐茶", en: "", pt: "" },
  item_408604: { zh: "養心返魂丹", cn: "养心返魂丹", en: "", pt: "" },
  item_408605: { zh: "招牌紅油亂斬牛雜", cn: "招牌红油乱斩牛杂", en: "", pt: "" },
  item_140000: { zh: "崇高道德的贊許", cn: "崇高道德的赞许", en: "", pt: "" },
  item_170: { zh: "探索積分", cn: "探索积分", en: "", pt: "" },
  item_180001: { zh: "固態淨水", cn: "固态净水", en: "", pt: "" },
  item_180002: { zh: "基本食材", cn: "基本食材", en: "", pt: "" },
  item_180004: { zh: "燃素", cn: "燃素", en: "", pt: "" },
  item_180005: { zh: "金屬", cn: "金属", en: "", pt: "" },
  item_180006: { zh: "氣態流體", cn: "气态流体", en: "", pt: "" },
  item_180007: { zh: "種子", cn: "种子", en: "", pt: "" },
  item_180008: { zh: "廢棄機巧零件", cn: "废弃机巧零件", en: "", pt: "" },
  item_180009: { zh: "一人嘉禾", cn: "一人嘉禾", en: "", pt: "" },
  item_181001: { zh: "零件", cn: "零件", en: "", pt: "" },
  item_181002: { zh: "虛粒子", cn: "虚粒子", en: "", pt: "" },
  item_181003: { zh: "蛋白米", cn: "蛋白米", en: "", pt: "" },
  item_181004: { zh: "火之翎", cn: "火之翎", en: "", pt: "" },
  item_181005: { zh: "冰之芯", cn: "冰之芯", en: "", pt: "" },
  item_181006: { zh: "雷之眼", cn: "雷之眼", en: "", pt: "" },
  item_181007: { zh: "風之旋", cn: "风之旋", en: "", pt: "" },
  item_181008: { zh: "量子漣漪", cn: "量子涟漪", en: "", pt: "" },
  item_181009: { zh: "虛數殘葉", cn: "虚数残叶", en: "", pt: "" },
  item_181010: { zh: "隕鐵", cn: "陨铁", en: "", pt: "" },
  item_181011: { zh: "玉兆單元", cn: "玉兆单元", en: "", pt: "" },
  item_181012: { zh: "藥草提取物", cn: "药草提取物", en: "", pt: "" },
  item_181013: { zh: "鱗淵天冬", cn: "鳞渊天冬", en: "", pt: "" },
  item_182001: { zh: "毀滅異質", cn: "毁灭异质", en: "", pt: "" },
  item_182002: { zh: "豐饒香涎", cn: "丰饶香涎", en: "", pt: "" },
  item_182003: { zh: "巡獵石", cn: "巡猎石", en: "", pt: "" },
  item_182004: { zh: "存護築材", cn: "存护筑材", en: "", pt: "" },
  item_182005: { zh: "虛無硬片", cn: "虚无硬片", en: "", pt: "" },
  item_182006: { zh: "智識樹皮", cn: "智识树皮", en: "", pt: "" },
  item_182007: { zh: "同諧黏液", cn: "同谐黏液", en: "", pt: "" },
  item_182008: { zh: "龍鱗珊瑚", cn: "龙鳞珊瑚", en: "", pt: "" },
  item_183001: { zh: "換境樹葉", cn: "换境树叶", en: "", pt: "" },
  item_183002: { zh: "相位靈火", cn: "相位灵火", en: "", pt: "" },
  item_183003: { zh: "哀榮泣石", cn: "哀荣泣石", en: "", pt: "" },
  item_183004: { zh: "迷思繩結", cn: "迷思绳结", en: "", pt: "" },
  item_110400: { zh: "深邃的星外質", cn: "深邃的星外质", en: "", pt: "" },
  item_110401: { zh: "鐵狼碎齒", cn: "铁狼碎齿", en: "", pt: "" },
  item_110402: { zh: "恆溫晶殼", cn: "恒温晶壳", en: "", pt: "" },
  item_110403: { zh: "風雪之角", cn: "风雪之角", en: "", pt: "" },
  item_110404: { zh: "往日之影的雷冠", cn: "往日之影的雷冠", en: "", pt: "" },
  item_110405: { zh: "暴風之眼", cn: "暴风之眼", en: "", pt: "" },
  item_110406: { zh: "虛幻鑄鐵", cn: "虚幻铸铁", en: "", pt: "" },
  item_110407: { zh: "往日之影的金飾", cn: "往日之影的金饰", en: "", pt: "" },
  item_110413: { zh: "苦寒晶殼", cn: "苦寒晶壳", en: "", pt: "" },
  item_110414: { zh: "煉形者雷枝", cn: "炼形者雷枝", en: "", pt: "" },
  item_110415: { zh: "天人遺垢", cn: "天人遗垢", en: "", pt: "" },
  item_110416: { zh: "蒼猿之釘", cn: "苍猿之钉", en: "", pt: "" },
  item_110417: { zh: "鎮靈敕符", cn: "镇灵敕符", en: "", pt: "" },
  item_211: { zh: "旅情見聞", cn: "旅情见闻", en: "", pt: "" },
  item_212: { zh: "冒險記錄", cn: "冒险记录", en: "", pt: "" },
  item_213: { zh: "漫遊指南", cn: "漫游指南", en: "", pt: "" },
  item_221: { zh: "稀薄以太", cn: "稀薄以太", en: "", pt: "" },
  item_222: { zh: "凝縮以太", cn: "凝缩以太", en: "", pt: "" },
  item_223: { zh: "提純以太", cn: "提纯以太", en: "", pt: "" },
  item_231: { zh: "遺失光塵", cn: "遗失光尘", en: "", pt: "" },
  item_232: { zh: "遺失碎金", cn: "遗失碎金", en: "", pt: "" },
  item_233: { zh: "遺失晶塊", cn: "遗失晶块", en: "", pt: "" },
  item_234: { zh: "遺失精粹", cn: "遗失精粹", en: "", pt: "" },
  item_241: { zh: "命運的足跡", cn: "命运的足迹", en: "", pt: "" },
  item_1: { zh: "星瓊", cn: "星琼", en: "", pt: "" },
  item_101: { zh: "星軌通票", cn: "星轨通票", en: "", pt: "" },
  item_102: { zh: "星軌專票", cn: "星轨专票", en: "", pt: "" },
  item_11: { zh: "開拓力", cn: "开拓力", en: "", pt: "" },
  item_12: { zh: "後備開拓力", cn: "后备开拓力", en: "", pt: "" },
  item_2: { zh: "信用點", cn: "信用点", en: "", pt: "" },
  item_201: { zh: "燃料", cn: "燃料", en: "", pt: "" },
  item_21: { zh: "經驗", cn: "经验", en: "", pt: "" },
  item_22: { zh: "里程", cn: "里程", en: "", pt: "" },
  item_23: { zh: "活躍度", cn: "活跃度", en: "", pt: "" },
  item_235: { zh: "遺器殘骸", cn: "遗器残骸", en: "", pt: "" },
  item_236: { zh: "自塑塵脂", cn: "自塑尘脂", en: "", pt: "" },
  item_24: { zh: "開拓進行時", cn: "开拓进行时", en: "", pt: "" },
  item_25: { zh: "歸程軌跡", cn: "归程轨迹", en: "", pt: "" },
  item_251: { zh: "未熄的餘燼", cn: "未熄的余烬", en: "", pt: "" },
  item_252: { zh: "未熄的星芒", cn: "未熄的星芒", en: "", pt: "" },
  item_41: { zh: "成就點數", cn: "成就点数", en: "", pt: "" },
  item_51: { zh: "無名客的經驗", cn: "无名客的经验", en: "", pt: "" },
  item_800: { zh: "啓行的祝福", cn: "启行的祝福", en: "", pt: "" },
  item_89004: { zh: "位面飾品", cn: "位面饰品", en: "", pt: "" }
};

const DEFAULT_GLOSSARY_META = {
  basic_attack: {"category": "battle", "subCategory": "", "note": "恢復戰技點的基礎攻擊"},
  break_effect: {"category": "battle", "subCategory": "", "note": "提升擊破傷害的屬性"},
  combat_skill: {"category": "battle", "subCategory": "", "note": "消耗戰技點施放"},
  lesson_catalog: {"category": "system", "subCategory": "", "note": "教學頁面目錄分類名稱"},
  skill_point: {"category": "battle", "subCategory": "", "note": "全隊共用戰鬥資源"},
  tactical_training: {"category": "system", "subCategory": "", "note": "教學頁面訓練分類名稱"},
  term_sys_001: {"category": "battle", "subCategory": "", "note": "來自教學目錄 T001，其他語系待補"},
  term_sys_002: {"category": "battle", "subCategory": "", "note": "來自教學目錄 T001，其他語系待補"},
  term_sys_003: {"category": "system", "subCategory": "", "note": "來自教學目錄 T002，其他語系待補"},
  term_sys_004: {"category": "system", "subCategory": "", "note": "來自教學目錄 T003，其他語系待補"},
  term_sys_005: {"category": "system", "subCategory": "", "note": "來自教學目錄 T004，其他語系待補"},
  term_sys_006: {"category": "system", "subCategory": "", "note": "來自教學目錄 T004，其他語系待補"},
  item_300002: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:300002｜命途行者間互贈的禮物，可以自選一件材料。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_300003: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:300003｜命途行者間互贈的禮物，可以自選一件珍貴的材料。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_310007: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:310007｜使用後可獲取以下物品： · 星軌通票 × 2 · 信用點 × 150000 · 冒險記錄 × 80 · 稀薄以太 × 50 · 奇巧零食 × 10 · 健康炒米 × 10 · 罐裝快樂水 × 10 · 生命傳輸器 × 10 · 漫遊指南 × 15 · 提純以太 × 5 · 遺失晶塊 × 5", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_310008: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:310008｜使用後可獲取以下物品： · 星軌通票 × 2 · 信用點 × 150000 · 冒險記錄 × 80 · 稀薄以太 × 50 · 奇巧零食 × 10 · 健康炒米 × 10 · 罐裝快樂水 × 10 · 生命傳輸器 × 10", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_310009: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:310009｜使用後可獲取以下物品： · 信用點 × 10000 · 冒險記錄 × 5 · 凝縮以太 × 5 · 智樞【早餐的儀式感】 · 載道【野穗伴行的快槍手】4星套裝", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_400004: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:400004｜使用後立即爲我方指定單體回覆等同於自身生命上限15%的生命值，並額外回覆150點生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_400005: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:400005｜使用後立即爲我方恢復2點祕技點，並使我方全體消耗等同於各自生命上限15%的生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_400006: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:400006｜使用後立即爲我方恢復2點祕技點。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_400007: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:400007｜使用後立即使我方處於無法戰鬥狀態的指定單體，回覆等同於自身生命上限5%的生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_400008: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:400008｜使用後立即爲我方恢復2點祕技點，並使我方全體消耗等同於各自生命上限15%的生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_401003: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:401003｜使用後立即爲我方指定單體回覆等同於自身生命上限24%的生命值，並額外回覆300點生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_401004: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:401004｜使用後立即使我方全體消耗等同於各自生命上限15%的生命值，在下次戰鬥中使我方全體攻擊力提高200點。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_401005: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:401005｜使用後立即爲我方恢復4點祕技點，並使我方全體消耗等同於各自生命上限15%的生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_401006: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:401006｜使用後立即爲我方指定單體恢復等同於自身能量上限30%能量。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_401007: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:401007｜使用後立即使我方處於無法戰鬥狀態的指定單體，回覆等同於自身生命上限10%的生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_401008: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:401008｜使用後我方全體在下次戰鬥中生命上限提高10%，並額外提高210點生命上限。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_401009: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:401009｜使用後我方全體在下次戰鬥中防禦力提高25%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_401010: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:401010｜使用後我方全體在下次戰鬥中回覆量提高18%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_401011: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:401011｜使用後被敵方目標發現的概率降低，持續75秒。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_401012: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:401012｜使用後立即爲我方指定單體回覆等同於自身生命上限28%的生命值，並額外回覆250點生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_401013: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:401013｜使用後我方全體在下次戰鬥中攻擊力提高5%，並額外提高170點攻擊力。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_401014: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:401014｜使用後我方全體在下次戰鬥中造成的火屬性傷害提高16%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_401015: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:401015｜使用後立即使我方全體消耗等同於各自生命上限5%的生命值，在下次戰鬥中抵抗凍結狀態的概率提高30%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_401016: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:401016｜使用後我方全體在下次戰鬥中攻擊力提高190點。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402001: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402001｜使用後立即爲我方指定單體回覆等同於自身生命上限38%的生命值，並額外回覆400點生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402002: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402002｜使用後我方全體在下次戰鬥中防禦力提高15%，效果抵抗提高10%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402003: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402003｜使用後立即爲我方指定單體恢復等同於自身能量上限50%能量。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402004: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402004｜使用後我方全體在下次戰鬥中攻擊力提高260點，暴擊率提高8%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402005: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402005｜使用後我方全體在下次戰鬥中防禦力提高15%，獲得的護盾量提高18%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402006: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402006｜使用後立即使我方全體消耗等同於各自生命上限15%的生命值，並在下次戰鬥中防禦力提高15%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402007: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402007｜使用後我方全體在下次戰鬥中生命上限提高14%，並額外提高360點生命上限。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402008: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402008｜使用後我方全體在下次戰鬥中速度提高12%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402009: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402009｜使用後我方全體在下次戰鬥中造成的物理屬性傷害提高24%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402010: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402010｜使用後我方全體在下次戰鬥中造成的風屬性傷害提高24%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402011: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402011｜使用後我方全體在下次戰鬥中造成的火屬性傷害提高24%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402012: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402012｜使用後我方全體在下次戰鬥中造成的冰屬性傷害提高24%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402013: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402013｜使用後我方全體在下次戰鬥中造成的雷屬性傷害提高24%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402014: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402014｜使用後我方全體在下次戰鬥中造成的量子屬性傷害提高24%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402015: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402015｜使用後我方全體在下次戰鬥中造成的虛數屬性傷害提高24%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402016: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402016｜使用後立即使指定我方單體消耗等同於生命上限99%的生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402017: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402017｜使用後立即爲我方指定單體恢復等同於自身能量上限50%能量。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402018: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402018｜使用後我方全體在下次戰鬥中受到的火屬性傷害降低16%，生命上限提高20%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402019: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402019｜使用後我方全體與敵方全體在下次戰鬥中，回合開始時均會回覆1000點生命值，持續5回合。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402020: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402020｜使用後立即使我方全體消耗等同於各自生命上限5%的生命值，在下次戰鬥中造成的祕技傷害提高100%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402021: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402021｜使用後我方全體在下次戰鬥中，在3回合內不會陷入負面效果。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402022: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402022｜使用後我方全體在下次戰鬥中的效果抵抗提高30%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_402023: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:402023｜使用後我方全體在下次戰鬥中造成的火屬性傷害提高16%，攻擊力提高18%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_403001: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:403001｜使用後我方全體在下次戰鬥中攻擊力提高325點，暴擊率提高12%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_403002: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:403002｜使用後我方全體在下次戰鬥中速度提高8%，效果命中提高20%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_403003: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:403003｜使用後我方全體在下次戰鬥中攻擊力提高355點，暴擊傷害提高20%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_403004: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:403004｜使用後我方全體在下次戰鬥中抵抗凍結狀態的概率提高50%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_403005: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:403005｜使用後我方全體在後續3次戰鬥中速度提高24%，持續2回合。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_403006: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:403006｜使用後我方全體在後續3次戰鬥中生命上限提高20%，效果抵抗提高6%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_403007: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:403007｜使用後我方全體在下次戰鬥中造成的冰屬性傷害提高35%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_403008: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:403008｜使用後在下次戰鬥中會進入自動戰鬥狀態且無法解除。若成功進入自動戰鬥狀態，我方全體造成的傷害提高45%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_404004: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:404004｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_404005: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:404005｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_404006: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:404006｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_404007: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:404007｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_404008: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:404008｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_405003: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:405003｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_405004: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:405004｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_405005: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:405005｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_405006: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:405006｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_405007: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:405007｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_405008: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:405008｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_405009: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:405009｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_405010: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:405010｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_405011: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:405011｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_405012: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:405012｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_405013: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:405013｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_405014: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:405014｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_405015: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:405015｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_405016: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:405016｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406001: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406001｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406002: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406002｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406003: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406003｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406004: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406004｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406005: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406005｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406006: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406006｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406007: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406007｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406008: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406008｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406009: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406009｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406010: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406010｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406011: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406011｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406012: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406012｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406013: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406013｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406014: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406014｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406015: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406015｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406016: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406016｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406017: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406017｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406018: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406018｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406019: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406019｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406020: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406020｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406021: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406021｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406022: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406022｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_406023: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:406023｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_407001: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:407001｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_407002: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:407002｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_407003: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:407003｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_407004: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:407004｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_407005: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:407005｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_407006: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:407006｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_407007: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:407007｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_407008: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:407008｜一行簡潔的等式，輸入合成機中可以解鎖新的配方。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408001: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408001｜使用後立即使指定我方單體消耗等同於生命上限15%的生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408002: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408002｜使用後立即爲我方恢復4點祕技點。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408003: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408003｜使用後我方全體在下次戰鬥中防禦力提高20%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408004: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408004｜使用後立即爲指定我方單體回覆等同於自身生命上限100%的生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408005: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408005｜使用後我方全體在下次戰鬥中造成的隨機屬性傷害提高30%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408201: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408201｜使用後立即爲我方指定單體回覆等同於自身生命上限20%的生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408202: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408202｜使用後立即爲我方指定單體回覆等同於自身生命上限15%的生命值，並額外回覆150點生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408203: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408203｜使用後立即爲我方指定單體回覆等同於自身生命上限15%的生命值，並額外回覆150點生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408204: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408204｜使用後我方全體在下次戰鬥中生命上限提高12%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408205: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408205｜使用後立即爲我方恢復2點祕技點。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408206: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408206｜使用後立即爲指定我方單體回覆10點生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408207: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408207｜使用後立即爲指定我方單體回覆1點生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408401: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408401｜使用後我方全體在下次戰鬥中攻擊力提高5%，並額外提高170點攻擊力。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408402: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408402｜使用後立即爲我方恢復4點祕技點，並使我方全體消耗等同於各自生命上限15%的生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408403: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408403｜使用後立即使我方全體消耗等同於各自生命上限15%的生命值，在下次戰鬥中使我方全體攻擊力提高200點。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408404: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408404｜使用後立即爲我方恢復3點祕技點。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408405: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408405｜使用後我方全體在下次戰鬥中攻擊力提高5%，並額外提高170點攻擊力。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408406: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408406｜使用後立即爲我方指定單體恢復等同於自身能量上限30%能量。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408407: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408407｜使用後立即爲我方指定單體恢復等同於自身能量上限30%能量。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408408: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408408｜使用後立即使我方處於無法戰鬥狀態的指定單體，回覆等同於自身生命上限10%的生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408409: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408409｜使用後我方全體在下次戰鬥中受到的火屬性傷害降低16%。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408601: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408601｜使用後立即爲我方指定單體恢復等同於自身能量上限50%能量。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408602: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408602｜使用後立即使我方處於無法戰鬥狀態的指定單體，回覆等同於自身生命上限30%的生命值。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408603: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408603｜使用後我方全體在下次戰鬥中攻擊力提高14%，並額外提高230點攻擊力。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408604: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408604｜使用後立即爲我方恢復2點祕技點。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_408605: {"category": "item", "subCategory": "consumable", "note": "附表35 ID:408605｜使用後立即爲我方恢復4點祕技點。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_140000: {"category": "item", "subCategory": "mission", "note": "附表35 ID:140000", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_170: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:170", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_180001: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:180001｜1級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_180002: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:180002｜1級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_180004: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:180004｜1級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_180005: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:180005｜1級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_180006: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:180006｜1級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_180007: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:180007｜1級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_180008: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:180008｜1級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_180009: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:180009｜1級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_181001: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:181001｜2級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_181002: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:181002｜2級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_181003: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:181003｜2級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_181004: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:181004｜2級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_181005: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:181005｜2級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_181006: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:181006｜2級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_181007: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:181007｜2級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_181008: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:181008｜2級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_181009: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:181009｜2級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_181010: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:181010｜2級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_181011: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:181011｜2級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_181012: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:181012｜2級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_181013: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:181013｜2級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_182001: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:182001｜3級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_182002: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:182002｜3級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_182003: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:182003｜3級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_182004: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:182004｜3級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_182005: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:182005｜3級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_182006: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:182006｜3級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_182007: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:182007｜3級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_182008: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:182008｜3級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_183001: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:183001｜4級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_183002: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:183002｜4級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_183003: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:183003｜4級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_183004: {"category": "item", "subCategory": "other_material", "note": "附表35 ID:183004｜4級合成材料。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_110400: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:110400｜深邃的稜晶，開拓者的晉升素材。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_110401: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:110401｜自動機兵遺留的零碎鋸齒，物理屬性角色的晉升素材。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_110402: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:110402｜彷彿凝固火焰的滾燙晶體，火屬性角色的晉升素材。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_110403: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:110403｜深寒徘徊者斷折的角，冰屬性角色的晉升素材。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_110404: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:110404｜守護者之影佩戴的頭飾，雷屬性角色的晉升素材。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_110405: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:110405｜興風者殘留的箭簇，風屬性角色的晉升素材。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_110406: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:110406｜虛卒•踐踏者的蹄鐵，量子屬性角色的晉升素材。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_110407: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:110407｜蠶食者之影佩戴的頭飾，虛數屬性角色的晉升素材。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_110413: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:110413｜散髮著冷厲嗡鳴的寒凍晶體，冰屬性角色的晉升素材。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_110414: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:110414｜「藥王祕傳」煉形者遺下的槍尖木枝，雷屬性角色的晉升素材。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_110415: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:110415｜承露天人所遺的殘燼，風屬性角色的晉升素材。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_110416: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:110416｜豐饒靈獸的殘餘，量子屬性角色的晉升素材。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_110417: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:110417｜仙舟機巧術的部件，虛數屬性角色的晉升素材。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_211: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:211｜角色的經驗材料，可以獲得1000點角色經驗。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_212: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:212｜角色的經驗材料，可以獲得5000點角色經驗。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_213: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:213｜角色的經驗材料，可以獲得20000點角色經驗。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_221: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:221｜智樞的強化材料，可以獲得500點智樞經驗。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_222: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:222｜智樞的強化材料，可以獲得2000點智樞經驗。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_223: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:223｜智樞的強化材料，可以獲得6000點智樞經驗。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_231: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:231｜載道的強化材料，可以獲得100點載道經驗。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_232: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:232｜載道的強化材料，可以獲得500點載道經驗。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_233: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:233｜載道的強化材料，可以獲得1000點載道經驗。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_234: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:234｜載道的強化材料，可以獲得2000點載道經驗。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_241: {"category": "item", "subCategory": "upgrade_material", "note": "附表35 ID:241｜行跡升級的高階素材。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_1: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:1", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_101: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:101", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_102: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:102", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_11: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:11｜開拓力會隨時間恢復，每6分鐘恢復1點，存儲上限240點。可消耗「星瓊」兌換開拓力。 當開拓力恢復至上限或超出上限時，將不再隨時間恢復。與此同時，後備開拓力開始隨時間恢復。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_12: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:12｜當開拓力恢復至上限或超出上限時，後備開拓力開始隨時間恢復。每18分鐘恢復1點，存儲上限2400點。 後備開拓力可等量取出為開拓力。每次最多可取出240點。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_2: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:2｜星際和平公司與客戶結算時使用的貨幣，如今已成為太空旅行的硬通貨。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_201: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:201｜補充開拓力的物品，可以回復60點開拓力。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": true, "itemKey": "item_11", "itemLabel": "", "count": 60}}},
  item_21: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:21｜記憶的深度，成長的證明。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_22: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:22｜前進的紀錄，開拓的度量。累計里程後可以提升開拓等級。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_23: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:23", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_235: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:235｜載道分解所獲得的產物。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_236: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:236｜用於定製載道的珍稀材料，能夠響應期願自我塑造。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_24: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:24｜使祕技點上限永久增加1點。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_25: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:25｜過去旅途中的痕跡，積攢後可以推進回歸進程。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_251: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:251", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_252: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:252", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_41: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:41｜所成的喜悅，所踏的足跡。", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_51: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:51｜用於提升無名勳禮的等級", "itemProps": {"canDirectUse": false, "canUpgrade": false, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}},
  item_800: {"category": "item", "subCategory": "valuable", "note": "附表35 ID:800｜使用後可以獲得60點開拓力，與1：1複製品一個。", "itemProps": {"canDirectUse": true, "canUpgrade": false, "returnOnUse": {"enabled": true, "itemKey": "item_11", "itemLabel": "開拓力與1：1複製品", "count": 60}}},
  item_89004: {"category": "item", "subCategory": "zaidao", "note": "附表35 ID:89004｜黑塔利用裂界原理製造的人工載道，數據來自「模擬宇宙」。", "itemProps": {"canDirectUse": false, "canUpgrade": true, "returnOnUse": {"enabled": false, "itemKey": "", "itemLabel": "", "count": 0}}}
};

function normalizeLang(raw) {
  const text = String(raw || '').trim().toLowerCase().replace(/_/g, '-');
  if (!text) return 'zh';
  if (text === 'cn' || text.startsWith('zh-hans') || text.startsWith('zh-cn') || text.startsWith('zh-sg')) {
    return 'cn';
  }
  if (text === 'zh' || text.startsWith('zh-')) return 'zh';
  if (text === 'en' || text.startsWith('en-')) return 'en';
  if (text === 'pt' || text.startsWith('pt-')) return 'pt';
  return 'zh';
}

function langFromIndex(index) {
  const idx = Number(index);
  if (Number.isInteger(idx) && idx >= 0 && idx < SUPPORTED_LANGS.length) {
    return SUPPORTED_LANGS[idx];
  }
  return 'zh';
}

function pickLocalized(value, lang) {
  const target = normalizeLang(lang);
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return '';
  if (typeof value[target] === 'string' && value[target].trim()) return value[target];
  if (typeof value.zh === 'string' && value.zh.trim()) return value.zh;
  for (let i = 0; i < SUPPORTED_LANGS.length; i++) {
    const code = SUPPORTED_LANGS[i];
    if (typeof value[code] === 'string' && value[code].trim()) return value[code];
  }
  return '';
}

function resolveText(text, glossaryMap, lang) {
  if (typeof text !== 'string' || !text) return '';
  const target = normalizeLang(lang);
  const map = glossaryMap && typeof glossaryMap === 'object' ? glossaryMap : DEFAULT_GLOSSARY;
  TERM_REF_PATTERN.lastIndex = 0;
  return text.replace(TERM_REF_PATTERN, (match, key) => {
    const entry = map[key] || DEFAULT_GLOSSARY[key];
    if (!entry) return match;
    if (typeof entry === 'string') return entry;
    const labels = entry.labels && typeof entry.labels === 'object' ? entry.labels : entry;
    if (typeof labels[target] === 'string' && labels[target].trim()) return labels[target];
    if (typeof labels.zh === 'string' && labels.zh.trim()) return labels.zh;
    return match;
  });
}

function resolveLocalized(value, glossaryMap, lang) {
  return resolveText(pickLocalized(value, lang), glossaryMap, lang);
}

function resolveObject(value, glossaryMap, lang) {
  if (typeof value === 'string') return resolveText(value, glossaryMap, lang);
  if (Array.isArray(value)) return value.map(item => resolveObject(item, glossaryMap, lang));
  if (value && typeof value === 'object') {
    const out = {};
    const keys = Object.keys(value);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      out[k] = resolveObject(value[k], glossaryMap, lang);
    }
    return out;
  }
  return value;
}

function resolveUiLabel(template, glossaryMap, lang) {
  if (typeof template !== 'string' || !template) return '';
  const target = normalizeLang(lang);
  const map = glossaryMap && typeof glossaryMap === 'object' ? glossaryMap : DEFAULT_GLOSSARY;
  TERM_REF_PATTERN.lastIndex = 0;
  if (TERM_REF_PATTERN.test(template)) {
    TERM_REF_PATTERN.lastIndex = 0;
    return resolveText(template, map, target);
  }
  const needle = template.trim();
  if (!needle) return template;
  const keys = Object.keys(map);
  for (let i = 0; i < keys.length; i++) {
    const entry = map[keys[i]];
    if (!entry || typeof entry !== 'object') continue;
    const labels = entry.labels && typeof entry.labels === 'object' ? entry.labels : entry;
    if (typeof labels.zh === 'string' && labels.zh.trim() === needle) {
      if (typeof labels[target] === 'string' && labels[target].trim()) return labels[target];
      if (typeof labels.zh === 'string' && labels.zh.trim()) return labels.zh;
    }
  }
  return template;
}

function resolveUiLabels(templates, glossaryMap, lang) {
  const out = {};
  if (!templates || typeof templates !== 'object') return out;
  const keys = Object.keys(templates);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    out[k] = resolveUiLabel(templates[k], glossaryMap, lang);
  }
  return out;
}

module.exports = {
  SUPPORTED_LANGS,
  ITEM_SUBCATEGORIES,
  DEFAULT_ITEM_PROPS,
  normalizeItemProps,
  DEFAULT_GLOSSARY,
  DEFAULT_GLOSSARY_META,
  normalizeLang,
  langFromIndex,
  pickLocalized,
  resolveText,
  resolveLocalized,
  resolveObject,
  resolveUiLabel,
  resolveUiLabels
};
