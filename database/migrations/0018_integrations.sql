-- ============================================================================
-- 0018_integrations.sql
-- Token integrasi eksternal (GitHub/Chess/Lichess/Duolingo), terenkripsi
-- AES-256-GCM di aplikasi memakai SETTINGS_ENCRYPTION_KEY. Nilai yang
-- tersimpan di sini tidak pernah bisa dipakai langsung.
-- ============================================================================

create table integration_tokens (
  provider text primary key
    check (provider in ('github', 'chess', 'lichess', 'duolingo')),
  username text,
  token_enc text,
  meta jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

comment on table integration_tokens is
  'Satu baris per provider. token_enc kosong = API publik tanpa token.';

alter table integration_tokens enable row level security;

create trigger integration_tokens_touch before update on integration_tokens
  for each row execute function set_updated_at();

insert into schema_migrations (version) values ('0018_integrations')
  on conflict do nothing;
