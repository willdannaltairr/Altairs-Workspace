-- ============================================================================
-- 0004_daily.sql
-- Habit, rutinitas (harian/mingguan/bulanan), log harian.
-- ============================================================================

create table habits (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  kind habit_kind_t not null default 'build',
  metric habit_metric_t not null default 'boolean',
  target_value numeric(8,2) not null default 1,
  unit text,
  domain domain_t not null default 'body',
  cadence cadence_t not null default 'daily',
  rrule text,
  active boolean not null default true,
  color text,
  icon text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index habits_active_idx on habits (active, domain);

create table habit_logs (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references habits (id) on delete cascade,
  date date not null default current_date,
  value numeric(8,2) not null default 1 check (value >= 0),
  done boolean not null default true,
  note text,
  created_at timestamptz not null default now(),
  unique (habit_id, date)
);

create index habit_logs_date_idx on habit_logs (date);

create table routines (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  cadence cadence_t not null default 'daily',
  rrule text,
  time_of_day time,
  duration_minutes integer,
  items jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column routines.rrule is
  'Contoh mingguan: FREQ=WEEKLY;BYDAY=SU (cukur jenggot). Kosong = pakai cadence.';

create table routine_runs (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null references routines (id) on delete cascade,
  date date not null default current_date,
  completed_at timestamptz not null default now(),
  note text,
  unique (routine_id, date)
);

create trigger habits_touch before update on habits
  for each row execute function set_updated_at();
create trigger routines_touch before update on routines
  for each row execute function set_updated_at();

insert into schema_migrations (version) values ('0004_daily')
  on conflict do nothing;
