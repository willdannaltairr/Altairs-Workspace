-- ============================================================================
-- 0017_rls.sql
-- Keamanan: RLS aktif tanpa policy, akses hanya lewat service role di server.
-- Browser tidak pernah memegang key Supabase.
--
-- Catatan: role anon/authenticated/service_role disediakan Supabase. Blok di
-- bawah memeriksa keberadaan role agar migrasi tetap bisa dijalankan di
-- Postgres biasa (mis. saat diuji lokal) tanpa error.
-- ============================================================================

do $$
declare
  r record;
  has_anon boolean := exists (select 1 from pg_roles where rolname = 'anon');
  has_authenticated boolean := exists (select 1 from pg_roles where rolname = 'authenticated');
  has_service_role boolean := exists (select 1 from pg_roles where rolname = 'service_role');
begin
  for r in select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('alter table public.%I enable row level security', r.tablename);
    -- Sengaja TANPA force: FORCE membuat pemilik tabel ikut tunduk pada RLS,
    -- yang bisa mengunci SQL Editor/pgAdmin saat kamu mengelola data sendiri.
    -- Keamanan sudah dijaga oleh revoke grant di bawah.

    if has_anon then
      execute format('revoke all on table public.%I from anon', r.tablename);
    end if;
    if has_authenticated then
      execute format('revoke all on table public.%I from authenticated', r.tablename);
    end if;
    if has_service_role then
      execute format('grant all on table public.%I to service_role', r.tablename);
    end if;
  end loop;

  for r in select viewname from pg_views where schemaname = 'public'
  loop
    if has_anon then
      execute format('revoke all on table public.%I from anon', r.viewname);
    end if;
    if has_authenticated then
      execute format('revoke all on table public.%I from authenticated', r.viewname);
    end if;
    if has_service_role then
      execute format('grant select on table public.%I to service_role', r.viewname);
    end if;
  end loop;

  for r in select sequencename from pg_sequences where schemaname = 'public'
  loop
    if has_anon then
      execute format('revoke all on sequence public.%I from anon', r.sequencename);
    end if;
    if has_authenticated then
      execute format('revoke all on sequence public.%I from authenticated', r.sequencename);
    end if;
    if has_service_role then
      execute format('grant usage, select on sequence public.%I to service_role', r.sequencename);
    end if;
  end loop;
end;
$$;

-- Fungsi: jangan pernah bisa dipanggil anon/authenticated.
revoke all on all functions in schema public from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on all functions in schema public from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on all functions in schema public from authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on all functions in schema public to service_role;
  end if;
end;
$$;

-- Default privileges untuk objek yang dibuat setelah migrasi ini.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'alter default privileges in schema public revoke all on tables from anon';
    execute 'alter default privileges in schema public revoke all on sequences from anon';
    execute 'alter default privileges in schema public revoke execute on functions from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'alter default privileges in schema public revoke all on tables from authenticated';
    execute 'alter default privileges in schema public revoke all on sequences from authenticated';
    execute 'alter default privileges in schema public revoke execute on functions from authenticated';
  end if;
end;
$$;

-- Supabase Storage: dua bucket privat. Hanya server yang membuat signed URL.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit)
    values ('altair', 'altair', false, 52428800)
    on conflict (id) do nothing;

    insert into storage.buckets (id, name, public, file_size_limit)
    values ('altair-media', 'altair-media', false, 52428800)
    on conflict (id) do nothing;
  end if;
end;
$$;

insert into schema_migrations (version) values ('0017_rls')
  on conflict do nothing;
