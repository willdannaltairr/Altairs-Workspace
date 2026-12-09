import { PhasePlaceholder } from "@/components/shell/phase-placeholder";

export const metadata = { title: "Keuangan" };

export default function FinancePage() {
  return (
    <PhasePlaceholder
      title="Keuangan"
      phase={5}
      description="Pemasukan dan pengeluaran yang tercatat rapi, dengan arah yang terlihat."
      bullets={[
        "Akun, kategori, transaksi, dan transfer antar akun.",
        "Budget bulanan per kategori dengan persentase terpakai.",
        "Grafik arus kas dan tingkat tabungan.",
        "Transaksi berulang otomatis, misalnya langganan dan cicilan.",
      ]}
    />
  );
}
