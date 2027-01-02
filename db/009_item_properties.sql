-- DM-2G 道具屬性欄位（可直接使用、可升級、使用後返還XX）。
-- 冪等遷移：可重複執行，所有 Neon 分支維持 content_version = 1。

DO $mig$
BEGIN
  ALTER TABLE public.glossary_terms
    ADD COLUMN IF NOT EXISTS item_props JSONB NOT NULL DEFAULT '{}'::jsonb;

  ALTER TABLE public.glossary_terms
    DROP CONSTRAINT IF EXISTS chk_glossary_item_props;

  UPDATE public.glossary_terms
  SET item_props = '{}'::jsonb
  WHERE category <> 'item' AND item_props <> '{}'::jsonb;

  UPDATE public.glossary_terms
  SET item_props = CASE
    WHEN term_key = 'item_201' THEN
      '{"canDirectUse":true,"canUpgrade":false,"returnOnUse":{"enabled":true,"itemKey":"item_11","itemLabel":"","count":60}}'::jsonb
    WHEN term_key = 'item_800' THEN
      '{"canDirectUse":true,"canUpgrade":false,"returnOnUse":{"enabled":true,"itemKey":"item_11","itemLabel":"開拓力與1：1複製品","count":60}}'::jsonb
    WHEN sub_category = 'consumable' THEN
      '{"canDirectUse":true,"canUpgrade":false,"returnOnUse":{"enabled":false,"itemKey":"","itemLabel":"","count":0}}'::jsonb
    WHEN sub_category IN ('zhishu', 'zaidao') THEN
      '{"canDirectUse":false,"canUpgrade":true,"returnOnUse":{"enabled":false,"itemKey":"","itemLabel":"","count":0}}'::jsonb
    ELSE
      '{"canDirectUse":false,"canUpgrade":false,"returnOnUse":{"enabled":false,"itemKey":"","itemLabel":"","count":0}}'::jsonb
  END
  WHERE category = 'item' AND item_props = '{}'::jsonb;

  ALTER TABLE public.glossary_terms
    ADD CONSTRAINT chk_glossary_item_props CHECK (
      jsonb_typeof(item_props) = 'object'
      AND (category = 'item' OR item_props = '{}'::jsonb)
    );

  INSERT INTO public.cms_meta (id, content_version, updated_at)
  VALUES (1, 1, NOW())
  ON CONFLICT (id) DO UPDATE SET
    content_version = 1,
    updated_at = NOW();
END
$mig$;
