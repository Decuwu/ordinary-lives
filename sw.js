// Network first so updates arrive, cache second so it works offline.
const C = 'ordinary-lives';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'css/style.css', 'vendor/three.module.min.js', ...['main', 'util', 'world', 'country', 'laws', 'people', 'text', 'sim', 'disaster', 'tsunami', 'port', 'paint', 'build3d', 'render', 'ui', 'save'].map(f => `js/${f}.js`), ...['barlow-latin-400', 'barlow-latin-500', 'barlow-latin-600', 'barlow-semi-condensed-latin-500', 'barlow-semi-condensed-latin-600'].map(f => `vendor/${f}-normal.woff2`)]))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }))); });
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(['js/politics.js', 'js/sport.js', 'js/civicui.js']))));
