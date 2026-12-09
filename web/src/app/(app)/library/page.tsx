import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Library" };

export default function LibraryPage() {
  return (
    <PhasePlaceholder
      title="Library"
      phase={4}
      description="Anime, manga, manhua, manhwa, film, serial, buku, dan musik — diputar, dibaca, dan didengar dari satu rak."
      bullets={[
        "Sumber data lewat media-api sendiri (Consumet): pencarian, detail, episode/chapter.",
        "Pemutar HLS dengan pilihan kualitas dan subtitle.",
        "Reader manga mode halaman dan webtoon, dengan zoom.",
        "EPUB/PDF milik sendiri, dan progres yang otomatis tersimpan.",
      ]}
    />
  );
}
