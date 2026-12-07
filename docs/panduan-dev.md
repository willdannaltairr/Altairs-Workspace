# Panduan pengembangan

## Prasyarat

| Alat | Versi | Catatan |
|---|---|---|
| Node.js | ≥ 20.9 (disarankan 22+) | `node -v` |
| npm | ≥ 10 | ikut Node |
| Git | any | repo dibuat per project, bukan di folder home |
| pgAdmin | any | untuk mengelola database sendiri |

Tidak dibutuhkan untuk Fase 0–7: Docker, WSL, Rust, Supabase CLI. Rust baru diperlukan di
Fase 8 (Tauri).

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

## Supabase

### Membuat project

1. [supabase.com/dashboard](https://supabase.com/dashboard) → New project.
2. Region: **Southeast Asia (Singapore)** — paling dekat ke Indonesia.
3. Simpan **database password** (dipakai pgAdmin, bukan aplikasi).
4. Project Settings → API: salin **Project URL** dan **service_role key** ke `.env.local`.

Jangan pernah memakai `anon` key di aplikasi ini; semua akses lewat server dengan
`service_role`.

### Menjalankan migrasi

Pilih salah satu jalur.

**A. SQL Editor (paling cepat)**

1. Buka SQL Editor.
2. Tempel isi `supabase/migrations/0001_foundation.sql`, klik Run.
3. Ulangi untuk `0002` … `0017`, berurutan.
4. Lanjutkan semua file di `supabase/seed/` (0001 → 0007).

**B. pgAdmin (cara yang kamu sukai)**

1. Buat connection baru: host dari **Connect → Session pooler** (bukan host `db.<ref>.supabase.co`
   yang IPv6-only), port `5432` atau `6543`, database `postgres`, user `postgres.<ref>`,
   password database, SSL **Require**.
2. Buka Query Tool, jalankan file migrasi satu per satu dengan urutan yang sama.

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
| `0017_rls` | RLS tanpa policy, grant service role, bucket Storage |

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
fungsi inti. Cocok untuk memastikan tidak ada salah ketik sebelum menyentuh Supabase. Tidak
menyentuh database mana pun.

---

## Menjalankan aplikasi

```bash
npm run dev      # http://localhost:3000
```

Rute:

| URL | Isi |
|---|---|
| `/login` | Gerbang password |
| `/` | Dashboard |
| `/tastes` | Pemilih tema |
| `/settings` | Status environment |
| `/api/health/db` | Pemeriksaan database |

Perintah verifikasi:

```bash
npm run typecheck
npm run lint
npm test
npm run check:sql
npm run build
```

---

## Deploy ke Vercel

1. Push repo **private** ke GitHub.
2. Vercel → Add New → Project → import repo.
3. Framework terdeteksi otomatis: Next.js. Root directory: akar repo.
4. Isi Environment Variables (Production dan Preview):
   - `NEXT_PUBLIC_APP_URL` = `https://<project>.vercel.app`
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
   - `AUTH_SECRET`, `APP_PASSWORD_HASH`, `SETTINGS_ENCRYPTION_KEY`
   - `CRON_SECRET`, `MEDIA_API_TOKEN`, `MEDIA_API_URL`
   - `CLOUDINARY_*`, `VAPID_*` (saat fiturnya dipakai)
5. Deploy. Buka domain, login dengan password yang dibuat lewat `npm run setup`.
6. Setelah domain final, perbarui `NEXT_PUBLIC_APP_URL` agar tautan absolut benar.

**Jangan** memasang `SUPABASE_SERVICE_ROLE_KEY` sebagai variabel `NEXT_PUBLIC_*`.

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

## Cloudinary

1. Daftar di cloudinary.com (Free: 25 kredit/bulan ≈ 25 GB storage **atau** 25 GB bandwidth
   **atau** 25.000 transformasi — kredit dibagi antar-layanan).
2. Dashboard → Product Environment Credentials: salin cloud name, API key, API secret.
3. Isi ke `.env.local`.

Gambar diunggah dari server (bukan langsung dari browser) agar API secret tidak bocor.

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
| Dashboard "Env Supabase belum diisi" | `SUPABASE_URL`/`SERVICE_ROLE_KEY` kosong | Isi `.env.local`, restart dev |
| `/api/health/db` sebagian false | Migrasi belum lengkap | Jalankan ulang migrasi yang tertinggal |
| Build gagal `LayoutProps` | Memakai tipe global Next 16 di TypeScript versi lain | Gunakan `{ children }: { children: React.ReactNode }` |
| Font taste tidak muncul | Font dimuat saat taste dipilih | Tunggu satu detik; cek tab Network |
| Supabase project tertidur | Free plan, ±7 hari aktivitas rendah | Buka dashboard untuk membangunkan |
| Media 502 | Penyedia memblokir IP atau mati | Ganti provider di `media-api/src/providers.ts` |

---

## Konvensi kode

- Nama file komponen `kebab-case.tsx`; ekspor PascalCase.
- Komponen server secara default; `"use client"` hanya bila butuh state/effect/event.
- Semua akses database lewat `src/lib/db.ts` (server-only).
- Warna dan jarak memakai token; tidak ada hex di komponen.
- Pesan error dalam bahasa Indonesia, menyebut langkah berikutnya.
- Jangan menambah dependency tanpa alasan yang bisa dijelaskan dalam satu kalimat.
