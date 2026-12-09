import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Proyek" };

export default function ProjectsPage() {
  return (
    <PhasePlaceholder
      title="Proyek"
      phase={5}
      description="Bisnis dan karya yang sedang berjalan, dengan catatan progres yang bisa dibaca ulang."
      bullets={[
        "Milestone, update progres, dan tautan repo/situs.",
        "Status: idea, active, paused, shipped, archived.",
        "Setiap update menyimpan tanggal, ringkasan, dan penghalang.",
        "Proyek bisa ditautkan ke goal agar arahnya jelas.",
      ]}
    />
  );
}
