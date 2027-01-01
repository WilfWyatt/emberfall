/* Emberfall service worker.
 * The Vite plugin in vite.config.ts copies this file to dist/sw.js and
 * fills in the build version and the precache list for each build.
 * Every path here is relative, so it resolves against the worker's own
 * location. The same file works at a domain root or on a sub-path.
 */
const VERSION = 'myd051dg';
const CACHE = `emberfall-${VERSION}`;
const PRECACHE = ["assets/cinzel-latin-600-normal-DRWlvaVK.woff2","assets/cinzel-latin-700-normal-T8u2Zdor.woff2","assets/cinzel-latin-900-normal-BZv-1tDH.woff2","assets/cinzel-latin-ext-600-normal--YOCGkVf.woff2","assets/cinzel-latin-ext-700-normal-D04A8kvv.woff2","assets/cinzel-latin-ext-900-normal-Mm8s_XdA.woff2","assets/crimson-pro-extra-400-italic-Be6WIf_n.woff2","assets/crimson-pro-extra-400-normal-go9yf1RU.woff2","assets/crimson-pro-extra-600-normal-BfgixxFI.woff2","assets/crimson-pro-extra-700-normal-9kc1DXYx.woff2","assets/crimson-pro-latin-400-italic-DrwjXTm5.woff2","assets/crimson-pro-latin-400-normal-CNj2EF4U.woff2","assets/crimson-pro-latin-600-normal-CBeUyCTC.woff2","assets/crimson-pro-latin-700-normal-B-aVV5f4.woff2","assets/crimson-pro-latin-ext-400-italic-ChnZPuMN.woff2","assets/crimson-pro-latin-ext-400-normal-BS7TCGJE.woff2","assets/crimson-pro-latin-ext-600-normal-BgkdE4RN.woff2","assets/crimson-pro-latin-ext-700-normal-CWDNoDX-.woff2","assets/crimson-pro-vietnamese-400-italic-DTsKOXL3.woff2","assets/crimson-pro-vietnamese-400-normal-B-ZID8Na.woff2","assets/crimson-pro-vietnamese-600-normal-CwvKv6Jm.woff2","assets/crimson-pro-vietnamese-700-normal-D3mJEG7t.woff2","assets/hero-CdRCUdRg.png","assets/index-BWH6WM7v.css","assets/index-D24I7RAc.js","audio/ambient.mp3","audio/battle.mp3","audio/click.mp3","audio/coin.mp3","audio/crit.mp3","audio/defeat.mp3","audio/deny.mp3","audio/heal.mp3","audio/hit.mp3","audio/hurt.mp3","audio/miss.mp3","audio/victory.mp3","favicon.svg","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","index.html","manifest.webmanifest"];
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
