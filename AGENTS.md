<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Aturan proyek Altair's Workspace

Dokumen ini mengikat setiap sesi di repo ini — termasuk sesi agent berikutnya.

## Cara kerja

> **Diubah atas instruksi pemilik (2026-12-09): proyek ini full-agent.** Agent diberi izin
> mengubah dan menambah apa pun di seluruh repo, menjalankan migrasi ke `DATABASE_URL`
> terkonfigurasi, dan mengerjakan fase-fase peta jalan berurutan sampai tuntas tanpa menunggu
> persetujuan per fase. Pemilik hanya dilibatkan untuk hal yang memang hanya bisa olehnya
> (akun eksternal, nilai env manual, reset password database). Pengaman yang tetap berlaku:
> rahasia tidak pernah dicetak ke log/chat, migrasi yang sudah dijalankan tidak ditulis ulang
> (buat migrasi baru), dan verifikasi wajib sebelum melapor.

1. **Kerjakan berurutan sampai tuntas.** Baca `docs/peta-jalan.md`, catat langkah sebagai todo,
   kerjakan fase demi fase, verifikasi tiap fase, lalu lanjut tanpa menunggu — kecuali bila
   terblokir hal yang hanya pemilik yang bisa (kredensial/akun eksternal).
2. **Agent menjalankan migrasi.** SQL tetap ditulis di `database/migrations/` dan
   `database/seed/`; agent menjalankannya ke `DATABASE_URL` terkonfigurasi (mis. lewat
   `npm run db:migrate` dari `web/`) lalu memverifikasi hasilnya (jumlah tabel, dashboard).
   Dilarang menulis ulang migrasi yang sudah tercatat di `schema_migrations` — buat migrasi baru.
3. **Jangan meminta atau menyimpan rahasia di chat.** Rahasia masuk `web/.env.local` lewat
   `npm run setup` atau Environment Variables Vercel dan tidak pernah dicetak ke output.
4. **Verifikasi sebelum melapor.** Dari folder `web/`: `npm run lint`, `npm run typecheck`,
   `npm run build`, `npm run check:sql`. Untuk UI, jalankan dev server dan ambil screenshot
   1440 dan 375.
5. **Commit granular** dengan Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`), satu
   alasan per commit. Branch `develop` untuk integrasi; `feature/<nama>` hanya untuk fitur web.

## Struktur folder

```
web/         aplikasi Next.js (UI web + route API + lib) — semua perintah npm dari sini
database/    SQL: migrations/ + seed/
media-api/   layanan scraper Express (deploy Render)
desktop/     shell Electron
mobile/      wrapper Capacitor Android
docs/        dokumen proyek
```

Jangan memisahkan `web/src/app/api` ke folder lain: Next.js merutekan API dari `app/api` di
dalam aplikasi yang sama. Memindahkannya berarti membuat server kedua.

## Batas arsitektur

- Tidak ada SDK database di klien. Semua akses lewat server (`web/src/lib/db.ts`) memakai
  `DATABASE_URL` yang hanya ada di environment server.
- RLS aktif tanpa policy. Jangan menambah policy tanpa mengubah dokumen arsitektur.
- Next.js 16 memakai `web/src/proxy.ts`, bukan `middleware.ts`.
- Scraper media hanya di `media-api/`; jangan menambahkan `@consumet/extensions` ke app web.
- Warna dan jarak memakai token di `web/src/app/globals.css`; jangan menulis hex di komponen.
- Komponen server secara default; `"use client"` hanya bila perlu.

## Jebakan yang sudah terbukti

- `LayoutProps<"/">` tidak selalu tersedia — pakai `{ children: React.ReactNode }`.
- Jangan memanggil `Date.now()` di badan komponen (aturan purity React 19).
- Jangan `setState` langsung di `useEffect` untuk sinkronisasi awal (aturan `set-state-in-effect`).
- Tabel batas bernama `life_constraints`; `constraints` adalah kata kunci SQL.
- Index `timestamptz::date` tidak IMMUTABLE; index kolom aslinya.
- Enum di operator jsonb perlu cast `::text`.
- `desktop/main.js` dan `desktop/preload.js` adalah CommonJS; `require()` di sana sah. Pengecualian
  lint dibatasi ke dua berkas itu — jangan mematikan aturan untuk seluruh repo.

## Yang tidak boleh dilakukan

- Menambah halaman publik, pendaftaran, atau peran.
- Menyimpan film/berkas berhak cipta di database atau penyimpanan objek.
- Menghapus atau menulis ulang migrasi yang sudah dijalankan pengguna — buat migrasi baru.
- Mengganti taste menjadi struktur data berbeda; taste hanya mengubah tampilan.

## Rujukan

- `docs/arsitektur.md` — alur dan keputusan
- `docs/keamanan.md` — model akses
- `docs/panduan-dev.md` — setup dan deploy
- `docs/skills/` — panduan per area (db, ui, media, ai)

