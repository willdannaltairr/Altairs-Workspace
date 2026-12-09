import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { encryptSecret, decryptSecret, isEncryptionConfigured } from "../src/lib/crypto";

process.env.SETTINGS_ENCRYPTION_KEY = "test-key-for-unit-tests-only-0123456789";

describe("crypto (AES-256-GCM)", () => {
  it("round-trip mengembalikan plaintext asli", () => {
    const enc = encryptSecret("rahasia-uji");
    assert.notEqual(enc, "rahasia-uji");
    assert.equal(decryptSecret(enc), "rahasia-uji");
  });

  it("dua enkripsi plaintext sama menghasilkan ciphertext berbeda (IV acak)", () => {
    assert.notEqual(encryptSecret("sama"), encryptSecret("sama"));
  });

  it("ciphertext rusak ditolak", () => {
    assert.throws(() => decryptSecret("v1.bogus.bogus.bogus"));
  });

  it("format salah ditolak", () => {
    assert.throws(() => decryptSecret("bukan-format"));
  });

  it("kunci terdeteksi terkonfigurasi", () => {
    assert.equal(isEncryptionConfigured(), true);
  });
});
