"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, Star } from "lucide-react";
import { NEWS_CATEGORIES, type NewsItem } from "@/lib/news";

const FAV_KEY = "altair-news-favorites";

function subscribeStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

export function NewsPanel({ items, errors }: { items: NewsItem[]; errors: string[] }) {
  const t = useTranslations("life");
  const saved = useSyncExternalStore(
    subscribeStorage,
    () => {
      try {
        return localStorage.getItem(FAV_KEY);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const [override, setOverride] = useState<string[] | null>(null);
  const favorites = useMemo(
    () => override ?? (saved ? saved.split(",").filter(Boolean) : []),
    [override, saved],
  );
  const [onlyFav, setOnlyFav] = useState(false);

  const visible = useMemo(
    () => (onlyFav && favorites.length > 0 ? items.filter((i) => favorites.includes(i.category)) : items),
    [items, onlyFav, favorites],
  );

  function toggleFavorite(id: string) {
    const next = favorites.includes(id) ? favorites.filter((f) => f !== id) : [...favorites, id];
    try {
      localStorage.setItem(FAV_KEY, next.join(","));
    } catch {
      // Override sesi di bawah tetap berlaku.
    }
    setOverride(next);
  }

  return (
    <div className="news-wrap">
      <div className="news-filters">
        <button type="button" className={`chip${!onlyFav ? " chip-active" : ""}`} onClick={() => setOnlyFav(false)} aria-pressed={!onlyFav}>
          {t("allNews")}
        </button>
        <button type="button" className={`chip${onlyFav ? " chip-active" : ""}`} onClick={() => setOnlyFav(true)} aria-pressed={onlyFav}>
          ★ {t("favoriteNews")}
        </button>
        {NEWS_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`chip${favorites.includes(cat.id) ? " chip-active" : ""}`}
            onClick={() => toggleFavorite(cat.id)}
            aria-pressed={favorites.includes(cat.id)}
            title={t("favoriteNews")}
          >
            <Star size={11} aria-hidden="true" /> {cat.label}
          </button>
        ))}
      </div>

      {errors.length > 0 ? (
        <p className="muted news-error" role="status">{errors.slice(0, 2).join(" · ")}</p>
      ) : null}

      {visible.length === 0 ? (
        <p className="muted news-empty">{t("noNews")}</p>
      ) : (
        <ul className="news-list">
          {visible.map((item, i) => (
            <li key={`${item.link}-${i}`} className="news-item">
              <a href={item.link} target="_blank" rel="noreferrer" className="news-title">
                {item.title} <ExternalLink size={12} aria-hidden="true" />
              </a>
              <span className="muted news-meta">
                {item.source}
                {item.published ? ` · ${item.published}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}

      <style>{`
        .news-wrap { display: grid; gap: var(--space-4); }
        .news-filters { display: flex; flex-wrap: wrap; gap: var(--space-2); }
        .chip {
          display: inline-flex; align-items: center; gap: 5px; min-height: 32px; padding: 0 var(--space-3);
          border: 1px solid var(--border); border-radius: 999px; background: transparent;
          color: var(--muted); font-size: var(--text-xs); cursor: pointer; font-family: var(--font-body);
        }
        .chip-active { color: var(--accent); border-color: color-mix(in srgb, var(--accent) 55%, var(--border)); }
        .news-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
        .news-item { display: grid; gap: 1px; padding: var(--space-2) 0; border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent); }
        .news-item:last-child { border-bottom: none; }
        .news-title { color: var(--fg); text-decoration: none; font-size: var(--text-sm); font-weight: 600; }
        .news-title:hover { color: var(--accent); }
        .news-meta { font-size: var(--text-xs); }
        .news-empty, .news-error { font-size: var(--text-sm); }
      `}</style>
    </div>
  );
}
