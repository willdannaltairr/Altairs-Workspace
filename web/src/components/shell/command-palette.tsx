"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Command } from "cmdk";
import {
  BookOpen,
  Bot,
  CalendarDays,
  Flame,
  FolderKanban,
  Goal,
  House,
  Library,
  ListChecks,
  Moon,
  Palette,
  Plus,
  Search,
  Settings,
  Wallet,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "@/components/theme/theme-provider";

type Item = {
  id: string;
  label: string;
  group: string;
  icon: typeof House;
  run: () => void;
  keywords?: string;
};

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const nav = useTranslations("nav");
  const t = useTranslations("palette");
  const { toggleMode, setTaste } = useTheme();
  const [search, setSearch] = useState("");

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const items = useMemo<Item[]>(() => {
    const go = (href: string) => () => {
      onClose();
      router.push(href);
    };

    return [
      { id: "go-home", label: nav("dashboard"), group: t("groupGo"), icon: House, run: go("/") },
      { id: "go-today", label: nav("today"), group: t("groupGo"), icon: ListChecks, run: go("/today") },
      { id: "go-calendar", label: nav("calendar"), group: t("groupGo"), icon: CalendarDays, run: go("/calendar") },
      { id: "go-habits", label: nav("habits"), group: t("groupGo"), icon: Flame, run: go("/habits") },
      { id: "go-goals", label: nav("goals"), group: t("groupGo"), icon: Goal, run: go("/goals") },
      { id: "go-projects", label: nav("projects"), group: t("groupGo"), icon: FolderKanban, run: go("/projects") },
      { id: "go-notes", label: nav("notes"), group: t("groupGo"), icon: BookOpen, run: go("/notes") },
      { id: "go-library", label: nav("library"), group: t("groupGo"), icon: Library, run: go("/library") },
      { id: "go-finance", label: nav("finance"), group: t("groupGo"), icon: Wallet, run: go("/finance") },
      { id: "go-jarvis", label: nav("jarvis"), group: t("groupGo"), icon: Bot, run: go("/jarvis") },
      { id: "go-tastes", label: "My Taste", group: t("groupGo"), icon: Palette, run: go("/tastes") },
      { id: "go-settings", label: nav("settings"), group: t("groupGo"), icon: Settings, run: go("/settings") },
      {
        id: "capture",
        label: t("quickCapture"),
        group: t("groupAction"),
        icon: Plus,
        keywords: "tambah catatan inbox cepat",
        run: () => {
          onClose();
          router.push("/notes?capture=1");
        },
      },
      {
        id: "theme-mode",
        label: t("toggleMode"),
        group: t("groupAction"),
        icon: Moon,
        keywords: "dark light tema",
        run: () => {
          toggleMode();
          onClose();
        },
      },
      {
        id: "taste-noir",
        label: "Taste: Minimal Noir",
        group: t("groupTaste"),
        icon: Palette,
        run: () => {
          setTaste("noir");
          onClose();
        },
      },
      {
        id: "taste-cowboy",
        label: "Taste: Cowboy Western",
        group: t("groupTaste"),
        icon: Palette,
        run: () => {
          setTaste("cowboy");
          onClose();
        },
      },
      {
        id: "taste-marble",
        label: "Taste: Greek Marble",
        group: t("groupTaste"),
        icon: Palette,
        run: () => {
          setTaste("marble");
          onClose();
        },
      },
      {
        id: "taste-wabi",
        label: "Taste: Wabi-Sabi",
        group: t("groupTaste"),
        icon: Palette,
        run: () => {
          setTaste("wabi");
          onClose();
        },
      },
      {
        id: "taste-cyber",
        label: "Taste: Cyber Noir",
        group: t("groupTaste"),
        icon: Palette,
        run: () => {
          setTaste("cyber");
          onClose();
        },
      },
    ];
  }, [onClose, router, setTaste, toggleMode, nav, t]);

  if (!open) return null;

  const groups = [t("groupGo"), t("groupAction"), t("groupTaste")];
  const filtered = items.filter((item) => {
    const haystack = `${item.label} ${item.keywords ?? ""}`.toLowerCase();
    return haystack.includes(search.toLowerCase());
  });

  return (
    <div
      className="palette-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <Command className="palette" label="Command palette" loop>
        <div className="palette-input-wrap">
          <Search size={17} aria-hidden="true" className="muted" />
          <Command.Input
            autoFocus
            value={search}
            onValueChange={setSearch}
            placeholder={t("placeholder")}
            className="palette-input"
          />
          <kbd className="palette-kbd">Esc</kbd>
        </div>

        <Command.List className="palette-list">
          <Command.Empty className="palette-empty">{t("empty")}</Command.Empty>

          {groups.map((group) => {
            const groupItems = filtered.filter((item) => item.group === group);
            if (groupItems.length === 0) return null;
            return (
              <Command.Group key={group} heading={group} className="palette-group">
                {groupItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Command.Item
                      key={item.id}
                      value={item.label}
                      onSelect={() => item.run()}
                      className="palette-item"
                    >
                      <Icon size={16} aria-hidden="true" />
                      <span>{item.label}</span>
                    </Command.Item>
                  );
                })}
              </Command.Group>
            );
          })}
        </Command.List>

        <div className="palette-foot">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> {t("footNavigate")}
          </span>
          <span>
            <kbd>Enter</kbd> {t("footSelect")}
          </span>
          <span>
            <kbd>Alt</kbd>+<kbd>Space</kbd> {t("footOpen")}
          </span>
        </div>
      </Command>

      <style>{`
        .palette-overlay {
          position: fixed;
          inset: 0;
          z-index: 60;
          display: grid;
          place-items: start center;
          padding: 12vh var(--space-4) var(--space-4);
          background: rgb(0 0 0 / 0.45);
          backdrop-filter: blur(6px);
          animation: paletteFade 160ms var(--ease-out);
        }
        .palette {
          width: min(620px, 100%);
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--radius-card);
          box-shadow: 0 28px 80px rgb(0 0 0 / 0.45);
          overflow: hidden;
          animation: paletteRise 200ms var(--ease-out);
        }
        .palette-input-wrap {
          display: flex;
          align-items: center;
          gap: var(--space-3);
          padding: var(--space-3) var(--space-4);
          border-bottom: 1px solid var(--border);
        }
        .palette-input {
          flex: 1;
          min-height: 32px;
          background: transparent;
          border: none;
          outline: none;
          color: var(--fg);
          font-size: var(--text-base);
        }
        .palette-kbd,
        .palette-foot kbd {
          font-family: var(--font-body);
          font-size: 0.6875rem;
          padding: 2px 6px;
          border: 1px solid var(--border);
          border-radius: 5px;
          color: var(--muted);
        }
        .palette-list {
          max-height: min(52vh, 420px);
          overflow-y: auto;
          padding: var(--space-2);
        }
        .palette-group [cmdk-group-heading] {
          padding: var(--space-2) var(--space-2) var(--space-1);
          font-size: 0.6875rem;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--muted);
        }
        .palette-item {
          display: flex;
          align-items: center;
          gap: var(--space-3);
          padding: 10px var(--space-3);
          min-height: 40px;
          border-radius: 8px;
          font-size: var(--text-sm);
          color: var(--muted);
          cursor: pointer;
        }
        .palette-item[data-selected="true"] {
          background: color-mix(in srgb, var(--accent) 14%, transparent);
          color: var(--fg);
        }
        .palette-item[data-selected="true"] svg {
          color: var(--accent);
        }
        .palette-empty {
          padding: var(--space-6);
          text-align: center;
          color: var(--muted);
          font-size: var(--text-sm);
        }
        .palette-foot {
          display: flex;
          flex-wrap: wrap;
          gap: var(--space-4);
          padding: var(--space-3) var(--space-4);
          border-top: 1px solid var(--border);
          font-size: 0.6875rem;
          color: var(--muted);
        }
        @keyframes paletteFade {
          from { opacity: 0; }
        }
        @keyframes paletteRise {
          from { opacity: 0; transform: translateY(-6px) scale(0.99); }
        }
      `}</style>
    </div>
  );
}
