/* Service worker simple pour At-Takāthur : mise en cache hors ligne */
const CACHE_NAME = 'attakathur-v2';
const PRECACHE = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.webmanifest',
  './data/102.json',
  './fonts/quran.ttf',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './audio/alafasy/102001.mp3',
  './audio/alafasy/102002.mp3',
  './audio/alafasy/102003.mp3',
  './audio/alafasy/102004.mp3',
  './audio/alafasy/102005.mp3',
  './audio/alafasy/102006.mp3',
  './audio/alafasy/102007.mp3',
  './audio/alafasy/102008.mp3',
  './audio/husary/102001.mp3',
  './audio/husary/102002.mp3',
  './audio/husary/102003.mp3',
  './audio/husary/102004.mp3',
  './audio/husary/102005.mp3',
  './audio/husary/102006.mp3',
  './audio/husary/102007.mp3',
  './audio/husary/102008.mp3',
  './audio/abdul_basit/102001.mp3',
  './audio/abdul_basit/102002.mp3',
  './audio/abdul_basit/102003.mp3',
  './audio/abdul_basit/102004.mp3',
  './audio/abdul_basit/102005.mp3',
  './audio/abdul_basit/102006.mp3',
  './audio/abdul_basit/102007.mp3',
  './audio/abdul_basit/102008.mp3',
  './audio/minshawy/102001.mp3',
  './audio/minshawy/102002.mp3',
  './audio/minshawy/102003.mp3',
  './audio/minshawy/102004.mp3',
  './audio/minshawy/102005.mp3',
  './audio/minshawy/102006.mp3',
  './audio/minshawy/102007.mp3',
  './audio/minshawy/102008.mp3'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200) return response;
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return response;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
