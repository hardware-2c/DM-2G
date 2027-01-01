-- DM-2G 不公開管理員後台、四語專有名詞庫與動態遊戲資料（可重複執行，冪等）

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS public.cms_meta (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  content_version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL
);

INSERT INTO public.cms_meta (id, content_version)
VALUES (1, 1)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.glossary_terms (
  term_key TEXT PRIMARY KEY CHECK (term_key ~ '^[a-z][a-z0-9_]{1,63}$'),
  category TEXT NOT NULL DEFAULT 'general'
    CHECK (category IN ('battle', 'adventure', 'system', 'item', 'story', 'general')),
  label_zh TEXT NOT NULL,
  label_cn TEXT NOT NULL,
  label_en TEXT NOT NULL,
  label_pt TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  updated_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_glossary_terms_category ON public.glossary_terms (category, term_key);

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

-- 名詞、教學與訓練內容統一由 db/006_cms_final_content.sql 寫入；此檔只建立結構，重跑不會復活已刪除的內容。
