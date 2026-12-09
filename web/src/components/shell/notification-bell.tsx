"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Bell } from "lucide-react";

export function NotificationBell() {
  const t = useTranslations("life");
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/notifications", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { unread?: number };
        if (!cancelled && typeof data.unread === "number") setUnread(data.unread);
      } catch {
        // Lonceng tetap bisa diklik untuk membuka pusat notifikasi.
      }
    }
    void load();
    const timer = window.setInterval(load, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <Link href="/notifications" className="bell-link" aria-label={t("notifications")} title={t("notifications")}>
      <Bell size={17} aria-hidden="true" />
      {unread > 0 ? <span className="bell-badge" aria-label={`${unread}`}>{unread > 9 ? "9+" : unread}</span> : null}
      <style>{`
        .bell-link {
          position: relative;
          display: grid; place-items: center;
          width: 38px; height: 38px; border-radius: 10px;
          border: 1px solid transparent; background: transparent;
          color: var(--muted); text-decoration: none;
        }
        .bell-link:hover { background: var(--surface-2); color: var(--fg); }
        .bell-badge {
          position: absolute; top: 2px; right: 2px;
          min-width: 16px; height: 16px; padding: 0 4px;
          display: grid; place-items: center;
          border-radius: 999px; background: var(--danger); color: #fff;
          font-size: 0.5625rem; font-weight: 700; line-height: 1;
        }
      `}</style>
    </Link>
  );
}
