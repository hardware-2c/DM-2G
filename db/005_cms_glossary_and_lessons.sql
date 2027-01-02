-- DM-2G 引用名詞規則更新：僅繁體必填、其餘可留空日後補（冪等；內容見 db/006_cms_final_content.sql）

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
