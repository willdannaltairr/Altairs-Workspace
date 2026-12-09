-- ============================================================================
-- 0017_lockdown.sql
-- Keamanan: jaring pengaman terakhir, tanpa mengunci pemilik database.
--
-- Yang dilakukan:
--   1. RLS diaktifkan (TANPA force) pada semua tabel public. Di Postgres biasa
--      ini nyaris tidak berdampak karena pemilik tabel melewati RLS; tujuannya
--      agar kebiasaan "tabel publik tanpa proteksi" tidak terbawa.
--   2. Eksekusi fungsi dicabut dari PUBLIC, lalu diberikan kembali ke pemilik
--      skema — sehingga aplikasi tetap bisa memanggil fungsi, sedangkan role
--      umum tidak.
--   3. Bila role anon/authenticated/service_role ada (database hasil Supabase),
--      aksesnya dicabut semua. Aplikasi tidak memakai Supabase Auth, Storage,
--      maupun Data API, jadi tidak ada satu pun dari ketiga role itu yang perlu
--      izin. Ini yang membuat publishable key tidak bisa membaca apa pun.
--
-- Catatan penting: JANGAN memakai `force row level security`. FORCE membuat
-- pemilik tabel ikut tunduk pada RLS, yang bisa mengunci pgAdmin saat kamu
-- mengelola data sendiri — persis kebalikan dari tujuan aplikasi ini.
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

    if has_anon then
      execute format('revoke all on table public.%I from anon', r.tablename);
    end if;
    if has_authenticated then
      execute format('revoke all on table public.%I from authenticated', r.tablename);
    end if;
    if has_service_role then
      execute format('revoke all on table public.%I from service_role', r.tablename);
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
      execute format('revoke all on table public.%I from service_role', r.viewname);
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
      execute format('revoke all on sequence public.%I from service_role', r.sequencename);
    end if;
  end loop;
end;
$$;

-- Fungsi: cabut dari PUBLIC, lalu kembalikan ke pemilik skema. Urutan ini
-- penting — `revoke ... from public` saja akan membuat aplikasi kehilangan
-- izin memanggil fungsinya sendiri.
revoke all on all functions in schema public from public;
grant execute on all functions in schema public to current_user;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on all functions in schema public from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on all functions in schema public from authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    revoke all on all functions in schema public from service_role;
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
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'alter default privileges in schema public revoke all on tables from service_role';
    execute 'alter default privileges in schema public revoke all on sequences from service_role';
    execute 'alter default privileges in schema public revoke execute on functions from service_role';
  end if;
end;
$$;

insert into schema_migrations (version) values ('0017_lockdown')
  on conflict do nothing;
