const PREFIX = "share-portal-static-";
const CACHE = `${PREFIX}v2`;
const MAX_ENTRIES = 80;
const MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const OFFLINE = "/offline.html";
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(OFFLINE))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(PREFIX) && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/")
  )
    return;
  // Nunca guardar HTML autenticado, respostas da API ou documentos financeiros.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(OFFLINE)) || Response.error()),
    );
    return;
  }
  if (
    !url.pathname.startsWith("/assets/") &&
    !/^\/icon-.*\.png$/.test(url.pathname) &&
    url.pathname !== "/apple-touch-icon.png"
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      const stored = Number(cached?.headers.get("x-portal-cached-at") || 0);
      if (cached && Date.now() - stored < MAX_AGE) return cached;
      if (cached) await cache.delete(request);
      const response = await fetch(request);
      if (response.ok && response.type !== "opaque") {
        const headers = new Headers(response.headers);
        headers.set("x-portal-cached-at", String(Date.now()));
        const copy = new Response(await response.clone().arrayBuffer(), {
          status: response.status,
          statusText: response.statusText,
          headers,
        });
        await cache.put(request, copy);
        const keys = (await cache.keys()).filter((key) => new URL(key.url).pathname !== OFFLINE);
        await Promise.all(
          keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES)).map((key) => cache.delete(key)),
        );
      }
      return response;
    })(),
  );
});
