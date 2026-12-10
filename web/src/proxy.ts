import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";

const PUBLIC_PATHS = new Set([
  "/login",
  "/api/auth/login",
  "/api/keepalive",
  // Handler memeriksa CRON_SECRET sendiri (Bearer Vercel Cron / header cron-job.org);
  // tanpa ini proxy mengarahkan panggilan cron ke /login dan handler tak pernah tercapai.
  "/api/cron/dispatch",
  "/manifest.webmanifest",
  "/icon.svg",
  "/robots.txt",
  "/sw.js",
  // Widget Android memakai token perangkat, bukan cookie sesi browser.
  "/api/widget/today",
  "/api/widget/toggle-habit",
]);

/**
 * Next.js 16: `middleware` diganti `proxy` (Node runtime).
 * Semua route privat kecuali gerbang login dan aset publik.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const authed = await verifySessionToken(token);

  if (pathname === "/login") {
    if (authed) return NextResponse.redirect(new URL("/", request.url));
    return NextResponse.next();
  }

  if (PUBLIC_PATHS.has(pathname)) return NextResponse.next();

  if (!authed) {
    const url = new URL("/login", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|robots.txt|sw.js).*)",
  ],
};
