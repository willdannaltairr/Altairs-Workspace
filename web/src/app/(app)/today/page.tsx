import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Today" };

export default function TodayPage() {
  return (
    <PhasePlaceholder
      title="Today"
      phase={2}
      description="Satu halaman yang menjawab: apa yang harus saya lakukan hari ini, dan sudah sejauh mana?"
      bullets={[
        "Briefing pagi: kutipan, cuaca batin (mood), tiga prioritas.",
        "Habit harian dengan centang cepat dan streak.",
        "Task terjadwal, rutinitas, dan sesi fokus dalam satu alur.",
        "Batas keras hari ini terlihat sebelum terlanggar.",
      ]}
    />
  );
}
