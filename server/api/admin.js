import crypto from 'node:crypto';
import { query } from '../lib/db.js';
import {
  ADMIN_RESET_TTL_SECONDS,
  RESET_MAX_ATTEMPTS,
  authenticateRequest,
  formatAccountId,
  formatUid,
  generateAdminResetCode,
  hashResetCode,
  normalizeInternalApiBase,
  validateInternalApiBase,
  validateResetIdentifier
} from '../lib/auth.js';
import { getMailTransportMode, isMailConfigured } from '../lib/mail.js';
import {
  CLIENT_UI_TERM_REFS,
  GLOSSARY_TERM_CATEGORIES,
  ITEM_SUBCATEGORIES,
  computeGlossaryUsage,
  formatAuditRow,
  formatBannerRow,
  formatDrillRow,
  formatEventRow,
  formatGlossaryRow,
  formatLessonRow,
  generateTermKey,
  validateBannerInput,
  validateDrillInput,
  validateEntityId,
  validateEventInput,
  validateGlossaryInput,
  validateLessonInput,
  TERM_KEY_PATTERN
} from '../lib/cms.js';
import { handleCors, handleError, HttpError, readJsonBody, requireMethod, sendJson } from '../lib/http.js';

function setNoIndexHeaders(res) {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('Cache-Control', 'no-store');
}

function digestSecret(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest();
}

function verifyAdminAccessKey(req) {
  const configured = typeof process.env.ADMIN_ACCESS_KEY === 'string'
    ? process.env.ADMIN_ACCESS_KEY.trim()
    : '';
  if (!configured) return true;
  const headers = (req && req.headers) || {};
  const supplied = headers['x-admin-key'] || headers['X-Admin-Key'] || '';
  if (typeof supplied !== 'string' || !supplied) return false;
  return crypto.timingSafeEqual(digestSecret(supplied), digestSecret(configured));
}

async function requireAdmin(req, res) {
  if (!verifyAdminAccessKey(req)) {
    sendJson(res, 403, { code: 'ADMIN_KEY_REQUIRED', error: '管理存取金鑰無效或未提供' });
    return null;
  }
  const session = await authenticateRequest(req);
  if (!session) {
    sendJson(res, 401, { code: 'UNAUTHORIZED', error: '登入階段已失效，請重新登入' });
    return null;
  }
  if (!session.row || !session.row.is_admin) {
    sendJson(res, 403, { code: 'FORBIDDEN', error: '此帳號不具備管理員權限' });
    return null;
  }
  return session;
}

async function bumpMetaAndAudit(actor, action, entityType, entityId, summary) {
  let metaRows = await query(
    `UPDATE public.cms_meta
     SET content_version = 1, updated_at = NOW(), updated_by = $1
     WHERE id = 1
     RETURNING content_version, updated_at`,
    [actor.row.id]
  );
  if (!metaRows.length) {
    metaRows = await query(
      `INSERT INTO public.cms_meta (id, content_version, updated_at, updated_by)
       VALUES (1, 1, NOW(), $1)
       ON CONFLICT (id) DO UPDATE
       SET content_version = 1, updated_at = NOW(), updated_by = $1
       RETURNING content_version, updated_at`,
      [actor.row.id]
    );
  }
  await query(
    `INSERT INTO public.cms_audit_logs (actor_id, actor_username, action, entity_type, entity_id, summary)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [actor.row.id, actor.row.username || '', action, entityType, entityId, summary]
  );
  const meta = metaRows[0] || { content_version: 1, updated_at: new Date().toISOString() };
  return {
    version: Number(meta.content_version) || 1,
    updatedAt: meta.updated_at ? new Date(meta.updated_at).toISOString() : ''
  };
}

async function loadAllContent() {
  const [metaRows, glossaryRows, lessonRows, drillRows, bannerRows, eventRows, auditRows, adminRows] = await Promise.all([
    query(`SELECT content_version, internal_api_base, updated_at FROM public.cms_meta WHERE id = 1 LIMIT 1`),
    query(`SELECT term_key, category, sub_category, item_props, label_zh, label_cn, label_en, label_pt, note, updated_at FROM public.glossary_terms ORDER BY category ASC, sub_category ASC, term_key ASC`),
    query(`SELECT id, category, sort_order, title, pages, enabled, updated_at FROM public.cms_lessons ORDER BY sort_order ASC, id ASC`),
    query(`SELECT id, category, sort_order, title, image, summary, mechanic, guides, rewards, note, enabled, updated_at FROM public.cms_drills ORDER BY sort_order ASC, id ASC`),
    query(`SELECT id, pool_type, title, description, image, featured_items, start_at, end_at, sort_order, enabled, updated_at FROM public.cms_banners ORDER BY sort_order ASC, id ASC`),
    query(`SELECT id, event_type, title, description, image, rewards, start_at, end_at, sort_order, enabled, updated_at FROM public.cms_events ORDER BY sort_order ASC, id ASC`),
    query(`SELECT id, actor_username, action, entity_type, entity_id, summary, created_at FROM public.cms_audit_logs ORDER BY id DESC LIMIT 100`),
    query(`SELECT id, username, account_id, uid, account_type, server_region, created_at FROM public.users WHERE is_admin = TRUE ORDER BY account_id ASC, created_at ASC`)
  ]);
  const meta = metaRows[0] || { content_version: 1, internal_api_base: '', updated_at: null };
  return {
    meta: {
      version: Number(meta.content_version) || 1,
      updatedAt: meta.updated_at ? new Date(meta.updated_at).toISOString() : ''
    },
    internalApiBase: normalizeInternalApiBase(meta.internal_api_base || ''),
    adminRows: Array.isArray(adminRows) ? adminRows : [],
    glossaryRows,
    lessonRows,
    drillRows,
    bannerRows,
    eventRows,
    auditRows
  };
}

export default async function handler(req, res) {
  setNoIndexHeaders(res);
  if (handleCors(req, res)) return;
  if (!requireMethod(req, res, ['GET', 'POST', 'PATCH'])) return;

  try {
    const session = await requireAdmin(req, res);
    if (!session) return;

    if (req.method === 'GET') {
      const data = await loadAllContent();
      const glossaryUsage = computeGlossaryUsage(data.glossaryRows, {
        lessons: data.lessonRows,
        drills: data.drillRows,
        banners: data.bannerRows,
        events: data.eventRows,
        ui: CLIENT_UI_TERM_REFS
      });
      const formattedGlossary = data.glossaryRows.map(formatGlossaryRow);
      const envInternalBase = normalizeInternalApiBase(process.env.INTERNAL_API_BASE || '');
      const effectiveInternalApiBase = data.internalApiBase || envInternalBase;
      const internalApiBaseSource = data.internalApiBase ? 'db' : (envInternalBase ? 'env' : 'none');
      sendJson(res, 200, {
        meta: data.meta,
        admin: {
          username: session.user.username,
          accountId: session.user.accountId,
          uid: session.user.uid
        },
        requiresAccessKey: Boolean(process.env.ADMIN_ACCESS_KEY && process.env.ADMIN_ACCESS_KEY.trim()),
        mailConfigured: isMailConfigured(),
        mailMode: getMailTransportMode(),
        internalApiBase: data.internalApiBase,
        effectiveInternalApiBase,
        internalApiBaseSource,
        admins: data.adminRows.map(row => ({
          username: row.username || '',
          accountId: formatAccountId(row.account_id),
          uid: formatUid(row.uid),
          accountType: row.account_type === 'test' ? 'test' : 'normal',
          server: row.server_region || '',
          createdAt: row.created_at ? new Date(row.created_at).toISOString() : ''
        })),
        glossaryTermCategories: GLOSSARY_TERM_CATEGORIES,
        itemSubcategories: ITEM_SUBCATEGORIES,
        glossary: formattedGlossary,
        items: formattedGlossary.filter(item => item.category === 'item'),
        glossaryUsage,
        lessons: data.lessonRows.map(formatLessonRow),
        drills: data.drillRows.map(formatDrillRow),
        banners: data.bannerRows.map(formatBannerRow),
        events: data.eventRows.map(formatEventRow),
        auditLogs: data.auditRows.map(formatAuditRow)
      });
      return;
    }

    const body = await readJsonBody(req, 131072);
    const entity = typeof body.entity === 'string' ? body.entity.trim() : '';
    const action = typeof body.action === 'string' ? body.action.trim() : 'upsert';
    const payload = body.data && typeof body.data === 'object' ? body.data : body;

    if (entity === 'accountReset') {
      if (action !== 'issue') {
        throw new HttpError(400, 'INVALID_ACTION', '不支援的管理操作');
      }
      const ident = validateResetIdentifier(payload.account);
      let userRows = await query(
        `SELECT id, username, account_id, uid, server_region, account_type, email
         FROM public.users
         WHERE ${ident.type === 'email' ? 'LOWER(email) = $1' : 'username_lower = $1'}
         LIMIT 1`,
        [ident.value]
      );
      if (!userRows.length && ident.type === 'email') {
        userRows = await query(
          `SELECT id, username, account_id, uid, server_region, account_type, email
           FROM public.users
           WHERE username_lower = $1
           LIMIT 1`,
          [ident.value]
        );
      }
      if (!userRows.length) {
        sendJson(res, 404, { code: 'USER_NOT_FOUND', error: '找不到指定帳號' });
        return;
      }
      const target = userRows[0];
      const { raw, formatted } = generateAdminResetCode();
      const codeHash = hashResetCode(target.id, raw);
      await query(
        `UPDATE public.password_reset_codes
         SET consumed_at = NOW()
         WHERE user_id = $1 AND consumed_at IS NULL`,
        [target.id]
      );
      const inserted = await query(
        `INSERT INTO public.password_reset_codes
           (user_id, channel, code_hash, target_hint, max_attempts, issued_by, expires_at)
         VALUES ($1, 'admin', $2, $3, $4, $5, NOW() + ($6::text || ' seconds')::interval)
         RETURNING expires_at`,
        [target.id, codeHash, target.username || '', RESET_MAX_ATTEMPTS, session.row.id, ADMIN_RESET_TTL_SECONDS]
      );
      await query(
        `INSERT INTO public.cms_audit_logs (actor_id, actor_username, action, entity_type, entity_id, summary)
         VALUES ($1, $2, 'reset_code', 'user', $3, $4)`,
        [session.row.id, session.row.username || '', target.username || '', `簽發密碼重設碼給帳號 ${target.username || formatAccountId(target.account_id)}`]
      );
      const expiresAt = inserted[0] && inserted[0].expires_at
        ? new Date(inserted[0].expires_at).toISOString()
        : new Date(Date.now() + ADMIN_RESET_TTL_SECONDS * 1000).toISOString();
      sendJson(res, 200, {
        ok: true,
        entity,
        action,
        code: formatted,
        expiresAt,
        expiresIn: ADMIN_RESET_TTL_SECONDS,
        user: {
          username: target.username || '',
          accountId: formatAccountId(target.account_id),
          uid: formatUid(target.uid),
          server: target.server_region || '',
          accountType: target.account_type === 'test' ? 'test' : 'normal',
          hasEmail: Boolean(target.email)
        }
      });
      return;
    }

    if (entity === 'internalConfig') {
      if (action !== 'update') {
        throw new HttpError(400, 'INVALID_ACTION', '不支援的管理操作');
      }
      const nextUrl = validateInternalApiBase(payload.internalApiBase);
      const metaRows = await query(
        `INSERT INTO public.cms_meta (id, content_version, internal_api_base, updated_at, updated_by)
         VALUES (1, 1, $1, NOW(), $2)
         ON CONFLICT (id) DO UPDATE
         SET content_version = 1,
             internal_api_base = EXCLUDED.internal_api_base,
             updated_at = NOW(),
             updated_by = EXCLUDED.updated_by
         RETURNING content_version, internal_api_base, updated_at`,
        [nextUrl, session.row.id]
      );
      await query(
        `INSERT INTO public.cms_audit_logs (actor_id, actor_username, action, entity_type, entity_id, summary)
         VALUES ($1, $2, 'update', 'internal_config', 'internal_api_base', $3)`,
        [
          session.row.id,
          session.row.username || '',
          nextUrl ? `更新管理員內測最新版網址為 ${nextUrl}` : '清除管理員內測最新版網址（恢復預設端點）'
        ]
      );
      const metaRow = metaRows[0] || { content_version: 1, internal_api_base: nextUrl, updated_at: new Date().toISOString() };
      const envValue = normalizeInternalApiBase(process.env.INTERNAL_API_BASE || '');
      const effectiveInternalApiBase = nextUrl || envValue;
      const internalApiBaseSource = nextUrl ? 'db' : (envValue ? 'env' : 'none');
      sendJson(res, 200, {
        ok: true,
        entity,
        action,
        internalApiBase: nextUrl,
        effectiveInternalApiBase,
        internalApiBaseSource,
        meta: {
          version: Number(metaRow.content_version) || 1,
          updatedAt: metaRow.updated_at ? new Date(metaRow.updated_at).toISOString() : ''
        }
      });
      return;
    }

    if (!['glossary', 'item', 'lesson', 'drill', 'banner', 'event'].includes(entity)) {
      throw new HttpError(400, 'INVALID_ENTITY', '不支援的管理資源類型');
    }
    if (!['upsert', 'delete'].includes(action)) {
      throw new HttpError(400, 'INVALID_ACTION', '不支援的管理操作');
    }

    if (action === 'delete') {
      if (entity === 'glossary' || entity === 'item') {
        const isItemEntity = entity === 'item';
        const key = typeof (body.id || payload.key) === 'string' ? String(body.id || payload.key).trim() : '';
        if (!TERM_KEY_PATTERN.test(key)) {
          throw new HttpError(400, 'INVALID_TERM_KEY', isItemEntity ? '道具鍵值格式錯誤' : '名詞鍵值格式錯誤');
        }
        const [lessonRows, drillRows, bannerRows, eventRows, itemRows] = await Promise.all([
          query(`SELECT id, title, pages FROM public.cms_lessons`),
          query(`SELECT id, title, summary, mechanic, guides FROM public.cms_drills`),
          query(`SELECT id, title, description, featured_items FROM public.cms_banners`),
          query(`SELECT id, title, description, rewards FROM public.cms_events`),
          query(`SELECT term_key, category, item_props, label_zh FROM public.glossary_terms WHERE category = 'item'`)
        ]);
        const usage = computeGlossaryUsage([{ term_key: key }], {
          lessons: lessonRows,
          drills: drillRows,
          banners: bannerRows,
          events: eventRows,
          items: itemRows,
          ui: CLIENT_UI_TERM_REFS
        });
        const refs = usage[key] || [];
        if (refs.length > 0) {
          sendJson(res, 409, {
            code: 'TERM_IN_USE',
            error: `此${isItemEntity ? '道具' : '引用名詞'}仍被 ${refs.length} 筆資料引用，請先移除引用後再刪除`,
            references: refs
          });
          return;
        }
        const deleted = isItemEntity
          ? await query(`DELETE FROM public.glossary_terms WHERE term_key = $1 AND category = 'item' RETURNING term_key`, [key])
          : await query(`DELETE FROM public.glossary_terms WHERE term_key = $1 RETURNING term_key`, [key]);
        if (!deleted.length) {
          sendJson(res, 404, { code: 'NOT_FOUND', error: isItemEntity ? '找不到指定的道具' : '找不到指定的引用名詞' });
          return;
        }
        const meta = await bumpMetaAndAudit(
          session,
          'delete',
          isItemEntity ? 'item' : 'glossary',
          key,
          isItemEntity ? `刪除道具 ${key}` : `刪除引用名詞 ${key}`
        );
        sendJson(res, 200, { ok: true, entity, action, id: key, meta });
        return;
      }

      const id = validateEntityId(body.id || payload.id, '項目編號');
      const tableMap = {
        lesson: 'public.cms_lessons',
        drill: 'public.cms_drills',
        banner: 'public.cms_banners',
        event: 'public.cms_events'
      };
      const deleted = await query(`DELETE FROM ${tableMap[entity]} WHERE id = $1 RETURNING id`, [id]);
      if (!deleted.length) {
        sendJson(res, 404, { code: 'NOT_FOUND', error: '找不到指定項目' });
        return;
      }
      const meta = await bumpMetaAndAudit(session, 'delete', entity, id, `刪除 ${entity} ${id}`);
      sendJson(res, 200, { ok: true, entity, action, id, meta });
      return;
    }

    // upsert
    if (entity === 'glossary' || entity === 'item') {
      const isItemEntity = entity === 'item';
      const term = validateGlossaryInput(payload, {
        allowMissingKey: true,
        forceCategory: isItemEntity ? 'item' : ''
      });
      const itemPropsJson = JSON.stringify(term.itemProps);
      let savedRow = null;
      let finalKey = term.key;
      if (!finalKey) {
        const existingRows = await query(`SELECT term_key FROM public.glossary_terms`);
        const existingKeys = new Set(existingRows.map(r => r.term_key));
        for (let attempt = 0; attempt < 5; attempt++) {
          const candidate = generateTermKey(term.labels, existingKeys);
          existingKeys.add(candidate);
          const inserted = await query(
            `INSERT INTO public.glossary_terms (term_key, category, sub_category, item_props, label_zh, label_cn, label_en, label_pt, note, updated_by, updated_at)
             VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9, $10, NOW())
             ON CONFLICT (term_key) DO NOTHING
             RETURNING term_key, category, sub_category, item_props, label_zh, label_cn, label_en, label_pt, note, updated_at`,
            [candidate, term.category, term.subCategory, itemPropsJson, term.labels.zh, term.labels.cn, term.labels.en, term.labels.pt, term.note, session.row.id]
          );
          if (inserted.length) {
            savedRow = inserted[0];
            finalKey = candidate;
            break;
          }
        }
        if (!savedRow) {
          throw new HttpError(500, 'KEY_GEN_FAILED', '系統暫時無法產生唯一名詞鍵值，請重試');
        }
      } else {
        const rows = await query(
          `INSERT INTO public.glossary_terms (term_key, category, sub_category, item_props, label_zh, label_cn, label_en, label_pt, note, updated_by, updated_at)
           VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9, $10, NOW())
           ON CONFLICT (term_key) DO UPDATE SET
             category = EXCLUDED.category,
             sub_category = EXCLUDED.sub_category,
             item_props = EXCLUDED.item_props,
             label_zh = EXCLUDED.label_zh,
             label_cn = EXCLUDED.label_cn,
             label_en = EXCLUDED.label_en,
             label_pt = EXCLUDED.label_pt,
             note = EXCLUDED.note,
             updated_by = EXCLUDED.updated_by,
             updated_at = NOW()
           RETURNING term_key, category, sub_category, item_props, label_zh, label_cn, label_en, label_pt, note, updated_at`,
          [finalKey, term.category, term.subCategory, itemPropsJson, term.labels.zh, term.labels.cn, term.labels.en, term.labels.pt, term.note, session.row.id]
        );
        savedRow = rows[0];
      }
      const meta = await bumpMetaAndAudit(
        session,
        'upsert',
        isItemEntity ? 'item' : 'glossary',
        finalKey,
        `儲存${isItemEntity ? '道具' : '引用名詞'} ${finalKey}（${term.labels.zh}｜cn:${term.labels.cn || '待補'} / en:${term.labels.en || '待補'} / pt:${term.labels.pt || '待補'}）`
      );
      sendJson(res, 200, { ok: true, entity, action, id: finalKey, item: formatGlossaryRow(savedRow), meta });
      return;
    }

    if (entity === 'lesson') {
      const lesson = validateLessonInput(payload);
      const rows = await query(
        `INSERT INTO public.cms_lessons (id, category, sort_order, title, pages, enabled, updated_by, updated_at)
         VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, NOW())
         ON CONFLICT (id) DO UPDATE SET
           category = EXCLUDED.category,
           sort_order = EXCLUDED.sort_order,
           title = EXCLUDED.title,
           pages = EXCLUDED.pages,
           enabled = EXCLUDED.enabled,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()
         RETURNING id, category, sort_order, title, pages, enabled, updated_at`,
        [lesson.id, lesson.category, lesson.sortOrder, JSON.stringify(lesson.title), JSON.stringify(lesson.pages), lesson.enabled, session.row.id]
      );
      const meta = await bumpMetaAndAudit(session, 'upsert', 'lesson', lesson.id, `儲存教學 ${lesson.id}（${lesson.title.zh}）`);
      sendJson(res, 200, { ok: true, entity, action, id: lesson.id, item: formatLessonRow(rows[0]), meta });
      return;
    }

    if (entity === 'drill') {
      const drill = validateDrillInput(payload);
      const rows = await query(
        `INSERT INTO public.cms_drills (id, category, sort_order, title, image, summary, mechanic, guides, rewards, note, enabled, updated_by, updated_at)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9::jsonb, $10, $11, $12, NOW())
         ON CONFLICT (id) DO UPDATE SET
           category = EXCLUDED.category,
           sort_order = EXCLUDED.sort_order,
           title = EXCLUDED.title,
           image = EXCLUDED.image,
           summary = EXCLUDED.summary,
           mechanic = EXCLUDED.mechanic,
           guides = EXCLUDED.guides,
           rewards = EXCLUDED.rewards,
           note = EXCLUDED.note,
           enabled = EXCLUDED.enabled,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()
         RETURNING id, category, sort_order, title, image, summary, mechanic, guides, rewards, note, enabled, updated_at`,
        [
          drill.id, drill.category, drill.sortOrder, JSON.stringify(drill.title), drill.image,
          JSON.stringify(drill.summary), JSON.stringify(drill.mechanic), JSON.stringify(drill.guides),
          JSON.stringify(drill.rewards), drill.note, drill.enabled, session.row.id
        ]
      );
      const meta = await bumpMetaAndAudit(session, 'upsert', 'drill', drill.id, `儲存戰術訓練 ${drill.id}（${drill.title.zh}）`);
      sendJson(res, 200, { ok: true, entity, action, id: drill.id, item: formatDrillRow(rows[0]), meta });
      return;
    }

    if (entity === 'banner') {
      const banner = validateBannerInput(payload);
      const rows = await query(
        `INSERT INTO public.cms_banners (id, pool_type, title, description, image, featured_items, start_at, end_at, sort_order, enabled, updated_by, updated_at)
         VALUES ($1, $2, $3::jsonb, $4::jsonb, $5, $6::jsonb, $7::timestamptz, $8::timestamptz, $9, $10, $11, NOW())
         ON CONFLICT (id) DO UPDATE SET
           pool_type = EXCLUDED.pool_type,
           title = EXCLUDED.title,
           description = EXCLUDED.description,
           image = EXCLUDED.image,
           featured_items = EXCLUDED.featured_items,
           start_at = EXCLUDED.start_at,
           end_at = EXCLUDED.end_at,
           sort_order = EXCLUDED.sort_order,
           enabled = EXCLUDED.enabled,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()
         RETURNING id, pool_type, title, description, image, featured_items, start_at, end_at, sort_order, enabled, updated_at`,
        [
          banner.id, banner.poolType, JSON.stringify(banner.title), JSON.stringify(banner.description),
          banner.image, JSON.stringify(banner.featuredItems), banner.startAt, banner.endAt,
          banner.sortOrder, banner.enabled, session.row.id
        ]
      );
      const meta = await bumpMetaAndAudit(session, 'upsert', 'banner', banner.id, `儲存卡池 ${banner.id}（${banner.title.zh}）`);
      sendJson(res, 200, { ok: true, entity, action, id: banner.id, item: formatBannerRow(rows[0]), meta });
      return;
    }

    if (entity === 'event') {
      const event = validateEventInput(payload);
      const rows = await query(
        `INSERT INTO public.cms_events (id, event_type, title, description, image, rewards, start_at, end_at, sort_order, enabled, updated_by, updated_at)
         VALUES ($1, $2, $3::jsonb, $4::jsonb, $5, $6::jsonb, $7::timestamptz, $8::timestamptz, $9, $10, $11, NOW())
         ON CONFLICT (id) DO UPDATE SET
           event_type = EXCLUDED.event_type,
           title = EXCLUDED.title,
           description = EXCLUDED.description,
           image = EXCLUDED.image,
           rewards = EXCLUDED.rewards,
           start_at = EXCLUDED.start_at,
           end_at = EXCLUDED.end_at,
           sort_order = EXCLUDED.sort_order,
           enabled = EXCLUDED.enabled,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()
         RETURNING id, event_type, title, description, image, rewards, start_at, end_at, sort_order, enabled, updated_at`,
        [
          event.id, event.eventType, JSON.stringify(event.title), JSON.stringify(event.description),
          event.image, JSON.stringify(event.rewards), event.startAt, event.endAt,
          event.sortOrder, event.enabled, session.row.id
        ]
      );
      const meta = await bumpMetaAndAudit(session, 'upsert', 'event', event.id, `儲存活動 ${event.id}（${event.title.zh}）`);
      sendJson(res, 200, { ok: true, entity, action, id: event.id, item: formatEventRow(rows[0]), meta });
    }
  } catch (err) {
    handleError(res, err, '管理操作失敗，請稍後再試');
  }
}
