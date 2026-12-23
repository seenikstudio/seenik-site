(function () {   // the void: a strip of pure black between the top and bottom lines. Only the geodesic field and the three discs live in it;
                 // nothing of the main scene floats above or below it, where the 3D space keeps moving. On a selection the black bleeds
                 // up and down to fill the screen; then the space world slowly comes back up behind the page, dimmed so the text reads.
  const T = document.getElementById('band-top'), B = document.getElementById('band-bot'), mm = document.getElementById('bm-mid');
  const clipEls = [document.getElementById('stage'), document.getElementById('stars')], sparkle = document.getElementById('stars');
  // The Mirror's wave: the version with its black made see-through, so the top blends into the space
  // The Mirror's wave: Sandy's animated version, slowed and stretched; its black drops out (screen blend) and the edges fade into space
  new MutationObserver(() => document.querySelectorAll('img[src*="seenik-02c"]').forEach(im => {
    const v = document.createElement('video'); v.src = (window.WAVE_SRC || 'preview/space-img/wave3-topaz.mp4'); v.muted = true; v.defaultMuted = true; v.setAttribute('muted', '');   /* Oct 25: Sandy's final wave, its background cleaned to pure black */   // plays forward, then backward: no jump back to the start
     v.loop = true; v.autoplay = true; v.playsInline = true; v.setAttribute('playsinline', '');
    v.className = 'wave-live'; im.replaceWith(v); v.play().catch(() => {});
  })).observe(document.body, { childList: true, subtree: true });
  const body = document.body; mm.style.transition = 'none';
  // the explosion: the strip breaks into black triangular shards that fly outward, spin and fade, revealing the space behind
  function explode(top, bot) {
    const W = innerWidth, H = bot - top, cols = innerWidth <= 760 ? 7 : 16, rows = 3, cw = W / cols, rh = H / rows, cx = W / 2, cy = (top + bot) / 2;
    const box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;overflow:hidden;';
    mm.after(box);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (let h = 0; h < 2; h++) {
      const x = c * cw, y = top + r * rh, el = document.createElement('i');
      el.style.cssText = `position:absolute;left:${x - 1}px;top:${y - 1}px;width:${cw + 2}px;height:${rh + 2}px;background:#000;will-change:transform,opacity;` +
        `clip-path:polygon(${h ? '0 0,100% 0,0 100%' : '100% 0,100% 100%,0 100%'});`;
      box.appendChild(el);
      const mx = x + cw / 2 - cx, my = y + rh / 2 - cy, d = Math.hypot(mx, my) + 40, sp = 0.9 + Math.random() * 0.9;
      const tx = mx / d * (380 + Math.random() * 520) * sp, ty = my / d * (260 + Math.random() * 380) * sp + (Math.random() - .5) * 120;
      el.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${tx}px, ${ty}px) rotate(${(Math.random() - .5) * 220}deg) scale(${0.35 + Math.random() * 0.4})`, opacity: 0 }],
        { duration: 1100 + Math.random() * 500, delay: d * 0.25, easing: 'cubic-bezier(.15,.7,.3,1)', fill: 'forwards' });
    }
    setTimeout(() => box.remove(), 2600);
  }
  const PAGE_DIM = innerWidth <= 760 ? 0.34 : 0.2;   // how much black stays over the space behind a page
  let vis = 0, k = 0, last = performance.now(), clipped = false, bledAt = 0, lastPg = '', dipFrom = 1, dipStart = 0;
  (function f(now) { requestAnimationFrame(f);
    now = now || performance.now(); const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const band = body.classList.contains('space-band'), away = body.classList.contains('artist-on');
    if (!away) body.classList.remove('space-bled');
    if (away && !body.classList.contains('space-bled')) {   // a disc was chosen: the black strip explodes into shards and you are left in open space
      if (band && vis > 0.5) explode(parseFloat(T.style.top) || innerHeight / 2, parseFloat(B.style.top) || innerHeight / 2);
      body.classList.add('space-bled'); bledAt = now; k = 1; vis = 0;
    }
    const bled = body.classList.contains('space-bled');
    // one continuous move: the black fills the screen and, without stopping, slowly gives way to the space behind the page
    const kT = ((band && away) || bled) ? 1 : 0;
    // moving between pages: a short dip into black, then the same slow fade into the new place in space
    const pgNow = body.dataset.spacePage + '|' + (document.querySelector('#section-view .ct-sleek') ? 'c' : '');
    // moving between pages: no black dip; the space stays in view and you fly through it to the next place
    lastPg = bled ? pgNow : '';
    if (bled && now < bledAt) { const p = Math.min(1, (now - dipStart) / 650); vis = dipFrom + (1 - dipFrom) * p * p * (3 - 2 * p); }
    else if (bled) { const p = Math.min(1, (now - bledAt) / 1200), ease = p * p * (3 - 2 * p); vis = PAGE_DIM * ease; }
    else vis += (((band || bled) ? 1 : 0) - vis) * Math.min(1, dt * 2.5);
    k += (kT - k) * Math.min(1, dt * 3.4); if (Math.abs(kT - k) < 0.002) k = kT;
    const e = k * k * (3 - 2 * k), H = innerHeight;
    const t = parseFloat(T.style.top) || H / 2, b = parseFloat(B.style.top) || H / 2;
    const top = bled ? 0 : t, bot = bled ? H : b;
    mm.style.top = top + 'px'; mm.style.height = Math.max(0, bot - top) + 'px'; mm.style.opacity = vis;
    // inside the strip: only the field and the discs (no cursor sparkle)
    sparkle.style.visibility = band && !away ? 'hidden' : '';
    if (band && !away && !bled) { const c = 'inset(' + top.toFixed(1) + 'px 0 ' + (H - bot).toFixed(1) + 'px 0)'; clipEls.forEach(el => el.style.clipPath = c); clipped = true; }
    else if (clipped) { clipEls.forEach(el => el.style.clipPath = ''); clipped = false; }
  })();
})();
