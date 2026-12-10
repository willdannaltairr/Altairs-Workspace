import { getTranslations } from "next-intl/server";
import { MusicBrowser } from "@/components/media/library-browser";

export const metadata = { title: "Music" };
export const dynamic = "force-dynamic";
// Pencarian katalog musik bisa menunggu media-api; beri waktu lebih.
export const maxDuration = 30;

export default async function MusicPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const t = await getTranslations("media");
  const { q } = await searchParams;
  return <MusicBrowser q={(q ?? "").trim()} title={t("music")} />;
}
