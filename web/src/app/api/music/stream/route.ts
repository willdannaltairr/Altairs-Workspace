import { resolveMusicStream } from "@/lib/music";

export const runtime = "nodejs";

// Resolusi URL stream lagu dilakukan saat lagu diputar, bukan saat pencarian:
// hasil pencarian harus tetap tampil walau ekstraksi stream dari IP server
// ditolak YouTube untuk lagu tertentu.
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) {
    return Response.json({ error: "ID lagu tidak valid" }, { status: 400 });
  }
  const stream = await resolveMusicStream(id);
  if (!stream) {
    return Response.json(
      { error: "Lagu ini tidak dapat diputar dari server saat ini" },
      { status: 502 },
    );
  }
  return Response.json(stream);
}
