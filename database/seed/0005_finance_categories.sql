-- ============================================================================
-- seed/0005_finance_categories.sql
-- Akun dan kategori awal. Semua bisa diubah dari /finance.
-- ============================================================================

insert into accounts (name, kind, opening_balance, sort_order) values
  ('Tunai', 'cash', 0, 1),
  ('Bank', 'bank', 0, 2),
  ('E-wallet', 'ewallet', 0, 3)
on conflict (name) do nothing;

insert into categories (name, kind, color, icon, sort_order) values
  ('Gaji', 'income', '#8fbf7f', 'wallet', 1),
  ('Freelance', 'income', '#8fa596', 'briefcase', 2),
  ('Investasi', 'income', '#c9b27a', 'trending-up', 3),
  ('Makan', 'expense', '#e0b15c', 'utensils', 10),
  ('Transportasi', 'expense', '#8fa596', 'car', 11),
  ('Tempat tinggal', 'expense', '#c9b27a', 'home', 12),
  ('Kesehatan', 'expense', '#8fbf7f', 'heart-pulse', 13),
  ('Belajar', 'expense', '#7fa59a', 'book-open', 14),
  ('Hiburan', 'expense', '#e08573', 'music', 15),
  ('Langganan', 'expense', '#b08968', 'repeat', 16),
  ('Sosial media / iklan', 'expense', '#c0562f', 'megaphone', 17),
  ('Lain-lain', 'expense', '#a8a29a', 'circle-ellipsis', 99)
on conflict (kind, name) do nothing;
