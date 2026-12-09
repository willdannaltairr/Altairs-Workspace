# Altair's Workspace

Workspace pribadi untuk satu orang: rutinitas, kebiasaan, tujuan, catatan, perpustakaan media,
keuangan, dan Jarvis — semuanya di satu aplikasi web yang bisa dipasang di HP dan desktop.

**Privat sepenuhnya.** Tidak ada halaman publik, tidak ada pendaftaran, tidak ada user kedua.
Satu password membuka semuanya; semua data di baliknya hanya bisa dibaca server.

---

## Status

| Fase | Isi | Status |
|---|---|---|
| 0 | Fondasi: scaffold, skema database, dokumen, skrip, gerbang password | **Selesai** |
| 1 | Shell, tema/taste, bahasa, dashboard hidup | Sedang berjalan |
| 2 | Daily OS: habit, rutinitas, task, batas, jurnal, XP | Belum |
| 3 | Catatan & study: editor, wiki-link, graph, dikte | Belum |
| 4 | Perpustakaan media: pemutar & reader | Belum |
| 5 | Arah hidup, proyek, keuangan, showcase | Belum |
| 6 | Jarvis / Copilot | Belum |
| 7 | PWA, push, offline | Belum |
| 8 | Desktop (Electron) & Android (Capacitor) | Shell desktop selesai; fitur lanjutan belum |

Rincian tiap fase ada di [`docs/peta-jalan.md`](docs/peta-jalan.md).

---

## Mulai cepat

```bash
cd web
npm install
npm run setup            # membuat .env.local + hash password (interaktif)
npm run dev              # http://localhost:3000
```

Semua perintah npm dijalankan **dari `web/`** — di situlah aplikasi Next.js tinggal.

Sebelum aplikasi bisa menyimpan data, siapkan PostgreSQL dan jalankan SQL-nya:

1. Buat project **PostgreSQL Free** di [Supabase](https://supabase.com/dashboard) (region **Singapore**).
2. **Connect → Session pooler** (port 5432) → salin ke `DATABASE_URL` di `.env.local`.
   Jangan pakai host `db.*` — IPv6-saja, tidak terjangkau Vercel.
3. Lewat **pgAdmin**, jalankan `database/migrations/0001…0017` berurutan, lalu semua file
   `database/seed/`.
4. Buat bucket **private** di [Backblaze B2](https://secure.backblaze.com/b2_buckets.htm), lalu isi
   `B2_KEY_ID`, `B2_APPLICATION_KEY`, `B2_BUCKET_NAME`, `B2_REGION`, `B2_ENDPOINT`.
5. Buka `/api/health/db` — semua pemeriksaan harus `true`. Uji storage: `npm run storage:check`.

Panduan lengkap, termasuk pgAdmin dan deploy Vercel: [`docs/panduan-dev.md`](docs/panduan-dev.md).

---

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` / `npm start` | Build dan jalankan produksi |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript tanpa emit |
| `npm test` | Tes regresi (auth) dengan node:test |
| `npm run check:sql` | Menjalankan seluruh migrasi + seed di Postgres in-memory (PGlite) |
| `npm run storage:check` | Uji unggah/baca/hapus nyata ke bucket Backblaze B2 |
| `npm run setup` | Membuat/memperbarui `.env.local`, hash password, rahasia |
| `npm run setup -- --rotate-password "baru"` | Mengganti password |
| `npm run secrets -- --vapid` | Membuat pasangan kunci Web Push |
| `npm run icons` | Merender `desktop/build/icon.png` + `icon.ico` dari `web/public/icon.svg` |
| `npm run desktop:dev` | Jendela Electron memuat aplikasi web lokal |
| `npm run desktop:smoke` | Uji muat Electron tanpa membuka jendela |
| `npm run desktop:dist` | Installer NSIS + portable di `desktop/release/` |

---

## Struktur

```
web/            Aplikasi Next.js: UI web + route API + library (satu aplikasi)
                di dalamnya: src/, public/, scripts/, tests/, package.json
database/       Migrasi SQL + seed (dijalankan sendiri lewat pgAdmin)
media-api/      Service Express + Consumet untuk sumber media (deploy Render)
desktop/        Shell Electron (jendela aplikasi) — kode desktop
mobile/         Kode UI mobile: wrapper Capacitor Android (fase 8)
docs/           Arsitektur, keamanan, privasi, desain, panduan, peta jalan, skills
```

Alasan pemetaan folder — termasuk mengapa `frontend/` dan `backend/` tidak dipisah, karena
Next.js menyatukan UI dan route API dalam satu aplikasi — ada di
[`docs/arsitektur.md`](docs/arsitektur.md).

---

## Tech stack

Next.js 16.5 (App Router) · React 19 · TypeScript 5 · Tailwind CSS 4 · PostgreSQL (Supabase Free,
host saja — tanpa SDK/Auth/RLS vendor) + driver `postgres` · Vercel (hosting) · Electron (shell
desktop) · Backblaze B2 (aset) · Render (media API) · TiPTap, hls.js, epub.js (fase 3–4) ·
Capacitor (fase 8).

---

## Dokumen

- [`docs/README.md`](docs/README.md) — indeks dokumen
- [`docs/arsitektur.md`](docs/arsitektur.md) — alur data dan keputusan teknis
- [`docs/keamanan.md`](docs/keamanan.md) — model akses dan rahasia
- [`docs/privasi-data.md`](docs/privasi-data.md) — apa yang disimpan, retensi, ekspor
- [`docs/desain-taste.md`](docs/desain-taste.md) — token, preset taste, aturan UI
- [`docs/panduan-dev.md`](docs/panduan-dev.md) — setup, migrasi, deploy
- [`docs/peta-jalan.md`](docs/peta-jalan.md) — fase dan kriteria selesai
- [`AGENTS.md`](AGENTS.md) — aturan kerja untuk sesi agent berikutnya
