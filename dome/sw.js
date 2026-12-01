// Seenik Dome Viewer — keeps the app on the phone so it opens with no signal.
// The video pieces are saved by the page into the "dome-media-v1" cache.
const APP = 'dome-app-v1';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'three.min.js', 'OrbitControls.js',
  'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'media/parts.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('dome-app-') && k !== APP).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, {ignoreSearch:true}).then(hit => hit || fetch(e.request).catch(() =>
    e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
