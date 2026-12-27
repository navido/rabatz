// Offline support. The page comes from the network if it answers within 3 seconds, else from the store.
const V = '@@VERSION@@';
const STORE = 'rabatz-' + V;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(STORE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('rabatz-') && k !== STORE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));
const stored = r => caches.match(r, { ignoreSearch: true });
function page(r) {
  const net = fetch(r.url, { cache: 'no-cache' }).then(x => { if (!x.ok) throw new Error('bad answer'); return x; });
  net.catch(() => {});
  return Promise.race([net, new Promise((_, no) => setTimeout(no, 3000))]).catch(() => stored(r).then(x => x || net));
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(e.request.mode === 'navigate' ? page(e.request) : stored(e.request).then(x => x || fetch(e.request)));
});
