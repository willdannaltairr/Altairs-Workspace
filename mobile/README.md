# Mobile (fase 8)

Aplikasi HP memakai **PWA lebih dulu** (fase 7), lalu **Capacitor** untuk Android (fase 8).
Tidak ada aplikasi kedua yang ditulis ulang.

## Mengapa bukan React Native / Flutter

Aplikasi ini satu untuk satu orang, dan seluruh UI sudah ada sebagai web. Menulis ulang di
React Native berarti dua basis kode, dua perbaikan untuk setiap bug, dan dua rilis. Capacitor
membungkus web yang sudah online, lalu menambahkan native hanya untuk hal yang benar-benar
butuh native: widget dan notifikasi lokal.

## PWA (fase 7)

- `public/manifest.webmanifest` sudah ada (nama, ikon, `display: standalone`).
- Service worker ditulis manual (bukan Serwist) agar kompatibel dengan Turbopack Next 16.
- Android: Chrome → "Install app". iOS: Safari → Share → "Add to Home Screen".
- Push di iOS hanya bekerja untuk PWA yang sudah ditambahkan ke Home Screen (iOS 16.4+),
  dan izin harus diminta dari tombol, bukan otomatis.

## Capacitor (fase 8)

```
mobile/
├─ capacitor.config.ts     # server.url = https://<domain> (memuat web online)
├─ android/                # dibuat oleh `npx cap add android`
│  └─ app/src/main/java/.../widget/
│     ├─ TodayWidget.kt    # Jetpack Glance
│     └─ HabitWidget.kt
└─ README.md
```

Langkah saat fase dimulai:

1. `npm i @capacitor/core @capacitor/android @capacitor/local-notifications`
2. `npx cap init "Altair's Workspace" app.altair.workspace --web-dir=../public`
3. `npx cap add android`
4. Isi `server.url` dengan domain Vercel agar update web langsung terasa tanpa merilis APK.
5. Widget Glance membaca endpoint ringkasan bertanda tangan perangkat.
6. Build APK debug, sideload — tanpa Play Store.

Prasyarat yang belum ada di mesin ini: Android Studio, JDK 17+, Android SDK.

## Batas yang jujur

- Widget iOS butuh WidgetKit + Xcode + macOS. Di Windows ini tidak mungkin; iPhone memakai PWA
  + push.
- Capacitor yang memuat web online tetap butuh internet; mode offline penuh hanya untuk halaman
  yang di-cache service worker.
- Widget Android memperbarui data secara berkala (minimum ~30 menit oleh sistem), bukan realtime.
