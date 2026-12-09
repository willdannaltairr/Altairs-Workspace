import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Jarvis" };

export default function JarvisPage() {
  return (
    <PhasePlaceholder
      title="Jarvis"
      phase={6}
      description="Copilot pribadi yang mengenal konteks harimu dan bisa benar-benar mengubah data — bukan sekadar menjawab."
      bullets={[
        "Chat streaming dengan tool: buat task, centang habit, catat pengeluaran, cari catatan.",
        "Dikte suara dan balasan bersuara; push-to-talk, bukan wake word.",
        "Memori ringkas tentang preferensi dan pola, bisa dihapus.",
        "Key AI diisi di Settings dan disimpan terenkripsi.",
      ]}
    />
  );
}
