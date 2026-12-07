-- ============================================================================
-- 0006_reviews.sql
-- Jurnal harian, review berkala, snapshot harian, kutipan, kalender.
-- ============================================================================

create table journal_entries (
  id uuid primary key default gen_random_uuid(),
  date date not null unique default current_date,
  mood smallint check (mood between 1 and 5),
  energy smallint check (energy between 1 and 5),
  gratitude text,
  win text,
  lesson text,
  tomorrow text,
  free_text text,
  scores jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column journal_entries.scores is
  'Rating 1-10 per domain: {"career":7,"body":6,...}. Menjadi sinyal skor keseimbangan.';

create table reviews (
  id uuid primary key default gen_random_uuid(),
  kind review_kind_t not null,
  period_start date not null,
  period_end date not null,
  summary text,
  wins text,
  lessons text,
  adjustments text,
  scores jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kind, period_start)
);

create table daily_snapshots (
  date date primary key,
  xp integer not null default 0,
  habits_done integer not null default 0,
  habits_total integer not null default 0,
  tasks_done integer not null default 0,
  tasks_total integer not null default 0,
  focus_minutes integer not null default 0,
  compliance_pct numeric(5,2),
  domain_scores jsonb not null default '{}'::jsonb,
  balance_score numeric(5,2),
  updated_at timestamptz not null default now()
);

create table quotes (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  author text not null,
  era quote_era_t not null default 'ancient',
  source text,
  tags text[] not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (text, author)
);

create index quotes_era_idx on quotes (era, active);

create table quote_history (
  date date primary key default current_date,
  quote_id uuid not null references quotes (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table calendar_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  start_at timestamptz not null,
  end_at timestamptz,
  all_day boolean not null default false,
  location text,
  color text,
  source text not null default 'manual' check (source in ('manual', 'task', 'routine', 'reminder')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index calendar_events_start_idx on calendar_events (start_at);

create trigger journal_entries_touch before update on journal_entries
  for each row execute function set_updated_at();
create trigger reviews_touch before update on reviews
  for each row execute function set_updated_at();
create trigger calendar_events_touch before update on calendar_events
  for each row execute function set_updated_at();

insert into schema_migrations (version) values ('0006_reviews')
  on conflict do nothing;
