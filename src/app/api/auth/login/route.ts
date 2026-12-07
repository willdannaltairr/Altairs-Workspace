import { NextResponse } from "next/server";
import { verifyPassword } from "@/lib/auth/password";
import { createSessionToken, sessionCookieOptions } from "@/lib/auth/session";

export const runtime = "nodejs";

type Bucket = { failures: number; resetAt: number };
const buckets = new Map<string, Bucket>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 6;

function clientKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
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
