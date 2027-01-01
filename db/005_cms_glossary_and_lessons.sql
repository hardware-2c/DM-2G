-- DM-2G 專有名詞規則更新（僅繁體必填、其餘可留空日後補）＋匯入最新教學填寫表內容（冪等）

ALTER TABLE public.glossary_terms
  ALTER COLUMN label_cn SET DEFAULT '',
  ALTER COLUMN label_en SET DEFAULT '',
  ALTER COLUMN label_pt SET DEFAULT '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'chk_glossary_label_zh_nonempty'
      AND conrelid = 'public.glossary_terms'::regclass
  ) THEN
    ALTER TABLE public.glossary_terms
      ADD CONSTRAINT chk_glossary_label_zh_nonempty CHECK (btrim(label_zh) <> '');
  END IF;
END
$$;

-- 新增 6 筆來自教學填寫表的系統專有名詞（僅繁體必填，其餘語系留空待後台人手補齊）
INSERT INTO public.glossary_terms (term_key, category, label_zh, label_cn, label_en, label_pt, note)
VALUES
  ('term_sys_001', 'system', '智樞', '', '', '', '來自教學目錄 T001，其他語系待補'),
  ('term_sys_002', 'system', '命途', '', '', '', '來自教學目錄 T001，其他語系待補'),
  ('term_sys_003', 'system', '常時傳略', '', '', '', '來自教學目錄 T002，其他語系待補'),
  ('term_sys_004', 'system', '訊息', '', '', '', '來自教學目錄 T003，其他語系待補'),
  ('term_sys_005', 'system', '命路群像', '', '', '', '來自教學目錄 T004，其他語系待補'),
  ('term_sys_006', 'system', '命路歧途', '', '', '', '來自教學目錄 T004，其他語系待補')
ON CONFLICT (term_key) DO NOTHING;

-- 新增／更新來自教學填寫表的 4 筆系統教學（保留既有 points..news 1–7；原文一字不差保留）
INSERT INTO public.cms_lessons (id, category, sort_order, title, pages, enabled, updated_at)
VALUES
  (
    'T001', 'system', 8,
    '{"zh":"{{term:term_sys_001}}","cn":"","en":"","pt":""}'::jsonb,
    '[
      {"image":"","text":{"zh":"使用後可以提升各項能力。當{{term:term_sys_001}}與使用者的［{{term:term_sys_002}}一致］時，會覺醒額外的力量⋯⋯","cn":"","en":"","pt":""}}
    ]'::jsonb,
    TRUE, NOW()
  ),
  (
    'T002', 'system', 9,
    '{"zh":"{{term:term_sys_003}}","cn":"","en":"","pt":""}'::jsonb,
    '[
      {"image":"","text":{"zh":"在探索的過程中，會遇到各式各樣的玩法。這些玩法會收錄在［{{term:term_sys_003}}］中，以供快速檢索和體驗。","cn":"","en":"","pt":""}}
    ]'::jsonb,
    TRUE, NOW()
  ),
  (
    'T003', 'system', 10,
    '{"zh":"{{term:term_sys_004}}","cn":"","en":"","pt":""}'::jsonb,
    '[
      {"image":"","text":{"zh":"探索中結交的夥伴，可以透過［{{term:term_sys_004}}］一同分享各種見聞和趣事。","cn":"","en":"","pt":""}},
      {"image":"","text":{"zh":"點選夥伴的名字即可查看{{term:term_sys_004}}。","cn":"","en":"","pt":""}}
    ]'::jsonb,
    TRUE, NOW()
  ),
  (
    'T004', 'system', 11,
    '{"zh":"{{term:term_sys_005}}","cn":"","en":"","pt":""}'::jsonb,
    '[
      {"image":"","text":{"zh":"隨着故事進行，你將有機會以其他角色視覺繼續推進故事。首次進入對應視覺時，隊伍首位將自動切換為對應視覺角色。","cn":"","en":"","pt":""}},
      {"image":"","text":{"zh":"在【{{term:term_sys_006}}】頁面下，你可以查看目前正在進行的任務或已完成的任務分別屬於哪一角色視角。","cn":"","en":"","pt":""}},
      {"image":"","text":{"zh":"若需要切換視角繼續推進故事，請點選此處以進入【{{term:term_sys_005}}】。","cn":"","en":"","pt":""}},
      {"image":"","text":{"zh":"在命","cn":"","en":"","pt":""}}
    ]'::jsonb,
    TRUE, NOW()
  )
ON CONFLICT (id) DO UPDATE SET
  category = EXCLUDED.category,
  sort_order = EXCLUDED.sort_order,
  title = EXCLUDED.title,
  pages = EXCLUDED.pages,
  enabled = EXCLUDED.enabled,
  updated_at = NOW();

-- 戰術訓練：移除舊編號 T001，匯入最新 F001（統一使用［］重點標記）
DELETE FROM public.cms_drills WHERE id = 'T001';

INSERT INTO public.cms_drills (id, category, sort_order, title, image, summary, mechanic, guides, rewards, note, enabled, updated_at)
VALUES (
  'F001', 'basic', 1,
  '{"zh":"{{term:combat_skill}}與{{term:skill_point}}","cn":"","en":"","pt":""}'::jsonb,
  '/assets/lesson/points.jpg',
  '{"zh":"［{{term:skill_point}}］為［全隊共用］，施放［{{term:combat_skill}}］需要［消耗{{term:skill_point}}］，發動［{{term:basic_attack}}］則可以［恢復{{term:skill_point}}］。","cn":"","en":"","pt":""}'::jsonb,
  '{"zh":"敵方只會受到［{{term:combat_skill}}］傷害傷害，使用［{{term:combat_skill}}］擊敗敵人","cn":"","en":"","pt":""}'::jsonb,
  '[
    {"step":1,"text":{"zh":"［{{term:skill_point}}］是［全隊共用］的戰鬥資源","cn":"","en":"","pt":""},"trigger":""},
    {"step":2,"text":{"zh":"［消耗{{term:skill_point}}］可以使用［{{term:combat_skill}}］","cn":"","en":"","pt":""},"trigger":""},
    {"step":3,"text":{"zh":"這裏是關卡的［目標提示］，點選可以了解［機制說明］","cn":"","en":"","pt":""},"trigger":""}
  ]'::jsonb,
  '[{"icon":"special","count":30},{"icon":"catalog","count":5},{"icon":"adventure","count":1500}]'::jsonb,
  '',
  TRUE, NOW()
)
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

-- 將其餘 5 筆範本戰術訓練的【】統一轉為［］，維持全站一致重點語法
UPDATE public.cms_drills
SET
  summary = translate(summary::text, '【】', '［］')::jsonb,
  mechanic = translate(mechanic::text, '【】', '［］')::jsonb,
  guides = translate(guides::text, '【】', '［］')::jsonb,
  updated_at = NOW()
WHERE id IN ('limit', 'last', 'bonus', 'order', 'delay')
  AND (summary::text LIKE '%【%' OR mechanic::text LIKE '%【%' OR guides::text LIKE '%【%');

-- 遞增內容版本號，讓小程序自動拉取最新資料
INSERT INTO public.cms_meta (id, content_version, updated_at)
VALUES (1, 2, NOW())
ON CONFLICT (id) DO UPDATE SET
  content_version = public.cms_meta.content_version + 1,
  updated_at = NOW();
