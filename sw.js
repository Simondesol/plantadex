// Guarda la app en el teléfono para que funcione sin internet.
// Sirve la versión guardada al instante y la actualiza en segundo plano.
// Al publicar cambios, subir el número de versión.
const CACHE = 'plantadex-v10';
const FIREBASE = 'https://www.gstatic.com/firebasejs/12.8.0/';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './ui.js',
  './util.js',
  './datos.js',
  './fotos.js',
  './iconos.js',
  './zip.js',
  './celebrar.js',
  './buscar.js',
  './identificar.js',
  './cuenta.js',
  './sync.js',
  './nube.js',
  './firebase-config.js',
  './vistas/cuenta.js',
  './vistas/coleccion.js',
  './vistas/ficha.js',
  './vistas/formulario.js',
  './vistas/deseos.js',
  './vistas/mas.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  // Librerías de Firebase (cuentas y nube): se guardan para poder abrir la app sin internet
  `${FIREBASE}firebase-app.js`,
  `${FIREBASE}firebase-auth.js`,
  `${FIREBASE}firebase-firestore.js`,
  `${FIREBASE}firebase-storage.js`,
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // Librerías de Firebase: nunca cambian (la versión va en la dirección), se usan desde el teléfono
  if (e.request.url.startsWith(FIREBASE)) {
    e.respondWith(caches.open(CACHE).then(async cache =>
      (await cache.match(e.request)) || fetch(e.request).then(res => { if (res.ok) cache.put(e.request, res.clone()); return res; })));
    return;
  }
  if (!e.request.url.startsWith(self.location.origin)) return;   // la nube y las búsquedas van directo a internet
  e.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request, { cache: 'no-cache' })
      .then(res => { if (res.ok) cache.put(e.request, res.clone()); return res; })
      .catch(() => cached);
    e.waitUntil(fresh.then(() => {}, () => {}));
    return cached || fresh;
  }));
});
