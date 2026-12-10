"use client";

import { useEffect, useState } from "react";
import { Command, Moon, Palette, Sun } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "@/components/theme/theme-provider";
import { TASTE_PRESETS } from "@/lib/taste/presets";
import { CommandPalette } from "@/components/shell/command-palette";
import { LocaleSwitcher } from "@/components/shell/locale-switcher";
import { QuickCapture } from "@/components/shell/quick-capture";
import { NotificationBell } from "@/components/shell/notification-bell";

const INTL_LOCALE: Record<string, string> = { id: "id-ID", en: "en-US", ja: "ja-JP", ru: "ru-RU" };

export function Topbar() {
  const t = useTranslations("shell");
  const locale = useLocale();
  const { mode, toggleMode, taste, setTaste } = useTheme();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [tasteOpen, setTasteOpen] = useState(false);
  const [clock, setClock] = useState<string>("");

  useEffect(() => {
    const timeZone = document.cookie.match(/altair-timezone=([^;]+)/)?.[1] ?? "Asia/Jakarta";
    const tick = () =>
      setClock(
        new Intl.DateTimeFormat(INTL_LOCALE[locale] ?? "id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: decodeURIComponent(timeZone),
        }).format(new Date()),
      );
    tick();
    const timer = window.setInterval(tick, 30_000);
    return () => window.clearInterval(timer);
  }, [locale]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
      if (event.altKey && event.code === "Space") {
        // Fase 3: Alt+Space adalah quick capture ke inbox (Ctrl+K tetap palette).
        event.preventDefault();
        setCaptureOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <header className="topbar">
        <button
          type="button"
          className="topbar-search"
          onClick={() => setPaletteOpen(true)}
          aria-label={t("searchLabel")}
        >
          <Command size={15} aria-hidden="true" />
          <span>{t("search")}</span>
          <kbd>Ctrl K</kbd>
        </button>

        <div className="topbar-right">
          <span className="topbar-clock" aria-label={t("clockLabel")}>
            {clock}
          </span>
          <NotificationBell />
          <LocaleSwitcher />

          <div className="taste-wrap">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setTasteOpen((open) => !open)}
              aria-label={t("tasteLabel")}
              aria-expanded={tasteOpen}
              aria-haspopup="menu"
            >
              <Palette size={17} aria-hidden="true" />
            </button>
            {tasteOpen ? (
              <div className="taste-menu" role="menu">
                <p className="eyebrow taste-heading">My Taste</p>
                {TASTE_PRESETS.map((preset) => (
                  <button
                    key={preset.slug}
                    type="button"
                    role="menuitemradio"
                    aria-checked={taste === preset.slug}
                    className={`taste-item${taste === preset.slug ? " taste-item-active" : ""}`}
                    onClick={() => {
                      setTaste(preset.slug);
                      setTasteOpen(false);
                    }}
                  >
                    <span
                      className="taste-swatch"
                      style={{
                        background: `linear-gradient(135deg, ${preset.preview.bg} 0 55%, ${preset.preview.accent} 55% 75%, ${preset.preview.accent2} 75%)`,
                      }}
                      aria-hidden="true"
                    />
                    <span>
                      <strong>{preset.name}</strong>
                      <small className="muted">{preset.era}</small>
                    </span>
                  </button>
                ))}
                <a href="/tastes" className="taste-all">
                  {t("manageTastes")}
                </a>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={toggleMode}
            aria-label={mode === "dark" ? t("darkOn") : t("darkOff")}
          >
            {mode === "dark" ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
          </button>

          <form action="/api/auth/logout" method="post">
            <button type="submit" className="icon-btn" aria-label={t("logout")}>
              {/* Ikon pintu dibuat inline agar tidak menambah import */}
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </form>
        </div>
      </header>

      <CommandPalette key={paletteOpen ? "open" : "closed"} open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <QuickCapture open={captureOpen} onClose={() => setCaptureOpen(false)} />

      <style>{`
        .topbar {
          position: sticky;
          top: 0;
          z-index: 30;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: var(--space-4);
          padding: var(--space-3) var(--space-4);
          border-bottom: 1px solid var(--border);
          background: color-mix(in srgb, var(--bg) 82%, transparent);
          backdrop-filter: blur(14px);
        }
        .topbar-search {
          display: flex;
          align-items: center;
          gap: var(--space-2);
          min-height: 38px;
          padding: 0 var(--space-3);
          background: var(--surface);
          color: var(--muted);
          border: 1px solid var(--border);
          border-radius: 8px;
          font-size: var(--text-sm);
          cursor: pointer;
          transition: border-color var(--duration-control) var(--ease-out);
        }
        .topbar-search:hover {
          border-color: color-mix(in srgb, var(--accent) 45%, var(--border));
        }
        .topbar-search span {
          display: none;
        }
        .topbar-search kbd {
          display: none;
          font-family: var(--font-body);
          font-size: 0.6875rem;
          padding: 2px 6px;
          border: 1px solid var(--border);
          border-radius: 5px;
          color: var(--muted);
        }
        .topbar-right {
          display: flex;
          align-items: center;
          gap: var(--space-2);
        }
        .topbar-clock {
          display: none;
          font-variant-numeric: tabular-nums;
          font-size: var(--text-sm);
          letter-spacing: 0.04em;
        }
        .icon-btn {
          display: grid;
          place-items: center;
          width: 38px;
          height: 38px;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--muted);
          cursor: pointer;
          transition: background-color var(--duration-control) var(--ease-out),
            color var(--duration-control) var(--ease-out);
        }
        .icon-btn:hover {
          background: var(--surface-2);
          color: var(--fg);
        }
        .taste-wrap {
          position: relative;
        }
        .taste-menu {
          position: absolute;
          right: 0;
          top: calc(100% + 8px);
          width: 268px;
          padding: var(--space-3);
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--radius-card);
          box-shadow: 0 18px 40px rgb(0 0 0 / 0.28);
          display: grid;
          gap: 2px;
          z-index: 40;
        }
        .taste-heading {
          padding: 0 var(--space-2) var(--space-2);
        }
        .taste-item {
          display: flex;
          align-items: center;
          gap: var(--space-3);
          width: 100%;
          padding: var(--space-2);
          border: 1px solid transparent;
          border-radius: 8px;
          background: transparent;
          color: var(--fg);
          text-align: left;
          cursor: pointer;
          font-size: var(--text-sm);
        }
        .taste-item:hover {
          background: var(--surface-2);
        }
        .taste-item-active {
          border-color: color-mix(in srgb, var(--accent) 55%, var(--border));
        }
        .taste-item strong {
          display: block;
          font-weight: 600;
        }
        .taste-item small {
          font-size: 0.6875rem;
        }
        .taste-swatch {
          width: 34px;
          height: 34px;
          border-radius: 8px;
          border: 1px solid var(--border);
          flex: 0 0 34px;
        }
        .taste-all {
          display: block;
          margin-top: var(--space-2);
          padding: var(--space-2);
          border-top: 1px solid var(--border);
          font-size: var(--text-xs);
          color: var(--muted);
          text-decoration: none;
        }
        .taste-all:hover {
          color: var(--fg);
        }
        @media (min-width: 640px) {
          .topbar-search span { display: inline; }
          .topbar-search kbd { display: inline; }
          .topbar-clock { display: inline; }
        }
        @media (min-width: 1024px) {
          .topbar {
            padding: var(--space-3) var(--space-8);
          }
          .topbar-search {
            width: 320px;
          }
        }
      `}</style>
    </>
  );
}
