/* Expense Tracker Pro - Service Worker
   Caches the app shell so the UI loads offline.
   Expense data itself lives in IndexedDB (already offline-first).
*/
const CACHE_NAME = 'expense-tracker-v5';
const APP_SHELL = [
  './',
  './index.html',
  './expense.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './js/api.js',
  './js/auth.js',
  './js/categories.js',
  './js/expenses.js',
  './js/sync.js'
];

// Install: pre-cache the app shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // Add files one by one so a single missing file can't break the whole install
      .then((cache) => Promise.all(APP_SHELL.map((url) => cache.add(url).catch(() => null))))
      .then(() => self.skipWaiting())
      .catch((err) => console.warn('SW install cache error:', err))
  );
});

// Activate: clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// Fetch: network-first for everything on this site, so updates always show up immediately.
// If the network is down or slower than 4 seconds, the saved copy is used (this is what makes the app work offline).
// It never answers with "nothing": the worst case is a normal network error.
const NETWORK_TIMEOUT_MS = 4000;

function fromCache(request) {
  const isPage = request.mode === 'navigate' || request.destination === 'document';
  return caches.match(request).then((cached) => cached || (isPage ? caches.match('./expense.html') : undefined));
}

function networkFirst(request) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (response) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(response);
    };

    // Slow network: serve the saved copy if there is one, but keep the download going to refresh it
    const timer = setTimeout(() => {
      fromCache(request).then((cached) => { if (cached) done(cached); });
    }, NETWORK_TIMEOUT_MS);

    fetch(request)
      .then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        done(response);
      })
      .catch(() => {
        fromCache(request).then((cached) => done(cached || Response.error()));
      });
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Only handle GET requests to this same site (API calls are POST/other origins and are never touched)
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(networkFirst(request));
});
