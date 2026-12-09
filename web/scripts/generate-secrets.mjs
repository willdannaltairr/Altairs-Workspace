#!/usr/bin/env node
/**
 * generate-secrets.mjs — membuat rahasia untuk .env.local.
 *
 *   node scripts/generate-secrets.mjs            # AUTH_SECRET + encryption key
 *   node scripts/generate-secrets.mjs --vapid    # + pasangan VAPID untuk Web Push
 *   node scripts/generate-secrets.mjs --json     # keluaran JSON (untuk skrip lain)
 */
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const wantVapid = process.argv.includes("--vapid");
const wantJson = process.argv.includes("--json");

const authSecret = randomBytes(48).toString("base64url");
const encryptionKey = randomBytes(32).toString("base64");

let vapid = null;
if (wantVapid) {
  try {
    const webpush = require("web-push");
    vapid = webpush.generateVAPIDKeys();
  } catch {
    console.error("Paket `web-push` belum terpasang. Jalankan: npm install");
    process.exit(1);
  }
}

const result = {
  AUTH_SECRET: authSecret,
  SETTINGS_ENCRYPTION_KEY: encryptionKey,
  ...(vapid ? { VAPID_PUBLIC_KEY: vapid.publicKey, VAPID_PRIVATE_KEY: vapid.privateKey } : {}),
};

if (wantJson) {
  console.log(JSON.stringify(result, null, 2));
} else {
  for (const [key, value] of Object.entries(result)) {
    console.log(`${key}=${value}`);
  }
  if (vapid) {
    console.log("\nSimpan VAPID_PUBLIC_KEY juga di klien (sudah dibaca lewat route /api/push/key).");
  }
}
