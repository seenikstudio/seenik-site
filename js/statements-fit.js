(function fitStatements() {   // desktop: on The Mirror every statement is one line across, sized to fill the page width, and it keeps filling it as the window grows or shrinks.
  // The Studio uses exactly The Mirror's sizes (the size of "Not a film you watch…" for its big lines, of "Designed to feel like…" for the lines under them); longer statements break onto two lines instead of shrinking
  let key = '', probe = null;
  const prep = el => { el.style.setProperty('padding-left', '.16em', 'important'); el.style.setProperty('white-space', 'nowrap', 'important'); el.style.setProperty('max-width', 'none', 'important'); el.style.setProperty('width', 'max-content', 'important'); el.style.setProperty('letter-spacing', '.16em', 'important'); };
  const fitTo = (el, room) => { el.style.setProperty('font-size', '20px', 'important'); const w = el.offsetWidth;   // layout width: never fooled by an animation in progress
    return w > 0 ? Math.max(14, Math.min(52, 20 * room / w)) : 20; };
  (function f() { requestAnimationFrame(f);
    const SV = document.querySelector('#section-view.on'); if (!SV || innerWidth <= 760) { key = ''; return; }
    const els = [...SV.querySelectorAll('.mir-sing .mir-big, .mir-sing .mir-small')].filter(e => e.offsetParent);
    const k = innerWidth + 'x' + els.length + (SV.querySelector('.sv-t') || {}).textContent + (document.fonts ? document.fonts.status : ''); if (!els.length) { key = ''; return; } if (k === key && !els.some(e => !e._fit)) return; key = k; els.forEach(e => e._fit = 1);   /* Oct 26: a page rebuilt (e.g. after Contact) is always refitted */   // refit once the real fonts have loaded
    const studio = false;   // Oct 24: The Studio uses The Mirror's setup exactly: every statement one line across, sized to fill the width
    let BIG = 0, SMALL = 0;
    if (studio) {   // measure The Mirror's opening lines, off screen, the way The Mirror sizes them
      if (!probe) { probe = document.createElement('div'); probe.className = 'mir-sing'; probe.setAttribute('aria-hidden', 'true'); probe.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden';
        probe.innerHTML = '<p class="mir-big">Not a film you watch, but a world you inhabit</p><p class="mir-small">Designed to feel like moving through a single living thing</p>'; }
      const host = SV.querySelector('.mir-top') ? SV.querySelector('.mir-top').parentElement : SV; host.appendChild(probe);
      const [pb, ps] = probe.children; prep(pb); prep(ps); const room = Math.min(innerWidth - 96, 1500, 1240) * 0.95;
      BIG = fitTo(pb, room); SMALL = fitTo(ps, room); probe.remove();
    }
    let stmt = 0;   // The Mirror's statement size at this window width
    els.forEach(el => {
      const room = Math.min(innerWidth - 96, 1500, el.parentElement.clientWidth) * 0.95;
      el.querySelectorAll('br').forEach(b => b.style.setProperty('display', studio ? 'inline' : 'none', 'important'));
      prep(el);
      if (!studio && SV.querySelector('.st-stage')) {   // The Studio: its sentences are longer, so they may run wider than The Mirror's (up to nearly the full window) with slightly tighter spacing, to stay close to The Mirror's size
        el.style.setProperty('letter-spacing', '.1em', 'important'); el.style.setProperty('padding-left', '.1em', 'important'); el.style.removeProperty('margin-left'); el.style.removeProperty('justify-self');
        // Oct 24: The Studio follows The Mirror exactly: The Mirror's spacing, and every line stops at the same width as The Mirror's lines, leaving the same black margins left and right
        el.style.setProperty('letter-spacing', '.16em', 'important'); el.style.setProperty('padding-left', '.16em', 'important');
        if (el.closest('.st-top-desk')) {   // Oct 25 desktop: the Studio's opening in two lines; the second, shorter line is the bigger one (Mirror's 52px), the first a little smaller and free to run longer
          const two = el.classList.contains('mir-small'), fs = two ? 52 : Math.min(40, fitTo(el, Math.min(innerWidth - 160, 1400)));
          el.style.setProperty('font-size', fs.toFixed(2) + 'px', 'important'); el.style.translate = ''; return; }
        if (el.classList.contains('st-one-desk')) {   // Dec 25 (Sandy): the sentence under the logo, two lines of one size, the same size as "Grounded in earth imagery…"
          el.querySelector('.st-two').style.setProperty('display', 'inline', 'important'); el.style.setProperty('text-align', 'center', 'important'); el.style.setProperty('line-height', '1.7', 'important');
          el.style.setProperty('font-size', (Math.min(innerWidth * .85, 1323) / 42).toFixed(2) + 'px', 'important'); el.style.translate = '';
          const er = el.getBoundingClientRect(), pr = el.parentElement.getBoundingClientRect(); el.style.translate = ((pr.left + pr.right) / 2 - (er.left + er.right) / 2).toFixed(1) + 'px 0'; return; }
        const grow = el.closest('.st-top-say') ? 1.14 : el.closest('.st-say:not(.st-based)') ? 1.25 : el.closest('.st-based') ? 1.21 : 1;   // Oct 24: halfway back toward the earlier, bigger sizes (Seamless, dreamlike… stays as it is)
        const fs = Math.min(fitTo(el, Math.min(innerWidth - 96, 1500, 1238) * 0.95) * grow, fitTo(el, el.closest('.st-top-say') ? Math.min(innerWidth - 280, 1420) : innerWidth - 80)); el.style.setProperty('font-size', (el.closest('.st-ground') ? Math.min(fs, 38) : fs).toFixed(2) + 'px', 'important');   // Oct 24: scaled back 3%;   // as big as The Mirror's (52px, and 43px for the line under it) whenever the window is wide enough; the line under: 13 inches to the first line's 15   // the line under the opening: 13 inches to the first line's 15   // the first line keeps clear black space at both sides
        el.style.translate = ''; const er = el.getBoundingClientRect(), pr = el.parentElement.getBoundingClientRect();
        el.style.translate = ((pr.left + pr.right) / 2 - (er.left + er.right) / 2).toFixed(1) + 'px 0';   // wider than its column or not: its centre sits on the page's centre
        return; }
      if (!studio) { const fs = fitTo(el, room) * (el.matches('.mir-top .mir-small') ? .9 : 1);   // Oct 25: "A single living thing…" a little smaller
        el.style.setProperty('font-size', fs.toFixed(2) + 'px', 'important');
        if (el.closest('.mir-top')) { const m = window.__mirSizes && window.__mirSizes.w === innerWidth ? window.__mirSizes : (window.__mirSizes = { w: innerWidth }); m[el.classList.contains('mir-small') ? 'small' : 'big'] = fs; } return; }
      let fs = el.classList.contains('mir-small') ? SMALL : BIG; el.style.setProperty('font-size', fs.toFixed(2) + 'px', 'important');
      const w = el.getBoundingClientRect().width; if (w > room) el.style.setProperty('font-size', (fs * room / w).toFixed(2) + 'px', 'important');
      el.style.setProperty('text-align', 'center', 'important'); el.style.setProperty('margin-inline', 'auto', 'important');
    });
  })();
})();
