-- ============================================================================
-- 0008_notes.sql
-- Catatan ala Obsidian: folder, tag, wiki-link, versi, lampiran.
-- ============================================================================

create table folders (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  parent_id uuid references folders (id) on delete cascade,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (parent_id, name)
);

create table notes (
  id uuid primary key default gen_random_uuid(),
  folder_id uuid references folders (id) on delete set null,
  title text not null default 'Tanpa judul',
  kind note_kind_t not null default 'note',
  content_json jsonb not null default '{}'::jsonb,
  content_html text not null default '',
  content_text text not null default '',
  search tsvector generated always as (
    to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(content_text, ''))
  ) stored,
  is_pinned boolean not null default false,
  is_archived boolean not null default false,
  daily_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index notes_search_idx on notes using gin (search);
create index notes_title_trgm_idx on notes using gin (title gin_trgm_ops);
create index notes_kind_idx on notes (kind, is_archived);
create index notes_daily_idx on notes (daily_date);

create table tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  color text,
  created_at timestamptz not null default now()
);

create table note_tags (
  note_id uuid not null references notes (id) on delete cascade,
  tag_id uuid not null references tags (id) on delete cascade,
  primary key (note_id, tag_id)
);

create table note_links (
  id uuid primary key default gen_random_uuid(),
  from_note_id uuid not null references notes (id) on delete cascade,
  to_note_id uuid references notes (id) on delete set null,
  target_title text not null,
  link_type text not null default 'wiki' check (link_type in ('wiki', 'embed', 'mention')),
  created_at timestamptz not null default now(),
  unique (from_note_id, target_title, link_type)
);

create index note_links_to_idx on note_links (to_note_id);
create index note_links_title_idx on note_links (lower(target_title));

create table note_versions (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references notes (id) on delete cascade,
  content_json jsonb not null,
  content_html text not null default '',
  content_text text not null default '',
  created_at timestamptz not null default now()
);

create index note_versions_note_idx on note_versions (note_id, created_at desc);

create table note_attachments (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references notes (id) on delete cascade,
  storage_path text not null,
  mime text,
  size_bytes bigint,
  created_at timestamptz not null default now()
);

create trigger notes_touch before update on notes
  for each row execute function set_updated_at();

insert into schema_migrations (version) values ('0008_notes')
  on conflict do nothing;
