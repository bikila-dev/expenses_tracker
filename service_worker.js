/* Expense Tracker Pro - Service Worker
   Caches the app shell so the UI loads offline.
   Expense data itself lives in IndexedDB (already offline-first).
*/
const CACHE_NAME = 'expense-tracker-v4';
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

// Fetch: cache-first for same-origin navigations & assets; network fallback
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Only handle GET
  if (request.method !== 'GET') return;

  // Ignore non-http(s) and cross-origin
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // For navigation requests (the HTML page): network-first so updates show immediately,
  // falling back to the cached copy when offline
  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('./expense.html')))
    );
    return;
  }

  // For other same-origin assets: cache-first
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      }).catch(() => cached);
    })
  );
});
