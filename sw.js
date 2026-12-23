/* Service worker: guarda los archivos de la app para que funcione sin conexión.
   Cambia VERSION cada vez que modifiques archivos para que el móvil coja la nueva versión. */
const VERSION = 'complex-v57';
const ARCHIVOS = [
  './',
  'index.html',
  'app.html',
  'css/inicio.css?v=57',
  'js/inicio.js?v=57',
  'css/estilos.css?v=57',
  'js/iconos.js?v=57',
  'js/grupeta.js?v=57',
  'js/ayuda.js?v=57',
  'js/app.js?v=57',
  'js/recorrido.js?v=57',
  'js/metricas.js?v=57',
  'js/graficas.js?v=57',
  'js/recomendacion.js?v=57',
  'js/vendor/supabase.js?v=57',
  'js/config.js?v=57',
  'js/series.js?v=57',
  'js/nube.js?v=57',
  'analisis.html',
  'privacidad.html',
  'calculadora.html',
  'css/calculadora.css?v=57',
  'js/calculadora.js?v=57',
  'css/analisis.css?v=57',
  'js/graficas-web.js?v=57',
  'js/analisis.js?v=57',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(claves => Promise.all(claves.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Primero la red (para ver cambios al momento) y, si no hay conexión, la copia guardada.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // la nube (Supabase) va siempre directa: no se guardan copias de tus datos aquí
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }) // pregunta siempre al servidor: evita mezclar archivos viejos y nuevos
      .then(resp => {
        const copia = resp.clone();
        caches.open(VERSION).then(c => c.put(e.request, copia));
        return resp;
      })
      .catch(() => caches.match(e.request))
  );
});
