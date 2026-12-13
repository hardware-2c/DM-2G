-- 0001_init.sql —— 家務提醒器 v1（Neon Postgres）
-- 執行：psql "$DATABASE_URL" -f db/migrations/0001_init.sql

create table if not exists users (
  id          bigserial primary key,
  openid      text not null unique,
  nickname    text,
  avatar_url  text,
  role        text not null default 'member' check (role in ('member','admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists sessions (
  token       text primary key,
  user_id     bigint not null references users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);
create index if not exists sessions_user_idx on sessions(user_id);

-- 硬件裝置：一台機器人綁一個使用者
create table if not exists devices (
  id          bigserial primary key,
  device_uid  text not null unique,
  name        text not null default '家務機器人',
  place       text,
  user_id     bigint references users(id) on delete set null,
  pair_code   text,
  pair_expires_at timestamptz,
  token_hash  text,
  last_seen_at timestamptz,
  battery     int,
  state       text,
  state_at    timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists devices_user_idx on devices(user_id);
create index if not exists devices_pair_idx on devices(pair_code);

-- 感測證據：每次偵測到的動作/分數，用來支撐「自動確認」與時間軸
create table if not exists device_evidence (
  id          bigserial primary key,
  device_uid  text not null,
  user_id     bigint references users(id) on delete cascade,
  chore_id    bigint references chores(id) on delete set null,
  kind        text not null,               -- tool_off / tool_on / motion / current / manual
  score       int,                          -- 0-100 置信度
  detail      jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists device_evidence_idx on device_evidence(user_id, created_at desc);

create table if not exists chores (
  id          bigserial primary key,
  user_id     bigint not null references users(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 40),
  place       text,
  rule_kind   text not null default 'daily' check (rule_kind in ('daily','weekly','interval')),
  rule_payload jsonb not null default '{}'::jsonb,
  anchor      date not null default current_date,
  next_due    date not null default current_date,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists chores_due_idx on chores(user_id, active, next_due);

create table if not exists chore_logs (
  id          bigserial primary key,
  chore_id    bigint not null references chores(id) on delete cascade,
  user_id     bigint not null references users(id) on delete cascade,
  done_on     date not null default current_date,
  done_at     timestamptz not null default now(),
  via         text not null default 'app' check (via in ('app','device')),
  unique (chore_id, done_on)          -- 同一天同一件只記一次
);
create index if not exists chore_logs_user_day_idx on chore_logs(user_id, done_on desc);
