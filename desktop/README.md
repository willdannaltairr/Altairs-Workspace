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

## Yang sudah ada (fase 8)

- **Tray** di baki sistem: buka aplikasi, quick capture, tampil/sembunyi notch,
  "Mulai saat login" (autostart), keluar.
- **Notch always-on-top**: jendela tanpa bingkai 520×132 di tengah atas layar
  memuat `/today` (di sanalah notch bar web — timer, task berikutnya — tampil).
  Buka/tutup dari tray atau hotkey.
- **Hotkey global `Alt+Space`** (`globalShortcut`): membuka notch dari aplikasi
  mana pun, memfokuskan jendela utama, dan mengirim event yang membuka modal
  quick-capture di web. Bila bentrok (mis. PowerToys Run), hotkey gagal-daftar
  dengan peringatan di konsol — Alt+Space di dalam jendela tetap jalan.
- **Updater**: `electron-updater` memeriksa feed yang disetel di
  `electron-builder.yml` (`publish`) pada build terpasang; unduh di latar lalu
  pasang saat aplikasi keluar. Tanpa feed yang valid, tidak terjadi apa-apa.

## Yang belum ada / batas jujur

- **Dikte ke aplikasi aktif**: hotkey global `Ctrl+Alt+D` membuka panel dikte
  (`/dictation`); hasil bicara disalin ke clipboard dari main process
  (jembatan `altairDesktop.sendDictationResult`) lalu ditempel manual dengan
  `Ctrl+V` di aplikasi tujuan. Pengetikan otomatis (synthetic keystroke) tidak
  dipakai agar tidak butuh modul native/injektor input.
- **Pelacakan waktu aplikasi**: main process mengambil sampel jendela
  terdepan tiap 15 detik (PowerShell + user32), mengakumulasi durasi per
  aplikasi per hari di `userData/app-usage.json` (tidak pernah dikirim ke
  server), dan menampilkannya sebagai submenu tray "Waktu aplikasi hari ini".
  Aplikasi Altair sendiri dikecualikan.
- **OpenJarvis** (runtime Python + Ollama lokal) hanya companion opsional dan
  tidak berjalan di Vercel; tidak dibundel ke shell ini.
- Notch adalah jendela biasa (bukan transparan penuh): isinya halaman `/today`
  yang memang menampilkan notch bar web di puncaknya.

## Yang tidak akan dilakukan di sini

- Menyimpan salinan database lokal atau sinkronisasi dua arah.
- Menjalankan scraper media (itu tugas `media-api`).
- Menjadi pengganti PWA di HP.
