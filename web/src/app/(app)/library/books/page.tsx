import { getTranslations } from "next-intl/server";
import { BooksBrowser } from "@/components/media/library-browser";

export const metadata = { title: "Books" };
export const dynamic = "force-dynamic";
// Pencarian buku (Gutendex/IA paralel) + database; beri waktu lebih.
export const maxDuration = 30;

export default async function BooksPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const t = await getTranslations("media");
  const { q } = await searchParams;
  return <BooksBrowser q={(q ?? "").trim()} title={t("books")} />;
}
