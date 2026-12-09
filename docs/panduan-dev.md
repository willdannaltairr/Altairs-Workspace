# Panduan pengembangan

## Prasyarat

| Alat | Versi | Catatan |
|---|---|---|
| Node.js | ≥ 20.9 (disarankan 22+) | `node -v` |
| npm | ≥ 10 | ikut Node |
| Git | any | repo dibuat per project, bukan di folder home |
| pgAdmin | any | untuk mengelola database sendiri |

Tidak dibutuhkan untuk Fase 0–7: Docker, WSL, Rust, CLI Supabase, Android Studio. Android Studio +
JDK baru diperlukan di Fase 8 untuk Capacitor. Shell desktop memakai Electron dan hanya butuh
Node — tidak ada toolchain native yang perlu dipasang.

---

## Setup pertama

```bash
npm install
npm run setup
```

`npm run setup` akan:

- membuat `.env.local` dari `.env.example` (jika belum ada),
- mengisi `AUTH_SECRET`, `SETTINGS_ENCRYPTION_KEY`, `CRON_SECRET`, `MEDIA_API_TOKEN`,
- meminta password dan menyimpan hash scrypt-nya di `APP_PASSWORD_HASH`.

Jalankan dengan password langsung (non-interaktif):

```bash
npm run setup -- "password-panjangmu"
```

Ganti password nanti:

```bash
npm run setup -- --rotate-password "password-baru"
```

> Di Windows, `chmod 0600` tidak selalu berlaku. File tetap aman selama folder pengguna tidak
> dibagikan; jangan menaruh `.env.local` di folder sinkronisasi publik.

---

## PostgreSQL (Supabase)

Aplikasi memakai PostgreSQL biasa lewat driver `postgres`. Supabase di sini **hanya host
database** (disebut "Mode 2"): tidak ada `@supabase/supabase-js`, tidak ada Supabase Auth,
Storage, Realtime, atau Data API. Yang dibutuhkan cuma satu connection string.

### Membuat project

1. [supabase.com/dashboard](https://supabase.com/dashboard) → New project → plan **Free**.
2. Region: **Southeast Asia (Singapore)** — paling dekat ke Indonesia.
3. Buka **Connect** di bagian atas halaman project.
4. Pilih **Session pooler** (port `5432`), salin string-nya, ganti
   `[YOUR-DATABASE-PASSWORD]` dengan password database yang kamu buat saat membuat project.
5. Tempel utuh ke `DATABASE_URL`. String pooler sudah memuat `?sslmode=require`.

> **Jangan memakai host `db.<ref>.supabase.co`.** Host itu hanya punya record IPv6 (AAAA),
> sehingga tidak bisa dijangkau Vercel maupun banyak jaringan IPv4. Session pooler IPv4 di
> semua paket dan mendukung prepared statement; transaction pooler (port 6543) tidak, dan
> `postgres.js` memakai pipelining yang bisa menggantung di sana.

### Menjalankan migrasi

**pgAdmin (cara yang kamu sukai)**

1. Buat connection baru. Isi dari dialog Connect → **Session pooler**:
   host `aws-<n>-<region>.pooler.supabase.com`, port `5432`,
   user `postgres.<project-ref>`, password database, database `postgres`, SSL **Require**.
2. Buka Query Tool, jalankan `database/migrations/0001_foundation.sql`, lalu `0002` … `0017`
   berurutan.
3. Lanjutkan semua file di `database/seed/` (0001 → 0007).

**psql (alternatif)**

```bash
for f in database/migrations/*.sql; do psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"; done
for f in database/seed/*.sql; do psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"; done
```

Migrasi tidak memakai perintah khusus Supabase. Satu-satunya blok yang sadar vendor adalah
`0017_lockdown`, yang mencabut akses role `anon`/`authenticated`/`service_role` bila role itu
ada (di Supabase ketiganya ada) dan menjadi no-op di Postgres biasa.

### Menjaga project Free tetap hidup

Supabase Free mem-pause project setelah ~7 hari tanpa aktivitas. Tidak ada backup otomatis.
Karena itu:

- cron-job.org memanggil `GET /api/keepalive` tiap **1–3 hari**. Endpoint ini berjalan di luar
  sesi dan hanya menjalankan `select 1`.
- Lakukan `pg_dump` berkala lewat pgAdmin, simpan di luar Supabase.
- Setelah project di-pause, buka dashboard untuk membangunkan; data tidak hilang.

### Urutan dan isi migrasi

| File | Isi |
|---|---|
| `0001_foundation` | Extension, enum, `schema_migrations`, trigger `updated_at` |
| `0002_identity` | `app_settings`, `profiles`, `tastes`, `personalities`, `niches`, `hobbies` |
| `0003_planning` | `goals`, milestone, `projects`, `project_updates`, `tasks`, `focus_sessions`, `recurring_rules` |
| `0004_daily` | `habits`, `habit_logs`, `routines`, `routine_runs` |
| `0005_discipline` | `life_constraints`, `life_constraint_logs`, `protocols`, `protocol_logs`, `body_metrics` |
| `0006_reviews` | `journal_entries`, `reviews`, `daily_snapshots`, `quotes`, `quote_history`, `calendar_events` |
| `0007_gamification` | `levels`, `xp_events`, `rewards`, `reward_claims` |
| `0008_notes` | `folders`, `notes`, `tags`, `note_links`, `note_versions`, `note_attachments` |
| `0009_study` | `courses`, `lessons`, `study_sessions`, `flashcards`, `inbox_items` |
| `0010_media` | `media_items`, `media_progress`, `media_collections` |
| `0011_finance` | `accounts`, `categories`, `transactions`, `budgets`, `recurring_transactions` |
| `0012_showcase` | `showcase_sites`, `social_links`, `portfolio_entries` |
| `0013_ai` | `ai_conversations`, `ai_messages`, `ai_memories`, `ai_tool_runs` |
| `0014_notifications` | `push_subscriptions`, `reminders`, `notifications`, `activity_log` |
| `0015_views` | View level, arus kas, kategori, lanjutkan media |
| `0016_functions` | `award_xp`, `toggle_habit`, `habit_streak`, `balance_scores`, `quote_of_day`, `search_notes`, `refresh_daily_snapshot`, `claim_reward`, `dashboard_summary` |
| `0017_lockdown` | RLS aktif tanpa force, cabut eksekusi fungsi dari PUBLIC (vendor-safe) |

> Catatan: tabel batas bernama `life_constraints` karena `constraints` adalah kata kunci SQL.

### Seed

| File | Isi |
|---|---|
| `0001_levels` | 20 level dengan ambang XP |
| `0002_quotes` | 90+ kutipan (Roman, Greek, ancient, modern) |
| `0003_tastes` | Lima preset tampilan |
| `0004_protocols` | Berjalan, napas, mewing, hidrasi, sinar matahari, postur, tidur |
| `0005_finance_categories` | Tiga akun + kategori pemasukan/pengeluaran |
| `0006_rewards` | Self-reward per level |
| `0007_defaults` | Baris tunggal pengaturan dan profil |

Seed aman dijalankan berulang (`on conflict do nothing`).

### Memeriksa hasilnya

Jalankan aplikasi, lalu buka `http://localhost:3000/api/health/db`. Semua tabel inti dan
`dashboard_summary` harus `true`.

Tanpa membuka browser:

```bash
curl -s http://localhost:3000/api/health/db | jq
```

### Menguji SQL tanpa database

```bash
npm run check:sql
```

Perintah ini menjalankan seluruh migrasi dan seed di Postgres in-memory (PGlite), lalu memanggil
fungsi inti. Cocok untuk memastikan tidak ada salah ketik sebelum menyentuh database
sungguhan. Tidak menyentuh database mana pun.

---

## Menjalankan aplikasi

```bash
cd web
npm run dev      # http://localhost:3000
```

Rute:

| URL | Isi |
|---|---|
| `/login` | Gerbang password |
| `/` | Dashboard |
| `/tastes` | Pemilih tema |
| `/settings` | Status environment |
| `/api/health/db` | Pemeriksaan database (butuh sesi) |
| `/api/keepalive` | Denyut ber-token untuk penjadwal (`CRON_SECRET`) |

Perintah verifikasi:

```bash
npm run typecheck
npm run lint
npm test
npm run check:sql
npm run storage:check     # uji unggah/baca/hapus nyata ke bucket B2
npm run build
```

---

## Deploy ke Vercel

1. Push repo **private** ke GitHub.
2. Vercel → Add New → Project → import repo.
3. Framework terdeteksi otomatis: Next.js. Root directory: akar repo.
4. Isi Environment Variables (Production dan Preview):
   - `NEXT_PUBLIC_APP_URL` = `https://<project>.vercel.app`
   - `DATABASE_URL` (Session pooler Supabase, port 5432, wajib `?sslmode=require`)
   - `AUTH_SECRET`, `APP_PASSWORD_HASH`, `SETTINGS_ENCRYPTION_KEY`
   - `CRON_SECRET`, `MEDIA_API_TOKEN`, `MEDIA_API_URL`
   - `B2_KEY_ID`, `B2_APPLICATION_KEY`, `B2_BUCKET_NAME`, `B2_REGION`, `B2_ENDPOINT`
   - `VAPID_*` (saat fiturnya dipakai)
5. Deploy. Buka domain, login dengan password yang dibuat lewat `npm run setup`.
6. Setelah domain final, perbarui `NEXT_PUBLIC_APP_URL` agar tautan absolut benar.

**Jangan** memasang `DATABASE_URL` sebagai variabel `NEXT_PUBLIC_*`, dan jangan menambahkan
`NEXT_PUBLIC_SUPABASE_*` — aplikasi ini tidak memakai Supabase SDK maupun Data API.

---

## Media API di Render

```bash
cd media-api
npm install
cp .env.example .env
npm run dev
```

Deploy:

1. Render → New → Blueprint → repo yang sama. `media-api/render.yaml` menunjuk
   `rootDir: media-api`.
2. Isi `MEDIA_API_TOKEN` (sama dengan Vercel) dan `APP_ORIGIN`.
3. Salin URL service ke `MEDIA_API_URL` di Vercel, lalu redeploy.

Detail kontrak dan keamanan: [`media-api/README.md`](../media-api/README.md).

---

## Backblaze B2 (aset gambar)

1. Buat bucket **private** di [secure.backblaze.com](https://secure.backblaze.com/b2_buckets.htm).
   Free: 10 GB storage + 1 GB unduhan/hari.
2. Application Keys → Add a New Application Key. Batasi ke bucket itu dan cukup beri
   `listFiles`, `readFiles`, `writeFiles`, `deleteFiles` — bukan key administratif.
3. Isi `.env.local`:

   | Variabel | Nilai |
   |---|---|
   | `B2_KEY_ID` | `keyID` dari halaman Application Keys |
   | `B2_APPLICATION_KEY` | `applicationKey` (hanya tampil sekali) |
   | `B2_BUCKET_NAME` | nama bucket, mis. `Altairs-Workspace` |
   | `B2_REGION` | region bucket, mis. `us-east-005` |
   | `B2_ENDPOINT` | `https://s3.<region>.backblazeb2.com` |

4. Uji tanpa membuka aplikasi:

   ```bash
   npm run storage:check
   ```

   Perintah ini memuat `.env.local`, mengunggah PNG kecil, membacanya kembali lewat URL
   bertanda tangan, lalu menghapusnya. Semua langkah harus lulus.

Kredensial hanya dibaca server (`web/src/lib/storage.ts`). Bucket tetap private; browser menerima
pengalihan ke URL bertanda tangan 5 menit. CORS tidak diperlukan selama berkas disajikan lewat
`<img src>` dan bukan `fetch()` lintas origin.

---

## Web Push (fase 7)

```bash
npm run secrets -- --vapid
```

Salin pasangan kunci ke Environment Variables. `VAPID_SUBJECT` diisi `mailto:` alamat email.

---

## Pemecahan masalah

| Gejala | Penyebab umum | Tindakan |
|---|---|---|
| Login 503 "Server belum dikonfigurasi" | `AUTH_SECRET` atau `APP_PASSWORD_HASH` kosong | `npm run setup` |
| Login selalu "Password salah" | Hash rusak karena `$` di-expand `.env`, atau format lama | `npm run setup -- --rotate-password` (format baru memakai `:`) |
| Dashboard "Database belum tersambung" | `DATABASE_URL` kosong atau salah | Isi `.env.local`, restart dev |
| Gagal koneksi `no pg_hba.conf entry` / `SSL required` | URL tanpa `?sslmode=require` | Tambahkan parameter itu |
| `getaddrinfo ENOTFOUND` / connect timeout ke `db.*.supabase.co` | Host direct Supabase IPv6-saja | Ganti ke Session pooler (port 5432) |
| `too many connections` | Pool terlalu besar untuk paket Free | Biarkan `max: 1` di `web/src/lib/db.ts` |
| `/api/health/db` sebagian false | Migrasi belum lengkap | Jalankan ulang migrasi yang tertinggal |
| Build gagal `LayoutProps` | Memakai tipe global Next 16 di TypeScript versi lain | Gunakan `{ children }: { children: React.ReactNode }` |
| Font taste tidak muncul | Font dimuat saat taste dipilih | Tunggu satu detik; cek tab Network |
| Project Supabase ter-pause | Free plan, ~7 hari tanpa aktivitas | Bangunkan dari dashboard; pasang cron `/api/keepalive` |
| Unggah gambar 503 | `B2_*` kosong | Isi 5 kunci B2, restart dev |
| Unggah gambar 411 | Klien tidak mengirim `Content-Length` | Kirim multipart biasa; badan chunked ditolak |
| Unggah gambar 502 | Kredensial/endpoint B2 salah | Jalankan `npm run storage:check` |
| Media 502 | Penyedia memblokir IP atau mati | Ganti provider di `media-api/src/providers.ts` |

---

## Konvensi kode

- Nama file komponen `kebab-case.tsx`; ekspor PascalCase.
- Komponen server secara default; `"use client"` hanya bila butuh state/effect/event.
- Semua akses database lewat `web/src/lib/db.ts` (server-only).
- Warna dan jarak memakai token; tidak ada hex di komponen.
- Pesan error dalam bahasa Indonesia, menyebut langkah berikutnya.
- Jangan menambah dependency tanpa alasan yang bisa dijelaskan dalam satu kalimat.
