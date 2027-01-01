// Service worker: guarda todos los archivos de la app la primera vez (cache-first)
// para que funcione sin conexión. Al publicar una versión nueva, sube VERSION.
// No hace ninguna otra petición de red ni envía datos.

const VERSION = 'temporada-v1.0.1';

const ARCHIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './config.json',
  './css/app.css',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './js/main.js',
  './js/app.js',
  './js/store.js',
  './js/demo.js',
  './js/core/answer.js',
  './js/core/codec.js',
  './js/core/dates.js',
  './js/core/elo.js',
  './js/core/fraction.js',
  './js/core/gamification.js',
  './js/core/rng.js',
  './js/core/scheduler.js',
  './js/core/session.js',
  './js/core/teacher.js',
  './js/core/tokens.js',
  './js/items/alg.js',
  './js/items/common.js',
  './js/items/contexts.js',
  './js/items/ec1.js',
  './js/items/ec2.js',
  './js/items/index.js',
  './js/items/sis.js',
  './js/ui/ajustes.js',
  './js/ui/dom.js',
  './js/ui/fin.js',
  './js/ui/inicio.js',
  './js/ui/mapa.js',
  './js/ui/profesor.js',
  './js/ui/progreso.js',
  './js/ui/refugio.js',
  './js/ui/ruta.js',
  './js/ui/sesion.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k.startsWith('temporada-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((r) => r || fetch(req).then((resp) => {
      // Guarda en caché cualquier archivo propio que faltase.
      if (resp.ok) { const copia = resp.clone(); caches.open(VERSION).then((c) => c.put(req, copia)); }
      return resp;
    })).catch(() => caches.match('./index.html')),
  );
});
