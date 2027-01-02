-- DM-2G 管理員 0 開頭 9 位 ID、固定 Develop 測試服與動態內測最新版網址（可重複執行，冪等）

CREATE SEQUENCE IF NOT EXISTS public.admin_account_id_seq
  START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 99999999 NO CYCLE;

ALTER TABLE public.cms_meta
  ADD COLUMN IF NOT EXISTS internal_api_base TEXT NOT NULL DEFAULT '';

ALTER TABLE public.cms_meta
  DROP CONSTRAINT IF EXISTS chk_cms_meta_internal_api_base;

ALTER TABLE public.cms_meta
  ADD CONSTRAINT chk_cms_meta_internal_api_base CHECK (
    internal_api_base = ''
    OR internal_api_base ~ '^https://[^[:space:]/]+$'
  );

INSERT INTO public.cms_meta (id, content_version, internal_api_base)
VALUES (1, 1, '')
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.enforce_user_server_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.account_type = 'test' THEN
      NEW.server_region := 'Develop';
      NEW.server_locked_at := COALESCE(NEW.server_locked_at, NOW());
    ELSIF NEW.server_region IS NOT NULL THEN
      NEW.server_locked_at := COALESCE(NEW.server_locked_at, NOW());
    ELSE
      NEW.server_locked_at := NULL;
    END IF;
    IF NEW.uid IS NOT NULL THEN
      IF NEW.server_region IS NULL THEN
        RAISE EXCEPTION 'server_region is required before assigning uid' USING ERRCODE = '23514';
      END IF;
      NEW.character_created_at := COALESCE(NEW.character_created_at, NOW());
    ELSE
      NEW.character_created_at := NULL;
    END IF;
    RETURN NEW;
  END IF;

  IF COALESCE(current_setting('dm2g.allow_admin_promotion', true), '') = 'on' THEN
    IF NEW.is_admin IS DISTINCT FROM TRUE
       OR NEW.account_type IS DISTINCT FROM 'test'
       OR NEW.server_region IS DISTINCT FROM 'Develop'
       OR NEW.account_id IS NULL
       OR NEW.account_id < 1
       OR NEW.account_id > 99999999
       OR (NEW.uid IS NOT NULL AND (NEW.uid < 1 OR NEW.uid > 99999999)) THEN
      RAISE EXCEPTION 'admin promotion must set test/Develop and 0-prefixed ids' USING ERRCODE = '23514';
    END IF;
    NEW.server_locked_at := COALESCE(OLD.server_locked_at, NOW());
    IF NEW.uid IS NOT NULL THEN
      NEW.character_created_at := COALESCE(OLD.character_created_at, NOW());
    ELSE
      NEW.character_created_at := NULL;
    END IF;
    NEW.updated_at := NOW();
    RETURN NEW;
  END IF;

  IF OLD.account_id IS NOT NULL AND NEW.account_id IS DISTINCT FROM OLD.account_id THEN
    RAISE EXCEPTION 'account_id cannot be changed once assigned' USING ERRCODE = '23514';
  END IF;

  IF OLD.account_type = 'test' THEN
    IF NEW.account_type IS DISTINCT FROM 'test' OR NEW.server_region IS DISTINCT FROM 'Develop' THEN
      RAISE EXCEPTION 'test account server is fixed to Develop' USING ERRCODE = '23514';
    END IF;
    NEW.server_locked_at := OLD.server_locked_at;
  ELSE
    IF NEW.account_type IS DISTINCT FROM 'normal' THEN
      RAISE EXCEPTION 'account_type cannot be changed' USING ERRCODE = '23514';
    END IF;
    IF OLD.server_region IS NOT NULL THEN
      IF NEW.server_region IS DISTINCT FROM OLD.server_region THEN
        RAISE EXCEPTION 'server_region cannot be changed after selection' USING ERRCODE = '23514';
      END IF;
      NEW.server_locked_at := OLD.server_locked_at;
    ELSIF NEW.server_region IS NOT NULL THEN
      NEW.server_locked_at := COALESCE(NEW.server_locked_at, NOW());
    END IF;
  END IF;

  IF OLD.uid IS NOT NULL THEN
    IF NEW.uid IS DISTINCT FROM OLD.uid THEN
      RAISE EXCEPTION 'uid cannot be changed once assigned' USING ERRCODE = '23514';
    END IF;
    NEW.character_created_at := OLD.character_created_at;
  ELSIF NEW.uid IS NOT NULL THEN
    IF NEW.server_region IS NULL THEN
      RAISE EXCEPTION 'server_region is required before assigning uid' USING ERRCODE = '23514';
    END IF;
    NEW.character_created_at := COALESCE(NEW.character_created_at, NOW());
  ELSE
    NEW.character_created_at := NULL;
  END IF;

  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.promote_user_to_admin(p_username_lower TEXT)
RETURNS TABLE(
  id UUID,
  username TEXT,
  account_id BIGINT,
  uid BIGINT,
  account_type TEXT,
  server_region TEXT,
  is_admin BOOLEAN
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_max_aid BIGINT;
  v_max_uid BIGINT;
BEGIN
  PERFORM set_config('dm2g.allow_admin_promotion', 'on', true);

  SELECT MAX(u.account_id) INTO v_max_aid
  FROM public.users u
  WHERE u.account_id BETWEEN 1 AND 99999999;

  IF v_max_aid IS NULL THEN
    PERFORM setval('public.admin_account_id_seq', 1, false);
  ELSE
    PERFORM setval('public.admin_account_id_seq', GREATEST(v_max_aid, 1), true);
  END IF;

  SELECT MAX(u.uid) INTO v_max_uid
  FROM public.users u
  WHERE u.server_region = 'Develop' AND u.uid BETWEEN 1 AND 99999999;

  IF v_max_uid IS NULL THEN
    PERFORM setval('public.uid_seq_develop', 1, false);
  ELSE
    PERFORM setval('public.uid_seq_develop', GREATEST(v_max_uid, 1), true);
  END IF;

  RETURN QUERY
  UPDATE public.users u
  SET is_admin = TRUE,
      account_type = 'test',
      server_region = 'Develop',
      server_locked_at = COALESCE(u.server_locked_at, NOW()),
      account_id = CASE
        WHEN u.account_id BETWEEN 1 AND 99999999 THEN u.account_id
        ELSE nextval('public.admin_account_id_seq')
      END,
      uid = CASE
        WHEN u.uid IS NULL THEN NULL
        WHEN u.uid BETWEEN 1 AND 99999999 THEN u.uid
        ELSE public.allocate_server_uid('Develop')
      END,
      character_created_at = CASE
        WHEN u.uid IS NOT NULL THEN COALESCE(u.character_created_at, NOW())
        ELSE NULL
      END,
      updated_at = NOW()
  WHERE u.username_lower = LOWER(BTRIM(p_username_lower))
  RETURNING u.id, u.username, u.account_id, u.uid, u.account_type, u.server_region, u.is_admin;

  PERFORM set_config('dm2g.allow_admin_promotion', 'off', true);
END;
$$;

DO $$
DECLARE
  v_max_aid BIGINT;
  v_max_uid BIGINT;
  r RECORD;
BEGIN
  SELECT MAX(account_id) INTO v_max_aid
  FROM public.users
  WHERE account_id BETWEEN 1 AND 99999999;

  IF v_max_aid IS NULL THEN
    PERFORM setval('public.admin_account_id_seq', 1, false);
  ELSE
    PERFORM setval('public.admin_account_id_seq', GREATEST(v_max_aid, 1), true);
  END IF;

  SELECT MAX(uid) INTO v_max_uid
  FROM public.users
  WHERE server_region = 'Develop' AND uid BETWEEN 1 AND 99999999;

  IF v_max_uid IS NULL THEN
    PERFORM setval('public.uid_seq_develop', 1, false);
  ELSE
    PERFORM setval('public.uid_seq_develop', GREATEST(v_max_uid, 1), true);
  END IF;

  PERFORM set_config('dm2g.allow_admin_promotion', 'on', true);

  FOR r IN
    SELECT id, account_id, uid, server_region, account_type, is_admin, server_locked_at, character_created_at
    FROM public.users
    WHERE is_admin = TRUE OR username_lower = 'shimianyizhimiao'
    ORDER BY created_at ASC, id ASC
  LOOP
    UPDATE public.users u
    SET is_admin = TRUE,
        account_type = 'test',
        server_region = 'Develop',
        server_locked_at = COALESCE(u.server_locked_at, NOW()),
        account_id = CASE
          WHEN u.account_id BETWEEN 1 AND 99999999 THEN u.account_id
          ELSE nextval('public.admin_account_id_seq')
        END,
        uid = CASE
          WHEN u.uid IS NULL THEN NULL
          WHEN u.uid BETWEEN 1 AND 99999999 THEN u.uid
          ELSE public.allocate_server_uid('Develop')
        END,
        character_created_at = CASE
          WHEN u.uid IS NOT NULL THEN COALESCE(u.character_created_at, NOW())
          ELSE NULL
        END,
        updated_at = NOW()
    WHERE u.id = r.id;
  END LOOP;

  PERFORM set_config('dm2g.allow_admin_promotion', 'off', true);
END;
$$;

ALTER TABLE public.users
  DROP CONSTRAINT IF EXISTS users_admin_beta_rules;

ALTER TABLE public.users
  ADD CONSTRAINT users_admin_beta_rules CHECK (
    NOT is_admin
    OR (
      account_type = 'test'
      AND server_region = 'Develop'
      AND account_id BETWEEN 1 AND 99999999
    )
  );

UPDATE public.cms_meta
SET internal_api_base = 'https://dm-2g-git-feat-admin-beta-rimuru0417tempest-9362.vercel.app',
    content_version = 1,
    updated_at = NOW()
WHERE id = 1 AND internal_api_base = '';
