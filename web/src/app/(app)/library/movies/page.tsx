import { getTranslations } from "next-intl/server";
import { MediaTypeBrowser } from "@/components/media/library-browser";

export const metadata = { title: "Movies" };
export const dynamic = "force-dynamic";
// Pencarian menunggu TMDB + database; beri fungsi waktu lebih dari default.
export const maxDuration = 30;

export default async function MoviesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const t = await getTranslations("media");
  const { q } = await searchParams;
  return <MediaTypeBrowser kind="movie" action="/library/movies" q={(q ?? "").trim()} title={t("movies")} />;
}
