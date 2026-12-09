"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, House, ListChecks, BookOpen, Library } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", labelKey: "home", icon: House },
  { href: "/today", labelKey: "today", icon: ListChecks },
  { href: "/notes", labelKey: "notes", icon: BookOpen },
  { href: "/library", labelKey: "library", icon: Library },
  { href: "/jarvis", labelKey: "jarvis", icon: Bot },
] as const;

export function MobileTabs() {
  const t = useTranslations("shell");
  const nav = useTranslations("nav");
  const pathname = usePathname();

  return (
    <nav className="mobile-tabs" aria-label={t("mobileNav")}>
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
            <span>{tab.labelKey === "home" ? t("home") : nav(tab.labelKey)}</span>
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
