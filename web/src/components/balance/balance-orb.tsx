"use client";

import { Component, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { Leaf } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "@/components/theme/theme-provider";
import { tasteBySlug } from "@/lib/taste/presets";
import type { OrbSceneKind } from "./orb-scene";

const OrbScene = dynamic(() => import("./orb-scene").then((m) => m.OrbScene), { ssr: false });

const ECO_KEY = "altair-orb-eco";

class OrbBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function OrbSvgFallback() {
  return (
    <svg viewBox="0 0 120 120" className="orb-svg" aria-hidden="true">
      <defs>
        <radialGradient id="orb-g" cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="var(--accent-2)" />
          <stop offset="55%" stopColor="var(--accent)" />
          <stop offset="100%" stopColor="var(--border)" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="40" fill="url(#orb-g)" />
      <ellipse cx="60" cy="60" rx="54" ry="16" fill="none" stroke="var(--accent)" strokeWidth="1.4" opacity="0.7" transform="rotate(-18 60 60)" />
      <circle cx="48" cy="46" r="7" fill="var(--accent-2)" opacity="0.85" />
      <style>{`.orb-svg { width: 100%; height: 100%; }`}</style>
    </svg>
  );
}

function subscribeStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}
function subscribeReducedMotion(onStoreChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onStoreChange);
  return () => query.removeEventListener("change", onStoreChange);
}

export function BalanceOrb({ score }: { score?: number | null }) {
  const t = useTranslations("orb");
  const { taste, mode } = useTheme();
  const savedEco = useSyncExternalStore(
    subscribeStorage,
    () => {
      try {
        return localStorage.getItem(ECO_KEY);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
  const [ecoOverride, setEcoOverride] = useState<boolean | null>(null);
  const eco = ecoOverride ?? (savedEco !== null ? savedEco === "1" : reducedMotion);
  const [visible, setVisible] = useState(true);
  const scene: OrbSceneKind = (tasteBySlug(taste)?.scene as OrbSceneKind | undefined) ?? "minimal";

  useEffect(() => {
    function onVisibility() {
      setVisible(document.visibilityState === "visible");
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  function toggleEco() {
    const next = !eco;
    try {
      localStorage.setItem(ECO_KEY, next ? "1" : "0");
    } catch {
      // Pilihan tetap berlaku untuk sesi ini lewat override di bawah.
    }
    setEcoOverride(next);
  }

  const use3d = !eco;

  return (
    <div className="orb-wrap">
      <div className="orb-stage" role="img" aria-label={t("label")}>
        {use3d ? (
          <OrbBoundary fallback={<OrbSvgFallback />}>
            <OrbScene key={`${scene}-${mode}`} scene={scene} score={score ?? null} active={visible} />
          </OrbBoundary>
        ) : (
          <OrbSvgFallback />
        )}
      </div>
      <button
        type="button"
        className="orb-eco-btn"
        onClick={toggleEco}
        aria-pressed={eco}
        aria-label={eco ? t("ecoOn") : t("ecoOff")}
        title={eco ? t("ecoOn") : t("ecoOff")}
      >
        <Leaf size={13} aria-hidden="true" />
        <span>{t("eco")}</span>
      </button>

      <style>{`
        .orb-wrap { display: grid; justify-items: center; gap: var(--space-2); }
        .orb-stage { width: 132px; height: 132px; }
        .orb-stage canvas { display: block; }
        .orb-eco-btn {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          min-height: 28px;
          padding: 0 var(--space-2);
          border: 1px solid var(--border);
          border-radius: 999px;
          background: transparent;
          color: var(--muted);
          font-size: 0.6875rem;
          cursor: pointer;
          transition: background-color var(--duration-control) var(--ease-out), color var(--duration-control) var(--ease-out);
        }
        .orb-eco-btn:hover { background: var(--surface-2); color: var(--fg); }
        .orb-eco-btn[aria-pressed="true"] { color: var(--accent); border-color: color-mix(in srgb, var(--accent) 55%, var(--border)); }
      `}</style>
    </div>
  );
}
