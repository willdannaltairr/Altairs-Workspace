#!/usr/bin/env node
/**
 * make-icons.mjs — menghasilkan ikon aplikasi dari public/icon.svg.
 *
 * Sumber kebenaran ikon adalah satu SVG. Skrip ini merender PNG pada beberapa
 * ukuran, lalu merakit .ico multi-ukuran (format container sederhana berisi
 * PNG) agar Windows menampilkan ikon tajam di taskbar, Start, dan Explorer.
 *
 *   npm run icons
 *
 * Output: desktop/build/icon.png (512) dan desktop/build/icon.ico.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const SVG = path.join(ROOT, "public", "icon.svg");
// Ikon milik shell desktop, yang berada satu tingkat di atas web/.
const OUT = path.join(ROOT, "..", "desktop", "build");
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];

/**
 * Merakit ICO dari daftar PNG.
 * Struktur: ICONDIR (6 byte) + ICONDIRENTRY (16 byte) per gambar + data PNG.
 * Lebar/tinggi 256 ditulis sebagai 0 sesuai spesifikasi.
 */
function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);

  const entries = [];
  let offset = 6 + images.length * 16;

  for (const { size, data } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2); // color count
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bit count
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += data.length;
  }

  return Buffer.concat([header, ...entries, ...images.map((image) => image.data)]);
}

/** Membaca kembali header ICO yang baru dibuat — verifikasi, bukan asumsi. */
function inspectIco(buffer) {
  const count = buffer.readUInt16LE(4);
  const sizes = [];
  for (let index = 0; index < count; index += 1) {
    const base = 6 + index * 16;
    const width = buffer.readUInt8(base);
    const bytes = buffer.readUInt32LE(base + 8);
    const offset = buffer.readUInt32LE(base + 12);
    const isPng = buffer.subarray(offset, offset + 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    if (!isPng || offset + bytes > buffer.length) {
      throw new Error(`Entri ICO rusak pada indeks ${index}`);
    }
    sizes.push(width === 0 ? 256 : width);
  }
  return sizes;
}

const svg = await readFile(SVG);
await mkdir(OUT, { recursive: true });

// PNG besar untuk Linux/macOS dan untuk builder.
await sharp(svg, { density: 512 })
  .resize(512, 512, { fit: "contain", background: { r: 11, g: 11, b: 12, alpha: 1 } })
  .png()
  .toFile(path.join(OUT, "icon.png"));

const images = [];
for (const size of ICO_SIZES) {
  const data = await sharp(svg, { density: 512 })
    .resize(size, size, { fit: "contain", background: { r: 11, g: 11, b: 12, alpha: 1 } })
    .png()
    .toBuffer();
  images.push({ size, data });
}

const ico = buildIco(images);
const sizes = inspectIco(ico);
await writeFile(path.join(OUT, "icon.ico"), ico);

console.log(`icon.png  512x512`);
console.log(`icon.ico  ${sizes.join(", ")} px (${ico.length} byte)`);
