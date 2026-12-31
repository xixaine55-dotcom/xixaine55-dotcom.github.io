const CACHE = 'xgym-v33';
const PRECACHE = ["./", "./index.html", "./manifest.json", "./icon-xgym.svg", "./img/adutores.js", "./img/alongar.js", "./img/biceps.js", "./img/categorias.js", "./img/costas.js", "./img/gluteos.js", "./img/hiit.js", "./img/ombro.js", "./img/panturrilha.js", "./img/peito.js", "./img/posteriores.js", "./img/quadriceps.js", "./img/triceps.js", "./img/yoga.js"];

// Instalacao: baixa e guarda TUDO (pagina, manifest, icone e as 14
// fotos de grupamento) pra qualquer tela abrir sem internet.
// Nao chama skipWaiting sozinho: a versao nova espera a Elis tocar
// em Atualizar (ou a proxima abertura), sem recarregar no meio do treino.
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(PRECACHE.map(async (url) => {
      const response = await fetch(new Request(url, { cache: 'reload' }));
      if (response.ok) await cache.put(url, response);
    }));
  })());
});

// Pagina tocou em Atualizar: ativa a versao nova.
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

// Ativacao: apaga caches antigos, mantem so o atual.
// Registros (localStorage ex-*) nao sao tocados aqui nem em lugar nenhum.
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
  const isPage = url.pathname === '/' || url.pathname === '/index.html';
  // Outras pastas do mesmo site (ex.: /receitas/, /acheipromoxi/) nao sao do XGYM:
  // nao intercepta, senao a copia offline do XGYM e sobrescrita pela outra pagina.
  if (!isPage && request.mode === 'navigate') return;
  if (isPage) {
    // Abre na hora com a copia salva e atualiza em segundo plano.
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
  // Fotos e arquivos: cache primeiro (precache na instalacao),
  // rede so se faltar; offline serve o guardado.
  event.respondWith((async () => {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  })());
});
