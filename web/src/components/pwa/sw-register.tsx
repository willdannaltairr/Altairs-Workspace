"use client";

import { useEffect } from "react";

/** Daftarkan service worker manual setelah halaman stabil. */
export function SwRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") {
      // Di dev, SW lama menyajikan chunk basi (cache-first) dan membuat
      // navigasi/hidrasi macet. Lepaskan registrasi + cache altair-* di origin ini.
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((r) => r.unregister())))
        .catch(() => undefined);
      if ("caches" in window) {
        window.caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter((key) => key.startsWith("altair-"))
                .map((key) => window.caches.delete(key)),
            ),
          )
          .catch(() => undefined);
      }
      return;
    }
    const timer = window.setTimeout(() => {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, []);
  return null;
}
