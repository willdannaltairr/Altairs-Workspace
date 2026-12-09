-- ============================================================================
-- 0002_identity.sql
-- Identitas, preferensi, taste (tema), personality, niche, hobi.
-- ============================================================================

create table app_settings (
  id boolean primary key default true check (id),
  password_hash text,
  locale text not null default 'id' check (locale in ('en', 'id', 'ja', 'ru')),
  theme_mode text not null default 'dark' check (theme_mode in ('dark', 'light', 'system')),
  active_taste_id uuid,
  active_personality_id uuid,
  ai_base_url text,
  ai_api_key_enc text,
  ai_model text,
  stt_provider text not null default 'browser' check (stt_provider in ('browser', 'server')),
  cron_secret text,
  domain_weights jsonb not null default
    '{"career":1,"body":1,"mind":1,"spirit":1,"wealth":1,"relationship":1,"craft":1}'::jsonb,
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table app_settings is 'Satu baris untuk seluruh aplikasi (id = true).';

create table profiles (
  id boolean primary key default true check (id),
  display_name text not null default 'Altair',
  birth_date date,
  height_cm numeric(5,1),
  weight_kg numeric(5,1),
  timezone text not null default 'Asia/Jakarta',
  sleep_target_minutes integer not null default 450,
  meals_per_day integer not null default 2,
  meal_windows jsonb not null default '[{"name":"makan siang","from":"12:00","to":"14:00"},{"name":"makan malam","from":"18:30","to":"20:00"}]'::jsonb,
  water_target_ml integer not null default 2000,
  mission text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table tastes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  era text,
  tokens jsonb not null default '{}'::jsonb,
  preview_url text,
  is_builtin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table tastes is
  'Preset tampilan. tokens berisi warna, tipografi, radius, tekstur, dan scene 3D.';

create table personalities (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  archetype text,
  when_to_use text,
  directives jsonb not null default '{"act":[],"think":[],"do":[]}'::jsonb,
  principles text[] not null default '{}',
  schedule jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column personalities.directives is
  'Panduan hari ini: {"act": [...], "think": [...], "do": [...]}.';

create table niches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  why text,
  status text not null default 'exploring' check (status in ('exploring', 'active', 'parked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table hobbies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text,
  cadence text,
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table app_settings
  add constraint app_settings_taste_fk
  foreign key (active_taste_id) references tastes (id) on delete set null;
alter table app_settings
  add constraint app_settings_personality_fk
  foreign key (active_personality_id) references personalities (id) on delete set null;

create trigger app_settings_touch before update on app_settings
  for each row execute function set_updated_at();
create trigger profiles_touch before update on profiles
  for each row execute function set_updated_at();
create trigger tastes_touch before update on tastes
  for each row execute function set_updated_at();
create trigger personalities_touch before update on personalities
  for each row execute function set_updated_at();
create trigger niches_touch before update on niches
  for each row execute function set_updated_at();
create trigger hobbies_touch before update on hobbies
  for each row execute function set_updated_at();

insert into schema_migrations (version) values ('0002_identity')
  on conflict do nothing;
