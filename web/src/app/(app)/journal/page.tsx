import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Jurnal" };

export default function JournalPage() {
  return (
    <PhasePlaceholder
      title="Jurnal refleksi"
      phase={2}
      description="Menilai hari dengan jujur: apa yang bekerja, apa yang tidak, dan apa yang diubah besok."
      bullets={[
        "Mood, energi, syukur, kemenangan, pelajaran.",
        "Rating 1-10 untuk tujuh domain — sumber skor keseimbangan.",
        "Satu entri per tanggal, bisa disunting sepanjang hari.",
        "Menulis jurnal memberi XP, tetapi tidak bisa diakali dengan entri kosong.",
      ]}
    />
  );
}
