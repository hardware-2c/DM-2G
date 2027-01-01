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

-- 初始 12 組核心專有名詞（四語皆以人工維護值寫入）
INSERT INTO public.glossary_terms (term_key, category, label_zh, label_cn, label_en, label_pt, note)
VALUES
  ('skill_point', 'battle', '戰技點', '战技点', 'Skill Point', 'Ponto de Perícia', '全隊共用戰鬥資源'),
  ('combat_skill', 'battle', '戰技', '战技', 'Skill', 'Perícia', '消耗戰技點施放'),
  ('basic_attack', 'battle', '普通攻擊', '普通攻击', 'Basic ATK', 'ATQ Básico', '恢復戰技點的基礎攻擊'),
  ('weakness_break', 'battle', '弱點擊破', '弱点击破', 'Weakness Break', 'Quebra de Fraqueza', '韌性耗盡後觸發狀態'),
  ('toughness', 'battle', '韌性', '韧性', 'Toughness', 'Tenacidade', '敵方護盾／破韌條'),
  ('break_effect', 'battle', '擊破特攻', '击破特攻', 'Break Effect', 'Efeito de Quebra', '提升擊破傷害的屬性'),
  ('break_damage', 'battle', '擊破傷害', '击破伤害', 'Break DMG', 'Dano de Quebra', '觸發弱點擊破時造成'),
  ('action_order', 'battle', '行動順序', '行动顺序', 'Action Order', 'Ordem de Ação', '單位回合順序'),
  ('action_value', 'battle', '行動值', '行动值', 'Action Value', 'Valor de Ação', '決定出手先後的數值'),
  ('initial_delay', 'battle', '初始延遲率', '初始延迟率', 'Initial Delay Rate', 'Taxa de Atraso Inicial', '開局行動延遲比例'),
  ('tactical_training', 'system', '戰術訓練', '战术训练', 'Tactical Training', 'Treinamento Tático', '教學頁面訓練分類名稱'),
  ('lesson_catalog', 'system', '教學目錄', '教学目录', 'Tutorials', 'Tutoriais', '教學頁面目錄分類名稱')
ON CONFLICT (term_key) DO NOTHING;

-- 初始 7 筆教學目錄模板（以 {{term:...}} 引用專有名詞）
INSERT INTO public.cms_lessons (id, category, sort_order, title, pages, enabled)
VALUES
  (
    'points', 'battle', 1,
    '{"zh":"{{term:skill_point}}","cn":"","en":"","pt":""}'::jsonb,
    '[
      {"image":"/assets/lesson/points.jpg","text":{"zh":"{{term:skill_point}}由全隊共用。戰鬥開始時有 3 點，最多可累積至 5 點。","cn":"","en":"","pt":""}},
      {"image":"/assets/lesson/gain.jpg","text":{"zh":"一般情況下，普攻恢復 1 點，{{term:combat_skill}}消耗 1 點。若下一位隊員需要使用{{term:combat_skill}}，可以先用普攻留下{{term:skill_point}}。","cn":"","en":"","pt":""}}
    ]'::jsonb,
    TRUE
  ),
  (
    'shield', 'battle', 2,
    '{"zh":"{{term:weakness_break}}","cn":"","en":"","pt":""}'::jsonb,
    '[
      {"image":"/assets/lesson/shield.jpg","text":{"zh":"部分敵人在同一階段有多條{{term:toughness}}。擊破一條後會接上下一條，直到最後一條耗盡，敵人才會進入{{term:weakness_break}}狀態。","cn":"","en":"","pt":""}}
    ]'::jsonb,
    TRUE
  ),
  (
    'speed', 'battle', 3,
    '{"zh":"{{term:action_order}}","cn":"","en":"","pt":""}'::jsonb,
    '[
      {"image":"/assets/lesson/speed.jpg","text":{"zh":"敵人的初始{{term:action_value}}越小，首次行動越早。{{term:initial_delay}}相同時，速度較快的敵人會先行動。","cn":"","en":"","pt":""}}
    ]'::jsonb,
    TRUE
  ),
  (
    'move', 'adventure', 4,
    '{"zh":"移動搖桿","cn":"","en":"","pt":""}'::jsonb,
    '[
      {"image":"/assets/lesson/move.jpg","text":{"zh":"在畫面左下方按住搖桿，朝想走的方向滑動。推得越遠，走得越快。將搖桿推回中心或放手就會停下。","cn":"","en":"","pt":""}}
    ]'::jsonb,
    TRUE
  ),
  (
    'alert', 'adventure', 5,
    '{"zh":"小地圖與警戒範圍","cn":"","en":"","pt":""}'::jsonb,
    '[
      {"image":"/assets/lesson/alert.jpg","text":{"zh":"小地圖白框表示一般區域，藍框表示安全區。靠近守衛時，邊框變成黃橙色；變成紅色表示你已被發現。","cn":"","en":"","pt":""}}
    ]'::jsonb,
    TRUE
  ),
  (
    'team', 'system', 6,
    '{"zh":"切換隊員","cn":"","en":"","pt":""}'::jsonb,
    '[
      {"image":"/assets/lesson/team.jpg","text":{"zh":"點右側隊員列即可切換操作角色。移動時也能用另一隻手切換，隊伍的位置和朝向不會改變。","cn":"","en":"","pt":""}}
    ]'::jsonb,
    TRUE
  ),
  (
    'news', 'system', 7,
    '{"zh":"未讀提示","cn":"","en":"","pt":""}'::jsonb,
    '[
      {"image":"/assets/lesson/news.jpg","text":{"zh":"入口亮起紅點時，代表還有新內容。若同一入口有多項未讀，全部看完後紅點才會消失。","cn":"","en":"","pt":""}}
    ]'::jsonb,
    TRUE
  )
ON CONFLICT (id) DO NOTHING;

-- 初始 6 筆戰術訓練模板（保留 T001 原文並改以 {{term:...}} 引用專有名詞）
INSERT INTO public.cms_drills (id, category, sort_order, title, image, summary, mechanic, guides, rewards, note, enabled)
VALUES
  (
    'T001', 'basic', 1,
    '{"zh":"{{term:combat_skill}}與{{term:skill_point}}","cn":"","en":"","pt":""}'::jsonb,
    '/assets/lesson/points.jpg',
    '{"zh":"【{{term:combat_skill}}】為【全隊共用】，施放【{{term:combat_skill}}】需要【消耗{{term:skill_point}}】，發動【{{term:basic_attack}}】則可以【恢復{{term:skill_point}}】。","cn":"","en":"","pt":""}'::jsonb,
    '{"zh":"敵方只會受到【{{term:combat_skill}}】傷害傷害，使用【{{term:combat_skill}}】擊敗敵人","cn":"","en":"","pt":""}'::jsonb,
    '[
      {"step":1,"text":{"zh":"【{{term:skill_point}}】是【全隊共用】的戰鬥資源","cn":"","en":"","pt":""},"trigger":""},
      {"step":2,"text":{"zh":"【消耗{{term:skill_point}}】可以使用【{{term:combat_skill}}】","cn":"","en":"","pt":""},"trigger":""},
      {"step":3,"text":{"zh":"這裏是關卡的【目標提示】，點選可以了解【機制說明】","cn":"","en":"","pt":""},"trigger":""}
    ]'::jsonb,
    '[{"icon":"special","count":30},{"icon":"catalog","count":5},{"icon":"adventure","count":1500}]'::jsonb,
    '來自 docs/DM-2G-教學填寫表.xlsx',
    TRUE
  ),
  (
    'limit', 'basic', 2,
    '{"zh":"恢復{{term:skill_point}}","cn":"","en":"","pt":""}'::jsonb,
    '/assets/lesson/gain.jpg',
    '{"zh":"【普攻】通常恢復【1 點{{term:skill_point}}】，全隊最多累積【5 點】。","cn":"","en":"","pt":""}'::jsonb,
    '{"zh":"本關卡開局為【0 點{{term:skill_point}}】，需透過【普攻】累積點數後再施放【{{term:combat_skill}}】擊破敵方。","cn":"","en":"","pt":""}'::jsonb,
    '[
      {"step":1,"text":{"zh":"目前【{{term:skill_point}}】不足，先發動【{{term:basic_attack}}】","cn":"","en":"","pt":""},"trigger":""},
      {"step":2,"text":{"zh":"【{{term:skill_point}}】上限為【5 點】，滿點時先施放【{{term:combat_skill}}】","cn":"","en":"","pt":""},"trigger":""}
    ]'::jsonb,
    '[{"icon":"special","count":30},{"icon":"catalog","count":5},{"icon":"adventure","count":1500}]'::jsonb,
    '',
    TRUE
  ),
  (
    'last', 'break', 3,
    '{"zh":"{{term:weakness_break}}・多條{{term:toughness}}","cn":"","en":"","pt":""}'::jsonb,
    '/assets/lesson/shield.jpg',
    '{"zh":"部分敵人在同一階段擁有多條{{term:toughness}}，耗盡【最後一條{{term:toughness}}】才會進入【{{term:weakness_break}}】狀態。","cn":"","en":"","pt":""}'::jsonb,
    '{"zh":"敵方擁有【2 條{{term:toughness}}】，擊破第一條後會立即接上第二條。","cn":"","en":"","pt":""}'::jsonb,
    '[
      {"step":1,"text":{"zh":"優先使用對應屬性攻擊削減【{{term:toughness}}條】","cn":"","en":"","pt":""},"trigger":""},
      {"step":2,"text":{"zh":"注意剩餘{{term:toughness}}層數，【最後一條】歸零才會觸發【{{term:weakness_break}}】","cn":"","en":"","pt":""},"trigger":""}
    ]'::jsonb,
    '[{"icon":"special","count":30},{"icon":"catalog","count":5},{"icon":"adventure","count":1500}]'::jsonb,
    '',
    TRUE
  ),
  (
    'bonus', 'break', 4,
    '{"zh":"{{term:break_damage}}・{{term:break_effect}}","cn":"","en":"","pt":""}'::jsonb,
    '/assets/lesson/shield.jpg',
    '{"zh":"其他條件相同時，角色的【{{term:break_effect}}】越高，觸發【{{term:weakness_break}}】的傷害越高。","cn":"","en":"","pt":""}'::jsonb,
    '{"zh":"敵方在【{{term:weakness_break}}】狀態下承受的【{{term:break_damage}}】大幅提升。","cn":"","en":"","pt":""}'::jsonb,
    '[
      {"step":1,"text":{"zh":"由【{{term:break_effect}}】較高的隊員完成【最後一擊破韌】","cn":"","en":"","pt":""},"trigger":""},
      {"step":2,"text":{"zh":"觀察【{{term:break_damage}}】數值與{{term:basic_attack}}的差異","cn":"","en":"","pt":""},"trigger":""}
    ]'::jsonb,
    '[{"icon":"special","count":30},{"icon":"catalog","count":5},{"icon":"adventure","count":1500}]'::jsonb,
    '',
    TRUE
  ),
  (
    'order', 'special', 5,
    '{"zh":"{{term:action_order}}變化","cn":"","en":"","pt":""}'::jsonb,
    '/assets/lesson/speed.jpg',
    '{"zh":"{{term:initial_delay}}相同時，【速度較快】的單位會先進入行動序列。","cn":"","en":"","pt":""}'::jsonb,
    '{"zh":"敵方即將發動高傷害技能，須在【行動條】到達前完成對應操作。","cn":"","en":"","pt":""}'::jsonb,
    '[
      {"step":1,"text":{"zh":"留意左上角的【{{term:action_order}}】，確認下一名行動單位","cn":"","en":"","pt":""},"trigger":""},
      {"step":2,"text":{"zh":"於敵方行動前調整輸出節奏或進行【{{term:weakness_break}}】","cn":"","en":"","pt":""},"trigger":""}
    ]'::jsonb,
    '[{"icon":"special","count":30},{"icon":"catalog","count":5},{"icon":"adventure","count":1500}]'::jsonb,
    '',
    TRUE
  ),
  (
    'delay', 'special', 6,
    '{"zh":"{{term:initial_delay}}","cn":"","en":"","pt":""}'::jsonb,
    '/assets/lesson/alert.jpg',
    '{"zh":"速度相同時，【{{term:initial_delay}}較低】的敵人會擁有較小的初始【{{term:action_value}}】並較早出手。","cn":"","en":"","pt":""}'::jsonb,
    '{"zh":"同場兩名速度相同的敵人擁有不同的【{{term:initial_delay}}】。","cn":"","en":"","pt":""}'::jsonb,
    '[
      {"step":1,"text":{"zh":"先對【{{term:initial_delay}}較低】的敵人進行壓制","cn":"","en":"","pt":""},"trigger":""},
      {"step":2,"text":{"zh":"利用【{{term:action_value}}】差異安排全隊出手順序","cn":"","en":"","pt":""},"trigger":""}
    ]'::jsonb,
    '[{"icon":"special","count":30},{"icon":"catalog","count":5},{"icon":"adventure","count":1500}]'::jsonb,
    '',
    TRUE
  )
ON CONFLICT (id) DO NOTHING;
