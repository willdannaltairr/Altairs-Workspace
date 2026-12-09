# Dokumen Altair's Workspace

Semua yang perlu diketahui sesi berikutnya, tanpa harus membaca ulang seluruh percakapan.

| Dokumen | Untuk apa |
|---|---|
| [`arsitektur.md`](arsitektur.md) | Bagaimana bagian-bagian tersambung: Next.js, PostgreSQL, media-api, alur data |
| [`keamanan.md`](keamanan.md) | Model akses, password, sesi, database, rahasia, media proxy |
| [`privasi-data.md`](privasi-data.md) | Data apa yang disimpan, di mana, berapa lama, cara ekspor/hapus |
| [`desain-taste.md`](desain-taste.md) | Token desain, lima preset taste, aturan motion dan aksesibilitas |
| [`panduan-dev.md`](panduan-dev.md) | Setup lokal, migrasi SQL, pgAdmin, deploy Vercel, Render, Backblaze B2 |
| [`peta-jalan.md`](peta-jalan.md) | Fase 0–8, isi tiap fase, kriteria selesai |

## Skills untuk sesi agent

Panduan ringkas yang membuat sesi berikutnya tidak menebak-nebak:

- [`skills/altair-db.md`](skills/altair-db.md) — konvensi skema, fungsi inti, cara menambah migrasi
- [`skills/altair-ui.md`](skills/altair-ui.md) — shell, token, taste, pola komponen
- [`skills/altair-media.md`](skills/altair-media.md) — kontrak media-api, adapter, pemutar
- [`skills/altair-ai.md`](skills/altair-ai.md) — Jarvis, tool calling, enkripsi key, memori
- [`api-yang-dibutuhkan.md`](api-yang-dibutuhkan.md) — daftar API eksternal, env var, dan batas gratis

## Aturan kerja

[`../AGENTS.md`](../AGENTS.md) memuat aturan yang harus diikuti setiap sesi: kerjakan per fase,
jangan memprovisikan database pengguna, commit granular, dan verifikasi sebelum melapor.
