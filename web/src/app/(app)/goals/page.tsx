import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Goals" };

export default function GoalsPage() {
  return (
    <PhasePlaceholder
      title="Goals"
      phase={5}
      description="Pohon tujuan dari visi hidup sampai target bulan ini — career, body, mind, spirit, wealth, relationship, craft."
      bullets={[
        "Satu goal bisa punya anak; progres induk dihitung dari milestone dan anaknya.",
        "Setiap goal punya domain, cakrawala, dan bobot.",
        "Kontribusi habit dan task terlihat di halaman goal.",
        "Target yang mati dipindahkan ke dropped, bukan dibiarkan menumpuk.",
      ]}
    />
  );
}
