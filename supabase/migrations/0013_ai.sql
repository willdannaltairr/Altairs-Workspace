-- ============================================================================
-- 0013_ai.sql
-- Percakapan Jarvis, pesan, memori, dan audit tool run.
-- Embedding disimpan sebagai JSON agar tidak bergantung pada pgvector;
-- bisa dimigrasikan ke vector(768) kapan saja.
-- ============================================================================

create table ai_conversations (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Percakapan baru',
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references ai_conversations (id) on delete cascade,
  role text not null check (role in ('system', 'user', 'assistant', 'tool')),
  content text not null default '',
  tool_calls jsonb,
  tokens_in integer,
  tokens_out integer,
  created_at timestamptz not null default now()
);

create index ai_messages_conversation_idx
  on ai_messages (conversation_id, created_at);

create table ai_memories (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'fact'
    check (kind in ('fact', 'preference', 'pattern', 'summary')),
  content text not null,
  embedding jsonb,
  importance smallint not null default 3 check (importance between 1 and 5),
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create table ai_tool_runs (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references ai_conversations (id) on delete set null,
  tool_name text not null,
  args jsonb not null default '{}'::jsonb,
  result jsonb,
  ok boolean not null default true,
  created_at timestamptz not null default now()
);

create index ai_tool_runs_created_idx on ai_tool_runs (created_at desc);

create trigger ai_conversations_touch before update on ai_conversations
  for each row execute function set_updated_at();

insert into schema_migrations (version) values ('0013_ai')
  on conflict do nothing;
