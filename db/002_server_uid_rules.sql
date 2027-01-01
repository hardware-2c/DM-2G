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

DROP TRIGGER IF EXISTS trg_users_server_immutable ON public.users;

ALTER TABLE public.users
  ALTER COLUMN uid DROP DEFAULT,
  ALTER COLUMN uid DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS character_created_at TIMESTAMPTZ NULL;

ALTER TABLE public.users
  DROP CONSTRAINT IF EXISTS users_server_region_by_type,
  DROP CONSTRAINT IF EXISTS users_uid_consistency;

ALTER TABLE public.users
  ADD CONSTRAINT users_server_region_by_type CHECK (
    (account_type = 'test' AND server_region = 'Develop')
    OR (
      account_type = 'normal'
      AND (server_region IS NULL OR server_region IN ('CN_Official', 'CN_Channel', 'America', 'Europe', 'Asia', 'TW,HK,MO'))
    )
  );

DO $$
DECLARE
  v_max BIGINT;
  r RECORD;
BEGIN
  UPDATE public.users
  SET uid = NULL, character_created_at = NULL
  WHERE server_region IS NULL AND (uid IS NOT NULL OR character_created_at IS NOT NULL);

  DROP TABLE IF EXISTS pg_temp._legacy_uid_migrate;
  CREATE TEMP TABLE _legacy_uid_migrate (
    id UUID PRIMARY KEY,
    server_region TEXT NOT NULL,
    sort_ts TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
  ) ON COMMIT DROP;

  INSERT INTO _legacy_uid_migrate (id, server_region, sort_ts, created_at)
  SELECT
    id,
    server_region,
    COALESCE(character_created_at, server_locked_at, created_at),
    created_at
  FROM public.users
  WHERE server_region IS NOT NULL
    AND uid IS NOT NULL
    AND NOT (
      (server_region = 'Develop' AND uid BETWEEN 1 AND 99999999)
      OR (server_region = 'CN_Official' AND uid BETWEEN 100000001 AND 199999999)
      OR (server_region = 'CN_Channel' AND uid BETWEEN 500000001 AND 599999999)
      OR (server_region = 'America' AND uid BETWEEN 600000001 AND 699999999)
      OR (server_region = 'Europe' AND uid BETWEEN 700000001 AND 799999999)
      OR (server_region = 'Asia' AND uid BETWEEN 800000001 AND 899999999)
      OR (server_region = 'TW,HK,MO' AND uid BETWEEN 900000001 AND 999999999)
    );

  UPDATE public.users u
  SET uid = NULL, character_created_at = NULL
  FROM _legacy_uid_migrate m
  WHERE u.id = m.id;

  UPDATE public.users
  SET character_created_at = COALESCE(character_created_at, server_locked_at, created_at)
  WHERE uid IS NOT NULL AND server_region IS NOT NULL AND character_created_at IS NULL;

  SELECT MAX(uid) INTO v_max FROM public.users WHERE server_region = 'Develop' AND uid BETWEEN 1 AND 99999999;
  IF v_max IS NOT NULL THEN PERFORM setval('public.uid_seq_develop', v_max, true); END IF;

  SELECT MAX(uid - 100000000) INTO v_max FROM public.users WHERE server_region = 'CN_Official' AND uid BETWEEN 100000001 AND 199999999;
  IF v_max IS NOT NULL THEN PERFORM setval('public.uid_seq_cn_official', v_max, true); END IF;

  SELECT MAX(uid - 500000000) INTO v_max FROM public.users WHERE server_region = 'CN_Channel' AND uid BETWEEN 500000001 AND 599999999;
  IF v_max IS NOT NULL THEN PERFORM setval('public.uid_seq_cn_channel', v_max, true); END IF;

  SELECT MAX(uid - 600000000) INTO v_max FROM public.users WHERE server_region = 'America' AND uid BETWEEN 600000001 AND 699999999;
  IF v_max IS NOT NULL THEN PERFORM setval('public.uid_seq_america', v_max, true); END IF;

  SELECT MAX(uid - 700000000) INTO v_max FROM public.users WHERE server_region = 'Europe' AND uid BETWEEN 700000001 AND 799999999;
  IF v_max IS NOT NULL THEN PERFORM setval('public.uid_seq_europe', v_max, true); END IF;

  SELECT MAX(uid - 800000000) INTO v_max FROM public.users WHERE server_region = 'Asia' AND uid BETWEEN 800000001 AND 899999999;
  IF v_max IS NOT NULL THEN PERFORM setval('public.uid_seq_asia', v_max, true); END IF;

  SELECT MAX(uid - 900000000) INTO v_max FROM public.users WHERE server_region = 'TW,HK,MO' AND uid BETWEEN 900000001 AND 999999999;
  IF v_max IS NOT NULL THEN PERFORM setval('public.uid_seq_tw_hk_mo', v_max, true); END IF;

  FOR r IN
    SELECT id, server_region, sort_ts
    FROM _legacy_uid_migrate
    ORDER BY sort_ts ASC, created_at ASC, id ASC
  LOOP
    UPDATE public.users
    SET uid = public.allocate_server_uid(r.server_region),
        character_created_at = r.sort_ts,
        updated_at = NOW()
    WHERE id = r.id;
  END LOOP;
END;
$$;

ALTER TABLE public.users
  ADD CONSTRAINT users_uid_consistency CHECK (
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
  );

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

CREATE TRIGGER trg_users_server_immutable
BEFORE INSERT OR UPDATE ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.enforce_user_server_immutable();

DROP SEQUENCE IF EXISTS public.user_uid_seq;
