"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowDown, ArrowUp, GripVertical, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";

export type WidgetSection = { id: string; label: string; node: ReactNode };

const ORDER_KEY = "altair-widget-order";

function subscribeStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

export function WidgetOrder({ sections }: { sections: WidgetSection[] }) {
  const t = useTranslations("dashboard");
  const savedOrder = useSyncExternalStore(
    subscribeStorage,
    () => {
      try {
        return localStorage.getItem(ORDER_KEY);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const [override, setOverride] = useState<string[] | null>(null);
  const [editing, setEditing] = useState(false);

  const defaultIds = sections.map((section) => section.id);
  const activeOrder = override ?? (savedOrder ? savedOrder.split(",").filter(Boolean) : defaultIds);
  const orderedIds = [...activeOrder.filter((id) => defaultIds.includes(id)), ...defaultIds.filter((id) => !activeOrder.includes(id))];
  const byId = new Map(sections.map((section) => [section.id, section]));

  function applyOrder(next: string[]) {
    try {
      localStorage.setItem(ORDER_KEY, next.join(","));
    } catch {
      // Override state tetap berlaku untuk sesi ini.
    }
    setOverride(next);
  }

  function move(index: number, direction: -1 | 1) {
    const next = [...orderedIds];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    applyOrder(next);
  }

  return (
    <>
      <div className="widget-toolbar">
        <button type="button" className="btn btn-ghost widget-toggle" onClick={() => setEditing((value) => !value)} aria-pressed={editing}>
          <GripVertical size={14} aria-hidden="true" />
          {t("reorder")}
        </button>
        {editing ? (
          <button
            type="button"
            className="btn btn-ghost widget-reset"
            onClick={() => applyOrder(defaultIds)}
          >
            <RotateCcw size={14} aria-hidden="true" />
            {t("resetOrder")}
          </button>
        ) : null}
      </div>

      <div className="widget-stack">
        {orderedIds.map((id, index) => {
          const section = byId.get(id);
          if (!section) return null;
          return (
            <div key={id} className={`widget-slot${editing ? " widget-slot-editing" : ""}`}>
              {editing ? (
                <div className="widget-controls">
                  <span className="widget-name">{section.label}</span>
                  <button type="button" className="widget-move" onClick={() => move(index, -1)} disabled={index === 0} aria-label={t("moveUp")}>
                    <ArrowUp size={14} aria-hidden="true" />
                  </button>
                  <button type="button" className="widget-move" onClick={() => move(index, 1)} disabled={index === orderedIds.length - 1} aria-label={t("moveDown")}>
                    <ArrowDown size={14} aria-hidden="true" />
                  </button>
                </div>
              ) : null}
              {section.node}
            </div>
          );
        })}
      </div>

      <style>{`
        .widget-toolbar {
          display: flex;
          flex-wrap: wrap;
          gap: var(--space-2);
        }
        .widget-toggle, .widget-reset { min-height: 36px; font-size: var(--text-xs); }
        .widget-stack { display: grid; gap: var(--space-6); align-content: start; }
        .widget-slot { display: grid; gap: var(--space-3); min-width: 0; }
        .widget-slot-editing {
          outline: 1px dashed color-mix(in srgb, var(--accent) 55%, var(--border));
          outline-offset: 6px;
          border-radius: var(--radius-card);
        }
        .widget-controls {
          display: flex;
          align-items: center;
          gap: var(--space-2);
          font-size: var(--text-xs);
          color: var(--muted);
        }
        .widget-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .widget-move {
          display: grid;
          place-items: center;
          width: 36px;
          height: 36px;
          border-radius: 10px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--fg);
          cursor: pointer;
        }
        .widget-move:disabled { opacity: 0.4; cursor: default; }
      `}</style>
    </>
  );
}
