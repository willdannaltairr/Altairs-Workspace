/* Altair's Workspace — service worker manual (Fase 7).
   Strategi: navigasi network-first (fallback cache → halaman login
   ter-cache), aset _next cache-first, API selalu jaringan. */
const CACHE = "altair-v2";
const PRECACHE = ["/login", "/icon.svg", "/manifest.webmanifest", "/robots.txt"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
      .catch(() => undefined),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigasi halaman: jaringan dulu, lalu cache halaman itu, lalu login ter-cache.
  // Hanya respons /login yang disimpan sebagai fallback — menyimpan semua
  // halaman di kunci "/login" membuat halaman terakhir selalu hidup kembali
  // saat jaringan/server bermasalah (terlihat seperti navigasi macet).
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (url.pathname === "/login" && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put("/login", copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(async () => {
          const cached = (await caches.match(request)) ?? (await caches.match("/login"));
          return cached ?? Response.error();
        }),
    );
    return;
  }

  // Aset statis Next: cache-first, perbarui di latar.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
            return response;
          }),
      ),
    );
    return;
  }

  // API & lainnya: jaringan saja (data pribadi tidak boleh basi dari cache).
});

self.addEventListener("push", (event) => {
  let payload = { title: "Altair's Workspace", body: "", url: "/" };
  try {
    payload = { ...payload, ...(event.data ? event.data.json() : {}) };
  } catch {
    // Payload teks biasa tetap ditampilkan sebagai body.
    if (event.data) payload.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icon.svg",
      data: { url: payload.url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          client.navigate(target);
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
