-- ============================================================================
-- seed/0004_protocols.sql
-- Protokol hal-hal kecil: cara berjalan, bernapas, mewing, hidrasi, postur.
-- Semua bisa dimatikan/diubah dari halaman /protocols.
-- ============================================================================

insert into protocols (name, category, summary, steps, cue, sort_order) values
  ('Cara berjalan', 'walking',
   'Jalan dengan postur tegak, langkah tenang, dan pandangan ke depan.',
   '[
     "Berdiri tegak: telinga, bahu, pinggul, dan pergelangan kaki sejajar.",
     "Pandangan 5-10 meter ke depan, bukan ke kaki.",
     "Langkah mendarat di tengah kaki, bukan tumit menghantam.",
     "Bahu rileks, tangan mengayun wajar, tidak mengepal.",
     "Napas lewat hidung; langkah selaras dengan napas."
   ]'::jsonb,
   'Tegak, tenang, tidak terburu-buru.', 1),
  ('Pernapasan hidung', 'breathing',
   'Bernapas lewat hidung, lambat, dan dalam ke diafragma.',
   '[
     "Tutup mulut; hirup lewat hidung 4 detik.",
     "Tahan 2 detik tanpa menegangkan leher.",
     "Buang lewat hidung 6 detik.",
     "Ulangi 5 kali sebelum memulai pekerjaan berat.",
     "Saat hidung tersumbat, bersihkan dulu; jangan bernapas lewat mulut terus-menerus."
   ]'::jsonb,
   'Hidung, lambat, perut mengembang.', 2),
  ('Mewing', 'mewing',
   'Posisi lidah menempel di langit-langit, gigi rapat ringan, bibir tertutup.',
   '[
     "Tutup bibir tanpa mengatupkan gigi terlalu kuat.",
     "Tempelkan seluruh lidah (termasuk belakang) ke langit-langit.",
     "Pertahankan sepanjang hari, terutama saat duduk dan bekerja.",
     "Jangan menekan gigi depan; rahang rileks.",
     "Berhenti jika terasa nyeri pada rahang — ini bukan latihan kekuatan."
   ]'::jsonb,
   'Lidah di langit-langit, rahang rileks.', 3),
  ('Hidrasi', 'hydration',
   'Air putih cukup sepanjang hari, bukan sekaligus.',
   '[
     "Minum 1 gelas setelah bangun tidur.",
     "Minum 1 gelas sebelum setiap makan.",
     "Bawa botol; isi ulang saat kosong.",
     "Berhenti minum banyak 1 jam sebelum tidur.",
     "Cek warna urin: kuning muda adalah target."
   ]'::jsonb,
   'Botol selalu dalam jangkauan.', 4),
  ('Sinar matahari pagi', 'sunlight',
   'Paparan cahaya pagi 10-20 menit untuk ritme tidur.',
   '[
     "Keluar dalam 1 jam setelah bangun, tanpa kacamata hitam.",
     "Hadapkan wajah ke cahaya, jangan menatap matahari.",
     "10-20 menit cukup; langit mendung tetap berguna.",
     "Tanpa jendela tertutup — kaca memblokir banyak cahaya.",
     "Bila tidak memungkinkan, gunakan lampu terang 10.000 lux."
   ]'::jsonb,
   'Cahaya pagi sebelum layar.', 5),
  ('Postur duduk', 'posture',
   'Duduk dengan dukungan pinggang, layar sejajar mata.',
   '[
     "Kaki menapak penuh; lutut sekitar 90 derajat.",
     "Pinggang disangga; jangan membungkuk ke depan.",
     "Layar sejajar mata, jarak satu lengan.",
     "Bahu turun, siku dekat badan.",
     "Berdiri dan bergerak 2-3 menit setiap 45 menit."
   ]'::jsonb,
   'Berdiri tiap 45 menit.', 6),
  ('Ritme tidur', 'sleep',
   'Waktu tidur dan bangun yang konsisten, ruangan gelap dan sejuk.',
   '[
     "Tetapkan jam tidur dan bangun yang sama setiap hari.",
     "Matikan layar 45 menit sebelum tidur.",
     "Ruangan gelap, tenang, sekitar 20-22 derajat.",
     "Hindari kafein setelah pukul 14.00.",
     "Jika sulit tidur 20 menit, bangkit dan baca sampai mengantuk."
   ]'::jsonb,
   'Jam yang sama, setiap hari.', 7)
on conflict do nothing;
