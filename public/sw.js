// Versão do cache = versão do build (registrado como /sw.js?v=BUILD): versão nova do site = cache novo, o antigo é apagado.
const VERSAO = new URL(self.location.href).searchParams.get('v') || 'v9';
const CACHE = 'cinema-em-casa-' + VERSAO;
const SHELL = ['/manifest.json', '/offline.html'];
const PAGINAS = ['/', '/filmes', '/series', '/minha-lista', '/historico', '/busca'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || req.headers.has('range')) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_next/data/')) return;
  // Navegação interna do Next (RSC) é resposta em fluxo (stream): NUNCA passa pelo service worker
  // (interceptar causava "Connection closed" / "Failed to fetch RSC payload").
  if (url.searchParams.has('_rsc') || req.headers.has('rsc') || req.headers.has('next-router-state-tree') || req.headers.has('next-router-prefetch')) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { if (r.ok && PAGINAS.includes(url.pathname)) { const cl = r.clone(); caches.open(CACHE).then((c) => c.put(url.pathname, cl)).catch(() => {}); } return r; }).catch(async () => (await caches.match(url.pathname)) || (await caches.match('/offline.html')) || new Response('Offline', { status: 503 })));
    return;
  }
  // Só arquivos estáticos (JS/CSS/fontes/ícones) usam cache; todo o resto vai direto à rede, sem interceptar.
  if (!(url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || /\.(?:woff2?|png|jpg|jpeg|svg|ico|webp)$/i.test(url.pathname))) return;
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok && r.status === 200) { const cl = r.clone(); caches.open(CACHE).then((c) => c.put(req, cl)).catch(() => {}); } return r; })));
});

// Avisos (push): mostra a notificação (com capa e sinopse) e abre o sistema ao tocar.
self.addEventListener('push', (event) => {
  let d = { titulo: 'Cinema em Casa', corpo: 'Tem novidade no catálogo.', url: '/', imagem: null };
  try { d = { ...d, ...event.data.json() }; } catch (e) {}
  event.waitUntil(self.registration.showNotification(d.titulo, { body: d.corpo, icon: '/icons/icon-192.png', image: d.imagem || undefined, badge: '/icons/icon-192.png', actions: [{ action: 'assistir', title: '▶ Assistir' }], tag: d.tag || undefined, renotify: !!d.tag, data: { url: d.url } }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const alvo = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((lista) => {
      for (const c of lista) { if ('focus' in c) { c.navigate?.(alvo).catch(() => {}); return c.focus(); } }
      return clients.openWindow(alvo);
    })
  );
});
