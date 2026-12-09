# Mobile (fase 8)

Aplikasi HP memakai **PWA lebih dulu** (fase 7), lalu **Capacitor** untuk Android (fase 8).
Tidak ada aplikasi kedua yang ditulis ulang.

## Status di repo ini

- `capacitor.config.json` — `server.url` menunjuk web online (default
  `http://localhost:3000` untuk pengembangan; **ganti ke domain Vercel kamu**
  sebelum build rilis, dan matikan cleartext untuk https).
- `android/` — proyek Capacitor hasil `cap add android` (app id
  `app.altair.workspace`), plugin **LocalNotifications** terpasang.
- **Widget home screen** (`AltairWidgetProvider`, RemoteViews): menampilkan
  ringkasan hari ini (habit selesai/total, task terbuka, task berikutnya) dari
  endpoint bertoken `GET /api/widget/today`, dengan tombol centang habit
  pertama yang belum selesai (`POST /api/widget/toggle-habit`). Token dibakar
  ke APK lewat env build `WIDGET_TOKEN` (BuildConfig) — atur juga
  `WIDGET_TOKEN` yang sama di `web/.env.local` dan `ALTAIR_APP_URL`.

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
├─ capacitor.config.json   # server.url = https://<domain> (memuat web online)
├─ android/                # dibuat oleh `npx cap add android`
│  └─ app/src/main/java/app/altair/workspace/widget/
│     └─ AltairWidgetProvider.kt   # AppWidgetProvider + RemoteViews
└─ README.md
```

Langkah saat fase dimulai:

1. ~~`npm i @capacitor/core @capacitor/android @capacitor/local-notifications`~~ ✅
2. ~~`npx cap init "Altair's Workspace" app.altair.workspace --web-dir=www`~~ ✅ (config JSON; config TS ditolak CLI tanpa TS)
3. ~~`npx cap add android`~~ ✅
4. Isi `server.url` dengan domain Vercel agar update web langsung terasa tanpa merilis APK. ⬜ (tugas pemilik saat deploy)
5. Widget membaca endpoint widget bertoken ✅ (RemoteViews, ter-compile ke APK; migrasi ke Glance menyusul bila sempat)
6. Build APK debug, sideload — tanpa Play Store. ✅ TERBUKTI 2026-12-09:
   `assembleDebug` sukses dengan Temurin JDK 21 (winget) — APK di
   `android/app/build/outputs/apk/debug/app-debug.apk`.

Prasyarat build di mesin ini: JDK 25 bawaan **terlalu baru** untuk Gradle 8.11.1
template Capacitor (`Unsupported class file major version 69`). Build memakai
JDK 21:

```powershell
$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21..."   # sesuaikan hasil winget
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:ALTAIR_APP_URL = "https://domainmu.vercel.app"
$env:WIDGET_TOKEN = "<token-sama-dengan-web/.env.local>"
cd android; .\gradlew.bat assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

## Batas yang jujur

- Widget iOS butuh WidgetKit + Xcode + macOS. Di Windows ini tidak mungkin; iPhone memakai PWA
  + push.
- Capacitor yang memuat web online tetap butuh internet; mode offline penuh hanya untuk halaman
  yang di-cache service worker.
- Widget Android memperbarui data secara berkala (minimum ~30 menit oleh sistem), bukan realtime.
