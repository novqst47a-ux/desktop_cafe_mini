// Keeps the last page that was fetched, so the app opens with no network (the app itself is one
// file and talks to no server). The network is asked first: a new version shows the next time
// the app is opened online, and the kept copy is used only when the network does not answer.
const CACHE = "cafe";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    (async () => {
      try {
        const fresh = await fetch(request);
        // The page gets its answer at once, and the copy is put away beside it. Never wait for
        // the copy first. While Chrome wakes this worker up it already asks for the page itself,
        // and shares that one answer with the worker: with a page this large the two then wait
        // for each other, and the app does not open (docs/WEBAPP_PLAN.md, chapter 21).
        if (fresh.ok) event.waitUntil(keep(request, fresh.clone()));
        return fresh;
      } catch (error) {
        const cache = await caches.open(CACHE);
        const kept = await cache.match(request, { ignoreSearch: true });
        if (kept) return kept;
        throw error;
      }
    })(),
  );
});

/** Puts `copy` away for when there is no network. When that fails, the copy from before stays. */
async function keep(request, copy) {
  try {
    const cache = await caches.open(CACHE);
    await cache.put(request, copy);
  } catch (error) {
    console.warn("no copy kept for offline", error);
  }
}
