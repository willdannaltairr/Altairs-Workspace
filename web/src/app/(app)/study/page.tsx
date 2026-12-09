import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Study" };

export default function StudyPage() {
  return (
    <PhasePlaceholder
      title="Study space"
      phase={3}
      description="Mencatat apa yang dipelajari, dengan materi dan progres — bukan tumpukan tab yang terlupakan."
      bullets={[
        "Kursus, pelajaran, dan catatan materi yang saling tertaut.",
        "Sesi belajar tercatat menitnya dan masuk ke statistik fokus.",
        "Progres kursus dihitung dari pelajaran yang selesai.",
        "Flashcard sederhana untuk mengulang istilah kunci.",
      ]}
    />
  );
}
