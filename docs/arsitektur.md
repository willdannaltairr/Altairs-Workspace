# Arsitektur

## Gambaran

```
┌──────────────────────────────────────────────────────────────────────┐
│  Browser / PWA (HP, laptop)                                          │
│  Next.js App Router — Server Components + route handler + actions    │
└───────────────┬───────────────────────────────┬──────────────────────┘
                │ server-only (service role)     │ fetch server-side
                ▼                               ▼
┌──────────────────────────────┐   ┌───────────────────────────────────┐
│  Supabase                    │   │  media-api (Express + Consumet)   │
│  Postgres + Storage          │   │  Render free web service          │
│  pg_cron + pg_net            │   │  cache + token + proxy m3u8/gambar│
└───────────────┬──────────────┘   └───────────────────────────────────┘
                │ pg_net HTTP POST (per menit)
                ▼
┌──────────────────────────────┐
│  /api/cron/dispatch          │  → Web Push (VAPID)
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

### Supabase dengan akses service role saja

Browser **tidak pernah** memegang key Supabase. Semua akses lewat server Next.js yang memakai
`service_role`. Ini menghilangkan seluruh kelas bug "RLS policy bocor" dan membuat satu-satunya
gerbang keamanan adalah sesi aplikasi. Konsekuensinya: tidak ada realtime langsung dari browser;
untuk satu pengguna, polling/refresh server sudah cukup.

RLS tetap **aktif tanpa policy** sebagai jaring pengaman: kalau suatu hari key `anon` bocor,
tidak ada baris yang bisa dibaca.

### Sesi sendiri, bukan Supabase Auth

Tidak ada pendaftaran, tidak ada user kedua, tidak ada reset lewat email. Password tunggal
di-hash dengan scrypt; sesi adalah JWT HS256 (30 hari) di cookie HttpOnly. Lebih sedikit
permukaan serangan daripada membawa seluruh Supabase Auth untuk satu akun.

### Penjadwalan di database, bukan Vercel Cron

Vercel Hobby hanya mengizinkan cron **sekali sehari** dengan presisi ±59 menit. Reminder
"minum air jam 15:00" tidak mungkin. Karena itu:

- `pg_cron` menjalankan fungsi tiap menit di Supabase.
- Fungsi memanggil `net.http_post` (`pg_net`) ke `/api/cron/dispatch` dengan `CRON_SECRET`.
- Route itu mengirim Web Push untuk reminder yang sudah jatuh tempo.

Vercel Cron tetap tersedia untuk tugas harian (mis. snapshot harian) jika diperlukan.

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

### Gambar di Cloudinary, berkas di Storage, film tidak disimpan

Supabase Free: database 500 MB, Storage 1 GB. Karena itu:

- gambar catatan, screenshot showcase, tekstur taste → **Cloudinary**
- EPUB/PDF milik sendiri → **Storage** (dengan signed URL)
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
      → Supabase RPC dashboard_summary(p_date)
          ├─ v_level_progress
          ├─ balance_scores(date)   (harmonic mean 7 domain)
          ├─ quote_of_day(date)     (deterministik, murni baca)
          ├─ habit + streak, task, batas, media, proyek, arus kas
      → render widget
```

Satu RPC, satu round trip. Semua agregasi di Postgres agar tidak ada N+1 dari server.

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
│  ├─ db.ts                    klien Supabase server-only, tanggal lokal, dashboard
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

## Batasan yang disadari

| Batas | Konsekuensi |
|---|---|
| Supabase Free 500 MB | Cukup untuk data teks bertahun-tahun; file besar di Storage/Cloudinary |
| Supabase Free pause ~7 hari | Dipakai harian aman; export JSON berkala |
| Vercel Hobby cron 1×/hari | Penjadwalan presisi memakai `pg_cron` |
| Serverless 4,5 MB body | Unggah langsung ke Storage via signed URL |
| Browser tidak bisa hotkey global | `Alt+Space` global menunggu companion Tauri |
| PWA tidak punya widget | Widget Android lewat Capacitor + Glance; iOS menunggu macOS |

---

## Yang sengaja TIDAK dipakai

| Teknologi | Alasan |
|---|---|
| Firebase/Firestore | NoSQL menyulitkan relasi goal–habit–task–catatan |
| Prisma/Drizzle | SQL + tipe manual lebih transparan untuk database yang dikelola lewat pgAdmin |
| Supabase Auth | Terlalu banyak untuk satu akun tanpa pendaftaran |
| Serwist/next-pwa | Risiko tidak kompatibel dengan Turbopack Next 16; service worker ditulis manual di fase 7 |
| Rainmeter | Diganti notch in-app + widget Tauri |
| Monorepo Turborepo | Berat untuk satu aplikasi |
