/* Dec 19 (Sandy): pictures, strips and the button expand in as they come into view; the montage frames play while seen */
(() => {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('ms-in'); io.unobserve(e.target); } }), { threshold: 0.12 });
  const vio = new IntersectionObserver(es => es.forEach(e => { const v = e.target; if (e.isIntersecting) { if (v.dataset.src) { v.src = v.dataset.src; v.removeAttribute('data-src'); v.addEventListener('playing', () => v.classList.add('on'), { once: true }); } v.play().catch(() => {}); } else v.pause(); }), { threshold: 0.2 });
  const scan = () => {
    document.querySelectorAll('#section-view .ms-fs, #section-view .ms-moon-sec, #section-view .st-fern, #section-view .st-photo, #section-view .st-pier, #section-view .st-dform, #section-view .st-contact').forEach(el => {
      if (el.dataset.msx) return; el.dataset.msx = 1; el.classList.add('ms-x'); if (el.closest('#section-view') && document.querySelector('#section-view .st-stage')) el.classList.add('ms-slow'); io.observe(el); });
    /* r5 Dec 19 (Sandy): the 14 chapter tiles are still pictures; only the moon moves (videos never load or play) */
  };
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true }); scan();
  /* clicking the moon (or its words): everything else fades to black, the moon bursts into one big firework of warm gold and white sparks; while the sparks are in the air
     the 14 Chapters page is put in place behind the black, and the black lifts as soon as it is ready. Never a white flash. Reduced motion: a plain fade. */
  document.addEventListener('mouseover', e => { if (e.target.closest && e.target.closest('.ms-moon-go')) { Chapters.warm(); new Image().src = '/worlds-preview/arc_band_full.jpg?v=840655bc'; } });
  let going = false;
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.ms-moon-go'); if (!b) return; e.preventDefault(); e.stopPropagation(); if (going) return; going = true;
    const sky = document.querySelector('#section-view .ms-sky'), vid = sky && sky.querySelector('video'), r = (sky || b).getBoundingClientRect();
    const X = r.left + r.width / 2, Y = r.top + r.height / 2, R = r.width / 2, W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    document.querySelectorAll('#section-view .ms-sky, #section-view .ms-glow').forEach(el => el.style.setProperty('visibility', 'hidden', 'important'));   /* the moon vanishes on the click frame */
    const cv = document.createElement('canvas'); cv.id = 'ms-fw'; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); document.body.appendChild(cv);
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, MF = window.MoonFW, FADE = MF.FADE, NAV = reduce ? .6 : MF.NAV, END = reduce ? .6 : MF.END, LIFT = .5;
    const ease = x => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x)), t0 = performance.now(), S = reduce ? null : MF.build({ X, Y, R, W, H, seed: (Math.random() * 1e9) | 0, vid });
    let asked = false, ready = 0;
    (function frame() {
      const t = (performance.now() - t0) / 1000, black = ready ? 1 - ease((t - ready) / LIFT) : ease(t / FADE);
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(0,0,0,' + black.toFixed(3) + ')'; g.fillRect(0, 0, W, H);
      if (S && t < END) MF.draw(g, S, t);
      if (!asked && t >= NAV) { asked = true; Site.go({ page: 'worlds', story: true }, { covered: true }).finally(() => { ready = (performance.now() - t0) / 1000; }); }
      if (ready && t >= END && t >= ready + LIFT) { cv.remove(); going = false; return; }
      requestAnimationFrame(frame);
    })();
  }, true);
  /* a chapter's tile opens the 14 Chapters page at that chapter */
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('#section-view [data-w]'); if (!t) return; e.preventDefault(); e.stopPropagation(); Site.go({ page: 'worlds', ch: +t.dataset.w }); }, true);
})();
