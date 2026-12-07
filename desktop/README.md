# Desktop — Altair's Workspace

Shell **Electron** yang membuat aplikasi web ini terasa dan berperilaku seperti aplikasi
desktop: ikon sendiri, jendela sendiri, tanpa address bar, satu instance, dan halaman
"tidak tersambung" saat server tidak menjawab.

Bukan aplikasi kedua. Shell ini **memuat aplikasi web yang sama** (`ALTAIR_APP_URL`), memakai
cookie sesi yang sama, dan tidak menyimpan salinan database. Semua data tetap di PostgreSQL
milikmu; memperbaiki web berarti memperbaiki desktop juga.

## Kenapa Electron, bukan Tauri

Rencana awal memakai Tauri 2 (binary lebih kecil, butuh WebView2). Yang menentukan di mesin ini:
**Tauri memerlukan Rust + MSVC build tools, dan keduanya belum terpasang** (`cargo`, `rustc`,
`cl.exe`, `vswhere` tidak ditemukan — diverifikasi). Electron hanya butuh Node, yang sudah ada.
Ukuran installer lebih besar (±80–100 MB) ditukar dengan waktu setup nol dan toolchain yang
sama dengan aplikasi web.

## Menjalankan

```bash
# dari akar repo
npm run dev                    # aplikasi web harus hidup dulu
npm run desktop:dev            # jendela Electron memuat http://localhost:3000
```

Menunjuk ke domain produksi:

```bash
ALTAIR_APP_URL=https://domainmu.vercel.app npm run desktop:dev
```

## Membangun installer

```bash
npm run icons          # dari SVG -> desktop/build/icon.png + icon.ico (sekali, atau saat ikon berubah)
npm run desktop:dist   # installer NSIS + versi portable di desktop/release/
npm run desktop:pack   # hanya folder unpacked, untuk uji cepat
```

Hasil ada di `desktop/release/` (di-ignore git). `electron-builder` mengunduh alat bantu
Windows pada build pertama; build berikutnya memakai cache.

## Uji cepat (tanpa melihat jendela)

```bash
npm run desktop:smoke
```

Perintah ini menjalankan Electron, menunggu `did-finish-load`, mencetak `SMOKE_OK <judul>`,
lalu keluar dengan kode 0. Cocok untuk CI dan untuk memastikan perubahan `main.js` tidak
merusak pemuatan. Bila server mati, hasilnya `SMOKE_FAIL` dengan kode keluar bukan nol.

## Keputusan keamanan

| Hal | Nilai | Alasan |
|---|---|---|
| `contextIsolation` | aktif | Renderer tidak bisa menyentuh Node |
| `nodeIntegration` | mati | Kode web tidak boleh punya akses filesystem |
| `sandbox` | aktif | Batas proses tambahan |
| `window.open` | ditolak | Semua tautan luar dibuka di browser default |
| Navigasi | hanya origin aplikasi | Mencegah jendela dibajak ke situs lain |
| Izin perangkat | hanya origin aplikasi | Kamera/notifikasi/mikrofon tidak bocor ke halaman lain |
| Menu bawaan | dihapus | Tidak ada menu File/Edit yang tidak dipakai |
| Instance | satu | Membuka exe lagi memfokuskan jendela yang sudah ada |

`preload.js` hanya mengekspos `window.altairDesktop = { isDesktop, platform }`. Tidak ada
jembatan IPC, tidak ada akses shell.

## Yang belum ada (fase 8 lanjutan)

- **Hotkey global** (`Alt+Space`) untuk memunculkan jendela dari aplikasi mana pun. Perlu
  `globalShortcut` + UI remap karena `Alt+Space` bentrok dengan PowerToys Run, dan karena
  hotkey global akan menelan `Alt+Space` yang sekarang dipakai command palette di web.
- **Notch always-on-top** (timer, lagu, task berikutnya) di jendela transparan tanpa bingkai.
- **Tray**, autostart, dan updater bertanda tangan.
- **Dikte ke aplikasi aktif**: rekam dari hotkey, transkripsi, tempel ke jendela fokus.
- **Pelacakan waktu aplikasi** untuk menegakkan batas sosial media.

Semua itu memakai jalur API web yang sama agar tetap satu sumber kebenaran.

## Yang tidak akan dilakukan di sini

- Menyimpan salinan database lokal atau sinkronisasi dua arah.
- Menjalankan scraper media (itu tugas `media-api`).
- Menjadi pengganti PWA di HP.
