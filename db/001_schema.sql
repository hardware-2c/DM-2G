CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SEQUENCE IF NOT EXISTS public.account_id_seq START WITH 100000001 INCREMENT BY 1 MINVALUE 100000001 NO CYCLE;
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

DROP TRIGGER IF EXISTS trg_users_server_immutable ON public.users;

CREATE TRIGGER trg_users_server_immutable
BEFORE INSERT OR UPDATE ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.enforce_user_server_immutable();
