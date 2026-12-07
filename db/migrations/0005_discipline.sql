-- ============================================================================
-- 0005_discipline.sql
-- Batas keras, protokol kecil (jalan, napas, mewing), metrik tubuh.
-- ============================================================================

create table life_constraints (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  kind constraint_kind_t not null default 'limit',
  metric text not null default 'minutes'
    check (metric in ('minutes', 'hours', 'pages', 'count', 'sessions', 'boolean')),
  limit_value numeric(8,2) not null,
  period period_t not null default 'day',
  domain domain_t not null default 'mind',
  hard boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table life_constraints is
  'limit = maksimum (mis. sosmed 60 menit); minimum = wajib (mis. baca 5 halaman).';

create table life_constraint_logs (
  id uuid primary key default gen_random_uuid(),
  constraint_id uuid not null references life_constraints (id) on delete cascade,
  date date not null default current_date,
  value numeric(8,2) not null default 0,
  met boolean not null default false,
  note text,
  unique (constraint_id, date)
);

create index life_constraint_logs_date_idx on life_constraint_logs (date);

create table protocols (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category text not null default 'general'
    check (category in ('walking', 'breathing', 'posture', 'mewing', 'hydration',
                        'sunlight', 'sleep', 'eyes', 'mobility', 'general')),
  summary text,
  steps jsonb not null default '[]'::jsonb,
  cue text,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table protocol_logs (
  id uuid primary key default gen_random_uuid(),
  protocol_id uuid not null references protocols (id) on delete cascade,
  date date not null default current_date,
  done boolean not null default true,
  note text,
  unique (protocol_id, date)
);

create table body_metrics (
  id uuid primary key default gen_random_uuid(),
  date date not null default current_date unique,
  weight_kg numeric(5,1),
  body_fat_pct numeric(4,1),
  waist_cm numeric(5,1),
  chest_cm numeric(5,1),
  arm_cm numeric(5,1),
  sleep_minutes integer,
  resting_hr integer,
  workout_minutes integer,
  note text,
  created_at timestamptz not null default now()
);

create trigger life_constraints_touch before update on life_constraints
  for each row execute function set_updated_at();
create trigger protocols_touch before update on protocols
  for each row execute function set_updated_at();

insert into schema_migrations (version) values ('0005_discipline')
  on conflict do nothing;
