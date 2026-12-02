// Seenik Dome Viewer — keeps the app on the phone so it opens with no signal.
// The video pieces are saved by the page into the "dome-media-v1" cache (never touched here).
// Page files: try the network first (so updates arrive), fall back to the saved copy offline.
const APP = 'dome-app-v7';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'three.min.js', 'OrbitControls.js',
  'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'media/parts.json', 'media/video_parts.json', 'decks/decks.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('dome-app-') && k !== APP).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  if (r.url.includes('/media/reel.') || r.url.includes('/media/video.') || r.url.includes('/decks/') && r.url.endsWith('.jpg')) { e.respondWith(caches.match(r, {ignoreSearch:true}).then(h => h || fetch(r))); return; }
  e.respondWith(fetch(r).then(res => { if (res.ok) { const copy = res.clone(); caches.open(APP).then(c => c.put(r, copy)); } return res; })
    .catch(() => caches.match(r, {ignoreSearch:true}).then(h => h || (r.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
