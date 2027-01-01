const SUPPORTED_LANGS = ['zh', 'cn', 'en', 'pt'];
const TERM_REF_PATTERN = /\{\{term:([a-z][a-z0-9_]{1,63})\}\}/g;

const DEFAULT_GLOSSARY = {
  skill_point: { zh: '戰技點', cn: '战技点', en: 'Skill Point', pt: 'Ponto de Perícia' },
  combat_skill: { zh: '戰技', cn: '战技', en: 'Skill', pt: 'Perícia' },
  basic_attack: { zh: '普通攻擊', cn: '普通攻击', en: 'Basic ATK', pt: 'ATQ Básico' },
  weakness_break: { zh: '弱點擊破', cn: '弱点击破', en: 'Weakness Break', pt: 'Quebra de Fraqueza' },
  toughness: { zh: '韌性', cn: '韧性', en: 'Toughness', pt: 'Tenacidade' },
  break_effect: { zh: '擊破特攻', cn: '击破特攻', en: 'Break Effect', pt: 'Efeito de Quebra' },
  break_damage: { zh: '擊破傷害', cn: '击破伤害', en: 'Break DMG', pt: 'Dano de Quebra' },
  action_order: { zh: '行動順序', cn: '行动顺序', en: 'Action Order', pt: 'Ordem de Ação' },
  action_value: { zh: '行動值', cn: '行动值', en: 'Action Value', pt: 'Valor de Ação' },
  initial_delay: { zh: '初始延遲率', cn: '初始延迟率', en: 'Initial Delay Rate', pt: 'Taxa de Atraso Inicial' },
  tactical_training: { zh: '戰術訓練', cn: '战术训练', en: 'Tactical Training', pt: 'Treinamento Tático' },
  lesson_catalog: { zh: '教學目錄', cn: '教学目录', en: 'Tutorials', pt: 'Tutoriais' },
  term_sys_001: { zh: '智樞', cn: '', en: '', pt: '' },
  term_sys_002: { zh: '命途', cn: '', en: '', pt: '' },
  term_sys_003: { zh: '常時傳略', cn: '', en: '', pt: '' },
  term_sys_004: { zh: '訊息', cn: '', en: '', pt: '' },
  term_sys_005: { zh: '命路群像', cn: '', en: '', pt: '' },
  term_sys_006: { zh: '命路歧途', cn: '', en: '', pt: '' }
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

module.exports = {
  SUPPORTED_LANGS,
  DEFAULT_GLOSSARY,
  normalizeLang,
  langFromIndex,
  pickLocalized,
  resolveText,
  resolveLocalized,
  resolveObject
};
