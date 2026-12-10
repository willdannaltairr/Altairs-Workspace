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
  Blocks,
  Library,
  ListChecks,
  Newspaper,
  MoonStar,
  NotebookPen,
  Palette,
  Settings,
  Sparkles,
  Target,
  Wallet,
  Wind,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const GROUPS: Array<{
  labelKey: string;
  items: Array<{ href: string; labelKey: string; icon: typeof House }>;
}> = [
  {
    labelKey: "groupToday",
    items: [
      { href: "/", labelKey: "dashboard", icon: House },
      { href: "/today", labelKey: "today", icon: ListChecks },
      { href: "/calendar", labelKey: "calendar", icon: CalendarDays },
      { href: "/habits", labelKey: "habits", icon: Flame },
      { href: "/routines", labelKey: "routines", icon: Wind },
      { href: "/constraints", labelKey: "constraints", icon: Target },
    ],
  },
  {
    labelKey: "groupDirection",
    items: [
      { href: "/goals", labelKey: "goals", icon: Goal },
      { href: "/projects", labelKey: "projects", icon: FolderKanban },
      { href: "/plan", labelKey: "plan", icon: Compass },
      { href: "/becoming", labelKey: "becoming", icon: Dumbbell },
      { href: "/journal", labelKey: "journal", icon: NotebookPen },
      { href: "/reviews", labelKey: "reviews", icon: ChartNoAxesCombined },
    ],
  },
  {
    labelKey: "groupMind",
    items: [
      { href: "/notes", labelKey: "notes", icon: BookOpen },
      { href: "/study", labelKey: "study", icon: GraduationCap },
      { href: "/library", labelKey: "library", icon: Library },
    ],
  },
  {
    labelKey: "groupLife",
    items: [
      { href: "/finance", labelKey: "finance", icon: Wallet },
      { href: "/showcase", labelKey: "showcase", icon: Sparkles },
      { href: "/news", labelKey: "news", icon: Newspaper },
      { href: "/integrations", labelKey: "integrations", icon: Blocks },
      { href: "/prayer", labelKey: "prayer", icon: MoonStar },
      { href: "/tastes", labelKey: "tastes", icon: Palette },
    ],
  },
  {
    labelKey: "groupSystem",
    items: [{ href: "/settings", labelKey: "settings", icon: Settings }],
  },
];

export function Sidebar() {
  const t = useTranslations("nav");
  const shell = useTranslations("shell");
  const pathname = usePathname();

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="brand-mark" aria-hidden="true">
          A
        </span>
        <div>
          <p className="brand-name">Altair&apos;s Workspace</p>
          <p className="brand-sub">{t("brandSub")}</p>
        </div>
      </div>

      <nav className="sidebar-nav" aria-label={shell("mainNav")}>
        {GROUPS.map((group) => (
          <div key={group.labelKey} className="sidebar-group">
            <p className="eyebrow sidebar-label">{t(group.labelKey)}</p>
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
                      <span>{t(item.labelKey)}</span>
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
            background: var(--surface);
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
          color: var(--on-accent);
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
          min-height: 36px;
          padding: 0 var(--space-2);
          border: 1px solid transparent;
          border-radius: 8px;
          color: var(--muted);
          font-size: 0.8125rem;
          text-decoration: none;
          transition: background-color var(--duration-control) var(--ease-out),
            color var(--duration-control) var(--ease-out);
        }
        .nav-link:hover {
          background: var(--surface-2);
          color: var(--fg);
        }
        .nav-link-active {
          background: var(--surface-2);
          border-color: var(--border);
          color: var(--fg);
          font-weight: 500;
        }
        .nav-link-active svg {
          color: var(--fg);
        }
      `}</style>
    </aside>
  );
}
