import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Rencana" };

export default function PlanPage() {
  return (
    <PhasePlaceholder
      title="Rencana"
      phase={5}
      description="Visi hidup dalam satu tempat: 10 tahun, 3 tahun, 1 tahun, kuartal ini."
      bullets={[
        "Setiap cakrawala punya catatan dan daftar goal yang bisa dilacak.",
        "Rencana bukan dokumen mati — ia terhubung ke goal, proyek, dan task.",
        "Review kuartalan menunjukkan apa yang berubah dan mengapa.",
        "Satu halaman ini menjawab: ke mana saya menuju, dan langkah berikutnya apa.",
      ]}
    />
  );
}
