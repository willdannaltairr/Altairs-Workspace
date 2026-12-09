# Arsitektur

## Gambaran

```
┌──────────────────────────────────────────────────────────────────────┐
│  Browser / PWA (HP, laptop)                                          │
│  Next.js App Router — Server Components + route handler + actions    │
└───────────────┬───────────────────────────────┬──────────────────────┘
                │ DATABASE_URL (server-only)     │ fetch server-side
                ▼                               ▼
┌──────────────────────────────┐   ┌───────────────────────────────────┐
│  PostgreSQL (Supabase Free)  │   │  media-api (Express + Consumet)   │
│  Singapore — host saja       │   │  Render free web service          │
│  tanpa SDK/Auth/RLS vendor   │   │  cache + token + proxy m3u8/gambar│
└───────────────┬──────────────┘   └───────────────────────────────────┘
                │ SQL standar saja (tanpa pg_cron/pg_net)
                ▼
┌──────────────────────────────┐
│  Penjadwal eksternal         │  → POST /api/cron/dispatch
│  (cron-job.org, tiap menit)  │  → Web Push (VAPID)
└──────────────────────────────┘
```

Empat komponen, satu tujuan: aplikasi web yang selalu online tanpa perlu dijalankan di
laptop atau HP.

## Keputusan dan alasannya

### Satu aplikasi Next.js, bukan frontend + backend terpisah

Next.js merender UI dan menyajikan API dari proses yang sama. Untuk satu pengguna, memisahkan
`frontend/` dan `backend/` berarti dua deployment, dua set environment, dua titik gagal — tanpa
keuntungan. Karena itu:

- **frontend** = `web/src/app`, `web/src/components`
- **backend web** = `web/src/app/api`, `web/src/lib`
- **backend terpisah** hanya `media-api`, karena scraper butuh proses Node panjang, cache di
  memori, dan tidak cocok dengan batas waktu serverless.

### PostgreSQL murni, tanpa SDK vendor

Aplikasi memakai **PostgreSQL biasa** lewat driver `postgres` (satu `DATABASE_URL`). Tidak ada
SDK database, tidak ada REST API milik vendor, tidak ada ORM. Konsekuensinya disengaja:

- Seluruh skema adalah SQL di `database/migrations/` — bisa dibaca, dijalankan lewat pgAdmin, dan
  dipindah ke host mana pun (Supabase, Neon, Railway, Postgres lokal) tanpa mengubah kode.
- Tidak ada fitur vendor yang perlu diemulasi: tidak ada RLS yang harus dipelihara, tidak ada
  `rpc()`, tidak ada Storage. Yang dipakai hanya fitur standar PostgreSQL (`jsonb`, enum,
  PL/pgSQL).
- **Supabase dipakai sebagai host saja (Mode 2).** `@supabase/supabase-js`, Supabase Auth,
  Storage, Realtime, dan Data API tidak dipakai; `NEXT_PUBLIC_SUPABASE_*` tidak diperlukan.
  Bukti bahwa ini bukan penguncian: database yang sama pernah dipindah ke Aiven lalu kembali
  ke Supabase hanya dengan mengganti `DATABASE_URL`, tanpa menyentuh skema maupun query.
- Satu-satunya gerbang keamanan adalah sesi aplikasi. Database hanya menerima sambungan dari
  server dengan kredensial di `DATABASE_URL`.

### Sesi sendiri

Tidak ada pendaftaran, tidak ada user kedua, tidak ada reset lewat email. Password tunggal
di-hash dengan scrypt; sesi adalah JWT HS256 (30 hari) di cookie HttpOnly. Tidak ada lapisan
autentikasi pihak ketiga yang perlu dikonfigurasi.

### Penjadwalan: penjadwal eksternal, bukan `pg_cron`

Supabase Free mem-pause project setelah ~7 hari tanpa aktivitas, dan `pg_cron` di dalam
database tidak bisa mencegah itu. Karena itu **semua** jadwal lewat HTTP dari luar:

- cron-job.org memanggil `POST /api/cron/dispatch` (per menit) dengan `CRON_SECRET` untuk
  pengingat dan Web Push.
- Panggilan ringan ke `GET /api/keepalive` tiap 1–3 hari menjalankan `select 1` supaya
  project tidak dianggap menganggur. Endpoint ini publik tapi ber-token dan tidak
  mengembalikan data apa pun.
- `refresh_daily_snapshot` dipanggil dari jalur yang sama, bukan dari `pg_cron`.

Vercel Cron tetap bisa dipakai untuk tugas harian, tetapi presisi Hobby hanya ±59 menit.

### Media: adapter, bukan integrasi langsung

Sumber media berubah, mati, atau memblokir IP datacenter. Karena itu aplikasi tidak tahu apa pun
tentang penyedia: ia memanggil `media-api` lewat kontrak kecil.

```
GET  /search/:type?q=
GET  /info/:type/:id
GET  /sources/:type/:id        → { sources: [{ url, quality, isM3U8 }] }
GET  /pages/:type/:id          → { pages: [url] }        (manga)
GET  /proxy?url=&token=        → stream/gambar yang di-proksi
```

Mengganti penyedia = mengganti implementasi di `media-api`, bukan UI.

### Gambar di Backblaze B2, file besar tidak di database

Supabase Free memberi **500 MB** untuk database. Karena itu:

- gambar catatan, screenshot showcase, tekstur taste → **Backblaze B2** (bucket private)
- EPUB/PDF milik sendiri → B2 dengan prefiks terpisah, atau tautan eksternal
- film, anime, musik → **tidak disimpan**, hanya referensi putar dari media-api/embed

Alurnya: `POST /api/storage/upload` (wajib sesi) → `sharp` mengubah ke WebP 2000 px + thumbnail
480 px → dua objek ditulis ke B2 → balasan `{ key, thumbKey, width, height, bytes }`. Browser
tidak pernah memegang kredensial: `GET /api/storage/file?key=…` mengalihkan ke URL bertanda
tangan berumur 5 menit. Tidak ada objek yang bisa diakses tanpa sesi.

B2 dipilih karena S3-compatible (SDK standar, bukan API vendor tertutup) dan gratis 10 GB —
lebih besar dari database-nya sendiri, sehingga gambarnya tidak memakan kuota DB.

---

## Alur data

### Login

```
POST /api/auth/login { password }
  → verifikasi hash scrypt (APP_PASSWORD_HASH)
  → set cookie altair_session (JWT HS256, HttpOnly, 30 hari)
Setiap request: proxy.ts memverifikasi JWT; halaman (app)/layout memeriksa ulang.
```

### Dashboard

```
GET / (server component)
  → getDashboard()
      → select dashboard_summary($1) lewat driver postgres
          ├─ v_level_progress
          ├─ balance_scores(date)   (harmonic mean 7 domain)
          ├─ quote_of_day(date)     (deterministik, murni baca)
          ├─ habit + streak, task, batas, media, proyek, arus kas
      → render widget
```

Satu query, satu round trip. Semua agregasi di Postgres agar tidak ada N+1 dari server.

### XP dan level

```
toggle_habit(habit_id, date)
  → insert/hapus habit_logs
  → award_xp('habit', id, 10, date)   (idempoten per hari)
  → v_level_progress naik saat ambang tercapai
```

XP tidak bisa digandakan dengan mencentang berulang: kunci unik `(source_type, source_id, date)`.

### Skor keseimbangan

Tujuh domain: career, body, mind, spirit, wealth, relationship, craft.

Setiap domain = rata-rata sinyal yang tersedia (jurnal, habit, task, batas). Domain tanpa sinyal
dianggap **netral 50**, bukan 100 — supaya skor tidak "sempurna" hanya karena satu area terisi.
Total = **harmonic mean**: satu domain jeblok menurunkan skor keseluruhan. Itulah definisi
seimbang yang dipakai aplikasi.

### Reward

```
claim_reward(id)
  → level cukup?
  → kepatuhan 7 hari ≥ 80%?  (dihitung dari life_constraint_logs)
  → tidak ada batas keras harian yang gagal ATAU belum dicatat hari ini?
  → belum diklaim hari ini?  (unique reward_id + claimed_on)
  → insert reward_claims
```

Disiplin bukan hiasan: reward bisa ditolak dan alasannya dikembalikan. Batas keras yang tidak
dicatat dihitung gagal — kalau tidak, gerbangnya bisa dilewati hanya dengan tidak membuka
aplikasi. Kunci unik per hari yang memutuskan klaim ganda, bukan `select` yang bisa balapan
dengan permintaan paralel.

---

## Struktur kode

```
web/
├─ src/
│  ├─ app/
│  │  ├─ (auth)/login/            satu-satunya halaman tanpa sesi
│  │  ├─ (app)/                   semua halaman privat
│  │  ├─ layout.tsx            ThemeProvider + Sidebar + Topbar + MobileTabs
│  │  ├─ page.tsx              Dashboard
│  │  └─ today/ … settings/    rute per modul
│  └─ api/
│     ├─ auth/login|logout
│     ├─ health/db             bukti SQL sudah dijalankan
│     ├─ keepalive             denyut ber-token agar Supabase tidak pause
│     └─ storage/upload|file   unggah ke B2 dan tautan bertanda tangan
├─ components/
│  ├─ shell/                   sidebar, topbar, mobile tabs, command palette, placeholder
│  ├─ theme/                   provider, taste fonts
│  ├─ dashboard/               widget, radar, checklist setup
│  └─ auth/                    form login
├─ lib/
│  ├─ auth/                    password (scrypt), session (jose)
│  ├─ db.ts                    klien Postgres server-only, tanggal lokal, dashboard
│  ├─ storage.ts               B2 (S3 SDK), thumbnail sharp, URL bertanda tangan
│  ├─ taste/presets.ts         ringkasan lima taste untuk UI
│  └─ login-quote.ts           kutipan gerbang login
└─ proxy.ts                    proteksi seluruh rute (konvensi Next 16)
```

Di luar `web/`, SQL tinggal terpisah:

```
database/
├─ migrations/                 0001 … 0017, dijalankan pengguna lewat pgAdmin
└─ seed/                       0001 … 0007, idempoten (on conflict do nothing)
```

**Next.js 16:** `middleware.ts` sudah diganti `proxy.ts` dan berjalan di Node runtime. Jangan
membuat `middleware.ts` baru.

---

## Media API

`media-api/` adalah service terpisah (Express 5 + `@consumet/extensions`). Provider yang
tersedia di library (diverifikasi dari paket 1.8.8):

| Kategori | Provider |
|---|---|
| Anime | Hianime, AnimePahe, AnimeKai, KickAssAnime, AnimeSaturn, AnimeUnity, AnimeSama |
| Manga | MangaDex, ComicK, MangaHere, MangaPill, MangaReader, AsuraScans, WeebCentral, MangaKakalot |
| Film/Serial | DramaCool, FlixHQ, Goku, Turkish, SFlix, HiMovies |

Catatan penting:

- MangaDex dan sebagian situs sumber tidak dapat diakses dari jaringan ISP Indonesia
  (intersepsi TLS). Karena itu **semua pengambilan dilakukan di server** (Render), bukan di HP.
- IP datacenter bisa diblokir Cloudflare. Jika satu provider gagal, ganti provider — UI tidak
  berubah.
- Service memakai token bersama (`MEDIA_API_TOKEN`) dan hanya menerima permintaan dari aplikasi.
- Proxy media memakai **allowlist host** agar tidak menjadi open proxy.

---

## Bentuk aplikasi: web online + shell desktop

Aplikasi tetap berupa web Next.js yang online (Vercel + Supabase + B2), tetapi dibuka sebagai
**aplikasi desktop Electron** (`desktop/`) untuk pemakaian di laptop:

- jendela sendiri tanpa address bar, ikon sendiri, satu instance;
- memuat `ALTAIR_APP_URL` yang sama, memakai cookie sesi yang sama;
- tidak menyimpan salinan database — semua data tetap di PostgreSQL.

Alasannya sederhana: Electron tidak memerlukan Rust/MSVC (Tauri memerlukannya), sehingga
shell dapat dibangun dengan toolchain yang sudah ada. Shell hanya membungkus; perbaikan di web
otomatis berlaku di desktop.

Web tetap dapat diakses lewat browser sebagai cadangan (dan untuk HP lewat PWA), tetapi tidak
diindeks mesin pencari — lihat `docs/keamanan.md` bagian **Anti-indeks**.

## Batasan yang disadari

| Batas | Konsekuensi |
|---|---|
| Supabase Free 500 MB | Cukup untuk data teks puluhan tahun (perkiraan ±20 MB/tahun); file besar di B2 |
| Supabase Free pause ~7 hari idle | `/api/keepalive` dipanggil penjadwal tiap 1–3 hari; data tetap ada |
| Tanpa backup otomatis | `pg_dump` berkala lewat pgAdmin (disarankan sebelum perubahan besar) |
| Tanpa `pg_cron`/`pg_net` | Semua jadwal lewat HTTP ke `/api/cron/dispatch` dari cron-job.org |
| Vercel Hobby cron 1×/hari | Penjadwalan presisi memakai cron-job.org |
| Serverless body ±4,5 MB | `/api/storage/upload` dibatasi 4 MB; berkas lebih besar perlu presigned PUT (belum dibuat) |
| Browser tidak bisa hotkey global | `Alt+Space` global menunggu fitur lanjutan shell Electron |
| PWA tidak punya widget | Widget Android lewat Capacitor + Glance; iOS menunggu macOS |

---

## Yang sengaja TIDAK dipakai

| Teknologi | Alasan |
|---|---|
| Firebase/Firestore | NoSQL menyulitkan relasi goal–habit–task–catatan |
| Supabase SDK/Auth/Storage | Mengunci ke REST, RLS, dan Storage vendor. Yang dipakai hanya host Postgres-nya (`DATABASE_URL`) — bukan SDK-nya |
| Prisma/Drizzle | SQL + tipe manual lebih transparan untuk database yang dikelola lewat pgAdmin |
| ORM apa pun | Skema sudah menjadi sumber kebenaran; ORM menambah lapisan yang harus disinkronkan |
| Serwist/next-pwa | Risiko tidak kompatibel dengan Turbopack Next 16; service worker ditulis manual di fase 7 |
| Rainmeter | Diganti notch in-app + widget di shell Electron |
| Monorepo Turborepo | Berat untuk satu aplikasi |
