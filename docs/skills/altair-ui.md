# Skill: UI dan taste Altair

Bacaan wajib sebelum menambah halaman atau komponen.

## Peta komponen

```
web/src/app/layout.tsx              font + skrip tema sebelum paint
web/src/app/globals.css             token, taste, tekstur, komponen dasar
web/src/app/(app)/layout.tsx        ThemeProvider + Sidebar + Topbar + MobileTabs
web/src/components/shell/           sidebar, topbar, mobile-tabs, command-palette, phase-placeholder
web/src/components/theme/           theme-provider (mode+taste), taste-fonts (lazy font)
web/src/components/dashboard/       widgets (LevelRing, BalanceRadar, Panel, Stat, ProgressBar)
```

## Aturan yang tidak dilanggar

1. **Server component default.** `"use client"` hanya untuk state, effect, event, atau API
   browser. Halaman data tetap server component yang memanggil `web/src/lib/db.ts`.
2. **Token, bukan hex.** Warna dari `var(--accent)`, `var(--surface)`, dst. Hex hanya di
   definisi token.
3. **Satu skala jarak**: 4/8/12/16/24/32. Gap di container, bukan margin anak.
4. **Target sentuh 44 px.** `.btn` sudah 44; tombol ikon minimal 38 dan diberi `aria-label`.
5. **Semua keadaan**: kosong, memuat, sebagian, error, penuh. Keadaan kosong menyebut langkah
   berikutnya.
6. **Motion**: 120–260 ms, `var(--ease-out)`, hanya `transform`/`opacity`, hormati
   `prefers-reduced-motion`.
7. **Jangan pakai emoji sebagai ikon.** Lucide, ketebalan 1,7.

## Menambah taste

Tiga tempat, semuanya harus konsisten:

1. `database/seed/0003_tastes.sql` — baris `tastes` dengan `tokens` jsonb.
2. `web/src/app/globals.css` — blok `[data-taste="slug"][data-mode="dark"]` dan `[data-mode="light"]`
   yang menetapkan semua token.
3. `web/src/lib/taste/presets.ts` — entri untuk kartu pratinjau di `/tastes` dan menu topbar.
4. Jika memakai font baru: tambahkan query di `web/src/components/theme/taste-fonts.tsx`.

Taste mengubah tampilan, bukan perilaku. Jangan mengubah struktur data berdasarkan taste.

## Menambah halaman

```
web/src/app/(app)/<rute>/page.tsx
```

- Ekspor `metadata = { title: "…" }`.
- Halaman yang membaca database: `export const dynamic = "force-dynamic"`.
- Jika fase belum dikerjakan, gunakan `<PhasePlaceholder title phase description bullets />` —
  jangan membuat halaman kosong tanpa penjelasan.
- Judul halaman memakai `<h1>`; panel memakai `<h2>`.
- Tautan internal memakai `next/link`.

## Data ke UI

- `getDashboard()` mengembalikan `unconfigured | error | ready`; selalu tangani ketiganya.
- Jangan memanggil database dari komponen client; data lewat server (`web/src/lib/db.ts`).
- Format uang: `formatIdr`; tanggal panjang: `formatDateLong` (zona `Asia/Jakarta`).

## Tema dan kedipan

- Cookie `altair-mode` dan `altair-taste` dibaca server di `(app)/layout.tsx`.
- Skrip kecil di `app/layout.tsx` menetapkan `data-mode`/`data-taste` sebelum paint.
- Jangan menambahkan `useEffect` yang membaca localStorage untuk tema; itu menyebabkan
  kedipan dan dilarang oleh aturan React 19 (`set-state-in-effect`).

## Verifikasi visual

1. `npm run dev`.
2. Screenshot 1440×900 dan 375×812.
3. Periksa: tidak ada horizontal scroll, topbar tidak menutupi konten, teks terpotong dengan
   ellipsis, kontras terbaca.
4. Coba dua taste dan dua mode.
5. Untuk alur (login, palette): gunakan `Interact`, bukan menebak.

## Larangan dari audit

- Jangan memanggil `Date.now()` di badan komponen — pindahkan ke server atau event handler.
- Jangan memanggil `setState` langsung di dalam `useEffect` untuk sinkronisasi awal.
- Jangan menaruh `LayoutProps<"/">` — tipe itu tidak selalu tersedia; pakai tipe eksplisit
  `{ children: React.ReactNode }`.
