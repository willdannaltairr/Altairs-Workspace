-- ============================================================================
-- 0007_gamification.sql
-- XP, level, self-reward dengan gerbang disiplin.
-- ============================================================================

create table levels (
  level integer primary key check (level > 0),
  title text not null,
  min_xp integer not null unique check (min_xp >= 0)
);

create table xp_events (
  id uuid primary key default gen_random_uuid(),
  source_type text not null,
  source_id text not null,
  date date not null default current_date,
  amount integer not null check (amount <> 0),
  note text,
  created_at timestamptz not null default now(),
  unique (source_type, source_id, date)
);

comment on table xp_events is
  'Idempoten per (source_type, source_id, date): mencentang ulang tidak menambah XP.';

create index xp_events_date_idx on xp_events (date);

create table rewards (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  unlock_level integer not null default 2 references levels (level),
  repeatable boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table reward_claims (
  id uuid primary key default gen_random_uuid(),
  reward_id uuid not null references rewards (id) on delete cascade,
  -- Tanggal klaim memakai tanggal lokal profil, bukan waktu server, agar
  -- "sekali sehari" konsisten dengan zona waktumu.
  claimed_on date not null default current_date,
  claimed_at timestamptz not null default now(),
  note text,
  -- Mencegah klaim ganda, termasuk dua permintaan paralel: yang kedua
  -- ditolak oleh unique, bukan oleh pemeriksaan exists yang bisa balapan.
  unique (reward_id, claimed_on)
);

insert into schema_migrations (version) values ('0007_gamification')
  on conflict do nothing;
