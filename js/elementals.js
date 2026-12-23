/* Nov 2: desktop elementals — four beat videos (all 22.5 s). They wait until every one is ready and has jumped to the start, then start together.
   They stay together by easing their speed a touch (never jumping). The beat (in the birds video only) fades in while the four are on screen and
   fades out when they scroll away; the speaker by Contact sets its level (half by default) or mutes it. Leaving The Mirror pauses them */
let elVis = false, elVol = 0, elVs = null, elIO = null;
function elStart(b) { const vs = [...b.querySelectorAll('.el-vids video, .el4 video')].sort((x, y) => (/murmuration-beat/.test(y.src) ? 1 : 0) - (/murmuration-beat/.test(x.src) ? 1 : 0)); if (!vs.length || vs[0].__go) return; vs[0].__go = true; elVs = vs;
  elSetVol(vs[0], 0);
  if (elIO) elIO.disconnect(); elIO = new IntersectionObserver(es => { es.forEach(e => { elVis = e.isIntersecting && e.intersectionRatio > 0.3; }); }, { threshold: [0, 0.3, 0.6, 1] }); elIO.observe(b);
  const go = () => { const snd = vs[0]; const p = snd.play(); vs.slice(1).forEach(v => { const q = v.play(); if (q) q.catch(() => {}); });
    if (p) p.catch(() => { snd.muted = true; snd.play().catch(() => {}); const un = () => { snd.muted = false; removeEventListener('pointerdown', un, true); removeEventListener('keydown', un, true); }; addEventListener('pointerdown', un, true); addEventListener('keydown', un, true); }); };
  const toStart = () => { let n = 0; vs.forEach(v => { v.pause(); const done = () => { v.removeEventListener('seeked', done); if (++n === vs.length) go(); }; v.addEventListener('seeked', done); try { v.currentTime = 0; } catch (e) { done(); } }); };
  const ready = () => vs.every(v => v.readyState >= 4);
  if (ready()) toStart(); else { const chk = () => { if (ready()) { vs.forEach(v => v.removeEventListener('canplaythrough', chk)); toStart(); } }; vs.forEach(v => v.addEventListener('canplaythrough', chk)); } }
const EL_IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let elAC = null, elGain = null, elSrcFor = null;
function elSetVol(v, x) { if (EL_IOS) { try {
      if (!elAC) { elAC = new (window.AudioContext || window.webkitAudioContext)(); elGain = elAC.createGain(); elGain.connect(elAC.destination);
        const res = () => { if (elAC.state !== 'running') elAC.resume().catch(() => {}); }; addEventListener('pointerdown', res, true); addEventListener('touchend', res, true); }
      if (elSrcFor !== v) { elAC.createMediaElementSource(v).connect(elGain); elSrcFor = v; }
      elGain.gain.value = x; v.volume = 1; return; } catch (e) {} }
  v.volume = Math.max(0, Math.min(1, x)); }
function elStop() { document.querySelectorAll('.el-vids video').forEach(v => { v.pause(); v.__go = false; }); elVs = null; elVis = false; }
(function elTick() { requestAnimationFrame(elTick); const vs = elVs; if (!vs) return;
  /* Nov 4: the beat really STOPS (pauses) when the four are off screen, when you leave The Mirror, when the page is hidden and when the speaker is muted —
     phones ignore volume, so pausing is the only sure stop. It fades in (1 s) when they come back. A silent video is the clock that keeps all four together */
  const snd = vs[0], clk = vs.length > 1 ? vs[1] : vs[0];
  const lvl = window.__sndLevel == null ? 0.5 : window.__sndLevel, want = false && elVis && !document.hidden && lvl > 0, target = want ? Math.min(1, lvl) * 0.6 : 0;
  const nowT = performance.now(), dtS = Math.min(0.25, (nowT - (elTick.t || nowT)) / 1000); elTick.t = nowT;
  if (want && snd.paused && !clk.paused && !snd.seeking) { elVol = 0; try { snd.currentTime = clk.currentTime; } catch (e) {} snd.muted = false; const q = snd.play(); if (q) q.catch(() => {}); }
  elVol += (target - elVol) * (1 - Math.exp(-dtS * 3)); if (Math.abs(target - elVol) < 0.003) elVol = target;
  if (!snd.paused) elSetVol(snd, Math.max(0, Math.min(1, elVol)));
  /* Dec 19 (Sandy: murmurations stuck): the beat is off on the preview, so the birds video plays on silently with the other three instead of being paused */
  if (!want && snd.closest && snd.closest('#section-view.ms-screens')) { snd.muted = true; if (snd.paused && !clk.paused) { try { snd.currentTime = clk.currentTime; } catch (e) {} const q = snd.play(); if (q) q.catch(() => {}); } }
  else if (!want && !snd.paused && (elVol < 0.02 || lvl === 0 || document.hidden || EL_IOS)) { if (EL_IOS && elVol > 0.02 && lvl > 0 && !document.hidden) { /* iPhone: let the 1 s fade try first */ if (!snd.__offT) snd.__offT = nowT; if (nowT - snd.__offT > 1000) { snd.pause(); snd.__offT = 0; } } else { snd.pause(); snd.__offT = 0; } }
  if (want) snd.__offT = 0;
  if (clk.paused || !clk.duration) return;
  const D = clk.duration || 22.5225, t0 = clk.currentTime;
  for (let k = 0; k < vs.length; k++) { const v = vs[k]; if (v === clk || v.paused || !v.duration || v.seeking) continue; let d = t0 - v.currentTime; if (d > D / 2) d -= D; if (d < -D / 2) d += D;
    if (Math.abs(d) > 0.5) { if (!v.__snapT || nowT - v.__snapT > 1500) { v.__snapT = nowT; try { v.currentTime = t0 + 0.05; } catch (e) {} } continue; }
    v.playbackRate = Math.abs(d) < 0.01 ? 1 : 1 + Math.max(-0.05, Math.min(0.05, d * 0.5)); } })();
(function elPhone() { requestAnimationFrame(elPhone); if (innerWidth > 760) return;   /* Nov 2: phone — the 2x2 elementals start together with the beat on The Mirror, stop when it closes */
  const SV = document.querySelector('#section-view.on'), f = SV ? [...SV.querySelectorAll('.fr.mir-wide')].find(x => x.querySelector('.el4 video')) : null;
  if (f) { if (!elVs || !f.contains(elVs[0])) elStart(f); } else if (elVs && !elVs[0].closest('.el-vids')) elStop(); })();
(function topSpeaker() { requestAnimationFrame(topSpeaker);   /* Nov 2, desktop: after the intro the speaker sits next to Contact on every page */
  if (document.body.classList.contains('intro-desk-on')) return;
  const sw = document.querySelector('#playbar .sndwrap'), ta = document.querySelector('.top-actions'), ct = document.getElementById('top-contact');
  if (sw && ta && ct && (document.body.classList.contains('space-band') || document.querySelector('#section-view.on'))) ta.insertBefore(sw, ct); })();
(function elementalNames() {   // The Mirror, desktop: the four names over the elementals are live, sharp white type (the picture's own faded names are painted out)
  let btn = null, names = null;
  const N = [['Murmurations', 12.4], ['Cymatics', 37.3], ['Fractals', 62.2], ['Kaleidoscopes', 86.7]];
  (function f() { requestAnimationFrame(f);
    const SV = document.querySelector('#section-view.on'), b = innerWidth > 760 && SV ? [...SV.querySelectorAll('.fr.mir-wide:not(.mir-lined)')].find(x => x.querySelector('img[src*="seenik-03c"], img[src*="elementals-clean"]')) : null;
    if (b !== btn) { if (names) names.remove(); names = null; btn = b; if (!b) { elStop(); return; }
      const im = b.querySelector('img'); if (im && /seenik-03c/.test(im.src)) im.src = 'preview/space-img/elementals-clean.jpg';
      names = document.createElement('div'); names.className = 'el-names'; names.setAttribute('aria-hidden', 'true');
      names.innerHTML = N.map(([t, x]) => `<span style="left:${x}%">${t}</span>`).join(''); b.parentElement.appendChild(names);
      if (!b.querySelector('.el-vids')) { b.insertAdjacentHTML('beforeend', `<span class="el-vids">${[['murmuration', 25], ['cymatics', 409], ['fractal', 792], ['kaleidoscope', 1179]].map(([n, x]) => `<video style="left:${(x / 1540 * 100).toFixed(3)}%" data-clip="preview/space-img/el-${n === 'murmuration' ? 'murmuration-beat' : n}.mp4?v=beat" muted loop playsinline preload="auto" aria-hidden="true"></video>`).join('')}</span>`);
        MirrorEye.first(() => { if (!b.isConnected) return; b.querySelectorAll('video[data-clip]').forEach(m => { m.src = m.dataset.clip; m.removeAttribute('data-clip'); }); elStart(b); }); } else elStart(b); }
    if (!btn || !names) return;
    const op = names.offsetParent || document.body, r = btn.getBoundingClientRect(), pr = op.getBoundingClientRect();
    names.style.left = (r.left - pr.left + op.scrollLeft - op.clientLeft) + 'px'; names.style.top = (r.top - pr.top + op.scrollTop - op.clientTop + r.height * (37 / 462)) + 'px'; names.style.width = r.width + 'px';
  })();
})();
(function mirTitleZoom() {   // The Mirror, desktop: when the title comes into view it grows from where it is until it spans the eye's outer circle, and stays that size;
  // as it grows, the line underneath comes in from wide, soft, spread-out letters to sharp
  let el = null, t0 = 0;
  const ease = x => (x = Math.max(0, Math.min(1, x)), x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
  (function f(now) { requestAnimationFrame(f);
    const SV = document.querySelector('#section-view.on'), cur = SV && !SV.classList.contains('arriving') ? SV.querySelector('.mir-title3d') : null;   // Oct 25: on the phone too
    if (cur !== el) { el = cur; t0 = 0; if (el) { el.querySelector('.t3').style.scale = '1'; el.querySelector('.sub').classList.add('pre'); } }
    if (!el) return;
    const t3 = el.querySelector('.t3'), sub = el.querySelector('.sub'), pic = el.parentElement.querySelector('.mir-par img, .mir-par canvas, .mir-par');
    if (!t0) { const r = t3.getBoundingClientRect(); if (r.top < innerHeight * .8 && r.bottom > 0) { t0 = now; dispatchEvent(new Event('sn-title3d')); } else return; }   /* Nov 1: tells the title sound it has started */
    const w = t3.offsetWidth, ring = pic.getBoundingClientRect().width * (1544 / 2400) * .96, S = w ? Math.max(1, ring / w) : 1, u = ease(((now - t0) / 1000 - .4) / 2.4);
    t3.style.transformOrigin = '50% 100%'; t3.style.scale = (1 + (S - 1) * u).toFixed(4);
    if ((now - t0) / 1000 > 1.0 && sub.classList.contains('pre')) { sub.classList.remove('pre'); sub.classList.add('enter'); }
  })(performance.now());
})();
(function tilt() { requestAnimationFrame(tilt); const v = window.__eyeView, el = document.querySelector('#section-view.on .mir-title3d .t3'); if (!v || !el) return;
  el.style.setProperty('--try', (v[0] * 14).toFixed(2) + 'deg'); el.style.setProperty('--trx', (-v[1] * 10).toFixed(2) + 'deg'); })();
