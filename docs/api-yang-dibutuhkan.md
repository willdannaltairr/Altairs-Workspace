# API yang dibutuhkan

Semua layanan di bawah ini punya jalur **gratis** dan dipakai dari server. Tidak ada kunci yang
berawalan `NEXT_PUBLIC_`, kecuali yang memang publik (tidak ada).

## Wajib (aplikasi tidak berjalan tanpanya)

| Layanan | Dipakai untuk | Variabel env | Batas gratis | Status |
|---|---|---|---|---|
| **Supabase** | Host PostgreSQL (mode host saja, tanpa SDK) | `DATABASE_URL` | 500 MB DB, pause ~7 hari idle, tanpa backup otomatis | Perlu diisi pengguna |
| **Backblaze B2** | Gambar catatan, showcase, lampiran | `B2_KEY_ID`, `B2_APPLICATION_KEY`, `B2_BUCKET_NAME`, `B2_REGION`, `B2_ENDPOINT` | 10 GB storage + 1 GB unduh/hari | Terisi & teruji |
| **Vercel** | Hosting web | — | Hobby: 100 GB bandwidth/bulan, fungsi 300 s | Belum deploy |

## Wajib setelah fase 4 (perpustakaan media)

| Layanan | Dipakai untuk | Variabel env | Batas gratis | Catatan |
|---|---|---|---|---|
| **Render** | Host `media-api` (Express + Consumet) | `MEDIA_API_URL`, `MEDIA_API_TOKEN` | Web service tidur setelah 15 menit idle | Scraper tidak bisa jalan di serverless |
| **TMDB** | Metadata film/serial (bukan pemutaran) | `TMDB_API_KEY` | Gratis untuk penggunaan pribadi | Poster, sinopsis, tahun, rating |
| **Consumet** (via `media-api`) | Sumber putar film/anime/manga | di dalam `media-api` | Gratis, tanpa iklan | FlixHQ utama, HiMovies cadangan |

### Musik

| Jalur | Dipakai untuk | Variabel | Catatan |
|---|---|---|---|
| YouTube IFrame Player | Pemutaran | — (publik) | Legal untuk embed; tidak butuh key |
| InnerTubeX | Pencarian/streaming alternatif | — | Mesin di balik Metrolist; tidak resmi, bisa berubah |
| Spotify Web API | Metadata artis/album/playlist | `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | **Tidak** untuk memutar — Web Playback SDK butuh Premium |
| LRCLIB | Lirik | — | Gratis, tanpa key |

### Buku, manga, anime (metadata)

| Layanan | Dipakai untuk | Variabel | Batas gratis |
|---|---|---|---|
| Google Books | Metadata buku | `GOOGLE_BOOKS_API_KEY` (opsional) | Kuota harian tanpa key |
| MangaDex | Sumber baca manga utama | — | Gratis; diblokir sebagian ISP Indonesia → lewat `media-api` |
| ComicK | Cadangan manga | — | Gratis |
| AniList | Metadata anime/manga | — | GraphQL, gratis |

## Fase 5 (opsional, menyusul)

| Layanan | Dipakai untuk | Variabel | Batas gratis |
|---|---|---|---|
| **Gemini** | Jarvis, OCR struk | `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` | Free tier; OCR hanya sekali per struk |
| RSS (Hacker News, ESPN, BBC, F1, MotoGP, CoinDesk, Reuters, Variety, Pitchfork, The Verge, TechCrunch, Dev.to) | Berita in-app | — | Gratis |
| GitHub REST/GraphQL | Heatmap kontribusi 52 minggu | `GITHUB_PAT` (disimpan terenkripsi) | Gratis; `read:user` cukup |
| Chess.com / Lichess | Statistik catur | — | Gratis, tanpa auth (Lichess token opsional) |
| Duolingo | **Streak saja** | — | Endpoint tidak resmi, bisa berubah; sediakan input manual |
| Last.fm | Metadata musik tambahan | `LASTFM_API_KEY` | Gratis |

## Infrastruktur penjadwalan

| Layanan | Dipakai untuk | Variabel | Batas gratis |
|---|---|---|---|
| **cron-job.org** | `POST /api/cron/dispatch` per menit + `GET /api/keepalive` tiap 1–3 hari | `CRON_SECRET` | Gratis |

## Web Push

| Layanan | Dipakai untuk | Variabel |
|---|---|---|
| VAPID (dibuat sendiri) | Notifikasi push | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` |

Dibuat dengan `npm run secrets -- --vapid`. Tidak ada layanan pihak ketiga.

## Yang tidak dipakai

| Layanan | Alasan |
|---|---|
| Supabase Auth / Storage / Data API | Mode host saja; auth sendiri (scrypt + JWT), aset di B2 |
| Firebase | NoSQL, mengunci ke SDK |
| Cloudinary | Diganti B2 (10 GB vs 25 kredit/bulan) |
| Spotify Premium / Web Playback SDK | Berbayar |
| API streaming film berbayar | Tidak ada yang gratis dan lengkap |
| NewsAPI berbayar | RSS sudah cukup |

## Prioritas pengisian

1. `DATABASE_URL` → aplikasi bisa menyimpan data.
2. `B2_*` → sudah terisi.
3. `AI_*` → Jarvis dan OCR struk.
4. `TMDB_API_KEY` + `MEDIA_API_URL` → perpustakaan media.
5. `GITHUB_PAT` → heatmap kontribusi.
