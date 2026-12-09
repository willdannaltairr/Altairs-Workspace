"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, House, ListChecks, BookOpen, Library } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", label: "Home", icon: House },
  { href: "/today", label: "Today", icon: ListChecks },
  { href: "/notes", label: "Catatan", icon: BookOpen },
  { href: "/library", label: "Library", icon: Library },
  { href: "/jarvis", label: "Jarvis", icon: Bot },
] as const;

export function MobileTabs() {
  const pathname = usePathname();

  return (
    <nav className="mobile-tabs" aria-label="Navigasi bawah">
      {TABS.map((tab) => {
        const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
        const Icon = tab.icon;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn("mobile-tab", active && "mobile-tab-active")}
            aria-current={active ? "page" : undefined}
          >
            <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
            <span>{tab.label}</span>
          </Link>
        );
      })}

      <style>{`
        .mobile-tabs {
          position: fixed;
          bottom: 0;
          left: 0;
          right: 0;
          z-index: 40;
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          padding: 6px 8px calc(6px + env(safe-area-inset-bottom));
          background: color-mix(in srgb, var(--surface) 92%, transparent);
          backdrop-filter: blur(18px);
          border-top: 1px solid var(--border);
        }
        .mobile-tab {
          display: grid;
          justify-items: center;
          gap: 3px;
          padding: 6px 0 4px;
          min-height: 48px;
          border-radius: 10px;
          color: var(--muted);
          font-size: 0.6875rem;
          text-decoration: none;
          transition: color var(--duration-control) var(--ease-out);
        }
        .mobile-tab-active {
          color: var(--accent);
        }
        @media (min-width: 1024px) {
          .mobile-tabs {
            display: none;
          }
        }
      `}</style>
    </nav>
  );
}
