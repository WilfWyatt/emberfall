/* Emberfall service worker.
 * The Vite plugin in vite.config.ts copies this file to dist/sw.js and
 * fills in the build version and the precache list for each build.
 * Every path here is relative, so it resolves against the worker's own
 * location. The same file works at a domain root or on a sub-path.
 */
const VERSION = '__VERSION__';
const CACHE = `emberfall-${VERSION}`;
const PRECACHE = __PRECACHE__;
const SHELL = 'index.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('emberfall-') && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Hosts can add headers such as "Vary: Origin" to cached files. Ignore Vary so the
  // same cached copy answers every request for that URL.
  const match = (query, options) => caches.match(query, { ignoreVary: true, ...options });

  // Page loads: try the network for the newest app, fall back to the cached shell offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          // A server error (for example 502 from a sleeping host) still counts as offline.
          if (!response.ok) return (await match(SHELL)) || response;
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(SHELL, copy)));
          return response;
        })
        .catch(async () => (await match(SHELL)) || Response.error()),
    );
    return;
  }

  // Built files and static files: cache first, then fill the cache from the network.
  event.respondWith(
    match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    }),
  );
});
