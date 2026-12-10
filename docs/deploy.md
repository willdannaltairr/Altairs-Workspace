# Panduan deploy — Altair's Workspace

Status: kode selesai semua fase. Deploy adalah langkah pemilik (butuh akun
eksternal). Urutan yang disarankan: database → web → media-api → penjadwal →
push → mobile.

## 1. Database (Supabase, host Postgres saja)

1. Project Supabase → **Connect → Session pooler** (port 5432) → salin string,
   ganti placeholder password dengan password database.
2. `DATABASE_URL` diisi di `web/.env.local` (+ `?sslmode=require`).
3. Migrasi + seed: dari folder `web/` jalankan `npm run db:migrate`
   (melewati versi yang sudah tercatat; aman diulang).
4. Matikan Data API bila tersedia (*Database → Settings*) — aplikasi tidak memakainya.

## 2. Web (Vercel Hobby)

> **Jalur agent (disarankan):** pemilik cukup (1) buat akun vercel.com,
> (2) buat token di *Settings → Tokens*, (3) tulis `VERCEL_TOKEN=…` di
> `web/.env.local`. Setelah itu agent menjalankan `npm run deploy:vercel`
> dari `web/` — skrip menautkan project `altairs-workspace`, memasang semua
> env produksi dari `.env.local` (region `icn1` Seoul via `web/vercel.json`),
> lalu deploy produksi. Nilai token/env tidak pernah dicetak.
>
> Boleh bertahap: deploy kosong dulu (`node scripts/deploy-vercel.mjs --skip-env`),
> env dimasukkan agent belakangan, lalu deploy ulang final. Env Vercel hanya
> berlaku untuk deployment berikutnya — karena itu tahap terakhir selalu
> deploy ulang. Bila `NEXT_PUBLIC_APP_URL` lokal masih localhost, skrip
> otomatis deploy dua kali dan mengisi env itu dari URL produksi pertama.
>
> **Status produksi saat ini:** alias `https://altairs-workspace.vercel.app` Ready
> dan terbuka langsung. Deployment Protection SSO dimatikan
> (`npx vercel project protection disable altairs-workspace --sso`) agar HP/PWA/Electron
> tidak tertahan dinding login Vercel; gerbang utamanya tetap password aplikasi.
> Link `…-git-main-…` adalah deployment Error lama sebelum perbaikan — pakai alias produksi.

Cara manual (setara):
2. Environment Variables produksi (nilai dari `web/.env.local`):
   `DATABASE_URL`, `AUTH_SECRET`, `APP_PASSWORD_HASH`, `SETTINGS_ENCRYPTION_KEY`,
   `NEXT_PUBLIC_APP_URL` (domain Vercel), `CRON_SECRET`, `MEDIA_API_URL`,
   `MEDIA_API_TOKEN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`,
   `WIDGET_TOKEN`, dan B2 (`B2_KEY_ID`, `B2_APPLICATION_KEY`, `B2_BUCKET_NAME`,
   `B2_REGION`, `B2_ENDPOINT`). AI opsional: `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`.
3. Deploy. Buka `/api/health/db` (harus login dulu) — semua `checks` harus `true`.

## 3. Media API (Render)

1. New Web Service dari repo, root **`media-api/`** (ada `render.yaml` + Dockerfile).
2. Environment: `MEDIA_API_TOKEN` (sama dengan web), `APP_ORIGIN` (domain Vercel).
3. `MEDIA_API_URL` di web = URL service Render (`https://…….onrender.com`).
4. Tanpa ini, `/library` tetap tampil tetapi pencarian/media menjawab tidak terkonfigurasi.

## 4. Penjadwal eksternal (cron-job.org)

Gratis tanpa kartu kredit. Buat dua job:

| Job | Jadwal | Target |
|---|---|---|
| Snapshot + reminder | tiap menit *(plan gratis: sesuaikan interval terkecil)* | `POST https://<domain>/api/cron/dispatch` header `x-cron-secret: <CRON_SECRET>` |
| Keepalive | tiap 2 hari | `GET https://<domain>/api/keepalive?token=<CRON_SECRET>` |

Dispatch menjalankan: `refresh_daily_snapshot`, transaksi berulang jatuh tempo,
reminder jatuh tempo (+ Web Push).

## 5. Web Push (VAPID)

Sudah digenerate di `web/.env.local` (`VAPID_*`). Nilai yang sama wajib ada di
Vercel. Tanpa ini tombol "Aktifkan push" menjawab 503 dengan jujur.

## 6. Backblaze B2 (gambar & buku)

Bucket **private**. Application key sebaiknya dibatasi ke bucket itu saja dan
hanya izin *Files*. Kredensial hanya di server (Vercel env + `.env.local`).

## 7. Android (Capacitor, opsional)

PWA adalah jalur utama (Chrome → "Install app"). APK hanya untuk widget:

```powershell
cd mobile
$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:ALTAIR_APP_URL = "https://<domain-vercel>"
$env:WIDGET_TOKEN = "<sama dengan web/.env.local>"
npm install; npx cap sync android
cd android; .\gradlew.bat assembleDebug
# APK: app/build/outputs/apk/debug/app-debug.apk → sideload
```

Sebelum build rilis, ganti `server.url` di `mobile/capacitor.config.json`
ke domain Vercel (`cleartext: false` untuk https).

## 8. Desktop (Electron, opsional)

```powershell
# dari akar repo, web harus hidup / ALTAIR_APP_URL diarahkan ke Vercel
npm run desktop:dist   # installer NSIS + portable di desktop/release/
```

## Kata sandi aplikasi

Sudah terpasang sebagai hash scrypt. Ganti kapan pun:
`cd web && npm run setup -- --rotate-password "baru"` lalu perbarui env Vercel.
