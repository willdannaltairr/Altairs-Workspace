import type { ReactNode } from "react";
import { AlertTriangle, ArrowRight, CircleCheck } from "lucide-react";

const STEPS = [
  {
    title: "Buat project PostgreSQL di Supabase",
    detail: "Plan Free, region Singapore. Connect → Session pooler (port 5432) — bukan host db.* yang IPv6-saja.",
  },
  {
    title: "Isi .env.local",
    detail: "Jalankan `npm run setup` di folder project — password, AUTH_SECRET, dan kunci enkripsi dibuat otomatis. Lalu tempel DATABASE_URL.",
  },
  {
    title: "Jalankan SQL",
    detail: "Query Tool pgAdmin: 0001 → 0017 dari db/migrations, lalu semua file db/seed.",
  },
  {
    title: "Periksa kesehatan",
    detail: "Buka /api/health/db. Semua tabel inti dan fungsi dashboard harus bernilai true.",
  },
];

export function SetupChecklist({ reason }: { reason: string }) {
  return (
    <section className="setup">
      <div className="setup-head">
        <AlertTriangle size={20} aria-hidden="true" className="setup-icon" />
        <div>
          <h2 className="setup-title">Workspace belum tersambung</h2>
          <p className="muted setup-reason">{reason}</p>
        </div>
      </div>

      <ol className="setup-list">
        {STEPS.map((step, index) => (
          <li key={step.title}>
            <span className="setup-index" aria-hidden="true">
              {index + 1}
            </span>
            <div>
              <p className="setup-step-title">{step.title}</p>
              <p className="muted setup-step-detail">{step.detail}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="setup-foot">
        <p className="muted">
          Selama belum tersambung, halaman lain tetap bisa dibuka tetapi menampilkan data kosong.
        </p>
        <a className="btn btn-ghost" href="/api/health/db">
          Cek koneksi <ArrowRight size={15} aria-hidden="true" />
        </a>
      </div>

      <style>{`
        .setup {
          display: grid;
          gap: var(--space-6);
          padding: var(--space-6);
          border: 1px solid color-mix(in srgb, var(--warning) 35%, var(--border));
          border-radius: var(--radius-card);
          background:
            radial-gradient(90% 120% at 0% 0%, color-mix(in srgb, var(--warning) 10%, transparent), transparent 60%),
            var(--surface);
        }
        .setup-head { display: flex; gap: var(--space-3); align-items: flex-start; }
        .setup-icon { color: var(--warning); flex: 0 0 auto; margin-top: 2px; }
        .setup-title { font-size: 1.125rem; }
        .setup-reason { font-size: var(--text-sm); margin-top: 2px; word-break: break-word; }
        .setup-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-4); }
        .setup-list li { display: flex; gap: var(--space-4); }
        .setup-index {
          display: grid;
          place-items: center;
          width: 26px;
          height: 26px;
          flex: 0 0 26px;
          border-radius: 50%;
          border: 1px solid var(--border);
          font-size: var(--text-xs);
          color: var(--muted);
        }
        .setup-step-title { font-size: var(--text-sm); font-weight: 600; }
        .setup-step-detail { font-size: var(--text-sm); max-width: 62ch; }
        .setup-foot {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: var(--space-4);
          padding-top: var(--space-4);
          border-top: 1px solid var(--border);
          font-size: var(--text-xs);
        }
      `}</style>
    </section>
  );
}

export function SetupHint({ children }: { children: ReactNode }) {
  return (
    <p className="setup-hint">
      <CircleCheck size={14} aria-hidden="true" /> {children}
      <style>{`
        .setup-hint {
          display: flex;
          align-items: center;
          gap: var(--space-2);
          font-size: var(--text-sm);
          color: var(--muted);
        }
      `}</style>
    </p>
  );
}
