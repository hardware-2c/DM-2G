-- DM-2G 後台內容最終精簡版：取自 Preview 後台 content_version 28（2027-01-01 定稿）。
-- develop／main 合入後沿用這份內容：名詞 12、教學 5、訓練 1，不在清單內的舊種子會移除。
-- 只寫入從未在 /admin 編修過的資料庫；cms_audit_logs 一旦有紀錄就整份略過，不覆寫人手編修。可重複執行。

DO $migration$
DECLARE
  content CONSTANT JSONB := $cms${
  "glossary": [
    {"term_key": "basic_attack", "category": "battle", "label_zh": "普通攻擊", "label_cn": "普通攻击", "label_en": "", "label_pt": "", "note": "恢復戰技點的基礎攻擊"},
    {"term_key": "break_effect", "category": "battle", "label_zh": "擊破特攻", "label_cn": "击破特攻", "label_en": "", "label_pt": "", "note": "提升擊破傷害的屬性"},
    {"term_key": "combat_skill", "category": "battle", "label_zh": "戰技", "label_cn": "战技", "label_en": "", "label_pt": "", "note": "消耗戰技點施放"},
    {"term_key": "lesson_catalog", "category": "system", "label_zh": "教學目錄", "label_cn": "教学目录", "label_en": "", "label_pt": "", "note": "教學頁面目錄分類名稱"},
    {"term_key": "skill_point", "category": "battle", "label_zh": "戰技點", "label_cn": "战技点", "label_en": "", "label_pt": "", "note": "全隊共用戰鬥資源"},
    {"term_key": "tactical_training", "category": "system", "label_zh": "戰術訓練", "label_cn": "战术训练", "label_en": "", "label_pt": "", "note": "教學頁面訓練分類名稱"},
    {"term_key": "term_sys_001", "category": "battle", "label_zh": "智樞", "label_cn": "", "label_en": "", "label_pt": "", "note": "來自教學目錄 T001，其他語系待補"},
    {"term_key": "term_sys_002", "category": "battle", "label_zh": "命途", "label_cn": "", "label_en": "", "label_pt": "", "note": "來自教學目錄 T001，其他語系待補"},
    {"term_key": "term_sys_003", "category": "system", "label_zh": "常時傳略", "label_cn": "", "label_en": "", "label_pt": "", "note": "來自教學目錄 T002，其他語系待補"},
    {"term_key": "term_sys_004", "category": "system", "label_zh": "訊息", "label_cn": "", "label_en": "", "label_pt": "", "note": "來自教學目錄 T003，其他語系待補"},
    {"term_key": "term_sys_005", "category": "system", "label_zh": "命路群像", "label_cn": "", "label_en": "", "label_pt": "", "note": "來自教學目錄 T004，其他語系待補"},
    {"term_key": "term_sys_006", "category": "system", "label_zh": "命路歧途", "label_cn": "", "label_en": "", "label_pt": "", "note": "來自教學目錄 T004，其他語系待補"}
  ],
  "lessons": [
    {"id": "points", "category": "battle", "sort_order": 1, "title": {"zh": "{{term:skill_point}}", "cn": "", "en": "", "pt": ""}, "pages": [{"image": "/assets/lesson/points.jpg", "text": {"zh": "{{term:skill_point}}由全隊共用。戰鬥開始時有 3 點，最多可累積至 5 點。", "cn": "", "en": "", "pt": ""}}, {"image": "/assets/lesson/gain.jpg", "text": {"zh": "一般情況下，普攻恢復 1 點，{{term:combat_skill}}消耗 1 點。若下一位隊員需要使用{{term:combat_skill}}，可以先用普攻留下{{term:skill_point}}。", "cn": "", "en": "", "pt": ""}}], "enabled": true},
    {"id": "T001", "category": "system", "sort_order": 8, "title": {"zh": "{{term:term_sys_001}}", "cn": "", "en": "", "pt": ""}, "pages": [{"image": "", "text": {"zh": "使用後可以提升各項能力。當{{term:term_sys_001}}與使用者的［{{term:term_sys_002}}一致］時，會覺醒額外的力量⋯⋯", "cn": "", "en": "", "pt": ""}}], "enabled": true},
    {"id": "T002", "category": "system", "sort_order": 9, "title": {"zh": "{{term:term_sys_003}}", "cn": "", "en": "", "pt": ""}, "pages": [{"image": "", "text": {"zh": "在探索的過程中，會遇到各式各樣的玩法。這些玩法會收錄在［{{term:term_sys_003}}］中，以供快速檢索和體驗。", "cn": "", "en": "", "pt": ""}}], "enabled": true},
    {"id": "T003", "category": "system", "sort_order": 10, "title": {"zh": "{{term:term_sys_004}}", "cn": "", "en": "", "pt": ""}, "pages": [{"image": "", "text": {"zh": "探索中結交的夥伴，可以透過［{{term:term_sys_004}}］一同分享各種見聞和趣事。", "cn": "", "en": "", "pt": ""}}, {"image": "", "text": {"zh": "點選夥伴的名字即可查看{{term:term_sys_004}}。", "cn": "", "en": "", "pt": ""}}], "enabled": true},
    {"id": "T004", "category": "system", "sort_order": 11, "title": {"zh": "{{term:term_sys_005}}", "cn": "", "en": "", "pt": ""}, "pages": [{"image": "", "text": {"zh": "隨着故事進行，你將有機會以其他角色視覺繼續推進故事。首次進入對應視覺時，隊伍首位將自動切換為對應視覺角色。", "cn": "", "en": "", "pt": ""}}, {"image": "", "text": {"zh": "在【{{term:term_sys_006}}】頁面下，你可以查看目前正在進行的任務或已完成的任務分別屬於哪一角色視角。", "cn": "", "en": "", "pt": ""}}, {"image": "", "text": {"zh": "若需要切換視角繼續推進故事，請點選此處以進入【{{term:term_sys_005}}】。", "cn": "", "en": "", "pt": ""}}, {"image": "", "text": {"zh": "在命", "cn": "", "en": "", "pt": ""}}], "enabled": true}
  ],
  "drills": [
    {"id": "F001", "category": "basic", "sort_order": 1, "title": {"zh": "{{term:combat_skill}}與{{term:skill_point}}", "cn": "", "en": "", "pt": ""}, "image": "/assets/lesson/points.jpg", "summary": {"zh": "［{{term:skill_point}}］為［全隊共用］，施放［{{term:combat_skill}}］需要［消耗{{term:skill_point}}］，發動［{{term:basic_attack}}］則可以［恢復{{term:skill_point}}］。", "cn": "", "en": "", "pt": ""}, "mechanic": {"zh": "敵方只會受到［{{term:combat_skill}}］傷害傷害，使用［{{term:combat_skill}}］擊敗敵人", "cn": "", "en": "", "pt": ""}, "guides": [{"step": 1, "text": {"zh": "［{{term:skill_point}}］是［全隊共用］的戰鬥資源", "cn": "", "en": "", "pt": ""}, "trigger": ""}, {"step": 2, "text": {"zh": "［消耗{{term:skill_point}}］可以使用［{{term:combat_skill}}］", "cn": "", "en": "", "pt": ""}, "trigger": ""}, {"step": 3, "text": {"zh": "這裏是關卡的［目標提示］，點選可以了解［機制說明］", "cn": "", "en": "", "pt": ""}, "trigger": ""}], "rewards": [{"icon": "special", "count": 30}, {"icon": "catalog", "count": 5}, {"icon": "adventure", "count": 1500}], "note": "", "enabled": true}
  ]
}$cms$::jsonb;
BEGIN
  LOCK TABLE public.cms_audit_logs IN SHARE ROW EXCLUSIVE MODE;

  IF EXISTS (SELECT 1 FROM public.cms_audit_logs) THEN
    RAISE NOTICE '此資料庫已有後台編修紀錄，保留現有內容';
    RETURN;
  END IF;

  DELETE FROM public.glossary_terms
  WHERE term_key NOT IN (SELECT item->>'term_key' FROM jsonb_array_elements(content->'glossary') AS item);
  DELETE FROM public.cms_lessons
  WHERE id NOT IN (SELECT item->>'id' FROM jsonb_array_elements(content->'lessons') AS item);
  DELETE FROM public.cms_drills
  WHERE id NOT IN (SELECT item->>'id' FROM jsonb_array_elements(content->'drills') AS item);

  INSERT INTO public.glossary_terms (term_key, category, label_zh, label_cn, label_en, label_pt, note)
  SELECT term_key, category, label_zh, label_cn, label_en, label_pt, note
  FROM jsonb_to_recordset(content->'glossary')
    AS r(term_key TEXT, category TEXT, label_zh TEXT, label_cn TEXT, label_en TEXT, label_pt TEXT, note TEXT)
  ON CONFLICT (term_key) DO UPDATE SET
    category = EXCLUDED.category,
    label_zh = EXCLUDED.label_zh,
    label_cn = EXCLUDED.label_cn,
    label_en = EXCLUDED.label_en,
    label_pt = EXCLUDED.label_pt,
    note = EXCLUDED.note,
    updated_at = NOW();

  INSERT INTO public.cms_lessons (id, category, sort_order, title, pages, enabled)
  SELECT id, category, sort_order, title, pages, enabled
  FROM jsonb_to_recordset(content->'lessons')
    AS r(id TEXT, category TEXT, sort_order INTEGER, title JSONB, pages JSONB, enabled BOOLEAN)
  ON CONFLICT (id) DO UPDATE SET
    category = EXCLUDED.category,
    sort_order = EXCLUDED.sort_order,
    title = EXCLUDED.title,
    pages = EXCLUDED.pages,
    enabled = EXCLUDED.enabled,
    updated_at = NOW();

  INSERT INTO public.cms_drills (id, category, sort_order, title, image, summary, mechanic, guides, rewards, note, enabled)
  SELECT id, category, sort_order, title, image, summary, mechanic, guides, rewards, note, enabled
  FROM jsonb_to_recordset(content->'drills')
    AS r(id TEXT, category TEXT, sort_order INTEGER, title JSONB, image TEXT, summary JSONB, mechanic JSONB,
         guides JSONB, rewards JSONB, note TEXT, enabled BOOLEAN)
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
    updated_at = NOW();

  INSERT INTO public.cms_meta (id, content_version, updated_at)
  VALUES (1, 28, NOW())
  ON CONFLICT (id) DO UPDATE SET
    content_version = GREATEST(public.cms_meta.content_version, 28),
    updated_at = NOW();
END
$migration$;
