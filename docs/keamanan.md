# Keamanan

Aplikasi ini menyimpan seluruh hidup satu orang. Model keamanannya sengaja sederhana dan
ketat: **satu gerbang, satu pemegang kunci, tidak ada jalur kedua.**

## Model akses

| Lapisan | Aturan |
|---|---|
| Halaman | Semua rute privat. Hanya `/login` dan aset publik yang bisa diakses tanpa sesi |
| API | Semua route handler memeriksa sesi, kecuali `/api/auth/login` dan `/api/keepalive` (ber-token `CRON_SECRET`) |
| Database | PostgreSQL (Supabase, host saja); satu kredensial di `DATABASE_URL`, hanya dibaca server |
| Gambar | Backblaze B2, bucket **private**; akses lewat URL bertanda tangan 5 menit |
| Media | `media-api` menerima token bersama; proxy memakai URL bertanda tangan |
| AI | Key disimpan terenkripsi AES-256-GCM; tidak pernah dikirim ke browser |

Tidak ada pendaftaran, tidak ada peran, tidak ada "admin kedua". Satu orang, satu password.

## Password dan sesi

- Password di-hash **scrypt** (N=2¹⁵, r=8, p=3, salt 32 byte) di `.env.local`
  (`APP_PASSWORD_HASH`) atau environment Vercel. Format:
  `scrypt:N:r:p:saltBase64url:hashBase64url`.
- **Mengapa bukan `$`:** Next.js meng-expand `$` pada nilai `.env`, sehingga hash
  `scrypt$32768$8$3$…` terbaca `scrypt2768=…` dan login selalu gagal tanpa pesan error.
  Format lama `$` tetap diterima bila nilainya utuh, tetapi `npm run setup` selalu menulis
  dengan `:`.
- Verifikasi memakai `timingSafeEqual`; parameter hash divalidasi agar tidak bisa dipakai
  menghabiskan CPU (N dibatasi 2¹⁴–2¹⁷).
- Login dibatasi **6 percobaan per 15 menit per IP** (in-memory). Kunci throttle diambil dari
  `x-real-ip` atau entri **terakhir** `x-forwarded-for` — entri pertama dikirim klien dan bisa
  dipalsukan untuk melewati batas. Map dibatasi 5.000 kunci agar tidak tumbuh tanpa akhir.
  Di serverless pembatas ini per-instance dan bersifat best-effort; pertahanan utama tetap
  password panjang dan `AUTH_SECRET` kuat.
- Sesi = JWT HS256, `sub=altair`, umur 30 hari, cookie `HttpOnly`, `SameSite=Lax`,
  `Secure` di produksi.
- Logout menghapus cookie. Mengganti `AUTH_SECRET` membatalkan semua sesi.

Yang belum ada dan disadari: 2FA. Untuk aplikasi satu pengguna dengan password panjang,
prioritasnya lebih rendah daripada backup data. Bisa ditambahkan nanti sebagai TOTP.

## Proxy route (Next.js 16)

`web/src/proxy.ts` (bukan `middleware.ts` — konvensi berganti di Next 16) berjalan di Node runtime
dan:

1. Membiarkan `/login`, `/api/auth/login`, `/api/keepalive`, `manifest`, `icon`, `robots`.
2. Mengarahkan pengguna tanpa sesi ke `/login?next=…`.
3. Mengarahkan pengguna dengan sesi yang membuka `/login` kembali ke `/`.

`matcher` mengecualikan `_next/static`, `_next/image`, dan aset publik agar CSS/JS tidak ikut
diblokir.

`(app)/layout.tsx` memeriksa sesi sekali lagi sebelum merender. Dua lapisan ini melindungi dari
salah konfigurasi matcher.

## Database

- `DATABASE_URL` hanya dibaca di server (`web/src/lib/db.ts`). Tidak berawalan `NEXT_PUBLIC_`, tidak
  pernah dikirim ke klien, tidak dicatat di log, dan tidak dimasukkan ke pesan error.
- Kredensial database setara pemilik penuh untuk database itu. Perlakukan seperti kunci rumah:
  siapa pun yang memegangnya bisa membaca seluruh data.
- Migrasi `0017_lockdown` mengaktifkan RLS tanpa policy sebagai jaring pengaman, mencabut
  eksekusi fungsi dari `PUBLIC`, dan mencabut akses role `anon`/`authenticated`/`service_role`
  bila role itu ada (di Supabase ketiganya ada; di Postgres biasa blok itu menjadi no-op).
- Sambungan memakai TLS (`?sslmode=require`).
- **Pakai Session pooler, bukan host `db.*`.** Host `db.<ref>.supabase.co` hanya punya record
  AAAA (IPv6), sehingga tidak bisa dijangkau Vercel. Session pooler IPv4 di semua paket dan
  mendukung prepared statement; transaction pooler tidak.
- Pool dibatasi `max: 1`, `prepare: false` — tiap instance serverless hanya butuh satu
  sambungan, dan `postgres.js` memakai pipelining yang bermasalah di transaction pooler.

## Upload file

- Unggahan gambar dilakukan **dari server** ke Backblaze B2 lewat `web/src/lib/storage.ts`; kredensial
  B2 tidak pernah menyentuh browser.
- Bucket bersifat **private** (`allPrivate`). Tidak ada objek yang bisa dibuka tanpa tanda tangan.
- Browser meminta `GET /api/storage/file?key=…` (wajib sesi); route itu mengalihkan ke URL
  bertanda tangan berumur **5 menit** dengan `Cache-Control: no-store`, lalu `signedUrl` dibuat
  server. Tautan tidak pernah masuk log.
- `safeKey` membatasi key pada prefiks `img/` dan charset `[A-Za-z0-9._-]`, sehingga key dari
  query string tidak bisa dipakai membaca objek lain di bucket yang sama.
- Batas ukuran 4 MB diperiksa dari `Content-Length` **dan** panjang asli; permintaan tanpa
  `Content-Length` ditolak (411) agar badan raksasa tidak dibuffer lebih dulu.
- `sharp` membuat WebP 2000 px + thumbnail 480 px, `limitInputPixels` 40 MP agar PNG kecil yang
  berdimensi raksasa tidak menghabiskan RAM. Metadata EXIF (termasuk GPS) dibuang.
- EPUB/PDF milik sendiri tidak masuk database. Belum didukung lewat storage (yang
  diterima baru `img/`); sementara pakai tautan pribadi.

## Anti-indeks

Aplikasi ini tidak boleh muncul di hasil mesin pencari. Tiga lapis, karena satu lapis tidak cukup:

| Lapis | Tempat | Catatan |
|---|---|---|
| `robots.txt` | `public/robots.txt` → `Disallow: /` | Diabaikan oleh sebagian perayap; bukan pengaman |
| Meta robots | `robots: { index: false, follow: false, nocache: true }` di `web/src/app/layout.tsx` | Hanya berlaku pada HTML yang dirender |
| Header `X-Robots-Tag` | `next.config.ts` → semua path | Berlaku juga untuk API, manifest, dan berkas statis |

Header sengaja dipasang untuk `/:path*` agar tidak ada jalur yang terlewat. Password adalah
lapisan sebenarnya: perayap yang mengabaikan ketiganya tetap tidak bisa membaca apa pun tanpa
sesi.

**Shell desktop tidak mengubah ini.** Electron membungkus aplikasi web yang sama; ia tidak
menghapus hosting atau membuatnya privat. Yang membuat "tidak bisa di-search" adalah ketiga
lapis di atas, bukan shell-nya.

## Media API

- Semua permintaan dari aplikasi wajib menyertakan `Authorization: Bearer <MEDIA_API_TOKEN>`.
- Perbandingan token memakai `timingSafeEqual`.
- URL proxy ditandatangani HMAC-SHA256 dan kedaluwarsa (default 4 jam). Tanda tangan dibuat
  hanya oleh `media-api` setelah ia sendiri menerima URL dari provider — pengguna tidak bisa
  menyusun URL sembarang.
- Host privat, loopback, link-local, dan metadata cloud ditolak sebelum fetch.
- Respons playlist m3u8 ditulis ulang agar segmen juga lewat proxy (tanda tangan baru per
  segmen), sehingga tidak ada permintaan langsung dari browser ke sumber.
- `media-api` tidak menyimpan data pengguna; cache hanya metadata di memori.

## Rahasia

| Rahasia | Tempat | Rotasi |
|---|---|---|
| `AUTH_SECRET` | env | Ganti → semua sesi keluar |
| `APP_PASSWORD_HASH` | env | `npm run setup -- --rotate-password` |
| `SETTINGS_ENCRYPTION_KEY` | env | Ganti → key AI harus diisi ulang |
| `DATABASE_URL` | env | Supabase → Database Settings → Reset database password, lalu perbarui env |
| `B2_APPLICATION_KEY` | env | Backblaze → Application Keys → buat key baru, hapus yang lama |
| `MEDIA_API_TOKEN` | env web + media-api | Ganti di kedua tempat |
| `CRON_SECRET` | env web + penjadwal eksternal | Ganti keduanya |
| `VAPID_PRIVATE_KEY` | env | Ganti → semua langganan push batal |
| Key AI | `app_settings.ai_api_key_enc` | Hapus/isi ulang dari Settings |

Aturan: tidak ada rahasia di repo, di commit message, di screenshot, atau di chat. `.env*`
di-ignore kecuali `.env.example`.

## Yang dicatat

`activity_log` mencatat aksi penting: login berhasil/gagal, perubahan password, penghapusan
data, klaim reward, dan tool AI yang mengubah data. Log tidak berisi password, token, atau isi
catatan.

## Jika perangkat hilang

1. Ganti password dari perangkat lain (`npm run setup -- --rotate-password`) lalu deploy ulang,
   atau ganti `AUTH_SECRET` untuk memaksa semua sesi keluar.
2. Cabut langganan push yang tidak dikenal di tabel `push_subscriptions`.
3. Reset password database di konsol Supabase dan perbarui `DATABASE_URL` bila dicurigai bocor.
   Ganti juga application key B2 bila dicurigai.

Karena sesi berumur 30 hari, mengganti `AUTH_SECRET` adalah cara tercepat mengeluarkan semua
perangkat.
