import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import {
  deleteObject,
  isStorageConfigured,
  safeKey,
  signedUrl,
  uploadImage,
} from "../src/lib/storage";

test("safeKey menolak key yang bisa keluar dari prefiks", () => {
  assert.equal(safeKey("img/abc.webp"), "img/abc.webp");
  assert.equal(safeKey("img/abc-thumb.webp"), "img/abc-thumb.webp");

  const rejected = [
    "",
    "/img/a.webp",
    "../a.webp",
    "img/../a.webp",
    "img\\a.webp",
    "img/a b.webp",
    "img/<a>.webp",
    // Di luar prefiks aplikasi ini: key sah di bucket bukan berarti boleh dibaca.
    "backup/db.sql",
    "img/sub/abc-thumb.webp",
    "img/",
    "x".repeat(600),
  ];
  for (const key of rejected) {
    assert.equal(safeKey(key), null, `harus ditolak: ${key.slice(0, 40)}`);
  }
});

test("uploadImage menolak mime yang bukan gambar", async () => {
  await assert.rejects(() => uploadImage(Buffer.from("bukan gambar"), "text/plain"), /Format tidak didukung/);
});

test("uploadImage menolak berkas kosong", async () => {
  await assert.rejects(() => uploadImage(Buffer.alloc(0), "image/png"), /Berkas kosong/);
});

test("round-trip unggah, baca, dan hapus gambar di bucket B2", async (t) => {
  if (!isStorageConfigured()) {
    // `npm test` tidak memuat .env.local, jadi uji ini memang dilewati di sana.
    // Gerbang sungguhannya `npm run storage:check`, yang memuat .env.local dan
    // WAJIB hijau sebelum melapor bahwa storage berfungsi.
    t.skip("B2_* kosong — jalankan `npm run storage:check` yang memuat .env.local.");
    return;
  }

  const input = await sharp({
    create: { width: 8, height: 8, channels: 3, background: "#c0ffee" },
  })
    .png()
    .toBuffer();

  const uploaded = await uploadImage(input, "image/png");

  try {
    assert.match(uploaded.key, /^img\/[0-9a-f-]{36}\.webp$/);
    assert.match(uploaded.thumbKey, /^img\/[0-9a-f-]{36}-thumb\.webp$/);
    assert.equal(uploaded.width, 8);
    assert.equal(uploaded.height, 8);
    assert.ok(uploaded.bytes > 0);

    const res = await fetch(await signedUrl(uploaded.key));
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "image/webp");

    const body = Buffer.from(await res.arrayBuffer());
    assert.equal(body.subarray(0, 4).toString("ascii"), "RIFF");
    assert.equal(body.subarray(8, 12).toString("ascii"), "WEBP");
    assert.ok(body.byteLength > 0);

    const thumbRes = await fetch(await signedUrl(uploaded.thumbKey));
    assert.equal(thumbRes.status, 200);
    assert.equal(thumbRes.headers.get("content-type"), "image/webp");
  } finally {
    await deleteObject(uploaded.key);
    await deleteObject(uploaded.thumbKey);
  }

  const gone = await fetch(await signedUrl(uploaded.key));
  assert.equal(gone.status, 404, "objek harus hilang setelah deleteObject");
});
