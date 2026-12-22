/* Dec 19 (Sandy): the Demo Reel dome. The reel's own opening hive (frame at 20 s, its real placement) on a 3D dome; the view tilts slowly from straight under (the dome-master circle)
   to the angle of Sandy's screenshot (never side-on) and back. It never turns. "click here" stays small in the open centre. three.js r128 from /dome/. */
(() => {
  const boot = cv => { if (cv.__on) return; cv.__on = true;
    const T3 = window.THREE, R = new T3.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); R.setClearColor(0, 0);
    const scene = new T3.Scene(), cam = new T3.PerspectiveCamera(14.5, 1, .1, 100);
    const tex = new T3.TextureLoader().load('/mirror-preview/demo-reel/hive_top_hi_clean.jpg'); tex.anisotropy = 16;   /* r8: the reel's own frame at full web size (2560 wide), so the dive stays crisp */   /* the picture is the dome half only (zenith to horizon); three's half-sphere maps it whole */
    const mat = new T3.MeshBasicMaterial({ map: tex, side: T3.DoubleSide, transparent: true, blending: T3.AdditiveBlending, depthWrite: false, color: new T3.Color(1.9, 1.9, 2.1) });
    const geo = new T3.SphereGeometry(1, 128, 48, 0, Math.PI * 2, 0, Math.PI / 2); geo.scale(-1, 1, 1);   /* reads the right way round from under the dome, as the audience sees it */
    scene.add(new T3.Mesh(geo, mat));
    const rim = new T3.Mesh(new T3.TorusGeometry(1.0, .0045, 6, 256), new T3.MeshBasicMaterial({ color: 0x9fb4d8, transparent: true, opacity: .75, blending: T3.AdditiveBlending, depthWrite: false })); rim.rotation.x = Math.PI / 2; scene.add(rim);
    const lab = cv.parentNode.querySelector('.ms-dr-click'), z = new T3.Vector3();
    const fit = () => { const w = cv.clientWidth, d = Math.min(2, devicePixelRatio || 1); if (w && cv.width !== Math.round(w * d)) { R.setPixelRatio(d); R.setSize(w, w, false); } };
    const MIN = 30 * Math.PI / 180, MAX = 50 * Math.PI / 180, D = 9, P = 16;   /* far away with a narrow lens: straight under, it reads like the dome master */   /* tilt from straight under (0) to 50 degrees off the vertical (Sandy's screenshot angle, never side-on), one slow breath every 16 s */
    const t0 = performance.now(); let vis = true;
    new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe(cv);
    const frame = () => { if (!cv.isConnected) { R.dispose(); R.forceContextLoss(); return; } requestAnimationFrame(frame); if (!vis) return; fit();
      const u = (performance.now() - t0) / 1000 / P; let a = MIN + (MAX - MIN) * (.5 - .5 * Math.cos(u * Math.PI * 2));   /* r16 Dec 20 (Sandy): starts more horizontal (30 deg), never straight under, never side-on */   /* eased: it rests a moment at each end */
      cam.position.set(0, -Math.cos(a) * D + .45 * Math.sin(a), Math.sin(a) * D); cam.up.set(0, Math.sin(a), Math.cos(a)); cam.lookAt(0, .45 * Math.sin(a), 0);
      R.render(scene, cam);
      if (lab) { const P2 = v => (v.project(cam), [(v.x * .5 + .5) * 100, (-v.y * .5 + .5) * 100]), ap = P2(z.set(0, .98, 0)), og = P2(z.set(0, 0, 0)), e = Math.min(1, Math.max(0, (a * 180 / Math.PI - 30) / 20)), w = .38 * e * e * (3 - 2 * e);
        lab.style.left = (ap[0] + w * (og[0] - ap[0])).toFixed(2) + '%'; lab.style.top = (ap[1] + w * (og[1] - ap[1])).toFixed(2) + '%'; }   /* stays in the open centre at every angle */ };
    frame(); };
  const look = () => { document.querySelectorAll('#section-view .ms-dr-3d').forEach(boot); };
  setInterval(look, 500);
})();
/* clicking the dome portal (or its words) turns the sound on and plays the reel right here, in the Dome Viewer under it */
document.addEventListener('click', e => { const g = e.target.closest && e.target.closest('#section-view .ms-dr-go'); if (!g) return; e.preventDefault(); e.stopPropagation();
  const el = document.querySelector('#section-view demo-reel'), SV = document.getElementById('section-view'), fs = el && el.shadowRoot.querySelector('#reel .fs'); if (!fs) return;
  Site.sound.setMuted(false); el.play();
  const T = Math.max(0, document.querySelector('.chrome .top').getBoundingClientRect().bottom), r = fs.getBoundingClientRect();
  SV.scrollTo({ top: Math.max(0, SV.scrollTop + r.top - T - Math.max(0, (innerHeight - T - r.height) / 2)), behavior: 'smooth' }); }, true);
