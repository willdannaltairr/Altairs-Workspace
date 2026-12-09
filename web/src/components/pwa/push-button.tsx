"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Bell, BellOff } from "lucide-react";

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(normalized);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
}

export function PushButton() {
  const t = useTranslations("life");
  const [state, setState] = useState<"unknown" | "on" | "off">("unknown");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const supported = "serviceWorker" in navigator && "PushManager" in window;
    const lookup = supported
      ? navigator.serviceWorker.ready.then((registration) => registration.pushManager.getSubscription())
      : Promise.resolve(null);
    lookup
      .then((subscription) => setState(subscription ? "on" : "off"))
      .catch(() => setState("off"));
  }, []);

  async function subscribe() {
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setMessage(t("pushDenied"));
        return;
      }
      const keyResponse = await fetch("/api/push/subscribe");
      const keyData = (await keyResponse.json().catch(() => null)) as { publicKey?: string; error?: string } | null;
      if (!keyResponse.ok || !keyData?.publicKey) {
        setMessage(keyData?.error ?? t("pushUnavailable"));
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey) as BufferSource,
      });
      const saved = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!saved.ok) {
        setMessage(t("pushUnavailable"));
        return;
      }
      setState("on");
    } catch {
      setMessage(t("pushUnavailable"));
    }
  }

  async function unsubscribe() {
    setMessage(null);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        }).catch(() => undefined);
        await subscription.unsubscribe();
      }
      setState("off");
    } catch {
      setMessage(t("pushUnavailable"));
    }
  }

  if (!("PushManager" in window)) {
    return <p className="muted push-unsupported">{t("pushUnsupported")}</p>;
  }

  return (
    <div className="push-wrap">
      {state === "on" ? (
        <button type="button" className="btn btn-ghost push-btn" onClick={() => void unsubscribe()}>
          <BellOff size={14} aria-hidden="true" /> {t("pushDisable")}
        </button>
      ) : (
        <button type="button" className="btn btn-primary push-btn" disabled={state === "unknown"} onClick={() => void subscribe()}>
          <Bell size={14} aria-hidden="true" /> {t("pushEnable")}
        </button>
      )}
      {message ? <span className="push-message" role="status">{message}</span> : null}
      <style>{`
        .push-wrap { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); }
        .push-btn { min-height: 40px; font-size: var(--text-xs); }
        .push-message { font-size: var(--text-xs); color: var(--muted); }
        .push-unsupported { font-size: var(--text-sm); }
      `}</style>
    </div>
  );
}
