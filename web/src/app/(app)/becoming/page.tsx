import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Menjadi" };

export default function BecomingPage() {
  return (
    <PhasePlaceholder
      title="Menjadi"
      phase={5}
      description="Pria seperti apa yang sedang saya bentuk — dan bagaimana ia berpikir, bertindak, dan bekerja."
      bullets={[
        "Personality aktif: panduan act / think / do untuk hari ini.",
        "Beberapa personality bisa disimpan dan dijadwalkan kapan dipakai.",
        "Karakter tidak berganti tiap hari; ini mode, bukan topeng.",
        "Tertaut ke habit, protokol, dan target tubuh.",
      ]}
    />
  );
}
