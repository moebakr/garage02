// Service Worker: App-Hülle offline verfügbar, Daten immer frisch aus dem Netz.
const VERSION = "g2-v24";
const SHELL = ["./", "index.html", "styles.css", "app.js", "data.js", "i18n.js", "config.js", "vendor/supabase.js",
  "manifest.webmanifest", "icons/icon.svg", "icons/apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Netz zuerst (immer neueste Version, am Browser-Cache vorbei nachfragen), bei Funkloch aus dem Cache
  const req = e.request.mode === "navigate" ? e.request : new Request(e.request, { cache: "no-cache" });
  e.respondWith(fetch(req).then(r => {
    const copy = r.clone();
    caches.open(VERSION).then(c => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request)));
});

// Push-Nachrichten von der Dauer-Suche (PC): anzeigen, Antippen öffnet das Auto in der App
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "GARAGE / 02", {
    body: d.body || "", tag: d.tag || undefined, renotify: !!d.tag, lang: d.lang || "de",
    data: { url: d.url || "./" }, icon: "icons/icon-192.png", badge: "icons/icon-192.png",
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) {
      if (c.url.startsWith(self.registration.scope) && "focus" in c) { c.postMessage({ type: "open", url }); return c.focus(); }
    }
    return self.clients.openWindow(url);
  }));
});
