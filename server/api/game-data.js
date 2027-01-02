import { query } from '../lib/db.js';
import { formatPublicGameData, normalizeLang } from '../lib/cms.js';
import { handleCors, handleError, requireMethod, sendJson } from '../lib/http.js';

function readLang(req) {
  if (req && req.query && typeof req.query.lang === 'string') {
    return normalizeLang(req.query.lang);
  }
  try {
    const parsed = new URL(req && req.url ? req.url : '/', 'http://localhost');
    return normalizeLang(parsed.searchParams.get('lang'));
  } catch {
    return 'zh';
  }
}

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (!requireMethod(req, res, 'GET')) return;

  try {
    const lang = readLang(req);
    const [metaRows, glossaryRows, lessonRows, drillRows, bannerRows, eventRows] = await Promise.all([
      query(`SELECT content_version, updated_at FROM public.cms_meta WHERE id = 1 LIMIT 1`),
      query(`SELECT term_key, category, sub_category, item_props, label_zh, label_cn, label_en, label_pt, note, updated_at FROM public.glossary_terms ORDER BY category ASC, sub_category ASC, term_key ASC`),
      query(`SELECT id, category, sort_order, title, pages, enabled, updated_at FROM public.cms_lessons WHERE enabled = TRUE ORDER BY sort_order ASC, id ASC`),
      query(`SELECT id, category, sort_order, title, image, summary, mechanic, guides, rewards, note, enabled, updated_at FROM public.cms_drills WHERE enabled = TRUE ORDER BY sort_order ASC, id ASC`),
      query(`SELECT id, pool_type, title, description, image, featured_items, start_at, end_at, sort_order, enabled, updated_at FROM public.cms_banners WHERE enabled = TRUE ORDER BY sort_order ASC, id ASC`),
      query(`SELECT id, event_type, title, description, image, rewards, start_at, end_at, sort_order, enabled, updated_at FROM public.cms_events WHERE enabled = TRUE ORDER BY sort_order ASC, id ASC`)
    ]);

    const payload = formatPublicGameData({
      meta: metaRows[0] || { content_version: 1, updated_at: null },
      glossaryRows,
      lessonRows,
      drillRows,
      bannerRows,
      eventRows,
      lang
    });
    sendJson(res, 200, payload);
  } catch (err) {
    handleError(res, err, '無法讀取遊戲資料');
  }
}
