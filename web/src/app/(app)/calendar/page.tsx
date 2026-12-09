import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Kalender" };

export default function CalendarPage() {
  return (
    <PhasePlaceholder
      title="Kalender"
      phase={2}
      description="Kalender yang menyatukan task, rutinitas, dan event — bukan tiga daftar terpisah."
      bullets={[
        "Tampilan bulan, minggu, dan agenda.",
        "Rutinitas berulang muncul otomatis dari aturan RRULE.",
        "Task dengan tenggat tampil sebagai blok yang bisa digeser.",
        "Klik satu hari untuk membuka jurnal dan review hariannya.",
      ]}
    />
  );
}
