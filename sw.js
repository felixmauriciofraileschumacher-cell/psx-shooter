// Offline play for the installed game. Browsers only allow this on a secure (https) address or on this computer (localhost).
// With a connection the newest files are always fetched and a copy is kept; without one, or if it takes too long, the copy is used.
// There is no list of files to keep up to date: js/app.js sends the files the game has loaded.
const STORE = 'psx-shooter', WAIT = 5000;
const plain = url => { const u = new URL(url); u.search = u.hash = ''; return u.href; };      // copies are kept without what follows the ?

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => {
  if (!e.data || !Array.isArray(e.data.keep)) return;
  e.waitUntil((async () => {
    const store = await caches.open(STORE), lost = [];
    for (const url of e.data.keep) { try { const r = await fetch(url); if (!r.ok) throw 0; await store.put(plain(url), r); } catch { lost.push(url); } }
    if (e.ports[0]) e.ports[0].postMessage({ kept: e.data.keep.length - lost.length, lost });
  })());
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const store = await caches.open(STORE), key = plain(e.request.url), copy = await store.match(key);
    const fresh = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok && r.status === 200 && !r.redirected) { const c = r.clone(); e.waitUntil(store.put(key, c)); } return r; });
    if (!copy) return fresh;
    fresh.catch(() => {});
    return Promise.race([fresh.catch(() => copy), new Promise(done => setTimeout(done, WAIT, copy))]);
  })());
});
