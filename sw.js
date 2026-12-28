// Network first, always checking for a newer file, so an update never mixes with old code, cache second so it works offline.
const C = 'ordinary-lives';
// every file the game needs offline: add new ones here (tests/files.mjs checks)
const JS = ['main', 'util', 'time', 'world', 'country', 'laws', 'people', 'text', 'sim', 'fold', 'services', 'justice', 'works', 'disaster', 'tsunami', 'politics', 'sport', 'port', 'paint', 'build3d', 'render', 'ui', 'civicui', 'save', 'post', 'vehicles', 'audio', 'timebar', 'feedui', 'callsui', 'towns/index', 'towns/looks', 'towns/karsk', 'towns/selwick',
  'towns/kit', 'towns/aldermere', 'towns/aldermere.look',
  'towns/sandholm', 'towns/sandholm.look',
  'towns/brask', 'towns/brask.look',
  'towns/vell', 'towns/vell.look'];
const FONTS = ['barlow-latin-400', 'barlow-latin-500', 'barlow-latin-600', 'barlow-semi-condensed-latin-500', 'barlow-semi-condensed-latin-600'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => Promise.allSettled(['./', 'css/style.css', 'css/feed.css', 'css/calls.css', 'vendor/three.module.min.js', ...JS.map(f => `js/${f}.js`), ...FONTS.map(f => `vendor/${f}-normal.woff2`)].map(f => c.add(f))))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; e.respondWith((e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request.url, { cache: 'no-cache' })).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }))); });
