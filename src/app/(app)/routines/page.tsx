import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Rutinitas" };

export default function RoutinesPage() {
  return (
    <PhasePlaceholder
      title="Rutinitas"
      phase={2}
      description="Ritme harian, mingguan, dan bulanan — dari bangun pagi sampai cukur jenggot tiap Minggu."
      bullets={[
        "Aturan berulang memakai RRULE (harian, hari tertentu, tanggal tertentu).",
        "Daftar langkah di dalam satu rutinitas, dengan durasi.",
        "Riwayat penyelesaian per tanggal.",
        "Rutinitas bisa ditautkan ke habit agar tidak dihitung dua kali.",
      ]}
    />
  );
}
