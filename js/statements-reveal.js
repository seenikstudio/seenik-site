(function laser() {   // A4 laser scan reveal, desktop: a bar of light sweeps down each block of text and writes it, one block after another, as it comes into view.
  // Once written, text stays written (scrolling back up changes nothing) until the page is opened again.
  const SV = document.getElementById('section-view'); if (!SV) return;
  const bar = document.createElement('div'); bar.id = 'lz-bar'; document.body.appendChild(bar);
  const PICK = '.mir-top, .sv-t, .reel-intro, .mir-sing > *, h1, h2, h3, h4, p, li, figcaption, blockquote, label, .lab';
  const SKIP = '.rights, a, button, input, textarea, select, form *, nav, .site-nav, .mir-title3d, .mir-keep, .mir-credit, .mir-open-ph, .mir-one, .ph-only, [aria-hidden="true"]';
  let items = [], busy = null, op = null, wave = null, scr = null, ret = null, seen = new WeakSet();
  const ease = x => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x));
  const hide = el => { el.style.setProperty('clip-path', 'inset(0 0 100% 0)', 'important'); };
  const collect = () => {
    if (!SV.querySelector('.mir-stage, .st-stage')) return;   // only The Studio and The Mirror; the artist's pages stay as they are
    const found = [...SV.querySelectorAll(PICK)].filter(el => !seen.has(el) && !el.closest(SKIP) && !el.querySelector('img, video, canvas, iframe, button, input, .reel, .pano') && el.textContent.trim() && el.getClientRects().length);
    const fresh = found.filter(el => !found.some(o => o !== el && o.contains(el)) && !items.some(it => it.el.contains(el)));
    fresh.forEach(el => { seen.add(el); el.classList.add('lz');
      if (true) {   /* Dec 19 (Sandy): no lasers; every block, the titles too, expands in gently */ el.classList.add('lz-fold'); return items.push({ el, done: 0, fold: 1 }); }   // Oct 25: only the two top titles get the laser; everything lower folds in softly
      else if (el.classList.contains('mir-open')) { el.classList.add('scan'); [...el.children].forEach(c => c.style.clipPath = 'inset(0 0 100% 0)'); } else hide(el); items.push({ el, done: 0 }); });
    if (fresh.length) items.sort((u, v) => u.el.compareDocumentPosition(v.el) & 4 ? -1 : 1);
  };
  new MutationObserver(collect).observe(SV, { childList: true, subtree: true });
  const sweepBar = (r, y, o) => { bar.style.left = (r.left - r.width * .04) + 'px'; bar.style.width = (r.width * 1.08) + 'px'; bar.style.top = (y - 1) + 'px'; bar.style.opacity = o; };
  (function f(now) { requestAnimationFrame(f); if (!bar.isConnected || (bar.parentElement !== document.body && (!busy || bar.parentElement !== busy.el))) { bar.style.cssText = 'opacity:0'; document.body.appendChild(bar); }
    items = items.filter(it => it.el.isConnected);
    if (busy && !busy.el.isConnected) busy = null;
    if (!SV.classList.contains('on')) { bar.style.opacity = 0; return; }   /* Oct 26: no waiting for the page to finish arriving */
    items.forEach(it => { if (it.fold && !it.done) { const r = it.el.getBoundingClientRect(); if (r.top < innerHeight * .88 && r.bottom > 0) { it.el.classList.add('lz-in'); it.done = 1; } } });   /* Oct 26: lower statements unfold the moment they come into view, never waiting behind the opening */
    items.forEach(it => { if (!it.done && it !== busy && it.el.getBoundingClientRect().bottom < 0) { it.done = 1; it.el.classList.add('lz-in'); it.el.style.setProperty('clip-path', 'none', 'important'); [...it.el.children].forEach((c, i) => c.style.clipPath = it.el.classList.contains('mir-open') && i === 0 ? 'inset(0 0 100% 0)' : ''); if (it.el.classList.contains('mir-top')) { it.el.querySelector('.mir-big').style.setProperty('clip-path', 'inset(0 0 100% 0)', 'important'); it.el.querySelector('.mir-small:not(.mir-keep)').style.setProperty('clip-path', 'none', 'important'); } } });   // scrolled past before its turn: simply shown
    if (op && op.el.isConnected) {   // The Mirror's opening, on its own track: line one is written, the light goes back up, and line two is written in its place
      const el = op.el, t = (now - op.t0) / 1000, sp = [...el.children].filter(c => c.tagName === 'SPAN'), ln = el.querySelector('.scanline'), er = el.getBoundingClientRect(), r = sp[0].getBoundingClientRect();
      const D = 1.1, H = 2.4, U = .9, P = .4, E = D + H + U + P;
      let a0 = 0, a1 = 0, y, o = 1;
      if (t < D) { a0 = ease(t / D); y = r.height * a0; }
      else if (t < D + H) { a0 = 1; y = r.height; o = Math.max(0, 1 - (t - D) / .5); }
      else if (t < D + H + U) { a0 = 1 - ease((t - D - H) / U); y = r.height * a0; }
      else if (t < E) { y = 0; o = 0; }
      else { a1 = Math.min(1, ease((t - E) / D)); y = r.height * a1; o = t < E + D ? 1 : Math.max(0, 1 - (t - E - D) / .5); }
      sp.forEach((s, i) => s.style.clipPath = `inset(-30% -6% ${((1 - (i ? a1 : a0)) * 130 - 30).toFixed(2)}% -6%)`);
      if (ln) { ln.style.top = (r.top - er.top + y - 1).toFixed(1) + 'px'; ln.style.opacity = o.toFixed(3); }
      if (t > E + D + .6) op = null;
    }
    if (wave && wave.el.isConnected) {   // "moving through a single living thing": the letters ride a wave as they appear, then settle
      const tw = (now - wave.t0) / 1000, env = tw < wave.D ? 1 : Math.max(0, 1 - (tw - wave.D) / 2.4), ls = wave.el.querySelectorAll('.wv i');
      const amp = ls.length ? parseFloat(getComputedStyle(ls[0]).fontSize) * .08 : 0;
      ls.forEach((c, i) => c.style.transform = env > 0 ? `translate3d(0, ${(Math.sin(i * .35 - tw * 3.6) * amp * env * env).toFixed(3)}px, 0)` : '');   // GPU, sub-pixel: smooth
      if (env <= 0) wave = null;
    } else wave = null;
    if (!busy) { const nx = items.find(it => { if (it.done || it.fold) return false; const r = it.el.getBoundingClientRect(); return r.top < innerHeight * .88 && r.bottom > 0; }); if (!nx) { if (!ret) bar.style.opacity = 0; return; } busy = nx; busy.t0 = now; }
    if (busy.fold) { busy.el.classList.add('lz-in'); busy.done = 1; busy = null; return; }
    const el = busy.el, t = (now - busy.t0) / 1000;
    if (el.classList.contains('mir-top')) {   // the opening, the same on The Mirror and The Studio: a laser exactly as wide as the first line scans down and writes it,
      // carries on past it while it stretches to the width of the second line, then rises and writes the second line from the bottom up. Both lines stay.
      const big = el.querySelector('.mir-big'), sm = el.querySelector('.mir-small'); if (!big) { busy.done = 1; busy = null; return; }
      if (!sm) {   // one line (The Studio): the same laser, exactly as wide as the words, scans down and writes it, then fades
        const rg = document.createRange(); rg.selectNodeContents(big); const wb = rg.getBoundingClientRect(), bb = big.getBoundingClientRect(), top = bb.top - 10, end = bb.bottom + 4, DN = 1.3, F = .5;
        const y = top + (end - top) * ease(t / DN), o = t < DN ? 1 : Math.max(0, 1 - (t - DN) / F);
        bar.style.cssText = `left:${wb.left}px;top:${y - 1}px;width:${wb.width}px;height:2px;opacity:${o};box-shadow:0 0 18px 3px rgba(170,200,255,.75),0 0 50px 8px rgba(120,160,255,.35)`;
        big.style.setProperty('clip-path', t < DN ? `inset(-40% -10% ${Math.max(0, big.getBoundingClientRect().bottom - y + LAG).toFixed(1)}px -10%)` : 'none', 'important');
        if (t > DN + F) { bar.style.cssText = 'opacity:0'; busy.done = 1; busy = null; } return; }
      const tw = e => { const rg = document.createRange(); rg.selectNodeContents(e); return rg.getBoundingClientRect(); };   // the words themselves, not the box
      const vr = e => { const sp = [...e.querySelectorAll('span.ev-ph')].find(x => x.offsetParent); return (sp || e).getBoundingClientRect(); };   // the letters themselves (on the phone the line box is taller than the letters)
      const bb = vr(big), bs = vr(sm), wb = tw(big), wsm = tw(sm);
      const DN = .93, GO = .64, UP = 1.07, F = .36,   /* Oct 26: same motion, faster: 3.0 s in all (was 4.2 s) */ T1 = DN, T2 = T1 + GO, T3 = T2 + UP;
      const top = bb.top - 10, mid = bb.bottom + 4, bot = bs.bottom + 18;
      if (bar.parentElement !== el) { el.style.position = 'relative'; el.style.isolation = 'isolate'; el.appendChild(bar); }   // the light travels inside the title itself, so it can never drift from the words
      const er = el.getBoundingClientRect(), LAG = 5;   // the words only appear once the light has passed: they trail just behind it, coming out from underneath
      const flat = (y, cx, w, h, o) => { bar.style.cssText = `position:absolute;z-index:20;left:${cx - w / 2 - er.left}px;top:${y - h / 2 - er.top}px;width:${w}px;height:${h}px;opacity:${o};box-shadow:0 0 ${10 + h * 4}px ${1 + h}px rgba(170,200,255,.75),0 0 ${30 + h * 10}px ${4 + h * 2}px rgba(120,160,255,.35)`; };
      const clip = (e, v) => e.style.setProperty('clip-path', v, 'important');
      const c1 = (wb.left + wb.right) / 2, c2 = (wsm.left + wsm.right) / 2;
      if (t < T1) { const y = top + (mid - top) * ease(t / DN); flat(y, c1, wb.width, 2, 1); clip(big, `inset(-40% -10% ${Math.max(0, big.getBoundingClientRect().bottom - y + LAG).toFixed(1)}px -10%)`); clip(sm, 'inset(0 0 100% 0)'); return; }
      clip(big, 'none');
      if (t < T2) { const u = ease((t - T1) / GO), y = mid + (bot - mid) * u; flat(y, c1 + (c2 - c1) * u, wb.width + (wsm.width - wb.width) * u, 2 + 2 * u, 1); clip(sm, 'inset(0 0 100% 0)'); return; }   // past the first line, growing to the second line's width
      if (!wave || wave.el !== el) wave = { el, t0: now, D: UP };
      const stop = innerWidth <= 760 ? (bb.bottom + bs.top) / 2 : bs.top - 6;   // phone: the light comes to rest exactly between the two lines
      if (t < T3) { const y = bot - (bot - stop) * ease((t - T2) / UP); flat(y, c2, wsm.width, 4, 1); clip(sm, `inset(${Math.max(0, y + LAG - sm.getBoundingClientRect().top).toFixed(1)}px -10% -60% -10%)`); return; }   // rising: the second line appears from the bottom up
      clip(sm, 'none'); const u = Math.min(1, (t - T3) / F); flat(stop, c2, wsm.width, 4 * (1 - u) + 1, 1 - u);
      if (u >= 1) { bar.style.cssText = 'opacity:0'; document.body.appendChild(bar); busy.done = 1; busy = null; }
      return;
    }
    if (el.classList.contains('mir-open')) { if (!el.querySelector('.scanline')) { const i = document.createElement('i'); i.className = 'scanline'; el.appendChild(i); } op = { el, t0: now }; busy.done = 1; busy = null; return; }
    const r = el.getBoundingClientRect(), D = Math.min(1.5, .8 + r.height / 300), u = ease(Math.min(1, t / D));
    el.style.setProperty('clip-path', `inset(-30% -6% ${((1 - u) * 130 - 30).toFixed(2)}% -6%)`, 'important');
    sweepBar(r, r.top + r.height * u, t < D ? 1 : Math.max(0, 1 - (t - D) / .25));
    if (t >= D + .25) { el.style.setProperty('clip-path', 'none', 'important'); busy.done = 1; busy = null; }
  })(performance.now());
})();
