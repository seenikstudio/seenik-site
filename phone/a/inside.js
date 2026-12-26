/* Runs first inside the frame. The Studio and The Mirror lead to the phone page's own pages, and everything stands still while the frame is out of sight. */
window.Inside = (() => {
  const raf = requestAnimationFrame.bind(window), tell = m => parent.postMessage({ artist: m }, '*'); let rest = /rest/.test(location.search), kept = [];
  window.requestAnimationFrame = f => { if (rest) { kept.push(f); return 0; } return raf(f); };
  /* a page's address may not be changed everywhere; the site works without it */
  ['pushState', 'replaceState'].forEach(k => { const f = history[k].bind(history); history[k] = (...a) => { try { f(...a); } catch (e) {} }; });
  const go = page => { if (window.Site && Site.go) Site.go(Site.parse({ hash: '#' + page, pathname: '', search: '' })); };
  addEventListener('message', e => { const d = e.data; if (e.source !== parent || !d || !d.phone) return;
    if (d.phone === 'on') { rest = false; const k = kept; kept = []; k.forEach(raf); if (d.page) go(d.page); }
    if (d.phone === 'rest') { document.querySelectorAll('video,audio').forEach(v => v.pause()); go('artist'); setTimeout(() => { rest = true; }, 900); } });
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
