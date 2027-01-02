CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SEQUENCE IF NOT EXISTS public.account_id_seq START WITH 100000001 INCREMENT BY 1 MINVALUE 100000001 NO CYCLE;
CREATE SEQUENCE IF NOT EXISTS public.admin_account_id_seq START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 99999999 NO CYCLE;
CREATE SEQUENCE IF NOT EXISTS public.uid_seq_develop START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 99999999 NO CYCLE;
CREATE SEQUENCE IF NOT EXISTS public.uid_seq_cn_official START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 99999999 NO CYCLE;
CREATE SEQUENCE IF NOT EXISTS public.uid_seq_cn_channel START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 99999999 NO CYCLE;
CREATE SEQUENCE IF NOT EXISTS public.uid_seq_america START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 99999999 NO CYCLE;
CREATE SEQUENCE IF NOT EXISTS public.uid_seq_europe START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 99999999 NO CYCLE;
CREATE SEQUENCE IF NOT EXISTS public.uid_seq_asia START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 99999999 NO CYCLE;
CREATE SEQUENCE IF NOT EXISTS public.uid_seq_tw_hk_mo START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 99999999 NO CYCLE;

CREATE OR REPLACE FUNCTION public.allocate_server_uid(p_server TEXT)
RETURNS BIGINT
LANGUAGE plpgsql
AS $$
BEGIN
  CASE p_server
    WHEN 'Develop' THEN RETURN nextval('public.uid_seq_develop');
    WHEN 'CN_Official' THEN RETURN 100000000 + nextval('public.uid_seq_cn_official');
    WHEN 'CN_Channel' THEN RETURN 500000000 + nextval('public.uid_seq_cn_channel');
    WHEN 'America' THEN RETURN 600000000 + nextval('public.uid_seq_america');
    WHEN 'Europe' THEN RETURN 700000000 + nextval('public.uid_seq_europe');
    WHEN 'Asia' THEN RETURN 800000000 + nextval('public.uid_seq_asia');
    WHEN 'TW,HK,MO' THEN RETURN 900000000 + nextval('public.uid_seq_tw_hk_mo');
    ELSE
      RAISE EXCEPTION 'unsupported server_region for uid allocation: %', p_server USING ERRCODE = '23514';
  END CASE;
END;
$$;

CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id BIGINT NOT NULL UNIQUE DEFAULT nextval('public.account_id_seq'),
  uid BIGINT NULL UNIQUE,
  username TEXT NOT NULL,
  username_lower TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  email TEXT NULL,
  phone TEXT NULL,
  marketing_subscribed BOOLEAN NOT NULL DEFAULT FALSE,
  targeted_ads BOOLEAN NOT NULL DEFAULT FALSE,
  account_type TEXT NOT NULL DEFAULT 'normal' CHECK (account_type IN ('normal', 'test')),
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  server_region TEXT NULL,
  server_locked_at TIMESTAMPTZ NULL,
  character_created_at TIMESTAMPTZ NULL,
  user_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT users_server_region_by_type CHECK (
    (account_type = 'test' AND server_region = 'Develop')
    OR (
      account_type = 'normal'
      AND (server_region IS NULL OR server_region IN ('CN_Official', 'CN_Channel', 'America', 'Europe', 'Asia', 'TW,HK,MO'))
    )
  ),
  CONSTRAINT users_server_lock_consistency CHECK (
    (server_region IS NULL AND server_locked_at IS NULL)
    OR (server_region IS NOT NULL AND server_locked_at IS NOT NULL)
  ),
  CONSTRAINT users_uid_consistency CHECK (
    (uid IS NULL AND character_created_at IS NULL)
    OR (
      uid IS NOT NULL
      AND server_region IS NOT NULL
      AND character_created_at IS NOT NULL
      AND (
        (server_region = 'Develop' AND uid BETWEEN 1 AND 99999999)
        OR (server_region = 'CN_Official' AND uid BETWEEN 100000001 AND 199999999)
        OR (server_region = 'CN_Channel' AND uid BETWEEN 500000001 AND 599999999)
        OR (server_region = 'America' AND uid BETWEEN 600000001 AND 699999999)
        OR (server_region = 'Europe' AND uid BETWEEN 700000001 AND 799999999)
        OR (server_region = 'Asia' AND uid BETWEEN 800000001 AND 899999999)
        OR (server_region = 'TW,HK,MO' AND uid BETWEEN 900000001 AND 999999999)
      )
    )
  ),
  CONSTRAINT users_admin_beta_rules CHECK (
    NOT is_admin
    OR (
      account_type = 'test'
      AND server_region = 'Develop'
      AND account_id BETWEEN 1 AND 99999999
    )
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_account_id_unique ON public.users (account_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower_unique ON public.users (LOWER(email)) WHERE email IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.sessions (
  token_hash TEXT PRIMARY KEY,
  id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  device_name TEXT NOT NULL DEFAULT '未知裝置',
  device_model TEXT NOT NULL DEFAULT '',
  device_type TEXT NOT NULL DEFAULT 'web' CHECK (device_type IN ('desktop', 'ios', 'android', 'wechat', 'web')),
  last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON public.sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON public.sessions (expires_at);

CREATE TABLE IF NOT EXISTS public.portal_tickets (
  ticket_hash TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_portal_tickets_expires_at ON public.portal_tickets (expires_at);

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

DROP TRIGGER IF EXISTS trg_users_server_immutable ON public.users;

CREATE TRIGGER trg_users_server_immutable
BEFORE INSERT OR UPDATE ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.enforce_user_server_immutable();

CREATE TABLE IF NOT EXISTS public.cms_meta (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  content_version INTEGER NOT NULL DEFAULT 1,
  internal_api_base TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  CONSTRAINT chk_cms_meta_internal_api_base CHECK (
    internal_api_base = ''
    OR internal_api_base ~ '^https://[^[:space:]/]+$'
  )
);

CREATE TABLE IF NOT EXISTS public.glossary_terms (
  term_key TEXT PRIMARY KEY CHECK (term_key ~ '^[a-z][a-z0-9_]{1,63}$'),
  category TEXT NOT NULL DEFAULT 'general'
    CHECK (category IN ('battle', 'adventure', 'system', 'item', 'story', 'general')),
  sub_category TEXT NOT NULL DEFAULT '',
  item_props JSONB NOT NULL DEFAULT '{}'::jsonb,
  label_zh TEXT NOT NULL CHECK (btrim(label_zh) <> ''),
  label_cn TEXT NOT NULL DEFAULT '',
  label_en TEXT NOT NULL DEFAULT '',
  label_pt TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  updated_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_glossary_sub_category CHECK (
    (category <> 'item' AND sub_category = '')
    OR (category = 'item' AND sub_category IN (
      '', 'upgrade_material', 'zhishu', 'zaidao',
      'other_material', 'consumable', 'mission', 'valuable'
    ))
  ),
  CONSTRAINT chk_glossary_item_props CHECK (
    jsonb_typeof(item_props) = 'object'
    AND (category = 'item' OR item_props = '{}'::jsonb)
  )
);

CREATE INDEX IF NOT EXISTS idx_glossary_terms_category ON public.glossary_terms (category, term_key);
CREATE INDEX IF NOT EXISTS idx_glossary_terms_sub_category ON public.glossary_terms (category, sub_category, term_key);

CREATE TABLE IF NOT EXISTS public.cms_lessons (
  id TEXT PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  category TEXT NOT NULL CHECK (category IN ('battle', 'adventure', 'system')),
  sort_order INTEGER NOT NULL DEFAULT 100,
  title JSONB NOT NULL,
  pages JSONB NOT NULL DEFAULT '[]'::jsonb,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cms_lessons_order ON public.cms_lessons (category, sort_order, id);

CREATE TABLE IF NOT EXISTS public.cms_drills (
  id TEXT PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  category TEXT NOT NULL CHECK (category IN ('basic', 'break', 'special')),
  sort_order INTEGER NOT NULL DEFAULT 100,
  title JSONB NOT NULL,
  image TEXT NOT NULL DEFAULT '',
  summary JSONB NOT NULL,
  mechanic JSONB NOT NULL,
  guides JSONB NOT NULL DEFAULT '[]'::jsonb,
  rewards JSONB NOT NULL DEFAULT '[]'::jsonb,
  note TEXT NOT NULL DEFAULT '',
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cms_drills_order ON public.cms_drills (category, sort_order, id);

CREATE TABLE IF NOT EXISTS public.cms_banners (
  id TEXT PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  pool_type TEXT NOT NULL DEFAULT 'character'
    CHECK (pool_type IN ('character', 'weapon', 'standard', 'special')),
  title JSONB NOT NULL,
  description JSONB NOT NULL DEFAULT '{}'::jsonb,
  image TEXT NOT NULL DEFAULT '',
  featured_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  start_at TIMESTAMPTZ NULL,
  end_at TIMESTAMPTZ NULL,
  sort_order INTEGER NOT NULL DEFAULT 100,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cms_banners_order ON public.cms_banners (sort_order, id);

CREATE TABLE IF NOT EXISTS public.cms_events (
  id TEXT PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  event_type TEXT NOT NULL DEFAULT 'limited'
    CHECK (event_type IN ('limited', 'permanent', 'checkin', 'notice')),
  title JSONB NOT NULL,
  description JSONB NOT NULL DEFAULT '{}'::jsonb,
  image TEXT NOT NULL DEFAULT '',
  rewards JSONB NOT NULL DEFAULT '[]'::jsonb,
  start_at TIMESTAMPTZ NULL,
  end_at TIMESTAMPTZ NULL,
  sort_order INTEGER NOT NULL DEFAULT 100,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cms_events_order ON public.cms_events (sort_order, id);

CREATE TABLE IF NOT EXISTS public.cms_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_id UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  actor_username TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cms_audit_logs_created_at ON public.cms_audit_logs (created_at DESC);

CREATE TABLE IF NOT EXISTS public.password_reset_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'admin')),
  target_hint TEXT NOT NULL DEFAULT '',
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
  issued_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_password_reset_codes_user_active
  ON public.password_reset_codes (user_id, created_at DESC)
  WHERE consumed_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_password_reset_codes_expires_at
  ON public.password_reset_codes (expires_at);
