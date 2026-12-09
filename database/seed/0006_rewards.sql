-- ============================================================================
-- seed/0006_rewards.sql
-- Self-reward per level. Klaim hanya lolos jika gerbang disiplin terpenuhi
-- (lihat fungsi claim_reward di 0016_functions.sql).
-- ============================================================================

insert into rewards (name, description, unlock_level, repeatable) values
  ('Satu episode anime tanpa rasa bersalah', 'Ditonton setelah semua habit hari itu selesai.', 3, true),
  ('Makan enak di luar', 'Satu kali makan di tempat favorit.', 4, true),
  ('Buku baru', 'Satu buku dari daftar keinginan.', 5, true),
  ('Hari istirahat penuh', 'Satu hari tanpa target, tetap tanpa batas yang dilanggar.', 6, false),
  ('Gadget kecil', 'Aksesori atau alat yang sudah lama diincar.', 8, false),
  ('Perjalanan akhir pekan', 'Satu malam keluar kota.', 10, false),
  ('Barang besar', 'Sesuatu yang benar-benar diinginkan, setelah dievaluasi.', 15, false)
on conflict do nothing;
