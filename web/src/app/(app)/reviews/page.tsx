import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Review" };

export default function ReviewsPage() {
  return (
    <PhasePlaceholder
      title="Review"
      phase={5}
      description="Mingguan, bulanan, kuartalan: melihat pola yang tidak terlihat dari dalam satu hari."
      bullets={[
        "Ringkasan otomatis: habit, kepatuhan, fokus, keuangan, media.",
        "Tiga pertanyaan: apa yang bekerja, apa yang sia-sia, apa yang diubah.",
        "Perbandingan dengan periode sebelumnya, bukan hanya angka mentah.",
        "Hasil review menjadi bahan penyesuaian goal dan batas.",
      ]}
    />
  );
}
