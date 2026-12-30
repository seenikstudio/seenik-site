// Seenik Dome Viewer — keeps the app on the phone so it opens with no signal.
// The video pieces are saved by the page into the "dome-media-v1" cache (never touched here).
// Page files: always ask the site for the newest copy first (no-cache, Dec 2), fall back to the saved copy offline.
const APP = 'dome-app-v11';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'three.min.js', 'OrbitControls.js',
  'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'media/parts.json', 'media/video_parts.json', 'media/videos.json', 'decks/decks.json',
  'media/thumbs/dome.jpg', 'media/thumbs/s01.jpg', 'media/thumbs/s02.jpg', 'media/thumbs/s03.jpg', 'media/thumbs/s04.jpg', 'media/thumbs/s05.jpg', 'media/thumbs/s06.jpg', 'media/thumbs/s07.jpg', 'media/thumbs/s08.jpg', 'media/thumbs/s09.jpg', 'media/thumbs/s10.jpg', 'media/thumbs/s11.jpg', 'media/thumbs/s12.jpg', 'media/thumbs/s13.jpg'];
// Dec 29: Blocking In and the older investor decks came off the app; take their saved pages off the phone too.
const dropOld = async () => { if (!(await caches.has('dome-decks-v1'))) return; const c = await caches.open('dome-decks-v1');
  for (const r of await c.keys()){ if (r.url.includes('/decks/block/') || r.url.includes('/decks/invest/') && !r.url.includes('/dec29_')) await c.delete(r); } };
self.addEventListener('install', e => { e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('dome-app-') && k !== APP).map(k => caches.delete(k)))).then(dropOld).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  if (r.url.includes('/media/reel.') || r.url.includes('/media/video.') || r.url.includes('/media/previs/') || r.url.includes('/decks/') && r.url.endsWith('.jpg')) { e.respondWith(caches.match(r, {ignoreSearch:true}).then(h => h || fetch(r))); return; }
  e.respondWith(fetch(r.url, {cache:'no-cache'}).then(res => { if (res.ok) { const copy = res.clone(); caches.open(APP).then(c => c.put(r, copy)); } return res; })
    .catch(() => caches.match(r, {ignoreSearch:true}).then(h => h || (r.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
