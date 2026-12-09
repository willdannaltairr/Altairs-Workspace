-- ============================================================================
-- 0014_notifications.sql
-- Langganan push, reminder terjadwal, notifikasi in-app, log aktivitas.
-- ============================================================================

create table push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table reminders (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  url text,
  rrule text not null,
  timezone text not null default 'Asia/Jakarta',
  channel text not null default 'push' check (channel in ('push', 'inapp', 'both')),
  next_run_at timestamptz not null default now(),
  last_fired_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index reminders_due_idx on reminders (next_run_at) where active;

create table notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  url text,
  kind text not null default 'info'
    check (kind in ('info', 'reminder', 'reward', 'level', 'system')),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_unread_idx
  on notifications (created_at desc) where read_at is null;

create table activity_log (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  entity text,
  entity_id text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index activity_log_created_idx on activity_log (created_at desc);

create trigger reminders_touch before update on reminders
  for each row execute function set_updated_at();

insert into schema_migrations (version) values ('0014_notifications')
  on conflict do nothing;
