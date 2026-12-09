import Link from "next/link";
import { ArrowLeft, Hammer } from "lucide-react";

const PHASES: Record<number, string> = {
  1: "Gerbang, shell, tema, bahasa",
  2: "Daily OS — habit, rutinitas, task, jurnal, XP",
  3: "Catatan & study — editor, wiki-link, graph, dikte",
  4: "Perpustakaan media — pemutar dan reader",
  5: "Arah hidup, proyek, keuangan, showcase",
  6: "Jarvis / Copilot",
  7: "PWA, push, offline",
  8: "Desktop & Android companion",
};

export function PhasePlaceholder({
  title,
  phase,
  description,
  bullets,
}: {
  title: string;
  phase: number;
  description: string;
  bullets?: string[];
}) {
  return (
    <section className="placeholder rise">
      <div className="placeholder-head">
        <span className="placeholder-icon" aria-hidden="true">
          <Hammer size={18} />
        </span>
        <div>
          <p className="eyebrow">Fase {phase} · {PHASES[phase] ?? "Menyusul"}</p>
          <h1 className="placeholder-title">{title}</h1>
        </div>
      </div>

      <p className="muted placeholder-desc">{description}</p>

      {bullets?.length ? (
        <ul className="placeholder-list">
          {bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      ) : null}

      <div className="placeholder-foot">
        <Link href="/" className="btn btn-ghost">
          <ArrowLeft size={15} aria-hidden="true" /> Kembali ke dashboard
        </Link>
        <span className="muted placeholder-note">
          Halaman ini sengaja kosong sampai fasenya dikerjakan — bukan error.
        </span>
      </div>

      <style>{`
        .placeholder {
          display: grid;
          gap: var(--space-6);
          padding: var(--space-8);
          border: 1px solid var(--border);
          border-radius: var(--radius-card);
          background:
            radial-gradient(90% 120% at 0% 0%, color-mix(in srgb, var(--accent) 8%, transparent), transparent 60%),
            var(--surface);
          max-width: 760px;
        }
        .placeholder-head { display: flex; gap: var(--space-4); align-items: flex-start; }
        .placeholder-icon {
          display: grid;
          place-items: center;
          width: 40px;
          height: 40px;
          flex: 0 0 40px;
          border-radius: 12px;
          border: 1px solid var(--border);
          color: var(--accent);
        }
        .placeholder-title { font-size: clamp(1.5rem, 2.6vw, 2rem); margin-top: 2px; }
        .placeholder-desc { max-width: 62ch; font-size: var(--text-sm); }
        .placeholder-list {
          margin: 0;
          padding-left: var(--space-6);
          display: grid;
          gap: var(--space-2);
          font-size: var(--text-sm);
          color: var(--muted);
        }
        .placeholder-foot {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--space-4);
          padding-top: var(--space-4);
          border-top: 1px solid var(--border);
        }
        .placeholder-note { font-size: var(--text-xs); max-width: 42ch; }
      `}</style>
    </section>
  );
}
