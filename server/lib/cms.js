import crypto from 'node:crypto';
import { HttpError } from './http.js';

export const SUPPORTED_LANGS = Object.freeze(['zh', 'cn', 'en', 'pt']);
export const GLOSSARY_CATEGORIES = Object.freeze(['battle', 'adventure', 'system', 'item', 'story', 'general']);
export const GLOSSARY_TERM_CATEGORIES = Object.freeze(['battle', 'adventure', 'system', 'story', 'general']);
export const ITEM_SUBCATEGORIES = Object.freeze([
  'upgrade_material',
  'zhishu',
  'zaidao',
  'other_material',
  'consumable',
  'mission',
  'valuable'
]);
export const ITEM_SUBCATEGORY_LABELS = Object.freeze({
  upgrade_material: '養成素材',
  zhishu: '智樞',
  zaidao: '載道',
  other_material: '其他素材',
  consumable: '消耗品',
  mission: '任務',
  valuable: '貴重物'
});
export const DEFAULT_ITEM_PROPS = Object.freeze({
  canDirectUse: false,
  canUpgrade: false,
  returnOnUse: Object.freeze({
    enabled: false,
    itemKey: '',
    itemLabel: '',
    count: 0
  })
});
export function normalizeItemProps(raw) {
  if (!isPlainObject(raw)) {
    return {
      canDirectUse: false,
      canUpgrade: false,
      returnOnUse: { enabled: false, itemKey: '', itemLabel: '', count: 0 }
    };
  }
  const canDirectUse = Boolean(raw.canDirectUse);
  const canUpgrade = Boolean(raw.canUpgrade);
  const ret = isPlainObject(raw.returnOnUse) ? raw.returnOnUse : {};
  const enabled = Boolean(ret.enabled);
  if (!enabled) {
    return {
      canDirectUse,
      canUpgrade,
      returnOnUse: { enabled: false, itemKey: '', itemLabel: '', count: 0 }
    };
  }
  const itemKey = typeof ret.itemKey === 'string' ? ret.itemKey.trim() : '';
  const itemLabel = typeof ret.itemLabel === 'string' ? cleanSingleLine(ret.itemLabel, 120) : '';
  const countNum = Number(ret.count);
  const count = Number.isInteger(countNum) && countNum >= 1 ? countNum : 1;
  return {
    canDirectUse,
    canUpgrade,
    returnOnUse: { enabled: true, itemKey, itemLabel, count }
  };
}
export const GLOSSARY_CATEGORY_RULES = Object.freeze({
  system: '各種按鈕點擊的名稱',
  item: '可以放進背包的算道具（細分：養成素材、智樞、載道、其他素材、消耗品、任務、貴重物）',
  battle: '與戰鬥系統計算相關的算戰鬥',
  story: '只在劇情中使用的算劇情',
  adventure: '會在平時遊玩的時候（非戰鬥）使用的算冒險',
  general: '其他分類到一般'
});
export const LESSON_CATEGORIES = Object.freeze(['battle', 'adventure', 'system']);
export const DRILL_CATEGORIES = Object.freeze(['basic', 'break', 'special']);
export const BANNER_TYPES = Object.freeze(['character', 'weapon', 'standard', 'special']);
export const EVENT_TYPES = Object.freeze(['limited', 'permanent', 'checkin', 'notice']);
export const TERM_KEY_PATTERN = /^[a-z][a-z0-9_]{1,63}$/;
export const ENTITY_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
export const TERM_REF_SOURCE = '\\{\\{term:([a-z][a-z0-9_]{1,63})\\}\\}';

const SAFE_IMAGE_PATH_PATTERN = /^(?:\/assets\/[A-Za-z0-9/_.-]+|https:\/\/[^\s"'<>]+)$/;
const REWARD_ICON_PATTERN = /^[a-z0-9_-]{1,32}$/;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function normalizeLang(raw) {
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

export function buildGlossaryMap(rows = []) {
  const map = {};
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const key = typeof row.term_key === 'string' ? row.term_key : (typeof row.key === 'string' ? row.key : '');
    if (!key) continue;
    const labels = isPlainObject(row.labels)
      ? {
          zh: String(row.labels.zh || ''),
          cn: String(row.labels.cn || ''),
          en: String(row.labels.en || ''),
          pt: String(row.labels.pt || '')
        }
      : {
          zh: String(row.label_zh || ''),
          cn: String(row.label_cn || ''),
          en: String(row.label_en || ''),
          pt: String(row.label_pt || '')
        };
    const category = GLOSSARY_CATEGORIES.includes(row.category) ? row.category : 'general';
    const rawSub = typeof row.sub_category === 'string'
      ? row.sub_category
      : (typeof row.subCategory === 'string' ? row.subCategory : '');
    const subCategory = category === 'item' && ITEM_SUBCATEGORIES.includes(rawSub) ? rawSub : '';
    const itemProps = category === 'item'
      ? normalizeItemProps(row.item_props !== undefined ? row.item_props : row.itemProps)
      : null;
    map[key] = {
      key,
      category,
      subCategory,
      itemProps,
      labels,
      note: typeof row.note === 'string' ? row.note : '',
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : (row.updatedAt || '')
    };
  }
  return map;
}

export function resolveGlossaryText(text, glossaryMap = {}, lang = 'zh') {
  if (typeof text !== 'string' || !text) return '';
  const targetLang = normalizeLang(lang);
  return text.replace(new RegExp(TERM_REF_SOURCE, 'g'), (match, key) => {
    const entry = glossaryMap && glossaryMap[key];
    if (!entry) return match;
    const labels = isPlainObject(entry.labels) ? entry.labels : entry;
    const picked = labels[targetLang];
    if (typeof picked === 'string' && picked.trim()) return picked;
    const fallback = labels.zh;
    if (typeof fallback === 'string' && fallback.trim()) return fallback;
    return match;
  });
}

export function resolveGlossaryValue(value, glossaryMap = {}, lang = 'zh') {
  if (typeof value === 'string') return resolveGlossaryText(value, glossaryMap, lang);
  if (Array.isArray(value)) return value.map(item => resolveGlossaryValue(item, glossaryMap, lang));
  if (isPlainObject(value)) {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = resolveGlossaryValue(v, glossaryMap, lang);
    }
    return out;
  }
  return value;
}

export function pickLocalized(value, lang = 'zh') {
  const targetLang = normalizeLang(lang);
  if (typeof value === 'string') return value;
  if (!isPlainObject(value)) return '';
  const preferred = value[targetLang];
  if (typeof preferred === 'string' && preferred.trim()) return preferred;
  const zh = value.zh;
  if (typeof zh === 'string' && zh.trim()) return zh;
  for (const code of SUPPORTED_LANGS) {
    if (typeof value[code] === 'string' && value[code].trim()) return value[code];
  }
  return '';
}

export function resolveLocalizedText(value, glossaryMap = {}, lang = 'zh') {
  return resolveGlossaryText(pickLocalized(value, lang), glossaryMap, lang);
}

export function extractTermRefs(value) {
  const found = new Set();
  const pattern = new RegExp(TERM_REF_SOURCE, 'g');
  function walk(node) {
    if (typeof node === 'string') {
      pattern.lastIndex = 0;
      let match;
      while ((match = pattern.exec(node)) !== null) {
        found.add(match[1]);
      }
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    if (isPlainObject(node)) {
      for (const v of Object.values(node)) walk(v);
    }
  }
  walk(value);
  return Array.from(found).sort();
}

export const CLIENT_UI_TERM_REFS = Object.freeze([
  { id: 'game.mapTools.lesson', title: { zh: '遊戲主頁入口按鈕' }, text: '{{term:lesson_catalog}}' },
  { id: 'lesson.sections.catalog', title: { zh: '教學頁標題與分頁' }, text: '{{term:lesson_catalog}}' },
  { id: 'lesson.sections.training', title: { zh: '教學頁分頁與徽章' }, text: '{{term:tactical_training}}' },
  { id: 'bag.tabs.zhishu', title: { zh: '背包頁智樞分頁' }, text: '{{term:term_sys_001}}' },
  { id: 'bag.currency.jade', title: { zh: '背包頁頂部貨幣（星瓊）' }, text: '{{term:item_1}}' },
  { id: 'bag.currency.credit', title: { zh: '背包頁頂部貨幣（信用點）' }, text: '{{term:item_2}}' }
]);

export function computeGlossaryUsage(glossaryRows = [], entities = {}) {
  const usage = {};
  for (const row of glossaryRows) {
    const key = row.term_key || row.key;
    if (key) usage[key] = [];
  }
  const addRefs = (type, rows, pickFields) => {
    for (const row of rows || []) {
      const refs = extractTermRefs(pickFields(row));
      const title = pickLocalized(row.title, 'zh') || row.id;
      for (const key of refs) {
        if (!usage[key]) usage[key] = [];
        usage[key].push({ type, id: row.id, title });
      }
    }
  };
  addRefs('lesson', entities.lessons, r => [r.title, r.pages]);
  addRefs('drill', entities.drills, r => [r.title, r.summary, r.mechanic, r.guides]);
  addRefs('banner', entities.banners, r => [r.title, r.description, r.featured_items || r.featuredItems]);
  addRefs('event', entities.events, r => [r.title, r.description, r.rewards]);
  addRefs('ui', entities.ui, r => [r.title, r.text]);
  const itemRows = Array.isArray(entities.items) ? entities.items : glossaryRows;
  for (const row of itemRows || []) {
    if (!row || row.category !== 'item') continue;
    const ownerKey = row.term_key || row.key;
    const ownerTitle = (row.labels && row.labels.zh) || row.label_zh || ownerKey;
    const props = normalizeItemProps(row.item_props !== undefined ? row.item_props : row.itemProps);
    if (!props.returnOnUse.enabled) continue;
    const refKeys = new Set();
    if (props.returnOnUse.itemKey) refKeys.add(props.returnOnUse.itemKey);
    for (const k of extractTermRefs(props.returnOnUse.itemLabel)) refKeys.add(k);
    for (const refKey of refKeys) {
      if (!usage[refKey]) usage[refKey] = [];
      usage[refKey].push({ type: 'item', id: ownerKey, title: ownerTitle });
    }
  }
  return usage;
}

function cleanSingleLine(raw, maxLen) {
  return String(raw || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, maxLen);
}

function cleanMultiLine(raw, maxLen) {
  return String(raw || '').replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g, '').trim().slice(0, maxLen);
}

export function validateEntityId(raw, fieldLabel = '編號') {
  if (typeof raw !== 'string') {
    throw new HttpError(400, 'INVALID_ID', `${fieldLabel}格式錯誤`);
  }
  const id = raw.trim();
  if (!ENTITY_ID_PATTERN.test(id)) {
    throw new HttpError(400, 'INVALID_ID', `${fieldLabel}僅限英數字、底線或連字號（1–64 字元）`);
  }
  return id;
}

export function validateImagePath(raw) {
  if (raw === undefined || raw === null || raw === '') return '';
  if (typeof raw !== 'string') {
    throw new HttpError(400, 'INVALID_IMAGE', '圖片路徑格式錯誤');
  }
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.includes('..') || !SAFE_IMAGE_PATH_PATTERN.test(trimmed)) {
    throw new HttpError(400, 'INVALID_IMAGE', '圖片路徑僅支援 /assets/... 或 https://...');
  }
  return trimmed;
}

export function normalizeLocalizedObject(raw) {
  if (typeof raw === 'string') {
    return { zh: raw, cn: '', en: '', pt: '' };
  }
  if (!isPlainObject(raw)) {
    return { zh: '', cn: '', en: '', pt: '' };
  }
  return {
    zh: typeof raw.zh === 'string' ? raw.zh : '',
    cn: typeof raw.cn === 'string' ? raw.cn : '',
    en: typeof raw.en === 'string' ? raw.en : '',
    pt: typeof raw.pt === 'string' ? raw.pt : ''
  };
}

function validateLocalizedInput(raw, { requiredZh = false, maxLen = 2000, multiLine = false, fieldLabel = '欄位' } = {}) {
  if (typeof raw !== 'string' && !isPlainObject(raw)) {
    if (requiredZh) throw new HttpError(400, 'INVALID_FIELD', `請填寫${fieldLabel}`);
    return { zh: '', cn: '', en: '', pt: '' };
  }
  const source = typeof raw === 'string' ? { zh: raw } : raw;
  const out = {};
  for (const code of SUPPORTED_LANGS) {
    const val = source[code] === undefined || source[code] === null ? '' : String(source[code]);
    if (val.length > maxLen) {
      throw new HttpError(400, 'FIELD_TOO_LONG', `${fieldLabel}（${code}）超過長度上限 ${maxLen}`);
    }
    out[code] = multiLine ? cleanMultiLine(val, maxLen) : cleanSingleLine(val, maxLen);
  }
  if (requiredZh && !out.zh) {
    throw new HttpError(400, 'REQUIRED_ZH', `${fieldLabel}的繁體中文（zh）為必填`);
  }
  return out;
}

function validateSortOrder(raw) {
  if (raw === undefined || raw === null || raw === '') return 100;
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0 || num > 99999) {
    throw new HttpError(400, 'INVALID_SORT_ORDER', '排序須為 0 至 99999 的整數');
  }
  return num;
}

function validateOptionalTimestamp(raw, fieldLabel) {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw !== 'string') {
    throw new HttpError(400, 'INVALID_TIME', `${fieldLabel}格式錯誤`);
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    throw new HttpError(400, 'INVALID_TIME', `${fieldLabel}不是有效的日期時間`);
  }
  return date.toISOString();
}

function validateRewards(raw, allowLabel = false) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw) || raw.length > 20) {
    throw new HttpError(400, 'INVALID_REWARDS', '獎勵列表格式錯誤（最多 20 項）');
  }
  return raw.map((item) => {
    if (!isPlainObject(item)) {
      throw new HttpError(400, 'INVALID_REWARDS', '獎勵項目格式錯誤');
    }
    const count = Number(item.count);
    if (!Number.isInteger(count) || count < 1 || count > 9999999) {
      throw new HttpError(400, 'INVALID_REWARDS', '獎勵數量須為正整數');
    }
    if (allowLabel && typeof item.label === 'string' && item.label.trim()) {
      return {
        label: cleanSingleLine(item.label, 80),
        icon: typeof item.icon === 'string' && REWARD_ICON_PATTERN.test(item.icon.trim()) ? item.icon.trim() : '',
        count
      };
    }
    const icon = typeof item.icon === 'string' ? item.icon.trim() : '';
    if (!REWARD_ICON_PATTERN.test(icon)) {
      throw new HttpError(400, 'INVALID_REWARDS', '獎勵圖示代碼格式錯誤');
    }
    return { icon, count };
  });
}

export function generateTermKey(labels = {}, existingKeys = new Set()) {
  const taken = existingKeys instanceof Set
    ? existingKeys
    : new Set(Array.isArray(existingKeys) ? existingKeys : []);
  const enRaw = labels && typeof labels.en === 'string' ? labels.en.trim().toLowerCase() : '';
  if (enRaw) {
    let slug = enRaw
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .replace(/_+/g, '_');
    if (slug && /^[0-9]/.test(slug)) slug = `term_${slug}`;
    slug = slug.slice(0, 48).replace(/_+$/g, '');
    if (slug && TERM_KEY_PATTERN.test(slug)) {
      if (!taken.has(slug)) return slug;
      for (let i = 2; i <= 99; i++) {
        const candidate = `${slug}_${i}`;
        if (candidate.length <= 64 && TERM_KEY_PATTERN.test(candidate) && !taken.has(candidate)) {
          return candidate;
        }
      }
    }
  }
  for (let i = 0; i < 64; i++) {
    const candidate = `term_${crypto.randomBytes(4).toString('hex')}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `term_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`.slice(0, 64);
}

export function validateItemProps(raw, category) {
  if (raw === undefined || raw === null) {
    return category === 'item' ? normalizeItemProps(null) : {};
  }
  if (!isPlainObject(raw)) {
    throw new HttpError(400, 'INVALID_ITEM_PROPS', '道具屬性格式錯誤');
  }
  const hasAny = Boolean(raw.canDirectUse) || Boolean(raw.canUpgrade) || Boolean(raw.returnOnUse && raw.returnOnUse.enabled);
  if (category !== 'item') {
    if (hasAny) {
      throw new HttpError(400, 'INVALID_ITEM_PROPS', '僅道具分類可設定道具屬性');
    }
    return {};
  }
  const canDirectUse = Boolean(raw.canDirectUse);
  const canUpgrade = Boolean(raw.canUpgrade);
  const rawRet = raw.returnOnUse;
  if (rawRet !== undefined && rawRet !== null && !isPlainObject(rawRet)) {
    throw new HttpError(400, 'INVALID_ITEM_PROPS', '使用後返還設定格式錯誤');
  }
  const ret = isPlainObject(rawRet) ? rawRet : {};
  const enabled = Boolean(ret.enabled);
  if (!enabled) {
    return {
      canDirectUse,
      canUpgrade,
      returnOnUse: { enabled: false, itemKey: '', itemLabel: '', count: 0 }
    };
  }
  const itemKey = typeof ret.itemKey === 'string' ? ret.itemKey.trim() : '';
  if (itemKey && !TERM_KEY_PATTERN.test(itemKey)) {
    throw new HttpError(400, 'INVALID_RETURN_ITEM', '返還物件鍵值格式錯誤');
  }
  const itemLabel = typeof ret.itemLabel === 'string' ? cleanSingleLine(ret.itemLabel, 120) : '';
  if (!itemKey && !itemLabel) {
    throw new HttpError(400, 'MISSING_RETURN_ITEM', '勾選使用後返還時，請選擇或填寫返還物件');
  }
  const rawCount = ret.count === undefined || ret.count === null || ret.count === '' ? 1 : Number(ret.count);
  if (!Number.isInteger(rawCount) || rawCount < 1 || rawCount > 9999999) {
    throw new HttpError(400, 'INVALID_RETURN_COUNT', '返還數量須為 1 至 9999999 的整數');
  }
  return {
    canDirectUse,
    canUpgrade,
    returnOnUse: { enabled: true, itemKey, itemLabel, count: rawCount }
  };
}

export function validateGlossaryInput(body, { allowMissingKey = false, forceCategory = '' } = {}) {
  if (!isPlainObject(body)) throw new HttpError(400, 'INVALID_PAYLOAD', '資料格式錯誤');
  const rawKey = typeof body.key === 'string' ? body.key.trim() : '';
  if (rawKey) {
    if (!TERM_KEY_PATTERN.test(rawKey)) {
      throw new HttpError(400, 'INVALID_TERM_KEY', '名詞鍵值須為小寫英數字或底線，以小寫字母開頭（2–64 字元）');
    }
  } else if (!allowMissingKey) {
    throw new HttpError(400, 'INVALID_TERM_KEY', '名詞鍵值須為小寫英數字或底線，以小寫字母開頭（2–64 字元）');
  }
  let category = typeof body.category === 'string' ? body.category.trim() : 'general';
  if (forceCategory === 'item') {
    category = 'item';
  } else if (forceCategory === 'glossary' && category === 'item') {
    throw new HttpError(400, 'INVALID_CATEGORY', '道具請至左側「道具管理」維護');
  }
  if (!GLOSSARY_CATEGORIES.includes(category)) {
    throw new HttpError(400, 'INVALID_CATEGORY', '無效的名詞分類');
  }
  const labelsSrc = isPlainObject(body.labels) ? body.labels : body;
  const labels = {};
  for (const code of SUPPORTED_LANGS) {
    labels[code] = cleanSingleLine(labelsSrc[code], 120);
  }
  if (!labels.zh) {
    throw new HttpError(400, 'MISSING_TERM_ZH', '引用名詞的繁體中文（zh）為必填');
  }
  const rawSub = typeof body.subCategory === 'string'
    ? body.subCategory.trim()
    : (typeof body.sub_category === 'string' ? body.sub_category.trim() : '');
  let subCategory = '';
  if (category !== 'item') {
    if (rawSub) {
      throw new HttpError(400, 'INVALID_SUB_CATEGORY', '僅道具分類可設定細分');
    }
  } else if (rawSub) {
    if (!ITEM_SUBCATEGORIES.includes(rawSub)) {
      throw new HttpError(400, 'INVALID_SUB_CATEGORY', '無效的道具細分');
    }
    subCategory = rawSub;
  }
  const itemProps = validateItemProps(
    body.itemProps !== undefined ? body.itemProps : body.item_props,
    category
  );
  const note = cleanSingleLine(body.note, 300);
  return { key: rawKey, category, subCategory, itemProps, labels, note };
}

export function validateLessonInput(body) {
  if (!isPlainObject(body)) throw new HttpError(400, 'INVALID_PAYLOAD', '資料格式錯誤');
  const id = validateEntityId(body.id, '教學編號');
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  if (!LESSON_CATEGORIES.includes(category)) {
    throw new HttpError(400, 'INVALID_CATEGORY', '無效的教學分類');
  }
  const title = validateLocalizedInput(body.title, { requiredZh: true, maxLen: 120, fieldLabel: '教學標題' });
  if (!Array.isArray(body.pages) || body.pages.length < 1 || body.pages.length > 30) {
    throw new HttpError(400, 'INVALID_PAGES', '教學頁面須為 1 至 30 頁');
  }
  const pages = body.pages.map((p, idx) => {
    if (!isPlainObject(p)) {
      throw new HttpError(400, 'INVALID_PAGES', `第 ${idx + 1} 頁格式錯誤`);
    }
    return {
      image: validateImagePath(p.image),
      text: validateLocalizedInput(p.text, { requiredZh: true, maxLen: 2000, multiLine: true, fieldLabel: `第 ${idx + 1} 頁說明` })
    };
  });
  return {
    id,
    category,
    sortOrder: validateSortOrder(body.sortOrder),
    title,
    pages,
    enabled: body.enabled !== false
  };
}

export function validateDrillInput(body) {
  if (!isPlainObject(body)) throw new HttpError(400, 'INVALID_PAYLOAD', '資料格式錯誤');
  const id = validateEntityId(body.id, '訓練編號');
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  if (!DRILL_CATEGORIES.includes(category)) {
    throw new HttpError(400, 'INVALID_CATEGORY', '無效的訓練分類');
  }
  const title = validateLocalizedInput(body.title, { requiredZh: true, maxLen: 120, fieldLabel: '訓練標題' });
  const image = validateImagePath(body.image);
  const summary = validateLocalizedInput(body.summary, { requiredZh: true, maxLen: 2000, multiLine: true, fieldLabel: '關卡外說明' });
  const mechanic = validateLocalizedInput(body.mechanic, { requiredZh: true, maxLen: 2000, multiLine: true, fieldLabel: '專屬機制' });
  if (!Array.isArray(body.guides) || body.guides.length < 1 || body.guides.length > 30) {
    throw new HttpError(400, 'INVALID_GUIDES', '戰鬥引導須為 1 至 30 則');
  }
  const guides = body.guides.map((g, idx) => {
    if (!isPlainObject(g)) {
      throw new HttpError(400, 'INVALID_GUIDES', `第 ${idx + 1} 則引導格式錯誤`);
    }
    const stepNum = Number(g.step);
    return {
      step: Number.isInteger(stepNum) && stepNum >= 1 ? stepNum : idx + 1,
      text: validateLocalizedInput(g.text, { requiredZh: true, maxLen: 1000, multiLine: true, fieldLabel: `第 ${idx + 1} 則戰鬥引導` }),
      trigger: cleanSingleLine(g.trigger, 120)
    };
  }).sort((a, b) => a.step - b.step);

  const rewards = validateRewards(body.rewards, false);
  const note = cleanMultiLine(body.note, 500);
  return {
    id,
    category,
    sortOrder: validateSortOrder(body.sortOrder),
    title,
    image,
    summary,
    mechanic,
    guides,
    rewards,
    note,
    enabled: body.enabled !== false
  };
}

export function validateBannerInput(body) {
  if (!isPlainObject(body)) throw new HttpError(400, 'INVALID_PAYLOAD', '資料格式錯誤');
  const id = validateEntityId(body.id, '卡池編號');
  const poolType = typeof body.poolType === 'string' ? body.poolType.trim() : 'character';
  if (!BANNER_TYPES.includes(poolType)) {
    throw new HttpError(400, 'INVALID_CATEGORY', '無效的卡池類型');
  }
  const title = validateLocalizedInput(body.title, { requiredZh: true, maxLen: 120, fieldLabel: '卡池名稱' });
  const description = validateLocalizedInput(body.description, { requiredZh: false, maxLen: 2000, multiLine: true, fieldLabel: '卡池說明' });
  const image = validateImagePath(body.image);
  const rawItems = Array.isArray(body.featuredItems) ? body.featuredItems : [];
  if (rawItems.length > 30) {
    throw new HttpError(400, 'INVALID_ITEMS', 'UP 項目上限為 30 筆');
  }
  const featuredItems = rawItems
    .map(item => cleanSingleLine(item, 80))
    .filter(Boolean);
  const startAt = validateOptionalTimestamp(body.startAt, '開始時間');
  const endAt = validateOptionalTimestamp(body.endAt, '結束時間');
  if (startAt && endAt && new Date(endAt) < new Date(startAt)) {
    throw new HttpError(400, 'INVALID_TIME_RANGE', '結束時間不可早於開始時間');
  }
  return {
    id,
    poolType,
    title,
    description,
    image,
    featuredItems,
    startAt,
    endAt,
    sortOrder: validateSortOrder(body.sortOrder),
    enabled: Boolean(body.enabled)
  };
}

export function validateEventInput(body) {
  if (!isPlainObject(body)) throw new HttpError(400, 'INVALID_PAYLOAD', '資料格式錯誤');
  const id = validateEntityId(body.id, '活動編號');
  const eventType = typeof body.eventType === 'string' ? body.eventType.trim() : 'limited';
  if (!EVENT_TYPES.includes(eventType)) {
    throw new HttpError(400, 'INVALID_CATEGORY', '無效的活動類型');
  }
  const title = validateLocalizedInput(body.title, { requiredZh: true, maxLen: 120, fieldLabel: '活動標題' });
  const description = validateLocalizedInput(body.description, { requiredZh: false, maxLen: 3000, multiLine: true, fieldLabel: '活動說明' });
  const image = validateImagePath(body.image);
  const rewards = validateRewards(body.rewards, true);
  const startAt = validateOptionalTimestamp(body.startAt, '開始時間');
  const endAt = validateOptionalTimestamp(body.endAt, '結束時間');
  if (startAt && endAt && new Date(endAt) < new Date(startAt)) {
    throw new HttpError(400, 'INVALID_TIME_RANGE', '結束時間不可早於開始時間');
  }
  return {
    id,
    eventType,
    title,
    description,
    image,
    rewards,
    startAt,
    endAt,
    sortOrder: validateSortOrder(body.sortOrder),
    enabled: Boolean(body.enabled)
  };
}

function toIso(val) {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function formatGlossaryRow(row) {
  return {
    key: row.term_key,
    category: row.category,
    subCategory: row.category === 'item' ? (row.sub_category || '') : '',
    itemProps: row.category === 'item' ? normalizeItemProps(row.item_props) : null,
    labels: {
      zh: row.label_zh,
      cn: row.label_cn,
      en: row.label_en,
      pt: row.label_pt
    },
    note: row.note || '',
    updatedAt: toIso(row.updated_at) || ''
  };
}

export function formatLessonRow(row) {
  const pages = Array.isArray(row.pages) ? row.pages : [];
  return {
    id: row.id,
    category: row.category,
    sortOrder: Number(row.sort_order) || 100,
    title: normalizeLocalizedObject(row.title),
    pages: pages.map(p => ({
      image: p && typeof p.image === 'string' ? p.image : '',
      text: normalizeLocalizedObject(p && p.text)
    })),
    enabled: Boolean(row.enabled),
    updatedAt: toIso(row.updated_at) || ''
  };
}

export function formatDrillRow(row) {
  const guides = Array.isArray(row.guides) ? row.guides : [];
  const rewards = Array.isArray(row.rewards) ? row.rewards : [];
  return {
    id: row.id,
    category: row.category,
    sortOrder: Number(row.sort_order) || 100,
    title: normalizeLocalizedObject(row.title),
    image: row.image || '',
    summary: normalizeLocalizedObject(row.summary),
    mechanic: normalizeLocalizedObject(row.mechanic),
    guides: guides.map((g, idx) => ({
      step: Number.isInteger(Number(g && g.step)) ? Number(g.step) : idx + 1,
      text: normalizeLocalizedObject(g && g.text),
      trigger: g && typeof g.trigger === 'string' ? g.trigger : ''
    })),
    rewards: rewards.filter(isPlainObject),
    note: row.note || '',
    enabled: Boolean(row.enabled),
    updatedAt: toIso(row.updated_at) || ''
  };
}

export function formatBannerRow(row) {
  return {
    id: row.id,
    poolType: row.pool_type || 'character',
    title: normalizeLocalizedObject(row.title),
    description: normalizeLocalizedObject(row.description),
    image: row.image || '',
    featuredItems: Array.isArray(row.featured_items) ? row.featured_items : [],
    startAt: toIso(row.start_at),
    endAt: toIso(row.end_at),
    sortOrder: Number(row.sort_order) || 100,
    enabled: Boolean(row.enabled),
    updatedAt: toIso(row.updated_at) || ''
  };
}

export function formatEventRow(row) {
  return {
    id: row.id,
    eventType: row.event_type || 'limited',
    title: normalizeLocalizedObject(row.title),
    description: normalizeLocalizedObject(row.description),
    image: row.image || '',
    rewards: Array.isArray(row.rewards) ? row.rewards : [],
    startAt: toIso(row.start_at),
    endAt: toIso(row.end_at),
    sortOrder: Number(row.sort_order) || 100,
    enabled: Boolean(row.enabled),
    updatedAt: toIso(row.updated_at) || ''
  };
}

export function formatAuditRow(row) {
  return {
    id: String(row.id),
    actorUsername: row.actor_username || '',
    action: row.action || '',
    entityType: row.entity_type || '',
    entityId: row.entity_id || '',
    summary: row.summary || '',
    createdAt: toIso(row.created_at) || ''
  };
}

export function formatPublicGameData({
  meta = { content_version: 1, updated_at: null },
  glossaryRows = [],
  lessonRows = [],
  drillRows = [],
  bannerRows = [],
  eventRows = [],
  lang = 'zh'
}) {
  const targetLang = normalizeLang(lang);
  const glossaryMap = buildGlossaryMap(glossaryRows);
  const glossary = {};
  const glossaryFull = {};
  const glossaryMeta = {};
  for (const [key, entry] of Object.entries(glossaryMap)) {
    const picked = entry.labels[targetLang];
    const fallback = entry.labels.zh;
    glossary[key] = (typeof picked === 'string' && picked.trim())
      ? picked
      : ((typeof fallback === 'string' && fallback.trim()) ? fallback : key);
    glossaryFull[key] = entry.labels;
    glossaryMeta[key] = {
      category: entry.category,
      subCategory: entry.subCategory || '',
      note: entry.note || ''
    };
    if (entry.category === 'item') {
      glossaryMeta[key].itemProps = normalizeItemProps(entry.itemProps);
    }
  }

  const lessonTemplates = lessonRows.map(formatLessonRow);
  const drillTemplates = drillRows.map(formatDrillRow);
  const bannerTemplates = bannerRows.map(formatBannerRow);
  const eventTemplates = eventRows.map(formatEventRow);

  const lessons = lessonTemplates.map(l => ({
    id: l.id,
    category: l.category,
    sortOrder: l.sortOrder,
    title: resolveLocalizedText(l.title, glossaryMap, targetLang),
    pages: l.pages.map(p => ({
      image: p.image,
      text: resolveLocalizedText(p.text, glossaryMap, targetLang)
    }))
  }));

  const drills = drillTemplates.map(d => ({
    id: d.id,
    category: d.category,
    sortOrder: d.sortOrder,
    title: resolveLocalizedText(d.title, glossaryMap, targetLang),
    image: d.image,
    summary: resolveLocalizedText(d.summary, glossaryMap, targetLang),
    mechanic: resolveLocalizedText(d.mechanic, glossaryMap, targetLang),
    guides: d.guides.map(g => ({
      step: g.step,
      text: resolveLocalizedText(g.text, glossaryMap, targetLang),
      trigger: g.trigger
    })),
    rewards: d.rewards,
    note: d.note
  }));

  const banners = bannerTemplates.map(b => ({
    id: b.id,
    poolType: b.poolType,
    sortOrder: b.sortOrder,
    title: resolveLocalizedText(b.title, glossaryMap, targetLang),
    description: resolveLocalizedText(b.description, glossaryMap, targetLang),
    image: b.image,
    featuredItems: b.featuredItems.map(item => resolveGlossaryText(item, glossaryMap, targetLang)),
    startAt: b.startAt,
    endAt: b.endAt
  }));

  const events = eventTemplates.map(e => ({
    id: e.id,
    eventType: e.eventType,
    sortOrder: e.sortOrder,
    title: resolveLocalizedText(e.title, glossaryMap, targetLang),
    description: resolveLocalizedText(e.description, glossaryMap, targetLang),
    image: e.image,
    rewards: e.rewards.map(r => (r.label ? { ...r, label: resolveGlossaryText(r.label, glossaryMap, targetLang) } : r)),
    startAt: e.startAt,
    endAt: e.endAt
  }));

  return {
    version: Number(meta && meta.content_version) || 1,
    updatedAt: toIso(meta && meta.updated_at) || '',
    lang: targetLang,
    glossary,
    glossaryFull,
    glossaryMeta,
    lessons,
    drills,
    banners,
    events,
    templates: {
      lessons: lessonTemplates,
      drills: drillTemplates,
      banners: bannerTemplates,
      events: eventTemplates
    }
  };
}
