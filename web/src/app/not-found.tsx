import Link from "next/link";

export default function NotFound() {
  return (
    <main className="nf">
      <p className="eyebrow">404</p>
      <h1 className="nf-title">Halaman ini tidak ada</h1>
      <p className="muted nf-sub">
        Mungkin tautannya salah, atau halamannya belum dibangun di fase ini.
      </p>
      <Link href="/" className="btn btn-primary">
        Kembali ke dashboard
      </Link>

      <style>{`
        .nf {
          min-height: 100dvh;
          display: grid;
          place-content: center;
          justify-items: start;
          gap: var(--space-4);
          padding: var(--space-8);
          max-width: 560px;
          margin: 0 auto;
        }
        .nf-title { font-size: clamp(1.75rem, 4vw, 2.75rem); }
        .nf-sub { max-width: 40ch; font-size: var(--text-sm); }
      `}</style>
    </main>
  );
}
