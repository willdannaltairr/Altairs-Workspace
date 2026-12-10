# Altair's Workspace — Ringkasan Proyek Terkini

Terakhir diperbarui: 10 Desember 2026. Dokumen ini menggantikan ringkasan sebelumnya
yang sudah kedaluwarsa (semua fase ternyata sudah terimplementasi di kode).

## 1. Apa aplikasi ini

Aplikasi web privat satu pengguna (tanpa pendaftaran/role/halaman publik) untuk mengelola
seluruh hidup: Daily OS (habit, rutinitas, task, kalender, jurnal), catatan & study bergaya
Obsidian (wiki-link, graph), perpustakaan media (film, anime, manga, buku, musik), keuangan
dengan scan struk OCR, berita RSS, integrasi GitHub/Chess/Duolingo, showcase, skor keseimbangan
7 domain, XP/level/reward, dan Jarvis (AI copilot). Antarmuka 4 bahasa (en/id/ja/ru),
mode gelap/terang, tema "taste" (cowboy, marble, wabi, cyber, noir), shell Electron desktop,
PWA + Capacitor Android. Satu password membuka semuanya; anti-indeks 3 lapis
(robots.txt + meta robots + header X-Robots-Tag).

## 2. Tech stack

| Lapisan | Teknologi |
|---|---|
| Web | Next.js 16.5 App Router + React 19 + TypeScript strict + Tailwind 4, folder `web/` |
| Database | PostgreSQL Supabase (Mode 2: hanya host) via driver `postgres`, Session pooler |
| Storage | Backblaze B2 private via `@aws-sdk/client-s3`, signed URL 5 menit |
| Media scraper | `media-api/` Express + Consumet (Vercel serverless; Render alternatif) |
| Desktop | Electron (`desktop/`), hotkey Alt+Space, tray, notch window |
| Mobile | PWA + Capacitor Android (`mobile/`), widget Jetpack Glance |
| Hosting | Vercel Hobby, region `icn1` (Seoul) |
| Penjadwal | Vercel Cron harian + cron-job.org per-menit → `/api/cron/dispatch`, `/api/keepalive` |
| AI/OCR | OpenAI-compatible (Gemini), key terenkripsi AES-256-GCM di Settings |
| Tes | node:test + PGlite (`check:sql`), `storage:check` ke B2 nyata |

## 3. Status nyata (terverifikasi 10 Des 2026)

- **Kode Fase 0–8 selesai** menurut `docs/peta-jalan.md` dan terbukti di repo
  (41 route, semua halaman nyata, bukan placeholder).
- **Database terhubung**: probe nyata menunjukkan 18 migrasi tercatat di
  `schema_migrations`, tabel publik ada, seed kutipan terisi (85 baris), fungsi inti ada.
- **Verifikasi lokal hijau**: `lint`, `typecheck`, `test` (15 pass, 1 skip),
  `check:sql` ALL GREEN, `storage:check` 4/4, `build` exit 0.
- **Vercel produksi Ready**: alias `https://altairs-workspace.vercel.app` menjawab
  `/login` 200 dan dashboard nyata setelah login. Deployment fix notch terbaru:
  `altairs-workspace-6smftdjdi-altaire.vercel.app`.
- **SSO Vercel dimatikan** (`vercel project protection disable --sso`) supaya HP/PWA/Electron
  bisa membuka URL produksi langsung tanpa login Vercel. Gerbang keamanan utama tetap
  password aplikasi (scrypt + JWT) dan semua data di baliknya.
- Link `altairs-workspace-git-main-altaire.vercel.app` yang lama menunjuk deployment
  Error sebelum perbaikan — **pakai alias produksi di atas**, bukan link git-main itu.
- Electron terbukti jalan lokal (`electron.exe` aktif, server `localhost:3000` login 200).
- Fix notch mobile: pill sekarang satu baris (label & item musik disembunyikan di ≤640px,
  judul lengkap di tooltip), tidak lagi menutupi judul halaman. Terverifikasi screenshot
  lokal 1440/375 dan produksi mobile.
- **Root Directory Vercel diset ke `web`** (sebelumnya Auto/root → deployment Git gagal
  "Couldn't find pages/app directory"). Deploy CLI dari dalam `web/` kini ditolak
  (folder tujuan tidak ada) dan dari root ditolak batas 100 MB (node_modules ikut terunggah);
  jalur deploy resmi adalah push Git: `develop` = Preview, `main` = Production.
- **Media API online di Vercel** (`https://altairs-media-api.vercel.app`, proyek
  `altairs-media-api`): `/health` 200, `/providers` ber-token 200, manga (MangaDex) jalan.
  Anime/movie upstream menjawab 502 untuk pencarian dari IP Vercel — Render tetap alternatif
  bila provider itu wajib jalan dari IP lain.
- **Vercel Cron harian** (`0 0 * * *` UTC) memanggil `GET /api/cron/dispatch` (Bearer
  `CRON_SECRET`): snapshot + transaksi berulang + reminder + keepalive DB harian.
- **Redesain tampilan shell** mengikuti referensi yang diminta (sidebar solid dengan item
  aktif pill terangkat, label grup kecil, search kotak 320px, tombol ikon lingkaran,
  kartu radius 10px, accent indigo) — hanya kulit; semua fitur dan taste lain tetap.

## 4. Yang masih harus dikerjakan manual oleh pemilik

| # | Hal | Keterangan |
|---|---|---|
| 1 | (Opsional) `media-api` di Render | Sudah online via Vercel serverless. Anime/movie upstream 502 dari IP Vercel; bila wajib jalan, deploy Render (root `media-api/`, env `MEDIA_API_TOKEN` + `APP_ORIGIN`) lalu ganti `MEDIA_API_URL`. |
| 2 | cron-job.org (per-menit) | Vercel Cron harian sudah menangani snapshot + keepalive. Job per-menit untuk reminder tepat waktu tetap dibuat manual di cron-job.org. |
| 3 | Isi key AI (opsional) | `AI_BASE_URL`/`AI_API_KEY` kosong di env — bisa diisi lewat Settings → AI (terenkripsi) untuk Jarvis & OCR struk. |
| 4 | API opsional | `TMDB_API_KEY`, `SPOTIFY_CLIENT_ID/SECRET`, `GOOGLE_BOOKS_API_KEY` masih kosong; tidak wajib. |
| 5 | Rotasi key B2 (anjuran) | Key lama pernah terekspos di chat dan sangat luas. Buat key baru khusus bucket `Altairs-Workspace` (list/read/write/deleteFiles), lalu hapus yang lama. |
| 6 | Revoke protection bypass (opsional) | `vercel curl` membuat 1 protection-bypass secret di proyek; cabut di Dashboard → Settings → Deployment Protection bila tidak dipakai lagi. |
| 7 | (Sudah dibuild) APK Android | `server.url` sudah `https://altairs-workspace.vercel.app`; APK debug 6,7 MB terverifikasi di `mobile/android/app/build/outputs/apk/debug/app-debug.apk`. Artefak build tidak masuk git — sideload dari path itu. |

## 5. Perintah penting (dari folder `web/`)

```bash
npm run dev            # server pengembangan :3000
npm run start -- -p 3000   # server produksi lokal
npm run lint           # ESLint
npm run typecheck      # tsc --noEmit
npm test               # tes node:test
npm run check:sql      # semua migrasi+seed di PGlite
npm run storage:check  # uji B2 nyata
npm run db:migrate     # jalankan migrasi+seed ke DATABASE_URL (aman diulang)
npm run desktop:dev    # Electron (server harus hidup)
npx vercel deploy --prod --yes   # deploy Vercel memakai login CLI lokal
```

## 6. Aturan yang mengikat

- Satu fase = satu putaran: catat todo → kerjakan → verifikasi → lapor.
- Migrasi yang sudah tercatat tidak ditulis ulang; buat migrasi baru.
- Rahasia hanya di `web/.env.local` / env Vercel, tidak pernah di chat/log/repo.
  Password aplikasi tersimpan sebagai hash scrypt di `APP_PASSWORD_HASH`
  (ganti: `npm run setup -- --rotate-password "baru"`).
- Verifikasi sebelum melapor: lint, typecheck, build, check:sql + screenshot UI 1440/375.
- Commit granular Conventional Commits di `develop`; `main` hanya rilis stabil.
