# Desktop companion (fase 8)

Belum dibangun. Folder ini disiapkan agar struktur akhirnya jelas sejak awal.

## Rencana

Aplikasi **Tauri 2** untuk Windows yang memuat aplikasi web yang sama (online), lalu menambahkan
kemampuan yang tidak dimiliki browser:

| Kemampuan | Detail |
|---|---|
| Notch always-on-top | Window tanpa bingkai, transparan, di tengah atas; timer fokus, lagu, task berikutnya |
| Hotkey global | `Alt+Space` membuka notch/palette. **Bentrok** dengan PowerToys Run → wajib ada UI remap |
| Dikte ke aplikasi aktif | Rekam dari hotkey, transkripsi, lalu tempel ke jendela yang sedang fokus |
| Tray + autostart | Mulai bersama Windows, bisa dimatikan |
| Widget mini | Selalu di atas, ala Rainmeter, membaca endpoint ringkasan |
| Pelacakan waktu aplikasi | Untuk menegakkan batas sosial media 1 jam/hari |
| Updater | Tauri updater dengan tanda tangan |

## Prasyarat saat fase ini dimulai

- `rustup` + toolchain MSVC (belum terpasang di mesin ini).
- WebView2 (sudah ada di Windows 11).
- Aplikasi web sudah online (Vercel) — companion tidak menggantikan web, hanya melengkapinya.

## Struktur yang direncanakan

```
desktop/
├─ src-tauri/
│  ├─ Cargo.toml
│  ├─ tauri.conf.json        # window: label "notch", alwaysOnTop, decorations false
│  └─ src/
│     ├─ main.rs
│     ├─ notch.rs            # show/hide, posisi, ukuran per monitor
│     ├─ shortcuts.rs        # register + remap
│     ├─ dictation.rs        # rekam, kirim ke /api/ai/transcribe, tempel
│     └─ activity.rs         # foreground window sampling
├─ src/                      # UI notch (HTML/CSS/JS ringan, bukan Next.js)
└─ package.json
```

## Keputusan awal

- Notch **tidak** memuat seluruh Next.js; ia halaman HTML kecil yang memanggil API ringkasan.
  Alasannya: window selalu terbuka, tidak boleh memakan RAM seperti tab penuh.
- Autentikasi memakai cookie sesi yang sama; companion membuka login sekali di window tersendiri.
- Semua aksi tetap lewat API web agar satu sumber kebenaran.

## Yang tidak akan dilakukan di sini

- Menyimpan salinan database lokal (tidak ada sinkronisasi dua arah).
- Menjalankan scraper media (itu tugas `media-api`).
- Menjadi pengganti PWA di HP.
