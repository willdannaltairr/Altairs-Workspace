-- ============================================================================
-- 0011_finance.sql
-- Akun, kategori, transaksi, budget, transaksi berulang (IDR).
-- ============================================================================

create table accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  kind text not null default 'cash'
    check (kind in ('cash', 'bank', 'ewallet', 'investment', 'other')),
  currency text not null default 'IDR',
  opening_balance numeric(14,2) not null default 0,
  archived boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null check (kind in ('income', 'expense')),
  parent_id uuid references categories (id) on delete set null,
  color text,
  icon text,
  archived boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (kind, name)
);

create table transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts (id) on delete restrict,
  category_id uuid references categories (id) on delete set null,
  kind tx_kind_t not null default 'expense',
  amount numeric(14,2) not null check (amount > 0),
  date date not null default current_date,
  note text,
  transfer_account_id uuid references accounts (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transactions_transfer_check
    check ((kind = 'transfer') = (transfer_account_id is not null)),
  constraint transactions_transfer_distinct
    check (transfer_account_id is null or transfer_account_id <> account_id)
);

create index transactions_date_idx on transactions (date desc);
create index transactions_category_idx on transactions (category_id, date desc);
create index transactions_account_idx on transactions (account_id, date desc);

create table budgets (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories (id) on delete cascade,
  month date not null,
  amount numeric(14,2) not null check (amount >= 0),
  created_at timestamptz not null default now(),
  unique (category_id, month),
  check (extract(day from month) = 1)
);

create table recurring_transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts (id) on delete cascade,
  category_id uuid references categories (id) on delete set null,
  kind tx_kind_t not null default 'expense',
  amount numeric(14,2) not null check (amount > 0),
  note text,
  rrule text not null,
  timezone text not null default 'Asia/Jakarta',
  next_run_at timestamptz not null default now(),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index recurring_transactions_due_idx
  on recurring_transactions (next_run_at) where active;

create trigger accounts_touch before update on accounts
  for each row execute function set_updated_at();
create trigger transactions_touch before update on transactions
  for each row execute function set_updated_at();
create trigger recurring_transactions_touch before update on recurring_transactions
  for each row execute function set_updated_at();

insert into schema_migrations (version) values ('0011_finance')
  on conflict do nothing;
