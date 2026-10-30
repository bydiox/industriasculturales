/* Solo material público de M3. Nunca intercepta Auth, la API ni otras webs. */
importScripts('./offline-manifest.js');
const manifest = self.M3_OFFLINE_MANIFEST;
const cacheName = `m3-offline-${manifest.revision}`;
const base = self.registration.scope;
const allowed = new Set(manifest.files.map(file => new URL(file.path, base).href));
self.addEventListener('install', event => {
  // No se fuerza la sustitución de una versión que tenga un test abierto.
  if (!self.registration.active) event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('message', event => {
  if (event.data?.type === 'MANIFEST') event.ports[0]?.postMessage(manifest);
  if (event.data?.type === 'ACTIVATE') event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  // El descargador verifica la versión del servidor; no devolverle los
  // archivos de una versión anterior mientras prepara la actualización.
  if (request.cache === 'no-store') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(base)) return;
  if (url.searchParams.has('m3-offline-download')) return;
  // Los parámetros OAuth pertenecen a la URL, no al contenido del documento.
  url.search = '';
  url.hash = '';
  if (url.href === base) url.pathname += 'index.html';
  const relative = url.href.slice(base.length);
  if (!allowed.has(url.href) && !/^(?:index\.html|src\/|styles\/|assets\/|docs\/|data\/|offline-manifest\.js)/.test(relative)) return;
  event.respondWith((async () => {
    const state = await caches.open('m3-download-state-v1');
    const pointer = await state.match(new URL('__m3_offline_active__', base).href);
    const saved = await pointer?.json().catch(() => null);
    const revision = saved?.manifest?.revision;
    const pinnedName = revision && /^[a-z0-9._-]+$/i.test(revision) ? `m3-offline-${revision}` : cacheName;
    const cache = await caches.open(pinnedName);
    const cached = await cache.match(url.href);
    return cached || fetch(request);
  })());
});
