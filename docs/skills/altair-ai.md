# Skill: Jarvis dan AI Altair

Bacaan wajib sebelum menyentuh `/jarvis`, route AI, atau tabel `ai_*`.

## Prinsip

1. **Satu pengguna, satu key.** Key AI tidak pernah masuk repo, tidak pernah dikirim ke browser,
   dan disimpan terenkripsi di `app_settings.ai_api_key_enc`.
2. **Endpoint OpenAI-compatible.** `ai_base_url` + `ai_model` dapat diarahkan ke Gemini,
   OpenRouter, OpenAI, atau gateway lokal. Jangan mengunci ke satu vendor di kode.
3. **Alat mengubah data, bukan sekadar menjawab.** Setiap tool harus idempoten atau meminta
   konfirmasi untuk aksi destruktif.
4. **Konteks ringkas.** Kirim ringkasan harian (dashboard), bukan seluruh isi database.
5. **Audit.** Setiap pemanggilan tool dicatat di `ai_tool_runs` (nama, argumen, hasil, ok).

## Enkripsi key

- `SETTINGS_ENCRYPTION_KEY` = 32 byte base64 (AES-256-GCM).
- Format simpan: `iv.tag.ciphertext` (base64url).
- Fungsi bantu di `web/src/lib/crypto.ts` (dibuat di Fase 6).
- Jangan pernah mengembalikan key ke client; Settings hanya menampilkan "terisi/kosong".
- Mengganti `SETTINGS_ENCRYPTION_KEY` membuat key lama tidak terbaca; minta pengguna mengisi ulang.

## Tool yang direncanakan

| Tool | Efek | Idempoten |
|---|---|---|
| `create_task(title, due?)` | insert task | tidak (buat baru) |
| `complete_habit(name, date?)` | panggil `toggle_habit` | ya, per hari |
| `log_expense(amount, category)` | insert transaksi | tidak; minta konfirmasi bila > 500.000 |
| `search_notes(query)` | `search_notes` RPC | ya |
| `create_note(title, body)` | insert catatan | tidak |
| `summarize_day(date)` | baca `dashboard_summary` | ya |
| `start_focus(minutes)` | buat `focus_sessions` | tidak |

Aturan: tool yang menulis harus divalidasi dengan zod, memakai tanggal lokal profil, dan
mengembalikan ringkasan yang bisa ditampilkan ke pengguna.

## Prompt

- System prompt memuat: identitas singkat, zona waktu, tujuh domain, dan aturan "jangan
  mengarang data; jika tidak ada, katakan tidak ada".
- Konteks hari ini: `dashboard_summary` yang sudah diringkas (habit, task, batas, level).
- Riwayat: 20 pesan terakhir; sisanya diringkas ke `ai_memories`.
- Memori: fakta/preferensi dengan `importance` 1–5; bisa dihapus pengguna.

## Suara

- STT: Web Speech API untuk cepat dan gratis; fallback server untuk campuran Indonesia–Inggris.
- Chunk audio maksimal 60 detik; kirim `mimeType` yang benar.
- TTS: `SpeechSynthesis` default; opsi kualitas lebih tinggi lewat API bila key tersedia.
- Push-to-talk (`Alt+Space` saat tab aktif), bukan wake word.

## Biaya

- Ringkas konteks; jangan mengirim seluruh catatan.
- Batasi `max_tokens`; hentikan streaming saat pengguna menutup panel.
- Tampilkan pemakaian bulan ini di Settings (dari `tokens_in`/`tokens_out`), bukan hanya tagihan.

## OpenJarvis

Proyek GitHub populer `open-jarvis/OpenJarvis` adalah runtime lokal (Python + Ollama) untuk agen
pribadi, bukan komponen web. Jika pengguna ingin mencobanya:

- Jalankan di mesin sendiri, bukan di Vercel.
- Ia mengekspos API lokal; aplikasi bisa memanggilnya sebagai `ai_base_url` bila kompatibel.
- Jangan menambahkan dependensi Python ke repo web.
