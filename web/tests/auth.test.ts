import assert from "node:assert/strict";
import { randomBytes, scryptSync } from "node:crypto";
import { test } from "node:test";
import { parseHash, verifyPassword } from "../src/lib/auth/password.ts";

const PASSWORD = "altair-dev-2026";

function makeHash(password: string, separator: "$" | "=" | ":") {
  const salt = randomBytes(32);
  const N = 2 ** 14; // cukup untuk tes; produksi memakai 2^15
  const r = 8;
  const p = 1;
  const key = scryptSync(password, salt, 64, { N, r, p, maxmem: 64 * 1024 * 1024 });
  return `scrypt${separator}${N}${separator}${r}${separator}${p}${separator}${salt.toString(
    "base64url",
  )}${separator}${key.toString("base64url")}`;
}

test("hash format baru (:) menerima password benar dan menolak yang salah", async () => {
  const stored = makeHash(PASSWORD, ":");
  assert.equal(await verifyPassword(PASSWORD, stored), true);
  assert.equal(await verifyPassword("password-lain", stored), false);
});

test("hash format lama ($) tetap diterima bila utuh", async () => {
  const stored = makeHash(PASSWORD, "$");
  assert.equal(await verifyPassword(PASSWORD, stored), true);
});

test("hash yang rusak karena dotenv expansion ditolak, bukan lolos", async () => {
  // Inilah bug nyata: Next.js meng-expand '$' sehingga
  // scrypt$32768$8$3$… terbaca scrypt2768=…
  const mangled = "scrypt2768=+bK0rUs/k+CA=";
  assert.equal(parseHash(mangled), null, "hash rusak tidak boleh lolos parsing");
  assert.equal(await verifyPassword(PASSWORD, mangled), false, "hash rusak harus ditolak");
});

test("parseHash menolak parameter di luar batas", () => {
  const salt = randomBytes(32).toString("base64url");
  const hash = randomBytes(64).toString("base64url");

  assert.equal(parseHash(`scrypt:${2 ** 20}:8:3:${salt}:${hash}`), null, "N terlalu besar");
  assert.equal(parseHash(`scrypt:${2 ** 10}:8:3:${salt}:${hash}`), null, "N terlalu kecil");
  assert.equal(parseHash(`scrypt:32768:99:3:${salt}:${hash}`), null, "r terlalu besar");
  assert.equal(parseHash(`scrypt:32768:8:9:${salt}:${hash}`), null, "p terlalu besar");
  assert.equal(parseHash(`argon2:32768:8:3:${salt}:${hash}`), null, "algoritma lain");
  assert.equal(parseHash(`scrypt:32768:8:3:pendek:${hash}`), null, "salt pendek");
  assert.equal(parseHash(""), null, "kosong");
});

test("format baru tidak mengandung '$' agar aman di .env.local", () => {
  const stored = makeHash(PASSWORD, ":");
  assert.equal(stored.includes("$"), false);
});
