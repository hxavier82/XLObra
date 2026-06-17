/* ===========================================================
   service-worker.js — XLSTRUCT Obra
   Estratégia: cache-first para o "app shell", com atualização
   em segundo plano. Funciona 100% offline após a 1ª visita.
   =========================================================== */

const CACHE_NAME = 'xlstruct-obra-v1';

const FICHEIROS_APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './db.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(FICHEIROS_APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys().then((nomes) =>
      Promise.all(
        nomes
          .filter((nome) => nome !== CACHE_NAME)
          .map((nome) => caches.delete(nome))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (evento) => {
  // Apenas pedidos GET do mesmo domínio são tratados pelo cache.
  if (evento.request.method !== 'GET') return;

  evento.respondWith(
    caches.match(evento.request).then((respostaCache) => {
      if (respostaCache) {
        // Atualiza o cache em segundo plano (stale-while-revalidate).
        fetch(evento.request).then((respostaRede) => {
          if (respostaRede && respostaRede.ok) {
            caches.open(CACHE_NAME).then((cache) => cache.put(evento.request, respostaRede));
          }
        }).catch(() => { /* sem ligação: ignora silenciosamente */ });
        return respostaCache;
      }

      return fetch(evento.request).then((respostaRede) => {
        if (respostaRede && respostaRede.ok) {
          const clone = respostaRede.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(evento.request, clone));
        }
        return respostaRede;
      }).catch(() => {
        // Sem rede e sem cache: para navegação, devolve o index.html guardado.
        if (evento.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return new Response('', { status: 408, statusText: 'Sem ligação e sem cache disponível.' });
      });
    })
  );
});
