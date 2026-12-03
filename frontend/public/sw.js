const C = 'kf-v12.2';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['/', '/index.html']))); });
// Remove caches from older versions so an old copy of the app can never be shown again
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Pages always come fresh from the server (skip the phone's HTTP cache); the saved copy is only for offline
  const page = e.request.mode === 'navigate';
  e.respondWith(fetch(page ? new Request(e.request, { cache: 'no-store' }) : e.request)
    .then(r => { if (r.ok) { const c = r.clone(); caches.open(C).then(x => x.put(page ? '/' : e.request, c)); } return r; })
    .catch(() => caches.match(page ? '/' : e.request).then(r => r || caches.match('/'))));
});
self.addEventListener('push', e => {
  const d = e.data ? e.data.json() : {};
  e.waitUntil(self.registration.showNotification(d.title || 'K&F Finance', { body: d.body, icon: '/icon.svg', vibrate: [300, 100, 300, 100, 300], requireInteraction: true, data: { url: d.url || '/' } }));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(clients.openWindow(e.notification.data?.url || '/')); });
