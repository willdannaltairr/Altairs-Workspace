import { NextResponse } from "next/server";
import { verifyPassword } from "@/lib/auth/password";
import { createSessionToken, sessionCookieOptions } from "@/lib/auth/session";

export const runtime = "nodejs";

type Bucket = { failures: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 6;
const MAX_KEYS = 5_000;

/**
 * IP yang dipakai sebagai kunci throttle.
 *
 * JANGAN memakai entri pertama `x-forwarded-for`: itu dikirim klien dan bisa
 * dipalsukan, sehingga setiap percobaan mendapat bucket baru dan brute force
 * tidak pernah terblokir. Di Vercel, `x-real-ip` diisi platform; bila tidak
 * ada, entri TERAKHIR XFF adalah yang ditambahkan proxy.
 */
function clientKey(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((part) => part.trim()).filter(Boolean);
    const last = parts.at(-1);
    if (last) return last;
  }

  return "local";
}

function sweep(now: number) {
  for (const [key, bucket] of buckets) {
    if (now > bucket.resetAt) buckets.delete(key);
  }
  // Batas keras: kunci dikendalikan klien, jangan sampai Map tumbuh tanpa akhir.
  if (buckets.size > MAX_KEYS) {
    const overflow = buckets.size - MAX_KEYS;
    let removed = 0;
    for (const key of buckets.keys()) {
      if (removed >= overflow) break;
      buckets.delete(key);
      removed += 1;
    }
  }
}

function blocked(key: string) {
  const bucket = buckets.get(key);
  if (!bucket) return false;
  if (Date.now() > bucket.resetAt) {
    buckets.delete(key);
    return false;
  }
  return bucket.failures >= MAX_FAILURES;
}

function recordFailure(key: string) {
  const now = Date.now();
  if (buckets.size > MAX_KEYS) sweep(now);

  const bucket = buckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    buckets.set(key, { failures: 1, resetAt: now + WINDOW_MS });
    return;
  }
  bucket.failures += 1;
}

export async function POST(request: Request) {
  const key = clientKey(request);
  if (blocked(key)) {
    return NextResponse.json(
      { error: "Terlalu banyak percobaan. Coba lagi dalam 15 menit." },
      { status: 429 },
    );
  }

  const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
  const password = typeof body?.password === "string" ? body.password.slice(0, 512) : "";

  const stored = process.env.APP_PASSWORD_HASH;
  const secret = process.env.AUTH_SECRET;
  if (!stored || !secret) {
    return NextResponse.json(
      {
        error:
          "Server belum dikonfigurasi. Jalankan `npm run setup` untuk membuat .env.local.",
      },
      { status: 503 },
    );
  }

  if (!password || !(await verifyPassword(password, stored))) {
    recordFailure(key);
    return NextResponse.json({ error: "Password salah." }, { status: 401 });
  }

  buckets.delete(key);
  const token = await createSessionToken();
  if (!token) {
    return NextResponse.json({ error: "AUTH_SECRET tidak valid." }, { status: 503 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set({ ...sessionCookieOptions(), value: token });
  return response;
}
