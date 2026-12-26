/* Runs first inside the frame. The Studio and The Mirror lead to the phone page's own pages, and everything stands still while the frame is out of sight. */
window.Inside = (() => {
  const raf = requestAnimationFrame.bind(window), tell = m => parent.postMessage({ artist: m }, '*'); let rest = /rest/.test(location.search), kept = [];
  window.requestAnimationFrame = f => { if (rest) { kept.push(f); return 0; } return raf(f); };
  /* a page's address may not be changed everywhere; the site works without it */
  const put = history.replaceState.bind(history); let here = { s: null, u: location.href }, past = [], mute = 0, later = 0, aim = 'artist', busyWith = Promise.resolve();
  history.replaceState = (s, t, u) => { try { put(s, '', u); } catch (e) {} here = { s, u: location.href }; };
  /* the frame keeps its own list of pages and tells the phone page about each, so the phone's Back goes through one single list */
  history.pushState = (s, t, u) => { if (!mute) { past.push(here); tell('step'); } history.replaceState(s, t, u); };
  const back = () => { const p = past.pop(); if (!p) return; if (p.el) { shut(p.el); return; } if (!new URL(p.u).hash) { circles().then(() => tell('circles')); return; } history.replaceState(p.s, '', p.u); dispatchEvent(new PopStateEvent('popstate', { state: p.s })); };
  /* a film, a picture, the art sheet and the message form open over the page (role=dialog): each is one step as well, and Back closes it the way its own × does */
  const shut = el => { if (!el.isConnected) return; el.querySelectorAll('video').forEach(v => v.pause()); const x = el.querySelector('.sheet-x'); (x || el).click(); if (el.isConnected) el.remove(); };
  const dialog = e => e.nodeType === 1 && e.getAttribute('role') === 'dialog';
  document.addEventListener('DOMContentLoaded', () => new MutationObserver(l => l.forEach(m => { m.addedNodes.forEach(e => { if (dialog(e)) { past.push({ el: e }); tell('step'); } }); m.removedNodes.forEach(e => { if (dialog(e) && past.some(p => p.el === e)) tell('unstep'); }); })).observe(document.body, { childList: true }));
  /* back to the three circles: the site's own way home, then its own Skip intro, which opens the circles */
  const until = (f, ms) => new Promise(r => { const t = performance.now(), k = () => f() || performance.now() - t > ms ? r() : setTimeout(k, 30); k(); });
  const circles = async () => { past = []; aim = ''; clearTimeout(later); later = 0; wake(); document.body.classList.remove('leaving'); mute++; Site.go({ page: '' }); Inside.phase('idle'); document.getElementById('skip-intro').click(); await until(() => Inside.phase() === 'menu', 1500); mute--; };
  /* the phone page asks for a page: it is put in place without a transition, out of sight */
  const go = page => busyWith = busyWith.then(() => put_(page));
  const put_ = async page => { if (!window.Site || !Site.go) return; past = []; if (location.hash === '#' + page) return; mute++; document.documentElement.classList.add('at-once');
    try { await Site.go(Site.parse({ hash: '#' + page, pathname: '', search: '' })); await new Promise(r => setTimeout(r, 60)); } catch (e) {} mute--; setTimeout(() => document.documentElement.classList.remove('at-once'), 400); };
  addEventListener('message', e => { const d = e.data; if (e.source !== parent || !d || !d.phone) return;
    if (d.phone === 'on') { clearTimeout(later); later = 0; aim = ''; wake(); (async () => { if (d.page) await go(d.page); tell('there'); })(); }
    if (d.phone === 'back') back();
    if (d.phone === 'circles') circles().then(() => tell('there'));
    if (d.phone === 'rest') { document.querySelectorAll('video,audio').forEach(v => v.pause()); aim = 'artist'; settle(650); }
    /* Contact is put ready while its button is on the screen, so that a press opens it at once */
    if (d.phone === 'ahead' && aim !== d.page) { aim = d.page; settle(later ? 650 : 0); } });
  const wake = () => { rest = false; const k = kept; kept = []; k.forEach(raf); };
  const settle = ms => { clearTimeout(later); later = setTimeout(async () => { const mine = later; wake(); await go(aim); if (later === mine) later = setTimeout(() => { later = 0; rest = true; }, 900); }, ms); };
  document.addEventListener('click', e => { const b = e.target.closest('.site-nav [data-go=studio],.site-nav [data-go=mirror]'); if (!b) return; e.stopImmediatePropagation(); e.preventDefault(); tell(b.dataset.go); }, true);
  document.addEventListener('DOMContentLoaded', () => tell('ready'));
  /* a film that was just opened plays at once: the press itself starts it, because some phones refuse a film that wants to start by itself */
  let shown = null; addEventListener('click', () => { const v = document.querySelector('.vid-lb video'); if (v && v !== shown && v.paused) { const p = v.play(); if (p) p.catch(() => {}); } shown = v; });
  /* the project pictures come six to a file (make.py): each stands empty for a moment and gets its picture as soon as its file is here */
  const got = {}, busy = {}, EMPTY = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#pk='; let line = Promise.resolve();
  const pic = n => { const k = (window.PACKS || {})[n]; return k && (got[n] ? got[n] + '#' : EMPTY + n + '='); };
  const fill = () => document.querySelectorAll('img[src*="#pk="]').forEach(e => { const n = e.src.split('#pk=')[1].split('=')[0]; if (got[n]) { e.src = got[n]; return; } const f = PACKS[n][0]; if (busy[f]) return; busy[f] = 1;
    line = line.then(() => fetch(`img/pack/${f}.jpg`)).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => { for (const k in PACKS) if (PACKS[k][0] === f) got[k] = URL.createObjectURL(new Blob([b.slice(PACKS[k][1], PACKS[k][1] + PACKS[k][2])], { type: 'image/jpeg' })); fill(); }).catch(() => { setTimeout(() => { busy[f] = 0; fill(); }, 3000); }); });
  let due = 0; new MutationObserver(() => { if (!due) due = setTimeout(() => { due = 0; fill(); }, 30); }).observe(document, { childList: true, subtree: true });
  /* on the website the films are the site's own files, mastered loud: LEVELS (live/publish.py) holds how much softer each one plays, and it rises from silence. An iPhone ignores a page's volume, so the sound runs through the phone's mixer */
  const LV = window.LEVELS; if (LV) { let ctx = null; const wake = () => { try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); } catch (e) {} };
    ['touchend', 'click'].forEach(k => document.addEventListener(k, wake, { capture: true, passive: true }));
    document.addEventListener('play', e => { const m = e.target, l = LV[new URL(m.currentSrc || m.src || '/', location).pathname]; if (!l || m.muted) return; wake();
      if (!m._g && ctx) { try { const s = ctx.createMediaElementSource(m); m._g = ctx.createGain(); s.connect(m._g); m._g.connect(ctx.destination); } catch (x) {} }
      if (!m._g) { m.volume = l; return; } const g = m._g.gain, T = m.currentTime < .3 ? 4 : .4; g.cancelScheduledValues(0); g.setValueAtTime(0, ctx.currentTime); for (let k = 1; k <= 12; k++) g.linearRampToValueAtTime(l * (k / 12) ** 2, ctx.currentTime + T * k / 12); }, true); }
  return { pic, leave: tell, film: p => (window.FILMS || {})[p] || p };
})();
