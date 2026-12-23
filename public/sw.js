const CACHE = 'cinema-em-casa-v8';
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
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { if (r.ok && PAGINAS.includes(url.pathname)) { const cl = r.clone(); caches.open(CACHE).then((c) => c.put(url.pathname, cl)).catch(() => {}); } return r; }).catch(async () => (await caches.match(url.pathname)) || (await caches.match('/offline.html')) || new Response('Offline', { status: 503 })));
    return;
  }
  e.respondWith(fetch(req).then((r) => { if (r.ok && r.status === 200) { const cl = r.clone(); caches.open(CACHE).then((c) => c.put(req, cl)).catch(() => {}); } return r; }).catch(async () => (await caches.match(req)) || new Response('', { status: 503 })));
});
