"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { LOCALES, LOCALE_COOKIE, LOCALE_LABELS, isLocale } from "@/i18n/config";

export function LocaleSwitcher() {
  const t = useTranslations("shell");
  const locale = useLocale();
  const router = useRouter();

  function onChange(value: string) {
    if (!isLocale(value)) return;
    try {
      localStorage.setItem(LOCALE_COOKIE, value);
    } catch {
      // Cookie tetap menjadi sumber utama di server.
    }
    document.cookie = `${LOCALE_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = value;
    router.refresh();
  }

  return (
    <label className="locale-switcher">
      <span className="locale-label">{t("language")}</span>
      <select
        className="locale-select"
        value={locale}
        onChange={(event) => onChange(event.target.value)}
        aria-label={t("language")}
      >
        {LOCALES.map((code) => (
          <option key={code} value={code}>
            {LOCALE_LABELS[code]}
          </option>
        ))}
      </select>
      <style>{`
        .locale-switcher {
          display: flex;
          align-items: center;
        }
        .locale-label {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        .locale-select {
          min-height: 38px;
          max-width: 112px;
          padding: 0 var(--space-2);
          border-radius: 10px;
          border: 1px solid transparent;
          background: transparent;
          color: var(--muted);
          font-size: var(--text-sm);
          font-family: var(--font-body);
          cursor: pointer;
        }
        .locale-select:hover {
          background: var(--surface-2);
          color: var(--fg);
        }
      `}</style>
    </label>
  );
}
