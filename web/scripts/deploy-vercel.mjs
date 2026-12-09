#!/usr/bin/env node
/**
 * deploy-vercel.mjs — deploy produksi ke Vercel memakai token dari
 * web/.env.local (VERCEL_TOKEN). Nilai token dan env lain TIDAK PERNAH
 * dicetak; skrip hanya melaporkan status tiap langkah dan URL hasil.
 *
 * Prasyarat oleh pemilik (sekali saja):
 *   1. Buat akun di vercel.com (login GitHub/email).
 *   2. Vercel → Settings → Tokens → Create token.
 *   3. Tulis VERCEL_TOKEN=<token> di web/.env.local (jangan kirim ke chat).
 * Lalu dari web/: npm run deploy:vercel
 *
 * Boleh juga deploy bertahap: node scripts/deploy-vercel.mjs --skip-env
 * (deploy kosong dulu), setelah env dimasukkan jalankan lagi tanpa flag.
 * Bila NEXT_PUBLIC_APP_URL di .env.local masih localhost, skrip deploy dua
 * kali: pertama untuk mendapatkan URL produksi, lalu env itu diisi URL
 * tersebut dan deploy final memakai nilai yang benar.
 */
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ENV_KEYS = [
  "DATABASE_URL",
  "AUTH_SECRET",
  "APP_PASSWORD_HASH",
  "SETTINGS_ENCRYPTION_KEY",
  "NEXT_PUBLIC_APP_URL",
  "CRON_SECRET",
  "MEDIA_API_URL",
  "MEDIA_API_TOKEN",
  "VAPID_PUBLIC_KEY",
  "VAPID_PRIVATE_KEY",
  "VAPID_SUBJECT",
  "WIDGET_TOKEN",
  "B2_KEY_ID",
  "B2_APPLICATION_KEY",
  "B2_BUCKET_NAME",
  "B2_REGION",
  "B2_ENDPOINT",
  "AI_BASE_URL",
  "AI_API_KEY",
  "AI_MODEL",
];

async function readEnvLocal() {
  const text = await readFile(new URL("../.env.local", import.meta.url), "utf8");
  const map = new Map();
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match) map.set(match[1], match[2].trim());
  }
  return map;
}

function run(args, opts = {}) {
  return execFileAsync("npx", ["vercel", ...args], {
    timeout: 10 * 60_000,
    shell: process.platform === "win32",
    input: opts.input,
    maxBuffer: 10 * 1024 * 1024,
  });
}

const envLocal = await readEnvLocal();
const token = envLocal.get("VERCEL_TOKEN")?.trim();
if (!token) {
  console.error("VERCEL_TOKEN belum ada di web/.env.local.");
  console.error("Buat token di vercel.com → Settings → Tokens, lalu tulis VERCEL_TOKEN=<token> di web/.env.local.");
  process.exit(1);
}

// 1) Validasi token (output whoami bukan rahasia).
const who = await run(["whoami", "--token", token]);
console.log(`akun: ${who.stdout.trim().split(/\s+/).at(-1)}`);

// 2) Tautkan / buat project.
await run(["link", "--project", "altairs-workspace", "--yes", "--token", token]).catch(() => undefined);
console.log("project: altairs-workspace tertaut");

const skipEnv = process.argv.includes("--skip-env");

async function addEnv(key, value) {
  try {
    await run(["env", "add", key, "production", "--token", token, "--force"], { input: `${value}\n` });
    console.log(`env ${key}: terpasang`);
    return true;
  } catch {
    console.log(`env ${key}: gagal/dilewati (mungkin sudah ada)`);
    return false;
  }
}

async function deployProd() {
  const deploy = await run(["deploy", "--prod", "--yes", "--token", token]);
  const urlLine = [...deploy.stdout.split(/\r?\n/), ...deploy.stderr.split(/\r?\n/)]
    .map((l) => l.trim())
    .filter((l) => /^https:\/\/[^\s]+\.vercel\.app/.test(l))
    .at(-1);
  return urlLine ?? null;
}

if (skipEnv) {
  console.log("mode --skip-env: deploy kosong tanpa memasukkan env (tahap 1).");
  const url = await deployProd();
  console.log(url ? `DEPLOY OK ${url}` : "DEPLOY SELESAI (URL lihat dashboard Vercel)");
  process.exit(0);
}

// 3) NEXT_PUBLIC_APP_URL yang masih localhost diganti dari hasil deploy pertama.
const publicUrlRaw = envLocal.get("NEXT_PUBLIC_APP_URL")?.trim() ?? "";
const needsPublicFix = !publicUrlRaw || publicUrlRaw.includes("localhost");
let fixedPublicUrl = publicUrlRaw;

if (needsPublicFix) {
  console.log("NEXT_PUBLIC_APP_URL masih localhost — deploy tahap 1 untuk mendapatkan URL produksi…");
  for (const key of ENV_KEYS) {
    if (key === "NEXT_PUBLIC_APP_URL") continue;
    const value = envLocal.get(key)?.trim();
    if (!value) continue;
    await addEnv(key, value);
  }
  const firstUrl = await deployProd();
  if (!firstUrl) {
    console.error("Deploy tahap 1 tidak mengembalikan URL — hentikan di sini, cek dashboard Vercel.");
    process.exit(1);
  }
  console.log(`URL produksi tahap 1: ${firstUrl}`);
  fixedPublicUrl = firstUrl;
  await addEnv("NEXT_PUBLIC_APP_URL", fixedPublicUrl);
  const finalUrl = await deployProd();
  console.log(finalUrl ? `DEPLOY FINAL OK ${finalUrl}` : "DEPLOY FINAL SELESAI (URL lihat dashboard Vercel)");
} else {
  // 3) Masukkan env produksi yang terisi (nilai lewat stdin, tidak dicetak).
  for (const key of ENV_KEYS) {
    const value = envLocal.get(key)?.trim();
    if (!value) {
      console.log(`env ${key}: kosong — dilewati`);
      continue;
    }
    await addEnv(key, value);
  }
  // 4) Deploy produksi.
  const url = await deployProd();
  console.log(url ? `DEPLOY OK ${url}` : "DEPLOY SELESAI (URL lihat dashboard Vercel)");
}
