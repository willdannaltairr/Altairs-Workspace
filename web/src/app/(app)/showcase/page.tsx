import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Showcase" };

export default function ShowcasePage() {
  return (
    <PhasePlaceholder
      title="Showcase"
      phase={5}
      description="Karya yang sudah jadi, tautannya, dan jejak sosial — semua privat, hanya untuk dilihat sendiri."
      bullets={[
        "Kartu situs dengan screenshot dan teknologi yang dipakai.",
        "Daftar tautan sosial dan portofolio.",
        "Status: live, wip, arsip, atau konsep.",
        "Semua tautan keluar; tidak ada halaman publik di aplikasi ini.",
      ]}
    />
  );
}
