import { createHmac, timingSafeEqual } from "node:crypto";

const SECRET = process.env.MEDIA_API_TOKEN ?? "";
const DEFAULT_TTL_SECONDS = 60 * 60 * 4; // 4 jam: cukup untuk satu sesi menonton

type Payload = { u: string; r?: string; exp: number };

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function hmac(data: string): string {
  return createHmac("sha256", SECRET).update(data).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function signUrl(url: string, referer?: string, ttlSeconds = DEFAULT_TTL_SECONDS): string {
  const payload: Payload = {
    u: url,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    ...(referer ? { r: referer } : {}),
  };
  const body = b64url(JSON.stringify(payload));
  return `${body}.${hmac(body)}`;
}

export type VerifiedTarget = { url: string; referer?: string };

export function verifyToken(token: string): VerifiedTarget | null {
  if (!SECRET) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  if (!safeEqual(signature, hmac(body))) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Payload;
    if (typeof payload.u !== "string") return null;
    if (typeof payload.exp !== "number" || payload.exp * 1000 < Date.now()) return null;
    return { url: payload.u, referer: payload.r };
  } catch {
    return null;
  }
}

/** Token bersama antara aplikasi web dan service ini. */
export function checkBearer(header: string | undefined): boolean {
  if (!SECRET) return false;
  const value = header?.startsWith("Bearer ") ? header.slice(7) : "";
  return value.length > 0 && safeEqual(value, SECRET);
}
