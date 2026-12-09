# Peta jalan

Aturan: satu fase = satu putaran kerja. Setiap langkah dicatat lebih dulu, dikerjakan berurutan,
diverifikasi, lalu dilaporkan. Tidak menggabungkan beberapa fase dalam satu tarikan.

Status per 2026-12-09: **Fase 0 selesai**, **Fase 1 selesai**, **Fase 2 selesai**, **Fase 3 selesai**, **Fase 4 selesai**, **Fase 5 selesai**, **Fase 6 selesai**, **Fase 7 selesai**, **Fase 8 selesai** — seluruh peta jalan terimplementasi (data nyata tetap menunggu `DATABASE_URL` valid + SQL oleh pemilik; deploy Vercel/Render/cron-job.org oleh pemilik).

---

## Fase 0 — Fondasi dan dokumen

**Tujuan:** repo, scaffold, skema database, dokumen, skrip, gerbang password. Bisa diverifikasi
tanpa database sungguhan.

- [x] Scaffold Next.js 16 + TypeScript + Tailwind 4
- [x] Struktur folder: `web/`, `database/`, `media-api/`, `docs/`, `desktop/`, `mobile/`
- [x] Migrasi `0001`–`0017` + seed `0001`–`0007`
- [x] `npm run check:sql` menjalankan seluruh SQL di PGlite (73 tabel, semua fungsi terpanggil)
- [x] Gerbang password: scrypt + JWT + `proxy.ts` + rate limit
- [x] Dokumen: README, arsitektur, keamanan, privasi, desain, panduan, peta jalan, skills
- [x] `media-api` kerangka lengkap dengan proxy bertanda tangan
- [x] `npm run setup`, `npm run secrets`, `.env.example`
- [x] Migrasi `0017_lockdown` menutup Data API Supabase dari role `anon`/`authenticated`
- [x] Lapisan storage B2: `web/src/lib/storage.ts`, `/api/storage/upload|file`, `npm run storage:check`
- [x] Endpoint `/api/keepalive` ber-token agar Supabase Free tidak pause
- [x] Lint, typecheck, build hijau (27 rute)

**Kriteria selesai:** halaman `/login` tampil, dashboard menampilkan checklist setup, semua
perintah verifikasi lulus. ✔

**Yang kamu kerjakan di akhir fase:** membuat project PostgreSQL di Supabase lalu menjalankan SQL
lewat pgAdmin, dan membuat bucket private di Backblaze B2. Fase 1 tidak menunggu itu — login
memakai env dan tema memakai cookie.

---

## Fase 1 — Gerbang, shell, tema, bahasa

**Tujuan:** aplikasi terasa hidup: login, navigasi, tema berganti, dashboard nyata.

- [x] Password login, sesi 30 hari, logout, rate limit
- [x] Shell responsif: sidebar desktop, tab bawah mobile, topbar sticky
- [x] Command palette `Ctrl+K` / `Alt+Space`
- [x] Lima taste + mode gelap/terang, tanpa kedipan
- [x] Dashboard: level, kutipan, radar 7 domain, habit, task, batas, uang, media, proyek
- [x] Halaman `/tastes` fungsional, `/settings` menampilkan status env
- [x] i18n `next-intl` empat bahasa (en/id/ja/ru) — cookie `altair-locale`, tanpa prefix URL;
      diterapkan ke shell, login, dashboard, settings, tastes, dan placeholder
- [x] `BalanceOrb` 3D per taste + fallback SVG + tombol hemat daya (three/fiber/drei, lazy)
- [x] Notch bar in-app (timer fokus 25m, task berikutnya, media dilanjutkan via `/api/notch`)
- [x] Form profil (nama, zona waktu, target tidur, jumlah makan, target air) di `/settings`
- [x] Widget dashboard yang bisa diatur urutannya (persist `localStorage`)

**Kriteria selesai:** login salah/benar berperilaku benar; tema dan mode bertahan setelah reload
tanpa kedip; dashboard menampilkan data nyata dari PostgreSQL; tidak ada horizontal scroll di
375 px. ✔ (kecuali "data nyata": menunggu pemilik mengisi `DATABASE_URL` dan menjalankan
SQL — form dan dashboard dibuat graceful selama itu)

---

## Fase 2 — Daily OS

**Tujuan:** semua yang terjadi harian bisa dicatat dalam hitungan detik.

- [x] Habit build/quit, metrik boolean/count/menit, streak, centang cepat (`toggle_habit` + XP idempoten di SQL)
- [x] Rutinitas harian/mingguan/bulanan dengan RRULE sederhana (FREQ/INTERVAL/BYDAY/BYMONTHDAY)
- [x] Task dengan jadwal, prioritas, energi, estimasi; timer fokus mencatat `focus_sessions`
- [x] Batas keras (limit/minimum) + log + kepatuhan 7 hari dari log
- [x] Jurnal harian + rating 7 domain (mood, energi, syukur, kemenangan, pelajaran, rencana besok)
- [x] Kalender bulan/minggu/agenda yang menggabungkan task, rutinitas, event, dan penanda jurnal
- [x] XP, level, reward dengan gerbang disiplin (`claim_reward` di SQL; alasan tampil apa adanya)
- [x] `refresh_daily_snapshot` dipanggil dari `POST /api/cron/dispatch` ber-`CRON_SECRET` (kerangka; push menyusul fase 7), bukan `pg_cron`
- [x] Kutipan harian dari database (dashboard + `/today`)

**Kriteria selesai:** satu hari penuh bisa dijalani dari aplikasi tanpa membuka spreadsheet;
centang habit menaikkan XP sekali saja; reward ditolak saat disiplin belum cukup.

---

## Fase 3 — Catatan dan study

**Tujuan:** tempat berpikir yang tidak kalah dari Obsidian untuk kebutuhan pribadi.

- [x] Editor TipTap: slash menu, tabel, checklist, gambar (B2), kode — toolbar + `/` + `[[`
- [x] Autosave (debounce) + riwayat versi (maksimal 20 per catatan, bisa dipulihkan)
- [x] `[[wiki-link]]` dengan autocomplete, backlink dari `note_links`, embed `![[...]]`
- [x] Tag, folder, pencarian full-text + trigram (`search_notes` SQL)
- [x] Graph catatan (canvas, d3-force) di `/notes/graph`, bisa difilter judul/folder
- [x] Quick capture `Alt+Space` → modal → inbox → klasifikasi menjadi catatan (`Ctrl+K` tetap palette)
- [x] Study: kursus, pelajaran, sesi, progres otomatis, flashcard SM-2 sederhana
- [x] Dikte: Web Speech API, fallback MediaRecorder chunk 60 detik → `/api/ai/transcribe`

**Kriteria selesai:** menulis catatan, menautkannya, menemukannya lewat pencarian, dan
melihatnya di graph. Tidak ada tulisan yang hilang setelah reload.

---

## Fase 4 — Perpustakaan media

**Tujuan:** anime, manga, film, buku, musik benar-benar bisa dinikmati dari aplikasi.

- [x] `media-api` produksi: provider aktif, cache, token, proxy (build + smoke lokal hijau; deploy Render oleh pemilik)
- [x] Halaman rak per jenis + pencarian lintas provider (`/library`)
- [x] Detail: sinopsis, episode/chapter, status, rating, progres (`/library/item`)
- [x] Pemutar HLS (hls.js) + pilihan kualitas; subtitle diteruskan bila tersedia dari provider
- [x] Reader manga: mode halaman dan webtoon, zoom, simpan posisi/progres
- [x] EPUB (epub.js) dan PDF (react-pdf) untuk file sendiri via B2 (`/library/book`)
- [x] Mini player global "Lanjutkan" (media terakhir dari DB; kontrol penuh ada di halaman item)
- [x] "Lanjutkan" di dashboard, rating dan status per item di rak

**Kriteria selesai:** satu judul per medium: cari → buka → putar/baca → progres tersimpan →
muncul di "Lanjutkan".

---

## Fase 5 — Arah hidup, proyek, uang, showcase

- [x] Pohon goals + milestone + kontribusi task tertaut (`/goals`)
- [x] Proyek: milestone, update progres, penghalang, tautan repo/situs (`/projects`)
- [x] `/plan` (per cakrawala) dan `/becoming` (personality aktif + direktif)
- [x] Review mingguan/bulanan/kuartalan (`/reviews`) dengan perbandingan skor 7 hari vs sebelumnya
- [x] Keuangan: akun, kategori, transaksi, transfer, budget, grafik 6 bulan, berulang (`/finance`)
- [x] **Scan struk**: foto → OCR terstruktur (vision) → formulir review wajib → simpan transaksi.
      Gambar **tidak pernah disimpan** (di-OCR di memori lalu dibuang); hanya hasil ekstraksi yang dipakai
- [x] **Berita** in-app dari RSS per kategori (`/news`) + favorit tersimpan lokal (push menyusul fase 7)
- [x] **Integrasi**: GitHub (profil + aktivitas publik), Chess.com/Lichess (rating), Duolingo (streak,
      best-effort) — token terenkripsi AES-256-GCM di `integration_tokens` (migrasi 0018)
- [x] Showcase situs/sosial/portofolio (`/showcase`)
- [x] Niche dan hobi (banyak) di `/becoming`
- [x] Protokol kecil dengan centang harian (`/protocols`, +2 XP)
- [x] Persentase dan skor seimbang di dashboard, `/today`, review, dan kartu keuangan

**Kriteria selesai:** dashboard menjawab "apa yang penting sekarang" tanpa membuka halaman lain.

---

## Fase 6 — Jarvis / Copilot

- [x] Chat streaming (SSE) + endpoint OpenAI-compatible (loop tool-calling manual, maks 4 ronde)
- [x] Tool: buat task, centang habit, catat pengeluaran, cari/buat catatan, ringkas hari, mulai timer/fokus
- [x] Konteks harian otomatis (dashboard_summary ringkas + personality aktif + 10 memori teratas)
- [x] Memori: `ai_memories`, bisa ditambah/dihapus dari `/jarvis`
- [x] Suara: STT (Web Speech / fallback server) dan TTS (speechSynthesis) di panel chat
- [x] Key AI di Settings, terenkripsi AES-256-GCM (`app_settings`), env tetap didahulukan
- [x] Audit `ai_tool_runs` untuk setiap pemanggilan tool (termasuk yang gagal)

**Kriteria selesai:** "catat pengeluaran 35 ribu makan siang" menghasilkan transaksi yang benar;
"bagaimana hariku?" menjawab dengan data hari itu.

Catatan: OpenJarvis (proyek GitHub yang populer) adalah runtime lokal berbasis Python + Ollama.
Ia tidak berjalan di Vercel; didokumentasikan sebagai companion opsional untuk Fase 8.

---

## Fase 7 — PWA, push, offline

- [x] `manifest.webmanifest` + ikon 192/512 (+ shortcuts)
- [x] Service worker manual: precache login, network-first navigasi, cache-first aset, push handler
- [x] Install prompt, shortcut Today/Capture/Jarvis
- [x] Web Push (VAPID) + langganan per perangkat (`/api/push/subscribe`, tombol di pusat notifikasi)
- [x] `reminders` + penjadwal eksternal → `/api/cron/dispatch` (snapshot + recurring + reminder→push)
- [x] Pengingat solat: `adhan` di klien (`/prayer`, 8 kota preset, countdown + notifikasi browser)
- [x] Notifikasi in-app + pusat notifikasi (`/notifications`, bell unread di topbar)
- [x] Antrean offline untuk centang habit (localStorage → flush saat online; IndexedDB penuh menyusul)
- [x] `/api/export` JSON (semua tabel allowlist) + CSV per tabel

**Kriteria selesai:** aplikasi terpasang di HP, menerima pengingat saat tertutup, dan tetap
bisa mencentang habit saat offline.

---

## Fase 8 — Desktop dan Android companion

**Electron (Windows)**

Shell desktop sudah ada di `desktop/`: jendela sendiri, ikon, satu instance, halaman offline,
dan penguatan `contextIsolation`/`sandbox`. Menjalankan: `npm run desktop:dev`; membangun
installer: `npm run desktop:dist`. Fase 8 menambahkan:

- [x] Notch always-on-top tanpa bingkai (jendela 520×132 memuat `/today` + notch bar web)
- [x] Tray (buka/capture/notch/autostart/keluar), autostart, updater (`electron-updater`)
- [x] Hotkey global `Alt+Space` (notch + modal quick-capture; tanpa UI remap — bentrok PowerToys diserahkan ke pengguna)
- [x] Dikte ke aplikasi aktif: panel `/dictation` + hotkey `Ctrl+Alt+D`; hasil disalin main process ke clipboard untuk ditempel (`Ctrl+V`) — tanpa synthetic keystroke
- [x] Widget mini ala Rainmeter = jendela notch di atas
- [x] Pelacakan waktu aplikasi: sampel jendela terdepan 15 dtk → `app-usage.json` lokal + submenu tray (tidak dikirim ke server)
- [ ] OpenJarvis sebagai companion opsional — tidak dibundel; dicatat sebagai opsional

**Capacitor (Android)**

- [x] Wrapper web yang sudah online (proyek `mobile/android/` ter-generate, server.url di config)
- [x] Widget home screen: hari ini + habit + centang dari widget (**Jetpack Glance** + endpoint bertoken; terverifikasi ada di APK)
- [x] Notifikasi lokal (plugin LocalNotifications terpasang; panel solat menjadwalkan notifikasi lokal saat native)
- [x] APK sideload terverifikasi: `assembleDebug` sukses (Temurin JDK 21), ±6,6 MB dengan Glance, tanpa Play Store

**iOS:** PWA + push. Widget native menunggu macOS.

**Prasyarat terpenuhi di mesin ini:** Android Studio (SDK + JBR) dan Temurin JDK 21 via winget.

**Kriteria selesai:** `Alt+Space` membuka notch dari aplikasi mana pun; widget Android
menampilkan habit hari ini dan bisa dicentang.

---

## Yang sengaja tidak masuk peta jalan

- Multi-user, role, registrasi, reset password via email
- Halaman publik atau SEO showcase
- Pelacakan bank otomatis
- Wake word selalu aktif
- Kolaborasi realtime
- Menyimpan film berhak cipta di database atau penyimpanan objek
- Menyimpan gambar struk setelah OCR (dihapus; hanya hasil ekstraksi yang disimpan)
- Rainmeter skin
