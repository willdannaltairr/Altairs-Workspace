"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Download, X } from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "altair-install-dismissed";

function subscribeStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

export function InstallPrompt() {
  const t = useTranslations("life");
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const savedDismissed = useSyncExternalStore(
    subscribeStorage,
    () => {
      try {
        return localStorage.getItem(DISMISS_KEY);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const [dismissedOverride, setDismissedOverride] = useState(false);
  const dismissed = dismissedOverride || savedDismissed === "1";

  useEffect(() => {
    function onPrompt(event: Event) {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    }
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!deferred || dismissed) return null;

  async function install() {
    await deferred?.prompt();
    const choice = await deferred?.userChoice.catch(() => null);
    if (choice?.outcome === "accepted") setDeferred(null);
  }

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Sesi ini tetap ditutup lewat state.
    }
    setDismissedOverride(true);
  }

  return (
    <div className="install-prompt" role="region" aria-label={t("installApp")}>
      <button type="button" className="btn btn-primary install-btn" onClick={() => void install()}>
        <Download size={14} aria-hidden="true" /> {t("installApp")}
      </button>
      <button type="button" className="install-close" onClick={dismiss} aria-label={t("installDismiss")}>
        <X size={14} aria-hidden="true" />
      </button>
      <style>{`
        .install-prompt {
          position: fixed;
          left: 50%; transform: translateX(-50%);
          bottom: calc(150px + env(safe-area-inset-bottom));
          z-index: 37;
          display: flex; align-items: center; gap: var(--space-2);
          padding: var(--space-2);
          border: 1px solid var(--border); border-radius: 999px;
          background: color-mix(in srgb, var(--surface) 94%, transparent);
          backdrop-filter: blur(16px);
          box-shadow: 0 14px 36px rgb(0 0 0 / 0.25);
        }
        .install-btn { min-height: 38px; font-size: var(--text-xs); }
        .install-close {
          display: grid; place-items: center; width: 32px; height: 32px;
          border-radius: 999px; border: none; background: transparent;
          color: var(--muted); cursor: pointer;
        }
        .install-close:hover { color: var(--fg); background: var(--surface-2); }
        @media (min-width: 1024px) { .install-prompt { bottom: var(--space-6); } }
      `}</style>
    </div>
  );
}
