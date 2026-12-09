import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Batas" };

export default function ConstraintsPage() {
  return (
    <PhasePlaceholder
      title="Batas"
      phase={2}
      description="Batas yang membuat kebebasan tetap mungkin: maksimum untuk yang mencuri waktu, minimum untuk yang membangun."
      bullets={[
        "limit: sosial media 60 menit/hari, game 1 jam/hari.",
        "minimum: baca 5 halaman, Al-Qur'an setiap hari, jalan 6.000 langkah.",
        "Penanda keras: pelanggaran menghalangi klaim self-reward.",
        "Log per hari membentuk persentase kepatuhan 7 hari.",
      ]}
    />
  );
}
