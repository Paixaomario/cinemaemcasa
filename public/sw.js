const CACHE = 'cinema-em-casa-v2';
const SHELL = ['/manifest.json'];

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
  if (req.mode === 'navigate') return; // páginas sempre vêm da rede (sem HTML velho)

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});

// Avisos (push): mostra a notificação e abre o sistema ao tocar.
self.addEventListener('push', (event) => {
  let d = { titulo: 'Cinema em Casa', corpo: 'Tem novidade no catálogo.', url: '/' };
  try { d = { ...d, ...event.data.json() }; } catch (e) {}
  event.waitUntil(self.registration.showNotification(d.titulo, { body: d.corpo, icon: '/icons/icon-192.png', data: { url: d.url } }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow((event.notification.data && event.notification.data.url) || '/'));
});
