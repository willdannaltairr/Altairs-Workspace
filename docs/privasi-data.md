# Privasi dan data

## Prinsip

1. **Satu pemilik.** Tidak ada akun lain, tidak ada berbagi, tidak ada halaman publik.
2. **Minimal.** Yang disimpan hanya yang dipakai untuk menampilkan kembali hidupmu.
3. **Bisa dibawa pergi.** Semua data bisa diekspor kapan saja dalam format terbuka.
4. **Tidak untuk iklan.** Tidak ada analytics pihak ketiga, tidak ada pixel, tidak ada
   pelacakan lintas situs.

## Di mana data berada

| Data | Tempat | Akses |
|---|---|---|
| Profil, habit, task, goal, jurnal, catatan, keuangan, media (metadata), XP | PostgreSQL (Supabase Free, Singapore) — host saja, tanpa SDK | Server saja, lewat `DATABASE_URL` |
| Gambar catatan, screenshot showcase, tekstur taste | Backblaze B2 (bucket private) | URL bertanda tangan 5 menit, hanya lewat route ber-sesi |
| EPUB/PDF milik sendiri | Belum didukung lewat storage (baru `img/`); sementara tautan pribadi | — |
| Password | Hash scrypt di env | Tidak pernah disimpan mentah |
| Key AI | `app_settings.ai_api_key_enc` (AES-256-GCM) | Server saja |
| Langganan push | Tabel `push_subscriptions` | Endpoint + kunci publik perangkat |
| Log aktivitas | Tabel `activity_log` | Server saja |
| Sesi | Cookie HttpOnly di perangkat | JWT bertanda tangan |

## Yang TIDAK disimpan

- Film, anime, dan musik: hanya referensi (id provider, URL putar sementara). Tidak ada file
  media berhak cipta di database.
- Riwayat pencarian media: hanya item yang kamu simpan ke library.
- Isi percakapan AI: disimpan di `ai_conversations`/`ai_messages` agar bisa dilanjutkan; bisa
  dihapus per percakapan.
- Key AI dalam bentuk teks di client: tidak pernah dikirim balik ke browser, hanya status
  "terisi/kosong".

## Retensi

| Data | Retensi default |
|---|---|
| `note_versions` | 20 versi terakhir per catatan (fase 3 memangkas otomatis) |
| `ai_messages` | Tanpa batas; hapus manual per percakapan |
| `activity_log` | 12 bulan, lalu diarsipkan/dihapus |
| `daily_snapshots` | Permanen (kecil, ±1 baris/hari) |
| `push_subscriptions` | Dihapus saat push gagal permanen (410 Gone) |
| `quote_history` | Permanen (kecil) |

Kebijakan pemangkasan dijalankan oleh penjadwal eksternal (cron-job.org → `/api/cron/dispatch`)
di fase 7, bukan oleh `pg_cron` — Supabase Free mem-pause project yang menganggur.

## Kapasitas (Supabase Free + Backblaze B2)

Database: **500 MB** (Supabase Free), tanpa backup otomatis, project di-pause setelah ~7 hari
tanpa aktivitas (dijaga `/api/keepalive`). Aset: **10 GB** storage + 1 GB unduhan/hari
(Backblaze B2 Free).

Perkiraan pemakaian aplikasi ini:

| Sumber | Perkiraan |
|---|---|
| Habit log (10 habit × 365 hari) | ±3.650 baris/tahun, < 1 MB |
| Task, XP, snapshot | ±5.000 baris/tahun, < 2 MB |
| Jurnal + review | < 1 MB/tahun |
| Catatan (teks) | ±200 catatan × 3 KB = 0,6 MB + index |
| Keuangan (5 transaksi/hari) | ±1.800 baris/tahun, < 1 MB |
| Chat AI (100 pesan/bulan) | ±1.200 pesan/tahun, ±2 MB |
| **Total** | **±20 MB/tahun**; 5 tahun ±100–150 MB dengan index |

Kesimpulan: cukup untuk bertahun-tahun, asalkan file besar tidak masuk database.

Yang harus dijaga:

- **Backup**: Supabase Free **tidak** menyertakan backup otomatis. Lakukan `pg_dump` berkala lewat
  pgAdmin sebelum perubahan besar, dan simpan di luar Supabase.
- **Idle**: project di-pause setelah ~7 hari tanpa aktivitas. `/api/keepalive` dipanggil
  cron-job.org tiap 1–3 hari; data tetap ada walau sempat pause.
- **Database 500 MB**: cukup untuk data teks puluhan tahun selama file tidak masuk database.
- **Aset 10 GB**: gambar WebP 2000 px + thumbnail; kuota unduhan 1 GB/hari cukup untuk pemakaian
  satu orang.
- **Import massal**: lakukan per batch, karena WAL bisa tumbuh cepat pada satu transaksi besar.

## Ekspor dan penghapusan

- `/api/export` (fase 7): JSON semua tabel + CSV transaksi, diunduh sebagai satu arsip.
- Menghapus catatan menghapus versi dan tautannya (`on delete cascade`).
- Menghapus proyek tidak menghapus goal; tautannya menjadi `null`.
- Menghapus akun = menghapus project di Supabase dan bucket di Backblaze. Tidak ada tombol "hapus
  akun" karena tidak ada akun; seluruh data ada di dua layanan yang kamu kendalikan.

## Pihak ketiga

| Layanan | Peran | Data yang terlihat |
|---|---|---|
| Vercel | Hosting | Request, log fungsi (tanpa body) |
| Supabase | Database PostgreSQL (host saja) | Seluruh data terstruktur |
| Backblaze B2 | Gambar dan lampiran | Berkas gambar + metadata objek |
| Render | media-api | Permintaan pencarian/putar media |
| Google Fonts | Font | IP saat memuat font (bisa diganti self-host bila diinginkan) |
| Penyedia AI | Chat/dikte | Hanya prompt yang kamu kirim saat itu |

Tidak ada satu pun yang menerima data keuangan atau jurnalmu kecuali kamu sendiri yang
mengirimnya ke AI melalui chat.

## Kalimat jujur

Karena aplikasi ini privat, keamanan terbesarnya bukan enkripsi end-to-end — datamu tersimpan
dalam bentuk yang bisa dibaca server (dan oleh karena itu, oleh penyedia database). Itu
konsekuensi dari fitur pencarian, agregasi, dan AI. Yang dijaga adalah **akses**: tidak ada
yang bisa masuk tanpa password, dan tidak ada jalur publik.
