# Skill: database Altair

Bacaan wajib sebelum menyentuh `database/`.

## Aturan dasar

1. **SQL murni, bukan ORM.** Migrasi adalah file `.sql` bernomor di `database/migrations/`.
   Tidak ada Drizzle/Prisma. Tipe TypeScript ditulis manual di `web/src/lib/db.ts`.
2. **Jangan pernah memprovisikan database pengguna.** Kamu menyiapkan SQL; pengguna menjalankannya
   sendiri di pgAdmin. Jangan meminta connection string untuk menulis langsung.
3. **Satu jalur akses: server.** Browser tidak pernah menyentuh database. `DATABASE_URL` hanya
   dibaca `web/src/lib/db.ts` di server. Tidak ada SDK database di komponen klien.
4. **Uji sebelum menyerahkan.** `npm run check:sql` menjalankan semua migrasi + seed di PGlite
   (Postgres WASM). Wajib hijau.
5. **Idempoten.** Setiap migrasi dicatat di `schema_migrations`; seed memakai
   `on conflict do nothing`. Menjalankan ulang tidak boleh merusak data.
6. **Portabel.** Jangan memakai fitur yang hanya ada di satu penyedia. `pg_cron` **tidak** dipakai
   (Supabase Free pause dan `pg_cron` tidak mencegahnya); `pg_net` dan Storage vendor tidak boleh
   diasumsikan ada. Semua jadwal lewat HTTP ke `/api/cron/dispatch`.

## Konvensi skema

- Nama tabel jamak, `snake_case`: `habit_logs`, `life_constraints`, `daily_snapshots`.
- Primary key: `uuid default gen_random_uuid()`.
- Waktu: `timestamptz`; tanggal kalender: `date`.
- Uang: `numeric(14,2)` dalam IDR; tidak pernah `float`.
- Enum untuk nilai tertutup; `text` + `check` untuk nilai yang mungkin berkembang.
- Setiap tabel yang bisa diubah punya `created_at` dan `updated_at`, dengan trigger
  `set_updated_at()`.
- Nama tabel yang bertabrakan dengan kata kunci SQL diberi prefiks: `life_constraints`
  (bukan `constraints`).

## Fungsi inti

| Fungsi | Kontrak |
|---|---|
| `award_xp(source_type, source_id, amount, date)` | Mengembalikan XP yang benar-benar ditambah; 0 jika sudah ada (unik per hari) |
| `toggle_habit(habit_id, date)` | Centang/lepas; mengembalikan `done`, `value`, `xp_awarded`; melepas centang menghapus XP hari itu |
| `habit_streak(habit_id, date)` | Hari berturut-turut; jika hari ini belum dicentang, hitung sampai kemarin |
| `balance_scores(date)` | JSON `{ domains, total, coverage }`; total = harmonic mean 7 domain; domain tanpa sinyal = netral 50; `total` null bila belum ada sinyal sama sekali |
| `quote_of_day(date)` | Deterministik per tanggal, murni baca — tidak menulis ke database |
| `search_notes(query, limit)` | Full-text + trigram, mengembalikan snippet |
| `refresh_daily_snapshot(date)` | Menyegarkan `daily_snapshots` |
| `claim_reward(id)` | Gerbang: level, kepatuhan 7 hari ≥ 80%, semua batas keras harian tercatat dan terpenuhi, belum diklaim hari itu (unique `reward_id`+`claimed_on`) |
| `dashboard_summary(date)` | Satu JSON untuk seluruh dashboard |

**Jangan mengubah bentuk JSON `dashboard_summary` tanpa memperbarui `DashboardData` di
`web/src/lib/db.ts`.** Keduanya harus cocok.

## Menambah migrasi

1. Buat file berikutnya: `0018_nama_fitur.sql`.
2. Tulis `create table`/`alter table`, index, lalu `insert into schema_migrations`.
3. Jika perlu fungsi, tambahkan di file yang sama atau `0019_functions`; selalu
   `create or replace`.
4. Jalankan `npm run check:sql` — semua file dijalankan berurutan dari kosong.
5. Perbarui `docs/panduan-dev.md` (tabel urutan migrasi).
6. Jangan mengubah migrasi yang sudah dijalankan pengguna; buat migrasi baru.

## Jebakan yang sudah terbukti

| Jebakan | Kenyataan |
|---|---|
| `extract(day from integer)` | Tidak ada; kurangi dua `date` lalu cast `::integer` |
| Index pada `timestamptz::date` | Tidak IMMUTABLE di Postgres; index kolom aslinya, query pakai rentang |
| Enum di operator jsonb (`->> domain_t`) | Cast ke `::text` |
| `jsonb_object_agg(domain_t, …)` | Cast key ke `::text` |
| `force row level security` | Mengunci pemilik tabel juga — bisa memblokir SQL Editor/pgAdmin. Cukup `enable`. |
| Role `anon`/`service_role` | Tidak ada di Postgres biasa; migrasi 0017 memeriksa keberadaannya agar no-op |
| `pg_net` | Tidak tersedia/tidak dipakai; jangan merancang fitur yang bergantung padanya |
| `pg_cron` | Tidak dipakai: Supabase Free mem-pause project dan `pg_cron` tidak mencegahnya. Jadwal lewat cron-job.org → `/api/cron/dispatch` |
| Host `db.*.supabase.co` | IPv6-saja; pakai Session pooler (port 5432) agar terjangkau Vercel |
| `prepare: true` lewat pooler | Prepared statement tidak bertahan di mode transaction; pakai `prepare: false` |
| Numeric overflow | `balance_score numeric(4,2)` tidak cukup untuk 100.00; pakai `(5,2)` |

## Performa

- Dashboard memakai satu query; jangan pecah menjadi banyak query dari server.
- Index untuk: `habits(active, domain)`, `habit_logs(date)`, `tasks(due_date,status)`,
  `transactions(date)`, `notes` GIN search + trigram judul.
- Jangan menambah index untuk kolom yang tidak pernah difilter.
- Supabase Free 500 MB: jangan menyimpan file di database; aset gambar ke B2. Jangan menyimpan
  log selamanya.
- Pool sambungan kecil (`max: 1`) karena serverless dan paket gratis membatasi sambungan.
