const CACHE = "bm-v4";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];
const NET_TIMEOUT_MS = 3000;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Réseau d'abord, mais au plus 3 secondes : au-delà, on sert le cache (le réseau continue
// en arrière-plan pour mettre le cache à jour). Seules les réponses réussies sont mises en cache.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const net = fetch(e.request).then(r => {
    if (r && r.ok) {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
    }
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const timeout = new Promise(res => setTimeout(() => res(null), NET_TIMEOUT_MS));
    try {
      const r = await Promise.race([net, timeout]);
      if (r && r.ok) return r;
    } catch (_) {}
    const cached = (await caches.match(e.request)) || (await caches.match("./index.html"));
    return cached || net;
  })());
});
