-- ============================================================================
-- 0012_showcase.sql
-- Showcase situs, tautan sosial, dan entri portofolio (privat, tautan keluar).
-- ============================================================================

create table showcase_sites (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text not null,
  description text,
  screenshot_url text,
  tech text[] not null default '{}',
  status text not null default 'live'
    check (status in ('live', 'wip', 'archived', 'concept')),
  featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index showcase_sites_order_idx on showcase_sites (sort_order, created_at desc);

create table social_links (
  id uuid primary key default gen_random_uuid(),
  platform text not null,
  label text,
  handle text,
  url text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table portfolio_entries (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text,
  url text,
  image_url text,
  tags text[] not null default '{}',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger showcase_sites_touch before update on showcase_sites
  for each row execute function set_updated_at();
create trigger portfolio_entries_touch before update on portfolio_entries
  for each row execute function set_updated_at();

insert into schema_migrations (version) values ('0012_showcase')
  on conflict do nothing;
