import type { ReactNode } from "react";

const DOMAINS = [
  { key: "career", label: "Career" },
  { key: "body", label: "Body" },
  { key: "mind", label: "Mind" },
  { key: "spirit", label: "Spirit" },
  { key: "wealth", label: "Wealth" },
  { key: "relationship", label: "Relationship" },
  { key: "craft", label: "Craft" },
] as const;

export function LevelRing({ level, totalXp, nextXp }: { level: number; totalXp: number; nextXp: number | null }) {
  const previous = Math.max(0, totalXp - (nextXp ?? totalXp));
  const span = nextXp ? nextXp - previous : 1;
  const progress = nextXp ? Math.min(100, Math.max(0, (100 * (totalXp - previous)) / span)) : 100;
  const radius = 34;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="level-ring">
      <svg viewBox="0 0 88 88" width="88" height="88" aria-hidden="true">
        <circle cx="44" cy="44" r={radius} fill="none" stroke="var(--border)" strokeWidth="6" />
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress / 100)}
          transform="rotate(-90 44 44)"
        />
      </svg>
      <div className="level-ring-center">
        <span className="level-number">{level}</span>
        <span className="level-xp">{totalXp} XP</span>
      </div>

      <style>{`
        .level-ring { position: relative; display: grid; place-items: center; }
        .level-ring-center {
          position: absolute;
          display: grid;
          justify-items: center;
          line-height: 1.05;
        }
        .level-number { font-family: var(--font-display); font-size: 1.5rem; }
        .level-xp { font-size: 0.625rem; color: var(--muted); letter-spacing: 0.06em; }
      `}</style>
    </div>
  );
}

export function BalanceRadar({ scores, ariaLabel }: { scores: Record<string, number | null>; ariaLabel?: string }) {
  const size = 220;
  const center = size / 2;
  const maxRadius = 82;
  const values = DOMAINS.map((domain) => ({
    ...domain,
    value: Math.min(100, Math.max(0, scores[domain.key] ?? 0)),
  }));

  const point = (index: number, ratio: number) => {
    const angle = (Math.PI * 2 * index) / DOMAINS.length - Math.PI / 2;
    return [center + Math.cos(angle) * maxRadius * ratio, center + Math.sin(angle) * maxRadius * ratio];
  };

  const polygon = values.map((entry, index) => point(index, entry.value / 100).join(",")).join(" ");
  const grid = [0.25, 0.5, 0.75, 1].map((ratio) =>
    values.map((_, index) => point(index, ratio).join(",")).join(" "),
  );

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="balance-radar" role="img" aria-label={ariaLabel ?? "Balance radar"}>
      {grid.map((points, index) => (
        <polygon key={index} points={points} fill="none" stroke="var(--border)" strokeWidth="0.75" />
      ))}
      {values.map((entry, index) => {
        const [x, y] = point(index, 1);
        return <line key={entry.key} x1={center} y1={center} x2={x} y2={y} stroke="var(--border)" strokeWidth="0.6" />;
      })}
      <polygon points={polygon} fill="color-mix(in srgb, var(--accent) 22%, transparent)" stroke="var(--accent)" strokeWidth="1.6" />
      {values.map((entry) => {
        const index = values.indexOf(entry);
        const [x, y] = point(index, Math.max(entry.value, 2) / 100);
        return <circle key={entry.key} cx={x} cy={y} r="2.6" fill="var(--accent)" />;
      })}

      <style>{`
        .balance-radar { width: 100%; max-width: 240px; height: auto; }
      `}</style>
    </svg>
  );
}

export function DomainLegend({ scores }: { scores: Record<string, number | null> }) {
  return (
    <ul className="domain-legend">
      {DOMAINS.map((domain) => {
        const value = scores[domain.key];
        return (
          <li key={domain.key}>
            <span className={`dot${value !== null && value >= 60 ? " dot-ok" : ""}`} aria-hidden="true" />
            <span>{domain.label}</span>
            <span className="domain-value">{value === null || value === undefined ? "—" : Math.round(value)}</span>
          </li>
        );
      })}

      <style>{`
        .domain-legend {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: var(--space-2) var(--space-4);
          font-size: var(--text-sm);
          align-content: start;
        }
        .domain-legend li { display: flex; align-items: center; gap: var(--space-2); }
        .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--border); flex: 0 0 7px; }
        .dot-ok { background: var(--success); }
        .domain-value { margin-left: auto; color: var(--muted); font-variant-numeric: tabular-nums; }
      `}</style>
    </ul>
  );
}

export function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <div className="stat">
      <p className="eyebrow">{label}</p>
      <p className="stat-value">{value}</p>
      {hint ? <p className="stat-hint muted">{hint}</p> : null}

      <style>{`
        .stat {
          display: grid;
          gap: 2px;
          padding: var(--space-4);
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--radius-card);
        }
        .stat-value {
          font-family: var(--font-display);
          font-size: 1.75rem;
          line-height: 1.1;
        }
        .stat-hint { font-size: var(--text-xs); }
      `}</style>
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <header className="panel-head">
        <h2 className="panel-title">{title}</h2>
        {action}
      </header>
      {children}

      <style>{`
        .panel {
          display: grid;
          gap: var(--space-4);
          padding: var(--space-6);
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--radius-card);
          min-width: 0;
        }
        .panel-head {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: var(--space-3);
        }
        .panel-title {
          font-size: 1.125rem;
          letter-spacing: 0.01em;
        }
      `}</style>
    </section>
  );
}

export function EmptyLine({ children }: { children: ReactNode }) {
  return <p className="empty-line muted">{children}</p>;
}

export function ProgressBar({ value }: { value: number }) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div className="progress" role="progressbar" aria-valuenow={Math.round(clamped)} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${clamped}%` }} />
      <style>{`
        .progress { height: 6px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
        .progress span { display: block; height: 100%; background: var(--accent); border-radius: inherit; transition: width 400ms var(--ease-out); }
      `}</style>
    </div>
  );
}

export function formatIdr(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDateLong(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(date);
}
