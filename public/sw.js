const CACHE = 'cinema-em-casa-v7';
const SHELL = ['/manifest.json', '/offline.html'];
// Páginas principais: guardadas a cada visita para abrir (sem dados novos) quando a internet cai.
const PAGINAS = ['/', '/filmes', '/series', '/minha-lista', '/historico', '/busca'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Rede primeiro, sem interferir em nada que não seja página/arquivo
// do próprio site: vídeos (Range), APIs, outros domínios e navegação
// passam direto — o service worker nunca pode travar o sistema.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.headers.has('range')) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_next/data/')) return;
  if (req.mode === 'navigate') {
    // Rede primeiro (sem HTML velho). Sem internet: página guardada ou a tela "sem conexão".
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && PAGINAS.includes(url.pathname)) {
            const clone = res.clone();
            caches.open(CACHE).then((c) => c.put(url.pathname, clone)).catch(() => {});
          }
          return res;
        })
        .catch(async () => (await caches.match(url.pathname)) || (await caches.match('/offline.html')) || Response.error())
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(async () => (await caches.match(req)) || Response.error())
  );
});

// Avisos (push): mostra a notificação e abre o sistema ao tocar.
self.addEventListener('push', (event) => {
  let d = { titulo: 'Cinema em Casa', corpo: 'Tem novidade no catálogo.', url: '/', imagem: null };
  try { d = { ...d, ...event.data.json() }; } catch (e) {}
  event.waitUntil(self.registration.showNotification(d.titulo, { body: d.corpo, icon: '/icons/icon-192.png', image: d.imagem || undefined, badge: '/icons/icon-192.png', actions: [{ action: 'assistir', title: '▶ Assistir' }], tag: d.tag || undefined, renotify: !!d.tag, data: { url: d.url } }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow((event.notification.data && event.notification.data.url) || '/'));
});
