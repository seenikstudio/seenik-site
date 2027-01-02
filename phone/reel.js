/* The Demo Reel dome: the same half-sphere, camera and rim as the dome viewer on the computer version. One finger tilts it, two fingers zoom, a tap plays and pauses. */
(() => {
  const P = Phone, T = THREE, box = document.getElementById('reel'), page = box.closest('section');
  const v = P.media(P.el('<video class="hid" playsinline preload="none"><source src="m/reel-r9.mp4" type="video/mp4"></video>')); v.loud = v.baked = true; page.appendChild(v);
  box.innerHTML = `<canvas style="display:block;width:100%;height:100%;clip-path:inset(10px round 22px)"></canvas>${P.redButton('Play the demo reel')}<div class="tips"><button id="rhand" aria-label="Tilt the dome">${box.dataset.hand}</button><button id="rzoom" aria-label="Zoom in and out">${box.dataset.glass}</button></div><i class="hit"></i>`;
  const cv = box.querySelector('canvas'), hit = box.querySelector('.hit'),   /* a finger on the round dome tilts it; anywhere else the page scrolls */
     pp = document.getElementById('rplay'), bIn = document.getElementById('rin'); let R, scene, cam, ctl, mat, vt, still, tw = null, live = false, near = () => {};
  const V = (x, y, z) => new T.Vector3(x, y, z), OUT = { p: V(0, -1.927, 3.205), t: V(0, .3, 0), f: 34 }, IN = { p: V(0, .02, .03), t: V(0, .5, 0), f: 100 }, TOP = { p: V(0, -3.6, .001), t: V(0, .3, 0), f: 34 };
  const build = () => { if (R) return; R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); R.setClearColor(0, 0); scene = new T.Scene(); cam = new T.PerspectiveCamera(34, 1, .01, 100);
    const fine = t => { t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = R.capabilities.getMaxAnisotropy(); return t; };
    still = fine(new T.TextureLoader().load('i/hive.jpg')); vt = fine(new T.VideoTexture(v));
    mat = new T.MeshBasicMaterial({ map: still, side: T.DoubleSide }); const geo = new T.SphereGeometry(1, 192, 96, 0, Math.PI * 2, 0, Math.PI / 2); geo.scale(-1, 1, 1); const dome = new T.Mesh(geo, mat); dome.rotation.y = -Math.PI / 2; scene.add(dome);
    const rim = new T.Mesh(new T.TorusGeometry(1, .004, 6, 256), new T.MeshBasicMaterial({ color: 0x9fb4d8, transparent: true, opacity: .7 })); rim.rotation.x = Math.PI / 2; scene.add(rim);
    cam.up.set(0, 0, 1); ctl = new T.OrbitControls(cam, hit); Object.assign(ctl, { enableDamping: true, dampingFactor: .08, enablePan: false, minDistance: .3, maxDistance: 5, rotateSpeed: .6, zoomSpeed: .8 }); ctl.target.copy(TOP.t); cam.position.copy(TOP.p); ctl.update();
    const az = ctl.getAzimuthalAngle(); ctl.minAzimuthAngle = ctl.maxAzimuthAngle = az; ctl.maxPolarAngle = Math.PI / 2; ctl.minPolarAngle = .3;   /* it tilts up and down only: it never turns, and it is always a dome, never a bowl */
    /* once the dome is zoomed in it fills the square, so the whole square answers the fingers; before, a finger beside the circle swiped the page away and the film stopped (Dec 26) */
    near = () => box.classList.toggle('near', cam.position.distanceTo(ctl.target) < 2.9); ctl.addEventListener('change', near);
    ctl.addEventListener('start', () => { tw = null; });
    ctl.addEventListener('change', () => { if (tw) return; const d = cam.position.distanceTo(ctl.target), f = d < .9 ? 34 + (1 - d / .9) * 66 : 34; if (Math.abs(f - cam.fov) > .3) { cam.fov = f; cam.updateProjectionMatrix(); } }); size(); };
  const size = () => { if (!R) return; const n = Math.round(box.clientWidth * P.S * Math.min(3, devicePixelRatio || 1)); R.setPixelRatio(1); R.setSize(n, n, false); };
  P.resized.push(size);
  const go = (to, inside) => { const a = { p: cam.position.clone(), t: ctl.target.clone(), f: cam.fov }, t0 = performance.now(); bIn.setAttribute('aria-pressed', inside); tw = k => { const s = P.ease((k - t0) / 1600); cam.position.lerpVectors(a.p, to.p, s); ctl.target.lerpVectors(a.t, to.t, s); cam.fov = a.f + (to.f - a.f) * s; cam.updateProjectionMatrix(); if (k - t0 >= 1600) tw = null; }; };
  bIn.addEventListener('click', () => { const inside = bIn.getAttribute('aria-pressed') === 'true'; go(inside ? OUT : IN, !inside); });
  document.getElementById('rreset').addEventListener('click', () => go(TOP, false));
  /* the website's hand and magnifying glass: the hand tilts the dome and lays it flat again, the glass zooms in and out */
  const NEAR = 2.3, far = () => cam.position.distanceTo(ctl.target);
  document.getElementById('rhand').addEventListener('click', () => { go(ctl.getPolarAngle() > Math.PI / 2 - .12 ? OUT : TOP, false); });
  document.getElementById('rzoom').addEventListener('click', () => { const d = far(), to = d < 3 ? 3.905 : NEAR, p = cam.position.clone().sub(ctl.target).setLength(to).add(ctl.target); go({ p, t: ctl.target.clone(), f: 34 }, false); });
  const loop = k => { if (!live) return; requestAnimationFrame(loop); if (tw) tw(k); ctl.update(); R.render(scene, cam); };
  const film = () => { if (mat.map !== vt) { mat.map = vt; mat.needsUpdate = true; } };
  const toggle = () => { if (v.paused) { P.play(v); if (v.readyState > 1) film(); } else v.pause(); };
  v.addEventListener('loadeddata', () => { if (!v.paused) film(); }); v.addEventListener('playing', film);
  v.addEventListener('play', () => { box.classList.add('playing'); pp.textContent = 'pause'; }); v.addEventListener('pause', () => { pp.textContent = 'play'; }); v.addEventListener('ended', () => box.classList.remove('playing'));
  pp.addEventListener('click', toggle); box.querySelector('.red').addEventListener('click', toggle);
  /* from the flat view a drag either way tilts it into a dome; the same finger the other way brings it back */
  let y0 = null; hit.addEventListener('pointerdown', e => { y0 = ctl && ctl.getPolarAngle() > Math.PI / 2 - .12 ? e.clientY : null; }, true);
  hit.addEventListener('pointermove', e => { if (y0 == null || Math.abs(e.clientY - y0) < 2) return; ctl.rotateSpeed = e.clientY > y0 ? .6 : -.6; y0 = null; }, true);
  let dn = null; hit.addEventListener('pointerdown', e => { dn = e.isPrimary ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; }); hit.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn.x, e.clientY - dn.y) < 8 && performance.now() - dn.t < 350) toggle(); dn = null; });
  P.timeline(page.querySelector('.tl'), v, 317, undefined, () => film());
  /* when the ring of fire appears (189 s) the dome tilts by itself, so the low ceiling shows */
  let was = 0; v.addEventListener('timeupdate', () => { const t = v.currentTime; if (was < 188.4 && t >= 188.4 && t < 190) go(OUT, false); was = t; });
  /* k = how much of the dome is on the screen: it draws while any of it shows, and its film sinks away when it is nearly gone */
  P.reelSeen = k => { if (k > -1) { build(); if (v.preload !== 'auto') { v.preload = 'auto'; v.load(); } } if (k > 0 && !live) { live = true; requestAnimationFrame(loop); } else if (k <= 0) live = false; if (k < .3 && !v.paused) P.fade(v); };
  P.reel = { get cam() { return cam; }, video: v, go, TOP, OUT, IN };
})();
