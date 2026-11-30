const CACHE_NAME = 'mhfp-shell-v19';
const APP_FILES = ['./','./index.html','./manifest.webmanifest','./css/styles.css','./css/accessibility.css','./css/stage-c.css','./css/stage-d.css','./css/stage-e.css','./css/stage-f.css','./js/app.js','./js/accessibility.js','./js/database.js','./js/data-events.js','./js/date-utils.js','./js/schema-migrations.js','./js/stage-c.js','./js/stage-d.js','./js/stage-e.js','./js/stage-f.js','./js/stage-f-today.js','./js/stage-g.js','./tests/accessibility-smoke.js','./assets/app-icon.svg'];
const NETWORK_FIRST = new Set(['document','script','style']);
self.addEventListener('install', event => { event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES))); self.skipWaiting(); });
self.addEventListener('activate', event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('mhfp-shell-') && key !== CACHE_NAME).map(key => caches.delete(key))))); self.clients.claim(); });
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  const networkFirst = NETWORK_FIRST.has(event.request.destination) || url.pathname.endsWith('.html');
  event.respondWith((async () => {
    if (networkFirst) {
      try { const response = await fetch(event.request); if (response.ok) { const cache = await caches.open(CACHE_NAME); await cache.put(event.request, response.clone()); } return response; }
      catch { return (await caches.match(event.request)) || (await caches.match('./index.html')); }
    }
    const cached = await caches.match(event.request);
    if (cached) return cached;
    try { const response = await fetch(event.request); if (response.ok) { const cache = await caches.open(CACHE_NAME); await cache.put(event.request, response.clone()); } return response; }
    catch { return caches.match('./index.html'); }
  })());
});
