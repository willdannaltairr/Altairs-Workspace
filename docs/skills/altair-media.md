# Skill: media Altair

Bacaan wajib sebelum menyentuh `media-api/` atau halaman `/library`.

## Pembagian tanggung jawab

| Lapisan | Tahu apa | Tidak tahu apa |
|---|---|---|
| Aplikasi web | Kontrak HTTP, tipe media, progres | Penyedia, scraping, header Referer |
| `media-api` | Penyedia, cache, token, proxy | Database, sesi pengguna |

Menambah penyedia **hanya** di `media-api/src/providers.ts`. UI tidak boleh bercabang per
penyedia.

## Kontrak (jangan diubah tanpa memperbarui keduanya)

```
GET /search/:kind?q=&provider=       → { provider, results[] }
GET /info/:kind/:id?provider=&type=  → { provider, ...detail }
GET /sources/:kind/:id?provider=&media=&referer=
                                     → { provider, sources[{quality,isM3U8,url}], subtitles[] }
GET /pages/manga/:id?provider=       → { provider, pages[{page,url}] }
GET /proxy?token=                    → bytes / m3u8 yang ditulis ulang
```

`kind` = `anime | manga | movie | tv`. Semua URL di respons sudah diproksi dan bertanda tangan;
browser tidak pernah memanggil sumber langsung.

## Keamanan

- `Authorization: Bearer $MEDIA_API_TOKEN` untuk semua endpoint kecuali `/health` dan `/proxy`.
- `/proxy` memakai HMAC-SHA256 (`src/sign.ts`) dengan masa berlaku 4 jam. Jangan menambah
  parameter yang memungkinkan pengguna menentukan URL sendiri.
- `assertPublicUrl` menolak loopback, RFC1918, link-local, dan metadata cloud. Jangan
  melewatinya untuk "sementara".
- Playlist m3u8 **harus** ditulis ulang; kalau tidak, segmen memanggil sumber langsung dan
  Referer/CORS rusak.
- `PROXY_ALLOWED_HOSTS` opsional untuk membatasi host.

## Menambah penyedia

```ts
// src/providers.ts
anime: {
  hianime: { name: "hianime", kind: "anime", make: () => new ANIME.Hianime() },
  penyediaBaru: { name: "penyediaBaru", kind: "anime", make: () => new ANIME.PenyediaBaru() },
}
```

Syarat: kelas ada di `@consumet/extensions` versi terpasang (cek `dist/providers/`), mengikuti
`AnimeParser`/`MangaParser`/`MovieParser`.

## Jebakan nyata

| Jebakan | Penanganan |
|---|---|
| MangaDex diblokir dari jaringan ISP Indonesia | Semua fetch dari Render, bukan dari browser |
| Cloudflare memblokir IP datacenter | Ganti penyedia; jangan menambal di UI |
| Render free tidur | UI menampilkan status membangunkan; jangan retry berlebihan |
| `fetch` tanpa Referer | Teruskan `referer` dari pemanggil ke proxy |
| URL episode berbeda dari URL media | Simpan `playback_ref` di `media_items` |
| Subtitle relatif | Resolve terhadap URL sumber sebelum ditandatangani |
| Body besar di Vercel | Jangan meneruskan video lewat Next.js; proxy ada di media-api |

## Penyimpanan aset (Backblaze B2)

Gambar dan lampiran **tidak** masuk `media-api` dan **tidak** masuk database.

| Aturan | Alasan |
|---|---|
| Hanya lewat `web/src/lib/storage.ts` | Satu tempat untuk kredensial, validasi, dan kompresi |
| Bucket private, akses lewat `/api/storage/file?key=` | Tautan bertanda tangan 5 menit; tidak ada objek publik |
| Key selalu berprefiks `img/` | `safeKey` menolak key di luar prefiks itu |
| WebP 2000 px + thumbnail 480 px | Hemat kuota 10 GB dan bandwidth 1 GB/hari |
| `forcePathStyle: true` | B2 tidak mendukung virtual-host style di semua jalur |
| `requestChecksumCalculation: "WHEN_REQUIRED"` | B2 menolak checksum fleksibel bawaan SDK v3 |
| Hapus objek saat catatan dihapus | Tidak ada penyapu objek yatim; hapus di titik yang sama |

Berkas lebih besar dari 4 MB (video, EPUB) tidak lewat route upload serverless — perlu presigned
PUT langsung ke B2, dan itu belum dibuat.

## Progres menonton

- `media_items.current_unit` + `unit_label` (episode/chapter/halaman).
- `media_progress` menyimpan posisi detik/halaman per tanggal.
- Dashboard membaca `v_continue_media`; jangan menduplikasi query itu di server action.

## Batas yang jujur

Sumber pihak ketiga bisa mati. Jika semua penyedia gagal, tampilkan pesan yang menyebut
penyebabnya (mis. "Sumber sedang tidak tersedia") — bukan error mentah, dan jangan
menyalahkan aplikasi.
