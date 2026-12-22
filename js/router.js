/* Moves between pages without reloading: the old page fades out, the new one is put in place behind the fade, and it fades in once everything on screen is ready.
   Site.go({ page, ch, story, at, n }) is the one way to open a page; the header, the tiles, the moon and the browser's Back button all use it. */
(() => {
const OUT = 200, IN = 380, WAIT = 2500;                        // ms: fade out, fade in, the longest a page may keep us waiting
const SV = document.getElementById('section-view'), AV = document.getElementById('artist-view'), html = document.documentElement;
const wait = ms => new Promise(r => setTimeout(r, ms)), frame = () => new Promise(r => requestAnimationFrame(r));
let now = {}, turn = 0, draw = null, id = 0, back = false; const places = new Map();   // places: how far down each visited page was

const seen = e => { const r = e.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; };
const picturesReady = () => [...SV.querySelectorAll('img')].every(i => !i.getAttribute('src') || i.loading === 'lazy' || !seen(i) || i.complete);
/* where the pieces sit, leaving out anything that is only moving into place; the page is shown once this stops changing */
const layout = () => SV.scrollHeight + ' ' + [...SV.querySelectorAll('.sv-body > *, .sv-body section > *, .sv-body figure, .sv-body form')].map(e => e.offsetTop + ',' + e.offsetHeight).join(' ');
async function ready(v) {
  const t0 = performance.now(), late = () => performance.now() - t0 > WAIT;
  await Promise.race([document.fonts.ready, wait(WAIT)]); draw.fit();      // the header's height is measured with its own letters
  if (v.page === 'mirror') await MirrorLayout.settled();
  if (v.page === 'reel') await Promise.race([SV.querySelector('demo-reel').ready, wait(WAIT)]);
  let was = '', still = 0;
  while (!late()) { await frame(); if (v.page === 'worlds') Chapters.place(v); if (v.page === 'studio') StatementsCentre();
    const now = layout(); still = now === was ? still + 1 : 0; was = now;
    if (still >= 2 && picturesReady() && (v.page !== 'worlds' || Chapters.ready()) && (v.page !== 'mirror' || MirrorEye.ready())) break; }
  if (v.page === 'worlds') Chapters.place(v);
  if (v.page === 'reel') reelPlace(v);
}
function reelPlace(v) { const el = v.at && SV.querySelector('demo-reel').shadowRoot.getElementById(v.at); if (el) SV.scrollTop += el.getBoundingClientRect().top; }

/* put the page in place, unseen; the promise ends when it can be shown */
async function place(v, y) {
  if (v.page === 'artist') { draw.artist(); return; }
  draw.section(v); if (v.page === 'worlds') Chapters.enter(v);
  await ready(v);
  if (y) { SV.scrollTop = y; const t0 = performance.now(); do await frame(); while (!picturesReady() && performance.now() - t0 < 800); SV.scrollTop = y; }
}
async function go(v, o = {}) {
  if (id) places.set(id, SV.scrollTop);                              // where the visitor was, for the Back button
  const same = v.page === now.page && SV.classList.contains('on');
  if (same && !o.y && (v.page === 'worlds' || v.page === 'reel')) { at(v); if (v.page === 'worlds') Chapters.place(v); else reelPlace(v); return; }
  if (!v.page || v.page === 'artist') Site.loadLater();
  if (!v.page) { draw.home(); return; }
  const my = ++turn, from = now.page, wasArtist = AV.classList.contains('on') && !AV.classList.contains('away') && !html.classList.contains('direct');
  if (v.page === 'mirror') MirrorEye.warm(); if (v.page === 'worlds') Chapters.ahead(v);
  /* Back or Forward from the opening straight to a page: the opening is put away first, exactly as when arriving on that page's address */
  if (back && !document.body.classList.contains('artist-on')) { draw.home(); if (v.page !== 'artist') html.classList.add('direct'); draw.arrive(); }
  draw.nav(v);
  SV.classList.add('turning');
  if (!o.covered) { if (wasArtist && v.page !== 'artist') AV.classList.add('away'); if (SV.classList.contains('on')) await wait(OUT); if (my !== turn) return; }
  await place(v, o.y); if (my !== turn) return;
  show(v); if ((from === 'studio' && v.page === 'mirror') || (from === 'mirror' && v.page === 'studio')) draw.flip();
}
function show(v) { SV.classList.add('coming'); SV.classList.remove('turning'); setTimeout(() => SV.classList.remove('coming'), IN); if (v.page === 'worlds') Chapters.shown(v); }

/* the address bar follows the page; every page is a step the Back button can return to */
function at(v) {
  now = v; document.title = v.page === 'reel' ? 'The Mirror · Demo Reel · Seenik' : 'Seenik Dome Immersion'; const url = Site.address(v), first = !id;
  if (back) return;
  if (first) { id = 1; history.replaceState({ id }, ''); return; }     // arriving: the address stays as the visitor typed it
  if (url === location.pathname + location.search + location.hash) return;
  id++; history.pushState({ id }, '', url);
}
/* the pointer resting on a chapter's tile already fetches that chapter's pictures */
SV.addEventListener('pointerover', e => { const t = e.pointerType === 'mouse' && e.target.closest('[data-w]'); if (t && +t.dataset.w) Chapters.ahead({ ch: +t.dataset.w }); });
history.scrollRestoration = 'manual';
addEventListener('popstate', async e => { const v = Site.parse(location); if (id) places.set(id, SV.scrollTop); const to = (e.state && e.state.id) || 0;
  back = true; try { const p = go(v, { y: places.get(to) }); id = to || id; await p; } finally { back = false; } });

Object.assign(Site, { go, at, show,
  use(d) { draw = d; },
  /* first page of the visit, from its address */
  async open(v) { if (v.page !== 'artist' && !draw.known(v.page)) { html.classList.remove('direct'); Site.loadLater(); at({ page: '' }); return; } if (v.page === 'artist') Site.loadLater(); if (v.page === 'mirror') MirrorEye.warm(); SV.classList.add('turning'); draw.nav(v); draw.arrive(); await place(v); show(v); setTimeout(Site.loadLater, 2500); }
});
})();
