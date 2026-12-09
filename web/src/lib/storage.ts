import { randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import sharp from "sharp";

/**
 * Penyimpanan aset di Backblaze B2 (S3-compatible), server-only.
 *
 * Bucket bersifat privat: tidak ada objek yang bisa dibuka tanpa tanda tangan.
 * Browser tidak pernah memegang kredensial — ia meminta `/api/storage/file`,
 * lalu route itu mengalihkan ke URL bertanda tangan berumur pendek.
 */

/** Batas satu berkas. Diperiksa dua kali: header Content-Length dan panjang asli. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/** Umur tautan bertanda tangan. Cukup untuk satu kali buka, terlalu pendek untuk dibagikan. */
const SIGNED_URL_SECONDS = 300;

const IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

/** Kesalahan yang boleh diteruskan ke klien apa adanya (pesan sudah ramah pengguna). */
export class StorageError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "StorageError";
    this.status = status;
  }
}

type StorageConfig = {
  keyId: string;
  applicationKey: string;
  bucket: string;
  region: string;
  endpoint: string;
};

function config(): StorageConfig | null {
  const keyId = process.env.B2_KEY_ID?.trim();
  const applicationKey = process.env.B2_APPLICATION_KEY?.trim();
  const bucket = process.env.B2_BUCKET_NAME?.trim();
  const region = process.env.B2_REGION?.trim();
  const endpoint = process.env.B2_ENDPOINT?.trim();

  if (!keyId || !applicationKey || !bucket || !region || !endpoint) return null;
  return { keyId, applicationKey, bucket, region, endpoint };
}

export function isStorageConfigured(): boolean {
  return config() !== null;
}

let cachedClient: S3Client | null = null;
let cachedFingerprint = "";

function client(): S3Client {
  const current = config();
  if (!current) {
    throw new StorageError("Storage belum dikonfigurasi (kunci B2_* kosong).", 503);
  }

  // Cache modul, tapi dibuang bila konfigurasi berubah (mis. setelah rotasi kunci).
  const fingerprint = `${current.endpoint}|${current.region}|${current.bucket}|${current.keyId}`;
  if (cachedClient && cachedFingerprint === fingerprint) return cachedClient;

  cachedClient = new S3Client({
    region: current.region,
    endpoint: current.endpoint,
    // B2 hanya mendukung path-style; virtual-host (bucket.endpoint) gagal TLS di Vercel.
    forcePathStyle: true,
    credentials: {
      accessKeyId: current.keyId,
      secretAccessKey: current.applicationKey,
    },
    // SDK v3 terbaru menambahkan checksum fleksibel secara default; B2 menolaknya.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  cachedFingerprint = fingerprint;
  return cachedClient;
}

/**
 * Menolak key yang bisa keluar dari prefiks yang diizinkan.
 *
 * Key berasal dari query string, jadi tanpa pemeriksaan ini siapa pun yang
 * punya sesi bisa membaca objek lain di bucket yang sama. Prefiks dibatasi
 * pada yang memang ditulis aplikasi ini: `img/` (gambar + thumbnail).
 */
export function safeKey(key: string): string | null {
  if (!key || key.length > 512) return null;
  if (key.startsWith("/") || key.includes("\\") || key.includes("..")) return null;
  // Charset ketat: menutup null byte, ':', '%', spasi, dan karakter shell.
  if (!/^img\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(key)) return null;
  return key;
}

export async function putObject(key: string, body: Buffer, contentType: string): Promise<void> {
  const current = config();
  if (!current) throw new StorageError("Storage belum dikonfigurasi (kunci B2_* kosong).", 503);

  await client().send(
    new PutObjectCommand({
      Bucket: current.bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      // Key memuat UUID dan tidak pernah ditimpa, jadi aman di-cache selamanya.
      CacheControl: "private, max-age=31536000, immutable",
    }),
  );
}

export async function deleteObject(key: string): Promise<void> {
  const current = config();
  if (!current) throw new StorageError("Storage belum dikonfigurasi (kunci B2_* kosong).", 503);

  await client().send(new DeleteObjectCommand({ Bucket: current.bucket, Key: key }));
}

export async function signedUrl(key: string, seconds = SIGNED_URL_SECONDS): Promise<string> {
  const current = config();
  if (!current) throw new StorageError("Storage belum dikonfigurasi (kunci B2_* kosong).", 503);

  const safe = safeKey(key);
  if (!safe) throw new StorageError("Key tidak sah.");

  return getSignedUrl(
    client(),
    new GetObjectCommand({ Bucket: current.bucket, Key: safe }),
    { expiresIn: seconds },
  );
}

export type UploadedImage = {
  key: string;
  thumbKey: string;
  width: number;
  height: number;
  bytes: number;
};

/**
 * Mengubah gambar unggahan menjadi WebP + thumbnail, lalu menyimpannya.
 *
 * `.rotate()` tanpa argumen menghormati orientasi EXIF, dan metadata (termasuk
 * lokasi GPS bila ada) dibuang secara default — foto dari HP tidak membawa
 * koordinat ke bucket.
 */
export async function uploadImage(input: Buffer, mime: string): Promise<UploadedImage> {
  if (!IMAGE_MIME.has(mime)) {
    throw new StorageError("Format tidak didukung. Pakai JPEG, PNG, WebP, atau AVIF.");
  }
  if (input.byteLength === 0) {
    throw new StorageError("Berkas kosong.");
  }
  if (input.byteLength > MAX_UPLOAD_BYTES) {
    throw new StorageError(`Ukuran maksimum ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`, 413);
  }

  const id = randomUUID();

  type Rendered = { data: Buffer; info: { width: number; height: number } };
  let full: Rendered;
  let thumb: Rendered;
  try {
    // limitInputPixels: PNG 4 MB bisa berukuran 16k×16k (~256 MP) dan
    // menghabiskan ~1 GB RAM saat didekode. 40 MP cukup untuk foto 48 MP.
    full = await sharp(input, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });

    // Thumbnail dibuat dari hasil resize, bukan dari aslinya: satu dekode
    // besar, bukan dua, sehingga permintaan bersamaan tidak menggandakan RAM.
    thumb = await sharp(full.data, { limitInputPixels: 40_000_000 })
      .resize({ width: 480, height: 480, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 75 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    // sharp melempar untuk berkas yang bukan gambar, meski mime-nya benar.
    throw new StorageError("Berkas tidak bisa dibaca sebagai gambar.");
  }

  const key = `img/${id}.webp`;
  const thumbKey = `img/${id}-thumb.webp`;

  await putObject(key, full.data, "image/webp");
  try {
    await putObject(thumbKey, thumb.data, "image/webp");
  } catch (error) {
    // Jangan tinggalkan gambar utama tanpa thumbnail bila unggahan kedua gagal.
    await deleteObject(key).catch((cleanupError: unknown) => {
      console.error(
        "[storage] gagal membersihkan gambar tanpa thumbnail:",
        cleanupError instanceof Error ? cleanupError.message : cleanupError,
      );
    });
    throw error;
  }

  return {
    key,
    thumbKey,
    width: full.info.width,
    height: full.info.height,
    bytes: full.data.byteLength,
  };
}
