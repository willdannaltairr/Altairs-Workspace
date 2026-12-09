"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Bell, BellRing } from "lucide-react";
import { CITIES, computePrayerTimes, nextPrayer, type PrayerName } from "@/lib/prayer";

const CITY_KEY = "altair-prayer-city";
const NOTIF_KEY = "altair-prayer-notif";

function subscribeStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

const ORDER: PrayerName[] = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];
const LABELS: Record<PrayerName, string> = {
  Fajr: "Subuh", Sunrise: "Syuruq", Dhuhr: "Dzuhur", Asr: "Ashar", Maghrib: "Maghrib", Isha: "Isya",
};

export function PrayerPanel() {
  const t = useTranslations("life");
  const savedCity = useSyncExternalStore(
    subscribeStorage,
    () => {
      try {
        return localStorage.getItem(CITY_KEY);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const notifSaved = useSyncExternalStore(
    subscribeStorage,
    () => {
      try {
        return localStorage.getItem(NOTIF_KEY);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const [cityOverride, setCityOverride] = useState<string | null>(null);
  const [notifOverride, setNotifOverride] = useState<boolean | null>(null);
  const [now, setNow] = useState(() => new Date());
  const firedRef = useRef<string | null>(null);

  const cityId = cityOverride ?? savedCity ?? "jakarta";
  const city = CITIES.find((c) => c.id === cityId) ?? CITIES[0];
  const notifyOn = notifOverride ?? notifSaved === "1";

  const schedule = useMemo(() => computePrayerTimes(city.lat, city.lng, now), [city.lat, city.lng, now]);
  const next = useMemo(() => nextPrayer(schedule, now), [schedule, now]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!notifyOn || !("Notification" in window) || Notification.permission !== "granted") return;
    const key = `${next.name}@${next.at.toISOString()}`;
    if (firedRef.current === key) return;
    if (next.at.getTime() - Date.now() <= 1000 && next.at.getTime() - Date.now() > -60_000) {
      new Notification(`${LABELS[next.name]} — ${t("prayerTime")}`, { body: t("prayerTimeBody"), icon: "/icon.svg" });
      firedRef.current = key;
    }
  }, [now, next, notifyOn, t]);

  function chooseCity(id: string) {
    try {
      localStorage.setItem(CITY_KEY, id);
    } catch {
      // Override sesi di bawah tetap berlaku.
    }
    setCityOverride(id);
  }

  async function scheduleNative(): Promise<boolean> {
    try {
      const { Capacitor } = await import("@capacitor/core");
      if (!Capacitor.isNativePlatform()) return false;
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      const permission = await LocalNotifications.requestPermissions();
      if (permission.display !== "granted") return false;
      const ids = ORDER.map((_, i) => i + 1);
      await LocalNotifications.cancel({ notifications: ids.map((id) => ({ id })) }).catch(() => undefined);
      const nowMs = Date.now();
      const upcoming = ORDER.map((name, i) => ({ name, at: schedule[name], id: i + 1 })).filter((p) => p.at.getTime() > nowMs);
      if (upcoming.length > 0) {
        await LocalNotifications.schedule({
          notifications: upcoming.map((p) => ({
            id: p.id,
            title: `${LABELS[p.name]} — ${t("prayerTime")}`,
            body: t("prayerTimeBody"),
            schedule: { at: p.at },
          })),
        });
      }
      return true;
    } catch {
      return false;
    }
  }

  async function cancelNative() {
    try {
      const { Capacitor } = await import("@capacitor/core");
      if (!Capacitor.isNativePlatform()) return;
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      await LocalNotifications.cancel({ notifications: ORDER.map((_, i) => ({ id: i + 1 })) }).catch(() => undefined);
    } catch {
      // Pembatalan browser di bawah tetap berlaku.
    }
  }

  async function toggleNotify() {
    if (!notifyOn) {
      const nativeOk = await scheduleNative();
      if (!nativeOk) {
        if (!("Notification" in window)) return;
        const permission = await Notification.requestPermission();
        if (permission !== "granted") return;
      }
    } else {
      await cancelNative();
    }
    const nextValue = !notifyOn;
    try {
      localStorage.setItem(NOTIF_KEY, nextValue ? "1" : "0");
    } catch {
      // Override sesi tetap berlaku.
    }
    setNotifOverride(nextValue);
  }

  const countdownMs = Math.max(0, next.at.getTime() - now.getTime());
  const countdown = `${Math.floor(countdownMs / 3600000)}:${String(Math.floor((countdownMs % 3600000) / 60000)).padStart(2, "0")}:${String(Math.floor((countdownMs % 60000) / 1000)).padStart(2, "0")}`;
  const fmt = (d: Date) => new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(d);

  return (
    <div className="prayer-panel">
      <div className="prayer-controls">
        <label className="prayer-field">
          <span>{t("city")}</span>
          <select className="field prayer-select" value={city.id} onChange={(e) => chooseCity(e.target.value)} aria-label={t("city")}>
            {CITIES.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <button type="button" className={`btn prayer-notif-btn${notifyOn ? " btn-primary" : " btn-ghost"}`} onClick={() => void toggleNotify()} aria-pressed={notifyOn}>
          {notifyOn ? <BellRing size={14} aria-hidden="true" /> : <Bell size={14} aria-hidden="true" />}
          {notifyOn ? t("prayerNotifOn") : t("prayerNotifOff")}
        </button>
      </div>

      <div className="prayer-next">
        <p className="eyebrow">{t("nextPrayer")}</p>
        <p className="prayer-next-name">{LABELS[next.name]} · {fmt(next.at)}</p>
        <p className="muted prayer-countdown">{countdown}</p>
      </div>

      <ul className="prayer-list">
        {ORDER.map((name) => {
          const isNext = next.name === name && schedule[name] > now;
          const passed = schedule[name] <= now;
          return (
            <li key={name} className={`prayer-row${isNext ? " prayer-row-next" : ""}${passed ? " prayer-row-passed" : ""}`}>
              <span>{LABELS[name]}</span>
              <span className="prayer-time">{fmt(schedule[name])}</span>
            </li>
          );
        })}
      </ul>

      <style>{`
        .prayer-panel { display: grid; gap: var(--space-4); }
        .prayer-controls { display: flex; flex-wrap: wrap; gap: var(--space-3); align-items: end; }
        .prayer-field { display: grid; gap: var(--space-1); font-size: var(--text-xs); color: var(--muted); }
        .prayer-select { min-height: 40px; min-width: 170px; }
        .prayer-notif-btn { min-height: 40px; font-size: var(--text-xs); }
        .prayer-next { display: grid; gap: 2px; padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface-2); }
        .prayer-next-name { font-family: var(--font-display); font-size: 1.5rem; margin: 0; }
        .prayer-countdown { font-variant-numeric: tabular-nums; margin: 0; }
        .prayer-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
        .prayer-row {
          display: flex; justify-content: space-between; gap: var(--space-3);
          padding: var(--space-3); font-size: var(--text-sm);
          border: 1px solid var(--border); border-radius: var(--radius-control); background: var(--surface);
        }
        .prayer-row-next { border-color: var(--accent); }
        .prayer-row-passed { opacity: 0.55; }
        .prayer-time { font-variant-numeric: tabular-nums; font-weight: 600; }
      `}</style>
    </div>
  );
}
