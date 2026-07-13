const CACHE_NAME = 'aimss-z-pwa-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/manifest.json',
  '/images/aims.jpg',
  '/images/zahira.jpg',
  '/images/president.jpeg',
  '/images/secretary.jpeg',
  '/images/tresurer.jpeg',
  '/images/principal.jpg',
  '/images/2025.jpeg',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => Promise.all(
      cacheNames.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))
    ))
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request);
    })
  );
});
