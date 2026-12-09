import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Habit" };

export default function HabitsPage() {
  return (
    <PhasePlaceholder
      title="Habit"
      phase={2}
      description="Kebiasaan yang dibangun dan yang dihentikan, dengan bukti berupa log — bukan niat."
      bullets={[
        "Dua jenis: build (lakukan) dan quit (hindari).",
        "Metrik boolean, hitungan, atau menit.",
        "Streak dihitung dari log harian, bukan dari jam pengingat.",
        "Mencapai target memberi XP sekali per hari; membatalkan centang menariknya kembali.",
      ]}
    />
  );
}
