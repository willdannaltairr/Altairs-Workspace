-- ============================================================================
-- 0003_planning.sql
-- Goals (pohon), milestone, proyek, task, sesi fokus, aturan berulang.
-- ============================================================================

create table goals (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references goals (id) on delete set null,
  title text not null,
  description text,
  domain domain_t not null default 'craft',
  horizon horizon_t not null default 'one_year',
  status goal_status_t not null default 'active',
  progress smallint not null default 0 check (progress between 0 and 100),
  weight numeric(4,2) not null default 1,
  target_date date,
  completed_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index goals_parent_idx on goals (parent_id);
create index goals_domain_idx on goals (domain, status);

create table goal_milestones (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references goals (id) on delete cascade,
  title text not null,
  due_date date,
  done_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index goal_milestones_goal_idx on goal_milestones (goal_id, sort_order);

create table projects (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid references goals (id) on delete set null,
  name text not null,
  description text,
  status project_status_t not null default 'idea',
  progress smallint not null default 0 check (progress between 0 and 100),
  repo_url text,
  site_url text,
  started_at date,
  shipped_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index projects_status_idx on projects (status);
create index projects_goal_idx on projects (goal_id);

create table project_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id) on delete cascade,
  title text not null,
  due_date date,
  done_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index project_milestones_project_idx on project_milestones (project_id, sort_order);

create table project_updates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id) on delete cascade,
  date date not null default current_date,
  summary text not null,
  progress smallint check (progress between 0 and 100),
  blockers text,
  created_at timestamptz not null default now()
);

create index project_updates_project_idx on project_updates (project_id, date desc);

create table recurring_rules (
  id uuid primary key default gen_random_uuid(),
  rrule text not null,
  dtstart timestamptz not null default now(),
  timezone text not null default 'Asia/Jakarta',
  until timestamptz,
  occurrences integer,
  created_at timestamptz not null default now()
);

comment on table recurring_rules is
  'String RRULE (RFC 5545) + dtstart + timezone; diperluas di aplikasi memakai rrule.js.';

create table tasks (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references tasks (id) on delete cascade,
  title text not null,
  notes text,
  status task_status_t not null default 'todo',
  priority priority_t not null default 'medium',
  domain domain_t not null default 'craft',
  due_date date,
  due_at timestamptz,
  estimate_minutes integer,
  energy smallint check (energy between 1 and 5),
  goal_id uuid references goals (id) on delete set null,
  project_id uuid references projects (id) on delete set null,
  recurring_rule_id uuid references recurring_rules (id) on delete set null,
  completed_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tasks_due_idx on tasks (due_date, status);
create index tasks_status_idx on tasks (status);
create index tasks_goal_idx on tasks (goal_id);
create index tasks_project_idx on tasks (project_id);

create table focus_sessions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid references tasks (id) on delete set null,
  project_id uuid references projects (id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  minutes integer,
  note text
);

-- Cast timestamptz::date bergantung zona waktu (tidak IMMUTABLE), jadi index
-- memakai kolom aslinya; query memakai rentang hari, bukan cast di index.
create index focus_sessions_started_idx on focus_sessions (started_at);

create trigger goals_touch before update on goals
  for each row execute function set_updated_at();
create trigger projects_touch before update on projects
  for each row execute function set_updated_at();
create trigger tasks_touch before update on tasks
  for each row execute function set_updated_at();

insert into schema_migrations (version) values ('0003_planning')
  on conflict do nothing;
