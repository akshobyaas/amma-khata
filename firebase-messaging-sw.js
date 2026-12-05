// Push service worker. Firebase config arrives in this file's URL (?config=...),
// because a classic worker cannot import firebase-config.js.
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

const config = JSON.parse(new URL(self.location).searchParams.get('config') || '{}');
if (config.apiKey) {
  firebase.initializeApp(config);
  firebase.messaging(); // messages with a notification part are shown automatically when the app is closed
}

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if ('focus' in c) return c.focus();
    return clients.openWindow('./');
  }));
});

// Instant start: answer from the copy saved on the phone straight away, and fetch a fresh copy in the
// background for next time (a new version shows on the next open). Firebase's own library files have the
// version in their address and never change, so they are kept for good once fetched.
const CACHE = 'lekka-v2';
const FIREBASE_LIB = 'https://www.gstatic.com/firebasejs/';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

async function fresh(req, cache) {
  const res = await fetch(req, { cache: 'no-cache' });
  if (res.ok) await cache.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = req.url;
  const own = new URL(url).origin === self.location.origin;
  if (!own && !url.startsWith(FIREBASE_LIB)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
    if (!own) return hit || fresh(req, cache);             // versioned library file: keep forever
    const update = fresh(req, cache).catch(() => null);      // own file: refresh in the background
    if (hit) { event.waitUntil(update); return hit; }
    return (await update) || Response.error();
  })());
});
