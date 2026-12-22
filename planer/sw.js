// Offline-Cache. Bei Änderungen die Version hochzählen.
const CACHE = "elplaner-v41";
const FILES = ["./", "index.html", "app.js", "config.js", "vendor.js", "manifest.webmanifest",
  "apple-touch-icon.png", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const net = fetch(new Request(u.href, { cache: "no-cache", credentials: "same-origin" })).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  });
  // Schlechtes Netz: nach 3,5 s die gespeicherte Datei (nur exakt dieselbe Version) nehmen
  const slow = new Promise(done => setTimeout(done, 3500)).then(() => caches.match(e.request)).then(hit => hit || net);
  e.respondWith(Promise.race([net, slow]).catch(() => caches.match(e.request, { ignoreSearch: true })));
  e.waitUntil(net.catch(() => {}));
});
