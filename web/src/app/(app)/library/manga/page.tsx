import { getTranslations } from "next-intl/server";
import { MediaTypeBrowser } from "@/components/media/library-browser";

export const metadata = { title: "Manga" };
export const dynamic = "force-dynamic";
// Pencarian menunggu media-api + database; beri fungsi waktu lebih dari default.
export const maxDuration = 30;

export default async function MangaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const t = await getTranslations("media");
  const { q } = await searchParams;
  return <MediaTypeBrowser kind="manga" action="/library/manga" q={(q ?? "").trim()} title={t("manga")} />;
}
