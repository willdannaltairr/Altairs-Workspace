-- ============================================================================
-- 0010_media.sql
-- Perpustakaan media: anime, manga/manhua/manhwa, film, serial, buku, musik.
-- Metadata boleh dari provider; file tidak disimpan di database.
-- ============================================================================

create table media_items (
  id uuid primary key default gen_random_uuid(),
  type media_type_t not null,
  provider text not null,
  provider_id text not null,
  title text not null,
  title_native text,
  synopsis text,
  cover_url text,
  year integer,
  status media_status_t not null default 'planned',
  rating smallint check (rating between 1 and 10),
  total_units integer,
  current_unit numeric(10,2) not null default 0 check (current_unit >= 0),
  unit_label text,
  playback_ref jsonb not null default '{}'::jsonb,
  external_url text,
  notes text,
  started_at date,
  completed_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (type, provider, provider_id)
);

comment on column media_items.playback_ref is
  'Referensi putar dari provider: {"episodeId":...} atau {"audioId":...}. Bukan file.';

create index media_items_type_idx on media_items (type, status);
create index media_items_title_trgm_idx on media_items using gin (title gin_trgm_ops);

create table media_progress (
  id uuid primary key default gen_random_uuid(),
  media_item_id uuid not null references media_items (id) on delete cascade,
  date date not null default current_date,
  unit numeric(10,2),
  position_seconds integer,
  percent numeric(5,2) check (percent between 0 and 100),
  note text,
  created_at timestamptz not null default now()
);

create index media_progress_item_idx on media_progress (media_item_id, date desc);

create table media_collections (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  created_at timestamptz not null default now()
);

create table media_collection_items (
  collection_id uuid not null references media_collections (id) on delete cascade,
  media_item_id uuid not null references media_items (id) on delete cascade,
  sort_order integer not null default 0,
  primary key (collection_id, media_item_id)
);

create trigger media_items_touch before update on media_items
  for each row execute function set_updated_at();

insert into schema_migrations (version) values ('0010_media')
  on conflict do nothing;
