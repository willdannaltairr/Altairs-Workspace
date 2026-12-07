"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  Compass,
  Dumbbell,
  Flame,
  FolderKanban,
  Goal,
  GraduationCap,
  House,
  Library,
  ListChecks,
  NotebookPen,
  Palette,
  Settings,
  Sparkles,
  Target,
  Wallet,
  Wind,
} from "lucide-react";
import { cn } from "@/lib/utils";

const GROUPS: Array<{
  label: string;
  items: Array<{ href: string; label: string; icon: typeof House }>;
}> = [
  {
    label: "Hari ini",
    items: [
      { href: "/", label: "Dashboard", icon: House },
      { href: "/today", label: "Today", icon: ListChecks },
      { href: "/calendar", label: "Kalender", icon: CalendarDays },
      { href: "/habits", label: "Habit", icon: Flame },
      { href: "/routines", label: "Rutinitas", icon: Wind },
      { href: "/constraints", label: "Batas", icon: Target },
    ],
  },
  {
    label: "Arah",
    items: [
      { href: "/goals", label: "Goals", icon: Goal },
      { href: "/projects", label: "Proyek", icon: FolderKanban },
      { href: "/plan", label: "Rencana", icon: Compass },
      { href: "/becoming", label: "Menjadi", icon: Dumbbell },
      { href: "/journal", label: "Jurnal", icon: NotebookPen },
      { href: "/reviews", label: "Review", icon: ChartNoAxesCombined },
    ],
  },
  {
    label: "Pikiran",
    items: [
      { href: "/notes", label: "Catatan", icon: BookOpen },
      { href: "/study", label: "Study", icon: GraduationCap },
      { href: "/library", label: "Library", icon: Library },
    ],
  },
  {
    label: "Hidup",
    items: [
      { href: "/finance", label: "Keuangan", icon: Wallet },
      { href: "/showcase", label: "Showcase", icon: Sparkles },
      { href: "/tastes", label: "Taste", icon: Palette },
    ],
  },
  {
    label: "Sistem",
    items: [{ href: "/settings", label: "Settings", icon: Settings }],
  },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="brand-mark" aria-hidden="true">
          A
        </span>
        <div>
          <p className="brand-name">Altair&apos;s Workspace</p>
          <p className="brand-sub">hidup seimbang</p>
        </div>
      </div>

      <nav className="sidebar-nav" aria-label="Navigasi utama">
        {GROUPS.map((group) => (
          <div key={group.label} className="sidebar-group">
            <p className="eyebrow sidebar-label">{group.label}</p>
            <ul>
              {group.items.map((item) => {
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={cn("nav-link", active && "nav-link-active")}
                      aria-current={active ? "page" : undefined}
                    >
                      <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <style>{`
        .sidebar {
          display: none;
        }
        @media (min-width: 1024px) {
          .sidebar {
            display: flex;
            flex-direction: column;
            gap: var(--space-6);
            width: 252px;
            flex: 0 0 252px;
            height: 100dvh;
            position: sticky;
            top: 0;
            padding: var(--space-6) var(--space-4);
            border-right: 1px solid var(--border);
            background: color-mix(in srgb, var(--surface) 55%, var(--bg));
            overflow: hidden;
          }
        }
        .sidebar-brand {
          display: flex;
          align-items: center;
          gap: var(--space-3);
          padding: 0 var(--space-2);
          flex: 0 0 auto;
        }
        .brand-mark {
          display: grid;
          place-items: center;
          width: 36px;
          height: 36px;
          border-radius: 10px;
          background: var(--accent);
          color: color-mix(in srgb, var(--bg) 92%, black);
          font-family: var(--font-display);
          font-size: 1.25rem;
          line-height: 1;
        }
        .brand-name {
          font-family: var(--font-display);
          font-size: 1rem;
          letter-spacing: -0.01em;
        }
        .brand-sub {
          font-size: var(--text-xs);
          color: var(--muted);
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }
        .sidebar-nav {
          display: grid;
          gap: var(--space-6);
          /* Brand tetap terlihat; hanya daftar ini yang menggulir. */
          overflow-y: auto;
          overscroll-behavior: contain;
          padding-bottom: var(--space-4);
          scrollbar-width: thin;
        }
        .sidebar-label {
          padding: 0 var(--space-2);
          margin-bottom: var(--space-2);
          font-size: 0.6875rem;
        }
        .sidebar-group ul {
          display: grid;
          gap: 2px;
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .nav-link {
          display: flex;
          align-items: center;
          gap: var(--space-3);
          min-height: 38px;
          padding: 0 var(--space-2);
          border-radius: 8px;
          color: var(--muted);
          font-size: var(--text-sm);
          text-decoration: none;
          transition: background-color var(--duration-control) var(--ease-out),
            color var(--duration-control) var(--ease-out);
        }
        .nav-link:hover {
          background: var(--surface-2);
          color: var(--fg);
        }
        .nav-link-active {
          background: color-mix(in srgb, var(--accent) 14%, transparent);
          color: var(--fg);
          font-weight: 600;
        }
        .nav-link-active svg {
          color: var(--accent);
        }
      `}</style>
    </aside>
  );
}
