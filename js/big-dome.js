/* A chapter's dome over the whole screen (Sandy, Dec 26: "there should be a full screen button", "it'll just take over their fucking screen", "a big back button and then it takes it to its place in the chapters").
   The film is never copied or restarted: the panel's own dome is lifted over the page (browser's top layer) and put back. A click also asks the browser for true full screen; if it says no, the dome still fills the window.
   A link with &full=1 (…/chapters.html?ch=9&full=1) opens with that chapter already big, waiting for one click, because browsers allow sound and full screen only after a click.
   In the corner: tilt and magnify, with Reset. The small panels keep tilt only. The tilting itself is js/dome-tilt.js. */
(() => {
  const FILM = '#section-view .wp-hero video[data-seg]', MAG = 2.5, LEAN = Math.round(DomeTilt.LEAN * 180 / Math.PI), root = document.documentElement;
  const ic = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const HAND = ic('<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M11 11.5V4a1.5 1.5 0 0 1 3 0v7.5"/><path d="M14 11.5V5.5a1.5 1.5 0 0 1 3 0V13"/><path d="M17 9.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1.5a6.5 6.5 0 0 1-5.3-2.7L3.5 15.6a1.6 1.6 0 0 1 2.4-2.1L8 15.5"/>');
  const GLASS = ic('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>'), FULL = ic('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'), BACK = ic('<path d="M19 12H5M11 6l-6 6 6 6"/>');
  const UI = `<div class="bd-ui"><button type="button" class="bd-back">${BACK}<span>Back</span></button><div class="bd-ctl">
    <label class="bd-row">${HAND}<span>Tilt to simulate a 65 foot dome</span><input type="range" class="bd-tilt" min="0" max="${LEAN}" step="any" value="0"></label>
    <label class="bd-row">${GLASS}<span>Magnify to look closer</span><input type="range" class="bd-mag" min="1" max="${MAG}" step="any" value="1"></label>
    <button type="button" class="bd-reset">Reset</button></div></div>`;
  let hero = null, v = null, ch = 0, pushed = false, z = 1, glide = 0, watch = 0;
  const q = s => hero.querySelector(s), fill = i => i.style.setProperty('--f', (i.value - i.min) / (i.max - i.min) * 100 + '%');
  const mag = k => { z = Math.max(1, Math.min(MAG, k)); hero.style.setProperty('--z', z); const i = q('.bd-mag'); i.value = z; fill(i); };
  /* the tilt slider and dragging the dome are the same tilt: the slider follows the drag */
  const follow = () => { if (!hero) return; const i = q('.bd-tilt'), d = DomeTilt.at(v) * 180 / Math.PI; if (Math.abs(i.value - d) > .05) { i.value = d; fill(i); } watch = requestAnimationFrame(follow); };
  const reset = () => { cancelAnimationFrame(glide); const z0 = z, t0 = performance.now(); DomeTilt.flat(v); const step = () => { if (!hero) return; const k = Math.min(1, (performance.now() - t0) / 900); mag(z0 + (1 - z0) * k * k * (3 - 2 * k)); if (k < 1) glide = requestAnimationFrame(step); }; step(); };
  const lift = () => { if (hero.matches(':popover-open')) hero.hidePopover(); hero.showPopover(); };
  const whole = () => { const f = root.requestFullscreen; if (f && !document.fullscreenElement) try { f.call(root, { navigationUI: 'hide' }).catch(() => {}); } catch (e) {} };
  const settle = () => dispatchEvent(new Event('resize'));   // the film and its tilt take their new size
  const address = big => '/worlds-preview/chapters.html?ch=' + ch + (big ? '&full=1' : '');

  function open(film, fromLink) {
    if (hero) return; v = film; hero = v.closest('.wp-hero'); ch = +v.closest('.wsong').id.replace(/\D/g, ''); DomeTilt.off(); Chapters.place({ ch });
    hero.insertAdjacentHTML('beforeend', UI); hero.classList.add('big'); hero.setAttribute('popover', 'manual'); lift(); mag(1); fill(q('.bd-tilt')); settle(); follow();
    if (fromLink) veil(); else { history.pushState(history.state, '', address(true)); pushed = true; whole(); if (v.paused) v.click(); } }
  /* arriving by the link: the panels' own invitation, over the big dome; its click starts the film with sound and takes the whole screen */
  function veil() { const el = document.createElement('div'); el.className = 'bl4'; el.setAttribute('role', 'button'); el.setAttribute('aria-label', 'Click here to begin. Best with sound on.');
    el.innerHTML = '<div class="stack"><span class="g">best with sound on</span><span class="line"></span><span class="pill"><span class="ring"></span>click here to begin</span></div>';
    hero.appendChild(el); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    el.addEventListener('click', e => { e.stopPropagation(); if (el._done) return; el._done = true; el.querySelector('.pill').classList.add('lit'); whole(); v.click(); setTimeout(() => { el.classList.remove('on'); el.classList.add('out'); }, 380); setTimeout(() => el.remove(), 930); }); }
  /* back = the same panel, in its place in the chapters */
  function shut() { if (!hero) return; const h = hero, n = ch; cancelAnimationFrame(watch); cancelAnimationFrame(glide); DomeTilt.off(); hero = null; z = 1;
    h.querySelectorAll('.bd-ui, .bl4').forEach(e => e.remove()); h.classList.remove('big'); h.removeAttribute('popover'); h.style.removeProperty('--z');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    const home = () => { Chapters.place({ ch: n }); settle(); }; home(); const late = () => { if (!hero && Chapters.isOpen()) Chapters.place({ ch: n }); };   /* the window gets its old size back a moment later: the panel stays in its place */
    addEventListener('resize', late); setTimeout(() => removeEventListener('resize', late), 2500); [250, 700].forEach(ms => setTimeout(() => { if (!hero && Chapters.isOpen()) home(); }, ms)); }
  const leave = () => { if (!hero) return; if (pushed) history.back(); else { history.replaceState(history.state, '', address(false)); shut(); } };
  window.BigDome = { back() { if (!hero) return false; pushed = false; shut(); return true; } };   // the browser's own Back does the same: js/address.js listens, because it is there before the router
  addEventListener('fullscreenchange', () => { if (!hero) return; if (document.fullscreenElement) { lift(); settle(); } else leave(); });   // Esc
  addEventListener('keydown', e => { if (hero && e.key === 'Escape' && !document.fullscreenElement) { e.preventDefault(); leave(); } }, true);
  addEventListener('wheel', e => { if (!hero) return; e.preventDefault(); e.stopImmediatePropagation(); cancelAnimationFrame(glide); mag(z * Math.exp(-e.deltaY * (e.deltaMode ? .03 : .0015))); }, { capture: true, passive: false });
  addEventListener('input', e => { if (!hero) return; const i = e.target; if (i.matches('.bd-tilt')) { fill(i); DomeTilt.set(v, i.value * Math.PI / 180); } else if (i.matches('.bd-mag')) { cancelAnimationFrame(glide); mag(+i.value); } }, true);
  /* the frame round a control is for the keyboard only */
  addEventListener('pointerdown', () => root.classList.add('bd-mouse'), true); addEventListener('keydown', () => root.classList.remove('bd-mouse'), true);
  /* heard before the page: a press on the controls neither pauses nor starts the film */
  addEventListener('click', e => { const t = e.target.closest && e.target.closest('.bd-open, .bd-ui *'); if (!t) return; e.stopImmediatePropagation(); if (t.closest('.bd-open')) open(t.closest('.wp-hero').querySelector('video[data-seg]')); else if (t.closest('.bd-back')) leave(); else if (t.closest('.bd-reset')) reset(); }, true);

  const dress = () => document.querySelectorAll(FILM).forEach(f => { if (f._big || !f.closest('.wsong')) return; f._big = 1; f.insertAdjacentHTML('afterend', `<button type="button" class="bd-open">${FULL}<span>Full screen</span></button>`); });
  dress(); new MutationObserver(dress).observe(root, { childList: true, subtree: true });
  if (root.classList.contains('bd-wait')) { const t0 = performance.now(), go = () => { const f = document.querySelector('#wsong-' + Site.start.ch + ' .wp-hero video[data-seg]'), sv = document.getElementById('section-view');
      if (f && window.DomeTilt && sv.classList.contains('on') && !sv.classList.contains('turning') && f.readyState >= 1) { open(f, true); root.classList.remove('bd-wait'); } else if (performance.now() - t0 < 12000) requestAnimationFrame(go); else root.classList.remove('bd-wait'); }; go(); }
})();
