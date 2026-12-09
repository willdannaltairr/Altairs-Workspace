-- ============================================================================
-- 0001_foundation.sql
-- Fondasi skema Altair's Workspace.
-- Jalankan migrasi berurutan 0001 → 0017, sekali saja, lewat pgAdmin
-- (Supabase: Session pooler, SSL require) atau psql.
-- ============================================================================

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- Dicatat oleh setiap migrasi agar aman dijalankan ulang dan mudah diaudit.
create table if not exists schema_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
);

-- Tujuh domain hidup. Dipakai konsisten di goals, habit, task, journal, uang.
create type domain_t as enum (
  'career', 'body', 'mind', 'spirit', 'wealth', 'relationship', 'craft'
);

-- Cakrawala rencana.
create type horizon_t as enum (
  'life', 'ten_year', 'three_year', 'one_year', 'quarter', 'month', 'week'
);

create type goal_status_t as enum ('active', 'paused', 'done', 'dropped');
create type project_status_t as enum ('idea', 'active', 'paused', 'shipped', 'archived');
create type task_status_t as enum ('todo', 'doing', 'done', 'cancelled');
create type priority_t as enum ('low', 'medium', 'high', 'critical');

create type habit_kind_t as enum ('build', 'quit');
create type habit_metric_t as enum ('boolean', 'count', 'minutes');
create type cadence_t as enum ('daily', 'weekly', 'monthly', 'custom');

-- limit   = batas maksimum (contoh: sosial media 60 menit/hari)
-- minimum = batas minimum  (contoh: baca buku 5 halaman/hari)
create type constraint_kind_t as enum ('limit', 'minimum');
create type period_t as enum ('day', 'week', 'month');

create type review_kind_t as enum ('weekly', 'monthly', 'quarterly');
create type quote_era_t as enum ('roman', 'greek', 'ancient', 'modern');

create type media_type_t as enum (
  'anime', 'manga', 'manhua', 'manhwa', 'movie', 'tv', 'book', 'music'
);
create type media_status_t as enum ('planned', 'in_progress', 'completed', 'paused', 'dropped');

create type note_kind_t as enum ('note', 'plan', 'identity', 'review', 'study', 'inbox');
create type tx_kind_t as enum ('income', 'expense', 'transfer');

-- ----------------------------------------------------------------------------
-- Trigger umum: sentuh updated_at setiap update.
-- ----------------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

comment on function set_updated_at() is
  'Trigger standar: memperbarui kolom updated_at pada setiap UPDATE.';

insert into schema_migrations (version) values ('0001_foundation')
  on conflict do nothing;
