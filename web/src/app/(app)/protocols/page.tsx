import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Protokol" };

export default function ProtocolsPage() {
  return (
    <PhasePlaceholder
      title="Protokol kecil"
      phase={5}
      description="Hal-hal kecil yang menentukan kualitas besar: cara berjalan, bernapas, postur, dan mewing."
      bullets={[
        "Langkah yang bisa dibaca ulang tanpa berpikir.",
        "Pengingat kontekstual: sebelum duduk, sebelum keluar rumah, sebelum tidur.",
        "Centang harian per protokol, bukan ceramah panjang.",
        "Semua isi awal sudah ada di seed dan bisa kamu ubah.",
      ]}
    />
  );
}
