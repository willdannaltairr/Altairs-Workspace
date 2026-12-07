-- ============================================================================
-- 0009_study.sql
-- Kursus, pelajaran, sesi belajar, flashcard, inbox quick capture.
-- ============================================================================

create table courses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  provider text,
  url text,
  status text not null default 'planned'
    check (status in ('planned', 'active', 'done', 'paused')),
  progress smallint not null default 0 check (progress between 0 and 100),
  started_at date,
  completed_at date,
  note_id uuid references notes (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references courses (id) on delete cascade,
  title text not null,
  sort_order integer not null default 0,
  note_id uuid references notes (id) on delete set null,
  done_at timestamptz,
  minutes integer,
  created_at timestamptz not null default now()
);

create index lessons_course_idx on lessons (course_id, sort_order);

create table study_sessions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid references lessons (id) on delete set null,
  course_id uuid references courses (id) on delete set null,
  started_at timestamptz not null default now(),
  minutes integer,
  note text,
  created_at timestamptz not null default now()
);

create index study_sessions_started_idx on study_sessions (started_at);

create table flashcards (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid references lessons (id) on delete cascade,
  course_id uuid references courses (id) on delete cascade,
  front text not null,
  back text not null,
  ease numeric(4,2) not null default 2.5,
  interval_days integer not null default 0,
  repetitions integer not null default 0,
  due_date date not null default current_date,
  created_at timestamptz not null default now()
);

create index flashcards_due_idx on flashcards (due_date);

create table inbox_items (
  id uuid primary key default gen_random_uuid(),
  content text not null,
  source text not null default 'quick_capture'
    check (source in ('quick_capture', 'voice', 'jarvis', 'import')),
  note_id uuid references notes (id) on delete set null,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

create index inbox_items_open_idx on inbox_items (processed_at) where processed_at is null;

create trigger courses_touch before update on courses
  for each row execute function set_updated_at();

insert into schema_migrations (version) values ('0009_study')
  on conflict do nothing;
