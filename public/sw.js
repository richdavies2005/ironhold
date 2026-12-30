// The build fills in the version and file list (see vite.config.ts).
const PREFIX = 'ironhold-', CACHE = PREFIX + '__VERSION__';
const FILES = [/* FILES */];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // Other sites share this web address, so only touch our own caches.
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Stored copy first, so it opens instantly with or without signal. Updates show on the next launch.
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE)
    .then(c => c.match(request.mode === 'navigate' ? 'index.html' : request, { ignoreSearch: true }))
    .then(hit => hit || fetch(request)));
});
