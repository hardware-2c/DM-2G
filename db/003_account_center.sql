CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SEQUENCE IF NOT EXISTS public.account_id_seq START WITH 100000001 INCREMENT BY 1 MINVALUE 100000001 NO CYCLE;

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS account_id BIGINT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS email TEXT NULL;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS phone TEXT NULL;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS password_updated_at TIMESTAMPTZ;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS marketing_subscribed BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS targeted_ads BOOLEAN NOT NULL DEFAULT FALSE;

WITH base AS (
  SELECT COALESCE(MAX(account_id), 100000000) AS max_id FROM public.users
), ordered AS (
  SELECT u.id, (SELECT max_id FROM base) + ROW_NUMBER() OVER (ORDER BY u.created_at ASC, u.id ASC) AS next_aid
  FROM public.users u
  WHERE u.account_id IS NULL
)
UPDATE public.users u
SET account_id = o.next_aid
FROM ordered o
WHERE u.id = o.id;

SELECT setval(
  'public.account_id_seq',
  GREATEST(COALESCE((SELECT MAX(account_id) FROM public.users), 100000000), 100000000),
  COALESCE((SELECT MAX(account_id) FROM public.users), 0) >= 100000001
);

ALTER TABLE public.users ALTER COLUMN account_id SET DEFAULT nextval('public.account_id_seq');
ALTER TABLE public.users ALTER COLUMN account_id SET NOT NULL;

UPDATE public.users
SET password_updated_at = created_at
WHERE password_updated_at IS NULL;

ALTER TABLE public.users ALTER COLUMN password_updated_at SET DEFAULT NOW();
ALTER TABLE public.users ALTER COLUMN password_updated_at SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_account_id_unique ON public.users (account_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower_unique ON public.users (LOWER(email)) WHERE email IS NOT NULL;

ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS id UUID DEFAULT gen_random_uuid();
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS device_name TEXT NOT NULL DEFAULT '未知裝置';
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS device_model TEXT NOT NULL DEFAULT '';
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS device_type TEXT NOT NULL DEFAULT 'web';
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE public.sessions
SET id = gen_random_uuid()
WHERE id IS NULL;

ALTER TABLE public.sessions ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.sessions ALTER COLUMN id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_id_unique ON public.sessions (id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'sessions_device_type_check'
      AND conrelid = 'public.sessions'::regclass
  ) THEN
    ALTER TABLE public.sessions
      ADD CONSTRAINT sessions_device_type_check
      CHECK (device_type IN ('desktop', 'ios', 'android', 'wechat', 'web'));
  END IF;
END;
$$;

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
