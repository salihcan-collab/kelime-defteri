/* ==========================================================================
   Lexio — service worker.

   What makes the installed app open with no connection, and what keeps it up
   to date when there is one.

   Every file the app needs is kept as one set, under one version. The app
   always runs from a complete set: the one it was last given. When a new
   version is published, the browser notices this file has changed, fetches
   the whole new set into a cache of its own, and switches to it the next time
   Lexio starts — never halfway through, so a page can never end up with this
   week's app.js next to last week's storage.js.

   VERSION is a fingerprint of the files below, written by
   `node tools/stamp-sw.js`. The regression suite refuses a stale one: a
   change to the app that is not stamped would never reach anyone.

   Only Lexio's own files are touched. Requests to an AI provider go straight
   to the network as they always did; nothing about them is stored here.
   ========================================================================== */
const VERSION = '312c1f560aca';
const CACHE = 'lexio-' + VERSION;

const SHELL = [
  './',
  'index.html',
  'styles.css',
  'data.js',
  'deck-b1.js',
  'srs.js',
  'storage.js',
  'ai.js',
  'app.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png'
];

/* The whole set or none of it: if one file fails to arrive, this version is
   not installed and the app keeps running on the one it has. `reload` skips
   the browser's own cache, which could hand back a file from before. */
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then(cache =>
    cache.addAll(SHELL.map(url => new Request(url, { cache: 'reload' })))));
});

/* Older sets are cleared once this one is in charge. */
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys
      .filter(k => k.indexOf('lexio-') === 0 && k !== CACHE)
      .map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(fromSet(req));
});

async function fromSet(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  /* Any page inside the app is the app. */
  if (req.mode === 'navigate') {
    const shell = await cache.match('index.html');
    if (shell) return shell;
  }
  /* Something the app does not ship as part of itself — the README's
     screenshot, say: fetched as usual, and not kept. */
  return fetch(req);
}
