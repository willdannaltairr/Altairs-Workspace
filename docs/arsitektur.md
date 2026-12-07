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
│  PostgreSQL milik sendiri    │   │  media-api (Express + Consumet)   │
│  Aiven Free (Singapore)      │   │  Render free web service          │
│  pg_cron untuk tugas DB      │   │  cache + token + proxy m3u8/gambar│
└───────────────┬──────────────┘   └───────────────────────────────────┘
                │ pg_cron → SQL lokal (snapshot harian)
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

- **frontend** = `src/app`, `src/components`
- **backend web** = `src/app/api`, `src/lib`
- **backend terpisah** hanya `media-api`, karena scraper butuh proses Node panjang, cache di
  memori, dan tidak cocok dengan batas waktu serverless.

### PostgreSQL murni, tanpa SDK vendor

Aplikasi memakai **PostgreSQL biasa** lewat driver `postgres` (satu `DATABASE_URL`). Tidak ada
SDK database, tidak ada REST API milik vendor, tidak ada ORM. Konsekuensinya disengaja:

- Seluruh skema adalah SQL di `db/migrations/` — bisa dibaca, dijalankan lewat pgAdmin, dan
  dipindah ke host mana pun (Aiven, Neon, Railway, Postgres lokal) tanpa mengubah kode.
- Tidak ada fitur vendor yang perlu diemulasi: tidak ada RLS yang harus dipelihara, tidak ada
  `rpc()`, tidak ada Storage. Yang dipakai hanya fitur standar PostgreSQL (`jsonb`, enum,
  PL/pgSQL, `pg_cron`).
- Satu-satunya gerbang keamanan adalah sesi aplikasi. Database hanya menerima sambungan dari
  server dengan kredensial di `DATABASE_URL`.

### Sesi sendiri

Tidak ada pendaftaran, tidak ada user kedua, tidak ada reset lewat email. Password tunggal
di-hash dengan scrypt; sesi adalah JWT HS256 (30 hari) di cookie HttpOnly. Tidak ada lapisan
autentikasi pihak ketiga yang perlu dikonfigurasi.

### Penjadwalan: `pg_cron` untuk SQL, penjadwal eksternal untuk HTTP

`pg_cron` tersedia di Aiven, tetapi `pg_net` (pemanggil HTTP dari dalam database) **tidak**.
Karena itu dibagi:

- `pg_cron` menjalankan tugas yang murni SQL di dalam database (mis. `refresh_daily_snapshot`).
- Pengiriman Web Push membutuhkan HTTP, jadi dipicu penjadwal eksternal gratis
  (cron-job.org) yang memanggil `POST /api/cron/dispatch` dengan `CRON_SECRET`.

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

### Gambar di Cloudinary, file besar tidak di database

Aiven Free memberi **1 GB** untuk seluruh database. Karena itu:

- gambar catatan, screenshot showcase, tekstur taste → **Cloudinary**
- EPUB/PDF milik sendiri → Cloudinary (raw upload) atau tautan eksternal
- film, anime, musik → **tidak disimpan**, hanya referensi putar dari media-api/embed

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
src/
├─ app/
│  ├─ (auth)/login/            satu-satunya halaman tanpa sesi
│  ├─ (app)/                   semua halaman privat
│  │  ├─ layout.tsx            ThemeProvider + Sidebar + Topbar + MobileTabs
│  │  ├─ page.tsx              Dashboard
│  │  └─ today/ … settings/    rute per modul
│  └─ api/
│     ├─ auth/login|logout
│     └─ health/db             bukti SQL sudah dijalankan
├─ components/
│  ├─ shell/                   sidebar, topbar, mobile tabs, command palette, placeholder
│  ├─ theme/                   provider, taste fonts
│  ├─ dashboard/               widget, radar, checklist setup
│  └─ auth/                    form login
├─ lib/
│  ├─ auth/                    password (scrypt), session (jose)
│  ├─ db.ts                    klien Postgres server-only, tanggal lokal, dashboard
│  ├─ taste/presets.ts         ringkasan lima taste untuk UI
│  └─ login-quote.ts           kutipan gerbang login
└─ proxy.ts                    proteksi seluruh rute (konvensi Next 16)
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

Aplikasi tetap berupa web Next.js yang online (Vercel + Aiven), tetapi dibuka sebagai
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
| Aiven Free 1 GB | Cukup untuk data teks puluhan tahun (perkiraan ±20 MB/tahun); file besar di Cloudinary |
| Aiven Free mati saat idle | Dibangunkan dari konsol; pemakaian harian mencegahnya |
| Tidak ada `pg_net` | Push notification lewat penjadwal eksternal, bukan dari database |
| Vercel Hobby cron 1×/hari | Penjadwalan presisi memakai cron-job.org |
| Serverless 4,5 MB body | Unggah langsung ke Cloudinary via signed upload |
| Browser tidak bisa hotkey global | `Alt+Space` global menunggu fitur lanjutan shell Electron |
| PWA tidak punya widget | Widget Android lewat Capacitor + Glance; iOS menunggu macOS |

---

## Yang sengaja TIDAK dipakai

| Teknologi | Alasan |
|---|---|
| Firebase/Firestore | NoSQL menyulitkan relasi goal–habit–task–catatan |
| Supabase | Mengunci ke REST SDK, Storage, dan RLS vendor; kamu ingin database yang dirawat sendiri |
| Prisma/Drizzle | SQL + tipe manual lebih transparan untuk database yang dikelola lewat pgAdmin |
| ORM apa pun | Skema sudah menjadi sumber kebenaran; ORM menambah lapisan yang harus disinkronkan |
| Serwist/next-pwa | Risiko tidak kompatibel dengan Turbopack Next 16; service worker ditulis manual di fase 7 |
| Rainmeter | Diganti notch in-app + widget di shell Electron |
| Monorepo Turborepo | Berat untuk satu aplikasi |
