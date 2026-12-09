import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Catatan" };

export default function NotesPage() {
  return (
    <PhasePlaceholder
      title="Catatan"
      phase={3}
      description="Ruang berpikir ala Obsidian: menulis dengan bebas, lalu menautkan ide satu ke ide lain."
      bullets={[
        "Editor blok: heading, daftar, checklist, tabel, kode, gambar.",
        "[[Wiki-link]] dengan autocomplete, backlink, dan graph.",
        "Autosave dan riwayat versi — tidak ada tulisan yang hilang.",
        "Pencarian penuh teks dan potongan judul, plus quick capture Alt+Space.",
      ]}
    />
  );
}
