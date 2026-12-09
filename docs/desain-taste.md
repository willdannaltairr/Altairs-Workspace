# Desain dan taste

## Prinsip

Aplikasi ini dipakai setiap hari, sering lebih dari satu jam. Karena itu desainnya mengutamakan
**ketenangan dan kepadatan yang bisa dibaca**, bukan kesan pertama yang dramatis. Satu momen
besar (halaman login, orb 3D) boleh berkesan; sisanya harus hampir tak terlihat.

Aturan yang tidak dilanggar:

1. Satu skala jarak: 4 / 8 / 12 / 16 / 24 / 32 px.
2. Tiga ukuran teks utama; hierarki dibawa oleh berat dan warna, bukan ukuran baru.
3. Kontras minimal 4,5:1 untuk teks, 3:1 untuk batas UI.
4. Semua kontrol punya hover, focus-visible, active, disabled.
5. Target sentuh minimal 44×44 px.
6. Gerak hanya `transform` dan `opacity`; durasi UI < 300 ms; hormati
   `prefers-reduced-motion`.
7. Warna selalu lewat token semantik, tidak pernah hex langsung di komponen.
8. Bahasa Indonesia untuk UI; istilah teknis yang lazim tetap Inggris (dashboard, habit, task).

## Token

Didefinisikan di `web/src/app/globals.css` sebagai CSS variable, dipetakan ke Tailwind lewat
`@theme inline`.

| Token | Arti |
|---|---|
| `--bg` | Latar halaman |
| `--surface` | Kartu dan panel |
| `--surface-2` | Lapisan di atas surface (input, hover) |
| `--fg` | Teks utama |
| `--muted` | Teks sekunder |
| `--border` | Garis pemisah |
| `--accent` | Warna aksi utama |
| `--accent-2` | Aksen sekunder (grafik, kutipan) |
| `--success` / `--warning` / `--danger` | Status |
| `--font-display` | Judul |
| `--font-body` | Teks dan UI |
| `--radius-card` / `--radius-control` | Sudut kartu dan kontrol |
| `--texture` / `--grain-opacity` | Tekstur latar |
| `--ease-out` / `--duration-control` | Motion |

## Dua sumbu yang berbeda

**Mode** (`data-mode="dark|light"`) menentukan terang/gelap.
**Taste** (`data-taste="noir|cowboy|marble|wabi|cyber"`) menentukan dunia visual.

Keduanya dipasang di `<html>` oleh skrip kecil sebelum paint, sehingga tidak ada kedipan.
Pilihan disimpan di cookie (dibaca server) dan localStorage (dibaca skrip awal).

Taste **bukan** personality. Taste mengubah tampilan; `personalities` mengubah panduan perilaku
hari itu (act / think / do). Keduanya bisa diganti kapan saja dan tidak saling mengunci.

## Lima taste bawaan

| Slug | Nama | Ciri |
|---|---|---|
| `noir` | Minimal Noir | Near-black hangat, serif Instrument, emas redup, radius 18 px |
| `cowboy` | Cowboy Western | Kulit & pasir, Rye + Lora, radius 4 px, garis tegas |
| `marble` | Greek Marble | Marmar, Cormorant, hijau zaitun, radius 2 px |
| `wabi` | Wabi-Sabi | Kertas & tinta, Shippori Mincho, hijau lumut, radius 6 px |
| `cyber` | Cyber Noir | Grid neon, Space Grotesk, cyan + magenta, radius 12 px |

Token lengkap tiap taste ada di `database/seed/0003_tastes.sql` (jsonb) dan ringkasannya untuk
UI di `web/src/lib/taste/presets.ts`. Menambah taste = menambah baris di tabel `tastes` + blok CSS
`[data-taste="slug"][data-mode="..."]` + entri di `presets.ts`.

## Font

Font dimuat bertahap: default (Instrument Serif + Inter + Noto Sans JP) lewat `next/font` di
`layout.tsx`; font taste lain dimuat saat taste dipakai (`components/theme/taste-fonts.tsx`).
Tujuannya agar laptop ringan tidak mengunduh lima keluarga font sekaligus.

## 3D

Rencana `BalanceOrb` (fase 1 lanjutan): satu objek Three.js yang berubah bentuk per taste —
ring lasso (cowboy), pilar marmer (marble), mangkuk keramik (wabi), grid neon (cyber). Aturan:

- Selalu `dynamic import` + `Suspense`; tidak pernah di jalur kritis.
- DPR maksimal 1,5; `frameloop="demand"` saat idle.
- Fallback SVG statis bila WebGL tidak tersedia atau `prefers-reduced-motion`.
- Bisa dimatikan di Settings ("hemat daya").

## Notch

`NotchBar` (fase 1 lanjutan) adalah pill kaca di tengah atas: timer fokus, lagu yang sedang
diputar, task berikutnya. Di web ia hanya tampilan; di shell Electron (fase 8) menjadi window
always-on-top tanpa bingkai.

## Pola komponen

| Pola | Aturan |
|---|---|
| Kartu | `.surface-card` atau panel dengan `--surface`, border 1 px, radius token |
| Tombol | `.btn` + `.btn-primary` / `.btn-ghost`; tinggi minimal 44 px |
| Input | `.field`; label selalu terlihat, bukan placeholder |
| Baris daftar | Tinggi konsisten, pemisah tipis, teks panjang dipotong dengan ellipsis |
| Kosong | Menjelaskan langkah berikutnya, bukan hanya "tidak ada data" |
| Error | Menyebut apa yang gagal dan tindakan berikutnya |
| Grafik | Legenda + tooltip; warna bukan satu-satunya pembeda |

Komponen memakai CSS variable dan kelas di file yang sama; tidak ada utility acak yang
menyimpang dari token.

## Aksesibilitas

- Fokus selalu terlihat (`:focus-visible` dengan ring aksen).
- Semua tombol ikon punya `aria-label`.
- Navigasi bawah maksimal 5 item.
- `prefers-reduced-motion` mematikan animasi dekoratif, bukan seluruh transisi.
- Teks pada gambar selalu punya padanan teks.
- Bahasa dokumen `lang="id"`; konten Jepang memakai font Noto Sans JP.

## Yang tidak dilakukan

- `transition: all`, `scale(0)`, `ease-in` pada UI.
- Animasi pada aksi yang dipakai 100× sehari (centang habit): umpan balik cukup warna dan
  perubahan angka.
- Emoji sebagai ikon; ikon memakai Lucide dengan ketebalan 1,7.
- `#000` dan `#fff` murni sebagai latar/teks utama.
- Layout yang bergeser saat data async masuk: ruang selalu dicadangkan.
