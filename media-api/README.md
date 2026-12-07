# media-api

Service kecil yang menjadi satu-satunya pintu ke sumber media. Aplikasi web tidak tahu apa pun
tentang penyedia; ia hanya memanggil kontrak di bawah.

```
Aplikasi web ──Bearer token──▶ media-api ──▶ penyedia (Consumet)
Browser      ──URL bertanda tangan──▶ /proxy ──▶ CDN sumber
```

## Mengapa terpisah dari Next.js

Scraper butuh proses Node yang hidup lama, koneksi keluar, dan cache di memori. Vercel
serverless membatasi durasi dan ukuran bundel, dan IP-nya sering diblokir Cloudflare. Render
memberi proses biasa dengan IP yang lebih jarang diblokir.

## Kontrak

| Endpoint | Keterangan |
|---|---|
| `GET /health` | Status dan ukuran cache |
| `GET /providers` | Penyedia yang aktif per jenis |
| `GET /search/:kind?q=&provider=` | `kind`: `anime`, `manga`, `movie`, `tv` |
| `GET /info/:kind/:id?provider=&type=` | Detail + episode/chapter |
| `GET /sources/:kind/:id?provider=&media=&referer=` | Sumber putar, sudah diproksi |
| `GET /pages/manga/:id?provider=` | Halaman gambar manga, sudah diproksi |
| `GET /proxy?token=` | Stream/gambar/playlist bertanda tangan |

Semua kecuali `/health` dan `/proxy` memerlukan `Authorization: Bearer $MEDIA_API_TOKEN`.
`/proxy` memakai token HMAC berumur 4 jam yang hanya bisa dibuat service ini.

## Environment

| Variabel | Wajib | Isi |
|---|---|---|
| `MEDIA_API_TOKEN` | ya | String acak; harus sama dengan env web |
| `APP_ORIGIN` | ya | Origin aplikasi web, mis. `https://altair.vercel.app` |
| `PROXY_ALLOWED_HOSTS` | tidak | Daftar host dipisah koma; kosong = semua host publik |
| `PORT` | tidak | Default `8787` |

## Menjalankan lokal

```bash
cd media-api
npm install
cp .env.example .env   # isi MEDIA_API_TOKEN
npm run dev            # http://localhost:8787
```

Uji cepat:

```bash
curl -H "Authorization: Bearer $MEDIA_API_TOKEN" "http://localhost:8787/search/anime?q=frieren"
```

## Deploy ke Render

1. Push repo ke GitHub (folder `media-api/` ikut).
2. Render → New → Blueprint → pilih repo; `render.yaml` sudah menunjuk `rootDir: media-api`.
3. Isi `MEDIA_API_TOKEN` (sama dengan env Vercel) dan `APP_ORIGIN`.
4. Setelah deploy, salin URL ke `MEDIA_API_URL` di Vercel, lalu redeploy web.

Free plan Render tidur setelah tidak dipakai; permintaan pertama bisa lambat 30–60 detik.
Aplikasi web menampilkan status "membangunkan sumber" saat itu terjadi.

## Penyedia

Diverifikasi dari `@consumet/extensions@1.8.8`:

- **Anime:** Hianime, AnimeKai, AnimePahe, KickAssAnime
- **Manga:** MangaDex, ComicK, AsuraScans, WeebCentral
- **Film/Serial:** FlixHQ, HiMovies, SFlix

Ganti penyedia di `src/providers.ts`; UI tidak berubah. Jika satu sumber mati, tambahkan
penyedia lain di registry, bukan menambal UI.

## Keamanan

- Token bersama dibandingkan constant-time.
- URL proxy ditandatangani HMAC-SHA256 dengan masa berlaku; tidak ada URL yang bisa disusun
  pengguna.
- Host privat/loopback/link-local/metadata ditolak (`src/guard.ts`).
- Playlist m3u8 ditulis ulang agar segmen juga lewat proxy.
- Tidak ada data pengguna yang disimpan; cache hanya metadata selama 10 menit.
- Service ini tidak boleh diberi akses ke database.

## Batas yang jujur

- Sumber pihak ketiga dapat berubah, memblokir IP datacenter, atau mati kapan saja. Itu
  sifat alaminya; arsitektur ini dibuat agar penggantian tidak menyentuh aplikasi.
- Kualitas dan subtitle bergantung pada sumber, bukan pada service ini.
- Render free memiliki batas bandwidth bulanan; pemakaian wajar satu orang aman, tetapi
  menonton berjam-jam setiap hari bisa mendekatinya.
