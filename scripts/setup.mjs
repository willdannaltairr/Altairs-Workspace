#!/usr/bin/env node
/**
 * setup.mjs — menyiapkan .env.local untuk Altair's Workspace.
 *
 *   npm run setup                      # interaktif: minta password sekali
 *   npm run setup -- "passwordmu"      # non-interaktif
 *   npm run setup -- --rotate-password "baru"
 *
 * Sifatnya idempoten: rahasia yang sudah ada TIDAK ditimpa. Hanya kolom kosong
 * yang diisi. File ditulis dengan izin ketat (0600 di sistem yang mendukung).
 */
import { randomBytes, scrypt } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const ENV_PATH = ".env.local";
const EXAMPLE_PATH = ".env.example";

function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = randomBytes(32);
    const N = 2 ** 15;
    const r = 8;
    const p = 3;
    // maxmem harus eksplisit: 128 * N * r = 32 MiB, tepat di atas batas bawaan Node.
    scrypt(password, salt, 64, { N, r, p, maxmem: 96 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error);
      else
        // Pemisah ':' bukan '$': Next.js meng-expand '$' di .env.local dan akan
        // merusak hash tanpa pesan error (scrypt$32768$8$3$… → scrypt2768=…).
        resolve(
          `scrypt:${N}:${r}:${p}:${salt.toString("base64url")}:${key.toString("base64url")}`,
        );
    });
  });
}

function parseEnv(text) {
  const map = new Map();
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match) map.set(match[1], match[2]);
  }
  return map;
}

function serialize(map) {
  const lines = [];
  lines.push("# Dibuat oleh scripts/setup.mjs — jangan di-commit.");
  for (const [key, value] of map) {
    if (key === "__order__") continue;
    // Next.js meng-expand '$' pada nilai .env; escape agar nilai utuh.
    const safe = String(value ?? "").replace(/\$/g, "\\$");
    lines.push(`${key}=${safe}`);
  }
  return `${lines.join("\n")}\n`;
}

const args = process.argv.slice(2);
let rotate = false;
let passwordArg = null;

for (let i = 0; i < args.length; i += 1) {
  if (args[i] === "--rotate-password") {
    rotate = true;
    passwordArg = args[i + 1] ?? null;
    i += 1;
  } else if (!args[i].startsWith("--")) {
    passwordArg = args[i];
  }
}

const base = existsSync(ENV_PATH)
  ? readFileSync(ENV_PATH, "utf8")
  : existsSync(EXAMPLE_PATH)
    ? readFileSync(EXAMPLE_PATH, "utf8")
    : "";

const map = parseEnv(base);
const defaults = [
  ["NEXT_PUBLIC_APP_URL", "http://localhost:3000"],
  ["SUPABASE_URL", ""],
  ["SUPABASE_SERVICE_ROLE_KEY", ""],
  ["AUTH_SECRET", ""],
  ["APP_PASSWORD_HASH", ""],
  ["SETTINGS_ENCRYPTION_KEY", ""],
  ["CLOUDINARY_CLOUD_NAME", ""],
  ["CLOUDINARY_API_KEY", ""],
  ["CLOUDINARY_API_SECRET", ""],
  ["VAPID_PUBLIC_KEY", ""],
  ["VAPID_PRIVATE_KEY", ""],
  ["VAPID_SUBJECT", "mailto:kamu@email.com"],
  ["CRON_SECRET", ""],
  ["MEDIA_API_URL", ""],
  ["MEDIA_API_TOKEN", ""],
  ["TMDB_API_KEY", ""],
  ["GOOGLE_BOOKS_API_KEY", ""],
  ["SPOTIFY_CLIENT_ID", ""],
  ["SPOTIFY_CLIENT_SECRET", ""],
  ["AI_BASE_URL", ""],
  ["AI_API_KEY", ""],
  ["AI_MODEL", "gemini-2.5-flash"],
];

for (const [key, value] of defaults) {
  if (!map.has(key)) map.set(key, value);
}

if (!map.get("AUTH_SECRET")) {
  map.set("AUTH_SECRET", randomBytes(48).toString("base64url"));
}
if (!map.get("SETTINGS_ENCRYPTION_KEY")) {
  map.set("SETTINGS_ENCRYPTION_KEY", randomBytes(32).toString("base64"));
}
if (!map.get("CRON_SECRET")) {
  map.set("CRON_SECRET", randomBytes(24).toString("base64url"));
}
if (!map.get("MEDIA_API_TOKEN")) {
  map.set("MEDIA_API_TOKEN", randomBytes(24).toString("base64url"));
}

const needsPassword = rotate || !map.get("APP_PASSWORD_HASH") || Boolean(passwordArg);

if (needsPassword) {
  let password = passwordArg;

  if (!password) {
    const rl = createInterface({ input, output });
    password = await rl.question("Password untuk masuk ke Altair's Workspace: ");
    const again = await rl.question("Ulangi password: ");
    rl.close();

    if (!password || password !== again) {
      console.error("Password kosong atau tidak sama. Dibatalkan.");
      process.exit(1);
    }
  }

  if (password.length < 8) {
    console.error("Password minimal 8 karakter.");
    process.exit(1);
  }

  map.set("APP_PASSWORD_HASH", await hashPassword(password));
  console.log("APP_PASSWORD_HASH diperbarui.");
}

writeFileSync(ENV_PATH, serialize(map), { encoding: "utf8", mode: 0o600 });
try {
  chmodSync(ENV_PATH, 0o600);
} catch {
  // Windows tidak selalu mendukung chmod; mode 0600 tetap dicoba saat pembuatan.
}

const missing = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].filter(
  (key) => !map.get(key),
);

console.log(`\n${ENV_PATH} siap.`);
if (missing.length) {
  console.log(`Masih kosong (isi setelah project Supabase dibuat): ${missing.join(", ")}`);
}
console.log("\nJalankan SQL di supabase/migrations (0001→0017) lalu supabase/seed, kemudian:");
console.log("  npm run dev   → http://localhost:3000\n");
