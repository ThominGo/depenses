// Fonctionne hors connexion : réseau d'abord, copie locale en secours.
const CACHE = 'depenses-v10';
const FILES = ['./', 'index.html', 'style.css', 'gl.js', 'data.js', 'app.js', 'manifest.webmanifest', 'fonts/AlloVariable.woff2', 'icon-rab-180.png', 'icon-rab-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('depenses-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.open(CACHE).then(c => c.match(e.request).then(r => r || c.match('index.html')))));
});
