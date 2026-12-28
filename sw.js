const CACHE = 'xgym-v8';
const CORE = ['./', './index.html', './manifest.json', './icon-xgym.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(CORE.map(async (url) => {
      const response = await fetch(new Request(url, { cache: 'reload' }));
      if (response.ok) await cache.put(url, response);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isPage = request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');

  if (isPage) {
    // Abre na hora com a copia salva e atualiza em segundo plano.
    // Sem copia (primeiro acesso), busca na rede.
    event.respondWith((async () => {
      const cached = await caches.match('./index.html') || await caches.match('./');
      const rede = fetch(request).then(async (response) => {
        if (response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put('./index.html', response.clone());
          await cache.put('./', response.clone());
        }
        return response;
      }).catch(() => null);
      if (cached) { event.waitUntil(rede); return cached; }
      const response = await rede;
      if (response) return response;
      throw new Error('sem rede e sem copia');
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  })());
});
