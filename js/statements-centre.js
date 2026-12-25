/* r2 Dec 19 (Sandy): every line of words sits exactly centred in the space between what is above and below it.
   The Studio copies the "Based in North Vancouver" line (the one she likes): the same clear space above and below, measured from the
   film-strip edge to the tops and baselines of the letters. The Mirror's statements are centred in their gaps.
   The Studio's top header gets a thin line above and below, with 0.9x the big line's cap height of clear space (about 1.15x the small line's).
   Measured in layout (expand-in scaling is undone), so the entrances never move the final position. */
(() => {
  const SV = document.getElementById('section-view'); if (!SV) return;
  const MET = {};
  const met = cs => { const k = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; if (MET[k]) return MET[k];
    const c = document.createElement('canvas').getContext('2d'); c.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; const m = c.measureText('HXEB');
    const v = { asc: m.fontBoundingBoxAscent, desc: m.fontBoundingBoxDescent, cap: m.actualBoundingBoxAscent }; if (document.fonts && document.fonts.check(c.font)) MET[k] = v; return v; };
  const scaleOf = el => { let s = 1; const cs = getComputedStyle(el); if (cs.transform && cs.transform !== 'none') { const m = cs.transform.match(/matrix(3d)?\(([^)]+)\)/); if (m) s *= parseFloat(m[2].split(',')[0]); }
    if (cs.scale && cs.scale !== 'none') s *= parseFloat(cs.scale); return s || 1; };
  const scaler = el => { for (let e = el; e && e !== SV; e = e.parentElement) { const s = scaleOf(e); if (Math.abs(s - 1) > 1e-4) { const r = e.getBoundingClientRect(), cy = (r.top + r.bottom) / 2; return y => cy + (y - cy) / s; } } return y => y; };
  const box = el => { const r = el.getBoundingClientRect(), u = scaler(el); return { top: u(r.top), bottom: u(r.bottom) }; };
  const caps = w => { let top = Infinity, bot = -Infinity;
    w.querySelectorAll('.mir-big, .mir-small, .mir-one').forEach(p => { if (!p.getClientRects().length || !p.textContent.trim()) return;
      const rg = document.createRange(); rg.selectNodeContents(p); const rs = [...rg.getClientRects()].filter(r => r.width > 1 && r.height > 1); if (!rs.length) return;
      const u = scaler(p), first = rs.reduce((a, r) => r.top < a.top ? r : a), last = rs.reduce((a, r) => r.bottom > a.bottom ? r : a);
      const f = s => (s.height - (s.m.asc + s.m.desc)) / 2;
      const m1 = met(getComputedStyle(big(p))), m2 = m1;
      top = Math.min(top, u(first.top + (first.height - (m1.asc + m1.desc)) / 2 + (m1.asc - m1.cap)));
      bot = Math.max(bot, u(last.top + (last.height - (m2.asc + m2.desc)) / 2 + m2.asc)); });
    return top < bot ? { top, bottom: bot } : null; };
  const big = p => { let best = p, f = 0; [p, ...p.querySelectorAll('*')].forEach(e => { if (!e.getClientRects().length || !e.textContent.trim()) return; const v = parseFloat(getComputedStyle(e).fontSize); if (v > f) { f = v; best = e; } }); return best; };
  const vis = el => el && el.getClientRects().length && getComputedStyle(el).display !== 'none';
  const strip = 6;   /* the film-strip edge: 6 px inside the picture's frame (see the sprockets CSS) */
  const set = (el, prop, v) => el.style.setProperty(prop, v.toFixed(1) + 'px', 'important');
  const px = (el, prop) => parseFloat(el.style.getPropertyValue(prop)) || parseFloat(getComputedStyle(el)[prop.replace(/-(\w)/g, (_, c) => c.toUpperCase())]) || 0;
  const logoFrac = () => innerWidth <= 760 ? 1 - .123 : .858;   /* where the Seenik logo visibly ends, faint glow included: the site's own measured values (phone gap script / Oct 25 desktop centring) */
  const topEdge = A => {   /* the lowest visible thing in the top block: the contact form, or the logo's wing if it hangs lower */
    const fm = A.querySelector('form'); let b = vis(fm) ? box(fm).bottom : -Infinity; const lo = A.querySelector('.st-logo');
    if (vis(lo)) { const r = lo.getBoundingClientRect(), cp = getComputedStyle(lo).clipPath, m = cp && cp.match(/inset\(([\d.]+)%\s+[\d.]+%\s+([\d.]+)%/), clip = m ? 1 - parseFloat(m[2]) / 100 : 1;
      b = Math.max(b, r.top + (r.bottom - r.top) * Math.min(logoFrac(), clip)); }
    return isFinite(b) ? b : box(A).bottom; };
  const studio = () => {
    const pairs = [ ['.st-top', '.st-ground', '.st-fern'], ['.st-fern', '.st-stage .st-say:not(.st-based)', '.st-photo'], ['.st-photo', '.st-based', '.st-pier'] ].map(([a, w, b]) => [SV.querySelector(a), SV.querySelector(w), SV.querySelector(b)]);
    const gaps = ([A, W, B]) => { if (!vis(A) || !vis(W) || !vis(B)) return null; const c = caps(W); if (!c) return null;
      const ab = A.matches('.st-top') ? topEdge(A) : box(A).bottom - strip, bt = box(B).top + strip; return { above: c.top - ab, below: bt - c.bottom }; };
    const ref = gaps(pairs[2]); if (!ref) return [];
    const out = [];
    pairs.forEach((pr, i) => { const g = gaps(pr); if (!g) return; out.push({ line: pr[1].textContent.trim().replace(/\s+/g, ' ').slice(0, 44), above: +g.above.toFixed(1), below: +g.below.toFixed(1), ref: i === 2 });
      if (i === 2) return;   /* Based in North Vancouver: the reference, left as it is */
      const one = i === 0 && innerWidth > 760 && vis(pr[1].querySelector('.st-one-desk')), G = Math.max(50, Math.min(100, innerHeight * .09));   /* Dec 25 (Sandy): the sentence under the logo has the same space above it (to the logo) as below it (to the film strip), close enough to show without scrolling */
      const W = pr[1], dA = (one ? G : ref.above) - g.above, dB = (one ? G : ref.below) - g.below;
      if (Math.abs(dA) > .5) set(W, 'margin-top', px(W, 'margin-top') + dA);
      if (Math.abs(dB) > .5) set(W, 'margin-bottom', px(W, 'margin-bottom') + dB); });
    /* the top header between its two lines */
    const H = SV.querySelector('.st-top-desk');
    if (vis(H)) { const c = caps(H), b = box(H); if (c) { const capsAll = [...H.querySelectorAll('.mir-big, .mir-small')].filter(e => e.getClientRects().length).map(e => met(getComputedStyle(big(e))).cap), cap = Math.max(...capsAll), want = 0.9 * cap;   /* 0.9x the big line's cap height = about 1.15x the small line's: breathing room, not too far */
      const a = c.top - b.top - 1, d = b.bottom - 1 - c.bottom; out.push({ line: 'Studio header (lines)', above: +a.toFixed(1), below: +d.toFixed(1), cap: +cap.toFixed(1), target: +want.toFixed(1) });
      if (Math.abs(want - a) > .5) set(H, 'padding-top', px(H, 'padding-top') + want - a);
      if (Math.abs(want - d) > .5) set(H, 'padding-bottom', px(H, 'padding-bottom') + want - d); } }
    return out; };
  const mirror = () => {   /* each statement centred between the nearest thing above and below it, wherever the layout puts it (the phone reorders) */
    const body = SV.querySelector('.sv-body'); if (!body) return [];
    const edge = el => el.matches('.mir-stage') ? el.querySelector('.mir-hero') : el.matches('.ms-moon-sec') ? el.querySelector('.ms-moon-row') : el;
    const blocks = [...body.children].filter(e => !e.matches('.mir-sing, .mir-open-ph, script, style') && vis(e)).map(e => box(edge(e))).filter(b => b.bottom - b.top > 4);
    const sts = [...body.querySelectorAll(':scope > .mir-sing:not(.mir-top)')].filter(vis).map(w => ({ w, off: parseFloat(w.style.getPropertyValue('top')) || 0, c: caps(w) })).filter(x => x.c);
    sts.forEach(x => { x.t = x.c.top - x.off; x.b = x.c.bottom - x.off; });
    const out = [];
    for (let it = 0; it < 6; it++) sts.forEach(x => {   /* a few passes: chains of statements settle into equal gaps */
      const mid = (x.t + x.b) / 2 + x.off, h = x.b - x.t;
      let A = -Infinity, B = Infinity;
      blocks.forEach(b => { if (b.bottom <= mid - h / 2 + 2 && b.bottom > A) A = b.bottom; if (b.top >= mid + h / 2 - 2 && b.top < B) B = b.top; });
      sts.forEach(o => { if (o === x) return; const ot = o.t + o.off, ob = o.b + o.off; if (ob <= mid && ob > A) A = ob; if (ot >= mid && ot < B) B = ot; });
      if (!isFinite(A) || !isFinite(B)) return;
      x.off = (A + B) / 2 - (x.t + x.b) / 2; x.A = A; x.B = B; });
    sts.forEach(x => { x.w.style.setProperty('position', 'relative', 'important'); const cur = parseFloat(x.w.style.getPropertyValue('top')) || 0; if (Math.abs(cur - x.off) > .5) set(x.w, 'top', x.off);
      if (x.A != null) out.push({ line: x.w.textContent.trim().replace(/\s+/g, ' ').slice(0, 44), above: +((x.t + x.off) - x.A).toFixed(1), below: +(x.B - (x.b + x.off)).toFixed(1) }); });
    return out; };
  const run = () => { if (!SV.classList.contains('on')) return []; return SV.querySelector('.st-stage') ? studio() : SV.querySelector('.mir-stage') ? (innerWidth > 760 ? [] : mirror()) : []; };   /* r4: desktop Mirror = msScreens */
  window.StatementsCentre = run;   // also run while a page is being made ready, so its words are in place before it is seen
  setInterval(run, 300); addEventListener('resize', run);
})();
