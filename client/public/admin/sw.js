const cacheName = 'dvt-control-center-static-v4';
const offlineUrl = '/admin/offline.html';
const staticAsset = /^\/assets\/[\w.-]+-[\w-]{8,}\.(?:js|css|woff2)$/;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.add(new Request(offlineUrl, { credentials: 'omit', cache: 'reload' }))));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('dvt-control-center-static-') && key !== cacheName).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate' && url.pathname.startsWith('/admin/')) {
    event.respondWith(fetch(request).catch(async () => (await caches.match(offlineUrl, { cacheName })) || Response.error()));
    return;
  }

  if (url.search || !staticAsset.test(url.pathname) || !['script', 'style', 'font'].includes(request.destination)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request, { credentials: 'omit' });
    const type = response.headers.get('content-type') || '';
    if (response.status === 200 && !response.redirected && /javascript|text\/css|font\/woff2/i.test(type)
        && !/no-store|private/i.test(response.headers.get('cache-control') || '')) {
      try {
        const entries = await cache.keys();
        if (entries.length >= 100) await cache.delete(entries.find(entry => !entry.url.endsWith(offlineUrl)));
        await cache.put(request, response.clone());
      } catch { /* Asset still loads when browser storage is full. */ }
    }
    return response;
  })());
});
