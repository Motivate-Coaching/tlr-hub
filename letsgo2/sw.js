/* Let's Go! V2 preview service worker. Its own scope (its folder, or the site root on its own address), so it installs as a separate app from V1.
   Network first so updates land straight away; the saved copy is only used offline. Only touches its own caches. */
const CACHE = 'letsgo-v2-n16m4i2v1';
// The app shell, saved on install so it opens offline after one visit. Keep these versions in step with index.html.
const SHELL = ['./', 'index.html', 'model.js?v=n1', 'app.js?v=n16', 'install.js?v=i2', 'member.js?v=m4', 'voice.js?v=v1', 'next.css?v=n6', 'manifest.webmanifest', 'icons/icon-192.png', 'stuart.jpg', 'buddy.svg?v=glow1'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {}))))); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('letsgo-v2-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request).then((r) => r || (e.request.mode === 'navigate' ? caches.match('./') : undefined)))
  );
});
// Morning nudges: a ping, a buzz and a number on the icon (copied from V1).
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  // A number on the app icon (iPhone home screen apps, Windows and Mac), plus the usual ping and a gentle buzz.
  const badge = (self.navigator && self.navigator.setAppBadge) ? self.navigator.setAppBadge(1).catch(() => {}) : Promise.resolve();
  e.waitUntil(Promise.all([badge, self.registration.showNotification(d.title || 'Time to show up', {
    body: d.body || 'One tap when you’ve done it.',
    icon: 'icons/icon-192.png',
    tag: 'showup-nudge',
    renotify: true,
    silent: false,
    vibrate: [120, 80, 120],
    data: { url: d.url || './' }
  })]));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  if (self.navigator && self.navigator.clearAppBadge) self.navigator.clearAppBadge().catch(() => {});
  const target = new URL(e.notification.data && e.notification.data.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if (c.url.startsWith(self.registration.scope) && 'focus' in c) { c.navigate(target); return c.focus(); } }
    return self.clients.openWindow(target);
  }));
});
