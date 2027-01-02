/* The Demo Reel's dome on every chapter.
   Jan 1 (Sandy: "It doesn't look and function like the demo reel version"): no imitation any more. This is the Dome Viewer's own code (js/demo-reel.js, "the dome viewer"), line for line where it can be:
   the same half-sphere, lens, distance, drag (OrbitControls .08 / .6, up and down only), hand (flat <-> tilted, 1.6 s) and Reset. The near side is solid, as there.
   Three differences: the chapter films are round pictures, so each point takes its place from the round picture; no blue rim ("I don't want the blue perimeter"); no zoom (Dec 26).
   The film element stays underneath: it plays, pauses and sounds as before, and is what you see if the 3D can't start. Scrolling always moves the page. */
(() => {
  const HAND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M11 11.5V4a1.5 1.5 0 0 1 3 0v7.5"/><path d="M14 11.5V5.5a1.5 1.5 0 0 1 3 0V13"/><path d="M17 9.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1.5a6.5 6.5 0 0 1-5.3-2.7L3.5 15.6a1.6 1.6 0 0 1 2.4-2.1L8 15.5"/></svg>';
  const T3 = window.THREE, SEL = '#section-view .wp-hero video[data-seg]', FLAT = Math.tan(17 * Math.PI / 180) * 3.6;   /* half the picture's height where the dome's edge is: the flat dome is exactly as big as the film */
  if (!T3) return;
  let orbit = null; const need = () => orbit || (orbit = T3.OrbitControls ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/dome/OrbitControls.js'; s.onload = ok; s.onerror = () => { s.remove(); orbit = null; no(); }; document.head.appendChild(s); }));
  const pool = [], all = new Map();   /* one viewer per chapter in view, used again for the next one */
  const TOP = { p: new T3.Vector3(0, -3.6, .001), t: new T3.Vector3(0, .3, 0) }, OUT = { p: new T3.Vector3(0, -1.927, 3.205), t: new T3.Vector3(0, .3, 0) };

  const make = () => {
    const cv = document.createElement('canvas'); cv.className = 'dt-dome'; cv.setAttribute('aria-label', 'Dome viewer: drag to tilt');
    const R = new T3.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); R.setClearColor(0, 0);
    const scene = new T3.Scene(), cam = new T3.PerspectiveCamera(34, 1, .01, 100), mat = new T3.MeshBasicMaterial({ side: T3.DoubleSide });
    const geo = new T3.SphereGeometry(1, 192, 96, 0, Math.PI * 2, 0, Math.PI / 2); geo.scale(-1, 1, 1);
    { const P = geo.attributes.position, U = geo.attributes.uv; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), q = Math.hypot(x, z), r = Math.acos(Math.min(1, P.getY(i))) / Math.PI * .996; U.setXY(i, q > 1e-6 ? .5 + r * x / q : .5, q > 1e-6 ? .5 + r * z / q : .5); } }   /* the round picture: its centre is the top of the dome, its edge the horizon */
    scene.add(new T3.Mesh(geo, mat));
    cam.up.set(0, 0, 1);
    const ctl = new T3.OrbitControls(cam, cv); ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.enablePan = false; ctl.enableZoom = false; ctl.rotateSpeed = .6; ctl.autoRotate = false;
    ctl.target.copy(TOP.t); cam.position.copy(TOP.p);
    { ctl.update(); const az = ctl.getAzimuthalAngle(); ctl.minAzimuthAngle = az; ctl.maxAzimuthAngle = az; }   /* up and down only, never side to side, never turns */
    let tw = null; const go = to => { const a = { p: cam.position.clone(), t: ctl.target.clone() }, t0 = performance.now(); tw = k => { const e = Math.max(0, Math.min(1, (k - t0) / 1600)), s = e * e * (3 - 2 * e); cam.position.lerpVectors(a.p, to.p, s); ctl.target.lerpVectors(a.t, to.t, s); if (e >= 1) tw = null; }; };
    ctl.addEventListener('start', () => { tw = null; });
    const o = { cv, R, go, v: null, on: false,
      hand() { const flat = Math.abs(cam.position.clone().sub(ctl.target).normalize().y) > .97; go(flat ? OUT : TOP); }, reset() { go(TOP); },
      lay(a) { tw = null; ctl.enableDamping = false; ctl.update(); ctl.enableDamping = true;   /* what is left of a drag's glide ends here */ cam.position.set(0, .3 - 3.9 * Math.cos(a), .001 + 3.9 * Math.sin(a)); ctl.target.copy(TOP.t); ctl.update(); },
      at: () => Math.max(0, Math.atan2(cam.position.z - .001, .3 - cam.position.y)) };   /* how far it leans now */
    const loop = k => { if (!o.on) return; requestAnimationFrame(loop); const v = o.v; if (!v.isConnected) return leave(v);
      const q = Math.round(v.offsetWidth * FLAT), d = Math.min(2, devicePixelRatio || 1, Math.max(.5, 2880 / q)); if (!q) return;   /* magnified over the whole screen: no larger than a graphics card draws with ease */
      if (o.q !== q || o.d !== d) { o.q = q; o.d = d; R.setPixelRatio(d); R.setSize(q, q, false); cv.style.width = cv.style.height = q + 'px'; }
      const t = film(v); if (!t) return; if (mat.map !== t) { mat.map = t; mat.needsUpdate = true; }
      if (tw) tw(k); ctl.update(); R.render(scene, cam); if (!o.shown) { o.shown = true; cv.style.visibility = ''; v.style.opacity = '0'; crisp(v, 'hidden'); } };
    o.start = v => { o.v = v; o.on = true; o.shown = false; cv.style.visibility = 'hidden'; o.lay(0); v.insertAdjacentElement('afterend', cv); requestAnimationFrame(loop); };
    o.stop = () => { o.on = false; tw = null; cv.remove(); if (o.v) { o.v.style.opacity = ''; crisp(o.v, ''); } o.v = null; };
    return o;
  };
  const crisp = (v, s) => { const c = v.parentNode && v.parentNode.querySelector('canvas.crisp'); if (c) c.style.visibility = s; };   /* After Life's steady drawing of the flat film steps aside too */
  const tune = t => { t.minFilter = T3.LinearMipmapLinearFilter; t.magFilter = T3.LinearFilter; t.generateMipmaps = true; t.anisotropy = 16; return t; };
  const film = v => {   /* the film once it has a picture; until then its still */
    if (v.readyState >= 2) { if (!v._vt) { v._vt = tune(new T3.VideoTexture(v)); ['seeked', 'loadeddata'].forEach(n => v.addEventListener(n, () => { v._vt.needsUpdate = true; })); } if (!v._vs) { v._vs = 1; v._vt.needsUpdate = true; } return v._vt; }
    if (v._vs && v._vt) return v._vt;
    if (v.poster && !v._st) v._st = tune(new T3.TextureLoader().load(v.poster)); return v._st && v._st.image ? v._st : null; };
  const enter = v => { if (all.has(v)) return; all.set(v, null); need().then(() => { if (!all.has(v) || all.get(v)) return; let o; try { o = pool.pop() || make(); } catch (e) { all.delete(v); return; } v._vs = 0; all.set(v, o); o.start(v); }, () => all.delete(v)); };
  const leave = v => { const o = all.get(v); all.delete(v); if (o) { o.stop(); pool.push(o); } };
  const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? enter(e.target) : leave(e.target)));
  /* Jan 2 (Sandy: "when I click the little hand to tilt the dome, sometimes it stops it from playing"): a click counts for the place where the press began. A press that slides off the hand is still the hand, and the end of
     a drag on the dome, wherever it ends, is not a click on the panel. Before, the browser handed both to the panel, which paused. The hand also takes presses just beside it. */
  const BTN = '.dt-hand, .dt-reset', btn = t => t && t.closest ? t.closest(BTN) : null; let press = null;
  addEventListener('pointerdown', e => { press = { x: e.clientX, y: e.clientY, b: btn(e.target), dome: !!e.target.classList && e.target.classList.contains('dt-dome'), far: false }; }, true);
  addEventListener('pointermove', e => { if (press && e.buttons && Math.hypot(e.clientX - press.x, e.clientY - press.y) >= 6) press.far = true; }, true);
  addEventListener('click', e => { const p = e.detail ? press : null; press = null;   /* detail 0 = pressed from the keyboard */
    const drag = p && p.dome && p.far, b = drag ? null : btn(e.target) || (p && p.b) || (p && p.far && btn(document.elementFromPoint(e.clientX, e.clientY))); if (!b && !drag) return;
    e.stopImmediatePropagation(); e.preventDefault(); const v = b && b.isConnected && b.parentNode.querySelector('video'), o = v && all.get(v); if (o) b.classList.contains('dt-hand') ? o.hand() : o.reset(); }, true);
  addEventListener('dragstart', e => { if (e.target.matches && e.target.matches(SEL)) e.preventDefault(); });
  const dress = () => document.querySelectorAll(SEL).forEach(v => { if (v._tilt) return; v._tilt = 1; io.observe(v); v.insertAdjacentHTML('afterend', `<button type="button" class="dt-hand" aria-label="Tilt the dome" title="Drag to tilt the dome">${HAND}</button><button type="button" class="dt-reset">Reset</button>`); });
  { const s = document.createElement('style'); s.textContent = '#section-view .wp-hero canvas.dt-dome{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2;cursor:grab}#section-view .wp-hero canvas.dt-dome:active{cursor:grabbing}#section-view .wp-hero .dt-hand::before{content:"";position:absolute;inset:-10px -12px -20px -20px}#section-view .wp-hero .dt-reset::before{content:"";position:absolute;inset:-8px}'; document.head.appendChild(s); }
  dress(); new MutationObserver(dress).observe(document.documentElement, { childList: true, subtree: true });
  window.DomeTilt = { set: (v, a) => { const o = all.get(v); if (o) o.lay(a); }, off: () => all.forEach(o => o && o.lay(0)), at: v => { const o = all.get(v); return o ? o.at() : 0; }, flat: v => { const o = all.get(v); if (o) o.reset(); }, LEAN: Math.atan2(OUT.p.z, .3 - OUT.p.y) };   /* for the full screen dome (js/big-dome.js): LEAN = where the hand tilts it to */
})();
