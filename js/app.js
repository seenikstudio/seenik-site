(function () {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.getElementById('stage');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, 0.08);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 6.2);

  const group = new THREE.Group();
  scene.add(group);

  // ---- Build the shape: unique vertices, edges and faces from a subdivided icosahedron
  const src = new THREE.IcosahedronGeometry(1.7, 2);
  const pos = src.attributes.position;
  const keyOf = (x, y, z) => `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
  const map = new Map(); const home = []; const faces = [];
  for (let i = 0; i < pos.count; i += 3) {
    const tri = [];
    for (let j = 0; j < 3; j++) {
      const x = pos.getX(i + j), y = pos.getY(i + j), z = pos.getZ(i + j);
      const k = keyOf(x, y, z);
      if (!map.has(k)) { map.set(k, home.length); home.push(new THREE.Vector3(x, y, z)); }
      tri.push(map.get(k));
    }
    faces.push(tri);
  }
  const edgeSet = new Set(); const edges = [];
  faces.forEach(([a, b, c]) => {
    [[a, b], [b, c], [c, a]].forEach(([p, q]) => {
      const k = p < q ? p + '-' + q : q + '-' + p;
      if (!edgeSet.has(k)) { edgeSet.add(k); edges.push([p, q]); }
    });
  });
  const N = home.length;
  const P = home.map(v => v.clone());
  const V = home.map(() => new THREE.Vector3());
  const heat = new Float32Array(N); // how disturbed each point is (0..1)

  // Particle sprite
  function spriteTex() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.25, 'rgba(230,240,255,0.85)');
    grd.addColorStop(1, 'rgba(200,220,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  const tex = spriteTex();

  // Points
  const ptGeo = new THREE.BufferGeometry();
  const ptPos = new Float32Array(N * 3);
  const ptCol = new Float32Array(N * 3);
  ptGeo.setAttribute('position', new THREE.BufferAttribute(ptPos, 3));
  ptGeo.setAttribute('color', new THREE.BufferAttribute(ptCol, 3));
  const points = new THREE.Points(ptGeo, new THREE.PointsMaterial({
    size: 0.11, map: tex, vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true
  }));
  group.add(points);

  // Lines (brighter than particles.js default so they read on black)
  const lnGeo = new THREE.BufferGeometry();
  const lnPos = new Float32Array(edges.length * 6);
  const lnCol = new Float32Array(edges.length * 6);
  lnGeo.setAttribute('position', new THREE.BufferAttribute(lnPos, 3));
  lnGeo.setAttribute('color', new THREE.BufferAttribute(lnCol, 3));
  const lines = new THREE.LineSegments(lnGeo, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  group.add(lines);

  // Faces: faint glassy triangles that catch light as they fold
  const fcGeo = new THREE.BufferGeometry();
  const fcPos = new Float32Array(faces.length * 9);
  fcGeo.setAttribute('position', new THREE.BufferAttribute(fcPos, 3));
  const facesMesh = new THREE.Mesh(fcGeo, new THREE.MeshPhongMaterial({
    color: 0x0c1220, emissive: 0x05070c, specular: 0xbfd8ff, shininess: 60,
    flatShading: true, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false
  }));

  scene.add(new THREE.AmbientLight(0x404858, 0.6));
  const key = new THREE.PointLight(0xdfeaff, 1.4, 20); key.position.set(3, 4, 5); scene.add(key);
  const rim = new THREE.PointLight(0x9fb4ff, 0.9, 20); rim.position.set(-4, -2, 2); scene.add(rim);

  // Ambient dust for depth
  const dustN = innerWidth < 761 ? 600 : 1100, dustPos = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) {
    const r = 4 + Math.random() * 10, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    dustPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    dustPos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
    dustPos[i * 3 + 2] = r * Math.cos(ph) - 4;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    size: 0.05, map: tex, color: 0x9aa6bb, transparent: true, opacity: 0.6, depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
  scene.add(dust); dust.visible = false;   // space preview: the 3D space replaces these flat stars and dust
  // Depth layers: a far field of fine stars and a few soft, out-of-focus motes drifting close to the viewer
  const PH = innerWidth < 761;
  const layer = (n, fill, mat) => { const pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) fill(pos, i); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial(Object.assign({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, mat))); dust.add(m); return m; };
  const farDust = layer(PH ? 900 : 1800, (p, i) => { const r = 16 + Math.random() * 16, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    p[i * 3] = r * Math.sin(ph) * Math.cos(th); p[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * .7; p[i * 3 + 2] = -Math.abs(r * Math.cos(ph)) - 6; }, { size: 0.09, color: 0x8796b3, opacity: 0.55 });
  const starLayer = (n, px, op, col, z0, z1) => layer(n, (p, i) => { const z = z0 + Math.random() * (z1 - z0), w = (6.2 - z) * .45;
    p[i * 3] = (Math.random() * 2 - 1) * w * 2.2; p[i * 3 + 1] = (Math.random() * 2 - 1) * w * 1.3; p[i * 3 + 2] = z; }, { size: px, sizeAttenuation: false, color: col, opacity: op });
  const PAR = { x: 0, y: 0 }; addEventListener('pointermove', e => { PAR.x = e.clientX / innerWidth * 2 - 1; PAR.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  const stars1 = starLayer(PH ? 700 : 1600, 2.2, 0.5, 0x7f8da8, -26, -10);   // far: faint pinpoints
  const stars2 = starLayer(PH ? 260 : 520, 3.4, 0.75, 0xaebbd4, -9, -2);     // middle
  const stars3 = starLayer(PH ? 40 : 90, 5.5, 0.95, 0xe6eeff, -1.5, 2.5);    // near: a few bright ones

  // ---- Pointer
  const mouse = { x: 0, y: 0, px: -9999, py: -9999, active: false, speed: 0, lastX: 0, lastY: 0 };
  const ndc = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const inv = new THREE.Matrix4();
  const ro = new THREE.Vector3(), rd = new THREE.Vector3();
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

  function onMove(x, y) {
    const dx = x - mouse.lastX, dy = y - mouse.lastY;
    mouse.speed = Math.min(1, Math.hypot(dx, dy) / 40);
    mouse.lastX = x; mouse.lastY = y;
    mouse.px = x; mouse.py = y; mouse.active = true;
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    const len = Math.hypot(dx, dy);
    if (len < 220) {
      const steps = Math.max(1, Math.floor(len / 3));
      for (let k = 1; k <= steps; k++) layTrail(x - dx * (1 - k / steps), y - dy * (1 - k / steps), dx / (len + 1e-4), dy / (len + 1e-4));
    }
    // the normal cursor stays visible everywhere
  }
  addEventListener('pointermove', e => onMove(e.clientX, e.clientY), { passive: true });
  addEventListener('pointerdown', e => {
    onMove(e.clientX, e.clientY);
    if (phase === 'idle' && mode === 'shape') {
      const onRing = (budState === 'forming' || budState === 'ready') && ringScreen.r > 0 && Math.hypot(e.clientX - ringScreen.x, e.clientY - ringScreen.y) < ringScreen.r * 1.15;
      ray.setFromCamera(ndc, camera);
      const o = ray.ray.origin, d = ray.ray.direction, tz = (RING_Z - o.z) / d.z;
      const atCentre = Math.hypot(o.x + d.x * tz, o.y + d.y * tz) < CENTRE_R;
      if (e.pointerType === 'touch') {   // Oct 25 phone: first touch shows Click under your thumb; drag to play with the logo; tap Click again to go on
        if (onRing && budState !== 'hidden') { introGo(); return; }
        if (budState === 'hidden') showRing(tmp.set(o.x + d.x * tz, o.y + d.y * tz, RING_Z), 'Click');
        return;
      }
      if (onRing || atCentre) { if (budState === 'hidden') showRing(tmp.set(o.x + d.x * tz, o.y + d.y * tz, RING_Z), 'Click'); introGo(); return; }   // one click at the centre always works
    }
    if (phase === 'idle' && !(e.pointerType === 'touch' && mode === 'shape')) burst();
  });
  document.addEventListener('pointerleave', () => { mouse.active = false; document.body.classList.remove('cursor-hidden'); });
  addEventListener('blur', () => { mouse.active = false; });

  let burstPending = 0;
  function burst() {
    burstPending = 1;
    spawnStars(mouse.px, mouse.py, 40, 3.2);
    playChord();
  }

  // ---- Star trail overlay (2D)
  const sc = document.getElementById('stars');
  const sg = sc.getContext('2d');
  let stars = [];
  const hues = ['255,255,255', '232,238,248', '214,224,240', '245,245,250'];
  const glowSprite = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,214,140,1)'); grd.addColorStop(0.35, 'rgba(255,190,100,0.35)'); grd.addColorStop(1, 'rgba(255,180,90,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64); return c;
  })();
  function layTrail(x, y, ux, uy) {
    return;   // gold trail removed
    if (typeof phase !== 'undefined' && phase === 'dance') return;
    const n = reduced ? 1 : 3;
    for (let q = 0; q < n; q++) {
      const j = (Math.random() - 0.5) * 3;
      stars.push({
        x: x - uy * j, y: y + ux * j,
        vx: (Math.random() - 0.5) * 0.22, vy: (Math.random() - 0.5) * 0.22 + 0.02,
        life: 1, decay: 0.006 + Math.random() * 0.007,
        size: 0.35 + Math.random() * Math.random() * 1.5, tw: Math.random() * 6.28,
        c: hues[(Math.random() * hues.length) | 0], dust: 1, glow: q === 0 && Math.random() < 0.5
      });
    }
    if (stars.length > 4200) stars.splice(0, stars.length - 4200);
  }
  const ribbon = [];
  function spawnStars(x, y, n, spread = 1) {
    if (reduced) n = Math.min(n, 2);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = (0.08 + Math.random() * 0.5) * spread;
      stars.push({
        x: x + (Math.random() - 0.5) * 6, y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s + 0.05,
        life: 1, decay: 0.007 + Math.random() * 0.01,
        size: 0.7 + Math.random() * 1.6, tw: Math.random() * 6.28,
        c: hues[(Math.random() * hues.length) | 0]
      });
    }
    if (stars.length > 700) stars.splice(0, stars.length - 700);
  }
  function drawStar(x, y, r, alpha, c) {
    sg.fillStyle = `rgba(${c},${alpha})`;
    sg.beginPath();
    sg.moveTo(x, y - r * 2.4);
    sg.quadraticCurveTo(x, y, x + r * 2.4, y);
    sg.quadraticCurveTo(x, y, x, y + r * 2.4);
    sg.quadraticCurveTo(x, y, x - r * 2.4, y);
    sg.quadraticCurveTo(x, y, x, y - r * 2.4);
    sg.fill();
    sg.fillStyle = `rgba(${c},${alpha * 0.12})`;
    sg.beginPath(); sg.arc(x, y, r * 1.8, 0, 6.283); sg.fill();
  }
  const insideAnyRingSafe = (x, y) => typeof insideAnyRing === 'function' && insideAnyRing(x, y);
  function renderStars(t) {
    sg.clearRect(0, 0, sc.width, sc.height);
    sg.save(); sg.scale(dpr, dpr);
    sg.globalCompositeOperation = 'lighter';
    for (let i = stars.length - 1; i >= 0; i--) {
      const s = stars[i];
      s.x += s.vx; s.y += s.vy; s.vx *= 0.985; s.vy *= 0.985; s.life -= s.decay;
      if (s.life <= 0) { stars.splice(i, 1); continue; }
      if (insideAnyRingSafe(s.x, s.y)) continue;
      const tw = 0.7 + 0.3 * Math.sin(t * 0.01 + s.tw), lf = s.life * s.life * (3 - 2 * s.life);
      if (s.dust) {   // fine gold dust: tiny squares are crisper than circles at this size
        if (s.glow) {   // a soft residual glow that lingers along the path
          const g = 14 + (1 - lf) * 10;
          sg.globalAlpha = lf * 0.16; sg.drawImage(glowSprite, s.x - g / 2, s.y - g / 2, g, g); sg.globalAlpha = 1;
        }
        const r = s.size * (0.5 + 0.5 * lf);
        sg.fillStyle = `rgba(${s.c},${Math.min(1, lf * tw * 1.1)})`;
        sg.fillRect(s.x - r / 2, s.y - r / 2, r, r);
      } else drawStar(s.x, s.y, s.size * (0.4 + 0.6 * lf), lf * tw, s.c);
    }
    if (false) {
      ribbon.push([mouse.px, mouse.py]);
      if (ribbon.length > 9) ribbon.shift();
    } else if (ribbon.length) ribbon.shift();
    if (ribbon.length > 2) {   // a fine, tapering gold thread that follows the cursor
      sg.lineCap = 'round';
      for (let k = 1; k < ribbon.length; k++) {
        const f = k / ribbon.length;
        if (insideAnyRingSafe(ribbon[k][0], ribbon[k][1])) continue;
        if (Math.hypot(ribbon[k][0] - ribbon[k - 1][0], ribbon[k][1] - ribbon[k - 1][1]) > 120) continue;
        sg.strokeStyle = `rgba(255,240,205,${f * f * 0.9})`;
        sg.lineWidth = 0.4 + f * 1.4;
        sg.beginPath(); sg.moveTo(ribbon[k - 1][0], ribbon[k - 1][1]); sg.lineTo(ribbon[k][0], ribbon[k][1]); sg.stroke();
      }
    }
    // (no custom cursor drawing)
    sg.restore();
  }

  // ---- Sound (starts only after the visitor turns it on)
  let actx = null, master = null, delay = null, soundOn = false, lastNote = 0;
  const scale = [0, 2, 4, 7, 9]; // pentatonic: everything sounds good together
  function initAudio() {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    master = actx.createGain(); master.gain.value = 0.0; master.connect(actx.destination);
    delay = actx.createDelay(1.0); delay.delayTime.value = 0.32;
    const fb = actx.createGain(); fb.gain.value = 0.38;
    const wet = actx.createGain(); wet.gain.value = 0.5;
    delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(master);
    // (the ambient pad and interactive notes were removed — only the music track plays)
    if (false) [130.81, 196.0, 261.63].forEach((f, i) => {
      const o = actx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      o.detune.value = (i - 1) * 6;
      const g = actx.createGain(); g.gain.value = 0.018;
      const lfo = actx.createOscillator(); lfo.frequency.value = 0.07 + i * 0.03;
      const lg = actx.createGain(); lg.gain.value = 0.012;
      lfo.connect(lg); lg.connect(g.gain); lfo.start();
      o.connect(g); g.connect(master); o.start();
    });
  }
  function note(semi, vel = 0.5, when = 0) {
    return;   // interactive notes removed
    if (!soundOn || !actx || phase !== 'idle') return;
    const t = actx.currentTime + when;
    const f = 523.25 * Math.pow(2, semi / 12);
    const o = actx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const o2 = actx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 2;
    const g = actx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.09 * vel, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    const g2 = actx.createGain(); g2.gain.value = 0.3;
    o.connect(g); o2.connect(g2); g2.connect(g);
    g.connect(master); g.connect(delay);
    o.start(t); o2.start(t); o.stop(t + 1.3); o2.stop(t + 1.3);
  }
  function pickSemi() {
    const yNorm = 1 - Math.max(0, Math.min(1, mouse.py / innerHeight));
    const idx = Math.floor(yNorm * 10);
    return scale[idx % 5] + 12 * Math.floor(idx / 5) - 12;
  }
  function playChord() {
    if (window.__noChord) return;   /* arriving from the intro: the song's last beat is the only sound */
    const base = pickSemi();
    [0, 4, 7, 12].forEach((s, i) => note(base + [0, 2, 4, 7][i] + (i === 3 ? 12 : 0), 0.6, i * 0.06));
  }
  const btn = document.getElementById('sound');
  btn.addEventListener('pointerdown', e => e.stopPropagation());
  btn.addEventListener('click', e => {
    e.stopPropagation();
    if (!actx) initAudio();
    soundOn = !soundOn;
    if (actx.state === 'suspended') actx.resume();
    master.gain.cancelScheduledValues(actx.currentTime);
    master.gain.linearRampToValueAtTime(soundOn ? 0.9 : 0, actx.currentTime + 0.4);
    btn.setAttribute('aria-pressed', String(soundOn));
    btn.querySelector('span').textContent = soundOn ? 'Sound on' : 'Sound off';
    if (soundOn) note(0, 0.5);
  });

  // ---- Spiral flow: particles leave each wing tip, funnel inward and spiral into the centre
  let visHalfW = 5, wingW = 5;
  function domeMap(x, y, lift, out) {
    // a gentle invisible dome between the flow and the viewer
    const Rd = Math.max(3.4, visHalfW * 1.7);
    const lon = Math.max(-1.4, Math.min(1.4, x / Rd)), lat = Math.max(-1.2, Math.min(1.2, y / Rd)), r = Rd + lift;
    return out.set(r * Math.sin(lon) * Math.cos(lat), r * Math.sin(lat), r * Math.cos(lon) * Math.cos(lat) - Rd);
  }
  function crispTex() {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.22, 'rgba(255,255,255,1)');
    grd.addColorStop(0.45, 'rgba(235,242,255,0.22)');
    grd.addColorStop(1, 'rgba(235,242,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  }
  const flowGroup = new THREE.Group(); scene.add(flowGroup);
  const FN = innerWidth < 600 ? 9000 : 16000;
  const fPos = new Float32Array(FN * 3), fCol = new Float32Array(FN * 3);
  const fu = new Float32Array(FN), fside = new Int8Array(FN), fspd = new Float32Array(FN);
  const fa = new Float32Array(FN), fb = new Float32Array(FN), fph = new Float32Array(FN), fbr = new Float32Array(FN);
  const off = new Float32Array(FN * 3), ov = new Float32Array(FN * 3), fheat = new Float32Array(FN);
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  for (let i = 0; i < FN; i++) {
    fu[i] = Math.random(); fside[i] = i % 2 ? 1 : -1;
    fspd[i] = 0.0008 + Math.random() * 0.0011;
    fa[i] = (Math.random() * 5) | 0; fb[i] = gauss(); fph[i] = Math.random() * 6.283;
    fbr[i] = 0.55 + Math.random() * 0.6;
  }
  const flowGeo = new THREE.BufferGeometry();
  flowGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  flowGeo.setAttribute('color', new THREE.BufferAttribute(fCol, 3));
  const flowMat = new THREE.PointsMaterial({
    size: 0.028, map: crispTex(), vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  flowGroup.add(new THREE.Points(flowGeo, flowMat));
  const RC = 0.6;
  // Two braided arms spiral in from the wing tips and hand over to one woven knot around "Click here"
  const KS = 0.55;                 // point along the journey where the arm joins the knot
  const KNOT_R = 1.05, KNOT_A = 0.38, KP = 2, KQ = 3;
  const TILT = 0.55, cT = Math.cos(TILT), sT = Math.sin(TILT);
  const sp = new THREE.Vector3(), kp = new THREE.Vector3();
  function armSpiral(side, v, out) {           // v: 0 at the wing tip, 1 at the knot
    const r = KNOT_R + (wingW - KNOT_R) * Math.pow(1 - v, 1.45);
    const th = (side < 0 ? Math.PI : 0) + 2.4 * Math.pow(v, 1.5);
    out.set(r * Math.cos(th), r * Math.sin(th) * 0.62, 0);
    return th;
  }
  function knotPoint(tk, t, out) {             // (2,3) torus knot: loops over and under itself
    const a = KNOT_A * (1 + 0.08 * Math.sin(t * 0.0009));
    const rr = KNOT_R + a * Math.cos(KQ * tk);
    const x = rr * Math.cos(KP * tk), y = rr * Math.sin(KP * tk) * 0.8, z = a * Math.sin(KQ * tk);
    return out.set(x, y * cT - z * sT, y * sT + z * cT);
  }
  function pathPoint(side, u, fil, noise, ph, t, out) {
    let w, base;
    if (u < KS) {
      const v = u / KS;
      armSpiral(side, v, out);
      w = 0.025 + Math.sin(Math.PI * Math.min(1, v * 1.25)) * 0.22 + v * 0.03;
    } else {
      const thEnd = (side < 0 ? Math.PI : 0) + 2.4;
      const k = (u - KS) / (1 - KS);
      knotPoint(thEnd / KP + k * Math.PI * 2, t, kp);
      if (k < 0.18) {                           // blend smoothly from the arm into the knot
        armSpiral(side, 1, sp);
        const m = k / 0.18, e = m * m * (3 - 2 * m);
        out.copy(sp).lerp(kp, e);
      } else out.copy(kp);
      w = 0.07;
    }
    // braid: each thread winds around the arm's centre line
    const ang = fil * 1.2566 + u * 34 + t * 0.0016 * side;
    const r2 = Math.hypot(out.x, out.y) + 1e-6;
    const nx = out.x / r2, ny = out.y / r2;
    const rad = Math.cos(ang) * w + noise * w * 0.3;
    out.x += nx * rad; out.y += ny * rad;
    out.z += Math.sin(ang) * w + Math.sin(u * 11 + ph + t * 0.001) * w * 0.25;
    return out;
  }
  const wv = new THREE.Vector3();
  let centerBurst = 0, wordDisturb = 0;

  function scatterShape() {
    for (let i = 0; i < N; i++) {
      P[i].set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2);
      V[i].set(0, 0, 0);
    }
  }

  let mode = 'shape';
  let shapeFade = 1, flowFade = 0;
  const mFlow = document.getElementById('m-flow'), mShape = document.getElementById('m-shape');
  const clickHere = document.getElementById('click-here');
  function setMode(m) {
    if (m === mode) return;
    mode = m;
    mFlow.setAttribute('aria-pressed', String(m === 'flow'));
    mShape.setAttribute('aria-pressed', String(m === 'shape'));
    clickHere.hidden = m !== 'flow';
    if (m === 'shape') { scatterShape(); scatterWord(); }
    playChord();
  }
  [mFlow, mShape, clickHere].forEach(b => b.addEventListener('pointerdown', e => e.stopPropagation()));
  mFlow.addEventListener('click', e => { e.stopPropagation(); setMode('flow'); });
  mShape.addEventListener('click', e => { e.stopPropagation(); setMode('shape'); });
  clickHere.addEventListener('click', e => {
    e.stopPropagation();
    centerBurst = 1;
    spawnStars(innerWidth / 2, innerHeight / 2, 80, 5);
    playChord();
    clickHere.classList.remove('pop'); void clickHere.offsetWidth; clickHere.classList.add('pop');
  });


  // ---- The word "sEƎnik" in the logo's own lettering, built in 3D from points, floating inside the sphere
  const wordGroup = new THREE.Group(); scene.add(wordGroup);
  let WN = 0, WH = [], WP = [], WV = [], wHeat, wGeo, wPos, wCol, wBase = [];
  const WORD_W = 2.7, WORD_D = 0.26;
  const wordImg = new Image();
  wordImg.onload = () => {
    const w = wordImg.width, h = wordImg.height;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.drawImage(wordImg, 0, 0);
    const d = g.getImageData(0, 0, w, h).data;
    const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4] > 128;
    const sc = WORD_W / w, step = 2;
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      if (!on(x, y)) continue;
      const edge = !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1);
      const px = (x - w / 2) * sc, py = (h / 2 - y) * sc;
      if (edge) {
        // the sides of the letters: points stacked through the depth
        for (let k = 0; k <= 6; k++) WH.push({ x: px, y: py, z: WORD_D * (0.5 - k / 6), b: k === 0 ? 1.5 : 0.75 });
      } else if (x % step === 0 && y % step === 0) {
        WH.push({ x: px + (Math.random() - 0.5) * sc, y: py + (Math.random() - 0.5) * sc, z: WORD_D / 2, b: 1.45 });   // front face
        WH.push({ x: px, y: py, z: -WORD_D / 2, b: 0.4 });                                                          // back face
      }
    }
    WN = WH.length;
    wGeo = new THREE.BufferGeometry();
    wPos = new Float32Array(WN * 3); wCol = new Float32Array(WN * 3);
    wGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
    wGeo.setAttribute('color', new THREE.BufferAttribute(wCol, 3));
    wHeat = new Float32Array(WN);
    for (let i = 0; i < WN; i++) {
      const s = WH[i];
      WP.push(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3));
      WV.push(new THREE.Vector3());
      wBase.push(s.b * (0.85 + Math.random() * 0.3));
    }
    wordGroup.add(new THREE.Points(wGeo, new THREE.PointsMaterial({
      size: 0.026, map: crispTex(), vertexColors: true, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false
    })));
    readLogoLetters();
    const fl = document.fonts && document.fonts.load ? document.fonts.load('900 120px Nunito').catch(() => {}) : Promise.resolve();
    Promise.race([fl, new Promise(r => setTimeout(r, 2500))]).then(buildBudShapes);
  };
  wordImg.src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAakAAABbCAAAAADsaiUhAAARqUlEQVR42u1deZhVxZU/daru6xVxi5i4O4mAAcVlBo0GQQUBo58LGgdQUAE1bsExowwKKui4xgUVlwgZUJaMOnGQtVlcMIIoMBIcnWBEI9+niVGI3XS/V1XnzB+vl/furfvu7dfvddOdV/909+v76t6q3zmnfmepuhLa3pDb2IEoeI/t1YQigG4ViRSA4uLOmCjE83aTbZrZXSC4wD0KaBesBcP+E6qvSKRm1T7zVXAUAKgGncSY9RHhure+hY5AStqh8yTm34+Vr4/8lrmgPa45B6ldgPKmXrt3+vedT9ypA1ApmjrF8b1vRi6Ttv0NgAf3suU2NOLJ4BW0R+bhINsBKJlYyqw1EWnNvDShhF8Nun1NyZS/Jfne7AHHaqoAT1zHxmvD17XyCt2jN2AJFl9o0S4amkyo9DRyauhvhwfWH6GEFzAOmuvyuFshkEIh2mJERXB9bWuPoq4djIkypw/TZc33LNPDRrwUMGrsHnE+swxdsrXDsARXTssiC5LnVFrRmYfUVZs1x2cphwBd3bmFD7qq2g6BLFsnTLfxBVlNSkgVeuZOLSfh4w8lndojW23QIJaQ2iNbIvBJVQmpPbLtMlnGj2XdEqASUntcMzDLZkdlsXxdCak9sLGsXWMzFybL81FyCak9sOkpklp0yKidlzcUMS68RyAVEETqDPkpKzZcm0DDAABMWtWew0VUKVBFxoCipUwH3ZAqoUX0oFF2sICJJ81D1WBYsCfw40vfLmoqQxV5LDJ6Nj3Y6RfWV37WLU731MEWgb1nNkwccBgApD55+DlT3PC9Ki5QyQVro59fzwedDcDbA060UShIO3B0R0Ol1abLvEsShBs3ARQ5eRmCVEvSgfM3vcxfnrc+ny8Sbt4c47LnykfYDjaABkHPTQsOFTnLHEQKUbDQLfh4LJjywst4T64vi2MRTBCqGMqSqH93BBUUKSEag+NMcSWUQEgAICp64lL5YQJDAFB+MIu0/fq8ofG6fGQGkUxejxXnZoIrWwOCY5L9Eqo5I3LnRbCh5h6phUNzG7kfZhqk5huke81ESqAwBL1vSiAd17fpwy2bkBpmfFwPoKD1qkVFtU7xZUeZ4JMrtr6hVx106mmEAJB6RP+pHkBxuLsgnHPRprVKyEyx9lrsmjJZSAm0Fn44sfribOnr2xcAJmz5H/3gBwCgbGepxPPZ18pDstkHC7stc4osHH2zd2yzfI6DxhGHEW/BlYew8NvsP+0W+c+PYPN92dgn4ed1VQcTNvaafR1A1YQFhpm11rqlNMhqrTUxMy381bGVEKz58WAqp5wFQimeCl7xZj/2jQVUPfv7wEVm4TiZBk8CVE1YYJtHq7VOD33BhCrwnPl2gQe957jx74dl+YYC9trFFHNeJOwzN6Mia+vzW5t+3TKrKqPaT0G3q7cwc+ND+ptNf75l9v6BCsHOgFR3ZsuU2ZiIzV4gAIQH+89OD90GRrx1nDuM48FdnMzukYgNv1+RWafYGqQQ9t3Elrjp8Zg5/QcbbqgWosn6KbPfyn5gQaowagBgBPbp0/+RWUSdzvjx13sLn4gJNrXplUWPn9gbiH1DRwSwcPSzg274q3KxIkMiILRIP0jU51fzgrjPyn6pRHOprCBCBJHmEyfVStsoMJ6ZsLafodwBBSUF6d4zK0l0vnVKYchnHu03/5nehpyRKSnJjnxruLP20FkJhg1xuX2gN7Oin8lMTaJqchjU6M3CNjIKpa+bARQjXIGC/gZdpwlIJM9+qKcNr39ASPWcIRaruL4GRvzd2ALuBZrrj9ee2yl97AVlGrtS5voZxmJMLe06QLH1klfP6JmSucaUMEc++B3Od9S7HTrGsv5FX8WFsjc8ZpziYr3HbvRsI+jKXPCYlkVxfPZoWFl11z+feYRNRLlivWry3GghYYSrVhNTW7ITPWi+96iVrnsY+ciNjb4gAtL37iYsztqzu6MTEzndl6rVLz9M0b650seeb2NGsslnXft6LvolKn12qsdy6xQGUjsmykYXFgFpaq/iBDolXEQNKqp1GJYIR50fK8AoadoRHE+UK32X7Y4BqECzoo9zbwrRF2fJplgIoul5mS1O7gPphH89xkS1/EOboq3GlUysHtD0GmXjOIYWFtZlp30xVvf/cox2AcWkhmxtRlVJurhcy5AbM4CA/LciId933zKde3By9RPWaSGiDDIrvbutohQTamVHzNvuixO5vsrwgfFaK3nK3PyAUw6Y1IgtLdEsZdQFbii42YJbFnmuY8Li0Khrzp7pzMRz5IjrvzuK28d0oj720ju9bJGrd15Z0fq+zaEPuHk3yQcyd/koPrKv0wYTyo11jyR54Gl4IgCY/Oi5hKiQroWfzpEBd0WI/cYOyI2DoB8e3l45X0E9vMxxCFN5iXtlab1af3e5dW4WM+r+W7yMiVFwKbp8cMIdVy0GAFgCcJYccOX+YPOzglFfYq+Xg/ZIvveKGOtMe3kBUoyZmMzUfPdTx/YPsthEL6dKGfXpLTIzV4OgnYCK//zRYolSSoli+ZJbTzjvTSltcfKaDjsiTPUl1tiIVjigmrsMMQDCeD4d4vo23K5MtCw+tx5tpJufD5ZZKTAFKRfoWD/5s0SqRS0+++yVYZN+DJZF4dFyzjfrSm6v+KIVMoPhxNT8/KWExfamgnapJ93jJN5EO07flp2WVPJwlxqj3oG6ZSkBFLx06dBJAwD2aaf5a7cwMLGENx5ICgbJPx5/gAnxWHYWTjBwTl2anigzebpWbto3eJsv2KiqR8ZZfwhA8rJlQ26uWFmHnS/rkXutu3fZ641/LJ953a1OrRLwDwWsjy1rMn1HTrfKufh40z/yR4WVU3iFqT5vXlnSR9Ikr1gBXawZ9en4Gmh2QnZM0re7tErCpb/YJQqFFTfx8xo37bPetCkBPox1C1w76RCnH5b0B3osSSllVwNqYI2S1MQoMDFlrjvFkSx0AQni4a8d6QyzGHnnlGC8EM3HrjMTkI947XRj/QFWa63tSkCR2n7adi8joEVGTv3Qad4LvW4KYWqOcEazUmruHQkdPKMDEiExu8NXrTqTLMouvG+H+I8DP1XZldbyk/loin9roewd33eyF0p8MsWl1ggJDoGKTq9ZM5gsSdFFgWKQQz71TwrhDnfctqCzIFDfNdXNz/mPA7e7SlUQnif3yXSI1g5csfrsgy13scWpBZTbPw5Ir6Xna10Twg0FXaTstNvdcXGSt3+WcJlfFNu2hp2FJ6WlQa9umH6otcXMCHZUrSfJj6a7NqJUlDtd36MKp1VCNvS8ze24GXXbPJVyguuZl0WoXZZo7YGTN9xzBuWNVVRIyFCio5DSd2LwcC1W384JsuHQkGxeTdueNcaZnkip2Xd7bjjQ4LxtXrgvKyXbAyatXDucbD7RdMsyolXg89AhfJKV/a1rh4aw251qXjB/X9E1v1x0iHM2KfGHqcqGfU394bYFOpFLVZnglMW/+/dXofW7IyWsjMokrnKz4qKjx+L/QrhSmQvWurmFeiQhDpoIzmongo/O2BEWAlJgEgsHX5lK5DSrYOFHi345Y7vkVkkW4eRlG6Of3Om+dOeoClBuW3be4vxaT8ddOIX5rHALKrsrjFjYs3aElhYigJFTP0zoCN2Q1tz03j2tSzQYnHnPRhlZ8eIsiaudJCTmbrKtAchWJWhFWQE5uluZrXj800QoZ1AAhDsGre4dldSVYPeddPrYD1V8t5Dhc0zkR24t3L8i57HWgituPOGItmWoWgd0e1DU6hx3UQBA8otTxt8HUaVkkm3/1wb9byuggkT+mypxc9QVa3us6EtdKYKiaNxjW3JZPwCL39x/wzYZtdNTKNNjzdEG20UOKYo0YsWX80TnjEKG7paxK8KnN/05CTXjxF+giioIUrbHml7tVMMcmZs3orKTKg+GrLAoDlzTU8hcSAEbuevBE14UEmxO6y31AdP3GIvDnTOlSbB5S8ghHagPuNuGVOxhC/GQGy86/jcgMWdiw7PnHWe7ZhiwvZqFF/rfIt0rjWcufFS7mWGLfrBFtemnfa77UEowuRjmIo9K092m1r3+/k0hoQhlwvbnZFoyMii3PvFP177EOU6fQPpOTy4pVagvE8vRFIkhm0NCHtJcf7wzyu57j4tF+e2TI/rNAwxNp1HiLk+UMHGtm6p2dqyQEzF+NQxFyPsJzPJ+LsT97ICskOr9Ub2v/kCFqJWEYdWmBJVzlu2XsRyTSrDqi2uRQ/KC+y8lR61jkMexNSg/fPrUuSIsWrO7rgRKCFRx9u6g3gxs5MxrOCy9ceATjkS7e5eBRfXNZX02uqGi8uOgpFN5u/osd78MFmzZU096yRCv9ZqnTAAqbNlPn4WGEd4HZ7zrCnMLW3F+3KRakT2vThpKElUAAFpNey/kpDapr3oqQAARgAxhkBeyVjuH17tXvdjWb7coovIJubuTah4BABD95cwNEMbVr+rvP/QAEY4aewwZx5EMxvvLM+7EPcYV+RPYRGU9QCmHTse5g7HHd2orTHLncOFMzoFAs+wffVwdhffw7HWzL2MT1CsrHnSW6cRNF0h70a/QRmzzBWMM5XUHnHBxsQ88LnKwQn01PoSrI+5d0z97jVG26kxdMXbs4Jo5hJhNzKUZXumsSYv7+gpJVw5ek+sgWsEV45+tk+9tyuYuKJ88IzpkJQ/lTk5sjJzFT7sPAUPbfXEPzpwWBVzfnZhHjx5S8x8EiC3bPT3mn7jYH6beiatVSIeOGRNxzQyArw+ryxQtT/98XKyBKujkzZbN7nNTsswdq9j32StkxrQoAASBYHnUqDPf3PwOQeOWcgMafn2uQ6VY/m1R7HQpUkTAWyAxeOjTjr1tnDdadnqgAFLe3Sef7DYfyl6OYzNOvlTNkQfLo0fr37yl5+i0Daz458GXuKW2uvqbVhDpKCuGLHYHzQL9fbzGgu3XQ5ad5IZK6jEwtqUmR2VEiSx7o0bBFHhzrbRl11YcBO7Cabm+vsBvGxeRH3TZRrL2nD8r94Kr9JhZbzRX7mViIYGJxCEwcmRasN3ZRxKvNHi6FI4oGAHceflzwrkzUUizePhbTVCh73+eIkofPUvuE41Y8UIwpRkuHAFUzz/qpdwLA1b/d/M64HA6UXqe54UVlRG88QVyaYILCJV3zxshYSU03X/NjRHA1i7cLPQFJdNXWFZhdg7dEOJ0Khr5QmO2vrVIGRy7U5ay821jEX6ovPpJIuSlAdKOvCldWNZKpLS3cr60pcluU6vy0wetVl0StsUDzUPpeE3rkEp6q89RJY1qo0atTWKAVSysCYFKoH71DJYAGOd8tiZCactWDU9SiU60EallDYFdE1aduy7EVqEs/y+PEFBwmdQmTq5SS7zv7KQoqVSbrZ9jcqHh3zhkqUJT/QKgQFF/0esJJUwEWNYI7/Vzbk21D1DtIw2ig75MTq9qzUVhmwcUXfiiEYrEomWTq8Z3B2AjpPMB2IKUsHPmVO058STtlAaidCReAeU8NZ+DOxeqrJZM+b3zCgB0INXMOhCw0ZAKA8HooHPCfmptAjvxOJhrcnSl3Xlwo15aOiwZQhtSF5y5UgFLfQc8cHW3K/b1AMBw1vGsRABCKYBVbz79BUi3J1XtOeNWUjZFZ3OfkiBgX+F3rm9Jv5Unz+MVvOz3LoLghOe46LmQWItWDsFKZI6RvdonboOIi0K68j9cy1J13itDQwdU010BWKH4z3fBtFNP9iaUVwRmG2DXU/rtJQDKXbBOsFxcXhHAinDt+8e8KxgSV5T/7p3rVGjWj8T617Kl28KSKWWD6PWfJdaty2ffIUPq8UwQGGsvPMUfr2bR8LWzlMjA45jw2xYr36rNNPyG70tFXuTsyv9wGZbLnHtrwm1VGRqSTa9mUWwAoFv5uDLB/fs3xpoI168XnHr6rxDxjrC9XP3vavzZDXe5L/BfmKkETV/8e2q5zzoTGcQdm0oFu/smUQnKxc0lOvVZqHR6SwNExN6D//ZAg6ch79dX+ddT5+lPYQ/lfCGLf3dlrIvcV4WSN5FjOdf/DzEtpjh/psSLAAAAAElFTkSuQmCC';
  function scatterWord() {
    for (let i = 0; i < WN; i++) {
      WP[i].set((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3);
      WV[i].set(0, 0, 0);
    }
  }

  // ======== The ring: a simple swirl of particles with plain text in the middle ========
  let logoReady = false;
  function readLogoLetters() { logoReady = true; }
  const budGroup = new THREE.Group(); scene.add(budGroup);
  const RING_R = 0.21, RING_Z = 1.95, CENTRE_R = 0.3;   // the centre zone where Click appears
  // the force field: an opaque black disc just behind the ring. It sits in front of the whole scene,
  // so nothing (letters, lines, sticks, sand, dust) can ever show inside the ring
  const fieldDisc = new THREE.Mesh(new THREE.CircleGeometry(RING_R * 0.9, 64), new THREE.MeshBasicMaterial({ color: 0x000000, depthWrite: true, fog: false }));
  fieldDisc.position.z = -0.03; budGroup.add(fieldDisc);
  const ringScreen = { x: -1e4, y: -1e4, r: 0 };
  const BN = 2600;
  const bPos = new Float32Array(BN * 3), bCol = new Float32Array(BN * 3);
  const BP = [], BV = [], ring = [];
  for (let i = 0; i < BN; i++) {
    BP.push(new THREE.Vector3()); BV.push(new THREE.Vector3());
    const outer = Math.random() < 0.22;
    ring.push({
      a: Math.random() * Math.PI * 2,
      r: RING_R * (0.9 + Math.pow(Math.random(), 2) * (outer ? 0.45 : 0.14)),
      z: (Math.random() - 0.5) * 0.04, sp: 0.55 + Math.random() * 0.9,
      b: outer ? 0.55 : 1.05 + Math.random() * 0.45, k: 0.02 + Math.random() * 0.05
    });
  }
  const budGeo = new THREE.BufferGeometry();
  budGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  budGeo.setAttribute('color', new THREE.BufferAttribute(bCol, 3));
  budGroup.add(new THREE.Points(budGeo, new THREE.PointsMaterial({
    size: 0.022, map: crispTex(), vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, fog: false
  })));
  let budState = 'hidden', budT = 0, reveal = 0, discScale = 1, discSpin = 0, ringVis = 0;
  const budPos = new THREE.Vector3();
  const budHit = document.getElementById('coin-hit');
  const ringLabel = document.getElementById('ring-label');
  function buildBudShapes() {}
  function resetBud() {
    ringScreen.r = 0;
    budState = 'hidden'; reveal = 0; budT = 0; discScale = 1; ringVis = 0;
    budHit.hidden = true; ringLabel.classList.remove('show');
    if (typeof closeMenu === 'function') closeMenu();
    if (typeof stopTorus === 'function') stopTorus();
  }
  function showRing(at, label) {
    if (document.querySelector('#section-view.on')) return;   // never on the content pages
    budPos.copy(at);
    for (let i = 0; i < BN; i++) {   // particles gather in from around the spot and swirl into the ring
      const a = Math.random() * Math.PI * 2, d = 0.5 + Math.random() * 1.2;
      BP[i].set(Math.cos(a) * d, Math.sin(a) * d, (Math.random() - 0.5) * 0.4); BV[i].set(0, 0, 0);
    }
    ringLabel.textContent = label; budHit.setAttribute('aria-label', label);
    budState = 'forming'; budT = 0;
  }

  // ======== After the click: burst → cymatics on a square plate → Begin ========
  const stickHome = home.map(() => new THREE.Vector3());
  let phase = 'idle', phaseT = 0;
  const music = document.getElementById('music');
  const skipBtn = document.getElementById('back');
  const frameEl = document.getElementById('frame');
  let analyser = null, freq = null, B = 0, M = 0, H = 0, outGain = null;
  // sound: tap to mute, hover (on a computer) to dial it back; the plate keeps listening even when muted
  const sndBtn = document.getElementById('snd'), volIn = document.getElementById('vol');
  let sndMuted = false;
  const SND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  const SND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
  function soundLevel() { return sndMuted ? 0 : (+volIn.value) / 100; }
  function applySound() {
    const v = soundLevel();
    if (outGain) outGain.gain.value = v; else { try { music.volume = v; } catch (e) {} }
    window.__sndLevel = v; document.dispatchEvent(new Event('site-sound')); try { music.muted = v === 0; } catch (e) {}   /* Nov 4: mute = truly silent, phones too */   // Nov 2: the elementals' beat follows this speaker too
    sndBtn.innerHTML = v === 0 ? SND_OFF : SND_ON; sndBtn.setAttribute('aria-label', v === 0 ? 'Unmute' : 'Mute');
  }
  Site.sound = { muted: () => soundLevel() === 0, setMuted(m) { if (m === (soundLevel() === 0)) return; sndMuted = m; if (!m && +volIn.value === 0) volIn.value = 60; applySound(); }, stopSiteMusic() { try { music.pause(); } catch (e) {} } };
  const replayBtn = document.getElementById('replay');
  replayBtn.addEventListener('pointerdown', e => e.stopPropagation());
  replayBtn.addEventListener('click', e => {   // after the clip has played: back to the dome, then the burst and music start again from the top
    e.stopPropagation(); replayBtn.hidden = true; resetAll();
    const go = () => { if (phase === 'idle') startReveal(); else setTimeout(go, 60); }; setTimeout(go, 60);
  });
  /* Oct 31: first tap opens the volume slider; a tap while it is open mutes / unmutes; it tucks away after 2.5 s untouched */
  let sndCloseT = 0; const sndWrapEl = sndBtn.closest('.sndwrap');
  function sndArm() { clearTimeout(sndCloseT); sndCloseT = setTimeout(() => sndWrapEl && sndWrapEl.classList.remove('open'), 2500); }
  sndBtn.addEventListener('click', e => { if (sndWrapEl && !sndWrapEl.classList.contains('open')) { e.stopImmediatePropagation(); e.stopPropagation(); sndWrapEl.classList.add('open'); sndArm(); } else sndArm(); }, true);
  volIn.addEventListener('input', sndArm);
  sndBtn.addEventListener('pointerdown', e => e.stopPropagation());
  sndBtn.addEventListener('click', e => { e.stopPropagation(); sndMuted = !sndMuted; if (!sndMuted && +volIn.value === 0) volIn.value = 60; applySound(); });
  volIn.addEventListener('pointerdown', e => e.stopPropagation());
  volIn.addEventListener('click', e => e.stopPropagation());
  volIn.addEventListener('input', () => { sndMuted = false; applySound(); });
  applySound();
  // the ring around Skip draws itself as the music runs; the seconds left count down inside the pill
  (function skipRing() {
    const b = document.getElementById('back'), rr = b.querySelectorAll('rect'), left = document.getElementById('skip-left');
    let w0 = 0, h0 = 0, per = 0;
    const loop = () => {
      if (!b.hidden) {
        const r = { width: b.offsetWidth, height: b.offsetHeight };   /* unrotated size, so the ring stays a pill when the phone intro turns the controls */
        if (r.width !== w0 || r.height !== h0) { w0 = r.width; h0 = r.height; const h = h0, w = w0;
          rr.forEach(x => { x.setAttribute('x', .5); x.setAttribute('y', .5); x.setAttribute('width', Math.max(0, w - 1)); x.setAttribute('height', Math.max(0, h - 1)); x.setAttribute('rx', h / 2 - .5); x.setAttribute('ry', h / 2 - .5); });
          per = 2 * (w - h) + Math.PI * (h - 1); rr[1].style.strokeDasharray = per; }
        const d = isFinite(music.duration) && music.duration > 0 ? music.duration : 20, t = Math.min(d, music.currentTime || 0);
        rr[1].style.strokeDashoffset = per * (1 - t / d);
        left.textContent = Math.max(0, Math.ceil(d - t));
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  })();
  let frameSize = 3.6;
  function setupAudio() {

    try {
      if (!actx) initAudio();
      if (actx.state === 'suspended') actx.resume();
      if (!analyser) {
        const src = actx.createMediaElementSource(music);
        analyser = actx.createAnalyser(); analyser.fftSize = 1024; analyser.smoothingTimeConstant = 0.7;
        src.connect(analyser); outGain = actx.createGain(); outGain.gain.value = soundLevel(); analyser.connect(outGain); outGain.connect(actx.destination);
        freq = new Uint8Array(analyser.frequencyBinCount);
      }
    } catch (e) { analyser = null; }
  }
  let peakBin = 0;
  function readMusic(now) {
    let b = 0, m = 0, h = 0, any = false, best = 0;
    if (analyser && !music.paused) {
      analyser.getByteFrequencyData(freq);
      for (let i = 1; i < 10; i++) b += freq[i]; for (let i = 10; i < 80; i++) m += freq[i]; for (let i = 80; i < 300; i++) h += freq[i];
      b /= 9 * 255; m /= 70 * 255; h /= 220 * 255; any = b + m + h > 0.01;
      for (let i = 4; i < 300; i++) if (freq[i] > best) { best = freq[i]; peakBin = i; }
    }
    if (!any) {   // if the music can't be read, keep a 120 bpm pulse so the plate still sings
      const beat = Math.pow(Math.max(0, Math.sin(now * 0.00628)), 6);
      b = 0.3 + beat * 0.6; m = 0.4 + Math.sin(now * 0.0011) * 0.2; h = 0.3;
      peakBin = 20 + ((now / 1300) | 0) % 9 * 25;
    }
    B += (b - B) * 0.35; M += (m - M) * 0.2; H += (h - H) * 0.4;
  }
  function placeFrame() {
    const dist = camera.position.z - 0.3;
    const visH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(22.5)), visW = visH * camera.aspect;
    frameSize = Math.min(visH * 0.7, visW * 0.82);
    const px = frameSize / visH * innerHeight;
    if (!frameEl.classList.contains('to-band')) { frameEl.style.width = frameEl.style.height = px + 'px'; frameEl.style.top = ''; }
  }
  // Chladni figures: sand gathers where the plate doesn't move (the nodal lines)
  const MODES = [[1, 3], [2, 4], [1, 5], [3, 5], [2, 6], [3, 7], [1, 7], [4, 6], [5, 7], [2, 8], [3, 9], [6, 8], [5, 9], [4, 10]];
  let mode0 = 0, mode1 = 0, mix = 1, lastSwitch = 0, sgn = 1;
  const PI = Math.PI;
  function plate(u, v, md, s) {
    const [n, m] = MODES[md];
    return Math.cos(n * PI * u / 2) * Math.cos(m * PI * v / 2) + s * Math.cos(m * PI * u / 2) * Math.cos(n * PI * v / 2);
  }
  let PU = null, PV = null;
  function startPlate() {
    PU = new Float32Array(WN); PV = new Float32Array(WN);
    const half = frameSize / 2;
    for (let i = 0; i < WN; i++) {
      PU[i] = Math.max(-1, Math.min(1, WP[i].x / half)); PV[i] = Math.max(-1, Math.min(1, WP[i].y / half));
    }
    mode0 = mode1 = 0; mix = 1;
  }
  function stepPlate(dt, now, frozen) {
    // pitch picks the figure: higher notes → more intricate patterns, like real cymatics
    if (!frozen) {
      const want = Math.min(MODES.length - 1, Math.floor(Math.log2(1 + peakBin / 6) * 2.2));
      if (want !== mode1 && now - lastSwitch > 650) { mode0 = mode1; mode1 = want; mix = 0; lastSwitch = now; sgn = Math.random() < 0.5 ? 1 : -1; }
      mix = Math.min(1, mix + 0.03 * dt);
    }
    const shake = frozen ? 0 : (0.006 + B * 0.03);
    const e = 0.002;
    for (let i = 0; i < WN; i++) {
      let u = PU[i], v = PV[i];
      const f = (1 - mix) * plate(u, v, mode0, sgn) + mix * plate(u, v, mode1, sgn);
      const amp = Math.abs(f);
      if (!frozen) {
        // vibrating spots throw the sand around; quiet spots let it settle
        u += (Math.random() - 0.5) * amp * shake * dt; v += (Math.random() - 0.5) * amp * shake * dt;
        const fu = (1 - mix) * plate(u + e, v, mode0, sgn) + mix * plate(u + e, v, mode1, sgn);
        const fv = (1 - mix) * plate(u, v + e, mode0, sgn) + mix * plate(u, v + e, mode1, sgn);
        const gu = (fu * fu - f * f) / e, gv = (fv * fv - f * f) / e;
        u -= gu * 0.0009 * dt; v -= gv * 0.0009 * dt;
        PU[i] = Math.max(-1, Math.min(1, u)); PV[i] = Math.max(-1, Math.min(1, v));
      }
    }
  }
  function startReveal() {
    if (phase !== 'idle' || !WN) return;
    phase = 'burst'; phaseT = 0; document.body.classList.add('playing');
    placeFrame();
    const kick = (p, v, s) => {
      tmp.copy(p).multiplyScalar(0.6).add(tmp2.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5));
      tmp.normalize();
      v.addScaledVector(tmp, (0.07 + Math.random() * 0.15) * s);
    };
    for (let i = 0; i < WN; i++) { WP[i].applyMatrix4(wordGroup.matrixWorld); kick(WP[i], WV[i], 1); }
    for (let i = 0; i < N; i++) kick(P[i], V[i], 0.8);
    for (let i = 0; i < BN; i++) { BP[i].applyMatrix4(budGroup.matrixWorld); kick(BP[i], BV[i], 1.3); }
    budState = 'burst'; budT = 0;
    ringLabel.classList.remove('show');
    spawnStars(mouse.px, mouse.py, 120, 6);
    budHit.hidden = true;
    setupAudio();
    try { music.currentTime = 0; const pr = music.play(); if (pr) pr.catch(() => {}); } catch (e) {}
  }
  function finishMusic() {
    if (phase !== 'dance' && phase !== 'burst') return;
    if (phase === 'burst') { startPlate(); }
    phase = 'end'; phaseT = 0;
    try { music.pause(); } catch (e) {}
    for (let i = 0; i < N; i++) {
      stickHome[i].set((Math.random() - 0.5) * 4.6, (Math.random() - 0.5) * 3.2, (Math.random() - 0.5) * 2.4);
      P[i].copy(stickHome[i]).multiplyScalar(1.6); V[i].set(0, 0, 0);
    }
    skipBtn.hidden = true; document.getElementById('replay').hidden = false;
    startTorus();
    showRing(new THREE.Vector3(0, 0, RING_Z), 'Begin');
  }
  function backToStart() {
    phase = 'return'; phaseT = 0; document.body.classList.remove('playing');
    frameEl.classList.remove('show');
    inv.copy(wordGroup.matrixWorld).invert();
    for (let i = 0; i < WN; i++) { WP[i].applyMatrix4(inv); WV[i].set(0, 0, 0); }
    resetBud();
  }
  budHit.addEventListener('pointerdown', e => { e.stopPropagation(); if (e.button > 0 || phase === 'end') return; introGo(); });   // Click: fires on press
  budHit.addEventListener('click', e => { e.stopPropagation(); if (phase === 'end') openMenu(); else if (e.detail === 0) document.getElementById('skip-intro').click(); });   // Begin: a full click (it can be held and moved)
  skipBtn.addEventListener('pointerdown', e => e.stopPropagation());
  skipBtn.addEventListener('click', e => { e.stopPropagation(); finishMusic(); });
  music.addEventListener('ended', finishMusic);
  // Skip intro (top-right): straight past the video — the word and dome break apart and the three circles open, ready to choose
  const skipIntro = document.getElementById('skip-intro'); let skipping = false;
  skipIntro.addEventListener('pointerdown', e => e.stopPropagation());
  skipIntro.addEventListener('click', e => { e.stopPropagation(); if (skipping) return; skipping = true;
    if (phase === 'idle') startReveal();
    if (phase === 'burst' || phase === 'dance') { frameEl.classList.remove('show'); finishMusic(); }   // no square frame until the intro video returns: straight from the burst
    if (phase !== 'end') { skipping = false; return; }
    // the end shape is already gathered into the geodesic wall, as if the music had played through
    endT = 200; endVis = 1;
    { const half = frameSize / 2, dyL = frameSize / (WROWS - 1), dxL = dyL * 2 / Math.sqrt(3), x0 = -((WCOLS - 0.5) * dxL) / 2;
      const ph = true;   // until the intro video returns: straight from the burst, the points fly outward from the centre (set false to bring back the geodesic wall in the square)
      for (let i = 0; i < SN; i++) { if (ph) { const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * half * .5, sp = .02 + Math.random() * .05; ePts[i].set(Math.cos(a) * rr, Math.sin(a) * rr, 0.3); eVel[i].set(Math.cos(a) * sp, Math.sin(a) * sp, 0); continue; }
        const r = (i / WCOLS) | 0, c = i % WCOLS, gx = x0 + (c + (r % 2 ? 0.5 : 0)) * dxL, gy = half - r * dyL;
        ePts[i].set(Math.max(-half, Math.min(half, gx)), gy, 0.3); eVel[i].set(0, 0, 0); } }
    frameEl.classList.remove('show');
    setTimeout(() => { skipping = false; if (phase === 'end') openMenu(); }, 30); });
  /* ======== Oct 30: the intro plays inside the site (desktop). Click → real startReveal() burst → intro-player.html?embed (cymatics → murmuration → grid → flight → grid burst) → real skip path → finishMusic() → openMenu() ======== */
  var introActive = false; const IS_PHONE = Math.min(screen.width, screen.height) <= 600 && matchMedia('(pointer:coarse)').matches, INTRO_ON = innerWidth > 760 && !IS_PHONE, INTRO_VID = INTRO_ON;
  /* ======== Oct 31: PHONE intro = pre-rendered landscape video, played sideways to fill the screen (rotated in portrait, upright if the phone itself turns). Ends on the last beat (18.84) on the real stacked circles; the song is never cut. ======== */
  let introPhoneVid = null, introPhoneOn = false;
  if (!INTRO_ON) { introPhoneVid = document.createElement('video'); introPhoneVid.id = 'intro-phone'; introPhoneVid.src = 'preview/space-img/intro-phone.mp4?v=1'; introPhoneVid.muted = true; introPhoneVid.playsInline = true; introPhoneVid.setAttribute('playsinline', ''); introPhoneVid.preload = 'auto';
    const st = document.createElement('style'); st.textContent = '#intro-phone{position:fixed;left:50%;top:50%;width:100vh;width:100dvh;height:100vw;transform:translate(-50%,-50%) rotate(90deg);object-fit:cover;z-index:4;opacity:0;pointer-events:none;background:#000;transition:opacity .5s ease}@media (orientation:landscape){#intro-phone{width:100vw;height:100vh;height:100dvh;transform:translate(-50%,-50%)}}body.intro-phone-on #skip-intro{display:inline-flex!important}body.intro-phone-on #playbar,body.intro-phone-on #back{display:none!important}@media (orientation:landscape){#pv-snd{position:fixed;right:18px;bottom:16px;z-index:12}#pv-snd .sndwrap{position:static;transform:none;display:flex;flex-direction:row;gap:10px;align-items:center}#pv-snd .vol{position:static;transform:none;width:0;opacity:0;overflow:hidden;transition:width .3s,opacity .3s}body.intro-phone-on #skip-intro{position:fixed;right:18px;top:14px;left:auto;bottom:auto;transform:none;z-index:12}}html.pv-flip body{transform:rotate(180deg);transform-origin:50vw 50vh}@media (orientation:portrait){#pv-snd{position:fixed;right:22px;bottom:186px;z-index:12;transform-origin:right center;transform:rotate(90deg);animation:pvIn1 .9s cubic-bezier(.2,.7,.2,1) both}#pv-snd .sndwrap{position:static;transform:none;display:flex;flex-direction:row;gap:10px;align-items:center}#pv-snd .vol{position:static;transform:none;width:0;opacity:0;overflow:hidden;transition:width .3s,opacity .3s}body.intro-phone-on #skip-intro{position:fixed;right:-18px;bottom:110px;transform:rotate(90deg);z-index:12;animation:pvIn2 .9s cubic-bezier(.2,.7,.2,1) .08s both}body.intro-phone-on .top .mark{position:fixed;right:12px;top:12px;left:auto;transform-origin:top left;transform:translateX(100%) rotate(90deg);z-index:12;animation:pvIn3 .9s cubic-bezier(.2,.7,.2,1) .16s both}@keyframes pvIn1{from{opacity:0;transform:rotate(0deg)}to{opacity:1;transform:rotate(90deg)}}@keyframes pvIn2{from{opacity:0;transform:rotate(0deg) translateX(-30px)}to{opacity:1;transform:rotate(90deg)}}@keyframes pvIn3{from{opacity:0;transform:translateX(100%) rotate(0deg) translateY(-20px)}to{opacity:1;transform:translateX(100%) rotate(90deg)}}body.intro-phone-back .top .mark{animation:pvBack .9s cubic-bezier(.2,.7,.2,1) both}@keyframes pvBack{from{opacity:0;transform:rotate(90deg) translateY(-30px);transform-origin:top left}to{opacity:1;transform:none}}}';   /* Oct 31: controls turn with the sideways video */
    document.head.appendChild(st); document.body.appendChild(introPhoneVid); }
  let pvSndHome = null, pvSndBox = null;

  let pvLocked = false, pvFlipOn = false, pvRelArm = false;
  function pvSetFlip(f) { if (f === pvFlipOn) return; pvFlipOn = f; document.documentElement.classList.toggle('pv-flip', f); }
  addEventListener('devicemotion', e => { if (!pvLocked) return; const g = e.accelerationIncludingGravity; if (!g || g.x == null) return;
    if (g.y > 6.5 || g.x > 6.5) pvSetFlip(false); else if (g.x < -6.5 || g.y < -6.5) pvSetFlip(true); });
  function pvLock() {
    const de = document.documentElement, rf = de.requestFullscreen || de.webkitRequestFullscreen; if (!rf) return;
    try { const pr = rf.call(de, { navigationUI: 'hide' }); const lk = () => { try { const p2 = screen.orientation && screen.orientation.lock && screen.orientation.lock('portrait-primary'); if (p2 && p2.then) p2.then(() => { pvLocked = true; }).catch(() => {}); } catch (e) {} };
      if (pr && pr.then) pr.then(lk).catch(() => {}); else lk(); } catch (e) {} }
  function pvUnlock() { pvRelArm = false; pvLocked = false; pvSetFlip(false);
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
    try { if (document.fullscreenElement && document.exitFullscreen) { const p = document.exitFullscreen(); if (p && p.catch) p.catch(() => {}); } } catch (e) {} }
  function pvArmRelease() { setTimeout(() => { pvRelArm = true; }, 600); }
  addEventListener('pointerdown', () => { if (pvRelArm) pvUnlock(); }, true);
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { pvLocked = false; pvSetFlip(false); } });
  function introGoPhone() {
    pvLock();
    { const sw = document.querySelector('#playbar .sndwrap'); if (sw) { pvSndHome = sw.parentNode; pvSndBox = document.createElement('div'); pvSndBox.id = 'pv-snd'; pvSndBox.appendChild(sw); document.body.appendChild(pvSndBox); } }
    startReveal(); introActive = true; introPhoneOn = true; document.body.classList.add('intro-phone-on'); document.getElementById('skip-intro').hidden = false;
    try { introPhoneVid.currentTime = 0; const pr = introPhoneVid.play(); if (pr) pr.catch(() => {}); } catch (e) {}
    introPhoneVid.style.transition = 'opacity .5s ease'; introPhoneVid.style.opacity = 1; }
  function introPhoneStop(keepMusic) {
    if (!introPhoneOn) return; introPhoneOn = false; introActive = false; document.body.classList.remove('intro-phone-on'); document.body.classList.add('intro-phone-back'); if (pvSndBox && pvSndHome){ pvSndHome.insertBefore(pvSndBox.firstChild, pvSndHome.firstChild); pvSndBox.remove(); pvSndBox = null; } setTimeout(() => document.body.classList.remove('intro-phone-back'), 1100);
    introPhoneVid.style.transition = 'none'; introPhoneVid.style.opacity = 0; try { introPhoneVid.pause(); } catch (e) {} }
  function introPhoneHome() {   /* the last beat: the real stacked circles, the song keeps ringing */
    if (!introPhoneOn || phase === 'menu') return;
    const keepPause = music.pause; music.pause = function () {}; window.__noChord = true;
    try { frameEl.classList.remove('show'); finishMusic(); endT = 200; endVis = 1; openMenu(); startField(); } finally { music.pause = keepPause; setTimeout(() => { window.__noChord = false; }, 400); }
    introPhoneStop(true); pvArmRelease(); }
  (function introPhoneTick() { requestAnimationFrame(introPhoneTick); if (!introPhoneOn) return; const ct = music.currentTime || 0;
    if (music.paused && !introPhoneVid.paused) introPhoneVid.pause(); else if (!music.paused && introPhoneVid.paused) { const pr = introPhoneVid.play(); if (pr) pr.catch(() => {}); }
    introPhoneVid.playbackRate = music.playbackRate || 1;
    if (Math.abs(introPhoneVid.currentTime - ct) > 0.15) { try { introPhoneVid.currentTime = ct; } catch (e) {} }
    if (ct >= 18.84) introPhoneHome(); })();

  /* ======== Nov 1: DESKTOP intro = pre-rendered video (4K), so every laptop plays it smoothly. Recorded at 2048x932 (x2). Scales with the window height and stays centred,
     inside the same frame (round → square → full screen → strip) as the live intro, frame by frame. Ends on the last beat (18.84) on the real three circles; the song is never cut. ======== */
  const DV_WEB = [0.145,0.35,-0.472,0.186,0.429,-0.264,0.128,-0.075,-0.357,0.334,-0.002,0.028,-0.342,-0.0,-0.198,0.276,-0.455,-0.198,-0.038,0.321,0.483,0.053,0.346,-0.033,0.043,0.03,0.002,-0.078,0.455,-0.199,-0.178,-0.473,0.365,0.143,0.249,-0.121,0.061,-0.163,-0.055,0.135,-0.259,0.606,0.051,-0.5,0.344,0.13,-0.485,0.113,0.061,-0.354,0.326,-0.076,0.055,0.007,-0.262,-0.234,-0.08,0.47,-0.314,-0.173,0.209,0.065,-0.154,0.339,0.256,-0.131,-0.173,-0.419,-0.45,0.218,-0.233,-0.108,0.301,0.13,-0.449,-0.204,0.291,-0.186,0.271,0.206,0.188,-0.297,-0.287,-0.13,0.347,-0.151,0.409,-0.286,0.492,0.032,-0.078,-0.219,-0.066,-0.347,-0.055,0.327,0.15,-0.319,0.495,0.051,-0.033,-0.0,0.151,0.291,0.304,-0.164,-0.377,0.135,0.086,-0.342,-0.409,0.15,-0.003,-0.063,-0.169,0.047,0.161,-0.095,0.219,0.231,0.111,0.251,-0.477,-0.209,-0.498,-0.214,-0.118,-0.066,0.314,-0.395,-0.437,0.219,0.115,-0.321,0.186,0.266,0.189,-0.488,-0.214,-0.103,-0.49,-0.091,0.118,-0.497,0.256,-0.248,-0.588,-0.252,0.248,0.42,0.033,0.068,0.145,0.352,-0.103,0.234,0.098,0.211,0.125,-0.331,-0.101,0.312,0.352,0.131,-0.086,-0.012,0.123,-0.319,0.125,-0.49,0.392,-0.173,-0.088,0.211,0.098,-0.053,0.299,-0.171,0.181,0.425,-0.302,-0.15,-0.339,0.068,0.025,-0.08,0.055,-0.14,-0.291,-0.14,-0.032,-0.04,-0.341,-0.06,0.238,0.229,0.023,-0.013,0.075,0.314,0.346,-0.0,0.329,-0.048,0.267,-0.234,0.332,0.051,-0.09,0.478,0.018,-0.043,0.257,0.221,0.46,-0.203,0.341,0.055,0.02,0.06,-0.355,-0.37,0.04,0.051,0.319,0.085,-0.037,0.085,0.349,-0.0,-0.007,0.336,-0.032,-0.055,-0.158,-0.397,0.324,-0.063,-0.078,-0.206,0.234,-0.45,0.178,-0.311,0.073,-0.206,0.419,-0.277,0.415,-0.286,-0.296,0.169,0.012,-0.002,0.487,0.09,0.07,0.163,0.326,-0.068,-0.292,0.11,-0.336,-0.1,0.148,-0.075,-0.146,0.326,0.015,0.023,-0.027,0.053,-0.39,-0.173,0.329,0.346,0.184,0.266,-0.048,-0.03,0.49,0.045,-0.296,-0.136,-0.292,0.096,-0.445,0.229,0.281,-0.419,-0.08,0.179,-0.159,0.289,0.061,0.146,0.04,0.091,-0.522,0.198,0.336,-0.048,-0.257,-0.43,0.36,0.314,0.018,0.038,0.292,-0.138,-0.03,-0.35,0.042,-0.654,0.392,0.294,-0.076,-0.05,-0.085,-0.349,0.171,0.422,-0.49,-0.08,-0.11,0.259,-0.545,-0.229,-0.261,-0.432,0.022,-0.05,0.209,0.5,0.281,0.399,0.121,0.038,-0.176,-0.317,-0.477,0.186,-0.289,-0.14,-0.15,0.043,-0.291,0.159,0.063,-0.169,0.053,0.12,0.199,0.066,-0.091,-0.226,0.025,-0.013,0.239,-0.244,-0.008,-0.033,-0.176,0.276,-0.495,0.022,-0.076,-0.344,0.015,-0.065,-0.135,-0.49,0.13,0.611,0.314,0.091,0.267,-0.229,0.299,-0.154,-0.111,-0.063,-0.262,-0.135,0.042,-0.346,-0.317,-0.153,0.033,-0.055,0.085,-0.063,0.292,-0.136,0.271,0.105,0.047,-0.14,0.04,-0.096,0.556,-0.246,0.055,-0.0,-0.027,0.473,-0.339,-0.05,0.377,-0.329,0.244,-0.115,-0.05,-0.118,0.319,0.053,0.038,0.078,0.412,-0.183,0.319,0.369,0.068,-0.339,0.025,-0.346,-0.201,-0.487,0.125,0.304,0.352,0.321,0.02,-0.355,0.138,0.047,-0.296,0.154,-0.186,0.058,-0.322,-0.131,-0.174,0.274,-0.352,-0.007,-0.051,-0.131,0.417,-0.184,0.056,0.487,-0.108,-0.276,0.123,0.028,-0.032,0.027,0.053,-0.063,0.292,0.146,-0.354,-0.352,-0.088,0.213,-0.337,-0.053,-0.42,0.266,-0.497,-0.098,0.042,-0.36,0.053,-0.349,0.369,0.306,0.209,-0.103,-0.357,-0.355,-0.238,0.226,-0.017,0.038,0.374,-0.178,-0.463,-0.201,-0.03,0.018,-0.326,-0.115,-0.307,-0.14,0.321,0.081,-0.043,-0.125,0.495,-0.071,-0.374,-0.164,0.334,-0.028,0.475,0.095,0.337,0.028,0.302,-0.399,-0.228,0.241,0.397,0.289,0.025,0.487,-0.133,-0.322,0.04,-0.513,0.492,0.188,0.417,0.159,0.429,0.229,-0.007,-0.086,-0.505,-0.005,-0.203,-0.287,0.257,0.216,-0.138,-0.347,0.073,0.012,-0.214,-0.272,-0.1,-0.266,0.151,-0.372,0.033,-0.017,-0.201,-0.093,-0.108,-0.063,-0.236,0.238,-0.497,-0.02,-0.166,-0.409,-0.146,-0.369,0.203,0.478,-0.297,-0.135,-0.322,0.101,0.369,0.304,0.153,0.299,-0.105,-0.257,0.138,-0.48,-0.505,-0.038,0.189,0.058,0.073,-0.027,-0.179,-0.297,-0.49,-0.209,0.266,0.399,0.256,0.213,-0.131,-0.341,-0.055,-0.012,-0.281,-0.13,0.252,-0.238,-0.239,-0.113,0.296,-0.196,-0.346,-0.055,0.274,0.194,0.236,0.243,0.213,-0.545,0.008,0.49,0.357,-0.158,-0.375,-0.349,0.502,0.193,-0.199,0.434,-0.498,0.047,0.276,0.1,0.346,0.013,0.022,0.032,0.244,-0.44,-0.073,0.317,-0.252,-0.445,0.171,0.44,-0.266,-0.434,-0.281,0.096,-0.424,-0.191,-0.239,0.56,-0.1,0.02,-0.324,-0.148,-0.204,-0.106,-0.216,-0.271,-0.404,0.282,0.145,0.047,0.49,-0.095,-0.068,0.472,0.174,-0.304,0.334,0.038,0.287,0.178,-0.261,0.201,0.279,-0.123,-0.193,0.435,0.287,0.179,-0.357,0.123,0.435,0.166,-0.473,-0.194,0.027,-0.081,0.043,-0.362,0.467,-0.166,-0.056,0.133,0.297,0.105,0.08,0.316,0.085,0.181,-0.198,-0.09,-0.43,-0.194,-0.316,0.131,0.244,0.088,-0.43,-0.267,0.169,-0.478,-0.158,0.352,0.154,0.382,0.277,-0.219,0.08,-0.013,0.111,0.033,0.317,-0.11,-0.085,-0.221,0.277,0.385,-0.15,-0.485,-0.193,-0.478,-0.5,0.037,0.49,0.008,-0.07,0.153,0.141,-0.078,0.248,0.221,-0.065,-0.048,0.342,-0.362,0.06,-0.023,0.194,-0.294,0.201,0.252,0.542,-0.349,0.075,0.316,0.54,0.213,0.081,-0.184,0.465,0.126,-0.126,0.317,-0.347,0.347,-0.234,-0.256,-0.071,0.478,0.173,0.415,0.231,-0.447,0.086,-0.243,-0.337,0.066,0.106,0.236,0.138,-0.339,-0.238,-0.249,0.47,-0.138,0.042,-0.045,-0.013,-0.042,0.056,-0.503,-0.352,-0.04,-0.153,0.354,0.51,0.375,0.143,-0.083,-0.453,-0.196,-0.213,-0.106,0.449,-0.204,-0.314,0.133,-0.038,0.066,-0.066,0.159,-0.341,0.065,-0.412,0.158,0.178,-0.302,0.141,0.289,0.101,0.218,-0.387,-0.179,0.002,0.048,-0.261,0.09,-0.106,-0.502,0.003,-0.355,0.523,0.206,-0.169,0.281,0.346,-0.01,0.125,-0.07,0.319,0.086,-0.161,-0.081,-0.053,-0.148,-0.427,-0.281,-0.09,0.181,-0.321,-0.12,-0.267,0.41,0.269,0.397,-0.183,0.417,-0.065,0.319,-0.259,-0.243,-0.204,0.066,-0.337,-0.012,-0.051,0.018,-0.565,0.218,0.174,0.44,0.216,0.249,-0.106,-0.331,-0.495,0.091,-0.123,0.035,0.43,0.161,0.455,-0.203,0.344,-0.168,0.334,0.058,0.331,-0.023,0.148,0.05,0.002,-0.07,0.493,-0.081,0.63,-0.071,0.013,-0.36,0.209,-0.457,0.226,0.427,-0.199,0.06,0.141,0.453,-0.498,0.063,-0.243,-0.267,-0.336,-0.15,-0.032,-0.066,-0.148,0.349,0.218,-0.276,-0.03,-0.095,-0.317,0.125,0.1,-0.246,0.194,0.457,-0.098,-0.251,0.186,0.44,-0.138,0.307,-0.352,-0.02,-0.407,-0.176,-0.018,-0.08,-0.163,0.46,0.385,0.151,0.372,-0.171,0.228,0.085,0.422,0.234,-0.248,0.586,-0.473,0.161,0.164,-0.417,0.183,0.432,0.028,-0.058,-0.153,-0.37,0.354,-0.166,-0.397,0.145,0.252,-0.121,-0.068,0.317,0.05,-0.017,-0.299,0.161,-0.055,-0.346,-0.105,-0.339,-0.276,-0.223,-0.033,0.063,0.234,-0.259,0.03,-0.505,0.181,0.068,-0.022,-0.042,0.397,0.274,0.007,0.324,0.073,-0.184,0.259,0.407,0.477,-0.086,-0.043,0.321,-0.299,-0.14,0.274,-0.214,0.168,-0.439,-0.022,0.053,-0.168,0.053,-0.171,0.047,0.073,-0.171,-0.101,-0.249,-0.36,0.319,-0.327,0.103,-0.246,0.417,-0.495,0.188,0.282,-0.196,-0.272,-0.43,0.078,-0.505,-0.171,0.389,-0.646,0.045,-0.108,-0.344,0.346,-0.022,-0.269,0.083,0.241,-0.243,-0.08,-0.337,0.116,0.291,-0.341,-0.035,-0.146,0.289,0.105,0.251,0.061,-0.045,0.292,0.171,-0.101,-0.269,0.214,0.071,-0.113,0.249,0.224,-0.106,0.287,0.163,-0.304,0.392,0.252,-0.641,0.211,0.246,0.093,0.309,0.331,-0.0,0.229,0.547,0.101,-0.251,0.15,0.374,-0.148,0.455,-0.118,-0.492,-0.296,-0.414,0.051,-0.357,0.427,-0.196,0.199,0.472,0.043,-0.118,-0.284,0.395,0.399,0.49,-0.153,-0.314,0.319,0.121,-0.294,-0.209,-0.025,-0.045,0.256,-0.244,0.224,-0.115,-0.096,-0.5,-0.081,0.003,-0.164,-0.324,-0.223,-0.289,-0.007,-0.078,0.076,-0.023,0.005,0.03,0.051,-0.12,-0.578,0.231,-0.005,0.025,-0.487,-0.121,-0.478,0.12,-0.09,0.208,0.078,0.326,-0.248,-0.269,-0.05,-0.346,0.166,-0.302,-0.472,-0.173,-0.199,-0.09,0.244,0.412,-0.367,-0.349,0.042,0.005,0.332,-0.154,0.13,0.317,-0.075,-0.208,-0.389,0.289,0.154,-0.478,-0.294,-0.176,0.06,-0.045,0.485,-0.125,-0.513,0.193,0.065,-0.017,-0.341,0.349,-0.304,0.146,-0.061,0.141,0.189,0.271,0.153,0.038,0.171,0.4,0.098,0.475,-0.329,0.096,-0.211,-0.525,-0.425,-0.191,0.05,0.032,0.228,0.228,-0.146,0.316,0.493,0.038,-0.485,-0.126,-0.405,-0.294,-0.08,0.012,-0.168,-0.322,0.211,-0.276,0.138,-0.319,0.271,0.098,0.485,0.01,0.11,0.276,0.042,-0.076,-0.168,0.449,0.483,0.008,0.181,0.272,0.01,0.002,-0.257,0.606,0.043,0.035,0.135,0.032,0.017,-0.051,-0.086,0.314,-0.065,-0.017,0.055,0.128,0.331,0.36,0.342,0.042,-0.487,-0.138,-0.061,0.125,0.399,-0.178,-0.254,-0.251,-0.073,0.483,0.252,0.209,-0.061,0.143,0.007,-0.081,0.488,-0.005,0.04,-0.066,0.296,0.377,-0.302,0.14,0.189,0.276,0.266,-0.208,-0.322,-0.153,0.063,0.123,0.007,-0.346,0.113,0.304,-0.055,0.48,-0.035,0.065,0.322,-0.138,0.181,-0.449,-0.507,-0.027,-0.123,0.302,-0.027,-0.085,0.042,0.482,0.103,-0.284,0.311,0.106,-0.355,0.327,0.13,0.287,0.201,-0.296,-0.341,-0.365,0.419,0.246,0.243,-0.621,0.372,-0.332,-0.05,0.1,-0.191,0.427,0.154,0.286,0.02,0.027,0.565,0.221,0.41,0.249,0.291,0.153,-0.38,-0.347,0.12,0.462,0.095,0.02,-0.473,-0.201,0.492,-0.028,0.183,-0.447,-0.111,0.249,-0.45,0.168,0.327,-0.025,-0.03,-0.025,-0.286,0.098,0.344,0.123,-0.352,0.342,-0.035,-0.02,-0.184,-0.299,0.105,-0.339,-0.018,0.038,-0.005,-0.505,-0.196,-0.493,-0.301,0.108,-0.05,0.319,0.181,-0.304,-0.183,-0.439,0.483,-0.121,0.193,-0.488,-0.037,0.002,0.063,-0.04,-0.316,0.375,0.319,0.068,0.164,-0.404,0.03,0.327,-0.146,0.301,-0.101,0.467,0.327,-0.013,0.158,-0.088,-0.012,-0.047,-0.013,-0.347,0.316,-0.15,-0.05,-0.113,-0.018,-0.088,0.032,-0.023,0.299,0.375,0.354,0.332,0.234,-0.118,-0.252,0.213,0.035,0.038,-0.271,-0.121,-0.156,-0.086,0.271,0.179,0.075,0.158,0.145,0.297,0.269,-0.133,-0.302,-0.184,-0.387,0.307,0.071,0.154,-0.158,0.287,-0.178,-0.095,-0.06,0.131,-0.135,-0.342,0.432,0.159,0.256,-0.118,0.485,-0.111,0.173,-0.44,-0.439,-0.188,-0.284,-0.422,0.012,-0.076,0.234,0.556,0.316,0.103,0.07,-0.203,0.485,0.09,-0.264,-0.13,0.047,0.319,0.267,-0.12,-0.013,0.056,0.173,-0.449,0.159,0.382,-0.028,0.075,0.267,-0.228,-0.047,0.051,0.475,0.096,-0.362,0.331,0.276,0.108,0.063,-0.346,0.256,-0.228,-0.055,0.118,0.326,-0.138,0.248,-0.256,0.236,-0.259,-0.189,0.417,-0.409,0.271,-0.181,-0.473,-0.262,-0.239,-0.209,-0.108,-0.135,-0.344,-0.153,0.367,-0.173,-0.424,-0.02,-0.346,-0.48,0.184,0.063,-0.176,-0.223,0.522,0.379,-0.337,-0.032,0.038,-0.071,-0.203,-0.098,-0.257,-0.085,0.473,0.0,-0.349,-0.043,0.326,0.392,0.282,-0.101,0.015,-0.453,0.169,0.038,-0.121,-0.11,0.238,0.332,-0.101,-0.495,-0.223,-0.153,-0.488,-0.342,0.047,0.357,0.141,-0.352,-0.073,-0.485,-0.125,0.15,-0.4,-0.347,-0.078,-0.091,0.025,-0.309,0.13,-0.412,-0.189,0.219,-0.113,-0.312,0.38,-0.312,0.128,-0.183,0.267,0.058,-0.013,0.191,0.06,0.118,0.277,-0.015,-0.045,0.482,-0.13,-0.272,0.09,0.4,-0.302,0.349,0.329,-0.257,0.412,-0.058,-0.173,0.482,-0.063,0.45,-0.213,-0.173,-0.425,-0.047,-0.028,0.209,-0.282,-0.043,-0.121,-0.053,-0.032,-0.497,-0.022,-0.223,-0.53,-0.236,0.086,0.035,0.033,-0.495,0.003,0.254,0.405,-0.266,-0.125,0.194,0.458,-0.334,0.06,0.008,0.023,0.332,-0.065,0.329,-0.068,0.164,-0.088,-0.061,0.475,0.48,0.101,-0.141,0.037,-0.201,-0.294,-0.042,-0.053,-0.344,-0.068,0.053,-0.146,-0.11,-0.508,0.223,0.547,-0.36,0.317,0.141,0.344,0.096,0.219,0.03,0.478,0.203,-0.512,-0.394,0.286,0.346,0.005,-0.023,-0.349,0.337,0.005,-0.296,0.176,-0.365,0.135,0.105,0.035,-0.349,0.12,-0.027,0.007,0.336,0.04,0.329,0.36,0.106,-0.344,0.125,-0.495,0.088,-0.063,-0.058,0.334,-0.15,-0.369,0.028,0.073,0.487,0.06,-0.444,0.168,-0.173,-0.414,-0.06,-0.159,-0.322,0.126,0.045,0.068,-0.495,0.033,0.028,0.06,-0.322,-0.143,0.221,-0.455,0.171,0.447,0.123,-0.317,-0.13,-0.319,-0.538,0.204,0.085,-0.503,-0.003,-0.346,0.42,-0.186,-0.362,0.324,-0.098,0.02,0.282,-0.218,0.105,-0.058,0.266,0.41,-0.076,-0.224,0.49,0.042,0.525,0.204,-0.256,0.085,0.07,0.327,0.224,0.075,-0.204,0.482,0.248,-0.625,0.105,0.302,-0.281,0.091,-0.081,0.013,-0.276,0.091,-0.056,-0.352,0.419,0.243,0.239,-0.585,-0.017,0.051,-0.214,-0.508,-0.331,0.095,0.322,0.362,-0.181,-0.302,-0.174,0.277,0.357,-0.347,0.533,0.208,-0.329,0.11,-0.105,-0.065,0.115,-0.341,0.136,-0.326,0.06,-0.005,-0.336,-0.066,-0.216,-0.267,-0.404,0.281,0.168,-0.419,-0.133,-0.337,-0.08,0.189,0.199,-0.106,0.444,-0.194,-0.241,-0.121,0.289,0.38,0.269,0.404,0.257,0.201,-0.073,0.326,0.331,-0.003,0.276,-0.199,-0.002,-0.071,0.145,-0.364,0.331,-0.008,0.066,0.312,0.169,-0.465,-0.307,-0.143,0.085,-0.505,-0.174,-0.425,0.332,0.352,0.154,-0.088,-0.342,-0.007,-0.483,-0.216,0.199,0.444,0.47,-0.13,0.163,-0.093,-0.04,0.065,0.093,0.314,-0.051,-0.154,-0.179,0.435,-0.038,0.093,0.073,0.473,-0.633,0.12,0.291,0.174,-0.191,-0.1,0.056,-0.153,0.377,-0.173,-0.502,0.04,-0.487,-0.216,0.254,-0.131,-0.086,-0.048,0.095,-0.239,0.05,-0.498,0.334,-0.0,-0.164,-0.485,-0.331,-0.103,-0.191,0.055,0.495,0.003,0.477,-0.126,0.317,0.113,-0.158,-0.4,0.176,0.056,0.213,-0.103,-0.108,-0.332,0.11,-0.297,0.304,-0.143,0.083,-0.218,0.025,-0.078,-0.042,0.028,-0.045,-0.359,0.123,0.276,-0.118,0.311,-0.324,0.115,0.49,0.189,0.075,-0.5,0.056,-0.045,-0.042,-0.35,-0.068,-0.058,0.261,0.208,-0.131,-0.346,-0.017,-0.349,0.359,0.316,-0.452,-0.228,0.131,-0.066,0.216,0.252,-0.246,0.093,0.434,-0.196,0.223,0.243,-0.193,-0.091,0.048,-0.047,0.066,-0.045,-0.425,0.248,-0.11,-0.292,-0.055,-0.051,-0.349,-0.158,0.478,-0.105,0.055,0.108,-0.286,-0.199,-0.143,0.048,0.301,-0.399,0.043,0.015,-0.439,0.233,-0.337,0.01,0.493,0.051,-0.191,-0.46,-0.301,0.12,-0.357,-0.354,0.081,0.475,0.106,0.306,0.058,0.133,0.449,-0.203,-0.188,-0.088,0.342,0.038,-0.347,0.038,-0.156,-0.311,0.259,0.208,-0.244,-0.249,-0.194,0.065,0.322,-0.159,0.101,-0.282,-0.05,0.03,-0.241,0.233,-0.274,0.183,-0.457,0.176,-0.148,0.332,0.0,0.032,0.266,-0.118,-0.176,0.055,-0.196,-0.475,0.254,-0.435,-0.267,-0.238,-0.105,-0.256,-0.051,0.115,-0.472,-0.219,-0.256,0.422,-0.173,0.389,0.472,0.111,-0.133,0.468,0.176,0.058,0.173,-0.083,0.146,-0.316,0.487,-0.063,-0.081,0.178,0.14,0.349,0.342,-0.023,-0.223,-0.271,-0.191,-0.301,0.032,-0.1,-0.12,0.251,-0.306,0.374,0.206,0.435,-0.425,0.154,-0.498,-0.048,0.14,0.287,0.189,-0.1,-0.302,0.113,0.256,-0.251,0.05,-0.045,0.257,-0.228,0.444,0.168,-0.131,-0.068,-0.352,-0.352,0.017,0.482,-0.279,-0.422,-0.164,-0.081,-0.252,-0.596,0.387,0.143,-0.051,-0.008,-0.056,-0.153,-0.342,-0.083,-0.329,-0.101,0.085,-0.337,0.198,0.274,-0.414,-0.183,-0.007,0.022,-0.332,-0.377,-0.184,-0.453,-0.103,0.022,-0.326,0.076,-0.148,-0.36,-0.274,-0.44,-0.52,-0.234,0.346,-0.362,-0.248,-0.453,0.332,-0.003,-0.488,0.075,0.246,0.414,-0.088,0.025,-0.415,-0.189,-0.342,-0.095,-0.173,-0.429,-0.354,-0.158,0.076,0.173,0.206,0.065,0.038,-0.018,0.493,-0.048,-0.178,-0.439,0.037,-0.11,0.277,0.103,0.463,0.151,-0.023,-0.071,-0.337,0.35,0.091,0.015,-0.03,-0.357,-0.156,-0.389,-0.49,-0.063,0.09,-0.053,0.048,0.098,-0.164,-0.08,-0.045,0.015,0.317,-0.121,0.184,-0.463,-0.09,-0.216,-0.203,0.261,0.068,-0.158,-0.105,-0.502,0.321,-0.085,-0.189,-0.307,0.379,0.148,0.468,0.181,0.199,-0.507,0.14,-0.346,0.336,0.02,-0.422,-0.282,0.478,-0.116,0.085,-0.241,-0.327,-0.08,-0.35,-0.153,0.168,-0.442,0.015,0.03,-0.445,-0.199,0.171,-0.482,-0.188,0.452,0.076,0.171,-0.238,0.076,0.11,-0.07,0.078,0.017,-0.186,-0.442,0.1,0.238,-0.336,0.121,0.158,0.37,-0.118,0.254,0.027,-0.083,0.178,0.425,-0.261,-0.44,0.485,-0.219,-0.158,0.35,0.241,-0.251,-0.042,0.316,-0.498,-0.035,0.538,0.211,-0.12,0.261,0.033,-0.047,-0.07,-0.35,-0.154,0.354,0.244,0.218,-0.339,-0.005,0.189,-0.47,0.033,0.073,-0.136,-0.342,0.063,-0.051,0.075,0.018,0.5,-0.223,0.234,0.233,-0.075,-0.043,-0.136,0.465,0.337,-0.04,0.221,-0.576,-0.173,0.382,0.133,0.331,-0.027,-0.07,0.294,-0.419,0.055,-0.06,0.126,-0.485,0.309,0.11,-0.219,-0.527,-0.096,0.213,-0.523,-0.234,-0.042,0.095,-0.13,-0.304,0.131,0.463,0.473,0.116,0.161,-0.402,-0.528,-0.234,0.488,-0.003,-0.027,0.061,-0.186,-0.445,0.106,0.233,0.223,0.238,-0.181,0.404,0.051,-0.14,0.148,-0.38,0.105,0.311,-0.458,-0.224,-0.276,-0.228,0.429,0.223,-0.334,-0.038,-0.018,-0.07,-0.188,0.415,-0.191,-0.447,0.093,0.307,0.141,0.287,-0.377,-0.169,0.048,-0.018,0.254,-0.118,0.023,0.334,0.028,0.018,-0.065,-0.505,0.06,0.121,0.412,0.248,-0.091,-0.352,-0.154,0.352,-0.169,0.042,-0.233,-0.563,-0.093,-0.334,-0.108,0.307,0.336,0.349,0.332,-0.002,-0.483,-0.154,0.206,-0.276,-0.095,0.228,-0.138,0.032,0.086,0.018,-0.065,0.123,0.306,-0.15,0.08,-0.05,0.118,0.038,-0.525,-0.233,0.336,0.13,-0.168,-0.088,-0.257,-0.243,-0.251,0.091,0.081,0.468,-0.259,0.605,0.103,-0.251,-0.216,-0.279,0.382,-0.178,-0.126,0.475,0.427,0.168,-0.184,-0.455,-0.047,-0.061,-0.008,0.03,-0.085,-0.498,0.075,-0.495,-0.279,0.173,-0.405,-0.186,0.204,-0.282,-0.15,-0.322,0.156,-0.379,0.465,-0.213,-0.287,0.389,-0.344,0.121,-0.43,0.226,-0.229,-0.113,-0.096,-0.055,0.088,-0.498,-0.462,0.184,0.106,0.314,-0.098,0.47,0.248,0.228,0.027,-0.355,0.037,-0.096,0.44,0.176,0.013,-0.071,0.246,-0.121,0.477,0.098,0.081,0.48,0.291,-0.168,-0.123,-0.075,0.319,0.36,-0.056,-0.02,0.138,0.292,0.638,0.04,0.289,-0.196,0.331,-0.088,-0.329,0.098,0.086,-0.226,0.447,0.171,-0.327,-0.125,0.053,0.135,-0.485,-0.11,-0.346,-0.071,-0.193,-0.088,-0.156,-0.316,0.226,-0.277,0.035,-0.505,0.272,0.198,0.056,-0.508,-0.324,-0.14,-0.389,0.287,-0.249,0.576,-0.081,0.184,0.49,0.018,0.251,-0.113,-0.013,-0.352,0.121,-0.307,0.158,-0.394,-0.101,-0.344,0.043,-0.342,-0.032,-0.508,0.086,-0.211,-0.41,0.282,0.002,0.02,-0.341,-0.151,-0.38,0.138,-0.314,-0.404,-0.297,0.143,0.07,0.015,0.178,0.262,0.159,-0.39,0.347,-0.357,0.176,-0.457,-0.081,0.206,0.254,0.096,0.154,-0.377,0.128,-0.347,0.002,0.321,0.015,0.01,-0.183,0.415,-0.199,-0.297,0.121,-0.309,-0.183,-0.435,0.219,-0.277,0.49,0.035,-0.495,0.061,0.251,-0.13,-0.116,0.033,0.184,-0.482,0.007,0.01,0.076,0.015,-0.023,-0.502,0.457,0.164,0.267,0.101,0.151,0.37,-0.163,-0.409,0.066,-0.038,-0.038,0.022,0.065,-0.354,-0.346,-0.375,0.43,0.218,0.043,0.314,0.548,-0.347,-0.181,-0.475,-0.07,-0.053,0.435,-0.191,0.204,0.48,0.347,-0.008,-0.322,0.362,0.126,0.309,-0.178,0.417,0.09,-0.048,-0.156,-0.071,-0.047,0.03,-0.397,-0.181,0.332,0.357,0.262,0.191,0.214,0.256,-0.027,-0.025,-0.1,-0.252,-0.115,0.254,-0.063,-0.36,0.045,0.083,-0.445,0.228,-0.289,0.169,0.259,-0.228,-0.226,0.508,0.103,0.032,-0.307,0.136,-0.047,-0.047,-0.189,0.05,-0.362,0.336,0.125,0.284,0.181,-0.485,-0.342,-0.065,-0.311,-0.394,-0.201,-0.467,-0.346,-0.38,-0.156,0.035,0.472,0.131,0.216,-0.276,0.321,0.101,-0.432,0.159,-0.056,0.002,-0.138,0.043,-0.188,-0.478,0.0,-0.359,0.458,-0.186,0.05,-0.355,-0.453,0.171,0.43,0.163,-0.483,0.086,0.492,-0.083,-0.07,0.475,0.058,0.331,-0.073,0.171,-0.017,0.332,-0.46,0.171,-0.045,0.327,0.359,0.131,-0.116,0.027,0.336,-0.053,-0.427,-0.269,-0.347,0.136,-0.176,0.056,-0.095,-0.341,-0.01,0.48,0.497,-0.03,0.354,0.319,0.033,0.485,0.359,-0.35,-0.051,-0.136,-0.033,0.01,-0.432,-0.276,0.194,-0.472,-0.032,-0.075,0.492,0.017,0.131,0.618,-0.231,-0.453,-0.259,-0.238,0.017,0.326,-0.093,0.02,0.478,0.178,0.236,-0.45,0.058,0.125,-0.154,0.294,-0.028,-0.359,-0.475,0.123,0.125,0.311,-0.179,0.402,-0.178,0.272,0.106,0.028,0.272,0.173,-0.317,-0.146,-0.141,-0.354,0.384,0.291,-0.131,0.458,-0.276,-0.221,-0.493,-0.135,-0.086,-0.341,0.372,0.319,0.301,-0.164,0.37,0.145,0.103,0.244,-0.214,0.06,0.116,-0.319,-0.424,-0.284,-0.578,-0.309,-0.281,0.178,0.035,0.018,-0.419,0.256,0.45,0.203,-0.123,-0.312,-0.37,0.324,-0.331,-0.389,-0.14,-0.488,-0.111,0.025,0.005,-0.085,-0.15,-0.488,-0.424,-0.186,-0.467,-0.206,0.241,0.417,-0.257,-0.244,0.073,-0.164,0.043,0.091,0.173,0.445,0.487,0.081,0.04,-0.058,0.042,0.075,-0.017,-0.075,-0.168,0.048,0.465,-0.161,-0.178,-0.429,0.038,0.483,-0.334,-0.1,-0.233,-0.276,-0.105,0.475,0.332,0.015,0.106,-0.271,0.066,-0.153,0.166,0.058,-0.251,0.09,-0.204,0.467,-0.038,-0.018,-0.209,-0.287,-0.201,-0.292,0.407,-0.178,-0.061,-0.013,0.442,0.178,0.061,0.145,-0.108,0.261,-0.043,0.1,-0.228,0.52,-0.07,0.017,0.432,-0.243,-0.324,0.098,-0.141,-0.326,0.115,-0.06,0.542,-0.244,-0.239,-0.573,-0.027,0.326,-0.037,0.043,0.176,0.271,0.367,0.306,-0.392,-0.181,-0.229,0.535,-0.487,-0.083,0.145,-0.385,-0.005,0.035,0.354,-0.154,0.13,0.309,0.282,-0.214,-0.547,-0.236,-0.332,-0.078,0.324,-0.385,0.061,-0.056,0.128,-0.083,0.023,0.482,-0.424,-0.289,0.238,0.088,0.355,-0.159,0.337,-0.01,-0.176,0.281,0.329,0.002,-0.178,-0.42,-0.047,-0.126,0.374,0.322,-0.091,-0.051,0.002,-0.362,0.203,0.475,0.251,0.608,-0.106,-0.286,0.145,-0.081,-0.086,-0.213,-0.296,0.105,-0.498,-0.065,-0.13,0.287,-0.012,0.319,-0.008,-0.058,-0.123,-0.321,-0.35,-0.053,0.027,0.482,-0.239,0.556,0.277,-0.221,-0.035,0.071,-0.244,0.229,0.156,-0.399,-0.032,-0.0,0.136,0.301,0.216,0.251,-0.281,0.402,0.174,-0.45,-0.093,0.015,-0.339,0.018,-0.267,0.409,-0.302,0.15,0.111,-0.276,0.392,-0.312,0.005,0.02,-0.206,-0.478,-0.483,0.105,-0.478,0.151,-0.121,0.294,-0.053,-0.01,0.385,-0.309,0.013,-0.037,-0.189,-0.289,0.274,0.105,0.309,-0.154,-0.415,0.256,0.061,0.015,0.051,0.12,0.354,0.128,0.447,-0.219,0.257,0.208,0.332,-0.022,0.209,0.073,0.017,-0.35,0.279,0.194,-0.043,0.085,0.367,-0.174,-0.48,0.131,0.439,-0.194,0.033,-0.505,-0.236,0.073,-0.098,-0.05,0.058,0.478,0.229,-0.264,-0.334,0.063,0.545,0.221,-0.312,-0.14,-0.337,-0.017,0.213,-0.538,-0.241,-0.455,-0.007,-0.068,0.196,0.262,0.36,0.14,-0.493,-0.053,0.425,-0.264,0.013,-0.354,-0.022,-0.347,-0.091,-0.239,0.337,0.017,-0.341,-0.07,0.442,0.168,0.329,-0.06,-0.497,0.063,-0.078,-0.058,0.113,0.462,0.354,0.337,0.239,-0.128,0.327,0.032,-0.088,0.201,-0.14,-0.495,-0.005,0.48,-0.274,-0.435,0.168,-0.312,-0.075,0.625,0.14,-0.344,0.412,-0.181,0.435,0.204,-0.316,-0.154,0.168,-0.43,-0.169,0.397,-0.316,0.13,0.136,0.312,-0.105,-0.342,-0.382,0.312,-0.066,0.327,-0.359,0.334,-0.121,-0.306,0.189,-0.493,0.123,0.463,-0.025,0.015,0.086,0.309,-0.115,0.249,0.626,0.249,-0.339,-0.063,0.518,0.206,-0.492,0.09,0.073,-0.336,0.163,-0.088,0.213,0.518,0.284,0.159,0.04,-0.093,-0.058,0.113,0.012,0.337,-0.09,0.327,0.488,0.08,0.191,-0.1,-0.028,0.007,-0.467,0.186,0.168,0.284,0.332,0.125,0.063,-0.347,-0.326,0.364,0.153,0.38,0.331,0.349,-0.008,-0.06,0.201,0.475,-0.311,0.121,0.056,0.125,-0.349,0.033,-0.055,0.028,0.405,-0.307,-0.05,0.126,0.176,0.274,-0.095,-0.248,0.083,0.201,0.13,0.297,-0.078,0.478,0.193,-0.477,-0.485,-0.136,0.198,-0.106,-0.362,0.341,0.179,-0.302,-0.281,0.404,0.332,-0.161,-0.125,-0.299,-0.091,0.012,-0.108,0.239,-0.191,0.445,0.399,0.154,-0.196,-0.096,-0.226,-0.11,0.223,0.239,-0.415,0.156,-0.148,0.045,0.042,-0.503,-0.221,-0.537,-0.151,0.329,0.156,-0.324,-0.023,0.048,-0.076,0.173,0.121,0.027,0.181,0.42,-0.075,-0.189,0.075,-0.166,0.46,0.176,-0.194,0.468,-0.292,-0.206,0.095,-0.503,-0.111,0.309,-0.002,-0.508,-0.101,-0.06,-0.487,0.189,-0.096,-0.226,0.093,-0.228,-0.236,0.08,-0.05,-0.07,-0.453,0.206,0.493,-0.078,0.108,0.231,-0.032,0.073,-0.238,-0.254,-0.236,-0.257,-0.322,-0.136,0.14,-0.365,-0.101,-0.238,0.136,-0.086,-0.294,-0.14,0.106,0.309,-0.183,0.445,0.076,0.179,0.085,-0.221,0.206,-0.51,-0.45,0.206,-0.025,-0.505,0.115,-0.287,0.178,0.272,0.012,-0.05,0.437,0.163,-0.458,-0.209,0.317,0.08,-0.184,0.05,-0.133,-0.068,0.239,-0.254,-0.188,-0.093,0.231,0.422,-0.341,-0.066,-0.108,0.025,-0.164,-0.417,0.189,-0.467,0.178,0.407,-0.532,-0.229,-0.178,-0.1,0.347,-0.018,0.078,0.322,0.14,-0.355,-0.033,-0.118,-0.329,-0.108,-0.206,-0.485,-0.369,0.317,-0.02,0.056,0.196,0.467,-0.056,0.145,0.244,-0.625,0.492,0.06,0.184,-0.292,-0.115,-0.336,-0.101,-0.051,0.12,-0.299,0.528,0.211,-0.311,0.37,0.103,0.221,0.018,0.332,-0.075,0.331,-0.203,0.437,-0.297,0.38,0.007,0.322,0.073,-0.055,0.211,-0.527,0.196,-0.106,0.166,-0.429,-0.302,-0.196,-0.071,-0.359,0.251,-0.444,-0.179,0.053,0.276,0.189,-0.337,0.36,0.196,-0.488,-0.078,0.184,-0.03,-0.507,0.065,-0.191,0.213,-0.279,0.12,0.463,0.15,-0.375,0.151,0.357,-0.424,-0.274,-0.44,0.463,0.178,-0.457,-0.249,0.412,0.402,0.277,0.101,0.018,0.115,0.259,0.042,0.322,-0.218,0.071,0.012,-0.073,0.286,-0.199,0.047,-0.017,-0.507,-0.066,0.075,0.176,-0.061,0.007,0.483,-0.103,-0.181,-0.424,-0.492,-0.04,0.194,-0.507,0.169,0.048,-0.033,-0.09,0.457,-0.193,0.056,0.327,0.399,-0.301,0.171,-0.299,0.0,0.319,-0.053,-0.13,-0.349,0.038,0.211,0.251,-0.547,0.208,-0.145,0.299,0.158,-0.414,-0.213,-0.291,-0.214,0.249,0.287,-0.196,-0.405,0.158,-0.03,-0.027,0.1,0.478,0.151,-0.379,-0.337,0.086,-0.329,-0.161,-0.145,0.317,-0.101,0.231,0.282,-0.219,0.073,-0.168,-0.179,-0.091,-0.169,0.051,0.316,-0.111,0.042,-0.365,0.186,-0.291,-0.257,-0.252,-0.063,0.02,-0.088,0.018,0.346,-0.359,0.027,-0.047,0.249,0.209,0.488,0.022,-0.485,0.186,0.068,-0.347,-0.047,-0.364,0.487,0.075,0.103,-0.252,0.415,-0.262,-0.375,-0.347,0.43,-0.199,0.259,0.201,0.229,-0.113,0.397,0.159,0.035,0.003,-0.267,0.414,0.048,0.48,0.145,-0.379,0.04,0.013,-0.012,-0.012,0.224,-0.11,-0.121,0.468,-0.274,-0.125,-0.41,-0.188,0.252,0.409,-0.204,-0.282,0.352,-0.032,0.314,0.116,-0.261,0.414,0.249,0.221,0.233,0.233,0.095,-0.254,-0.5,-0.103,-0.233,-0.449,-0.218,0.243,0.243,-0.248,0.003,0.013,-0.4,-0.183,-0.118,0.262,0.453,-0.199,-0.427,0.156,-0.025,-0.048,-0.306,-0.136,-0.088,0.199,0.188,-0.492,0.017,0.317,0.189,-0.497,0.116,-0.276,0.492,0.02,0.326,-0.108,-0.032,-0.51,-0.056,-0.164,0.071,0.316,-0.5,-0.055,-0.159,0.365,0.492,-0.04,0.017,0.319,-0.081,-0.005,-0.248,-0.257,0.065,0.473,0.229,0.083,0.266,0.4,0.058,0.11,-0.04,0.063,0.0,0.483,-0.056,0.11,-0.296,-0.145,0.066,0.012,-0.055,0.316,0.042,0.043,-0.126,0.292,0.488,0.032,0.389,0.277,-0.118,-0.056,-0.362,0.316,-0.527,-0.234,-0.123,-0.304,-0.269,-0.219,-0.164,-0.088,-0.078,-0.339,0.355,0.319,0.183,0.44,-0.271,0.095,-0.106,-0.5,0.081,0.01,0.292,0.164,0.085,-0.06,-0.085,-0.224,-0.126,-0.066,0.184,0.45,0.239,0.078,0.493,0.05,0.13,0.319,-0.146,0.46,-0.301,-0.169,0.038,0.485,-0.316,0.14,0.331,-0.093,-0.091,-0.251,-0.158,0.375,-0.326,-0.397,-0.296,-0.141,0.093,-0.223,-0.317,-0.145,-0.071,-0.168,-0.164,0.38,-0.37,0.311,0.025,-0.352,-0.051,0.13,0.186,-0.096,-0.304,-0.176,0.493,-0.035,-0.01,-0.071,-0.341,0.007,0.349,0.133,0.02,0.02,-0.048,-0.07,-0.13,0.458,0.55,0.223,-0.053,-0.02,0.101,0.256,0.12,0.03,0.025,0.012,-0.178,0.276,-0.292,0.179,-0.35,-0.07,-0.038,-0.1,0.306,-0.399,-0.233,-0.106,-0.025,-0.507,0.015,-0.503,-0.068,-0.038,0.066,-0.002,0.234,-0.444,-0.336,0.075,0.11,-0.289,0.209,0.243,-0.115,0.256,0.38,0.138,0.071,-0.022,-0.216,0.066,0.251,0.214,-0.352,0.339,-0.164,0.384,-0.146,-0.362,-0.585,-0.256,0.432,-0.249,-0.229,-0.111,-0.342,-0.066,-0.5,0.012,-0.342,-0.158,0.017,0.03,-0.128,-0.346,-0.473,0.184,0.483,0.015,0.518,-0.236,0.141,-0.07,-0.462,-0.216,-0.073,-0.201,-0.331,0.061,0.018,0.033,-0.181,0.41,0.025,0.056,0.228,-0.447,-0.161,0.385,0.151,-0.395,0.13,-0.336,0.169,0.274,0.163,-0.312,-0.015,-0.503,0.289,0.103,-0.121,0.299,-0.4,0.276,-0.404,0.159,-0.169,0.372,0.267,0.209,-0.043,0.07,0.452,-0.211,-0.219,-0.537,0.216,0.51,0.143,-0.377,-0.06,-0.357,0.078,-0.503,0.025,-0.02,-0.532,0.203,-0.058,0.135,0.43,0.169,-0.301,0.161,0.334,0.035,-0.5,0.39,-0.125,0.307,-0.13,0.027,-0.113,0.473,-0.173,-0.311,-0.415,-0.181,0.286,0.174,-0.543,-0.231,-0.209,-0.502,-0.234,-0.251,0.344,0.136,-0.49,-0.093,-0.42,-0.183,-0.171,-0.314,-0.168,0.047,-0.465,0.164,0.15,0.047,-0.184,0.445,0.065,-0.336,-0.321,-0.141,-0.023,-0.047,0.081,-0.058,-0.128,-0.483,0.121,0.465,0.135,-0.37,-0.349,0.13,0.028,0.023,-0.311,0.106,-0.214,0.061,0.033,-0.068,-0.477,0.115,-0.091,0.199,0.216,0.528,0.279,0.101,0.02,-0.038,-0.234,0.425,-0.183,0.432,-0.05,-0.347,0.204,0.502,-0.045,0.337,-0.332,0.08,0.307,-0.146,0.259,-0.136,0.07,-0.058,0.492,0.051,0.186,0.45,-0.286,-0.188,-0.106,-0.334,0.223,-0.57,-0.065,0.148,0.037,0.018,-0.472,0.166,0.073,-0.183,0.422,-0.189,0.201,0.251,-0.447,0.209,0.151,-0.387,-0.427,0.259,-0.331,0.076,0.101,0.03,-0.369,-0.173,0.409,-0.292,0.098,-0.272,0.05,0.317,-0.159,0.362,0.262,-0.123,-0.369,-0.166,0.329,0.347,-0.07,-0.035,-0.213,-0.279,0.45,-0.214,0.093,-0.334,0.07,-0.053,0.344,0.018,0.216,-0.103,0.465,-0.176,-0.085,0.174,0.282,-0.204,-0.228,0.071,0.243,-0.62,0.442,0.169,0.252,-0.239,-0.136,-0.339,0.1,-0.238,-0.043,-0.123,0.033,-0.347,-0.234,0.429,-0.493,0.073,-0.027,-0.498,-0.008,-0.038,0.048,0.081,0.083,0.178,0.07,0.133,0.078,0.482,0.071,-0.171,-0.206,0.472,0.279,-0.208,0.121,0.458,0.123,0.291,-0.123,0.025,0.153,0.362,-0.198,0.437,0.091,-0.5,0.179,-0.442,0.384,-0.178,-0.126,0.291,-0.194,0.453,0.277,0.174,-0.048,-0.012,-0.266,-0.223,0.018,0.017,-0.042,0.07,-0.166,0.379,-0.188,0.267,0.022,0.035,-0.412,0.156,0.12,0.035,0.321,-0.098,0.41,0.158,-0.174,-0.477,0.342,-0.051,-0.13,-0.495,0.485,0.005,0.322,-0.073,0.002,-0.51,0.204,0.066,0.395,-0.176,-0.091,-0.238,0.266,0.189,-0.199,0.065,-0.213,0.07,-0.055,0.314,0.065,0.13,-0.056,0.138,-0.241,-0.259,-0.1,-0.5,0.216,0.513,0.238,-0.116,0.271,-0.128,0.372,0.15,0.199,-0.284,0.339,0.048,-0.314,0.37,-0.181,0.42,0.344,-0.15,0.133,-0.495,-0.088,-0.061,-0.154,-0.483,0.53,0.208,0.427,0.216,-0.123,-0.326,-0.277,0.095,-0.485,-0.15,0.334,-0.08,-0.339,0.042,-0.399,-0.178,0.334,-0.145,0.061,-0.508,0.143,-0.352,0.372,-0.174,-0.252,0.086,-0.196,-0.101,0.422,0.166,0.264,-0.429,-0.297,-0.13,0.405,0.261,-0.224,-0.272,0.518,-0.224,-0.163,-0.485,0.003,-0.517,-0.051,-0.012,0.39,0.296,0.153,0.297,0.066,0.478,0.131,0.282,0.477,-0.204,-0.073,0.626,-0.337,0.017,-0.49,-0.14,-0.593,0.238,-0.339,-0.101,-0.045,-0.131,0.101,-0.055,-0.081,0.477,-0.179,-0.096,-0.08,0.327,-0.146,0.457,0.096,-0.337,-0.174,-0.316,-0.154,-0.392,0.04,0.329,0.477,0.118,-0.106,0.236,-0.038,0.1,-0.1,0.307,0.487,-0.05,-0.62,-0.272,-0.163,-0.482,0.223,-0.267,-0.5,-0.0,0.482,0.075,0.327,0.1,-0.199,-0.101,-0.48,-0.146,0.488,0.078,-0.341,-0.098,-0.392,0.292,0.252,0.415,0.58,-0.257,-0.106,0.239,-0.252,-0.444,0.576,0.224,0.287,0.15,-0.1,-0.068,-0.375,0.133,0.169,0.409,-0.09,-0.05,0.098,0.306,0.085,-0.058,0.1,0.243,-0.248,-0.118,0.221,-0.274,-0.113,0.307,-0.281,-0.419,0.472,-0.159,0.316,-0.13,0.274,-0.125,-0.399,0.151,0.279,0.39,-0.329,-0.148,-0.033,0.06,-0.088,-0.349,-0.512,0.196,0.437,-0.203,-0.312,-0.194,-0.291,-0.188,0.045,-0.096,0.384,0.153,-0.193,-0.467,0.347,0.131,0.379,0.138,-0.138,-0.329,-0.306,-0.407,0.336,0.023,0.023,0.475,-0.086,-0.346,-0.231,-0.449,0.282,0.159,-0.228,-0.284,0.274,-0.221,-0.382,-0.337,-0.118,-0.299,0.256,-0.128,-0.061,0.015,-0.04,0.042,0.051,-0.15,0.289,0.176,0.128,-0.071,0.334,0.342,0.065,0.136,-0.204,0.475,-0.173,0.384,-0.326,0.362,-0.181,0.4,0.189,0.259,-0.4,0.286,0.374,-0.341,-0.035,-0.05,-0.47,0.435,-0.116,-0.281,-0.208,-0.105,0.324,0.126,-0.017,0.483,-0.211,0.066,0.272,0.105,-0.394,0.14,-0.196,-0.488,0.198,-0.291,0.254,-0.234,0.154,-0.078,-0.184,-0.316,0.085,-0.349,0.334,-0.073,0.483,0.042,0.395,0.15,0.078,-0.048,0.243,0.219,-0.231,0.238,-0.432,-0.277,0.135,0.314,-0.349,0.128,-0.06,-0.364,0.292,-0.171,0.008,-0.086,-0.168,0.384,-0.329,0.37,0.169,0.4,0.113,0.272,0.116,0.259,0.028,0.331,-0.163,0.354,-0.267,-0.43,-0.326,-0.141,-0.292,-0.189,0.319,0.118,-0.008,0.028,0.194,0.068,-0.286,-0.138,0.47,0.188,0.387,0.146,0.101,0.311,0.229,-0.115,-0.191,-0.453,0.05,-0.12,0.118,0.294,-0.487,0.193,-0.336,-0.095,-0.088,-0.058,-0.169,0.06,-0.257,0.588,0.128,0.317,-0.487,0.186,0.151,-0.081,0.276,-0.196,-0.096,-0.261,-0.113,-0.267,-0.081,0.201,-0.183,-0.306,-0.58,0.229,-0.073,0.156,-0.472,0.174,-0.4,0.145,0.166,0.051,-0.367,-0.161,0.211,0.264,-0.548,0.213,0.477,-0.091,0.103,0.03,-0.063,-0.507,-0.181,0.45,0.153,0.344,0.038,-0.003,0.125,0.299,-0.432,-0.193,0.091,0.013,-0.056,-0.032,-0.037,-0.093,0.299,-0.15,-0.068,0.003,-0.294,0.153,0.314,-0.145,0.078,0.316,0.292,0.106,-0.347,-0.091,-0.5,0.065,-0.063,-0.176,-0.473,-0.214,-0.033,-0.086,0.296,0.105,-0.09,0.023,-0.355,-0.154,0.013,-0.364,-0.135,-0.321,0.296,-0.131,0.392,-0.186,0.108,0.465,-0.174,0.045,-0.214,-0.457,-0.309,-0.173,-0.372,-0.166,-0.088,-0.344,0.47,0.108,0.193,0.465,0.262,-0.131,-0.04,0.035,0.03,0.048,-0.027,0.332,0.246,0.213,-0.091,-0.219,0.169,-0.452,-0.188,0.439,0.136,-0.078,0.06,0.15,0.482,-0.1,0.312,-0.389,0.04,0.073,0.311,-0.116,0.005,0.035,0.327,-0.159,-0.482,-0.15,-0.322,0.111,-0.002,0.485,-0.42,0.153,-0.276,-0.219,-0.023,0.007,-0.186,0.444,0.475,0.115,-0.063,-0.045,-0.061,-0.168,0.068,-0.201,-0.206,0.07,-0.414,-0.178,0.196,0.47,0.032,0.022,0.257,-0.13,0.173,-0.312,-0.238,-0.452,0.292,-0.178,-0.306,-0.169,0.035,0.023,0.078,0.013,-0.05,0.105,0.15,-0.394,0.035,0.075,0.457,0.176,0.106,-0.281,-0.503,0.027,-0.166,-0.395,-0.294,0.39,0.047,0.336,0.096,-0.058,0.022,-0.352,0.143,-0.48,0.389,0.145,0.37,-0.339,-0.053,0.013,0.035,-0.056,-0.111,0.032,0.316,0.106,0.297,-0.397,0.051,0.095,-0.291,0.173,0.223,-0.565,-0.354,0.339,0.385,0.299,0.038,-0.09,0.169,-0.439,0.118,-0.326,0.387,-0.176,-0.023,0.482,-0.291,0.397,-0.101,-0.256,-0.108,-0.256,0.07,-0.505,0.209,0.076,-0.336,-0.058,-0.061,0.15,-0.045,0.336,-0.316,-0.159,0.369,-0.161,-0.178,0.395,0.037,-0.07,-0.169,-0.321,0.51,-0.223,0.311,0.123,0.206,0.493,-0.49,0.186,-0.151,0.296,0.326,0.063,0.061,0.003,-0.138,0.287,-0.274,0.198,0.136,-0.321,-0.244,-0.259,-0.251,-0.435,-0.346,0.048,0.234,-0.269,-0.44,0.234,0.236,0.081,-0.493,0.056,0.302,0.131,0.425,0.224,-0.342,-0.387,-0.035,0.02,-0.412,-0.178,-0.257,0.211,0.058,-0.163,0.472,-0.161,-0.03,-0.362,0.409,0.156,-0.183,-0.452,-0.164,-0.321,0.179,0.282,0.161,0.045,0.04,0.061,-0.251,-0.623,0.331,-0.148,-0.138,0.292,-0.497,-0.008,-0.507,-0.224,-0.251,0.412,-0.08,-0.199,0.301,-0.145,-0.497,-0.216,-0.173,0.282,-0.234,-0.457,0.485,0.055,-0.302,-0.135,0.286,0.179,0.186,0.462,-0.269,0.414,0.103,-0.068,-0.143,-0.36,-0.055,-0.146,-0.183,0.429,0.196,0.48,-0.048,-0.508,-0.115,0.033,0.053,-0.352,-0.274,-0.218,0.458,-0.194,0.121,-0.306,0.337,0.121,0.223,0.422,-0.018,-0.507,0.143,0.342,-0.143,-0.341,0.301,0.372,0.173,-0.09,0.023,-0.347,0.113,-0.068,-0.5,-0.078,0.334,-0.04,-0.012,0.336,0.184,-0.487,-0.051,-0.159,0.169,-0.442,-0.088,0.194,0.271,-0.228,0.091,-0.051,0.262,0.214,0.121,-0.071,-0.11,-0.502,-0.194,0.467,-0.492,-0.136,0.048,0.038,-0.058,-0.015,-0.334,-0.154,0.229,0.229,0.183,0.439,0.154,0.287,0.181,0.053,0.239,-0.123,-0.341,-0.003,-0.106,-0.256,-0.07,0.156,0.07,0.321,-0.14,-0.08,-0.405,-0.179,0.488,-0.002,-0.246,0.415,0.085,0.023,0.349,-0.163,0.213,0.075,0.4,-0.307,-0.482,0.189,-0.294,-0.143,0.327,0.048,-0.141,0.324,0.292,0.163,0.085,-0.055,-0.128,-0.317,-0.274,-0.214,0.214,-0.11,0.178,0.444,-0.498,-0.095,-0.532,-0.236,0.302,0.111,0.492,0.01,-0.013,0.022,-0.051,-0.01,-0.01,-0.032,-0.41,0.156,-0.081,-0.055,-0.174,0.379,-0.053,0.123,0.073,0.326,-0.286,-0.218,0.169,-0.429,-0.312,-0.181,-0.344,0.051,-0.492,0.027,0.329,-0.088,-0.244,0.216,0.151,-0.324,0.078,-0.0,0.061,-0.183,0.346,0.017,0.078,0.161,0.106,0.467,-0.173,-0.088,0.349,-0.045,-0.216,0.502,-0.128,0.297,-0.184,-0.434,0.404,-0.179,0.091,0.203,0.043,0.065,-0.291,-0.135,0.163,-0.307,-0.101,0.316,0.473,-0.128,-0.306,-0.173,-0.154,0.331,-0.025,0.063,0.261,-0.121,0.4,0.15,0.055,-0.058,0.033,0.033,-0.003,-0.053,-0.13,-0.309,0.447,-0.213,-0.365,0.329,0.284,-0.136,-0.208,0.442,0.274,0.101,0.442,-0.191,0.08,-0.234,-0.211,-0.513,0.41,0.156,-0.08,-0.04,-0.332,-0.125,0.103,-0.249,0.055,-0.346,0.301,0.11,0.113,0.274,0.08,0.183,0.088,-0.221,-0.307,0.392,0.085,0.179,-0.397,-0.306,-0.196,-0.478,-0.105,0.022,-0.447,-0.234,-0.037,0.055,-0.495,-0.066,0.043,0.319,-0.076,0.008,0.186,-0.472,0.081,-0.35,0.239,0.211,-0.121,0.032,-0.267,0.417,0.179,0.422,0.201,-0.522,0.209,0.254,-0.248,0.08,-0.434,-0.188,0.088,0.204,-0.505,0.038,-0.03,0.321,0.424,-0.257,-0.035,0.091,-0.12,0.269,0.071,0.13,0.007,-0.076,-0.095,0.025,0.47,0.13,-0.066,0.135,0.075,0.008,-0.211,0.075,-0.302,-0.148,0.043,0.088,0.043,0.334,-0.171,0.39,-0.218,0.075,-0.032,0.033,-0.163,0.051,-0.148,0.462,0.492,-0.008,0.196,0.475,-0.267,0.193,0.101,0.231,-0.276,0.093,-0.186,0.279,-0.11,0.243,-0.228,0.518,-0.038,0.002,0.422,0.163,0.4,-0.301,0.442,-0.234,-0.027,0.015,-0.14,-0.359,0.045,0.105,-0.276,0.402,0.387,-0.322,-0.176,-0.475,0.191,0.455,0.058,0.475,0.271,-0.126,-0.196,-0.287,-0.145,0.339,0.284,-0.189,-0.075,-0.047,-0.116,0.274,0.08,0.178,-0.553,0.211,-0.261,0.219,0.003,-0.05,0.169,0.414,-0.354,-0.365,0.198,0.065,0.027,0.045,-0.46,-0.201,0.151,0.377,-0.561,0.216,-0.312,-0.151,-0.048,-0.131,-0.025,-0.0,-0.463,-0.188,0.219,-0.105,0.355,-0.169,-0.08,-0.183,0.374,-0.324,-0.133,0.027,-0.216,-0.286,0.439,-0.199,0.211,0.495,-0.075,-0.042,0.35,-0.362,-0.121,0.022,0.03,0.07,-0.498,0.073,-0.115,-0.284,-0.025,0.081,-0.267,0.216,0.477,-0.154,-0.015,-0.51,-0.183,-0.096,-0.106,0.468,0.038,0.329,-0.473,0.121,0.458,-0.191,0.028,-0.364,-0.272,-0.224,0.347,0.326,-0.053,-0.15,-0.271,-0.241,0.085,0.015,-0.274,0.204,-0.023,-0.04,0.339,0.022,-0.339,0.083,0.002,0.482,-0.282,-0.208,-0.307,0.11,-0.05,-0.13,-0.017,0.037,-0.261,0.203,0.463,-0.201,-0.312,-0.402,0.412,-0.186,-0.463,-0.206,0.143,0.047,-0.086,-0.342,0.204,-0.505,-0.032,-0.085,0.425,-0.191,-0.271,0.402,-0.047,-0.136,-0.213,0.078,0.306,0.138,0.158,-0.086,-0.173,0.458,-0.03,-0.065,0.342,-0.163,0.008,0.478,0.166,0.389,-0.105,-0.259,-0.037,-0.347,-0.352,-0.354,-0.06,-0.055,0.218,-0.284,-0.495,0.07,-0.272,-0.437,0.027,-0.027,0.206,0.483,0.075,0.477,0.35,-0.357,-0.053,0.11,0.422,0.241,0.271,0.399,-0.281,0.098,0.171,-0.445,-0.221,0.517,0.229,-0.259,-0.332,0.056,-0.555,-0.238,0.151,-0.314,0.0,-0.365,0.219,0.239,0.394,-0.179,-0.125,0.289,-0.261,0.211,-0.543,0.206,-0.208,-0.502,0.047,-0.355,-0.455,-0.211,-0.251,0.228,0.497,-0.218,-0.037,-0.05,0.115,-0.296,0.053,-0.158,0.477,0.083,-0.105,-0.051,-0.246,-0.271,-0.11,0.468,-0.028,0.033,0.289,-0.203,-0.331,-0.075,-0.211,-0.292,-0.068,-0.198,-0.035,-0.091,0.435,-0.189,0.266,0.184,0.199,0.257,-0.025,0.317,0.01,0.032,-0.15,0.035,0.463,0.161,0.1,-0.262,-0.528,0.206,0.184,0.422,0.341,0.018,0.199,0.068,-0.003,0.473,-0.103,0.018,-0.005,0.015,-0.359,-0.355,-0.035,-0.121,-0.088,0.181,-0.156,-0.478,0.126,-0.316,0.13,-0.357,-0.148,0.055,-0.103,-0.336,0.11,-0.274,0.289,-0.128,0.045,0.319,-0.465,0.166,-0.121,-0.342,0.081,-0.209,-0.088,-0.055,-0.081,-0.188,-0.47,0.141,0.173,0.425,-0.209,-0.291,0.033,0.04,-0.198,0.457,-0.023,0.037,-0.382,-0.166,-0.101,-0.241,-0.108,-0.259,-0.598,0.233,-0.063,0.478,0.14,-0.369,0.336,-0.002,0.467,0.191,0.076,0.314,0.118,-0.314,-0.146,0.346,-0.115,-0.296,0.332,-0.163,0.556,0.226,-0.148,-0.354,0.146,0.337,-0.047,-0.01,-0.063,-0.022,0.329,0.038,0.193,-0.483,-0.337,0.022,-0.483,-0.153,-0.156,-0.375,0.045,-0.35,0.339,-0.085,-0.181,-0.453,-0.341,0.02,-0.289,-0.208,-0.169,0.39,0.05,0.051,-0.307,0.105,-0.131,-0.073,-0.372,0.314,0.05,-0.048,-0.141,-0.492,0.161,-0.407,0.086,-0.053,0.249,0.214,-0.306,-0.183,0.068,0.133,-0.09,0.204,-0.344,-0.013,-0.292,0.387,0.073,0.317,0.249,-0.243,-0.355,0.135,0.043,0.324,0.068,-0.01,-0.106,0.223,-0.223,-0.537,-0.047,-0.008,-0.319,-0.141,0.018,-0.355,-0.492,-0.005,-0.379,-0.168,-0.017,0.022,0.113,-0.306,0.055,-0.017,0.105,0.025,0.156,-0.385,-0.023,0.022,-0.485,0.108,-0.017,-0.346,0.342,-0.08,0.291,-0.133,0.015,0.003,0.331,0.008,-0.161,-0.319,-0.15,0.337,0.226,-0.45,-0.159,-0.09,0.276,-0.203,0.251,-0.64,-0.497,-0.219,-0.126,0.47,-0.231,-0.279,-0.442,-0.251,0.257,-0.442,0.405,0.163,0.41,-0.286,0.257,-0.229,-0.181,-0.093,-0.545,-0.239,-0.467,0.173,-0.08,0.017,-0.005,-0.068,-0.272,-0.425,-0.422,-0.183,0.249,0.414,0.169,-0.304,-0.281,-0.208,-0.194,-0.289,-0.601,-0.257,-0.35,-0.156,0.007,-0.07,0.389,0.301,0.497,-0.045,-0.131,-0.326,-0.126,-0.485,-0.1,0.241,-0.339,-0.159,0.306,0.113,-0.03,-0.085,0.261,0.095,0.566,0.219,-0.151,-0.085,0.326,0.075,0.126,0.037,0.061,-0.347,-0.483,-0.12,0.47,0.176,-0.297,0.153,0.339,-0.048,-0.156,0.37,-0.203,-0.294,0.46,-0.199,0.306,0.372,0.148,0.354,-0.274,0.404,0.071,-0.003,-0.457,0.178,0.083,0.005,-0.043,-0.028], DV_WEB_N = DV_WEB.length / 2;
  let dvBox = null, dvVid = null, dvOn = false, dvGL = null, dvU = null, dvHas = false, dvDiv = null, dvFall = false; const DV_W = 2048, DV_H = 932, DV_FPS = 60;
  if (INTRO_VID) {
    const hi = innerHeight * (devicePixelRatio || 1) > 1000;
    dvBox = document.createElement('canvas'); dvBox.id = 'intro-desk';
    dvBox.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;opacity:0;visibility:hidden';
    dvVid = document.createElement('video'); dvVid.muted = true; dvVid.playsInline = true; dvVid.setAttribute('playsinline', ''); dvVid.preload = 'auto';
    const introFile = () => { if (window.Chapters && Chapters.isOpen && Chapters.isOpen()) return setTimeout(introFile, 1000);   /* not while a visitor watches the chapters: its 16 MB slowed their films (Dec 24) */
      dvVid.src = hi ? 'preview/space-img/intro-desk-4k.mp4?v=1' : 'preview/space-img/intro-desk.mp4?v=1'; }; Site.later(introFile);
    dvVid.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
    document.body.appendChild(dvVid); { const st0 = document.getElementById('stage'); st0.parentNode.insertBefore(dvBox, st0); }   /* starts UNDER the particle layer: the sEEnik explosion plays in front of the plate */
    dvDiv = document.createElement('div'); dvDiv.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);overflow:hidden;pointer-events:none;background:#000;display:none'; { const st0 = document.getElementById('stage'); st0.parentNode.insertBefore(dvDiv, st0); }
    dvGL = dvBox.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false });
    if (dvGL) { const g = dvGL, sh = (t, src) => { const o = g.createShader(t); g.shaderSource(o, src); g.compileShader(o); return o; };
      const pr = g.createProgram(); g.attachShader(pr, sh(g.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }'));
      g.attachShader(pr, sh(g.FRAGMENT_SHADER, `precision highp float; uniform sampler2D tex; uniform vec2 uRes, uVid, uBox; uniform float uRad, uInsT, uInsB, uOp, uDpr, uHas;
        void main(){ vec2 p = gl_FragCoord.xy - uRes * 0.5;
          vec2 q = abs(p) - (uBox - uRad); float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - uRad;
          float ins = (uInsT > 0. ? clamp(0.5 - (p.y - (uBox.y - uInsT)), 0., 1.) : 1.) * (uInsB > 0. ? clamp(0.5 + (p.y + uBox.y - uInsB), 0., 1.) : 1.);
          float a = clamp(0.5 - d, 0., 1.) * ins, ring = (clamp(d + 0.5, 0., 1.) - clamp(d - uDpr + 0.5, 0., 1.)) * uOp * ins;
          vec2 uv = vec2(p.x / uVid.x + 0.5, 0.5 - p.y / uVid.y);
          vec3 c = (uHas > 0.5 && uv.x >= 0. && uv.x <= 1. && uv.y >= 0. && uv.y <= 1.) ? texture2D(tex, uv).rgb : vec3(0.);
          gl_FragColor = vec4(c * a + vec3(ring) * (1. - a), a + ring * (1. - a)); }`));
      g.linkProgram(pr); g.useProgram(pr);
      const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
      const loc = g.getAttribLocation(pr, 'p'); g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);
      const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t);
      [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T].forEach(w => g.texParameteri(g.TEXTURE_2D, w, g.CLAMP_TO_EDGE));
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
      dvU = {}; ['uRes', 'uVid', 'uBox', 'uRad', 'uInsT', 'uInsB', 'uOp', 'uDpr', 'uHas'].forEach(n => { dvU[n] = g.getUniformLocation(pr, n); }); }
    const sc = document.createElement('script'); sc.src = 'preview/space-img/intro-desk-data.js?v=1'; document.head.appendChild(sc);
  }
  let dvSndHome = null, dvSndBox = null;
  if (INTRO_VID) { const st2 = document.createElement('style'); st2.textContent = 'body.intro-desk-on #playbar,body.intro-desk-on #frame{display:none!important}#dv-snd{position:fixed;top:18px;right:160px;z-index:12}#dv-snd .sndwrap{position:relative;transform:none;right:auto;top:auto;display:flex;align-items:center}#dv-snd .vol{position:absolute;right:calc(100% + 10px);top:50%;transform:translateY(-50%);width:0;opacity:0;overflow:hidden;transition:width .3s,opacity .3s;display:flex;align-items:center}#dv-snd .vol input{width:80px;accent-color:#f2f4f7}@media (hover:hover){#dv-snd .sndwrap:hover .vol{width:84px;opacity:1}}'; document.head.appendChild(st2); }
  function introGoDesk() {
    { const sw = document.querySelector('#playbar .sndwrap'); if (sw) { dvSndHome = sw.parentNode; dvSndBox = document.createElement('div'); dvSndBox.id = 'dv-snd'; dvSndBox.appendChild(sw); document.body.appendChild(dvSndBox); } }
    document.body.classList.add('intro-desk-on');
    startReveal(); introActive = true; dvOn = true; document.getElementById('skip-intro').hidden = false; dvHas = false;
    try { dvVid.currentTime = 0; const pr = dvVid.play(); if (pr) pr.catch(() => {}); } catch (e) {}
    dvBox.style.visibility = 'visible'; dvBox.style.transition = 'opacity .6s ease'; dvBox.style.opacity = 1; }
  function introDeskStop() {
    if (!dvOn) return; dvOn = false; introActive = false; dvBox.style.zIndex = ''; if (dvDiv) dvDiv.style.zIndex = ''; document.body.classList.remove('intro-desk-on');
    if (dvSndBox && dvSndHome) { dvSndHome.insertBefore(dvSndBox.firstChild, dvSndHome.firstChild); dvSndBox.remove(); dvSndBox = null; }
    dvBox.style.transition = 'none'; dvBox.style.opacity = 0; dvBox.style.visibility = 'hidden'; try { dvVid.pause(); } catch (e) {} if (dvDiv) dvDiv.style.display = 'none'; if (typeof wordGroup !== 'undefined' && wordGroup) wordGroup.visible = true; }
  function introDeskHome() {   /* the last beat: the real three circles and strip clusters take over exactly where the video left them */
    if (!dvOn || phase === 'menu') return;
    const D = window.INTRO_DESK, P = D && D.plan;
    const keepPause = music.pause; music.pause = function () {}; window.__noChord = true;
    try { frameEl.classList.remove('show'); finishMusic(); endT = 200; endVis = 1; openMenu(); startField(); } finally { music.pause = keepPause; setTimeout(() => { window.__noChord = false; }, 400); }
    if (P) { PFN = P.n; fieldL = P.L; fieldBox = { hw: P.hw, top: P.top, bot: P.bot };
      for (let i = 0; i < PFN; i++) { ePts[i].set(P.world[i][0], P.world[i][1], 0.3); const a = Math.random() * Math.PI * 2, sp = 0.004 + Math.random() * 0.01; eVel[i].set(Math.cos(a) * sp * 0.5, Math.sin(a) * sp * 0.5, 0); } }
    menuRings.forEach(m => { m.spin = 0; m.g.position.copy(m.home); m.g.rotation.set(0, 0, 0); m.g.updateMatrixWorld(); m.vis = 1;
      for (let i = 0; i < m.n; i++) { const s0 = m.spec[i], a = s0.a; m.pts[i].set(Math.cos(a) * s0.r, Math.sin(a) * s0.r, s0.z); m.vel[i].set(0, 0, 0); } });
    introDeskStop(); }
  (function introDeskTick() { requestAnimationFrame(introDeskTick); if (!dvOn) return; const ct = music.currentTime || 0;
    { const up = (music.currentTime || 0) < 0.57 ? '' : '4'; if (dvBox.style.zIndex !== up) { dvBox.style.zIndex = up; if (dvDiv) dvDiv.style.zIndex = up; } }   /* Nov 1: the explosion plays in front of the plate; once its dust is gone the picture sits on top again */
    if (music.paused && !dvVid.paused) dvVid.pause(); else if (!music.paused && dvVid.paused) { const pr = dvVid.play(); if (pr) pr.catch(() => {}); }
    dvVid.playbackRate = music.playbackRate || 1;
    if (Math.abs(dvVid.currentTime - ct) > 0.15) { try { dvVid.currentTime = ct; } catch (e) {} }
    const D = window.INTRO_DESK; if (D) {
      const k = Math.max(innerHeight / DV_H, innerWidth / DV_W), vt = dvVid.currentTime || 0, g = D.frames[Math.max(0, Math.min(D.frames.length - 1, Math.round(vt * DV_FPS)))];
      const mb = vt >= D.screenFrom ? 'screen' : 'normal'; if (dvBox.style.mixBlendMode !== mb) dvBox.style.mixBlendMode = mb;   /* the end grid and particles glow over the real space, as live */
      if (dvGL) { const gl = dvGL, dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr), s = k * dpr;
        if (dvBox.width !== W || dvBox.height !== H) { dvBox.width = W; dvBox.height = H; }
        gl.viewport(0, 0, W, H);
        if (dvVid.readyState >= 2 && !dvFall) { try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, dvVid); dvHas = true; } catch (e) { dvFall = true; } }
        gl.uniform2f(dvU.uRes, W, H); gl.uniform2f(dvU.uVid, DV_W * s, DV_H * s); gl.uniform2f(dvU.uBox, g[0] * s / 2, g[0] * s / 2);
        gl.uniform1f(dvU.uRad, Math.min(g[1], g[0] / 2) * s); gl.uniform1f(dvU.uInsT, g[2] * s); gl.uniform1f(dvU.uInsB, g[3] * s);
        gl.uniform1f(dvU.uOp, g[4]); gl.uniform1f(dvU.uDpr, dpr); gl.uniform1f(dvU.uHas, dvHas ? 1 : 0);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (!dvFall) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      if (!dvGL) dvFall = true;
      if (dvFall) { if (dvVid.parentNode !== dvDiv) { dvDiv.appendChild(dvVid); dvVid.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:none;display:block'; }
        dvDiv.style.display = dvBox.style.visibility === 'hidden' ? 'none' : 'block'; dvDiv.style.opacity = dvBox.style.opacity;
        dvVid.style.width = DV_W * k + 'px'; dvVid.style.height = DV_H * k + 'px';
        dvDiv.style.width = g[0] * k + 'px'; dvDiv.style.height = g[0] * k + 'px'; dvDiv.style.borderRadius = g[1] * k + 'px';
        dvDiv.style.clipPath = (g[2] || g[3]) ? `inset(${g[2] * k}px 0 ${g[3] * k}px 0)` : '';
        dvDiv.style.boxShadow = g[4] > 0 ? `0 0 0 1px rgba(255,255,255,${g[4]})` : 'none'; dvDiv.style.mixBlendMode = mb; }
    }
    frameEl.classList.remove('show');
    if (ct >= 18.84) introDeskHome(); })();
  function introDeskSkip(e) { if (!dvOn) return; e.stopImmediatePropagation(); e.preventDefault();
    frameEl.classList.remove('show'); finishMusic(); endT = 200; endVis = 1; openMenu(); startField(); introDeskStop(); }
  function introGo() { if (!INTRO_ON && phase === 'idle' && introPhoneVid) { introGoPhone(); return; } if (INTRO_VID && phase === 'idle') { introGoDesk(); return; } document.getElementById('skip-intro').click(); }
  function introStop() { introActive = false; }
  (function introTick() { requestAnimationFrame(introTick); if (!introActive) return; const ct = music.currentTime || 0;
    if (ct >= 20.1 && phase !== 'menu') { document.getElementById('skip-intro').click(); introStop(); } })();   /* fallback only: normally the hand-off below happens first */
  /* Oct 31: phone Skip intro during the intro goes straight to the three circles (never the old Begin wall) */
  function introPhoneSkip(e) { if (!introPhoneOn) return; e.stopImmediatePropagation(); e.preventDefault();
    frameEl.classList.remove('show'); finishMusic(); endT = 200; endVis = 1; openMenu(); startField(); introPhoneStop(false); pvArmRelease(); }
  skipIntro.addEventListener('click', introPhoneSkip, true);
  skipIntro.addEventListener('click', introDeskSkip, true); skipBtn.addEventListener('click', introDeskSkip, true);
  skipIntro.addEventListener('click', () => introPhoneStop(false), true);
  skipBtn.addEventListener('click', () => introPhoneStop(false), true);
  skipIntro.addEventListener('click', () => { if (introActive) introStop(); });
  skipBtn.addEventListener('click', () => { if (introActive) introStop(); });
  (function skipShow() { requestAnimationFrame(skipShow); const want = INTRO_ON && !document.body.classList.contains('artist-on') && (phase === 'idle' || phase === 'burst' || phase === 'dance' || phase === 'end');
    if (skipIntro.hidden === want) skipIntro.hidden = !want; })();

  // ======== Menu: three force-field rings — The Studio · The Artist · The Mirror ========
  const menuRings = [], subRings = [];
  const MENU = [['The Studio', 'studio'], ['The Mirror', 'mirror'], ['The Artist', 'artist']];
  const HEADINGS = [['Film Work', 'film'], ['Video Clips', 'clips'], ['Digital Media', 'social'], ['Photography', 'photo'], ['Art', 'art'], ['Experience', 'resume']];
  const fieldsNow = [];   // every active force field this frame: { x, y, z, r } in world space
  function makeMenuRing(label, key, idx, scale = 1) {
    const g = new THREE.Group(); scene.add(g); g.visible = false;
    const R = RING_R * 1.15 * scale * (innerWidth <= 760 ? 1.7 : 1);   // phone: bigger circles, so the words sit comfortably inside
    const n = 1900, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), pts = [], vel = [], spec = [];
    let seed = 1234 + idx * 7919 + (scale !== 1 ? 99991 : 0); const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;   /* Nov 1: seeded, the desktop intro video lands on these exact dots */
    for (let i = 0; i < n; i++) {
      pts.push(new THREE.Vector3()); vel.push(new THREE.Vector3());
      const outer = rnd() < 0.22;
      spec.push({ a: rnd() * Math.PI * 2, r: R * (0.9 + Math.pow(rnd(), 2) * (outer ? 0.45 : 0.14)),
        z: (rnd() - 0.5) * 0.04, sp: 0.55 + rnd() * 0.9, b: outer ? 0.55 : 1.05 + rnd() * 0.45, k: 0.02 + rnd() * 0.05 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.022, map: crispTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(R * 0.9, 64), new THREE.MeshBasicMaterial({ color: 0x000000, depthWrite: true, fog: false }));
    disc.position.z = -0.03; g.add(disc);
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'menu-ring'; btn.textContent = label; if (/^The /.test(label) && ['studio', 'mirror', 'artist'].includes(key)) btn.innerHTML = `<span class="mr-the">The</span> <span class="mr-word">${label.slice(4)}</span>`; btn.hidden = true; btn.dataset.key = key;
    btn.addEventListener('pointerdown', e => e.stopPropagation());
    btn.addEventListener('click', e => {
      e.stopPropagation(); btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); playChord();
      if (phase === 'menu') { if (key === 'artist') openArtist(); else openPage(key); }
    });
    document.body.appendChild(btn);
    return { g, n, pos, col, pts, vel, spec, geo, disc, btn, idx, R, home: new THREE.Vector3(), vis: 0, t: 0, spin: Math.random() * 6, hover: 0, morph: 0, text: null, fade: 1 };
  }
  MENU.forEach(([l, k], i) => menuRings.push(makeMenuRing(l, k, i)));
  HEADINGS.forEach(([l, k], i) => subRings.push(makeMenuRing(l, k, i, 0.92)));
  function viewAt(z) {
    const dist = camera.position.z - z, visH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(22.5));
    return { visH, visW: visH * camera.aspect, yAtPx: px => (0.5 - px / innerHeight) * visH };
  }
  function layoutMenu() {
    const { visH, visW } = viewAt(RING_Z);
    const across = camera.aspect >= 0.9;
    const gap = across ? Math.min(visW * 0.27, 1.25) : innerWidth <= 760 ? Math.min(visH * 0.3, 1.2) : Math.min(visH * 0.24, 1.0);
    menuRings.forEach((m, i) => { const o = (i - 1) * gap; m.home.set(across ? o : 0, across ? 0 : -o, RING_Z); });
  }
  function openMenu() {
    phase = 'menu'; phaseT = 0; document.getElementById('replay').hidden = true;
    layoutMenu();
    // the Begin circle divides: The Artist stays as the circle, The Studio and The Mirror are born out of it
    const from = budPos.clone();
    budState = 'hidden'; budGroup.visible = false; budHit.hidden = true; ringLabel.classList.remove('show'); ringScreen.r = 0;
    menuRings.forEach(m => {
      m.g.visible = true; m.t = 0; m.vis = m.idx === 1 ? 1 : 0.3; m.morph = 0; m.fade = 1;
      m.g.position.copy(from);
      for (let i = 0; i < m.n; i++) {
        const s0 = m.spec[i];
        m.pts[i].set(Math.cos(s0.a) * s0.r, Math.sin(s0.a) * s0.r, s0.z); m.vel[i].set(0, 0, 0);
      }
    });
    playChord();
  }

  // ======== The Artist page ========
  const artistHead = document.getElementById('artist-head');
  let artistBand = null;   // [topPx, botPx] while the Artist page is open
  function nameTargets(m) {
    // the name, in the same face as the corner wordmark, sampled into points for the ring to morph into
    const c = document.createElement('canvas'); c.width = 1500; c.height = 170;
    const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#fff'; g.font = '400 120px "Italiana", "Didot", Georgia, serif'; g.textBaseline = 'middle';
    const word = 'SANDY HEIDEBRECHT', sp = 22;
    let w = 0; for (const ch of word) w += g.measureText(ch).width + sp; w -= sp;
    let x = (c.width - w) / 2;
    for (const ch of word) { g.fillText(ch, x, 92); x += g.measureText(ch).width + sp; }
    const d = g.getImageData(0, 0, c.width, c.height).data, out = [];
    const { visW } = viewAt(RING_Z), worldW = Math.min(visW * 0.62, 4.2), sc = worldW / w;
    for (let y = 0; y < c.height; y += 2) for (let xx = 0; xx < c.width; xx += 2) if (d[(y * c.width + xx) * 4] > 128) out.push([(xx - c.width / 2) * sc, (85 - y) * sc]);
    return out;
  }
  function updateRing(m, dt, now) {
    if (!m.g.visible) return;
    m.t += dt; m.spin += dt * 0.014;
    m.vis = Math.min(1, m.vis + 0.025 * dt);
    const toward = m.text ? 0.05 : 0.03;
    m.g.position.lerp(tmp.copy(m.home).add(tmp2.set(0, m.text ? 0 : Math.sin(now * 0.0009 + m.idx * 2) * 0.03, 0)), Math.min(1, toward * dt));
    if (m.text) {
      const arrived = m.g.position.distanceTo(m.home) < 0.08;
      if (arrived) m.morph = Math.min(1, m.morph + 0.02 * dt);
      m.g.rotation.set(0, 0, 0);
    } else m.g.rotation.set(Math.sin(now * 0.0008 + m.idx) * 0.1, Math.sin(now * 0.0011 + m.idx) * 0.18, 0);
    m.g.updateMatrixWorld();
    const me = m.morph * m.morph * (3 - 2 * m.morph);
    for (let i = 0; i < m.n; i++) {
      const p = m.pts[i], v = m.vel[i], s = m.spec[i];
      const a = s.a + m.spin * s.sp, rr = s.r * (1 + m.hover * 0.06);
      let tx = Math.cos(a) * rr, ty = Math.sin(a) * rr;
      if (me > 0 && m.text) { const q = m.text[i % m.text.length]; tx += (q[0] - tx) * me; ty += (q[1] - ty) * me; }
      if (!m.burst) { v.x += (tx - p.x) * 0.14 * dt; v.y += (ty - p.y) * 0.14 * dt; v.z += (s.z - p.z) * 0.14 * dt; }
      v.multiplyScalar(Math.pow(m.burst ? 0.97 : 0.86, dt)); p.addScaledVector(v, dt);
      const o = i * 3; m.pos[o] = p.x; m.pos[o + 1] = p.y; m.pos[o + 2] = p.z;
      // once the name has formed, the points settle into a faint shimmer behind the crisp lettering
      const settle = m.text ? 1 - Math.max(0, (m.morph - 0.6) / 0.4) * 0.8 : 1;
      const b = s.b * m.vis * settle * (0.8 + 0.2 * Math.sin(now * 0.004 + i)) * (1 + m.hover * 0.4);
      m.col[o] = b; m.col[o + 1] = b * 0.98; m.col[o + 2] = b * 0.95;
    }
    m.geo.attributes.position.needsUpdate = true; m.geo.attributes.color.needsUpdate = true;
    if (m.burst) m.bf = (m.bf == null ? 1 : m.bf) * Math.pow(0.8, dt); else m.bf = 1;   /* Oct 26: when a ring bursts, its black disc and its force field go with it: no shadows left behind */
    const mg = (m.text ? Math.max(0, 1 - me * 2) : Math.min(1, m.vis)) * m.bf;
    m.disc.visible = mg > 0.02; m.disc.scale.setScalar(Math.max(0.01, mg));
    tmp.copy(m.g.position).project(camera);
    tmp2.copy(m.g.position).add(new THREE.Vector3(m.R, 0, 0)).project(camera);
    const sx = (tmp.x + 1) / 2 * innerWidth, sy = (1 - tmp.y) / 2 * innerHeight;
    const rpx = Math.max(26, Math.abs(tmp2.x - tmp.x) / 2 * innerWidth);
    if (m.btn.querySelector('.mr-word')) { m.btn.style.left = '0px'; m.btn.style.top = '0px'; { const tx = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0)`; if (m.btn.style.transform !== tx) m.btn.style.transform = tx; } }   // the label is drawn once as its own layer and slid with its circle, so it follows exactly and never re-draws or flickers
    else { m.btn.style.left = sx + 'px'; m.btn.style.top = sy + 'px'; }
    m.btn.style.width = m.btn.style.height = (rpx * 1.9) + 'px';
    { const w = m.btn.querySelector('.mr-word');
      if (!w) m.btn.style.fontSize = Math.max(8, Math.min(rpx * 0.15, rpx * 1.45 / (0.84 * m.btn.textContent.length))) + 'px';   // long labels stay inside the ring
      else {   // The Studio · The Mirror · The Artist: sized once from the ring's full size, so the letters never shake while the ring breathes
        const K = innerWidth + 'x' + innerHeight, R = (window._mrR && window._mrR.k === K) ? window._mrR : (window._mrR = { k: K, r: 0 });
        if (m.vis > .95) R.r = Math.max(R.r, Math.round(rpx)); const rr = R.r || Math.round(rpx);
        const fT = Math.max(8, Math.round(rr * 0.15)) + 'px', fW = Math.max(10, Math.round(rr * 1.05 / (0.84 * 6))) + 'px';
        if (m.btn.style.fontSize !== fT) m.btn.style.fontSize = fT; if (w.style.fontSize !== fW) w.style.fontSize = fW;
        const half = Math.round(rr * .95), box = half * 2 + 'px'; if (m.btn.style.width !== box) { m.btn.style.width = m.btn.style.height = box; m.btn.style.setProperty('--h', half + 'px'); } } }   // a fixed box too, so the words sit still
    if (!m.text) m.btn.hidden = m.vis < 0.5;
    m.sx = sx; m.sy = sy; m.sr = m.text ? rpx * 0.95 * mg : rpx * 0.95 * m.vis;
    const over = mouse.active && Math.hypot(mouse.px - sx, mouse.py - sy) < rpx;
    m.hover += ((over && !m.text ? 1 : 0) - m.hover) * Math.min(1, 0.12 * dt);
    if (!m.text || mg > 0.05) fieldsNow.push({ x: m.g.position.x, y: m.g.position.y, z: m.g.position.z, r: m.R * (m.text ? mg : m.vis * m.bf) });
    if (m.text) {
      artistHead.style.left = sx + 'px'; artistHead.style.top = sy + 'px';
      artistHead.classList.toggle('show', m.morph > 0.7);
    }
  }
  function updateMenu(dt, now) {
    menuRings.forEach(m => updateRing(m, dt, now));
    subRings.forEach(m => updateRing(m, dt, now));
  }
  function closeMenu() {
    menuRings.concat(subRings).forEach(m => { m.g.visible = false; m.btn.hidden = true; m.vis = 0; m.sr = 0; m.text = null; m.morph = 0; });
    artistHead.classList.remove('show'); artistBand = null;
  }
  function insideAnyRing(x, y) {
    if (ringScreen.r > 0 && Math.hypot(x - ringScreen.x, y - ringScreen.y) < ringScreen.r) return true;
    for (const m of menuRings) if (m.sr > 0 && Math.hypot(x - m.sx, y - m.sy) < m.sr) return true;
    for (const m of subRings) if (m.sr > 0 && Math.hypot(x - m.sx, y - m.sy) < m.sr) return true;
    return false;
  }

  // ======== Around Begin: a dodecahedron made of points and lines ========
  // ======== After Begin: a particles.js-style field that flows around the menu rings ========
  const endGroup = new THREE.Group(); scene.add(endGroup); endGroup.visible = false;
  const curWorld = new THREE.Vector3();
  // dodecahedron edges, traced with points
  const dodeca = (() => {
    const g = new THREE.DodecahedronGeometry(1, 0), p = g.attributes.position, key = new Map(), vs = [], es = new Set();
    for (let i = 0; i < p.count; i += 3) {
      const tri = [];
      for (let j = 0; j < 3; j++) {
        const k = p.getX(i + j).toFixed(3) + ',' + p.getY(i + j).toFixed(3) + ',' + p.getZ(i + j).toFixed(3);
        if (!key.has(k)) { key.set(k, vs.length); vs.push(new THREE.Vector3(p.getX(i + j), p.getY(i + j), p.getZ(i + j))); }
        tri.push(key.get(k));
      }
      [[0, 1], [1, 2], [2, 0]].forEach(([a, b]) => { const x = tri[a], y = tri[b]; es.add(x < y ? x + '-' + y : y + '-' + x); });
    }
    // keep only true pentagon edges (the shortest ones), not the triangulation diagonals
    const list = [...es].map(e => e.split('-').map(Number)), lens = list.map(([a, b]) => vs[a].distanceTo(vs[b]));
    const minL = Math.min(...lens);
    return { vs, edges: list.filter((e, i) => lens[i] < minL * 1.05) };
  })();
  const SUB = 7;
  const sHome = [];   // unit positions of every point on the solid
  const sLinks = [];
  dodeca.edges.forEach(([a, b]) => {
    let prev = -1;
    for (let k = 0; k <= SUB; k++) {
      const idx = sHome.length;
      sHome.push(dodeca.vs[a].clone().lerp(dodeca.vs[b], k / SUB));
      if (prev >= 0) sLinks.push([prev, idx]);
      prev = idx;
    }
  });
  // the wall: a triangulated lattice filling the band between the top and bottom lines
  // the wall fills the square: 9 rows of equal-sided triangles (8 row gaps tall, 7 columns wide fits a square)
  const WROWS = 6, WCOLS = 6;   // the lattice runs past the sides and is pinned to the square's border
  const SN = WCOLS * WROWS;
  const wallLinks = [];
  for (let r = 0; r < WROWS; r++) for (let c = 0; c < WCOLS; c++) {
    const i = r * WCOLS + c;
    if (c + 1 < WCOLS) wallLinks.push([i, i + 1]);
    if (r + 1 < WROWS) {
      wallLinks.push([i, i + WCOLS]);
      const dc = r % 2 ? 1 : -1;            // the diagonal that makes triangles (alternates row to row)
      if (c + dc >= 0 && c + dc < WCOLS) wallLinks.push([i, i + WCOLS + dc]);
    }
  }
  const PFN_MAX = 260;
  let PFN = 90, fieldL = 1, fieldBox = { hw: 4, top: 1, bot: -1 };   // set when the field starts, so its triangles match the wall's size
  const ALL = Math.max(SN, PFN_MAX);
  const ePos = new Float32Array(ALL * 3), eCol = new Float32Array(ALL * 3);
  const ePts = [], eVel = [];
  for (let i = 0; i < ALL; i++) { ePts.push(new THREE.Vector3()); eVel.push(new THREE.Vector3()); }
  const eHand = new Uint8Array(ALL);   // field points handed to The Mirror page: hidden here, carried on by its triangles
  let mirHand = null;                   // { pts: [{x, y}] screen px, links: [[a, b, length / link distance]], t0 } — picked up by mirTri()
  const eGeo = new THREE.BufferGeometry();
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  eGeo.setAttribute('color', new THREE.BufferAttribute(eCol, 3));
  const domePointMat = new THREE.PointsMaterial({ size: 0.11, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });   // same as the dome
  endGroup.add(new THREE.Points(eGeo, domePointMat));
  const MAXL = 6000;
  const elPos = new Float32Array(MAXL * 6), elCol = new Float32Array(MAXL * 6);
  const elGeo = new THREE.BufferGeometry();
  elGeo.setAttribute('position', new THREE.BufferAttribute(elPos, 3));
  elGeo.setAttribute('color', new THREE.BufferAttribute(elCol, 3));
  endGroup.add(new THREE.LineSegments(elGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending })));   // same as the dome
  let endMode = 'off', endT = 0, endVis = 0, solidSpin = 0;
  const eFade = new Float32Array(Math.max(4000, 400)).fill(1);
  const rq = new THREE.Quaternion(), axis = new THREE.Vector3(0.35, 1, 0.15).normalize();
  function startTorus() {   // (name kept) the end shape appears: points gather out of the sand into the dodecahedron
    endMode = 'solid'; endT = 0; endVis = 0; endGroup.visible = true;
    for (let i = 0; i < SN; i++) { const j = (Math.random() * WN) | 0; ePts[i].copy(WP[j]); eVel[i].set(0, 0, 0); }
  }
  function stopTorus() { endMode = 'off'; endGroup.visible = false; document.body.classList.remove('menu-on', 'space-band'); }
  const bandTop = document.getElementById('band-top'), bandBot = document.getElementById('band-bot');
  // the band hugs the three circles: a little over three ring-heights tall, centred on them
  function bandPx() {
    if (artistBand) return artistBand;
    const mid = innerHeight / 2, headerBottom = (document.querySelector('.top').getBoundingClientRect().bottom || 100) + 16;
    let half = Math.min(mid - headerBottom, Math.max(140, innerHeight * 0.21));
    if (camera.aspect < 0.9 && menuRings.length) {   // phone: the circles stack, so the band opens tall enough to hold all three
      const { visH } = viewAt(RING_Z), gap = Math.min(visH * 0.24, 1.0), R = menuRings[0].R || 0.3;
      const need = (gap + R * 1.3) / visH * innerHeight + 14;
      half = Math.max(half, Math.min(need, mid - headerBottom + 30));
    }
    return [mid - half, mid + half];
  }
  function startField() {   // Begin was clicked: the square opens into the top + bottom lines, the wall breaks into the field
    endMode = 'field'; endT = 0; eHand.fill(0);
    const [topPx, botPx] = bandPx();
    {   // same triangle size as the wall: link distance and spacing come from the wall's edge length
      const dist = camera.position.z - 0.3, visH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(22.5)), visW = visH * camera.aspect;
      const e = frameSize / (WROWS - 1), bandH = (botPx - topPx) / innerHeight * visH, bandW = visW * 0.96;
      fieldL = e * 1.3;
      PFN = Math.max(20, Math.min(PFN_MAX, Math.round(bandW * bandH * 2 / (Math.sqrt(3) * e * e) * 2.2)));
      fieldBox = { hw: bandW / 2, top: (0.5 - topPx / innerHeight) * visH, bot: (0.5 - botPx / innerHeight) * visH };
    }
    frameEl.classList.add('to-band');
    frameEl.style.width = (innerWidth - 48) + 'px'; frameEl.style.height = (botPx - topPx) + 'px';
    frameEl.style.top = ((topPx + botPx) / 2) + 'px';
    for (let i = 0; i < PFN; i++) {
      // spread evenly through the band (the wall's points scatter outward into place)
      tmp.set((Math.random() * 2 - 1) * fieldBox.hw, fieldBox.bot + Math.random() * (fieldBox.top - fieldBox.bot), 0.3);
      if (i >= SN) ePts[i].copy(tmp); else { eVel[i].set((tmp.x - ePts[i].x) * 0.03, (tmp.y - ePts[i].y) * 0.03, 0); continue; }
      const a = Math.random() * Math.PI * 2, sp = 0.004 + Math.random() * 0.01;
      eVel[i].set(Math.cos(a) * sp * 0.5, Math.sin(a) * sp * 0.5, 0);
    }
  }
  function pushFromRings(p, v, dt, strength) {
    for (const fl of fieldsNow) {
      const dep = (camera.position.z - p.z) / (camera.position.z - fl.z);
      const dx = p.x - fl.x * dep, dy = p.y - fl.y * dep, d = Math.hypot(dx, dy), rr = fl.r * dep * 1.15;
      if (d < rr * 1.6) {
        if (d < rr) {   // nothing gets through: put it back on the edge and send it round
          p.x = fl.x * dep + dx / (d + 1e-4) * rr; p.y = fl.y * dep + dy / (d + 1e-4) * rr;
          const nx = dx / (d + 1e-4), ny = dy / (d + 1e-4), vn = v.x * nx + v.y * ny;
          if (vn < 0) { v.x -= 1.6 * vn * nx; v.y -= 1.6 * vn * ny; }
        } else {
          const f = Math.pow(1 - d / (rr * 1.6), 2) * strength * dt;
          v.x += dx / (d + 1e-4) * f; v.y += dy / (d + 1e-4) * f;
        }
      }
    }
  }
  function updateTorus(dt, now) {   // (name kept) runs the end shape and the menu field
    if (endMode === 'off') return;
    endT += dt; endVis = Math.min(1, endVis + 0.02 * dt);
    if (phase === 'menu' && endMode === 'solid') startField();
    if (mouse.active) { const o = ray.ray.origin, d = ray.ray.direction, tz = (0.3 - o.z) / d.z; curWorld.set(o.x + d.x * tz, o.y + d.y * tz, 0.3); }
    const dist = camera.position.z - 0.3, visH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(22.5)), visW = visH * camera.aspect;
    let count = 0, nLines = 0;
    if (endMode === 'solid') {
      count = SN;
      const half = frameSize / 2, yTop = half, yBot = -half;   // exactly the square
      const gather = Math.min(1, endT / 100), kk = 0.01 + gather * 0.05, t = now / 1000;
      for (let i = 0; i < SN; i++) {
        const p = ePts[i], v = eVel[i], r = (i / WCOLS) | 0, c = i % WCOLS;
        // lattice position, gently pulsing like a breathing membrane
        const dyL = (yTop - yBot) / (WROWS - 1), dxL = dyL * 2 / Math.sqrt(3), x0 = -((WCOLS - 0.5) * dxL) / 2;
        const gx = x0 + (c + (r % 2 ? 0.5 : 0)) * dxL, gy = yTop - r * dyL;
        // like sand pushed against the plate's edge: outer points are pinned to the square's border
        const onEdge = r === 0 || r === WROWS - 1 || gx <= -half || gx >= half;
        const cx = Math.max(-half, Math.min(half, gx));
        const pulse = onEdge ? 0 : Math.sin(t * 1.4 - Math.hypot(gx, gy) * 1.6);
        tmp.set(onEdge ? cx : gx + Math.sin(t * 0.7 + r) * 0.03, onEdge ? gy : gy + Math.cos(t * 0.6 + c) * 0.03, 0.3 + pulse * 0.12);
        if (mouse.active) {   // the solid reacts to the cursor like the sphere does
          const dx = p.x - curWorld.x, dy = p.y - curWorld.y, d = Math.hypot(dx, dy), reach = 0.55;
          if (d < reach) { const f = Math.pow(1 - d / reach, 2) * (0.01 + mouse.speed * 0.06) * dt; v.x += dx / (d + 1e-4) * f; v.y += dy / (d + 1e-4) * f; v.z += f * (Math.random() - 0.4); }
        }
        pushFromRings(p, v, dt, 0.008);
        v.x += (tmp.x - p.x) * kk * dt; v.y += (tmp.y - p.y) * kk * dt; v.z += (tmp.z - p.z) * kk * dt;
        v.multiplyScalar(Math.pow(0.88, dt)); p.addScaledVector(v, dt);
        if (gather > 0.9) { p.x = Math.max(-half, Math.min(half, p.x)); p.y = Math.max(-half, Math.min(half, p.y)); }
        if (onEdge && gather > 0.9) { p.x += (tmp.x - p.x) * 0.3; p.y += (tmp.y - p.y) * 0.3; p.z += (0.3 - p.z) * 0.3; }
      }
      for (const [a, b] of wallLinks) {
        const o = nLines * 6, pa = ePts[a], pb = ePts[b];
        elPos[o] = pa.x; elPos[o + 1] = pa.y; elPos[o + 2] = pa.z; elPos[o + 3] = pb.x; elPos[o + 4] = pb.y; elPos[o + 5] = pb.z;
        const len = pa.distanceTo(pb), stretch = Math.max(0, Math.min(1, 1.6 - len * 2.4 * (0.37 / (frameSize / 8))));
        const c = 0.72 * (0.4 + stretch * 0.6) * endVis; elCol[o] = elCol[o + 3] = c * 0.94; elCol[o + 1] = elCol[o + 4] = c * 0.97; elCol[o + 2] = elCol[o + 5] = c;
        nLines++;
      }
    } else {
      // particles.js: points drift, link to near neighbours, slide away from the cursor and around the rings
      count = PFN;
      const hw = visW / 2 * 0.96;
      const [topPx, botPx] = bandPx();
      const yTop = (0.5 - topPx / innerHeight) * visH, yBot = (0.5 - botPx / innerHeight) * visH;
      bandTop.style.top = topPx + 'px'; bandBot.style.top = botPx + 'px'; document.body.classList.add('space-band');
      for (let i = 0; i < PFN; i++) {
        const p = ePts[i], v = eVel[i];
        if (mouse.active) {
          const dx = p.x - curWorld.x, dy = p.y - curWorld.y, d = Math.hypot(dx, dy), reach = 0.7;
          if (d < reach) { const f = Math.pow(1 - d / reach, 2) * 0.005 * dt; v.x += dx / (d + 1e-4) * f; v.y += dy / (d + 1e-4) * f; }
        }
        pushFromRings(p, v, dt, 0.004);
        const sp = Math.hypot(v.x, v.y), target = 0.0025;   // keep a calm, slow drift
        if (sp > 0) { const m = 1 + (target / sp - 1) * 0.02 * dt; v.x *= m; v.y *= m; }
        v.z = 0; p.z += (0.3 - p.z) * 0.05 * dt;
        p.addScaledVector(v, dt);
        if (p.x < -hw) { p.x = -hw; v.x = Math.abs(v.x); } if (p.x > hw) { p.x = hw; v.x = -Math.abs(v.x); }
        if (p.y < yBot) { p.y = yBot; v.y = Math.abs(v.y); } if (p.y > yTop) { p.y = yTop; v.y = -Math.abs(v.y); }
      }
      /* Nov 2: desktop — same points, fewer lines: once the intro has landed the link reach eases from 100% to 75% in under a second
         (about 574 lines down to about 370); the longest, faintest lines go first, nothing jumps. Phone unchanged */
      const lk = innerWidth > 760 ? 1 - 0.25 * (t => t * t * (3 - 2 * t))(Math.max(0, Math.min(1, (endT - 15) / 40))) : 1;
      const L = fieldL * lk;   // links match the wall's triangle size
      for (let i = 0; i < PFN && nLines < MAXL; i++) for (let j = i + 1; j < PFN && nLines < MAXL; j++) {
        if (eHand[i] || eHand[j]) continue;
        const a = ePts[i], b = ePts[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < L) {
          const o = nLines * 6, c = 0.72 * (0.4 + (1 - d / L) * 0.6) * Math.min(1, (1 - d / L) * 3) * endVis;   // dome brightness, soft only at the very end of a link
          elPos[o] = a.x; elPos[o + 1] = a.y; elPos[o + 2] = a.z; elPos[o + 3] = b.x; elPos[o + 4] = b.y; elPos[o + 5] = b.z;
          elCol[o] = elCol[o + 3] = c * 0.95; elCol[o + 1] = elCol[o + 4] = c * 0.97; elCol[o + 2] = elCol[o + 5] = c;
          nLines++;
        }
      }
      if (mouse.active) {   // particles.js "grab": faint lines reach toward the cursor
        for (let i = 0; i < PFN && nLines < MAXL; i++) {
          const a = ePts[i], d = Math.hypot(a.x - curWorld.x, a.y - curWorld.y);
          if (d < 1.1 && d > 0.7 && !eHand[i]) {
            const o = nLines * 6, c = (1 - d / 1.1) * 0.5;
            elPos[o] = a.x; elPos[o + 1] = a.y; elPos[o + 2] = a.z; elPos[o + 3] = curWorld.x; elPos[o + 4] = curWorld.y; elPos[o + 5] = 0.3;
            elCol[o] = elCol[o + 3] = c; elCol[o + 1] = elCol[o + 4] = c; elCol[o + 2] = elCol[o + 5] = c;
            nLines++;
          }
        }
      }
    }
    for (let i = 0; i < count; i++) {
      const o = i * 3, p = ePts[i]; ePos[o] = p.x; ePos[o + 1] = p.y; ePos[o + 2] = p.z;
      let edgeF = 1;
      // (the wall now connects to the border instead of fading)
      eFade[i] = edgeF;
      const b = eHand[i] ? 0 : 0.95 * endVis * edgeF; eCol[o] = b * 0.92; eCol[o + 1] = b * 0.96; eCol[o + 2] = b;   // same as the dome's points
    }
    eGeo.setDrawRange(0, count); elGeo.setDrawRange(0, nLines * 2);
    eGeo.attributes.position.needsUpdate = true; eGeo.attributes.color.needsUpdate = true;
    elGeo.attributes.position.needsUpdate = true; elGeo.attributes.color.needsUpdate = true;
  }

  // ======== The Artist page: The Artist lifts off its ring, flies to the top and becomes the name ========
  const AV = document.getElementById('artist-view'), avName = document.getElementById('av-name'), avRows = document.getElementById('av-rows');
  const AV_ROWS = [[['Film Work', 32], ['Digital Media', 190], ['Art & Photography', 210]]];
  const AV_IMGS = { 'Film Work': 'img/title-film.jpg', 'Video Clips': 'img/title-clips.jpg', 'Digital Media': 'img/title-social.jpg', 'Photography': 'img/title-photo.jpg?v=2', 'Art & Photography': 'img/title-photo.jpg?v=2', 'Art': 'img/title-art.jpg?v=3', 'Experience': 'img/title-exp.jpg' };   // titled frames: one image, label in front
  function avStill(hue, seed, w = 960, h = 540) {   // placeholder stills until the real images arrive
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = `hsl(${hue} 30% 6%)`; g.fillRect(0, 0, w, h);
    let r = seed * 9301 + 49297; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    g.translate(w / 2, h / 2);
    const petals = 6 + Math.floor(rnd() * 6);
    for (let i = 0; i < 26; i++) {
      const rad = 20 + rnd() * h * 0.7, a0 = rnd() * Math.PI * 2, hh = hue + (rnd() - 0.5) * 50;
      for (let p = 0; p < petals; p++) {
        g.save(); g.rotate(a0 + p * Math.PI * 2 / petals);
        const grd = g.createRadialGradient(rad * 0.5, 0, 0, rad * 0.5, 0, rad * 0.5);
        grd.addColorStop(0, `hsla(${hh} 60% ${45 + rnd() * 25}% / ${0.10 + rnd() * 0.12})`); grd.addColorStop(1, 'hsla(0 0% 0% / 0)');
        g.fillStyle = grd; g.beginPath(); g.ellipse(rad * 0.5, 0, rad * 0.5, rad * 0.12, 0, 0, Math.PI * 2); g.fill(); g.restore();
      }
    }
    return c.toDataURL('image/jpeg', 0.82);
  }
  avRows.innerHTML = AV_ROWS.map(row => `<div class="strip-wrap"><div class="sprockets" aria-hidden="true"></div><div class="strip"><div class="track">${row.map(([t, hue], i) =>
    `<button type="button" class="frame"><div class="media"><img alt="" data-src="${AV_IMGS[t] || avStill(hue, 11 + i)}"><span class="ttl" data-t="${t}"></span></div></button>`).join('')}</div></div><div class="sprockets" aria-hidden="true"></div></div>`).join('');
  Site.later(() => { AV.querySelectorAll('img[data-src]').forEach(i => { i.src = i.dataset.src; i.removeAttribute('data-src'); }); document.getElementById('music').preload = 'auto'; });
  const avStrips = [...AV.querySelectorAll('.strip')], avTracks = [...AV.querySelectorAll('.track')];
  function avFit() {
    SV.style.setProperty('--av-head', ((document.querySelector('.top').getBoundingClientRect().bottom || 100) + 10) + 'px');
    AV.style.setProperty('--av-head', ((document.querySelector('.top').getBoundingClientRect().bottom || 100) + 10) + 'px');
    { const m = document.querySelector('.mark').getBoundingClientRect(); AV.style.setProperty('--mark-b', (m.bottom + 14) + 'px'); AV.style.setProperty('--mark-l', m.left + 'px'); }
    if (innerWidth > 760) {   // desktop: the name sits on the line where the panel's top edge appears, so the panel takes its place
      avName.style.translate = 'none'; const w = AV.querySelector('.strip-wrap'), nr = avName.getBoundingClientRect();
      if (w && nr.height) { const tr = w.style.transform, tn = w.style.transition; w.style.transition = 'none'; w.style.transform = 'none'; const wt = w.getBoundingClientRect().top; w.style.transform = tr; w.offsetHeight; w.style.transition = tn;   // its resting place, not mid-entrance
        const mk = document.createElement('span'); mk.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; avName.appendChild(mk);
        const base = mk.getBoundingClientRect().top; mk.remove();   // the bottom line of the letters (their baseline) sits exactly on the panel's top edge
        avName.style.translate = '0 ' + Math.round(wt - base) + 'px'; }
    } else avName.style.translate = '';
    const stage = AV.querySelector('.stage'), who = AV.querySelector('header.who');
    const H = stage.clientHeight - who.offsetHeight - innerHeight * 0.07, W = document.documentElement.clientWidth;
    const gap = parseFloat(getComputedStyle(AV.querySelector('.track')).columnGap) || 20;
    const title = 0;   // labels now sit inside the frames
    const chrome = 14 * 2 + 24 + title, rowGap = parseFloat(getComputedStyle(avRows).rowGap) || 24;
    const byH = ((H - rowGap) / 2 - chrome) * 16 / 9;
    const fw = Math.floor(Math.max(140, Math.min(byH, (W * 1.06 - 2 * gap) / 3)));
    AV.style.setProperty('--fw', fw + 'px');
    AV.style.setProperty('--edge', Math.max(0, (W - (3 * fw + 2 * gap)) / 2) + 'px');
    avStrips.forEach(s => { s.scrollLeft = (s.scrollWidth - s.clientWidth) / 2; });
  }
  avStrips.forEach(s => {
    let down = false, sx = 0, sl = 0, moved = 0;
    s.addEventListener('pointerdown', e => { e.stopPropagation(); down = true; moved = 0; sx = e.clientX; sl = s.scrollLeft; s.classList.add('drag'); });
    addEventListener('pointerup', () => { if (down) { down = false; s.classList.remove('drag'); } });
    s.addEventListener('pointermove', e => { if (!down) return; moved = Math.max(moved, Math.abs(e.clientX - sx)); s.scrollLeft = sl - (e.clientX - sx); });
    s.addEventListener('click', e => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } }, true);
  });
  addEventListener('pointermove', e => {
    if (!AV.classList.contains('ready') || reduced) return;
    const nx = e.clientX / innerWidth - 0.5, amp = innerWidth * 0.03;
    avTracks[0].style.transform = `translateX(${(-nx * amp).toFixed(1)}px)`;
    if (avTracks[1]) avTracks[1].style.transform = `translateX(${(nx * amp).toFixed(1)}px)`;
  }, { passive: true });
  AV.addEventListener('pointerdown', e => e.stopPropagation());
  document.getElementById('av-contact').addEventListener('click', e => { e.preventDefault(); showSection('contact'); });
  document.getElementById('av-corner').addEventListener('click', () => showSection('contact'));
  (function studioLogo() { let key = '';   // desktop Studio: the logo's right tip sits just short of the contact form, the left side runs off the page
    const fit = () => { requestAnimationFrame(fit); const lo = document.querySelector('.st-lead .st-logo'), fm = document.querySelector('form.st-form[data-to="studio"] input');
      if (!lo || !fm || innerWidth <= 760) { if (lo) { lo.style.scale = ''; lo.style.translate = ''; } key = ''; return; }
      const fl = fm.getBoundingClientRect().left; if (fl < innerWidth * .3 || !lo.complete || !lo.naturalWidth || lo.offsetHeight < 20) return;   // re-fit every frame so it stays locked while the page settles
      lo.style.scale = 'none'; lo.style.translate = 'none'; const r = lo.getBoundingClientRect(), fr = fm.getBoundingClientRect(), em = fm.form.querySelectorAll('input')[1].getBoundingClientRect(), goal = fr.left - 16;
      // the word sEEnik sits centred in the space left of the form; the dark swirl behind it is free to run off the left edge
      const ar = (lo.naturalHeight / lo.naturalWidth) || .5606, dh = Math.min(r.height, r.width * ar), dw = dh / ar, iy = r.top + (r.height - dh) / 2, ix = r.left + (r.width - dw) / 2;   // where the picture actually sits inside its box
      const ox = ix + dw * .949, oy = iy + dh * .466, wx = ix + dw * .569, lx = ix + dw * .066, c0 = Math.max(0, (document.documentElement.clientWidth - PAGE_MAX) / 2), c = (c0 + goal) / 2;   // centred in the page column, not the whole window
      const M = Math.max(24, document.documentElement.clientWidth - fm.form.getBoundingClientRect().right), S = Math.min(2.4, 1.4 * (goal - M) / (ox - lx)), t = goal - ox;   // Oct 24: 40% bigger; the right tip stays put, it grows to the left and up and down   // balanced: the whole logo shows, its left tip the same distance from the edge as the form's right side
      lo.style.transformOrigin = (ox - r.left).toFixed(1) + 'px ' + (oy - r.top).toFixed(1) + 'px'; lo.style.scale = S.toFixed(3); lo.style.translate = Math.round(t + (window.__stSlide || 0)) + 'px ' + Math.round(em.bottom - .5 - oy) + 'px'; };   /* Nov 1: + the entrance slide */
    requestAnimationFrame(fit); })();
  (function reelLabels() {   // Digital Media: every video title the same size, small enough that the longest one fits inside its thumbnail
    let key = '';
    const fit = () => { requestAnimationFrame(fit); const labs = [...SV.querySelectorAll('.reel .lab')]; if (!labs.length || !SV.classList.contains('on')) { key = ''; return; }
      const k = innerWidth + 'x' + labs.length; if (k === key) return; key = k;
      SV.style.setProperty('--lab-fs', '22px'); let worst = 1;
      labs.forEach(l => { const m = l.parentElement.querySelector('.m'); if (!m || !m.offsetWidth) return; const rg = document.createRange(); const tn = l.firstChild; if (tn && tn.nodeType === 3) rg.selectNodeContents(tn); else rg.selectNodeContents(l); const w = rg.getBoundingClientRect().width; if (w) worst = Math.min(worst, (m.offsetWidth - 24) / w); });
      const fs = parseFloat(getComputedStyle(labs[0]).fontSize) || 22; SV.style.setProperty('--lab-fs', Math.min(22, fs * worst).toFixed(2) + 'px'); };
    requestAnimationFrame(fit); })();
  const restRect = el => { const r = el.getBoundingClientRect(), x = el._ox || 0, y = el._oy || 0;   // where it rests: its box minus the float we added (follows the page when it scrolls)
    return { left: r.left - x, top: r.top - y, right: r.right - x, bottom: r.bottom - y, width: r.width, height: r.height }; };
  (function contactLife() {   // desktop Contact: the hanging, tuggable photo and the geodesic jellyfish
    const teth = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); teth.setAttribute('class', 'ct-teth'); document.body.appendChild(teth);
    { const g = document.createElement('div'); g.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'; g.innerHTML = '<svg width="0" height="0"><defs><radialGradient id="ig-grad" cx="30%" cy="107%" r="150%"><stop offset="0" stop-color="#fdf497"/><stop offset=".05" stop-color="#fdf497"/><stop offset=".45" stop-color="#fd5949"/><stop offset=".6" stop-color="#d6249f"/><stop offset=".9" stop-color="#285AEB"/></radialGradient></defs></svg>'; document.body.appendChild(g); }
    const tug = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, on: false, sx: 0, sy: 0 }; let pic = null, sPill = null, mPill = null; const mr = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, on: false, sx: 0, sy: 0 };
    window._mirSnap = () => { mr.x = 0; mr.y = 95; mr.vx = 0; mr.vy = 0; mr.tx = mr.ty = 0; mr.snap = performance.now(); };   // start pulled down, strings stretched
    const st2 = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, on: false, sx: 0, sy: 0 };
    const Ph = (1 + Math.sqrt(5)) / 2, IV = [[-1, Ph, 0], [1, Ph, 0], [-1, -Ph, 0], [1, -Ph, 0], [0, -1, Ph], [0, 1, Ph], [0, -1, -Ph], [0, 1, -Ph], [Ph, 0, -1], [Ph, 0, 1], [-Ph, 0, -1], [-Ph, 0, 1]].map(v => { const n = Math.hypot(...v); return v.map(c => c / n); });
    const IE = []; for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) if (Math.hypot(IV[a][0] - IV[b][0], IV[a][1] - IV[b][1], IV[a][2] - IV[b][2]) < 1.1) IE.push([a, b]);
    const dome = (cx, cy, r, ry, sy) => { const c = Math.cos(ry), s = Math.sin(ry); let d = '', dots = '';
      const pr = IV.map(([x, y, z]) => [cx + (x * c + z * s) * r, cy - y * r * sy, y]);
      for (const [a, b] of IE) { if (pr[a][2] < -.2 || pr[b][2] < -.2) continue; d += `M${pr[a][0].toFixed(1)} ${pr[a][1].toFixed(1)}L${pr[b][0].toFixed(1)} ${pr[b][1].toFixed(1)}`; }
      pr.forEach(p => { if (p[2] >= -.2) dots += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2" fill="rgba(240,246,255,.95)"/>`; });
      return `<path d="${d}" stroke="rgba(229,239,255,.6)" stroke-width="1" fill="none"/>` + dots; };
    const hook = p => { pic = p;
      p.addEventListener('pointerdown', e => { tug.on = true; tug.sx = e.clientX - tug.x; tug.sy = e.clientY - tug.y; p.setPointerCapture(e.pointerId); p.classList.add('drag'); e.stopPropagation(); });
      p.addEventListener('pointermove', e => { if (!tug.on) return; const dx = e.clientX - tug.sx, dy = e.clientY - tug.sy, d = Math.hypot(dx, dy), k = d > 0 ? Math.min(1, 160 / d) ** .5 : 1; tug.tx = dx * k; tug.ty = dy * k; });
      const go = () => { tug.on = false; tug.tx = tug.ty = 0; p.classList.remove('drag'); }; p.addEventListener('pointerup', go); p.addEventListener('pointercancel', go);
      p.addEventListener('click', e => e.stopPropagation(), true); };
    const T0 = performance.now();
    const frame = now => { requestAnimationFrame(frame); const p = SV.classList.contains('on') ? SV.querySelector('.ct-sleek .contact-pic') : null;
      if (!p) { pic = null;
        const op = SV.classList.contains('on') && innerWidth > 760 ? SV.querySelector('.reel-intro.st-intro, .reel-intro.mir-open') : null, ti = op && SV.querySelector('.sv-t');
        if (!op || !ti || !op.offsetHeight) { if (teth.innerHTML) teth.innerHTML = ''; return; }
        const t = (now - T0) / 1000, tr = ti.getBoundingClientRect(), fr = op.getBoundingClientRect(), dot = (x, y) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.2" fill="rgba(240,246,255,.9)"/>`;
        const strand = (A, B, k, sag = 10) => `<path d="M${A[0].toFixed(1)} ${A[1].toFixed(1)} Q${((A[0] + B[0]) / 2 + Math.sin(t * .8 + k) * 6).toFixed(1)} ${((A[1] + B[1]) / 2 + sag).toFixed(1)} ${B[0].toFixed(1)} ${B[1].toFixed(1)}" stroke="rgba(229,239,255,.38)" stroke-width="1" fill="none"/>` + dot(...A) + dot(...B);
        const L = [tr.left + 18, tr.bottom - 4], R = [tr.right - 18, tr.bottom - 4];
        let out = '';
        if (op.classList.contains('st-intro')) {   // The Studio: the frame floats on two strands, and can be grabbed and tugged
          if (op !== sPill) { sPill = op; op.style.cursor = ''; if (0) {
            op.addEventListener('pointerdown', e => { st2.on = true; st2.sx = e.clientX - st2.x; st2.sy = e.clientY - st2.y; op.setPointerCapture(e.pointerId); op.style.cursor = 'grabbing'; e.stopPropagation(); });
            op.addEventListener('pointermove', e => { if (!st2.on) return; const dx = e.clientX - st2.sx, dy = e.clientY - st2.sy, d = Math.hypot(dx, dy), k = d > 0 ? Math.min(1, 140 / d) ** .5 : 1; st2.tx = dx * k; st2.ty = dy * k; });
            const go = () => { st2.on = false; st2.tx = st2.ty = 0; op.style.cursor = 'grab'; }; op.addEventListener('pointerup', go); op.addEventListener('pointercancel', go); } }
          st2.vx += (st2.tx - st2.x) * .08; st2.vy += (st2.ty - st2.y) * .08; st2.vx *= .86; st2.vy *= .86; st2.x += st2.vx; st2.y += st2.vy;
          const ox = 0, oy = 0, rot = 0;   // no tilt: tilting text re-draws its letters every frame, which shimmers
          op.style.transform = `translate3d(${ox.toFixed(2)}px, ${oy.toFixed(2)}px, 0)`; op._ox = ox; op._oy = oy;
          const f2 = op.getBoundingClientRect(), a = rot * Math.PI / 180, cx = (f2.left + f2.right) / 2, cy = (f2.top + f2.bottom) / 2, w = op.offsetWidth / 2, h = op.offsetHeight / 2;
          const at = fx => [cx + fx * w * Math.cos(a) + h * Math.sin(a), cy + fx * w * Math.sin(a) - h * Math.cos(a)];
          out = '';   // The Studio: no strings (it holds still)   // The Studio: two strings from the title down to the top of the pill
        } else if (false) {   // The Mirror: (strings removed — the opening line now floats free above the live eye)
          if (op !== mPill) { mPill = op; op.style.cursor = 'grab'; op.style.touchAction = 'none'; op.style.userSelect = 'none'; op.style.transformOrigin = '';
            op.addEventListener('pointerdown', e => { mr.on = true; mr.sx = e.clientX - mr.x; mr.sy = e.clientY - mr.y; op.setPointerCapture(e.pointerId); op.style.cursor = 'grabbing'; e.stopPropagation(); });
            op.addEventListener('pointermove', e => { if (!mr.on) return; const dx = e.clientX - mr.sx, dy = e.clientY - mr.sy, d = Math.hypot(dx, dy), k = d > 0 ? Math.min(1, 120 / d) ** .5 : 1; mr.tx = dx * k; mr.ty = dy * k; });
            const go = () => { mr.on = false; mr.tx = mr.ty = 0; op.style.cursor = 'grab'; }; op.addEventListener('pointerup', go); op.addEventListener('pointercancel', go); }
          { const loose = mr.snap && now - mr.snap < 1800, k = loose ? .09 : .08, dmp = loose ? .87 : .86;   // just after opening: a springier snap
            mr.vx += (mr.tx - mr.x) * k; mr.vy += (mr.ty - mr.y) * k; mr.vx *= dmp; mr.vy *= dmp; mr.x += mr.vx; mr.y += mr.vy; }
          const ox = mr.x + Math.sin(t * .55) * 5, oy = mr.y + Math.sin(t * 1.1) * 4;
          const r0 = restRect(op); op._ox = ox; op._oy = oy;
          op.style.transform = `translate3d(${ox.toFixed(2)}px, ${oy.toFixed(2)}px, 0)`;
          const st = SV.querySelector('.mir-stage'), sr = st.getBoundingClientRect(), C = [(tr.left + tr.right) / 2, tr.bottom];
          const topC = [(r0.left + r0.right) / 2 + ox, r0.top + oy], bl = [r0.left + r0.width * .11 + ox, r0.bottom - 6 + oy], br = [r0.right - r0.width * .11 + ox, r0.bottom - 6 + oy];
          const A1 = [sr.left + sr.width * .2, sr.top], A2 = [sr.left + sr.width * .8, sr.top];
          // every string behaves the same: slack when it's shorter than at rest, taut when stretched
          const rest = [Math.hypot(r0.left + r0.width / 2 - C[0], r0.top - C[1]), Math.hypot(r0.left + r0.width * .11 - A1[0], r0.bottom - 6 - A1[1]), Math.hypot(r0.right - r0.width * .11 - A2[0], r0.bottom - 6 - A2[1])];
          const sagOf = (A, B, r) => Math.max(0, r - Math.hypot(B[0] - A[0], B[1] - A[1])) * .7 + 3;
          const oa = +getComputedStyle(op).opacity, sa = +getComputedStyle(st).opacity;   // strings appear with what they hold (during the drop-in)
          out += `<g opacity="${oa.toFixed(2)}">` + (ti.offsetParent ? strand(C, topC, 1, sagOf(C, topC, rest[0])) : '') + `</g><g opacity="${Math.min(oa, sa).toFixed(2)}">` + strand(bl, A1, 3, sagOf(bl, A1, rest[1])) + strand(br, A2, 4, sagOf(br, A2, rest[2])) + '</g>';
        }
        teth.innerHTML = out; teth.style.setProperty('--teth-top', Math.round(document.querySelector('.top').getBoundingClientRect().bottom + 6) + 'px'); return; }
      if (p !== pic) hook(p);
      const t = (now - T0) / 1000;
      tug.vx += (tug.tx - tug.x) * .08; tug.vy += (tug.ty - tug.y) * .08; tug.vx *= .86; tug.vy *= .86; tug.x += tug.vx; tug.y += tug.vy;
      const bx = (innerWidth > 760 ? 50 : 0) + tug.x + Math.sin(t * .6) * 6 + Math.sin(t * 1.3) * 2, by = tug.y + Math.sin(t * .9) * 9, rot = Math.sin(t * .7) * 1.2 + tug.x * .03 + tug.vx * .4;
      p.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px) rotate(${rot.toFixed(2)}deg)`;
      const ti = SV.querySelector('.sv-t'), tr = ti.getBoundingClientRect(), pr = p.getBoundingClientRect();
      const a = rot * Math.PI / 180, cx = pr.left + pr.width / 2, cy = pr.top + pr.height / 2, w = p.offsetWidth / 2 - 24, h = p.offsetHeight / 2 - 4;
      const corner = sx => [cx + sx * w * Math.cos(a) + h * Math.sin(a), cy + sx * w * Math.sin(a) - h * Math.cos(a)];
      const L = [tr.left + 18, tr.bottom - 4], R = [tr.right - 18, tr.bottom - 4], p1 = corner(-1), p2 = corner(1);
      const line = (A, B, k) => `<path d="M${A[0].toFixed(1)} ${A[1].toFixed(1)} Q${((A[0] + B[0]) / 2 + Math.sin(t * .8 + k) * 8).toFixed(1)} ${((A[1] + B[1]) / 2 + 16).toFixed(1)} ${B[0].toFixed(1)} ${B[1].toFixed(1)}" stroke="rgba(229,239,255,.4)" stroke-width="1" fill="none"/><circle cx="${B[0].toFixed(1)}" cy="${B[1].toFixed(1)}" r="2.4" fill="rgba(240,246,255,.9)"/><circle cx="${A[0].toFixed(1)}" cy="${A[1].toFixed(1)}" r="2.4" fill="rgba(240,246,255,.9)"/>`;
      teth.innerHTML = line(L, p1, 0) + line(R, p2, 2);
      teth.style.setProperty('--teth-top', Math.round(document.querySelector('.top').getBoundingClientRect().bottom + 6) + 'px');   // never over the header
      // the jellyfish
      const fl = SV.querySelector('.ct-sleek .contact-extra'); if (!fl) return;
      let jl = fl.querySelector('svg.jl'); if (!jl) { jl = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); jl.setAttribute('class', 'jl'); fl.prepend(jl); }
      const W = fl.clientWidth, mail = fl.querySelector('.contact-mail'), socs = [...fl.querySelectorAll('.socials a')];
      // a real jellyfish rhythm: the bell squeezes, it lifts a little, then it relaxes and sinks slowly; everything below trails behind on soft springs
      const per = 3.4, ph = (t % per) / per, squeeze = ph < .18 ? Math.sin(ph / .18 * Math.PI) : 0;
      const lift = ph < .3 ? (1 - Math.cos(ph / .3 * Math.PI)) / 2 : 1 - (ph - .3) / .7;   // quick rise, long slow sink
      // grab the dome or the email pill to tow the jellyfish anywhere; let go and it keeps drifting from where you left it
      if (!fl._grab) { const g = document.createElement('div'); g.className = 'jl-grab'; fl.appendChild(g); fl._grab = g; fl._d = { x: 0, y: 0, tx: 0, ty: 0, on: false, sx: 0, sy: 0 };
        const D = fl._d, down = e => { D.on = true; D.sx = e.clientX - D.tx; D.sy = e.clientY - D.ty; e.currentTarget.setPointerCapture(e.pointerId); fl.classList.add('drag'); e.stopPropagation(); e.preventDefault(); };
        const move = e => { if (!D.on) return; D.tx = e.clientX - D.sx; D.ty = e.clientY - D.sy; }, up = () => { D.on = false; fl.classList.remove('drag'); };
        [g, mail].forEach(el => { el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); }); }
      const D = fl._d; { const fr2 = fl.getBoundingClientRect(); if (innerWidth > 760) { D.tx = Math.max(-fr2.left - W * .5 + 90, Math.min(innerWidth - fr2.left - W * .62 - 90, D.tx)); D.ty = Math.max(-fr2.top + 90, Math.min(innerHeight - fr2.top - 300, D.ty)); }
        else { const bx = W * .6, by = 40; D.tx = Math.max(-fr2.left - bx, Math.min(innerWidth - fr2.left - bx, D.tx)); D.ty = Math.max(-fr2.top - by + 120, Math.min(innerHeight - fr2.top - by - 40, D.ty)); } }   // phone: free to roam, its centre can reach any edge (so it can float half out of frame)
      D.x += (D.tx - D.x) * (D.on ? .25 : .08); D.y += (D.ty - D.y) * (D.on ? .25 : .08);
      const Q = innerWidth > 760 ? 1 : .58, jm = innerWidth > 760 ? 125 : W * .35, jx = Math.max(jm, Math.min(W - jm + (innerWidth > 760 ? 0 : W * .2), W * (innerWidth > 760 ? .62 : .6) + Math.sin(t * .13) * W * .14 * Q + Math.sin(t * .31) * 10 * Q)) + D.x, jy = (74 - lift * 22 + Math.sin(t * .21) * 10) * Q + D.y, pu = 1 - squeeze * .14;   // phone: a smaller jellyfish (Q), floating in its own column
      fl._grab.style.left = (jx - 70 * Q) + 'px'; fl._grab.style.top = (jy - 50 * Q) + 'px';
      const J = fl._j || (fl._j = { m: { x: jx, y: jy + 62 * Q, vx: 0, vy: 0 }, s: socs.map((_, i) => ({ x: jx + (i - 1) * 70 * Q, y: jy + 212 * Q, vx: 0, vy: 0 })) });
      const spring = (o, tx, ty, k, d) => { o.vx += (tx - o.x) * k; o.vy += (ty - o.y) * k; o.vx *= d; o.vy *= d; o.x += o.vx; o.y += o.vy; };
      let sv = dome(jx, jy, (62 * (2 - pu) * .5 + 31 * pu) * Q, t * .25, .9 * pu) + `<path d="M${jx - 62 * Q * (1.5 - pu * .5)} ${jy + 4 * Q} Q${jx} ${jy + (22 + squeeze * 8) * Q} ${jx + 62 * Q * (1.5 - pu * .5)} ${jy + 4 * Q}" stroke="rgba(229,239,255,.45)" fill="none"/>`;
      spring(J.m, jx, jy + 62 * Q, .09, .8); mail.style.left = J.m.x + 'px'; mail.style.top = J.m.y + 'px';
      sv += `<path d="M${jx} ${jy + 14 * Q} Q${jx} ${(jy + J.m.y) / 2} ${J.m.x} ${J.m.y - 14}" stroke="rgba(229,239,255,.35)" fill="none"/>`;
      socs.forEach((s2, i) => { const off = (i - 1) * 70 * Q, o = J.s[i];
        spring(o, J.m.x + off * (1 - squeeze * .25) + Math.sin(t * .7 + i * 1.7) * 10 * Q, J.m.y + 150 * Q + Math.abs(off) * .3 + Math.sin(t * .6 + i) * 8 * Q, .025 + i * .004, .9);   // slower, so the legs trail and sway
        s2.style.left = o.x + 'px'; s2.style.top = o.y + 'px';
        sv += `<path d="M${J.m.x + off * .2} ${J.m.y + 14} Q${(J.m.x + off * .3 + o.x) / 2 + (J.m.x - o.x) * .25} ${(J.m.y + o.y) / 2 + 10 * Q} ${o.x} ${o.y - 22 * Q}" stroke="rgba(229,239,255,.35)" fill="none"/>`; });
      jl.innerHTML = sv; };
    requestAnimationFrame(frame); })();

  (function contactSheet() {   // phone Contact: "Send a message" opens the form full screen
    let sheet = null, home = null;
    const close = () => { if (!sheet) return; const f = sheet.querySelector('.cform'); if (home && f) home.after(f); sheet.remove(); sheet = null; };
    document.addEventListener('click', e => {
      if (e.target.closest('.ct-open')) { const f = SV.querySelector('.ct-sleek .cform'); if (!f) return; home = SV.querySelector('.ct-sleek .ct-open');
        sheet = document.createElement('div'); sheet.className = 'ct-sheet'; sheet.setAttribute('role', 'dialog'); sheet.innerHTML = '<button type="button" class="sheet-x" aria-label="Close">×</button>';
        sheet.appendChild(f); document.body.appendChild(sheet); sheet.addEventListener('pointerdown', ev => ev.stopPropagation()); return; }
      if (sheet && e.target.closest('.ct-sheet .sheet-x')) close();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    window.addEventListener('hashchange', close);
  })();

  document.addEventListener('click', e => { const b = e.target.closest('.pj-info'); if (!b) return; const on = b.closest('.info, .pj-con').classList.toggle('open'); b.setAttribute('aria-expanded', on); });   // phone: the write-up opens under its Info button

  (function equalGaps() {   // desktop, every page with an intro: the space from the intro to whatever comes next equals the space from the title to the intro
    const box = el => { if (el.tagName !== 'P') { const r = el.getBoundingClientRect(); return [r.top, r.bottom]; }
      const rg = document.createRange(); rg.selectNodeContents(el); const rs = [...rg.getClientRects()].filter(r => r.height); return rs.length ? [Math.min(...rs.map(r => r.top)), Math.max(...rs.map(r => r.bottom))] : null; };
    const fit = () => { requestAnimationFrame(fit); if (innerWidth <= 760 || !SV.classList.contains('on')) return;
      const t = SV.querySelector('.sv-t') || SV.querySelector('.sv-title'), op = SV.querySelector('.reel-intro'); if (!t || !op || op.offsetParent === null || t.offsetParent === null) return;   /* no title shown: the spacing is set in CSS */
      let nx = op.nextElementSibling; while (nx && (!nx.offsetHeight || nx.classList.contains('art-gap'))) nx = nx.nextElementSibling; if (!nx) return;
      const framed = innerWidth > 760 && (op.classList.contains('st-intro') || op.classList.contains('mir-open') || !!SV.querySelector('.ct-sleek'));
      const rb = e => { const r = e.getBoundingClientRect(); return [r.top, r.bottom]; };
      const a = framed ? rb(t) : box(t), b = framed ? (r => [r.top, r.bottom])(restRect(op)) : box(op); let c = box(nx); if (!a || !b || !c) return;
      { const fs = nx.querySelector && nx.querySelector('.reel-strip'); if (fs) { const r = fs.getBoundingClientRect(); c = [r.top, r.bottom]; } }   // Digital Media: measure to the top edge of the film roll itself
      const lo = nx.querySelector && nx.querySelector('.st-lead .st-logo');   // The Studio: the first thing you see is the top of the logo artwork (or the Contact heading)
      if (lo) { const r = lo.getBoundingClientRect(), h = SV.querySelector('form.st-form[data-to="studio"]'), ht = h ? h.getBoundingClientRect().top : 0; c = [Math.min(r.top + r.height * .08, ht > 0 ? ht : 1e9), 0]; }
      const want = b[0] - a[1] + (nx.querySelector && nx.querySelector('.reel-strip') ? 28 : 0) - (lo ? 30 : 0), have = c[0] - b[1], m = parseFloat(nx.style.marginTop) || 0;   // Digital Media: the film roll sits a little lower
      if (Math.abs(want - have) > .5) nx.style.marginTop = Math.max(-240, Math.min(240, m + want - have)).toFixed(1) + 'px'; };
    requestAnimationFrame(fit); })();
  document.getElementById('top-contact').addEventListener('click', e => { e.stopPropagation(); showSection('contact'); });
  (function cornerPin() { requestAnimationFrame(cornerPin); if (!AV.classList.contains('on')) return; const m = document.querySelector('.mark span').getBoundingClientRect();
    if (m.height) { AV.style.setProperty('--mark-b', (m.bottom + 16) + 'px'); AV.style.setProperty('--mark-l', m.left + 'px'); } })();
  document.querySelector('#artist-head .contact').addEventListener('click', () => showSection('contact'));
  document.addEventListener('input', e => {   // the Studio message box grows with what you write, then scrolls once it's tall
    const t = e.target; if (!t.matches || !t.matches('.st-form textarea')) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, Math.round(innerHeight * .4)) + 'px'; });
  document.addEventListener('submit', e => { const f = e.target.closest('.cform'); if (!f) return; e.preventDefault(); const m = f.querySelector('.sent'); m.hidden = false; const fd = new FormData(f); if ([...f.querySelectorAll('[required]')].some(x => !x.value.trim()) || (f.email && !/^\S+@\S+\.\S+$/.test(f.email.value.trim()))) { m.textContent = 'Please fill in your name, a valid email and a message.'; return; } fd.append('access_key', '4431691c-d78a-46dd-8d0c-d297662eadf1'); fd.append('subject', 'New message from seenik.studio (' + (f.dataset.to || 'site') + ')'); fd.append('from_name', 'Seenik website'); m.textContent = 'Sending…'; fetch('https://api.web3forms.com/submit', { method: 'POST', body: fd }).then(r => r.json()).then(j => { if (j.success) { m.textContent = 'Thank you — your message has been sent.'; f.reset(); } else throw 0; }).catch(() => { m.textContent = 'Sorry, that didn\u2019t send. Please write to sandy@seenik.studio.'; });
    if (f.classList.contains('st-form') && document.querySelector('.st-logo')) {   // a spark leaves the Send button and flies into the logo, which lights up
      const b = f.querySelector('button').getBoundingClientRect(), lo = document.querySelector('.st-logo'), lr = lo.getBoundingClientRect(), sp = document.createElement('i'); sp.className = 'st-spark';
      sp.style.left = (b.left + b.width / 2) + 'px'; sp.style.top = (b.top + b.height / 2) + 'px'; document.body.appendChild(sp);
      requestAnimationFrame(() => requestAnimationFrame(() => { sp.style.left = (lr.left + lr.width / 2) + 'px'; sp.style.top = (lr.top + lr.height / 2) + 'px'; sp.style.opacity = '0'; }));
      setTimeout(() => { lo.classList.remove('pulse'); void lo.offsetWidth; lo.classList.add('pulse'); }, 650); setTimeout(() => sp.remove(), 1200); } });
  addEventListener('resize', () => { if (AV.classList.contains('on')) avFit(); });

  let fly = null, flipTimer = null, avT = [];   // avT: the Artist intro's pending timers, cleared on Restart so a second viewing starts clean
  function flipText(el, from, to, done) {   // the letters flip from one word to the other
    if (reduced) { el.textContent = to; done(); return; }
    const len = Math.max(from.length, to.length), glyphs = 'abcdefghijklmnopqrstuvwxyz';
    let f = 0; const start = 4, per = 1.5;
    clearInterval(flipTimer);
    flipTimer = setInterval(() => {
      f++;
      let out = '';
      for (let i = 0; i < len; i++) {
        const ok = f > start + i * per, busy = f > start + i * per - 6;
        if (ok) out += to[i] || ''; else if (busy && to[i] && to[i] !== ' ') out += glyphs[(Math.random() * 26) | 0]; else out += from[i] || (to[i] === ' ' ? ' ' : '');
      }
      el.textContent = out;
      if (f > start + len * per) { el.textContent = to; clearInterval(flipTimer); done(); }
    }, 16);
  }
  function openArtist() { document.body.dataset.spacePage = 'artist'; Site.at({ page: 'artist' });
    phase = 'artist'; phaseT = 0;
    const art = menuRings.find(m => m.btn.dataset.key === 'artist');
    // everything else explodes: the field scatters outward, the other rings burst, the scene fades to black
    for (let i = 0; i < PFN; i++) { const a = Math.random() * Math.PI * 2, s2 = 0.06 + Math.random() * 0.12; eVel[i].set(Math.cos(a) * s2, Math.sin(a) * s2, 0); }
    menuRings.forEach(m => { for (let i = 0; i < m.n; i++) { const a = Math.random() * Math.PI * 2, s2 = 0.04 + Math.random() * 0.1; m.vel[i].set(Math.cos(a) * s2, Math.sin(a) * s2, 0); } m.burst = true; });
    spawnStars(art.sx || innerWidth / 2, art.sy || innerHeight / 2, 80, 5);
    document.body.classList.add('artist-on');
    // the words lift off the ring
    const fs = parseFloat(art.btn.style.fontSize) || 12;
    fly = document.createElement('div'); fly.className = 'fly'; fly.textContent = 'THE ARTIST';
    fly.style.left = (art.sx || innerWidth / 2) + 'px'; fly.style.top = (art.sy || innerHeight / 2) + 'px';
    fly.style.fontSize = fs + 'px'; fly.style.letterSpacing = '0.24em';
    document.body.appendChild(fly);
    art.btn.style.visibility = 'hidden';
    // lay out the Artist page (invisible) so we know where the name lands
    AV.classList.add('on'); avFit();
    const r = avName.getBoundingClientRect(), target = parseFloat(getComputedStyle(avName).fontSize);
    const slow = false; fly.style.transitionDuration = '.8s';   // quicker: The Artist flies in, unscrambles and goes   // desktop: The Artist takes its time growing into the centre
    requestAnimationFrame(() => requestAnimationFrame(() => {
      fly.style.left = (r.left + r.width / 2) + 'px'; fly.style.top = (r.top + r.height / 2) + 'px';
      fly.style.fontSize = target + 'px'; fly.style.letterSpacing = '0.02em';
    }));
    // once it arrives: The Artist becomes the name, then the filmstrips come up
    avT.push(setTimeout(() => {
      fly.textContent = 'The Artist';
      flipText(fly, 'The Artist', 'Sandy Heidebrecht', () => {
        avName.classList.remove('waiting'); fly.remove(); fly = null;
        AV.classList.add('ready');
        avT.push(setTimeout(nameToCorner, slow ? 2200 : 0));   // no hold: the name unscrambles and mirrors straight out   // the name is on display for a moment, then mirror-flips into the corner
      });
    }, slow ? 2250 : 850));
  }
  // mirror flip: the centred name flips away while the corner flips over to SANDY / HEIDEBRECHT at the same moment
  function panelGlow(w, delay) {   // the panel's glow flares up, then settles to a steady glow
    if (!w || innerWidth <= 760 || reduced) return;
    const base = 'inset 0 1px 0 rgba(255,255,255,.09), 0 40px 90px rgba(0,0,0,.7)';
    w.animate([
      { boxShadow: `${base}, 0 0 0 1px rgba(205,225,255,0), 0 0 0 0 rgba(190,215,255,0), 0 0 0 0 rgba(190,215,255,0)` },
      { boxShadow: `${base}, 0 0 0 1px rgba(215,232,255,.5), 0 0 24px 4px rgba(190,215,255,.36), 0 0 70px 10px rgba(190,215,255,.11)`, offset: .4 },
      { boxShadow: `${base}, 0 0 0 1px rgba(205,225,255,.28), 0 0 18px 2px rgba(190,215,255,.2), 0 0 50px 6px rgba(190,215,255,.06)` }], { duration: 4400, delay, easing: 'ease-in-out', fill: 'backwards' });
  }
  function panelIn() {   // desktop: the panel fades in and the three buttons swing forward, one, two, three
    if (AV.classList.contains('flipin')) return;
    const wrap = AV.querySelector('.strip-wrap'); AV.classList.add('ready', 'flipin');
    if (wrap) wrap.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, fill: 'backwards' });
    AV.querySelectorAll('.frame').forEach((f, i) => f.animate([{ opacity: 0, transform: 'perspective(700px) rotateX(-90deg)', transformOrigin: '50% 0' }, { opacity: 1, transform: 'perspective(700px) rotateX(0deg)', transformOrigin: '50% 0' }],
      { duration: 400, delay: i * 60, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'backwards' }));
    panelGlow(wrap, 400 + 2 * 60);   // once the last button has flipped down, the glow flares and settles
  }
  function nameToCorner() {
    const mk = document.querySelector('.mark'), h1 = mk.querySelector('h1'), sp = mk.querySelector('span'); mk.dataset.want = 'Sandy';
    const out = [{ transform: 'perspective(500px) rotateX(0deg)', opacity: 1 }, { transform: 'perspective(500px) rotateX(90deg)', opacity: 0 }];
    const inn = [{ transform: 'perspective(500px) rotateX(-90deg)', opacity: 0 }, { transform: 'perspective(500px) rotateX(0deg)', opacity: 1 }];
    // the name mirrors down and away while the corner turns over; at the exact moment the name is gone and the corner is edge-on (a beat of nothing),
    // SANDY / HEIDEBRECHT turns in and the buttons swing forward together
    const d = 520, desk = innerWidth > 760;
    if (desk) avT.push(setTimeout(panelIn, d));
    avName.animate(out, { duration: d, easing: 'cubic-bezier(.55,0,.75,.2)', fill: 'forwards' }).onfinish = () => { AV.classList.add('named'); setTimeout(avFit, 750); };
    const half = d;
    mk.animate(out, { duration: half, easing: 'cubic-bezier(.55,0,.75,.2)', fill: 'forwards' }).onfinish = () => {
      h1.textContent = 'Sandy'; sp.textContent = 'Heidebrecht'; if (typeof fitMark === 'function') fitMark();
      mk.animate(inn, { duration: desk ? half : d + 100, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'forwards' }).onfinish = a => { mk.getAnimations().forEach(x => x.cancel()); };
    };
  }
  function openPage(key) { document.body.dataset.spacePage = key;   // The Studio / The Mirror: the rings burst, the scene fades, the page comes up
    phase = 'artist'; phaseT = 0;
    const ring = menuRings.find(m => m.btn.dataset.key === key);
    eHand.fill(0); mirHand = null;
    if (key === 'mirror' && endMode === 'field') {   // the field freezes and is handed over whole: its points on screen, in pixels, with the field's own links
      endGroup.updateMatrixWorld(); const v = new THREE.Vector3(), on = [], pts = [], links = [];
      for (let i = 0; i < PFN; i++) { v.copy(ePts[i]).applyMatrix4(endGroup.matrixWorld).project(camera);
        const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; if (x > -40 && x < innerWidth + 40 && y > -40 && y < innerHeight + 40) { on.push(i); pts.push({ x, y }); } }
      for (let a = 0; a < on.length; a++) for (let b = a + 1; b < on.length; b++) { const p = ePts[on[a]], q = ePts[on[b]], d = Math.hypot(p.x - q.x, p.y - q.y); if (d < fieldL) links.push([a, b, d / fieldL]); }
      eHand.fill(1, 0, PFN);   // the whole field leaves the 3D scene on this frame; The Mirror draws it from here
      if (pts.length) mirHand = { pts, links, t0: performance.now() }; else eHand.fill(0);
    }
    for (let i = 0; i < PFN; i++) { if (eHand[i]) { eVel[i].set(0, 0, 0); continue; } const a = Math.random() * Math.PI * 2, s2 = 0.06 + Math.random() * 0.12; eVel[i].set(Math.cos(a) * s2, Math.sin(a) * s2, 0); }
    menuRings.forEach(m => { for (let i = 0; i < m.n; i++) { const a = Math.random() * Math.PI * 2, s2 = 0.04 + Math.random() * 0.1; m.vel[i].set(Math.cos(a) * s2, Math.sin(a) * s2, 0); } m.burst = true; });
    spawnStars((ring && ring.sx) || innerWidth / 2, (ring && ring.sy) || innerHeight / 2, 80, 5);
    document.body.classList.add('artist-on');
    // the ring's words lift off and fly to where the page title will sit
    const label = ring ? ring.btn.textContent.trim() : '';
    const f2 = document.createElement('div'); f2.className = 'fly'; f2.textContent = label.toUpperCase();
    f2.style.left = ((ring && ring.sx) || innerWidth / 2) + 'px'; f2.style.top = ((ring && ring.sy) || innerHeight / 2) + 'px';
    f2.style.fontSize = (ring ? parseFloat(ring.btn.style.fontSize) || 12 : 12) + 'px'; f2.style.letterSpacing = '0.24em';
    f2.style.visibility = 'hidden'; document.body.appendChild(f2); menuRings.forEach(m => m.btn.style.visibility = 'hidden');   // Oct 25: no label flying to the corner, and no ghost of the three circles left behind
    { AV.classList.add('away'); AV.style.transition = 'none'; requestAnimationFrame(() => requestAnimationFrame(() => AV.style.transition = '')); }   // the artist view never shows through on the way to The Mirror
    AV.classList.add('on', 'ready', 'named'); avName.classList.remove('waiting'); avFit();
    SV.classList.add('arriving'); drawSection({ page: key });
    if (key === 'mirror') {   // The Mirror: the letters lift off the circle and fly home into the title, one by one; the page itself comes in as before
      const t = SV.querySelector('.sv-t'), txt = t.textContent, sx = (ring && ring.sx) || innerWidth / 2, sy = (ring && ring.sy) || innerHeight / 2;
      t.innerHTML = [...txt].map(c => `<span style="display:inline-block;white-space:pre">${c}</span>`).join('');
      f2.style.visibility = 'hidden'; SV.classList.add('letters');
      const fs = (ring ? parseFloat(ring.btn.style.fontSize) || 12 : 12);
      requestAnimationFrame(() => { const big = parseFloat(getComputedStyle(t).fontSize) || 24;
        [...t.children].forEach((sp, k) => { const b = sp.getBoundingClientRect(), fx = sx + (k - txt.length / 2) * fs * .9 - (b.left + b.width / 2), fy = sy - (b.top + b.height / 2), sc = fs / big, wob = (Math.random() - .5) * innerWidth * .25;
          sp.animate([{ transform: `translate(${fx}px, ${fy}px) scale(${sc}) rotate(0)`, opacity: 1 }, { transform: `translate(${fx / 2 + wob}px, ${fy * .45}px) scale(${(sc + 1) / 2}) rotate(${(Math.random() - .5) * 540}deg)`, offset: .5 }, { transform: 'none', opacity: 1 }],
            { duration: 1300, delay: 150 + k * 70, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'both' }); }); });
      setTimeout(() => { t.textContent = txt; SV.classList.remove('letters'); }, 150 + txt.length * 70 + 1400);
    }
    const tt = SV.querySelector('.sv-title'), r = tt.getBoundingClientRect(), cs = getComputedStyle(tt);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      f2.style.left = (r.left + r.width / 2) + 'px'; f2.style.top = (r.top + r.height / 2) + 'px';
      f2.style.fontSize = cs.fontSize; f2.style.letterSpacing = cs.letterSpacing;
    }));
    setTimeout(() => { SV.classList.remove('arriving'); f2.style.transition = 'opacity .35s ease'; f2.style.opacity = '0'; setTimeout(() => f2.remove(), 380); }, 1250);
  }
  function closeArtist() {
    clearInterval(flipTimer); eHand.fill(0);
    leaveSection(); SV.classList.remove('on', 'turning'); AV.classList.remove('away');
    if (fly) { fly.remove(); fly = null; }
    avT.forEach(clearTimeout); avT = [];
    AV.classList.remove('on', 'ready', 'named', 'flipin'); avName.classList.add('waiting'); avName.getAnimations().forEach(x => x.cancel());
    AV.querySelectorAll('.strip-wrap, .frame').forEach(e => e.getAnimations().forEach(x => x.cancel()));
    { const mk = document.querySelector('.mark'); mk.getAnimations().forEach(x => x.cancel()); }
    document.body.classList.remove('artist-on'); setMark(false);
    menuRings.forEach(m => { m.burst = false; m.btn.style.visibility = ''; });
  }

  // ======== Site navigation + section pages ========
  const PAGE_MAX = 1280;   // on big screens the pages stop growing at this width and sit centred in black
  const SV = document.getElementById('section-view'), svInner = SV.querySelector('.sv-inner');
  const navBtns = [...document.querySelectorAll('.site-nav button')];
  // the corner wordmark: SANDY / HEIDEBRECHT in the Artist area, SEENIK / DOME IMMERSION everywhere else
  function setMark(artist) {
    const mk = document.querySelector('.mark'), h1 = mk.querySelector('h1'), sp = mk.querySelector('span');
    const want = artist ? ['Sandy', 'Heidebrecht'] : ['Seenik', 'Dome Immersion'];
    if (mk.dataset.want === want[0] || (!mk.dataset.want && h1.textContent === want[0])) return;
    mk.dataset.want = want[0];
    // the mirror flip: the old name tips away, the new one flips over into place
    mk.getAnimations().forEach(x => x.cancel());
    const out = [{ transform: 'perspective(500px) rotateX(0deg)', opacity: 1 }, { transform: 'perspective(500px) rotateX(90deg)', opacity: 0 }];
    const inn = [{ transform: 'perspective(500px) rotateX(-90deg)', opacity: 0 }, { transform: 'perspective(500px) rotateX(0deg)', opacity: 1 }];
    mk.animate(out, { duration: 420, easing: 'cubic-bezier(.55,0,.75,.2)', fill: 'forwards' }).onfinish = () => {
      if (mk.dataset.want !== want[0]) return;
      h1.textContent = want[0]; sp.textContent = want[1]; if (typeof fitMark === 'function') fitMark();
      mk.animate(inn, { duration: 560, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'forwards' }).onfinish = () => { mk.getAnimations().forEach(x => x.cancel()); };
    };
    clearTimeout(mk._safe); mk._safe = setTimeout(() => {   // safety: never leave the wordmark hidden or half-turned
      if (mk.dataset.want !== want[0]) return;
      if (h1.textContent !== want[0]) { h1.textContent = want[0]; sp.textContent = want[1]; if (typeof fitMark === 'function') fitMark(); }
      mk.getAnimations().forEach(x => x.cancel());
    }, 1400);
  }
  function setNav(key) { document.body.dataset.spacePage = key; setMark(key === 'artist'); navBtns.forEach((b, i) => { if (b.dataset.go === key) { b.setAttribute('aria-current', 'page'); b.parentElement.style.setProperty('--ix', i); } else b.removeAttribute('aria-current'); }); }
  // --- placeholders, a different look for each section
  const ph = {
    film(seed, s = 600) {   // cinematic duotone: a lit figure-like shape, grain, vignette
      const c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
      let r = seed * 7919 + 13; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
      const h1 = 20 + rnd() * 40, h2 = 190 + rnd() * 40;
      const bg = g.createLinearGradient(0, 0, s, s); bg.addColorStop(0, `hsl(${h2} 35% 10%)`); bg.addColorStop(1, `hsl(${h1} 45% 16%)`); g.fillStyle = bg; g.fillRect(0, 0, s, s);
      const lx = s * (0.25 + rnd() * 0.5), ly = s * (0.3 + rnd() * 0.3);
      const lg = g.createRadialGradient(lx, ly, 0, lx, ly, s * 0.6); lg.addColorStop(0, `hsla(${h1} 80% 70% / .55)`); lg.addColorStop(1, 'hsla(0 0% 0% / 0)'); g.fillStyle = lg; g.fillRect(0, 0, s, s);
      g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.ellipse(lx + s * 0.08, s * 0.95, s * 0.18, s * 0.5, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(lx + s * 0.08, s * 0.42, s * 0.08, 0, Math.PI * 2); g.fill();
      const id = g.getImageData(0, 0, s, s), d = id.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 22; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(id, 0, 0);
      const vg = g.createRadialGradient(s / 2, s / 2, s * 0.3, s / 2, s / 2, s * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.7)'); g.fillStyle = vg; g.fillRect(0, 0, s, s);
      return c.toDataURL('image/jpeg', 0.8);
    },
    clips(seed) { return avStill(240 + seed * 23, seed, 600, 600); },   // kaleidoscope
    social(seed, s = 600) {   // muted video still: grey-blue water and sky, a small figure, grain
      const c = document.createElement('canvas'); c.width = s; c.height = s; const g = c.getContext('2d');
      let r = seed * 104729 + 7; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
      const hue = 195 + rnd() * 25, hz = s * (0.38 + rnd() * 0.2);
      const sky = g.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, `hsl(${hue} 14% 34%)`); sky.addColorStop(1, `hsl(${hue} 12% 58%)`); g.fillStyle = sky; g.fillRect(0, 0, s, hz);
      g.fillStyle = `hsl(${hue} 18% 22%)`; g.beginPath(); g.moveTo(0, hz); for (let x = 0; x <= s; x += s / 8) g.lineTo(x, hz - rnd() * s * 0.12); g.lineTo(s, hz); g.fill();
      const sea = g.createLinearGradient(0, hz, 0, s); sea.addColorStop(0, `hsl(${hue} 16% 40%)`); sea.addColorStop(1, `hsl(${hue} 20% 18%)`); g.fillStyle = sea; g.fillRect(0, hz, s, s - hz);
      g.strokeStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 14; i++) { const y = hz + rnd() * (s - hz); g.beginPath(); g.moveTo(rnd() * s, y); g.lineTo(rnd() * s, y + 2); g.stroke(); }
      const fx = s * (0.3 + rnd() * 0.4), fy = hz + (s - hz) * 0.45;
      g.fillStyle = 'rgba(20,24,28,.85)'; g.fillRect(fx - 3, fy - 18, 6, 18); g.beginPath(); g.arc(fx, fy - 22, 4, 0, Math.PI * 2); g.fill();
      g.fillStyle = `hsla(${(hue + 150) % 360} 25% 45% / .8)`; g.beginPath(); g.ellipse(fx + s * 0.08, fy - s * 0.22, s * 0.06, s * 0.02, -0.4, 0, Math.PI * 2); g.fill();
      const id = g.getImageData(0, 0, s, s), d = id.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(id, 0, 0);
      g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(s * 0.46, s * 0.44); g.lineTo(s * 0.56, s * 0.5); g.lineTo(s * 0.46, s * 0.56); g.closePath(); g.fill();
      return c.toDataURL('image/jpeg', 0.82);
    },
    photo(seed, w = 1600, h = 670) {   // widescreen landscape: sky, horizon, glow, grain
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
      let r = seed * 31337 + 3; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
      const hue = [205, 25, 280, 190, 340][seed % 5], hz = h * (0.5 + rnd() * 0.2);
      const sky = g.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, `hsl(${hue} 40% 8%)`); sky.addColorStop(1, `hsl(${hue + 20} 50% 34%)`); g.fillStyle = sky; g.fillRect(0, 0, w, hz);
      const sx = w * (0.2 + rnd() * 0.6), sun = g.createRadialGradient(sx, hz, 0, sx, hz, h * 0.6); sun.addColorStop(0, `hsla(${hue + 30} 80% 75% / .7)`); sun.addColorStop(1, 'hsla(0 0% 0% / 0)'); g.fillStyle = sun; g.fillRect(0, 0, w, h);
      g.fillStyle = `hsl(${hue} 35% 6%)`; g.beginPath(); g.moveTo(0, hz);
      for (let x = 0; x <= w; x += w / 24) g.lineTo(x, hz - rnd() * h * 0.12 * (seed % 2 ? 1 : 0.3)); g.lineTo(w, hz); g.lineTo(w, h); g.lineTo(0, h); g.fill();
      const sea = g.createLinearGradient(0, hz, 0, h); sea.addColorStop(0, `hsla(${hue + 20} 40% 30% / .35)`); sea.addColorStop(1, 'hsla(0 0% 0% / 0)'); g.fillStyle = sea; g.fillRect(0, hz, w, h - hz);
      const id = g.getImageData(0, 0, w, h), d = id.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 16; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(id, 0, 0);
      return c.toDataURL('image/jpeg', 0.8);
    },
    art(seed, w, h) {   // ink doodles on paper, in each drawing's own shape
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
      let r = seed * 2654435 + 11; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
      g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h);
      const color = seed % 3 !== 0, cx = w / 2, cy = h / 2;
      g.lineWidth = 1.6; g.strokeStyle = '#222';
      for (let k = 0; k < 9; k++) {
        const rx = (w * 0.42) * (1 - k / 10), ry = (h * 0.4) * (1 - k / 10);
        g.beginPath();
        for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.05) { const wob = 1 + 0.08 * Math.sin(a * (5 + (seed % 4)) + k); const x = cx + Math.cos(a) * rx * wob, y = cy + Math.sin(a) * ry * wob; a === 0 ? g.moveTo(x, y) : g.lineTo(x, y); }
        if (color) { g.fillStyle = `hsla(${(seed * 47 + k * 35) % 360} 60% 70% / .55)`; g.fill(); }
        g.stroke();
      }
      for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(cx + (rnd() - 0.5) * w * 0.7, cy + (rnd() - 0.5) * h * 0.7, 2 + rnd() * 6, 0, Math.PI * 2); g.stroke(); }
      return c.toDataURL('image/jpeg', 0.82);
    },
    object(s = 900) {   // a painted board, photographed: warm light, deep shadow
      const c = document.createElement('canvas'); c.width = s; c.height = s * 0.62; const g = c.getContext('2d'), h = c.height;
      const bg = g.createLinearGradient(0, 0, s, h); bg.addColorStop(0, '#2a2420'); bg.addColorStop(1, '#100d0c'); g.fillStyle = bg; g.fillRect(0, 0, s, h);
      g.save(); g.translate(s / 2, h / 2); g.rotate(-0.08);
      g.beginPath(); g.ellipse(0, 0, s * 0.44, h * 0.32, 0, 0, Math.PI * 2); g.clip();
      for (let i = 0; i < 12; i++) { g.fillStyle = `hsl(${i * 30} 75% 55%)`; g.beginPath(); g.moveTo(0, -h * 0.05); g.arc(0, -h * 0.05, s * 0.5, Math.PI + i * Math.PI / 12, Math.PI + (i + 1) * Math.PI / 12); g.fill(); }
      g.fillStyle = 'hsl(190 60% 45%)'; g.fillRect(-s, h * 0.02, s * 2, h); g.restore();
      g.fillStyle = 'rgba(255,255,255,.85)'; g.font = `600 ${h * 0.12}px Georgia, serif`; g.textAlign = 'center'; g.fillText('SANDY', s / 2, h * 0.52);
      return c.toDataURL('image/jpeg', 0.85);
    }
  };
  // --- the sections (real titles; images are placeholders until the originals arrive)
  const FILM_ITEMS = [['Speculo', '2026'], ['Tranquil', '2025'], ['Visiting Hours', '2024'], ['Invasion S03', '2024'], ['Under the Bridge', '2023'], ['The Watchful Eye', '2022'],
    ['Honor Society', '2021'], ['The Astronauts', '2020'], ['Love Guaranteed', '2018'], ['Loudermilk', '2018'], ['The Twilight Zone', '2018']];
  const CLIP_ITEMS = [['Laugh', '2020'], ['Own It', '2020'], ['Play', '2020'], ['Both Feet In', '2020'], ['The Way', '2020'], ['You Got This', '2020']];
  const REEL_ROWS = [
    { fx: 'mat-dark', k: 'Social media', t: 'Squamish Windsports', p: 'There is something so inspiring about watching people tap into the raw power of the wind in Squamish — the energy, the community, and the grace it takes to make kiting look effortless.', link: ['@squamishwindsports', 'https://www.instagram.com/squamishwindsports/'],
      v: [['reel-sws1', 'SWS Watch', '2024', '9 / 16'], ['reel-sws2', 'Fly As Me', '2025', '9 / 16'], ['reel-sws3', 'Here Comes the Sun', '2025', '9 / 16']] },
    { fx: 'window', k: 'Movement', t: 'Choreography &amp; Fitness', p: 'Feeling what the music is telling you, and letting the body say it back. I use step choreography to line people up with that expression, where movement and music become one.',
      v: [['reel-ch1', 'New Choreo', '2021', '9 / 16'], ['reel-ch2', 'Penthouse', '2024', '1 / 1', 'In memory of Gregg Hallaway · 1956–2026'], ['reel-ch3', 'Love on the Elliptical', '2021', '9 / 16']] },
    { fx: 'mat-light', k: 'Personal', t: 'Just for Fun', p: 'Adventures with friends in Squamish, Vancouver and Brazil, and finding my rhythm in these places. Sometimes the best footage comes from other people\'s cameras.',
      v: [['reel-fun1', 'Playland', '2021', '20 / 9'], ['reel-fun2', 'Squamish Days', '2021', '16 / 9'], ['reel-fun3', "Willy's Buggy", '2022', '16 / 9']] },
    { fx: 'gate', k: 'Pandemic', t: 'Video Clips', p: 'Therapy sessions I did with myself during Covid isolation. A visual language of symmetry, motion graphics and kaleidoscopic patterns.',
      v: [['clip-00', 'Laugh', '2020', '4 / 3'], ['clip-01', 'Own It', '2020', '4 / 3'], ['clip-04', 'The Way', '2020', '4 / 3'], ['clip-05', 'You Got This', '2020', '4 / 3']] }
  ];
  const SOCIAL_ITEMS = [["It's So Easy", 'Squamish Windsports'], ['Canada Day Clips', 'Squamish Windsports'], ['Last Week of the Season', 'Squamish Windsports'], ['SWS Demo Days', 'Squamish Windsports'], ['Playland', 'Personal Edit'], ["Willy's Buggy", 'Personal Edit']];
  const ART_SIZES = [[1200, 932], [1190, 914], [1200, 874], [1200, 1019], [1398, 966], [1186, 1564], [1200, 942], [1562, 1234], [1580, 1238], [1392, 962], [1584, 1232], [1570, 1202], [1198, 848], [1028, 1204], [1200, 869], [1200, 960], [956, 1208], [1580, 1226], [906, 1202], [1200, 956], [1200, 878], [1582, 1210], [1198, 936], [1244, 1576], [1582, 1234], [1242, 1600], [1590, 1156], [1576, 1188]];   // real drawings, art-01 … art-28
  const ART_COL = [["ac-00", 1100, 850], ["ac-01", 1100, 850], ["ac-02", 1100, 850], ["ac-03", 1100, 850], ["ac-04", 1100, 850], ["ac-05", 1100, 850], ["ac-06", 1100, 850], ["ac-07", 1100, 850], ["ac-08", 1100, 850], ["ac-09", 1100, 850], ["ac-10", 1100, 850], ["ac-11", 1100, 850]], ART_BW = [["ab-00", 1100, 850], ["ab-01", 1100, 850], ["ab-02", 1100, 850], ["ab-03", 1100, 850], ["ab-04", 1100, 850], ["ab-15", 1100, 850], ["ab-05", 1100, 850], ["ab-06", 1100, 850], ["ab-07", 1100, 850], ["ab-08", 1100, 850], ["ab-09", 1100, 850], ["ab-10", 1100, 850], ["ab-11", 1100, 850], ["ab-12", 1100, 850], ["ab-14", 1100, 850]];   // colour row moves left→right, black & white right→left
  const even2 = txt => { const w = txt.split(' '); let best = null;
    for (let k = 1; k < w.length; k++) { const a = w.slice(0, k).join(' '), b = w.slice(k).join(' '), d = Math.abs(a.length - b.length); if (!best || d < best[0]) best = [d, a, b]; }
    const N = Math.max(best[1].length, best[2].length);
    return [best[1], best[2]].map(l => `<span class="ev" style="--n:${l.length};--N:${N}">${l}</span>`).join(''); };   // two even lines, no taper
  const evenPh = txt => { const w = txt.split(' '), n = w.length, M = Math.max(28, Math.floor((Math.min(innerWidth, 760) - 32) / (14.5 * .5) * .99)),   /* phone paragraphs: Plex Sans at 14.5 px */ L = (a, b) => w.slice(a, b).join(' ').length;   // phone: the fewest lines that fit, as even as possible
    for (let k = 1; k <= 30; k++) { const t = txt.length / k; let D = Array(n + 1).fill(null); D[0] = [0, []];
      for (let i = 1; i <= k; i++) { const N = Array(n + 1).fill(null);
        for (let j = 1; j <= n; j++) for (let p = 0; p < j; p++) { if (!D[p]) continue; const l = L(p, j); if (l > M) continue; const c = D[p][0] + (l - t) ** 2; if (!N[j] || c < N[j][0]) N[j] = [c, D[p][1].concat(j)]; }
        D = N; }
      if (D[n]) { let a = 0; const ls = D[n][1].map(b => { const l = w.slice(a, b).join(' '); a = b; return l; }), N = Math.max(...ls.map(l => l.length)); return ls.map(l => `<span class="ev-ph" style="--n:${l.length};--N:${N}">${l}</span>`).join(''); } }
    return ''; };
  const evenBoth = txt => even2(txt) + evenPh(txt);
  const ART_TEXT = 'Meditative work done in pen and ink, coloured pencil and watercolour pencil, made between 1995 and 2016. Every unexpected turn becomes part of the design, and the pattern follows it somewhere new.';
  const PROJ_SETS = {1: [["The Set", [1], 0, [2, 3, 4, 5]]], 2: [["Home", [0], 5, [1, 2, 3, 4]], ["Flowers Freezing Time Lapse", [6], 13, [7, 8, 9, 10, 11, 12]], ["Frozen Behind Glass", [14], 21, [15, 16, 17, 18, 19, 20]], ["Underwater", [22], null, [23, 24, 25, 26]], ["The Visiting Room", [27], 32, [28, 29, 30, 31]], ["Lantern Dance", [33], null, [34, 35]], ["Mirror Floor & Denna Art", [36], null, [37, 38, 39, 40]]], 3: [["Nikhil's Private Command Centre", [0], 5, [1, 2, 3, 4]], ["Military Habitat", [6], 22, [7, 8, 9, 10, 11, 12, "h03-13", 14, 15, 16, 17, 18, 19, 20, 21]], ["Art Studio", [23], 26, [24, 25]], ["London Council Flats 1989", [27], 38, [28, 29, 30, 31, 32, 33, 34, 35, 36, 37]], ["Insurance Office", [39], 46, [40, 41, 42, 43, 44, 45]], ["Outpost 17: Main Room", [47], 54, [48, 49, 50, 51, 52, 53]], ["Scout's Quarters", [55], 64, [56, 57, 58, 59, 60, 61, 62, 63]], ["Empty Office", [65], null, [66, 67]], ["Coast Mansion", [68], null, [69, 70, 71, 72, 73, 74]], ["Nikhil's Office", [75], null, [76, 77, 78, 79, 80, 81]], ["Hollander's Office", [82], null, [83, 84, 85, 86]]], 4: [["Bullpen", [0], null, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]], ["Penthouse", [13], null, [14, 15, 16, 17, 18, 19]]], 5: [["Art Class", [10], null, [11, 12, 13, 14, 15, 16, 17, 18]], ["Police Bullpen", [19], null, [20, 21, 22, 23, 24, 25]], ["Scott's Apartment", [1], null, [2, 3, 4, 5, 6, 7, 8, 9]]], 6: [["School Newsroom", [0], null, [1, 2, 3, 4, 5, 6, 7, 8]], ["Nerd Cave Dream Sequence", [9], null, [10, 11, 12, 13]], ["Guidance Counselor Office", [14], null, [15, 16, 17, 18, 19, 20, 21, 22]], ["Green Room", [23], null, [24, 25, 26, 27]], ["Bowling Alley", [28], null, [29, 30]]], 7: [["Matilda AI", [0], null, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]], ["Greenhouse Module", [11], null, [12, 13, 14, 15, 16, 17, 18, 19]], ["Cargo Bay Module", [20], null, [21, 22, 23, 24, 25, 26, 27, 28, 29, 30]], ["Living Quarters Module", [31], null, [32, 33, 34, 35, 36, 37, 38, 39]], ["Lab Module", [40], null, [41, 42, 43, 44, 45, 46, 47, 48, 49, 50]], ["Conference Room", [51], null, [52, 53, 54, 55, 56, 57, 58, 59]], ["Faraday Cage", [60], null, [61, 62, 63, 64, 65, 66]]], 8: [["Law Office", [0], null, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]], ["Ariana's House", [22], null, [23, 24, 25, 26, 27, 28, 29, 30]], ["Oliver's Bedroom", [15], null, [16, 17, 18, 19, 20, 21]]], 9: [["Church Fair", [0], null, [1, 2, 3, 4, 5, 6]], ["Sensitivity Training Room", [7], null, [8, 9, 10, 11, 12, 13]], ["Phone Store", [14], null, [15, 16]]], 10: [["Smith's Grocery", [0], null, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]], ["Airport Convenience Store", [13], 18, [14, 15, 16, 17]]]};   // per set: name, hero(es), concept board, gallery (Invasion S03, in portfolio order)
  const PROJ_TOP = { 5: 'top-05' };   // a concept board for the whole project, shown on its own above the sets
  const SPEC_VIDS = [['LOUPE', "Grace's fictional Instagram-style feed"], ['THREDD', 'A fictional Reddit app, dark / green theme'], ['REAL_YOU', 'Lock-screen glitch and reveal, notification stack'], ['SIT_ALONE', 'Ritual title card with a glitch reveal into a 5:49 lock screen'], ['EMAIL', "Grace's inbox, a rejection chain of emails"]];
  const IMG = n => 'img/' + n + '.jpg', P2 = i => String(i).padStart(2, '0');
  const GAL = [0, 6, 41, 87, 20, 26, 31, 67, 31, 17, 19];   // gallery images per film credit (from the portfolio)
  const SOC_YT = ['ghDde60PnqQ', '6R8P0X7psjc', 'n8nmUN3zrAs', 'iZkt3YqgZ5g', 'jV_xOIiUoDk', 'Moux2gPuZik'];
  const tile = (src, t, s) => `<button type="button" class="sq" data-t="${t}" data-s="${s}"><img alt="" src="${src}"><span class="cap"><span>${t}</span><em>${s}</em></span></button>`;
  const FILM_INFO = {
    'Speculo': { credits: [['Director', 'Jon Joffin'], ['Production Designer', 'Sandy Heidebrecht']], text: "Speculo follows a struggling model who keeps losing jobs to her rival. When she tries a viral mirror ritual, she awakens a twisted version of herself that begins to haunt her. Recently shot and now in post-production, it releases in 2027. I designed the sets and created the playback using Claude Code. Stills to come after the film releases.",
      note: "Every interface was designed to work as a real app on my phone. For Loupe, I made videos from footage shot on the day, integrated the stills, and added the SkyTrain poster I created, also from stills taken that same day. The turnaround was fast. I also built Thredd, a fake Reddit page, Grace's lock screen with its notifications and mysterious messages, and her inbox of rejection emails.",
      concepts: [["Grace's House", ['sp-house']], ['Talent Agency', ['sp-agency']], ['Photo Shoots', ['sp-shoots']], ['SkyTrain', ['sp-sky']]] },
    'Tranquil': { credits: [['Director', 'Miguel Barbosa'], ['Production Designer', 'Sandy Heidebrecht']], text: "Tranquil is an action-thriller that follows three intelligence specialists investigating a senator's mysterious disappearance. The house was a white canvas, and I got to fine-tune it with elements that spoke to the character. It was a great experience working with this director." },
    'Visiting Hours': { credits: [['Director', 'Jon Joffin'], ['Production Designer', 'Sandy Heidebrecht']], text: "Visiting Hours is a music video for Jon Bryant. He created a beautiful song about how precious our time is, and how fleeting life can be. It's the story of a couple's relationship, as he watches her drift in and out of a catatonic state, trapped inside herself. I had the idea to freeze flowers in ice, film them melting and reverse it. It was great to have so many ideas supported by such a talented team." },
    'Invasion S03': { credits: [['Network', 'Apple TV+']], key: 'key-03', text: 'An ambitious science-fiction drama about an alien invasion of Earth. We made sophisticated, high-end sets, from a private command centre to a custom-designed military habitat. It\'s one thing to have an idea, but you need the resources to make it real, and this show had them, including Production Designer Simon Rogers.' },
    'Under the Bridge': { credits: [['Network', 'Hulu']], key: 'key-04', text: "Under the Bridge is based on the true story of Reena Virk, a 14-year-old girl murdered near Victoria in 1997. As a period piece set in the 90s, it called for a level of authenticity that did justice to what really happened. I was only on this show for a short time, but I've built a few bullpens in my career, and this was a great one to make with designer Jen Morden." },
    'The Watchful Eye': { credits: [['Network', 'Freeform']], key: 'key-05', text: "The Watchful Eye is a mystery-thriller about a young woman who takes a job as a live-in nanny in a wealthy Manhattan building full of secrets. The art class was a fun one to make, a dreamy, playful place I would have loved to play in as a child. I enjoy making these living sets because they describe how the characters coexist within them; you're telling the story by creating the environment it lives in." },
    'Honor Society': { credits: [['Network', 'Paramount+']], key: 'key-06', text: "Honor Society is a Paramount+ comedy with very character-driven sets. I block in the key large pieces first, then tell the story on top with smaller elements. For the yearbook, I found a stack of generic books and had the art department make a cover. These shows are like runaway trains, so when you see an opportunity, you have to make it happen." },
    'The Astronauts': { credits: [['Network', 'Nickelodeon']], key: 'key-07', text: "The Astronauts is a Nickelodeon series about five kids who are accidentally launched into space. When production resumed after Covid, I took over as Set Decorator, and my biggest task was building Matilda, the AI that takes over the ship. She had to be both organic and artificial, living elements inside a technical structure. Bringing her to life was a huge responsibility and deeply rewarding." },
    'Love Guaranteed': { credits: [['Network', 'Netflix']], key: 'key-08', text: "Love, Guaranteed is a Netflix romantic comedy with a very playful script. The law office was a big set, built as a series of smaller spaces: her office, a waiting room, a little coffee area. It was fun to create these areas within a larger space, so the actors could live inside it and the action in the script had room to play out." },
    'Loudermilk': { credits: [['Network', 'AT&amp;T Audience Network']], key: 'key-09', text: "Loudermilk is a comedy created by the Farrelly Brothers. The sensitivity training room needed a lot of ironic, comedic elements, and it was a great set to put together. For the church fair, I had the idea of using blow-up prizes: they saved money and filled a bigger footprint. On a budget, you think about the cost per footprint of every item." },
    'The Twilight Zone': { credits: [['Network', 'CBS All Access']], key: 'key-10b', text: "The Twilight Zone is Jordan Peele's revival of the classic anthology series. My two favourite sets were colour-blocked. I didn't know the technique at the time, and now I constantly think about how I use colour, when to use it and when not to. Only a show like The Twilight Zone could push it this far, and it looked incredible on camera. Colour is vital to telling a story, and really fun to play with." }
  };
  const VIDEO_TEXT = ['Made during the pandemic: therapy sessions in digital media, illustrating inner dialogue and self-discovery.', 'A visual language of symmetry, flow and kaleidoscopic patterns, every decision aligns with the music.'];
  const frameHTML = (src, t, s, w, ar, extra = '') => `<button type="button" class="fr${extra}" style="--w:${w};--ar:${ar}" data-t="${t}" data-s="${s}"><img alt="" src="${src}"><span class="cap"><span>${t}</span><em>${s}</em></span></button>`;
  const IMGP = k => (innerWidth <= 760 ? 'img/ph/photo-' : 'img/photo-') + k + '.jpg';   /* Oct 27: phones get their own sharp copies of the album photos, made at the size the phone shows them */
  const PHV = i => '?v=4';   /* Oct 27: every album photo upscaled in Topaz */
  const PHOTO_ORDER = [11, 1, 6, 3, 10, 2, 9, 5, 7, 4, 32, 24, 14, 15, 12, 13, 16, 17, 18, 19, 20, 21, 22, 31, 27, 29, 30, 26, 25, 23, 33, 8];   // the photo order, by contact-sheet number; the first one is shown big
  const PHOTO_SEQ = (() => {   /* Oct 26: Sandy's favourites play first, shuffled: 6 and 2 never in the first three (they are used elsewhere on the site); 10 and 4 never back to back; then the rest, shuffled */
    const sh = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const L = k => PHOTO_ORDER[k - 1];   /* Sandy's numbers are the ones shown on the page: "Photograph 3" etc. */
    const ok = a => a.every((n, i) => !(i && ((n === L(10) && a[i - 1] === L(4)) || (n === L(4) && a[i - 1] === L(10)))));
    const FAV = [3, 1, 7, 12, 5, 6, 2, 10, 4].map(L);
    let first, favs; do { first = sh(FAV.filter(n => n !== L(6) && n !== L(2))).slice(0, 3); favs = first.concat(sh(FAV.filter(n => !first.includes(n)))); } while (!ok(favs));
    let rest; do { rest = sh(PHOTO_ORDER.filter(n => !FAV.includes(n))); } while (!ok(favs.concat(rest)));
    return favs.concat(rest); })();
  const frameL = (src, t, s2, w, ar, attrs = '', extra = '') => `<button type="button" class="frl${extra}" style="--w:${w};--ar:${ar}" data-t="${t}" data-s="${s2}" ${attrs}><span class="m"><img alt="" src="${src}"></span><span class="lab"><span>${t}</span><em>${s2}</em></span></button>`;
  const strip = (frames, w, centre) => `<div class="fs" style="--fs-w:${w}"><div class="sprockets" aria-hidden="true"></div><div class="row${centre === 'left' ? ' left' : centre ? ' centre' : ''}">${frames.join('')}</div><div class="sprockets" aria-hidden="true"></div></div>`;
  const filmImgs = FILM_ITEMS.map((_, i) => IMG('film-' + P2(i)) + '?v=6');
  function featureHTML(i) {
    const [t, y] = FILM_ITEMS[i], inf = FILM_INFO[t] || { credits: [] };
    return `<div class="big"><img alt="" src="${filmImgs[i]}"></div><div class="info"><span>${y}</span><h3>${t}</h3>
      <dl>${inf.credits.map(([k, v]) => `<dt>${k === 'Production Designer' ? '<span class="dk">Production </span>Designer' : k}</dt><dd>${v}</dd>`).join('')}</dl>
      ${inf.list ? `<ul>${inf.list.map(x => `<li>${x}</li>`).join('')}</ul>` : `<p>Write-up coming: a line or two on what you did on ${t}.</p>`}</div>`;
  }
  // Film Work: one featured, the other ten in two strips of five; clicking a frame swaps it into the feature
  let filmOrder = FILM_ITEMS.map((_, i) => i);
  const FW_SQ = 'calc((var(--vw, 100vw) - 48px - 4 * var(--tile-gap)) / 5)';
  function filmStrips() {
    const fr = i => frameHTML(filmImgs[i], FILM_ITEMS[i][0], FILM_ITEMS[i][1], FW_SQ, '1').replace('class="fr', `data-i="${i}" class="fr`);
    const rest = filmOrder.slice(1), w = 'calc(5 * ' + FW_SQ + ' + 4 * var(--tile-gap) + 40px)';
    return strip(rest.slice(0, 5).map(fr), w) + strip(rest.slice(5).map(fr), w);
  }
  const PAGES = {
    film: { title: 'Film Work', back: 'artist', spaced: true, render: () => {
      const w = 'calc((var(--vw, 100vw) - 48px - 3 * var(--tile-gap)) / 4)';
      const f = FILM_ITEMS.map(([t, y], i) => frameL(filmImgs[i], t, y, w, '3 / 4', `data-proj="${i}"`));
      const fi = FILM_ITEMS.slice(0, 3).map(([t, y], i) => frameL(filmImgs[i], t, y, w, '3 / 4', `data-proj="${i}"`));   // the same size as the Commercial frames
      return `<p class="reel-intro fw-block"><span>Since 2013 I've worked in film and television with IATSE, learning many roles in set</span><span>decoration under real pressure and real deadlines. I build each set digitally first, so</span><span>producers and directors can see the world before it's made, and then we build it for real.</span>${evenPh("Since 2013 I've worked in film and television with IATSE, learning many roles in set decoration under real pressure and real deadlines. I build each set digitally first, so producers and directors can see the world before it's made, and then we build it for real.")}</p><p class="reel-intro fw-sets">Here are some of the sets we've created</p>
        <section class="fw-sec fw-indie-sec"><div class="sec-head fw-ruled"><span class="kicker">01 · Short film</span><h3>Independent</h3></div>
          <div class="fs fw-indie-fs" style="--fs-w:100%"><div class="sprockets" aria-hidden="true"></div><div class="row fw-indie"><div class="fw-card"><p class="fw-card-t">Production<br class="ph-br"> Designer</p><p class="fw-just"><span>Film people find solutions,</span><span>making the impossible real.</span><span>It's amazing what a small</span><span>team of professionals can do.</span></p></div>${fi.join('')}</div><div class="sprockets" aria-hidden="true"></div></div></section>
        <section class="fw-sec"><div class="sec-head"><span class="kicker">02 · Film &amp; television</span><h3>Commercial</h3></div><div class="fw-two">${strip(f.slice(3, 7), '100%')}${strip(f.slice(7, 11), '100%')}</div><div class="fw-one">${strip(f.slice(3, 11), '100%', 'left')}</div></section>
        <div class="fw-end"><button type="button" class="fw-go" data-go="contact">Contact</button><button type="button" class="fw-go" data-go="resume">CV</button></div>`; } },
    clips: { title: 'Video Clips', sub: 'Made in the pandemic', back: 'artist', spaced: true, render: () => {
      const cell = ([t, y], i) => `<button type="button" class="reel clip" data-vid="vid/clip-${P2(i)}.mp4" data-ar="16 / 9" data-t="${t}" data-s="${y}"><span class="lab">${t}<em>${y}</em></span><span class="m"><img alt="" loading="lazy" src="${IMG('clip-' + P2(i))}"></span></button>`;
      const strip3 = list => `<div class="reel-strip clip-strip"><div class="sprockets" aria-hidden="true"></div><div class="reel-row">${list.join('')}</div><div class="sprockets" aria-hidden="true"></div></div>`;
      const f = CLIP_ITEMS.map(cell);
      return `<div class="clip-head"><div class="slate"><span class="slate-v"><span class="dk">Therapy sessions in digital media, illustrating inner dialogue and self-discovery.</span>${evenPh('Therapy sessions in digital media, illustrating inner dialogue and self-discovery.')}</span></div><h3 class="art-head"><span class="dk">A visual language of symmetry, flow and kaleidoscopic patterns.</span>${evenPh('A visual language of symmetry, flow and kaleidoscopic patterns.')}</h3></div><section class="fx-gate clip-sec">${strip3(f.slice(0, 3))}${strip3(f.slice(3))}</section>`; } },
    social: { title: 'Digital Media', back: 'artist', spaced: true, render: () => `<p class="reel-intro"><span>What's the soundtrack to your life right now?</span><span>Every moment is telling a story, and it's really fun to capture.</span>${evenPh("What's the soundtrack to your life right now? Every moment is telling a story, and it's really fun to capture.")}</p>` + REEL_ROWS.map((r, ri) => `<section class="reel-sec fx-${r.fx}">
        <div class="reel-txt"><span class="kicker">${P2(ri + 1)} · ${r.k}</span><h3>${r.t}</h3><p><span class="dk">${r.p}</span>${evenPh(r.p)}</p>${r.link ? `<a href="${r.link[1]}" target="_blank" rel="noopener">${r.link[0]} ↗</a>` : ''}</div>
        <div class="reel-strip"><div class="sprockets" aria-hidden="true"></div><div class="reel-row">${r.v.map(([id, t, y, ar, note]) => `<button type="button" class="reel" data-vid="vid/${id}.mp4" data-ar="${ar}"${note ? ` data-note="${note}"` : ''} data-t="${t}" data-s="${y}"><span class="lab">${t}<em>${y}</em></span><span class="m"><img alt="" ${r.fx === 'gate' ? '' : 'loading="lazy" '}src="${IMG(id)}?v=10"></span></button>`).join('')}</div><div class="sprockets" aria-hidden="true"></div></div>
      </section>`).join('') },
    photo: { title: 'Art & Photography', back: 'artist', spaced: true, render: () => {
      const w = 'calc((var(--vw, 100vw) - 48px - 3 * var(--tile-gap)) / 4)';
      const f = PHOTO_ORDER.map((n, k) => { const i = n - 1; return frameHTML(IMGP(P2(i)) + PHV(i), 'Photograph ' + (k + 1), 'Photography', w, '2.39 / 1', n === PHOTO_SEQ[0] ? ' sel' : '').replace('class="fr', `data-p="${i}" data-k="${k}" class="fr`); });
      return `<p class="reel-intro">${evenBoth('From the North Shore mountains to sunsets in Brazil, Belize and Mexico: snapshots of colour and light. Looking through a lens of wonder. Beauty lives everywhere, and in all things.')}</p><div class="pano"><div class="view" id="pano-view"><img alt="" src="${IMGP(P2(PHOTO_SEQ[0] - 1)) + PHV(PHOTO_SEQ[0] - 1)}"></div><button type="button" class="pano-nav prev" aria-label="Previous photograph"></button><button type="button" class="pano-nav next" aria-label="Next photograph"></button><div class="meta"><span id="pano-t">Photograph ${PHOTO_ORDER.indexOf(PHOTO_SEQ[0]) + 1}</span><span>${PHOTO_ORDER.length} photographs</span></div></div>
        <div class="ph-roll">${strip(f.concat(f), 'calc(6 * ' + w + ' + 5 * var(--tile-gap) + 40px)', 'left')}</div>` + PAGES.art.render('under-photo'); } },
    proj: { title: '', back: 'film', render: (i) => {
      const [t, y] = FILM_ITEMS[i], inf = FILM_INFO[t] || { credits: [] };
      const G = k => IMG('g' + P2(i) + '-' + P2(k)) + '?v=4';
      const gal = PROJ_SETS[i] ? '' : Array.from({ length: GAL[i] || 0 }, (_, k) => `<button type="button" class="gp" data-t="${t}" data-s="${y}"><img loading="lazy" alt="" src="${G(k)}"></button>`).join('');
      const sets = PROJ_SETS[i] ? PROJ_SETS[i].map(([name, heroes, board, more]) => {
        const hero = heroes.map(h => `<button type="button" class="gp set-hero" data-t="${name}" data-s="${t}"><img loading="lazy" alt="" src="${IMG('h' + P2(i) + '-' + P2(h))}?v=2"></button>`).join('');
        const left = hero;   // the concept board is now the first frame on the roll, so each set stays tight
        const rest = (board != null ? [board] : []).concat(more).map(k => `<button type="button" class="gp set-still" data-t="${name}" data-s="${k === board ? 'Concept board' : t}"><img loading="lazy" alt="" src="${typeof k === 'string' ? IMG(k) : G(k)}"></button>`).join('');
        return `<section class="set"><h3 class="fw-group">${name}</h3><div class="set-body"><div class="set-main">${left}</div><div class="set-side"><div class="set-scroll">${rest}</div></div></div></section>`;
      }).join('') : '';
      const reel = (cls, items) => `<div class="pj-reel ${cls}"><div class="pj-sp" aria-hidden="true"></div><div class="pj-row">${items.map(([m, t, d]) => `<figure class="pj-item"><div class="pj-m">${m}</div><figcaption><b>${t}</b><span>${d}</span></figcaption></figure>`).join('')}</div><div class="pj-sp" aria-hidden="true"></div></div>`;
      return `<div class="proj wide${inf.key ? '' : ' poster'} k${i}"><div class="m"><img alt="" style="--ty:${['46%', '40%', '14%'][i] || '50%'}" src="${inf.key ? IMG(inf.key) : filmImgs[i]}"></div><div class="info"><span>${y}</span>
        <dl>${inf.credits.map(([k, v]) => `<dt>${k === 'Production Designer' ? '<span class="dk">Production </span>Designer' : k}</dt><dd>${v}</dd>`).join('')}</dl>
        ${inf.list ? `<ul>${inf.list.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
        <button type="button" class="pj-info" aria-expanded="false">Info</button><p><span class="dk">${inf.text || `Write-up coming: your role on ${t} and what you did.`}</span>${evenPh(inf.text || `Write-up coming: your role on ${t} and what you did.`)}</p>${inf.link ? `<a class="pj-link" href="${inf.link[1]}" target="_blank" rel="noopener">${inf.link[0]} ↗</a>` : ''}</div></div>${gal ? `<div class="gal">${gal}</div>` : ''}${inf.note ? `<section class="pj-con"><h3 class="fw-group">Grace's Phone</h3><button type="button" class="pj-info" aria-expanded="false">Info</button><p class="pj-note"><span class="dk">${inf.note}</span>${evenPh(inf.note)}</p>` : ''}${i === 0 ? reel('pj-phones', SPEC_VIDS.map(([n, d]) => [`<video src="vid/spec-${n}.mp4" poster="${IMG('spec-' + n)}" muted loop playsinline autoplay preload="auto" data-vid="vid/spec-${n}.mp4" data-ar="1080 / 2340" data-t="${n.replace('_', ' ')}" data-s="${d}" style="cursor:zoom-in"></video>`, n.replace('_', ' '), d + '<span class="pj-ctl"><button type="button" class="pj-pp" aria-label="Pause"></button><span class="pj-bar"><i></i></span></span>'])) : ''}${inf.note ? '</section>' : ''}${i === 1 ? reel('pj-tq', [[`<a href="https://www.tranquil.mov/" target="_blank" rel="noopener" style="display:contents"><img alt="" src="img/tq-poster.jpg"></a>`, '', ''], [`<a href="https://www.tranquil.mov/" target="_blank" rel="noopener" style="display:contents"><img alt="" src="img/tq-film.jpg"><span class="pj-play" aria-hidden="true"></span></a>`, '', '']]) : ''}${i === 2 ? reel('pj-wide', [[`<span data-vid="vid/vh-film.mp4" data-ar="1920 / 804" data-t="Visiting Hours" style="display:contents;cursor:pointer"><img alt="" style="cursor:pointer" src="${IMG('vh-film')}"><span class="pj-play" aria-hidden="true" style="cursor:pointer"></span></span>`, 'Visiting Hours', ''], [`<span data-vid="vid/vh-bts.mp4" data-ar="1920 / 1012" data-t="Behind the Scenes" style="display:contents;cursor:pointer"><img alt="" style="cursor:pointer" src="${IMG('vh-bts')}"><span class="pj-play" aria-hidden="true" style="cursor:pointer"></span></span>`, 'Behind the Scenes', '']]) : ''}${inf.concepts ? inf.concepts.map(([n, l]) => `<section class="pj-con"><h3 class="fw-group">${n}</h3><div class="pj-reel pj-cr${l.length === 1 ? ' one' : ''}"><div class="pj-sp" aria-hidden="true"></div><div class="pj-row">${l.map(m => `<button type="button" class="gp pj-cb" data-t="${t}" data-s="${n} · concept"><img loading="lazy" alt="" src="${IMG(m)}"></button>`).join('')}</div><div class="pj-sp" aria-hidden="true"></div></div></section>`).join('') : ''}${sets ? `<div class="sets">${PROJ_TOP[i] ? `<section class="set set-concept"><h3 class="fw-group">Concept</h3><button type="button" class="gp" data-t="${t}" data-s="Concept board"><img loading="lazy" alt="" src="${IMG(PROJ_TOP[i])}?v=6"></button></section>` : ''}${sets}</div>` : ''}`; } },
    art: { title: 'Art', back: 'artist', spaced: true, render: (sub) => {
      const roll = (list, dir, secs, kind) => { const t = list.map(([n, w, h]) => `<button type="button" class="ap" style="--ar:${w} / ${h}" data-t="Art" data-s=""><img alt="" src="${IMG(n)}?v=5"></button>`).join('');
        return `<div class="fs art-roll" data-kind="${kind}"><div class="sprockets" aria-hidden="true"></div><div class="mq"><div class="mq-track ${dir}" style="animation-duration:${secs}s${kind === 'bw' ? `;animation-delay:-${(secs * .37).toFixed(1)}s` : ''}">${t}${t}</div></div><div class="sprockets" aria-hidden="true"></div></div>`; };
      const txt = `<p class="art-text">${evenBoth(ART_TEXT)}</p>`;
      if (sub === 'under-photo') return `<div class="art-gap" aria-hidden="true"></div><div class="art-words art-top">${txt}</div>
        <div class="art-rolls">${roll(ART_BW, 'ltr', 50, 'bw')}</div>
        <div class="art-words"><h3 class="art-head">There are no <em>mistakes</em>, only new directions</h3></div>
        <div class="art-rolls">${roll(ART_COL, 'rtl', 40, 'col')}</div>`;
      return `<div class="art-rolls">${roll(ART_COL, 'ltr', 40, 'col')}</div>
        <div class="art-words"><h3 class="art-head">There are no <em>mistakes</em>, only new directions</h3><p class="art-text">${ART_TEXT.split(/(?<=\.) /).map(t => `<span>${t}</span>`).join(' ')}</p></div>
        <div class="art-rolls">${roll(ART_BW, 'rtl', 50, 'bw')}</div>`; } },
    resume: { title: 'Experience', back: 'film', spaced: true, render: () => `<div class="reel-strip cv-strip"><div class="sprockets" aria-hidden="true"></div><div class="cv-row">${[0, 1].map(k => `<button type="button" class="cv-pg" data-t="Resume" data-s="Page ${k + 1}"><span class="lab">Page ${k + 1}</span><span class="m"><img alt="Sandy Heidebrecht CV, page ${k + 1}" src="${IMG('resume-0' + k)}?v=3"></span></button>`).join('')}</div><div class="sprockets" aria-hidden="true"></div></div>` },
    contact: { title: 'Contact', back: 'artist', spaced: true, render: () => `<div class="contact-wrap ct-sleek"><div class="contact-pic"><img alt="Sandy Heidebrecht" src="${IMG('contact')}?v=2"></div><button type="button" class="ct-open">Send a message</button><form class="cform st-form" data-to="artist" novalidate>
          <label class="sf"><input name="name" type="text" autocomplete="name" placeholder="Name" required><i aria-hidden="true"></i></label>
          <label class="sf"><input name="email" type="email" autocomplete="email" placeholder="Email" required><i aria-hidden="true"></i></label>
          <label class="sf"><textarea name="message" rows="2" placeholder="Message" required></textarea><i aria-hidden="true"></i></label>
          <button type="submit"><span>Send</span></button><p class="sent" hidden></p></form><div class="contact-extra"><span class="contact-mail">sandy@seenik.studio</span><div class="socials"><a href="https://www.facebook.com/sandy.heidebrecht" target="_blank" rel="noopener" aria-label="Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.6c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.3v3.2h2.8V22h3.4z"/></svg></a><a href="https://www.instagram.com/sandybeaches23/" target="_blank" rel="noopener" aria-label="Instagram"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2zm0 1.8c-3.1 0-3.5 0-4.7.1-1.1.1-1.7.2-2.1.4-.5.2-.9.4-1.3.8-.4.4-.6.8-.8 1.3-.2.4-.3 1-.4 2.1C2.6 9.9 2.6 10.3 2.6 12s0 2.1.1 3.3c.1 1.1.2 1.7.4 2.1.2.5.4.9.8 1.3.4.4.8.6 1.3.8.4.2 1 .3 2.1.4 1.2.1 1.6.1 4.7.1s3.5 0 4.7-.1c1.1-.1 1.7-.2 2.1-.4.5-.2.9-.4 1.3-.8.4-.4.6-.8.8-1.3.2-.4.3-1 .4-2.1.1-1.2.1-1.6.1-4.7s0-3.5-.1-4.7c-.1-1.1-.2-1.7-.4-2.1-.2-.5-.4-.9-.8-1.3-.4-.4-.8-.6-1.3-.8-.4-.2-1-.3-2.1-.4C15.5 4 15.1 4 12 4zm0 3.1a4.9 4.9 0 110 9.8 4.9 4.9 0 010-9.8zm0 8.1a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4zm5.1-8.3a1.1 1.1 0 110-2.3 1.1 1.1 0 010 2.3z"/></svg></a><a href="https://www.youtube.com/@innerpeaces1799" target="_blank" rel="noopener" aria-label="YouTube"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.6 7.2a2.5 2.5 0 00-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 002.4 7.2C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 001.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 001.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15V9l5.2 3L10 15z"/></svg></a></div></div></div>` },
    studio: { title: 'The Studio', back: null, spaced: true, render: () => `<div class="mir-sing mir-top st-top-say"><p class="mir-big">Seenik brings a music-driven story arc to the fulldome</p></div><div class="mir-sing mir-top st-top-desk"><p class="mir-big">Seenik brings a music-driven story arc</p><p class="mir-small">to the fulldome</p></div>
        <div class="st-stage"><div class="st-top"><div class="st-lead"><img class="st-logo" alt="Seenik" draggable="false" src="preview/space-img/logo-alpha-2x.png"><p class="st-ph-txt">${evenPh("Seenik brings a music-driven story arc to the fulldome medium, grounded in earth imagery and the geometric patterns that exist all around and inside of us.")}</p></div><div class="st-dform"><form class="cform st-form" data-to="studio" novalidate>
          <h3>Contact</h3>
          <label class="sf"><input name="name" type="text" autocomplete="name" placeholder="Name" required><i aria-hidden="true"></i></label>
          <label class="sf"><input name="email" type="email" autocomplete="email" placeholder="Email" required><i aria-hidden="true"></i></label>
          <label class="sf"><textarea name="message" rows="2" placeholder="Message" required></textarea><i aria-hidden="true"></i></label>
          <button type="submit"><span>Send</span></button><p class="sent" hidden></p></form></div></div><div class="mir-sing st-ground"><p class="mir-big st-one-ph">Seamless, dreamlike immersion</p><p class="mir-big st-one-desk">Bringing a music-driven story to the fulldome<br class="st-two"> in seamless, dreamlike immersion</p></div><figure class="st-fern"><img alt="A drop falling into still water, its ripples forming a geometric pattern of light" draggable="false" src="preview/space-img/studio-fern.jpg?v=2"><img class="desk-drop" alt="" draggable="false" src="preview/space-img/studio-drop-desk.jpg?v=4"><video class="st-drop-vid" src="preview/space-img/ripple-loop-a.mp4" muted loop autoplay playsinline preload="auto" aria-label="A drop falling into still water, its ripples forming a geometric pattern of light"></video></figure><div class="mir-sing st-say"><p class="mir-big">Grounded in earth imagery<br class="ph-br"> and the geometric patterns of creation</p></div><figure class="st-photo"><img alt="Mountains dissolving into a leaf" draggable="false" src="${IMG('studio-journey-2')}"><video class="ph-loop" muted loop autoplay playsinline preload="none" data-src="preview/space-img/studio-journey-loop.mp4?v=2"></video></figure></div>
        <div class="mir-sing st-say st-based"><p class="mir-big">Based in North Vancouver,<br class="ph-br"> where the mountains meet the sea</p></div>
        <figure class="studio-place st-pier"><img alt="North Vancouver at night, from the pier" src="${IMG('studio-pier') + '?v=4'}"><video class="ph-loop" muted loop autoplay playsinline preload="none" data-src="preview/space-img/studio-pier-loop.mp4"></video></figure>
        <div class="st-contact"><form class="cform st-form" data-to="studio" novalidate>
          <h3>Contact</h3>
          <label class="sf"><input name="name" type="text" autocomplete="name" placeholder="Name" required><i aria-hidden="true"></i></label>
          <label class="sf"><input name="email" type="email" autocomplete="email" placeholder="Email" required><i aria-hidden="true"></i></label>
          <label class="sf"><textarea name="message" rows="2" placeholder="Message" required></textarea><i aria-hidden="true"></i></label>
          <button type="submit"><span>Send</span></button><p class="sent" hidden></p></form></div>` },
    worlds: { title: 'The 14 Worlds', back: 'mirror', spaced: true, render: v => Chapters.html(v) },
    reel: { title: 'Demo Reel', back: 'mirror', render: () => '<demo-reel class="page"></demo-reel>' },
    mirror: { title: 'The Mirror', back: null, spaced: true, render: () => {
      const one = (n, t, ar, x = '') => `<button type="button" class="fr mir-wide${x}" style="--w:calc(var(--vw, 100vw) - 48px);--ar:${ar}" data-t="${t}" data-s="The Mirror"><img alt="${t}" draggable="false" src="${IMG(n)}"></button>`;
      const say = (...l) => `<p class="reel-intro clip-intro mir-lines">${l.map(x => `<span>${x}</span>`).join('')}</p>`;
      const wv = t => '<span class="wv">' + t.split(' ').map(w => '<span class="ww">' + [...w].map(c => '<i>' + c + '</i>').join('') + '</span>').join(' ') + '</span>';   // letters that can ride a wave
      const sing = (big, small, x = '', ph = '') => `<div class="mir-sing${x}"><p class="mir-big">${big}</p>${small ? `<p class="mir-small">${small}</p>` : ''}${ph}</div>`;
      return sing('A world you inhabit', '', ' mir-top') + `<p class="mir-open-ph" style="--m:40">${evenPh("A world you inhabit.")}</p>`
        + `<div class="mir-stage"><div class="mir-hero"><div class="mir-title3d" aria-label="The Mirror"><span class="t3"><span class="b" aria-hidden="true">THE MIRROR</span><span class="f">THE MIRROR</span></span><span class="sub">A FULLDOME CINEMATIC 48-min EXPERIENCE</span></div><div class="mir-par"><img alt="The Mirror" draggable="false" src="${IMG('seenik-00')}"></div></div><canvas class="mir-tri" aria-hidden="true"></canvas></div>`
        + `<div class="ms-moon-sec"><div class="ms-moon-row"><button type="button" class="ms-ch ms-moon-go" tabindex="-1">14 Chapters</button><button type="button" class="ms-moon ms-moon-go" aria-label="Begin here: the story of the 14 chapters"><span class="ms-sky"><span class="ms-glow" aria-hidden="true"></span><span class="ms-glow ms-glow2" aria-hidden="true"></span><span class="ms-disc"><video muted loop autoplay playsinline preload="auto" poster="mirror-preview/moon/moon_poster.jpg"><source src="mirror-preview/moon/moon_loop.webm" type="video/webm"><source src="mirror-preview/moon/moon_loop.mp4" type="video/mp4"></video></span></span><span class="ms-begin">begin here</span></button></div></div><div class="ms-reel"><div class="fs ms-fs"><div class="sprockets" aria-hidden="true"></div><div class="row ms-row"><button type="button" class="ms-f" data-w="1" aria-label="Chapter 01: Intro"><span class="ms-pic"><img alt="" draggable="false" src="mirror-preview/thumbs/S01.jpg?v=1"><video muted loop playsinline preload="none" data-src="worlds-preview/loops/S01_1.mp4"></video></span><span class="ms-lab"><b>01 · Intro</b></span></button><button type="button" class="ms-f" data-w="2" aria-label="Chapter 02: Space"><span class="ms-pic"><img alt="" draggable="false" src="mirror-preview/thumbs/S02.jpg?v=2"><video muted loop playsinline preload="none" data-src="worlds-preview/loops/S02_1.mp4"></video></span><span class="ms-lab"><b>02 · Space</b></span></button><button type="button" class="ms-f" data-w="3" aria-label="Chapter 03: Ocean"><span class="ms-pic"><img alt="" draggable="false" src="mirror-preview/thumbs/S03.jpg?v=3"><video muted loop playsinline preload="none" data-src="worlds-preview/loops/S03_1.mp4"></video></span><span class="ms-lab"><b>03 · Ocean</b></span></button><button type="button" class="ms-f" data-w="4" aria-label="Chapter 04: Water"><span class="ms-pic"><img alt="" draggable="false" src="mirror-preview/thumbs/S04.jpg?v=1"><video muted loop playsinline preload="none" data-src="worlds-preview/loops/S04_1.mp4"></video></span><span class="ms-lab"><b>04 · Water</b></span></button><button type="button" class="ms-f" data-w="5" aria-label="Chapter 05: Wind &amp; Birds"><span class="ms-pic"><img alt="" draggable="false" src="mirror-preview/thumbs/S05.jpg?v=2"><video muted loop playsinline preload="none" data-src="worlds-preview/loops/S05_1.mp4"></video></span><span class="ms-lab"><b>05 · Wind &amp; Birds</b></span></button><button type="button" class="ms-f" data-w="6" aria-label="Chapter 06: Storm"><span class="ms-pic"><img alt="" draggable="false" src="mirror-preview/thumbs/S06.jpg?v=1"><video muted loop playsinline preload="none" data-src="worlds-preview/loops/S06_1.mp4"></video></span><span class="ms-lab"><b>06 · Storm</b></span></button><button type="button" class="ms-f" data-w="7" aria-label="Chapter 07: Plants"><span class="ms-pic"><img alt="" draggable="false" src="mirror-preview/thumbs/S07.jpg?v=2"><video muted loop playsinline preload="none" data-src="worlds-preview/loops/S07_1.mp4"></video></span><span class="ms-lab"><b>07 · Plants</b></span></button></div><div class="sprockets" aria-hidden="true"></div></div><div class="fs ms-fs"><div class="sprockets" aria-hidden="true"></div><div class="row ms-row"><button type="button" class="ms-f" data-w="8" aria-label="Chapter 08: Animals"><span class="ms-pic"><img alt="" draggable="false" src="mirror-preview/thumbs/S08.jpg?v=2"><video muted loop playsinline preload="none" data-src="worlds-preview/loops/S08_1.mp4"></video></span><span class="ms-lab"><b>08 · Animals</b></span></button><button type="button" class="ms-f" data-w="9" aria-label="Chapter 09: Fire"><span class="ms-pic"><img alt="" draggable="false" src="mirror-preview/thumbs/S09.jpg?v=1"><video muted loop playsinline preload="none" data-src="worlds-preview/loops/S09_1.mp4"></video></span><span class="ms-lab"><b>09 · Fire</b></span></button><button type="button" class="ms-f" data-w="10" aria-label="Chapter 10: Cells"><span class="ms-pic"><img alt="" draggable="false" src="mirror-preview/thumbs/S10.jpg?v=2"><video muted loop playsinline preload="none" data-src="worlds-preview/loops/S10_1.mp4"></video></span><span class="ms-lab"><b>10 · Cells</b></span></button><button type="button" class="ms-f" data-w="11" aria-label="Chapter 11: Human Journey"><span class="ms-pic"><img alt="" draggable="false" src="mirror-preview/thumbs/S11.jpg?v=3"><video muted loop playsinline preload="none" data-src="worlds-preview/loops/S11_1.mp4"></video></span><span class="ms-lab"><b>11 · Human Journey</b></span></button><button type="button" class="ms-f" data-w="12" aria-label="Chapter 12: After Life"><span class="ms-pic"><img alt="" draggable="false" src="mirror-preview/thumbs/S12.jpg?v=3"><video muted loop playsinline preload="none" data-src="worlds-preview/loops/S12_1.mp4"></video></span><span class="ms-lab"><b>12 · After Life</b></span></button><button type="button" class="ms-f" data-w="13" aria-label="Chapter 13: The Hum"><span class="ms-pic"><img alt="" draggable="false" src="mirror-preview/thumbs/S13.jpg?v=1"><video muted loop playsinline preload="none" data-src="worlds-preview/loops/S13_1.mp4"></video></span><span class="ms-lab"><b>13 · The Hum</b></span></button><button type="button" class="ms-f" data-w="14" aria-label="Chapter 14: Final Montage"><span class="ms-pic"><img alt="" draggable="false" src="mirror-preview/thumbs/S14.jpg?v=2"><video muted loop playsinline preload="none" data-src="worlds-preview/loops/S14_1.mp4"></video></span><span class="ms-lab"><b>14 · Final Montage</b></span></button></div><div class="sprockets" aria-hidden="true"></div></div></div>`
        /* Dec 19 (Sandy): right under the 14 Chapters screen, the Demo Reel: the real opening hive of the reel as a 3D dome that tilts slowly from the dome-master circle to the 3D dome and back (no turning); "click here" glows small in the open centre; click = its own page */
        + `<div class="ms-dr-sec"><div class="ms-moon-row ms-dr-row"><button type="button" class="ms-ch ms-dr-go" tabindex="-1">Demo Reel</button><button type="button" class="ms-dr ms-dr-go" aria-label="Click here to watch the demo reel"><span class="ms-dr-sky"><span class="ms-dr-glow" aria-hidden="true"></span><canvas class="ms-dr-3d" aria-hidden="true"></canvas></span></button></div></div>`
        + sing('Every visual<br class="ph-br"> flows from the music', '', ' mir-first', `<p class="mir-one">${evenPh('Every visual flows from the music.')}</p>`)
        /* PAUSED Dec 19 (Sandy): the sound-wave mountains. To bring it back, add after the line above:  + one('seenik-02c', 'The Music Tells the Story', '1280 / 500', ' mir-lined') */
        + sing('Experience the power of<br class="ph-br"> the elemental forces', '', ' mir-wind') + one('seenik-03c', 'Effects that Mirror Nature', '1540 / 462')
        + '<div class="ms-demo"><demo-reel class="ms-demo-f embed wide flow"></demo-reel></div>'   /* the Dome Viewer, Live at the Planetarium, the Demo Reel Explainer */
        + sing('The same patterns that<br class="ph-br"> build a galaxy build us', '', ' mir-close')
        + `<div class="mir-galaxy gx"><video class="gx-src" src="vid/galaxy-float.mp4" preload-note="" data-ph="vid/galaxy-float-ph.mp4" autoplay muted loop playsinline preload="auto" aria-label="A spiral galaxy turning in space"></video></div><p class="mir-credit gx-credit">Visualization: NASA, ESA, CSA, STScI · F. Summers, G. Bacon, J. DePasquale, L. Hustak, J. Olmsted, A. Pagan</p>`; } },
  };
  function layoutWall() {   // salon wall: justified rows, every piece keeps its true shape
    const wall = document.getElementById('wall'); if (!wall) return;
    const W = wall.clientWidth, gap = Math.max(14, Math.min(26, innerWidth * 0.02)), target = innerWidth < 760 ? 150 : 210, pad = 2 * Math.max(6, Math.min(10, innerWidth * 0.007));
    const items = ART_SIZES.map(([w, h], i) => ({ i, ar: w / h }));
    let html = '', row = [], sum = 0;
    const flush = (last) => {
      const free = W - gap * (row.length - 1) - pad * row.length;
      let hgt = free / sum; if (last && hgt > target * 1.2) hgt = target;
      html += `<div class="wall-row">${row.map(it => `<button type="button" class="piece" data-t="Drawing ${it.i + 1}" data-s="Pen & marker" style="width:${(it.ar * hgt + pad).toFixed(1)}px;height:${(hgt + pad).toFixed(1)}px"><img alt="" loading="lazy" src="${IMG('art-' + P2(it.i + 1))}"></button>`).join('')}</div>`;
      row = []; sum = 0;
    };
    items.forEach(it => { row.push(it); sum += it.ar; if ((W - gap * (row.length - 1)) / sum < target) flush(false); });
    if (row.length) flush(true);
    wall.innerHTML = html;
  }
  let svKey = null;
  /* the header for a page: which of the three words is lit, and the way back to Film Work from a film */
  function navFor(v) {
    const pg = PAGES[v.page] || {}, k = v.page === 'worlds' || v.page === 'reel' ? 'mirror' : v.page === 'studio' || v.page === 'mirror' ? v.page : 'artist', film = pg.back === 'film';
    document.body.dataset.page = v.page;
    setNav(k); const artBtn = navBtns.find(b => b.dataset.go === 'artist');
    artBtn.textContent = film ? 'Film Work' : 'The Artist'; artBtn.dataset.back = film ? 'film' : '';
    navBtns.forEach(b => b.classList.toggle('deep', !!pg.back && b.dataset.go === 'artist')); artBtn.classList.toggle('long', artBtn.textContent.length > 13);
  }
  /* leaving a page: its sound stops and everything in it ends */
  /* a page out of sight lets go of its clips, so the next page's pictures and clips are not kept waiting behind them */
  function letGo() { [SV, ...[...SV.querySelectorAll('demo-reel')].map(e => e.shadowRoot)].forEach(r => r && r.querySelectorAll('video, audio').forEach(m => { m.pause(); m.removeAttribute('src'); m.load(); })); }
  function leaveSection() {
    if (svKey === 'worlds') Chapters.leave();
    SV.querySelectorAll('demo-reel').forEach(e => e.quiet());
    svKey = null; clearTimeout(leaveSection.t); leaveSection.t = setTimeout(() => { if (!svKey) { letGo(); svInner.innerHTML = ''; } }, 700);
  }
  function drawSection(v) {
    const pg = PAGES[v.page]; if (!pg) return;
    leaveSection(); letGo(); svKey = v.page;
    AV.classList.add('away');
    const title = v.page === 'proj' ? FILM_ITEMS[v.n][0] : pg.title;
    svInner.innerHTML = `<div class="sv-head"><h2 class="sv-title"><span class="sv-t">${title}</span>${pg.sub ? `<span class="sv-sub">${pg.sub}</span>` : ''}</h2></div><div class="sv-body${pg.spaced ? ' spaced' : ''}">${v.page === 'mirror' ? pg.render(v).replace(/<video([^>]*?) src="/g, '<video$1 data-clip="') : pg.render(v.page === 'proj' ? v.n : v)}</div>`;
    if (v.page === 'mirror') MirrorEye.first(() => SV.querySelectorAll('video[data-clip]').forEach(m => { m.src = m.dataset.clip; m.removeAttribute('data-clip'); }));
    SV.classList.add('on'); SV.scrollTop = 0;
    SV.style.setProperty('--vw', Math.min(SV.clientWidth, PAGE_MAX) + 'px');
    MirrorLayout.run();   // the Mirror's screens are sized before the first frame is drawn
    navFor(v);
    if (v.page === 'art') requestAnimationFrame(layoutWall);
    Site.at(v);
    SV.querySelectorAll('.screen video').forEach(v => { try { const p = v.play(); if (p) p.catch(() => {}); } catch (e) {} });
  }
  function drawArtist() {
    document.documentElement.classList.remove('direct');   // the Artist view and home dome can show again
    leaveSection(); SV.classList.remove('on', 'turning'); AV.classList.remove('away'); navFor({ page: 'artist' });
    Site.at({ page: 'artist' });
    if (innerWidth > 760 && !reduced) {   // coming back to The Artist: no movement, just a soft light that blooms behind the panel
      const w = AV.querySelector('.strip-wrap');
      // and a soft light blooms behind it as it lands, then fades to a faint glow
      panelGlow(w, 300);
    }
  }
  const showSection = (page, n) => Site.go({ page, n }), showArtist = () => Site.go({ page: 'artist' });
  Site.use({ section: drawSection, artist: drawArtist, fit: avFit, nav: navFor, home: () => resetAll(), known: k => !!PAGES[k],
    /* arriving straight on a page: the site is already past its opening */
    arrive() { introDeskStop(); introStop(); placeFrame(); startPlate(); phase = 'artist'; phaseT = 0; document.body.classList.add('artist-on');
      AV.classList.add('on', 'ready', 'named'); avName.classList.remove('waiting'); avFit(); setTimeout(avFit, 120); setTimeout(avFit, 800); },
    /* between The Studio and The Mirror: the title flips over like the corner wordmark */
    flip() { const t = SV.querySelector('.sv-t'); if (!t) return; t.style.display = 'inline-block'; t.style.transformOrigin = '50% 50%';
      t.animate([{ transform: 'perspective(500px) rotateX(-90deg)', opacity: 0 }, { transform: 'perspective(500px) rotateX(0deg)', opacity: 1 }], { duration: 620, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'both' }); } });
  SV.addEventListener('pointerdown', e => e.stopPropagation());
  (function evenFit() {   // phone: stretch each line of an even block to the block's full width, measured, not guessed
    const FOLD = '.reel-intro.fw-block, .sv-body > .reel-intro:has(+ .pano), .pano ~ .art-words .art-text, .clip-head, .proj .info > p, .pj-con > .pj-note';
    const folds = () => { if (innerWidth > 760) return; SV.querySelectorAll(FOLD).forEach(el => { if (el.dataset.fold) return; el.dataset.fold = '1';
      const d = document.createElement('button'); d.type = 'button'; d.className = 'gdot fold'; d.innerHTML = '<i></i><i></i><i></i>'; d.setAttribute('aria-label', 'Show the words'); d.setAttribute('aria-expanded', 'false'); el.before(d); }); };
    SV.addEventListener('click', e => { const d = e.target.closest('.gdot.fold'); if (!d) return; e.stopPropagation(); const t = d.nextElementSibling, on = t.classList.toggle('shown'); d.classList.toggle('on', on); d.setAttribute('aria-expanded', on); soon(); setTimeout(soon, 60); });
    const dots = () => SV.querySelectorAll('.reel-txt').forEach(r => { if (r.querySelector('.gdot')) return; const h = r.querySelector('h3'); if (!h) return;
      const d = document.createElement('button'); d.type = 'button'; d.className = 'gdot'; d.innerHTML = '<i></i><i></i><i></i>'; d.setAttribute('aria-label', 'Show the words'); d.setAttribute('aria-expanded', 'false'); h.after(d); });
    SV.addEventListener('click', e => { const t = e.target.closest('.gdot:not(.fold), .reel-txt h3'); if (!t || innerWidth > 760) return; const r = t.closest('.reel-txt'); if (!r) return; const on = r.classList.toggle('open'); const d = r.querySelector('.gdot'); if (d) d.setAttribute('aria-expanded', on); });
    const EL_V = n => `<video src="preview/space-img/el-${n === 'murmuration' ? 'murmuration-beat' : n}.mp4?v=beat" muted loop playsinline preload="auto" aria-hidden="true"></video>`;   // Nov 2: phone plays the beat too (birds video), started together by elStart   // Oct 25: the four elementals are videos
    const quads = () => SV.querySelectorAll('.fr.mir-wide:not(.mir-lined)').forEach(f => { if (f.querySelector('.el4')) return; const src = f.querySelector('img').src;   // the four elementals: one picture, shown as two rows of two
      const X = [25, 409, 792, 1179];   // r4 Dec 19 (Sandy): top: murmurations, cymatics; bottom: fractals, kaleidoscopes (as on desktop) — the pictures tell it, no names   // each picture's square inside the 1540 x 462 image (333 px), without the label strip
      const VN = ['murmuration', 'cymatics', 'fractal', 'kaleidoscope'];
      f.insertAdjacentHTML('beforeend', `<span class="el4">${X.map((x, k) => `<i style="background-image:url('${src}');background-position:${(x / (1540 - 333) * 100).toFixed(3)}% ${(89 / (462 - 333) * 100).toFixed(3)}%">${EL_V(VN[k])}</i>`).join('')}</span>`); });
    const caps = () => SV.querySelectorAll('.mir-thru .mir-small, .st-say .mir-big, .st-based .mir-big, .mir-wind .mir-big, .mir-close .mir-big, .mir-top .mir-big, .mir-top .mir-small, .st-ground .mir-big, .mir-first .mir-big, .mir-first .mir-small').forEach(el => { if (el.classList.contains('evcap')) return;
      const t = el.textContent.replace(/\s+/g, ' ').trim(); el.innerHTML = `<span class="dk">${el.innerHTML}</span>` + (t.length <= 30 || el.closest('.mir-top:not(.st-top-say)') || el.matches('.mir-first .mir-big') ? `<span class="ev-ph one">${t}</span>` : (() => { const w = t.split(' '); let best = null; for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '), d = Math.abs(a.length - b.length); if (!best || d < best[0]) best = [d, a, b]; } return `<span class="ev-ph">${best[1]}</span><span class="ev-ph">${best[2]}</span>`; })()); el.classList.add('evcap'); });
    const fit0 = () => { if (innerWidth > 760) return; caps(); dots(); folds(); quads(); SV.querySelectorAll('span.ev-ph.one').forEach(sp => { if (!sp.offsetParent) return;   // one line: the size that exactly fills the width
        const box = sp.parentElement, cs = getComputedStyle(box), W = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), f0 = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pfs')) || 13.5;
        sp.style.setProperty('letter-spacing', '0px', 'important'); sp.style.setProperty('font-size', f0 + 'px', 'important'); sp.style.width = 'max-content'; const w = sp.offsetWidth; sp.style.width = '';
        sp.style.setProperty('font-size', (f0 * W / w * .999).toFixed(2) + 'px', 'important'); });
      { const blocks = [...SV.querySelectorAll('.mir-big.evcap, .mir-small.evcap')].filter(b => b.offsetParent); let k = 1e9; const meas = [];   // every caps statement on the page: the same size, the same spacing
        blocks.forEach(b => { const cs = getComputedStyle(b), W = b.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
          b.querySelectorAll('span.ev-ph').forEach(sp => { sp.style.setProperty('letter-spacing', '.1em', 'important'); sp.style.setProperty('font-size', '13.5px', 'important'); sp.style.width = 'max-content'; const w = sp.offsetWidth; sp.style.width = ''; meas.push(sp); k = Math.min(k, W / w); }); });
        const fs = (Math.min(innerWidth, 760) - 32) / 24.52;   // one size for every caps statement on every page: the size at which the Studio's longest line meets the edges
        meas.forEach(sp => sp.style.setProperty('font-size', (fs * (sp.closest('.mir-wind, .mir-close') ? 1.047 : 1)).toFixed(2) + 'px', 'important')); }   // The Mirror's shorter statements a touch bigger (5 %), so they sit a little closer to the edges
      { const hs = [...SV.querySelectorAll('.set .fw-group')].filter(h => h.offsetParent);   // film pages: one size for every set title, the biggest at which the longest (Nikhil's Private Command Centre) still fits on one line
        if (hs.length) { const h = hs[0], cs = getComputedStyle(h.parentElement), W = h.parentElement.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - parseFloat(getComputedStyle(h).paddingLeft) - parseFloat(getComputedStyle(h).paddingRight);
          const pr = h.cloneNode(); pr.textContent = "Nikhil's Private Command Centre"; pr.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;width:auto;font-size:14px'; h.parentElement.appendChild(pr); const w = pr.getBoundingClientRect().width; pr.remove();
          const fs = Math.min(16, 14 * W / w * .99); hs.forEach(x => { x.style.setProperty('font-size', fs.toFixed(2) + 'px', 'important'); x.style.setProperty('white-space', 'nowrap', 'important'); }); } }
      if (false) { const lo = SV.querySelector('.st-lead .st-logo'), say = SV.querySelector('.st-say:not(.st-based)'), based = SV.querySelector('.st-based'), ph = SV.querySelector('.st-photo'), pier = SV.querySelector('.st-pier');   // The Studio: each statement sits in the middle of its space
        const text = el => { const r = document.createRange(); r.selectNodeContents(el.querySelector('.mir-big')); return r.getBoundingClientRect(); };
        const mid = (el, top, bot) => { const t = text(el), m = parseFloat(el.style.marginTop) || 0, shift = ((t.top - top) - (bot - t.bottom)) / 2; if (Math.abs(shift) > .5) el.style.setProperty('margin-top', (m - shift).toFixed(1) + 'px', 'important'); };
        const gr = SV.querySelector('.st-ground'), fern = SV.querySelector('.st-fern');
        if (lo && say && ph) { const r = lo.getBoundingClientRect(), mt = new DOMMatrix(getComputedStyle(lo).transform), h = r.height / mt.a, cy = r.top + r.height / 2 - mt.f, end = cy - h / 2 + h * .858;
          if (gr && fern && fern.offsetParent) { mid(gr, end, fern.getBoundingClientRect().top); mid(say, fern.getBoundingClientRect().bottom, ph.getBoundingClientRect().top); }   // Oct 25: with the water-drop picture in between
          else mid(say, end, ph.getBoundingClientRect().top); }   // where the logo visibly ends (its faint glow included), measured from screenshots
        if (based && ph && pier) mid(based, ph.getBoundingClientRect().bottom, pier.getBoundingClientRect().top); }
      if (false) SV.querySelectorAll('.mir-sing.mir-wind, .mir-sing.mir-close').forEach(el => {   // The Mirror: each statement sits in the middle of the space between the pictures above and below it
        const prv = el.previousElementSibling, nxt = el.nextElementSibling; if (!prv || !nxt) return;
        const r = el.getBoundingClientRect(), m = parseFloat(el.style.marginTop) || 0, t = (() => { const g = document.createRange(); g.selectNodeContents(el.querySelector('.mir-big')); return g.getBoundingClientRect(); })();
        const pr = prv.getBoundingClientRect(), top = pr.bottom - (prv.classList.contains('mir-lined') ? pr.height * .09 : 0), bot = ([...nxt.querySelectorAll('.el4, img, video')].find(x => x.getBoundingClientRect().height) || nxt).getBoundingClientRect().top, shift = ((t.top - top) - (bot - t.bottom)) / 2;
        const big = el.querySelector('.mir-big'), ty = parseFloat(big.dataset.ty) || 0;   // nudge only the words (a transform), so nothing below them moves
        if (Math.abs(shift) > .5) { big.dataset.ty = (ty - shift).toFixed(1); big.style.setProperty('translate', `0 ${big.dataset.ty}px`); } });
      new Set([...SV.querySelectorAll('span.ev-ph:not(.one)')].filter(sp => sp.offsetParent && !sp.parentElement.classList.contains('evcap')).map(sp => sp.parentElement)).forEach(box => {   // one block at a time
        { const cs0 = getComputedStyle(box), W0 = box.clientWidth - parseFloat(cs0.paddingLeft) - parseFloat(cs0.paddingRight), sp0 = box.querySelector(':scope > span.ev-ph'), ff = getComputedStyle(sp0).fontFamily, key = W0 + '|' + ff + '|' + (document.fonts ? document.fonts.status : '');
          if (box.dataset.split !== key) { box.dataset.split = key;   // re-split by measured width in the real font: the fewest lines that fit, as even as possible
            const g = (window._evc || (window._evc = document.createElement('canvas').getContext('2d'))); g.font = '400 14.5px ' + ff;
            const sps0 = [...box.querySelectorAll(':scope > span.ev-ph:not(.one)')], w = sps0.map(x => x.textContent).join(' ').split(' '), n = w.length, sw = g.measureText(' ').width, ww = w.map(x => g.measureText(x).width);
            const Lw = (a, b) => { let t = 0; for (let i = a; i < b; i++) t += ww[i]; return t + sw * (b - a - 1); }, tot = Lw(0, n);
            for (let k = Math.ceil(tot / W0); k <= n; k++) { const t = tot / k; let D = Array(n + 1).fill(null); D[0] = [0, []];
              for (let i = 1; i <= k; i++) { const N = Array(n + 1).fill(null); for (let j = 1; j <= n; j++) for (let q = 0; q < j; q++) { if (!D[q]) continue; const l = Lw(q, j); if (l > W0 * .985) continue; const c = D[q][0] + (l - t) ** 2; if (!N[j] || c < N[j][0]) N[j] = [c, D[q][1].concat(j)]; } D = N; }
              if (D[n]) { let a = 0; const html = D[n][1].map(b => { const l = w.slice(a, b).join(' '); a = b; return `<span class="ev-ph" style="--n:${l.length}">${l}</span>`; }).join(''); sps0.forEach((x, i) => i ? x.remove() : x.insertAdjacentHTML('beforebegin', html)); sps0[0].remove(); break; } } } }
        const cs = getComputedStyle(box), W = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), f0 = 14.5;
        const sps = [...box.querySelectorAll(':scope > span.ev-ph:not(.one)')], ws = sps.map(sp => { sp.style.setProperty('letter-spacing', '0px', 'important'); sp.style.setProperty('font-size', f0 + 'px', 'important'); sp.style.width = 'max-content'; const w = sp.offsetWidth; sp.style.width = ''; return w; });   // layout widths: unaffected by the flip-in animations
        const k = Math.min(1.3, W / Math.max(...ws));   // the block grows (up to 30 %) until its longest line meets the edges, so short blocks fill with natural spacing; a narrow column steps down instead
        sps.forEach((sp, i) => { sp.style.setProperty('font-size', (f0 * k).toFixed(2) + 'px', 'important'); sp.style.setProperty('letter-spacing', Math.max(0, (W - ws[i] * k) / sp.textContent.length).toFixed(3) + 'px', 'important'); }); }); };
    // Oct 25, PHONE: the two opening titles fill the width, and every statement has the same space above and below it, measured to what you actually see of the pictures
    const G = 60;   // the breath above and below every statement (Oct 25: a little more air)
    const L = el => { let y = 0, e = el; while (e) { y += e.offsetTop; e = e.offsetParent; } const h = el.offsetHeight; return { top: y, bottom: y + h, height: h }; };   // layout position, ignoring any animation transform: nothing jumps while words animate
    const vis = el => {   // the visible top and bottom of a block: pictures fade at their edges, so their visible edge sits a little inside the box
      const r = L(el);
      if (el.matches('.mir-stage')) { const h = L(el.querySelector('.mir-hero')); return [h.top + h.height * .11, h.bottom - h.height * .11]; }
      if (el.matches('.st-top')) { const lo = el.querySelector('.st-logo'); if (lo) { const b = L(lo); return [b.top + b.height * .095, b.bottom - b.height * .123]; } }
      if (el.matches('.st-fern')) { const r2 = L(el); return [r2.top + r2.height * .17, r2.bottom - r2.height * .1]; }   // the water drop: its dark top fades away, the light starts at the gold horizon
      if (el.matches('.mir-lined')) { const r2 = L(el); return [r2.top + r2.height * .2, r2.bottom - r2.height * .16]; }   // the sound wave: its black dissolves, the wave itself starts a fifth of the way in
      if (el.matches('.st-photo, .st-pier, .fr.mir-wide, .mir-galaxy')) {   // only pictures that fade at the edges get their visible edge moved inside
        const m = [el, ...el.querySelectorAll('img, video')].some(x => { const cs = getComputedStyle(x); return (cs.maskImage && cs.maskImage !== 'none') || (cs.webkitMaskImage && cs.webkitMaskImage !== 'none'); });
        const f = m ? .08 : 0; const r2 = L(el.querySelector('.el4') || el); return [r2.top + r2.height * f, r2.bottom - r2.height * f]; }
      if (el.matches('.st-contact')) { const h = el.querySelector('h3') || el; return [L(h).top, r.bottom]; }
      return [r.top, r.bottom];
    };
    const words = el => { const rs = [...el.querySelectorAll('span.ev-ph')].filter(s => s.offsetParent).map(s => L(s)); if (!rs.length) { const r = L(el); return [r.top, r.bottom]; } return [Math.min(...rs.map(r => r.top)), Math.max(...rs.map(r => r.bottom))]; };
    const setMT = (el, d) => { if (Math.abs(d) < 1.5) return;   // small re-measures never nudge the page (no jitter)
    const m = parseFloat(el.dataset.bmt || '0') + d; el.dataset.bmt = m.toFixed(1); el.style.setProperty('margin-top', m.toFixed(1) + 'px', 'important'); };
    const phoneOrder = () => {   // PHONE, The Mirror: Every visual flows from the music · the sound wave · Through photorealistic worlds… · the four elementals · Experience the power… · the galaxy · The same patterns…
      const body = SV.querySelector('.sv-body'), first = SV.querySelector('.mir-first'); if (!body || !first || body.dataset.phoneOrder) return; body.dataset.phoneOrder = '1';
      const lined = SV.querySelector('.mir-lined'), elem = SV.querySelector('.fr.mir-wide:not(.mir-lined)'), wind = SV.querySelector('.mir-wind'), close = SV.querySelector('.mir-close'), gal = SV.querySelector('.mir-galaxy'), sm = first.querySelector('.mir-small');
      if (sm && lined) { const d = document.createElement('div'); d.className = 'mir-sing mir-thru'; d.appendChild(sm); lined.after(d); }
      if (wind && elem) elem.after(wind);
      if (close && gal) gal.after(close);
    };
    const phoneBalance = () => {
      phoneOrder();
      const top = [...SV.querySelectorAll('.mir-top')].find(e => e.offsetParent); if (!top) return;
      // 1. the opening titles: each line as big as the width allows (the first line of The Mirror on one line, the rest in even lines)
      const W = top.clientWidth - 32;
      { const sps = [...top.querySelectorAll('.evcap span.ev-ph')].filter(s => s.offsetParent);   // BigText: every line of the opening exactly the same width, the full width of the screen
        sps.forEach(s => { s.style.setProperty('letter-spacing', '.06em', 'important'); s.style.setProperty('font-size', '20px', 'important'); s.style.width = 'max-content'; const w = s.getBoundingClientRect().width - 20 * .06; s.style.width = '';
          s.style.setProperty('font-size', Math.min(44, 20 * W / w).toFixed(2) + 'px', 'important'); }); }
      // 1b. every other statement becomes an even block: its shorter lines grow until they are as long as its longest line
      SV.querySelectorAll('.mir-sing .evcap').forEach(p => { if (p.closest('.mir-top')) return; const sps = [...p.querySelectorAll('span.ev-ph')].filter(s => s.offsetParent); if (sps.length < 2) return;
        const fs = parseFloat(sps[0].style.fontSize) || parseFloat(getComputedStyle(sps[0]).fontSize), ws = sps.map(s => { s.style.width = 'max-content'; const w = s.offsetWidth; s.style.width = ''; return w; }), mx = Math.max(...ws);
        sps.forEach((s, i) => s.style.setProperty('font-size', (fs * Math.min(1.4, mx / ws[i])).toFixed(2) + 'px', 'important')); });
      // Sandy's set sizes (Oct 25): the Studio's opening title 18px, "Seamless, dreamlike immersion" 17px
      { // The Studio: every line of the opening title and of "Seamless, dreamlike immersion" is exactly as wide as the "Grounded in earth imagery…" block, so all share the same margins left and right
        const mw = x => { x.style.width = 'max-content'; const w = x.offsetWidth; x.style.width = ''; return w; };
        const ref = [...SV.querySelectorAll('.st-say:not(.st-based) .evcap span.ev-ph')].filter(x => x.offsetParent);
        if (ref.length) { const Wg = Math.min(Math.max(...ref.map(mw)), SV.clientWidth - 40);
          SV.querySelectorAll('.st-top-say .evcap span.ev-ph, .st-ground .evcap span.ev-ph, .st-top-say-none').forEach(x => { if (!x.offsetParent) return; const f = parseFloat(x.style.fontSize) || parseFloat(getComputedStyle(x).fontSize), w = mw(x); if (w) x.style.setProperty('font-size', (f * Wg / w).toFixed(2) + 'px', 'important'); });
          // the opening's first line spans the same width as "Grounded…"; "to the fulldome" underneath is bigger, a little bigger (15%)
          const a = SV.querySelector('.st-top-desk .mir-big span.ev-ph'), b2 = SV.querySelector('.st-top-desk .mir-small span.ev-ph');
          if (a && b2 && a.offsetParent) { a.style.setProperty('font-size', '16px', 'important'); { const w0 = mw(a), room = SV.clientWidth - 32; if (w0 > room) a.style.setProperty('font-size', (16 * room / w0).toFixed(2) + 'px', 'important'); }   /* 16px, or smaller on a narrower phone so it never runs off the edges */ const wa = mw(a), f2 = parseFloat(b2.style.fontSize) || 16, wb = mw(b2); b2.style.setProperty('font-size', '28.4px', 'important'); } } }   // Sandy: 28.4px, the same as "A world you inhabit"   // Sandy: first line 16px; "to the fulldome" sized to the same width   // Sandy: "to the fulldome" 20px
      // 1c. even line spacing (the Capsize / text-box-trim method): each line's box is trimmed to exactly its capitals, then every gap between lines is the same
      SV.querySelectorAll('.mir-sing').forEach(b => { const sps = [...b.querySelectorAll('.evcap span.ev-ph')].filter(s => s.offsetParent); if (!sps.length) return;
        const g = Math.round(Math.min(...sps.map(s => parseFloat(s.style.fontSize) || 16)) * 1.0);
        sps.forEach((s, i) => s.style.setProperty('margin-top', i ? g + 'px' : '0px', 'important')); });
      // 2. spacing: walk down the page; every statement sits G below what is above it, and what follows sits G below the statement
      const studio = !!SV.querySelector('.st-stage');
      const flow = studio ? [top, ...SV.querySelector('.st-stage').children] : [...SV.querySelector('.sv-body').children].filter(e => !e.matches('.mir-open, .mir-open-ph, .el-names, script'));
      const seq = flow.filter(e => e.offsetParent && e.getBoundingClientRect().height > 2);
      const nav = (document.querySelector('.site-nav') || SV).getBoundingClientRect().bottom - SV.getBoundingClientRect().top + L(SV).top;   // the menu is fixed: measure it where the page's top is, so scrolling never adds space
      seq.forEach((el, i) => {
        if (!el.matches('.mir-sing')) return;
        const prev = seq[i - 1], next = seq[i + 1], above = prev ? vis(prev)[1] : nav;
        const big = el.querySelector('.mir-big'); if (big) { big.style.removeProperty('translate'); delete big.dataset.ty; }
        setMT(el, above + G - words(el)[0]);
        if (next && !next.matches('.mir-sing')) setMT(next, words(el)[1] + G - vis(next)[0]);
      });
    };
    const phoneWords = () => { const b = SV.querySelector('.st-top-desk .mir-big'); if (b && !b.classList.contains('evcap') && !b.dataset.ph) { b.dataset.ph = '1'; b.textContent = 'Bringing a music-driven story arc'; } };   // Oct 25 PHONE: the Studio's first line without "Seenik"
    const fit = () => { if (innerWidth <= 760) phoneWords(); fit0(); if (innerWidth <= 760) phoneBalance(); };
    let q = 0; const soon = () => { cancelAnimationFrame(q); q = requestAnimationFrame(fit); };
    new MutationObserver(soon).observe(SV, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    addEventListener('resize', soon); if (document.fonts) document.fonts.ready.then(soon); SV.addEventListener('click', () => setTimeout(soon, 30));
    SV.addEventListener('load', soon, true);
    const growIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('grow'); growIO.unobserve(e.target); } }), { threshold: .9 });
    new MutationObserver(() => SV.querySelectorAll('.mir-wind .mir-big.evcap:not(.grow), .mir-close .mir-big.evcap:not(.grow)').forEach(el => growIO.observe(el))).observe(SV, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });   // pictures arriving change the spaces we balance
    SV.addEventListener('animationend', soon, true); let lastH = 0; setInterval(() => { if (innerWidth <= 760 && SV.querySelector('.st-say, .mir-wind') && SV.scrollHeight !== lastH) { lastH = SV.scrollHeight; soon(); } }, 1500);   // re-measure only when something actually changed size, so letters never twitch
  })();
  function svClick(e) {
    const cv = e.target.closest('[data-vid]');
    if (cv) {   // a video clip: play it in a dark viewer, with sound, its own controls, and Previous / Next through the page's videos
      const vids = [...new Map([...SV.querySelectorAll('[data-vid]')].map(el => [el.dataset.vid, el])).values()];
      let at = Math.max(0, vids.findIndex(el => el.dataset.vid === cv.dataset.vid)); const many = vids.length > 1;
      const box = document.createElement('div'); box.className = 'sv-lightbox vid-lb'; box.setAttribute('role', 'dialog');
      const show = k => { at = (k + vids.length) % vids.length; const el = vids[at];
        const ar = el.dataset.ar || '16 / 9', arN = ar.split('/').map(Number), arV = arN[0] / arN[1];
        const old = box.querySelector('video'); if (old) old.pause();
        box.querySelector('.vid-slot').innerHTML = `<figure style="width:min(860px, 86vw, calc(60vh * ${arV}))"><video style="aspect-ratio:${ar}" src="${el.dataset.vid}" controls autoplay playsinline></video><figcaption><b>${el.dataset.t || ''}</b>${el.dataset.note ? `<i class="lb-note">${el.dataset.note}</i>` : ''}<span>${el.dataset.s || ''}</span></figcaption></figure>`;
        if (many) box.querySelector('.lb-count').textContent = (at + 1) + ' / ' + vids.length; };
      box.innerHTML = `<div class="vid-slot" style="display:contents"></div>${many ? '<button type="button" class="lb-nav prev" aria-label="Previous video">‹</button><button type="button" class="lb-nav next" aria-label="Next video">›</button><span class="lb-count"></span>' : ''}<button type="button" class="sheet-x" aria-label="Close">×</button>`;
      show(at);
      box.addEventListener('pointerdown', ev => ev.stopPropagation());
      box.addEventListener('click', ev => { if (ev.target.closest('video')) return; const nv = ev.target.closest('.lb-nav'); if (nv) { show(at + (nv.classList.contains('next') ? 1 : -1)); return; } box.querySelector('video').pause(); box.remove(); });
      box._step = d => show(at + d);
      document.body.appendChild(box); return;
    }
    const sh = e.target.closest('.art-roll .ap'); if (sh) { openSheet(sh.closest('.art-roll').dataset.kind); return; }
    const back = e.target.closest('.sv-back'); if (back) { showArtist(); return; }
    const pj = e.target.closest('[data-proj]'); if (pj) { showSection('proj', +pj.dataset.proj); return; }
    const sc = e.target.closest('[data-soc]');
    if (sc) { const n = +sc.dataset.soc; document.getElementById('soc-big').innerHTML = `<img alt="" src="${IMG('soc-' + P2(n))}"><span class="lab">${SOCIAL_ITEMS[n][0]} · ${SOCIAL_ITEMS[n][1]}</span><a class="yt" href="https://www.youtube.com/watch?v=${SOC_YT[n]}" target="_blank" rel="noopener">Watch ↗</a>`; SV.querySelectorAll('[data-soc]').forEach(x => x.classList.toggle('sel', x === sc)); return; }
    const fi = e.target.closest('.fr[data-i]');
    if (fi) { const i = +fi.dataset.i, k = filmOrder.indexOf(i); [filmOrder[0], filmOrder[k]] = [filmOrder[k], filmOrder[0]]; document.getElementById('fw-feature').innerHTML = featureHTML(i); document.getElementById('fw-strips').innerHTML = filmStrips(); SV.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const pf = e.target.closest('.fr[data-p]');
    if (pf) { const n = +pf.dataset.p; document.getElementById('pano-view').innerHTML = `<img alt="" src="${IMGP(P2(n)) + PHV(n)}">`; document.getElementById('pano-t').textContent = 'Photograph ' + (+pf.dataset.k + 1); SV.querySelectorAll('.fr[data-p]').forEach(x => x.classList.toggle('sel', x === pf)); return; }
    if (e.target.closest('.soc .big a.yt')) return;
    const t = e.target.closest('.sq, .band-ph, .piece, .plinth, .fr, .frl, .gp, .ap, .cv-pg, .pano .view, .soc .big'); if (!t) return;
    // the lightbox steps through everything in the same group (a set: hero, board and its filmstrip)
    const group = t.closest('.set, .gal, .art-roll, .fs, .grid, .cv-row') || t.parentElement;
    const items = [...new Map([...group.querySelectorAll('.gp, .ap, .fr, .frl, .piece, .cv-pg')].map(el => [el.querySelector('img') && el.querySelector('img').src, el])).values()].filter(el => el.querySelector('img'));
    let at = Math.max(0, items.indexOf(t));
    const box = document.createElement('div'); box.className = 'sv-lightbox' + (t.closest('.art-sheet, .art-roll') ? ' art-lb' : '') + (t.closest('.cv-row') ? ' cv-lb' : ''); box.setAttribute('role', 'dialog');
    const many = items.length > 1;
    box.innerHTML = `<figure><div class="lb-pic"><img alt=""><div class="mag-bar" aria-hidden="true"></div></div><figcaption><b></b><span></span></figcaption></figure>${many ? '<button type="button" class="lb-nav prev" aria-label="Previous">‹</button><button type="button" class="lb-nav next" aria-label="Next">›</button><span class="lb-count"></span>' : ''}${t.closest('.cv-row') ? '<button type="button" class="mag-btn" aria-label="Magnifier" aria-pressed="false"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg></button>' : ''}`;
    const show = k => { at = (k + items.length) % items.length; const el = items[at]; box.querySelector('img').src = el.dataset.full || el.querySelector('img').src;
      box.querySelector('b').textContent = el.dataset.t || ''; box.querySelector('figcaption span').textContent = el.dataset.s || '';
      if (many) box.querySelector('.lb-count').textContent = (at + 1) + ' / ' + items.length; };
    show(at);
    box.addEventListener('click', ev => { const mb = ev.target.closest('.mag-btn'); if (mb) { const on = box.classList.toggle('mag-on'); mb.setAttribute('aria-pressed', on); return; } const nv = ev.target.closest('.lb-nav'); if (nv) { show(at + (nv.classList.contains('next') ? 1 : -1)); return; } box.remove(); });
    box.addEventListener('pointerdown', ev => ev.stopPropagation());
    box._step = d => show(at + d);
    document.body.appendChild(box);
  }
  SV.addEventListener('click', svClick);
  // The Studio web: the field's triangles strung between the picture's frame and the logo. Pull a strand and the logo feels it.
  (function stWeb() {
    let cv = null, g, W, H, pts = [], last = 0, mx = -1e4, my = -1e4, drag = null, E = 120, PT = 8, dot = null, lg = { x: 0, y: 0, vx: 0, vy: 0 }, logo = null, base = null;
    let geo = null, geo2 = null, rot = { y: 0, x: -.25, vy: .12, vx: 0 }, spin = null;
    function geodesic(f) {   // an icosahedron, each face cut into f*f triangles and pushed out onto the sphere
      const t = (1 + Math.sqrt(5)) / 2, V = [[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]];
      const F = [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
      const vs = [], key = new Map(), es = new Set(), id = v => { const n = Math.hypot(...v), u = v.map(c => c / n), k = u.map(c => c.toFixed(4)).join(); if (!key.has(k)) { key.set(k, vs.length); vs.push(u); } return key.get(k); };
      for (const [a, b, c] of F) { const A = V[a], B = V[b], C = V[c], grid = [];
        for (let i = 0; i <= f; i++) { grid.push([]); for (let j = 0; j <= f - i; j++) { const k = f - i - j; grid[i].push(id([0,1,2].map(d => (A[d] * k + B[d] * j + C[d] * i) / f))); } }
        const add = (p, q) => es.add(p < q ? p + '-' + q : q + '-' + p);
        for (let i = 0; i <= f; i++) for (let j = 0; j <= f - i; j++) { if (j < f - i) add(grid[i][j], grid[i][j + 1]); if (i < f) { if (j <= f - i - 1) add(grid[i][j], grid[i + 1][j]); if (j >= 1) add(grid[i][j], grid[i + 1][j - 1]); } } }
      return { vs, es: [...es].map(k => k.split('-').map(Number)), pr: vs.map(() => ({ x: 0, y: 0, z: 0 })) };
    }
    const project = (G, sx, sy, ry, rx, ox, oy) => { const cy = Math.cos(ry), sny = Math.sin(ry), cx = Math.cos(rx), snx = Math.sin(rx);
      G.vs.forEach(([x, y, z], i) => { const x1 = x * cy + z * sny, z1 = -x * sny + z * cy, y1 = y * cx - z1 * snx, z2 = y * cx * 0 + y * snx + z1 * cx, per = 1 / (1 + z2 * .18);
        const P = G.pr[i]; P.x = ox + x1 * sx * per; P.y = oy + y1 * sy * per; P.z = z2; }); };
    const drawGeo = (G, a) => { for (const [i, j] of G.es) { const A = G.pr[i], B = G.pr[j], dep = (2 - (A.z + B.z) / 2) / 3;   // nearer edges brighter
        g.strokeStyle = `rgba(229,239,255,${(.12 + dep * .5) * a})`; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke(); } };
    const build = c => {
      cv = c; g = c.getContext('2d'); const st = c.parentElement, sr = st.getBoundingClientRect(); logo = st.querySelector('.st-logo'); const ph = st.querySelector('.st-photo');
      W = sr.width; H = sr.height; const dpr = Math.min(2, devicePixelRatio || 1); c.width = W * dpr; c.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      try { const dist = camera.position.z - 0.3, visH = 2 * dist * Math.tan(22.5 * Math.PI / 180), ppw = innerHeight / visH;
        E = Math.min(visH * .7, visH * camera.aspect * .82) / (WROWS - 1) * ppw; PT = 0.11 * (innerHeight / 2) / dist; } catch (e) {}
      const lr = logo.getBoundingClientRect(), pr = ph.getBoundingClientRect();
      base = { cx: lr.left - sr.left + lr.width / 2, cy: lr.top - sr.top + lr.height / 2, rx: lr.width * .48, ry: lr.height * .5 };
      const top = pr.top - sr.top - 12, x0 = pr.left - sr.left - 12, x1 = pr.right - sr.left + 12;
      pts = [];
      const nb = Math.max(4, Math.round((x1 - x0) / (E * 1.05)));   // anchors along the frame's top line
      for (let i = 0; i <= nb; i++) pts.push({ kind: 'frame', hx: x0 + (x1 - x0) * i / nb, hy: top });
      for (let i = 0; i < 9; i++) { const a = Math.PI * (.12 + .76 * i / 8); pts.push({ kind: 'logo', ax: Math.cos(a) * base.rx * .9, ay: Math.sin(a) * base.ry * .98 }); }   // anchors along the bottom of the dome
      const yA = base.cy + base.ry, yB = top, rows = Math.max(1, Math.round((yB - yA) / (E * .85)) - 1);   // free points hanging between
      for (let r = 1; r <= rows; r++) { const t = r / (rows + 1), y = yA + (yB - yA) * t, half = base.rx + (((x1 - x0) / 2) - base.rx) * t, n = Math.max(3, Math.round(half * 2 / (E * 1.0)));
        for (let i = 0; i <= n; i++) pts.push({ kind: 'free', hx: base.cx - half + half * 2 * i / n + (Math.random() - .5) * E * .3, hy: y + (Math.random() - .5) * E * .25 }); }
      geo = geodesic(3); geo2 = geodesic(1);
      pts.forEach(p => { if (p.kind === 'logo') { p.hx = base.cx + p.ax; p.hy = base.cy + p.ay; } p.x = p.hx; p.y = p.hy; p.vx = p.vy = 0; p.ph = Math.random() * 7; p.sp = .25 + Math.random() * .3; });
      dot = document.createElement('canvas'); dot.width = dot.height = 64; const dg = dot.getContext('2d'), gr = dg.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(230,240,255,.85)'); gr.addColorStop(1, 'rgba(200,220,255,0)'); dg.fillStyle = gr; dg.fillRect(0, 0, 64, 64);
    };
    const near = (x, y) => { let b = null, bd = 30; for (const p of pts) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; b = p; } } return b; };
    const rel = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    addEventListener('pointermove', e => { if (!cv || !cv.isConnected) return; [mx, my] = rel(e); if (mx < -50 || my < -50 || mx > W + 50 || my > H + 50) { if (!drag) mx = my = -1e4; }
      if (drag) { drag.x = mx; drag.y = my; } if (!document.querySelector('.mir-tri')) SV.style.cursor = drag ? 'grabbing' : near(mx, my) ? 'grab' : ''; });
    SV.addEventListener('pointerdown', e => { if (!cv || !cv.isConnected) return; const [x, y] = rel(e), p = near(x, y);
      if (p && p.kind !== 'frame') { drag = p; e.preventDefault(); return; }
      if (base && Math.hypot((x - base.cx - lg.x) / (base.rx * 1.15), (y - base.cy - lg.y) / (base.ry * 1.15)) < 1) { spin = { x, y }; e.preventDefault(); } });   // grab the dome and spin it
    addEventListener('pointermove', e => { if (!spin || !cv) return; const [x, y] = rel(e); rot.vy = (x - spin.x) * .05; rot.vx = (y - spin.y) * .03; spin = { x, y }; });
    addEventListener('pointerup', () => { drag = null; spin = null; });
    const tick = now => {
      requestAnimationFrame(tick);
      const c = document.querySelector('.st-web'); if (!c) { cv = null; return; }
      if (c !== cv || Math.abs(c.parentElement.getBoundingClientRect().width - W) > 2 || Math.abs(c.parentElement.getBoundingClientRect().height - H) > 2) build(c);
      const dt = Math.min(.05, (now - last) / 1000 || .016); last = now, L = E * 1.3;
      // the logo floats on the web: a slow bob, pulled by the strands under it
      let fx = 0, fy = 0; pts.forEach(p => { if (p.kind === 'logo') { fx += p.x - (base.cx + p.ax + lg.x); fy += p.y - (base.cy + p.ay + lg.y); } });
      const bob = Math.sin(now / 1000 * .7) * 6;
      lg.vx += (fx * .9 - lg.x * 2.2) * dt; lg.vy += (fy * .9 + (bob - lg.y) * 2.2) * dt; lg.vx *= .92; lg.vy *= .92; lg.x += lg.vx * dt * 6; lg.y += lg.vy * dt * 6;
      logo.style.transform = `translate(${lg.x.toFixed(1)}px, ${lg.y.toFixed(1)}px) rotate(${(lg.x * .05).toFixed(2)}deg)`;
      for (const p of pts) {
        if (p.kind === 'frame') { p.x = p.hx; p.y = p.hy; continue; }
        if (p === drag) { p.x += (mx - p.x) * .5; p.y += (my - p.y) * .5; p.vx = p.vy = 0; continue; }
        const hx = p.kind === 'logo' ? base.cx + p.ax + lg.x : p.hx, hy = p.kind === 'logo' ? base.cy + p.ay + lg.y : p.hy;
        const wob = now / 1000 * .6 + p.ph, tx = hx + (p.kind === 'free' ? Math.cos(wob * p.sp) * E * .18 : 0), ty = hy + (p.kind === 'free' ? Math.sin(wob * p.sp * 1.3) * E * .14 : 0);
        p.vx += (tx - p.x) * 3 * dt; p.vy += (ty - p.y) * 3 * dt;
        const dx = p.x - mx, dy = p.y - my, d = Math.hypot(dx, dy); if (!drag && d < 110) { const f = (1 - d / 110) ** 2 * 700 * dt; p.vx += dx / (d + 1e-3) * f; p.vy += dy / (d + 1e-3) * f; }
        p.vx *= .9; p.vy *= .9; p.x += p.vx * dt; p.y += p.vy * dt;
      }
      // strands pull on their neighbours, so dragging one point tugs the web and the logo
      if (drag) for (const p of pts) if (p !== drag && p.kind !== 'frame') { const d = Math.hypot(p.x - drag.x, p.y - drag.y); if (d < L * 1.6) { const k = (1 - d / (L * 1.6)) * 4 * dt; p.vx += (drag.x - p.x) * k; p.vy += (drag.y - p.y) * k; } }
      g.clearRect(0, 0, W, H); g.lineWidth = .8;
      // the dome: a slowly turning geodesic sphere around the logo, with a larger, sparser one turning the other way
      if (!spin) { rot.vy += (.12 - rot.vy) * .01; rot.vx *= .97; }
      const hov = mx > -1e3 ? (my - base.cy) / H * .3 : 0;
      rot.y += rot.vy * dt; rot.x += rot.vx * dt + (-.25 + hov - rot.x) * .02;
      const ox = base.cx + lg.x, oy = base.cy + lg.y, breathe = 1 + Math.sin(now / 1000 * .5) * .02;
      project(geo, base.rx * breathe, base.ry * breathe, rot.y, rot.x, ox, oy); project(geo2, base.rx * 1.14, base.ry * 1.14, -rot.y * .6 + 1, rot.x * .6, ox, oy);
      drawGeo(geo2, .45); drawGeo(geo, 1);
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i], b = pts[j]; if (a.kind === 'frame' && b.kind === 'frame') continue; const dx = a.x - b.x; if (dx > L || dx < -L) continue; const d = Math.hypot(dx, a.y - b.y);
        if (d < L) { const c2 = .72 * (.4 + (1 - d / L) * .6) * Math.min(1, (1 - d / L) * 3); g.strokeStyle = `rgba(229,239,255,${c2 * .7})`; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
      }
      for (const p of pts) if (p.kind === 'logo') { let best = null, bd = 1e9; for (const P of geo.pr) if (P.z < .2) { const d = Math.hypot(P.x - p.x, P.y - p.y); if (d < bd) { bd = d; best = P; } }
        if (best && bd < L) { g.strokeStyle = 'rgba(229,239,255,.4)'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(best.x, best.y); g.stroke(); } }
      if (!drag) for (const p of pts) { const d = Math.hypot(p.x - mx, p.y - my); if (d < 170 && d > 110) { g.strokeStyle = `rgba(255,255,255,${(1 - d / 170) * .5})`; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(mx, my); g.stroke(); } }
      g.globalCompositeOperation = 'lighter';
      for (const p of pts) { const d = PT * (p === drag ? 1.1 : .85); g.globalAlpha = .9; g.drawImage(dot, p.x - d / 2, p.y - d / 2, d, d); }
      for (const P of geo.pr) { const dep = (2 - P.z) / 3, d = PT * (.4 + dep * .55); g.globalAlpha = .25 + dep * .65; g.drawImage(dot, P.x - d / 2, P.y - d / 2, d, d); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    };
    requestAnimationFrame(tick);
  })();
  window.__fitTex = (img, W, small) => { W = Math.max(64, Math.round(W));   /* Oct 27: big pictures are drawn from a copy shrunk to the size they are shown (phones use a sharp, pre-made small copy), so they stay as crisp as a plain picture */
    if (small && W <= 1400) { if (!small.complete || !small.naturalWidth) return null; img = small; }
    if (img.naturalWidth <= W * 1.15) return img;
    const c = document.createElement('canvas'); c.width = W; c.height = Math.round(W * img.naturalHeight / img.naturalWidth); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return c; };
  const __small = k => { if (!window[k]) return null; const key = '_' + k; if (!window[key]) { window[key] = new Image(); window[key].src = window[k]; } return window[key]; };
  // The Studio picture is water: the cursor draws slow ripples through the mountains and the leaf (placeholder until a water picture goes here)
  (function stWater() {
    let host = null, R = null, sc, cam, U, ht, data, a, b, N = 160, M = 48, mx = -1, my = -1, on = false, lx = -1, ly = -1;
    const setup = h => { if (innerWidth <= 760) { host = h; return; }   /* Oct 27 phone: the plain photo, as sharp as the album; no live effect */
      host = h; let img = h.querySelector('img');
      if (window.JOURNEY_DATA) { if (!h._jimg) { h._jimg = new Image(); h._jimg.src = window.JOURNEY_DATA; } img = h._jimg; }   /* Oct 27: the picture is also kept inside the page as data, so the clouds and water work even when the page is opened from the Mac's files */
      if (!img.complete || !img.naturalWidth) { host = null; return; }
      if (!window.JOURNEY_DATA) try { const tc = document.createElement('canvas'); tc.width = tc.height = 2; const tg = tc.getContext('2d'); tg.drawImage(img, 0, 0, 2, 2); tg.getImageData(0, 0, 1, 1); } catch (e) { return; }   /* Oct 27: if the browser won't let the picture be drawn live, the plain picture shows instead of a black box */
      R = new THREE.WebGLRenderer({ antialias: true, alpha: false }); R.setPixelRatio(Math.min(3, devicePixelRatio)); R.domElement.className = 'st-water'; h.appendChild(R.domElement);
      a = new Float32Array(N * M); b = new Float32Array(N * M); data = new Uint8Array(N * M * 4); ht = new THREE.DataTexture(data, N, M, THREE.RGBAFormat); ht.magFilter = ht.minFilter = THREE.LinearFilter;
      const src = window.__fitTex(img, h.offsetWidth * Math.min(3, devicePixelRatio), __small('JOURNEY_DATA_S')); if (!src) { host = null; R.dispose(); R.forceContextLoss(); R = null; h.querySelector('canvas.st-water') && h.querySelector('canvas.st-water').remove(); return; } const t = new THREE.Texture(src); t.needsUpdate = true; t.minFilter = THREE.LinearFilter;
      U = { tex: { value: t }, h: { value: ht }, time: { value: 0 }, ph: { value: innerWidth <= 760 ? 1 : 0 } }; sc = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position, 1.); }',
        fragmentShader: `uniform sampler2D tex, h; uniform float time, ph; varying vec2 v;
          float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1,0)), f.x), mix(hs(i + vec2(0,1)), hs(i + vec2(1,1)), f.x), f.y); }
          float fbm(vec2 p){ float a = .5, r = 0.; for (int i = 0; i < 6; i++) { r += a * ns(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return r; }
          void main(){ vec2 e = vec2(1./160., 1./48.); float l = texture2D(h, v - vec2(e.x,0.)).r, r = texture2D(h, v + vec2(e.x,0.)).r, d = texture2D(h, v - vec2(0.,e.y)).r, u = texture2D(h, v + vec2(0.,e.y)).r;
          vec2 n = vec2(l - r, d - u) * smoothstep(.44, .56, v.x); vec3 c = texture2D(tex, v + n * .042).rgb;   // ripples on the leaf only; the clouds own the mountains c += max(0., n.x + n.y) * .25;
          // wisps of cloud drifting through the peaks: two layers of soft noise at different speeds, thicker low in the valleys, gone before the leaf
          vec2 q = vec2(v.x * 3.3, v.y * 1.1); float t = time * .03;
          float w = fbm(q * 2.2 + vec2(-t * 2.2, t * .3) + fbm(q * 1.4 + vec2(t, 0.)) * 1.3);
          float w2 = fbm(q * 4.5 + vec2(-t * 3.6, -t * .4));
          float cl = smoothstep(.43, .84, w) * .65 + smoothstep(.43, .80, w2) * .58;   /* Oct 27: about 30% more cloud */
          float band = smoothstep(.02, .2, v.y) * (1. - smoothstep(.9, 1., v.y));
          cl *= band * (1. - smoothstep(.32, .5, v.x)); cl *= smoothstep(.04, .22, dot(c, vec3(.333))); cl *= mix(1., .5, ph);   /* phone: the picture is small, so the clouds are half as thick */   /* Oct 27: no cloud over the parts that fade to black */
          c = mix(c, vec3(.93, .95, .98), clamp(cl, 0., .75)); gl_FragColor = vec4(c, 1.); }` })));
      h.addEventListener('pointermove', e => { const r = h.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width; my = (e.clientY - r.top) / r.height; on = true; });
      h.addEventListener('pointerleave', () => { on = false; });
      const tch = e => { const t = e.touches[0]; if (!t) return; const r = h.getBoundingClientRect(); mx = (t.clientX - r.left) / r.width; my = (t.clientY - r.top) / r.height; on = true; };   // phone: a finger on the picture moves the water too (scrolling still works)
      h.addEventListener('touchstart', tch, { passive: true }); h.addEventListener('touchmove', tch, { passive: true }); h.addEventListener('touchend', () => { setTimeout(() => { on = false; }, 900); }, { passive: true });
    };
    const tick = () => { requestAnimationFrame(tick);
      const h = document.querySelector('.st-photo'); if (!h) { if (R) { R.dispose(); R.forceContextLoss(); R = null; } host = null; return; }
      if (h !== host) { if (R) { R.dispose(); R.forceContextLoss(); R = null; } setup(h); if (!R) return; }
      if (!R) return;
      const r = h.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      R.setSize(r.width, r.height, false);
      if (on) { const x = mx * N | 0, y = (1 - my) * M | 0, steps = lx < 0 ? 1 : Math.max(1, Math.hypot(x - lx, y - ly) | 0);
        for (let s = 0; s < steps; s++) { const ix = lx < 0 ? x : Math.round(lx + (x - lx) * s / steps), iy = ly < 0 ? y : Math.round(ly + (y - ly) * s / steps);
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = ix + dx, Y = iy + dy; if (X > 0 && X < N - 1 && Y > 0 && Y < M - 1) a[Y * N + X] = .7; } } lx = x; ly = y; } else lx = ly = -1;
      for (let y = 1; y < M - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; b[i] = ((a[i - 1] + a[i + 1] + a[i - N] + a[i + N]) / 2 - b[i]) * .965; }
      [a, b] = [b, a]; for (let i = 0; i < N * M; i++) { data[i * 4] = Math.max(0, Math.min(255, 128 + a[i] * 90)); data[i * 4 + 3] = 255; } ht.needsUpdate = true; U.time.value = performance.now() / 1000; R.render(sc, cam); };
    requestAnimationFrame(tick);
  })();
  // The pier at night: the harbour water moves and its reflections shimmer
  (function stPier() {
    let host = null, R = null, sc, cam, U, cv;
    const setup = h => { if (innerWidth <= 760) { host = h; return false; }   /* Oct 27 phone: the plain photo, as sharp as the album; no live effect */
      const img = h.querySelector('img'); if (!img || !img.complete || !img.naturalWidth) return false; host = h;
      R = new THREE.WebGLRenderer({ antialias: false, alpha: false }); R.setPixelRatio(Math.min(3, devicePixelRatio)); cv = R.domElement; cv.className = 'st-sea'; h.appendChild(cv);
      const src = window.__fitTex(img, h.offsetWidth * Math.min(3, devicePixelRatio), __small('PIER_DATA_S')); if (!src) { cv.remove(); R.dispose(); R.forceContextLoss(); R = null; host = null; return false; } const t = new THREE.Texture(src); t.needsUpdate = true; t.minFilter = THREE.LinearFilter;
      U = { tex: { value: t }, time: { value: 0 } }; sc = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position, 1.); }',
        fragmentShader: `uniform sampler2D tex; uniform float time; varying vec2 v;
          float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1,0)), f.x), mix(hs(i + vec2(0,1)), hs(i + vec2(1,1)), f.x), f.y); }
          void main(){ float yt = 1. - v.y, t = time;
            // the harbour: below the far shore and right of the railing
            float edge = .516 + (yt - .6) * .57 + .045;   // keep well clear of the railing and its posts
            float sea = smoothstep(.612, .64, yt) * smoothstep(edge, edge + .03, v.x);
            float depth = clamp((yt - .61) / .39, 0., 1.);
            vec2 q = vec2(v.x * 26., yt * 90. - t * 1.1);
            vec2 off = vec2((ns(q) - .5) * .010 + sin(yt * 140. - t * 1.6) * .0022, (ns(q * 1.7 + 3.) - .5) * .003) * (.35 + depth) * sea;
            vec3 c = texture2D(tex, v + off).rgb;
            float lum = dot(c, vec3(.299, .587, .114));
            // reflections break up and glint as the surface moves
            float sh = ns(vec2(v.x * 70., yt * 34. - t * 1.4));
            c *= mix(1., .78 + sh * .5, sea * smoothstep(.12, .45, lum));
            // lights twinkle: each bright point breathes on its own slow beat, above the water only
            // (twinkling lights and stars tried and removed: the water alone)
            gl_FragColor = vec4(c, 1.); }` })));
      return true; };
    const tick = () => { requestAnimationFrame(tick);
      const h = document.querySelector('.st-pier'); if (!h) { if (R) { R.dispose(); R.forceContextLoss(); R = null; } host = null; return; }
      if (h !== host) { if (R) { R.dispose(); R.forceContextLoss(); R = null; } if (!setup(h)) return; }
      if (!R) return;
      const img = h.querySelector('img'), r = img.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      cv.style.left = img.offsetLeft + 'px'; cv.style.top = img.offsetTop + 'px'; cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
      R.setSize(r.width, r.height, false); U.time.value = performance.now() / 1000; R.render(sc, cam); };
    requestAnimationFrame(tick);
  })();
  // The Studio logo arrives through an opening iris: the logo is revealed inside a circle that grows from its centre,
  // and the ring of light at the circle's edge keeps growing, whole, until it has left the screen
  (function stIris() {
    let seen = null;
    const play = lo => { return;   // the iris and its ring of light are retired: the logo simply appears
      const r0 = lo.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
      const far = Math.max(Math.hypot(cx, cy), Math.hypot(innerWidth - cx, cy), Math.hypot(cx, innerHeight - cy), Math.hypot(innerWidth - cx, innerHeight - cy)) + 60;
      const logoR = Math.hypot(r0.width, r0.height) / 2, ring = document.createElement('i'); ring.className = 'st-ring'; document.body.appendChild(ring);
      const t0 = performance.now(), dur = 1100, ease = x => Math.pow(x, 1.45);   // slow at first while the logo opens, then the ring speeds outward
      lo.style.clipPath = 'circle(0px at 50% 50%)';
      (function f() { const k = Math.min(1, (performance.now() - t0) / dur), R = ease(k) * far, b = lo.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
        lo.style.clipPath = R >= logoR ? 'none' : `circle(${R.toFixed(1)}px at 50% 50%)`;
        ring.style.left = x + 'px'; ring.style.top = y + 'px'; ring.style.width = ring.style.height = (R * 2) + 'px'; ring.style.opacity = k < .9 ? 1 : (1 - k) * 10;
        if (k < 1) requestAnimationFrame(f); else { ring.remove(); lo.style.clipPath = ''; } })();
    };
    const tick = () => { requestAnimationFrame(tick); const lo = document.querySelector('.st-logo'); if (!lo) { seen = null; return; }
      if (lo !== seen) { seen = lo; return;   // retired: no iris
        const r = lo.getBoundingClientRect(); if (r.width > 10 && r.top < innerHeight * .85 && r.bottom > 0) { seen = lo; setTimeout(() => play(lo), 120); } } };
    requestAnimationFrame(tick);
  })();
  // The Mirror's galaxy, built in 3D: a spiral of glowing stars with a warm core and blue arms, turning slowly.
  // The cursor tilts it so you see its depth; drag to turn it yourself.
  (function galaxy3D() {
    let host = null, R, sc, cam, pts, tilt = { x: .9, y: 0 }, aim = { x: .9, y: 0 }, spin = 0, drag = null, vis = false;
    const build = h => { host = h; R = new THREE.WebGLRenderer({ antialias: true, alpha: true }); R.setPixelRatio(Math.min(2, devicePixelRatio)); h.appendChild(R.domElement);
      sc = new THREE.Scene(); cam = new THREE.PerspectiveCamera(50, 16 / 9, .1, 100); cam.position.set(0, 0, 6.2);
      const N = innerWidth < 760 ? 60000 : 140000, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), arms = 4, core = new THREE.Color('#ffd9a8'), arm = new THREE.Color('#7fa8ff'), c = new THREE.Color();
      for (let i = 0; i < N; i++) { const r = Math.pow(Math.random(), 1.6) * 4.2, br = (i % arms) / arms * Math.PI * 2, sw = r * 1.15;
        const sp = Math.pow(Math.random(), 3) * (Math.random() < .5 ? 1 : -1) * (.25 + r * .12), sy = Math.pow(Math.random(), 3) * (Math.random() < .5 ? 1 : -1) * (.12 + .25 * Math.exp(-r)), sz = Math.pow(Math.random(), 3) * (Math.random() < .5 ? 1 : -1) * (.25 + r * .12);
        pos[i * 3] = Math.cos(br + sw) * r + sp; pos[i * 3 + 1] = sy; pos[i * 3 + 2] = Math.sin(br + sw) * r + sz;
        c.copy(core).lerp(arm, Math.min(1, r / 3.2)); const k = .55 + Math.random() * .45; col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const dot = document.createElement('canvas'); dot.width = dot.height = 32; const dg = dot.getContext('2d'), gr = dg.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); dg.fillStyle = gr; dg.fillRect(0, 0, 32, 32);
      pts = new THREE.Points(g, new THREE.PointsMaterial({ size: .028, map: new THREE.CanvasTexture(dot), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })); sc.add(pts);
      const bg = new Float32Array(3000 * 3); for (let i = 0; i < 3000; i++) { const v = new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(18 + Math.random() * 20); bg[i * 3] = v.x; bg[i * 3 + 1] = v.y; bg[i * 3 + 2] = v.z; }   // distant stars behind it
      const bgG = new THREE.BufferGeometry(); bgG.setAttribute('position', new THREE.BufferAttribute(bg, 3)); sc.add(new THREE.Points(bgG, new THREE.PointsMaterial({ size: .06, color: 0x9aa6c4, transparent: true, opacity: .6, depthWrite: false })));
      h.addEventListener('pointermove', e => { const b = h.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5;
        if (drag !== null) { spin += (e.clientX - drag) * .006; drag = e.clientX; } aim.x = .9 + y * .7; aim.y = x * .5; });
      h.addEventListener('pointerdown', e => { drag = e.clientX; h.setPointerCapture(e.pointerId); h.style.cursor = 'grabbing'; });
      h.addEventListener('pointerup', () => { drag = null; h.style.cursor = ''; });
      h.addEventListener('pointerleave', () => { aim.x = .9; aim.y = 0; });
      new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe(h);
    };
    let last = 0;
    const tick = now => { requestAnimationFrame(tick); const h = document.querySelector('.mir-g3'); if (!h) { if (R) { R.dispose(); R.forceContextLoss(); R = null; } host = null; return; }
      if (h !== host) build(h); if (!vis) return; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
      const b = h.getBoundingClientRect(); R.setSize(b.width, b.height, false); cam.aspect = b.width / b.height; cam.updateProjectionMatrix();
      tilt.x += (aim.x - tilt.x) * .04; tilt.y += (aim.y - tilt.y) * .04; spin += dt * .06;
      pts.rotation.set(tilt.x, spin, 0); sc.rotation.y = tilt.y * .3; R.render(sc, cam); };
    requestAnimationFrame(tick);
  })();
  // film-page video controls: they all play on their own; the panel underneath pauses, plays and scrubs
  SV.addEventListener('click', e => { const pp = e.target.closest('.pj-pp'); if (!pp) return; e.stopPropagation(); const v = pp.closest('.pj-item').querySelector('video'); if (v.paused) { v.play(); pp.classList.remove('paused'); } else { v.pause(); pp.classList.add('paused'); } }, true);
  SV.addEventListener('pointerdown', e => { const bar = e.target.closest('.pj-bar'); if (!bar) return; e.stopPropagation(); const v = bar.closest('.pj-item').querySelector('video');
    const seek = ev => { const r = bar.getBoundingClientRect(); if (v.duration) v.currentTime = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * v.duration; };
    seek(e); const mv = ev => seek(ev), up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); });
  (function pjBars() { requestAnimationFrame(pjBars); SV.querySelectorAll('.pj-item video').forEach(v => { const i = v.closest('.pj-item').querySelector('.pj-bar i'); if (i && v.duration) i.style.width = (v.currentTime / v.duration * 100) + '%'; }); })();
  // The Mirror's statements rise in as they scroll into view
  const mirIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); mirIO.unobserve(e.target); } }), { threshold: .35 });
  new MutationObserver(() => document.querySelectorAll('.mir-sing:not(.in), .fw-sec .sec-head h3:not(.in), .art-words .art-head:not(.in), .fw-sets:not(.in), .reel-txt h3:not(.in)').forEach(el => mirIO.observe(el))).observe(SV, { childList: true, subtree: true });
  // The Mirror: clusters of the opening's linked triangles. Ten orbit the eye, four more wander down the sides to the first line and back.
  // Grab any cluster and throw it; it glides, then finds its way home. Points never settle on the writing.
  (function mirTri() {
    let cv = null, g, W, H, HH, pts = [], cl = [], links = [], seams = [], last = 0, mx = -1e4, my = -1e4, drag = null, boxes = [], noClick = false;
    let wide = null, lastM = 0, fly = null, ov = null, og = null, calmT = -1e9, edge = 1, lowA = null, noGo = [];   // edge: just below the thin line along the top of the eye; nothing is ever drawn above it   // the hand-off from the opening: its pieces travel on a screen overlay until they land
    const near = (x, y, r = 30) => { let best = null, bd = r; for (const p of pts) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } } return best; };
    const measure = () => {   // the canvas runs from the top of the eye to the bottom of the first statement
      const st = cv.parentElement, hero = st.querySelector('.mir-hero'), first = (f => f && f.getClientRects().length ? f : null)(SV.querySelector('.mir-first')), sr = st.getBoundingClientRect();   /* r4: only while it shows */
      W = sr.width; HH = hero.getBoundingClientRect().height; H = first ? first.getBoundingClientRect().bottom - sr.top : HH; edge = hero.getBoundingClientRect().top - sr.top + 1;
      /* r7 Dec 19 (Sandy): more clusters below the eye, round "14 CHAPTERS" and to the right of the moon; they stop just under that row */
      lowA = null; H0 = 0; const mrow = innerWidth > 760 && SV.classList.contains('ms-screens') ? SV.querySelector('.ms-moon-row') : null;
      if (mrow) { const rr = mrow.getBoundingClientRect(), ch = mrow.querySelector('.ms-ch'), sk = mrow.querySelector('.ms-sky'), cr0 = ch.getBoundingClientRect(), kr = sk.getBoundingClientRect();
        H = rr.bottom - sr.top + 30; const yT = cr0.top - sr.top + cr0.height / 2, yM = kr.top - sr.top + kr.height / 2, yU = (HH + (rr.top - sr.top)) / 2, l = cr0.left - sr.left, rgt = kr.right - sr.left;
        lowA = [[W * .1, yU], [W * .9, yU], [l + cr0.width / 2, cr0.top - sr.top - 85], [W * .68, yU - 30], [l - Math.min(300, l * .62), yT - 40], [rgt + Math.min(240, (W - rgt) * .45), yM], [W * .06, yM + 60], [W * .94, yT + 70]];
        noGo = [[cr0.left - sr.left - 40, cr0.top - sr.top - 40, cr0.right - sr.left + 40, cr0.bottom - sr.top + 40], [kr.left - sr.left - 50, kr.top - sr.top - 50, kr.right - sr.left + 50, kr.bottom - sr.top + 70], [-9999, rr.bottom - sr.top - 6, W + 9999, rr.bottom - sr.top + 9999]];
        /* r13 Dec 20 (Sandy): the same clusters again in the gap under the elemental strip, before DEMO REEL, spread to both sides (never on the strip, the words or the title) */
        const dr = SV.querySelector('.ms-dr-row'), ev = SV.querySelector('.el-vids');
        if (dr && ev && ev.getBoundingClientRect().bottom < dr.getBoundingClientRect().top) { const dc = dr.querySelector('.ms-ch').getBoundingClientRect(), dk = dr.querySelector('.ms-dr-sky').getBoundingClientRect(), vb = ev.getBoundingClientRect().bottom - sr.top,
            dT = Math.min(dc.top, dk.top) - sr.top, dB = Math.max(dc.bottom, dk.bottom) - sr.top, gy = (vb + dT) / 2, dm = (dc.top + dc.bottom) / 2 - sr.top;
          H0 = H; Y2 = vb + 30; H = dB + 30; lowA.push([dc.left - sr.left + dc.width / 2, dc.top - sr.top - 85], [W * .1, dm - 10], [W * .19, gy + 10], [W * .82, gy + 10], [W * .92, dm - 10]);
          noGo[2][3] = vb + 10; noGo.push([dc.left - sr.left - 40, dc.top - sr.top - 40, dc.right - sr.left + 40, dc.bottom - sr.top + 40], [dk.left - sr.left - 50, dk.top - sr.top - 50, dk.right - sr.left + 50, dk.bottom - sr.top + 50], [-9999, dB + 6, W + 9999, dB + 9999]); } } else noGo = [];   /* r9: and never over the film strip */
      const dpr = Math.min(2, devicePixelRatio || 1); cv.style.height = H + 'px'; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      boxes = first ? [...first.querySelectorAll('p')].map(el => { const r = el.getBoundingClientRect(), x0 = r.left + (r.width - Math.min(r.width, el.scrollWidth)) / 2;
        const rg = document.createRange(); rg.selectNodeContents(el); const tr = rg.getBoundingClientRect();
        return [tr.left - sr.left - 28, tr.top - sr.top - 22, tr.right - sr.left + 28, tr.bottom - sr.top + 22]; }) : [];
    };
    const home = (q, t) => {
      if (q.kind === 'low') { q.a += q.sp * t; const A = lowA && lowA[q.n % lowA.length] || [W * (.1 + .8 * (q.n * 3 % 8) / 7), HH + 150];   /* on the way from the opening, before the page below is laid out: just under the eye */
        const e = t && q.at ? Math.min(1, t * 3) : 1; q.at = q.at ? [q.at[0] + (A[0] - q.at[0]) * e, q.at[1] + (A[1] - q.at[1]) * e] : [A[0], A[1]];   /* when its spot moves it glides there, never jumps */
        return [q.at[0] + Math.cos(q.a) * 46, q.at[1] + Math.sin(q.a * 1.3) * 26]; }   // r7: drift slowly round its own spot
      if (q.kind === 'orbit') { q.a += q.sp * t; return [W / 2 + Math.cos(q.a) * W * .43 * q.r, HH / 2 + Math.sin(q.a) * HH * .47 * q.r]; }
      q.a += q.sp * t;   // wanderers: up and down the side, from beside the eye to beside the words
      const T = HH * .55, B = (boxes.length ? Math.min(...boxes.map(b => b[1])) : H) - 30, M = (T + B) / 2, top = q.band ? M + 30 : T, bot = q.band ? B : M - 30, y = (top + bot) / 2 + Math.sin(q.a) * (bot - top) / 2;
      return [W / 2 + q.side * W * (.42 + .03 * Math.sin(q.a * 1.7)), y];
    };
    const fit = (q, x, y) => [Math.max(4 - q.ext[0], Math.min(W - 4 - q.ext[2], x)), Math.max((q.extra ? Y2 : edge + PT / 2 + 4) - q.ext[1], Math.min((q.extra || !H0 ? H : H0) - 4 - q.ext[3], y))];   /* r13: the clusters above keep their old area; the new ones stay in the gap above DEMO REEL */
    let H0 = 0, Y2 = 0;   // a whole piece stays on the canvas, below the eye's top line
    let E = 120, PT = 8, FOG = .8;
    const scale = () => {   // exactly the field after Begin: its triangle edge, its point size as three.js draws it, and the scene's fog on it
      try { const dist = camera.position.z - 0.3, visH = 2 * dist * Math.tan(22.5 * Math.PI / 180), ppw = innerHeight / visH;
        E = Math.min(visH * .7, visH * camera.aspect * .82) / (WROWS - 1) * ppw; PT = 0.11 * (innerHeight / 2) / dist; FOG = Math.exp(-((0.08 * dist) ** 2)); } catch (e) { E = Math.min(innerHeight * .7, innerWidth * .82) / 5; PT = 8; FOG = .8; }
    };
    const freshField = () => {   // arriving any other way: a field laid out as it is after Begin — points spread evenly through the band, linked to near neighbours
      const tall = innerWidth < innerHeight * .9, half = tall ? innerHeight * .3 : Math.min(innerHeight / 2 - 120, Math.max(140, innerHeight * .21));
      const bw = innerWidth * .96, bh = half * 2, n = Math.max(20, Math.min(260, Math.round(bw * bh * 2 / (Math.sqrt(3) * E * E) * 2.2))), Lp = E * 1.3;
      const src = []; for (let i = 0; i < n; i++) src.push({ x: (innerWidth - bw) / 2 + Math.random() * bw, y: innerHeight / 2 - half + Math.random() * bh });
      const lk = []; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const d = Math.hypot(src[a].x - src[b].x, src[a].y - src[b].y); if (d < Lp) lk.push([a, b, d / Lp]); }
      return { pts: src, links: lk };
    };
    const chunkUp = (src, n) => {   // divide the field by position into about n pieces (k-means from well-spread seeds)
      let cs = [src.reduce((m, p) => p.x < m.x ? p : m, src[0])].map(p => ({ x: p.x, y: p.y }));
      while (cs.length < Math.min(n, src.length)) { let best = src[0], bd = -1; for (const p of src) { let d = 1e18; for (const c of cs) d = Math.min(d, (c.x - p.x) ** 2 + (c.y - p.y) ** 2); if (d > bd) { bd = d; best = p; } } cs.push({ x: best.x, y: best.y }); }
      const lab = new Int32Array(src.length);
      for (let it = 0; it < 12; it++) {
        src.forEach((p, i) => { let b = 0, bd = 1e18; cs.forEach((c, k) => { const d = (c.x - p.x) ** 2 + (c.y - p.y) ** 2; if (d < bd) { bd = d; b = k; } }); lab[i] = b; });
        cs = cs.map((c, k) => { let sx = 0, sy = 0, m = 0; src.forEach((p, i) => { if (lab[i] === k) { sx += p.x; sy += p.y; m++; } }); return m ? { x: sx / m, y: sy / m } : c; });
      }
      return [...new Set(lab)].map(k => src.map((p, i) => lab[i] === k ? i : -1).filter(i => i >= 0));
    };
    /* r13: more clusters for the gap above DEMO REEL: cut from a second field exactly like the first (same density, same 18 pieces), so they look the same. They only ever join the others, which stay as they are */
    const more = () => { if (!(lowA && lowA.length > 8 && innerWidth >= 760) || cl.some(q => q.extra)) return;
      const F2 = freshField(), src = F2.pts, at = new Int32Array(src.length).fill(-1), lab = new Int32Array(src.length).fill(-1);
      chunkUp(src, 18).filter(x => x.length >= 3).sort((u, v) => v.length - u.length).slice(1, 6).forEach((ix, n) => {   /* r14 (Sandy): one more for the open sky above DEMO REEL (its title dropped); the biggest of all stays above 14 CHAPTERS */
        const k = cl.length, cx = ix.reduce((s, i) => s + src[i].x, 0) / ix.length, cy = ix.reduce((s, i) => s + src[i].y, 0) / ix.length, xs = ix.map(i => src[i].x - cx), ys = ix.map(i => src[i].y - cy);
        const q = { kind: 'low', n: 8 + n, a: n * 1.3, sp: 0.05 * (n % 2 ? 1 : -1), ox: 0, oy: 0, extra: 1, free: 0, vx: 0, vy: 0, ext: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], f: null };
        [q.x, q.y] = fit(q, ...home(q, 0)); q.f = { x: q.x, y: q.y, d: 0, D: .001, c: 0, th: 0 }; cl.push(q);
        ix.forEach((i, j) => { lab[i] = k; at[i] = pts.length; pts.push({ k, rx: xs[j], ry: ys[j], ox: xs[j], oy: ys[j], x: q.x + xs[j], y: q.y + ys[j], vx: 0, vy: 0, ph: Math.random() * 7, sp: .25 + Math.random() * .3 }); }); });
      F2.links.forEach(([a, b, r]) => { if (lab[a] >= 0 && lab[a] === lab[b]) links.push([at[a], at[b], r, Math.hypot(src[a].x - src[b].x, src[a].y - src[b].y)]); }); };
    const setup = c => {
      cv = c; g = c.getContext('2d'); wide = innerWidth > 760; if (wide && window.MirrorLayout) MirrorLayout.run(); measure(); scale();   /* Dec 31 (Sandy: the clusters glitch on arrival): the page is laid out first, so the set drawn here is the one that stays */
      fly = null; if (ov) { ov.remove(); ov = null; }
      const hand = innerWidth >= 760 && mirHand && performance.now() - mirHand.t0 < 1500 && mirHand.pts.length ? mirHand : null; mirHand = null;
      const F = hand || freshField(), src = F.pts, groups = innerWidth < 760 ? chunkUp(src, 18).filter(g => g.length >= 3).sort((u, v) => u.length - v.length).slice(0, 11)   /* Oct 25: two more clusters on the phone */ : chunkUp(src, lowA || (hand && wide) ? 18 : 10), N = groups.length, cr = cv.getBoundingClientRect();
      // the pieces become the page's clusters: some orbit the eye (starting round its upper half, so they land in view), the rest wander the sides
      const nl = lowA || (hand && wide) ? Math.min(8, Math.max(0, N - 10)) : 0, nw = N - nl >= 8 ? 4 : N - nl >= 5 ? 2 : 0, no = N - nw - nl, slots = [], spd = innerWidth < 760 ? 3.4 : 1;   // phone: livelier, so the triangles visibly travel round the eye
      for (let k = 0; k < no; k++) slots.push({ kind: 'orbit', a: Math.PI + (k + .5) * 2 * Math.PI / no, sp: spd * 0.035, r: .9 + (k % 2) * .06, ox: 0, oy: 0 });   // one ring: evenly spaced, all turning together, so they keep their distance
      for (let k = 0; k < nl; k++) slots.push({ kind: 'low', n: k, a: k * 1.7, sp: spd * 0.05 * (k % 2 ? 1 : -1), ox: 0, oy: 0 });
      for (let k = 0; k < nw; k++) slots.push({ kind: 'wander', side: k % 2 ? 1 : -1, band: k >> 1, a: -Math.PI / 2, sp: spd * 0.14, ox: 0, oy: 0 });   // the sides mirror each other, each in its own lane
      const pieces = groups.map(ix => { let x = 0, y = 0; ix.forEach(i => { x += src[i].x; y += src[i].y; }); return { ix, x: x / ix.length, y: y / ix.length }; });
      const pairs = []; pieces.forEach((pc, i) => slots.forEach((s, j) => { const [hx, hy] = home(s, 0); pairs.push([(hx + cr.left - pc.x) ** 2 + (hy + cr.top - pc.y) ** 2, i, j]); }));
      pairs.sort((u, v) => u[0] - v[0]); const slotOf = new Int32Array(groups.length).fill(-1), taken = new Uint8Array(slots.length);
      { const j2 = slots.findIndex(s => s.kind === 'low' && s.n === 2); if (j2 >= 0) { let bi = -1; pieces.forEach((pc, i) => { if (bi < 0 || pc.ix.length > pieces[bi].ix.length) bi = i; }); if (bi >= 0) { slotOf[bi] = j2; taken[j2] = 1; } } }   /* r9 (Sandy): the open sky above "14 CHAPTERS" gets the most complex structure, never a lone stick */
      for (const [, i, j] of pairs) if (slotOf[i] < 0 && !taken[j] && !(slots[j].kind === 'low' && pieces[i].ix.length < 3 && pieces.some((pc, m) => m !== i && slotOf[m] < 0 && pc.ix.length >= 3))) { slotOf[i] = j; taken[j] = 1; }   /* r9: lone sticks drift elsewhere; the low spots get real structures */
      for (const [, i, j] of pairs) if (slotOf[i] < 0 && !taken[j]) { slotOf[i] = j; taken[j] = 1; }   // each piece takes the nearest free home, so nothing crosses the page needlessly
      slotOf.forEach((v, i) => { if (v >= 0 || !slots.length) return; let j = slots.findIndex((_, jj) => !taken[jj]); if (j < 0) { slots.push(Object.assign({}, slots[i % slots.length], { x: pieces[i].x, y: pieces[i].y })); j = slots.length - 1; } slotOf[i] = j; taken[j] = 1; });   // Dec 21: a piece that found no free home gets one (it used to throw 'can't convert undefined to object')
      cl = []; pts = []; links = []; seams = []; const at = new Int32Array(src.length);
      pieces.forEach((pc, k) => {
        const th = hand ? (Math.random() - .5) * .4 : 0, co = Math.cos(th), si = Math.sin(th), ext = [1e9, 1e9, -1e9, -1e9];   // at most a gentle turn on the way
        const q = Object.assign(slots[slotOf[k]], { free: 0, vx: 0, vy: 0, ext, f: hand ? { x: pc.x, y: pc.y, d: .2 + Math.random() * .3, D: 1.5, c: (Math.random() - .5) * .35, th } : null });
        pc.ix.forEach(i => { const rx = src[i].x - pc.x, ry = src[i].y - pc.y, ox = rx * co - ry * si, oy = rx * si + ry * co;
          ext[0] = Math.min(ext[0], ox); ext[1] = Math.min(ext[1], oy); ext[2] = Math.max(ext[2], ox); ext[3] = Math.max(ext[3], oy);
          at[i] = pts.length; pts.push({ k, rx, ry, ox, oy, x: 0, y: 0, vx: 0, vy: 0, ph: Math.random() * 7, sp: .25 + Math.random() * .3 }); });
        [q.x, q.y] = fit(q, ...home(q, 0)); cl.push(q);
      });
      for (const p of pts) { p.x = cl[p.k].x + p.ox; p.y = cl[p.k].y + p.oy; }
      const lab = new Int32Array(src.length).fill(-1); groups.forEach((ix, k) => ix.forEach(i => lab[i] = k));
      for (const [a, b, r] of F.links) { if (lab[a] < 0 || lab[b] < 0) continue; const l = [at[a], at[b], r, Math.hypot(src[a].x - src[b].x, src[a].y - src[b].y)]; if (lab[a] === lab[b]) links.push(l); else if (hand) seams.push(l); }   // links inside a piece stay; the seams between pieces are cut
      more();
      if (hand) {
        fly = { t0: hand.t0, end: Math.max(...cl.map(q => q.f.d + q.f.D)), tb: SV.querySelector('.sv-title').getBoundingClientRect().bottom + 14 }; calmT = 1e15;
        ov = document.createElement('canvas'); ov.setAttribute('aria-hidden', 'true'); ov.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:7';
        SV.after(ov); og = ov.getContext('2d');   // in the page's own layer, just above it and under the header
      } else calmT = -1e9;
      dotC = document.createElement('canvas'); dotC.width = dotC.height = 64; const dg = dotC.getContext('2d'), gr = dg.createRadialGradient(32, 32, 0, 32, 32, 32);   // the field's point sprite, tinted as the field tints it
      const t = [.95 * .92, .95 * .96, .95], rgba = (r, gg, b, a) => `rgba(${r * t[0] | 0},${gg * t[1] | 0},${b * t[2] | 0},${a})`;
      gr.addColorStop(0, rgba(255, 255, 255, 1)); gr.addColorStop(.25, rgba(230, 240, 255, .85)); gr.addColorStop(1, rgba(200, 220, 255, 0)); dg.fillStyle = gr; dg.fillRect(0, 0, 64, 64);
    };
    let dotC = null;
    const rel = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    addEventListener('pointermove', e => { if (!cv || !cv.isConnected) return; [mx, my] = rel(e);
      if (mx < 0 || my < 0 || mx > W || my > H) { if (!drag) { mx = my = -1e4; } }
      if (drag) { const q = cl[drag.k], nx = mx - drag.dx, ny = my - drag.dy; q.vx = (nx - q.x) * 30; q.vy = (ny - q.y) * 30; q.x = nx; q.y = ny; }
      SV.style.cursor = drag ? 'grabbing' : !fly && near(mx, my) ? 'grab' : '';
      // the eye never moves with the cursor: only the clusters respond to it
    });
    SV.addEventListener('pointerdown', e => { if (!cv || !cv.isConnected || fly) return; const [x, y] = rel(e), p = near(x, y, e.pointerType === 'touch' ? 46 : 30); if (!p) return;
      const q = cl[p.k]; drag = { k: p.k, dx: x - q.x, dy: y - q.y }; q.free = 1; e.preventDefault(); SV.style.cursor = 'grabbing'; });
    addEventListener('pointerup', () => { if (!drag) return; cl[drag.k].free = 1; drag = null; noClick = true; setTimeout(() => noClick = false, 60); });
    SV.addEventListener('click', e => { if (noClick) { e.stopPropagation(); e.preventDefault(); } }, true);
    SV.addEventListener('dragstart', e => { if (e.target.closest('.mir-stage')) e.preventDefault(); });
    SV.addEventListener('touchstart', e => { if (!cv || !cv.isConnected || fly || e.touches.length > 1) return; const t = e.touches[0], b = cv.getBoundingClientRect();   // phone: a finger that lands on a triangle holds it instead of scrolling the page
      if (near(t.clientX - b.left, t.clientY - b.top, 46)) e.preventDefault(); }, { passive: false });
    const lift = e => { if (e.pointerType === 'touch') { mx = my = -1e4; const st = cv && cv.parentElement.querySelector('.mir-par'); if (st) st.style.transform = ''; } };   // finger off: nothing keeps pushing
    addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
    const glow = r => .72 * (.4 + (1 - r) * .6) * Math.min(1, (1 - r) * 3) * FOG;   // the field's link brightness for a link at r = length / link distance
    const tick = now => {
      requestAnimationFrame(tick);
      const c = document.querySelector('.mir-tri'); if (!c) { cv = null; if (ov) { ov.remove(); ov = null; fly = null; } return; }
      let rest = 0; const hid = SV.classList.contains('turning');   /* one set of clusters per visit: nothing that can be seen is ever thrown away and drawn anew somewhere else */
      if (c !== cv || wide !== innerWidth > 760) { setup(c); lastM = now; }
      else if (now - lastM > (hid ? 100 : 1000)) { lastM = now; measure(); if (hid && !fly) { if (lowA && !cl.some(q => q.kind === 'low')) setup(c);   /* still unseen: the layout came in late */ else { cl.forEach(q => { [q.x, q.y] = fit(q, ...home(q, 0)); }); pts.forEach(p => { p.x = cl[p.k].x + p.ox; p.y = cl[p.k].y + p.oy; p.vx = p.vy = 0; }); } } more(); rest = hid && !fly; }
      if (Math.abs(c.parentElement.getBoundingClientRect().width - W) > 2) measure();   /* a new width: the same clusters find their places in it */
      const dt = rest ? .05 : Math.min(.05, (now - last) / 1000 || .016); last = now;
      for (let n = rest ? 80 : 1; n--;) {   /* unseen: they make room for each other before the page shows, so what appears is already in its slow drift */
      cl.forEach((q, k) => {
        const [ox, oy] = fit(q, ...home(q, dt));
        if (drag && drag.k === k) return;
        if (q.free > 0) {   // thrown: glide on its own speed, then ease back home
          q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= .94; q.vy *= .94; q.free = Math.max(0, q.free - dt * .22);
          const t = (1 - q.free) * .05; q.x += (ox - q.x) * t; q.y += (oy - q.y) * t;
          if (q.x < 0 || q.x > W) q.vx *= -1; if (q.y < 0 || q.y > H) q.vy *= -1;
        } else { q.x = ox + q.ox; q.y = oy + q.oy; }
      });
      {   // pieces give each other room: if two come close they ease apart, then drift back to their places
        cl.forEach((q, k) => { q.rad = Math.hypot(q.ext[2] - q.ext[0], q.ext[3] - q.ext[1]) * .42; q.ox *= 1 - Math.min(1, dt * .8); q.oy *= 1 - Math.min(1, dt * .8);
          if (drag && drag.k === k) return; const dx = q.x - mx, dy = q.y - my, d = Math.hypot(dx, dy), R = q.rad + 120;   // the cursor nudges a whole cluster away, and it drifts back when the cursor leaves
          if (d < R && d > 1) { const f = (1 - d / R) * 220 * dt; q.ox += dx / d * f; q.oy += dy / d * f; if (q.free <= 0) { q.x += dx / d * f; q.y += dy / d * f; } } });
        for (let i = 0; i < cl.length; i++) for (let j = i + 1; j < cl.length; j++) {
          const A = cl[i], B = cl[j], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1, need = A.rad + B.rad + 24;
          if (d >= need) continue; const push = (need - d) * Math.min(1, dt * 4), nx = dx / d, ny = dy / d, ha = drag && drag.k === i, hb = drag && drag.k === j;
          const wa = ha ? 0 : hb ? 1 : .5, wb = hb ? 0 : ha ? 1 : .5;
          [[A, -wa], [B, wb]].forEach(([q, w]) => { if (!w) return; if (q.free > 0) { q.x += nx * push * w; q.y += ny * push * w; } else { q.ox += nx * push * w; q.oy += ny * push * w; q.x += nx * push * w; q.y += ny * push * w; } });
        }
      }
      const calm = Math.max(0, Math.min(1, (now - calmT) / 1500)), cw = calm * calm * (3 - 2 * calm);   // after landing, the gentle drift eases in
      for (const p of pts) {
        const q = cl[p.k];
        if (fly) { p.x = q.x + p.ox; p.y = q.y + p.oy; p.vx = p.vy = 0; continue; }   // in flight the piece is rigid
        const held = drag && drag.k === p.k, wob = now / 1000 * .6 + p.ph, kk = held ? 40 : q.free > 0 ? 12 : 3;
        const dr = innerWidth < 760 ? 4 : 1, tx = q.x + p.ox + Math.cos(wob * p.sp) * E * .05 * dr * cw, ty = q.y + p.oy + Math.sin(wob * p.sp * 1.3) * E * .04 * dr * cw;   // phone: a wider drift on the smaller field   // a soft drift: the triangles breathe but keep their shape
        p.vx += (tx - p.x) * kk * dt; p.vy += (ty - p.y) * kk * dt;
        if (!held) { const dx = p.x - mx, dy = p.y - my, d = Math.hypot(dx, dy);
          if (d < 160) { const f = (1 - d / 160) ** 2 * 1800 * dt; p.vx += dx / (d + 1e-3) * f; p.vy += dy / (d + 1e-3) * f; } }
        for (const [x0, y0, x1, y1] of boxes) if (p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1) {   // keep off the writing: slide out the nearest side
          const dl = p.x - x0, dr = x1 - p.x, du = p.y - y0, dd = y1 - p.y, m = Math.min(dl, dr, du, dd);
          if (m === dl) { p.x = x0; p.vx = -Math.abs(p.vx); } else if (m === dr) { p.x = x1; p.vx = Math.abs(p.vx); } else if (m === du) { p.y = y0; p.vy = -Math.abs(p.vy); } else { p.y = y1; p.vy = Math.abs(p.vy); }
        }
        const dm = held ? .75 : .9; p.vx *= dm; p.vy *= dm; p.x += p.vx * dt; p.y += p.vy * dt;
      }
      if (!fly) {   /* r7 Dec 19 (Sandy: no clumping): points of a piece never pile on one spot; they ease apart to a third of the triangle edge */
        const mn = E * .34;
        for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const A = pts[i], B = pts[j]; if (A.k !== B.k) continue; let dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy);
          if (d >= mn) continue; if (d < .01) { dx = Math.random() - .5; dy = Math.random() - .5; d = Math.hypot(dx, dy); } const m = (mn - d) * .5 * Math.min(1, dt * 8) / d; A.x -= dx * m; A.y -= dy * m; B.x += dx * m; B.y += dy * m; }
      }
        cl.forEach(q => { const r = (q.rad || 0) + 16; for (const [x0, y0, x1, y1] of noGo) { const nx = Math.max(x0, Math.min(x1, q.x)), ny = Math.max(y0, Math.min(y1, q.y)); if (Math.hypot(q.x - nx, q.y - ny) < r) { const inside = q.x > x0 && q.x < x1 && q.y > y0 && q.y < y1, dx = inside ? q.x - (x0 + x1) / 2 || 1 : q.x - nx, dy = inside ? (q.y - (y0 + y1) / 2) * .35 : q.y - ny, d = Math.hypot(dx, dy) || 1, f = (inside ? 1 : Math.min(1, (r - Math.hypot(q.x - nx, q.y - ny)) / 40)) * 140 * dt;   /* softer near the edge: at full strength right up to it, a cluster there shook back and forth */
          q.ox += dx / d * f; q.oy += dy / d * f; } } });   /* r9 (Sandy): no cluster ever sits on the words or the moon, its whole spread counts, not just its centre */
      }
      const dpr = Math.min(2, devicePixelRatio || 1);
      g.clearRect(0, 0, W, H);
      let P = pts, G = g, ft = 0, clipY = edge;
      if (fly) {   // in flight: each piece moves whole, on a soft curve from where it was in the field to its home round the eye
        ft = (now - fly.t0) / 1000; const cr = cv.getBoundingClientRect();
        if (ov.width !== Math.round(innerWidth * dpr) || ov.height !== Math.round(innerHeight * dpr)) { ov.width = Math.round(innerWidth * dpr); ov.height = Math.round(innerHeight * dpr); }
        og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, ov.width, ov.height);
        const body = SV.querySelector('.sv-body'), shown = !SV.classList.contains('arriving') && body && +getComputedStyle(body).opacity > .995 && +getComputedStyle(SV).opacity > .995;
        if ((ft > fly.end && shown) || ft > 5) { ov.remove(); ov = null; fly = null; calmT = now; }   // hand over to the page's own canvas only once it is fully faded in
        else {
          G = og; og.setTransform(dpr, 0, 0, dpr, 0, 0); P = new Array(pts.length); clipY = cr.top + edge;
          const r = Math.min(1, ft / .4), rise = r * r * (3 - 2 * r);
          cl.forEach((q, k) => {
            const f = q.f, u = Math.max(0, Math.min(1, (ft - f.d) / f.D)), e = u * u * u * (u * (u * 6 - 15) + 10), tx = q.x + cr.left, ty = q.y + cr.top, arc = Math.sin(Math.PI * e) * f.c;
            const cx = f.x + (tx - f.x) * e - (ty - f.y) * arc, cy = f.y + (ty - f.y) * e + (tx - f.x) * arc, a = f.th * e, co = Math.cos(a), si = Math.sin(a);
            const mine = []; let top = 1e9;
            pts.forEach((p, i) => { if (p.k !== k) return; const x = cx + p.rx * co - p.ry * si, y = cy + p.rx * si + p.ry * co; P[i] = { x, y, k }; mine.push(i); top = Math.min(top, y); });
            if (u < 1) { const need = fly.tb - top, s = (need + Math.hypot(need, 24)) / 2 * rise; if (s > 0) mine.forEach(i => P[i].y += s); }   // the whole piece keeps below the title while the letters come in
          });
        }
      }
      G.save(); G.beginPath(); G.rect(0, clipY, 1e5, 1e5); G.clip();   // hard border: the eye's top line
      G.lineWidth = 1 / dpr; G.globalCompositeOperation = 'lighter';   // additive, one device pixel wide, like the field's lines
      for (const [a, b, r0, d0] of links) { const A = P[a], B = P[b], r = fly ? r0 : Math.min(.95, r0 * Math.hypot(A.x - B.x, A.y - B.y) / d0);
        G.strokeStyle = `rgba(242,247,255,${glow(r)})`; G.beginPath(); G.moveTo(A.x, A.y); G.lineTo(B.x, B.y); G.stroke(); }
      if (fly) for (const [a, b, r0, d0] of seams) {   // the seams stretch and let go as the pieces part
        const A = P[a], B = P[b], r = r0 * Math.hypot(A.x - B.x, A.y - B.y) / d0, k = Math.max(0, 1 - ft / .45); if (r >= 1 || k <= 0) continue;
        G.strokeStyle = `rgba(242,247,255,${glow(r) * k})`; G.beginPath(); G.moveTo(A.x, A.y); G.lineTo(B.x, B.y); G.stroke(); }
      G.globalCompositeOperation = 'source-over';
      if (!drag && !fly) { g.lineWidth = .8; for (const p of pts) {   // reach toward the cursor, like the opening's grab lines
        const d = Math.hypot(p.x - mx, p.y - my);
        if (d < 170 && d > 110) { g.strokeStyle = `rgba(255,255,255,${(1 - d / 170) * .5})`; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(mx, my); g.stroke(); }
      } }
      G.globalCompositeOperation = 'lighter'; G.globalAlpha = FOG;   // the field's points: same sprite, same size, same fogged brightness
      for (const p of P) { const d = PT * (drag && drag.k === p.k ? 1.25 : 1); G.drawImage(dotC, p.x - d / 2, p.y - d / 2, d, d); }
      G.globalAlpha = 1; G.globalCompositeOperation = 'source-over'; G.restore();
      if (fly) {   // the title's letters stay on top: the travelling pieces pass under them
        og.globalCompositeOperation = 'destination-out';
        SV.querySelectorAll('.sv-t span').forEach(sp => { const r = sp.getBoundingClientRect(); og.fillRect(r.left - 3, r.top - 3, r.width + 6, r.height + 6); });
        og.globalCompositeOperation = 'source-over';
      }
    };
    requestAnimationFrame(tick);
  })();
  addEventListener('pointermove', e => {   // CV reading bar: one wide strip that shows a whole line of the text column at once
    const pic = e.target.closest && e.target.closest('.cv-lb.mag-on .lb-pic'); if (!pic) return;
    const img = pic.querySelector('img'), B = pic.querySelector('.mag-bar'), r = img.getBoundingClientRect(), z = 1.7;
    const fx = (e.clientX - r.left) / r.width, [a, b] = /resume-01/.test(img.src) ? [.05, .95] : fx < .31 ? [.01, .3] : [.31, .99], dark = !/resume-01/.test(img.src) && fx < .31;   // the column under the cursor: dark sidebar or white text on page 1
    const y = Math.min(Math.max(e.clientY - r.top, 0), r.height), h = B.offsetHeight, c = (a + b) / 2 * r.width;
    const w = Math.min((b - a) * r.width * z + (dark ? 0 : 40), innerWidth - 32), left = Math.min(Math.max(c - w / 2, 16 - r.left), innerWidth - 16 - r.left - w);
    B.style.width = w + 'px'; B.style.backgroundColor = dark ? '#1a1b1e' : '#fff'; B.style.left = left + 'px'; B.style.top = Math.min(Math.max(y - h / 2, 0), r.height - h) + 'px';
    B.style.backgroundImage = `url("${img.src}")`; B.style.backgroundSize = `${r.width * z}px ${r.height * z}px`;
    B.style.backgroundPosition = `${(c - left) - c * z}px ${h / 2 - y * z}px`;
  });
  SV.addEventListener('pointermove', e => {   // CV loupe: magnifies the page under the cursor
    const m = e.target.closest('.cv-pg .m'); if (!m) return;
    const r = m.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, z = 2.4, L = m.querySelector('.loupe'), src = m.querySelector('img').src; if (!L) return;
    L.style.left = x + 'px'; L.style.top = y + 'px';
    L.style.backgroundImage = `url("${src}")`; L.style.backgroundSize = `${r.width * z}px ${r.height * z}px`;
    L.style.backgroundPosition = `${110 - x * z}px ${110 - y * z}px`;
  });
  SV.addEventListener('pointermove', e => {   // window frames: the picture drifts behind its frame as the cursor moves
    const m = e.target.closest('.fx-window .reel .m'); SV.querySelectorAll('.fx-window .reel .m img').forEach(i => { if (!m || i.parentElement !== m) i.style.transform = ''; });
    if (!m) return; const r = m.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    m.querySelector('img').style.transform = `translate(${-x * 24}px, ${-y * 24}px)`;
  });
  // contact sheets: click a piece on either roll and the whole set opens as a grid
  const ART_UPRIGHT = ['ac-06', 'ab-01', 'ab-03', 'ab-05', 'ab-07', 'ab-09'];   // turned sideways for the strips and sheets; shown upright on their own
  function openSheet(kind) {
    const list = kind === 'bw' ? ART_BW : ART_COL, cols = 3, rows = Math.ceil(list.length / cols);
    const el = document.createElement('div'); el.className = 'art-sheet'; el.setAttribute('role', 'dialog');
    el.innerHTML = `<button type="button" class="sheet-x" aria-label="Close">×</button><div class="grid sheet-grid" style="--rows:${rows}">${list.map(([n], i) => `<button type="button" class="ap"${ART_UPRIGHT.includes(n) ? ` data-full="${IMG(n + '-up')}"` : ''} data-t="Art" data-s="${kind === 'bw' ? 'Pen & ink' : 'Colour'} · ${i + 1} / ${list.length}"><img alt="" src="${IMG(n)}?v=5"></button>`).join('')}</div>`;
    el.addEventListener('pointerdown', ev => ev.stopPropagation());
    el.addEventListener('click', ev => { if (ev.target.closest('.ap')) { svClick(ev); return; } if (ev.target.closest('.sheet-x') || !ev.target.closest('.sheet-grid')) el.remove(); });
    document.body.appendChild(el);
  }
  addEventListener('keydown', e => { if (e.key === 'Escape' && !document.querySelector('.sv-lightbox')) { const sh = document.querySelector('.art-sheet'); if (sh) sh.remove(); } });
  addEventListener('keydown', e => { const b = document.querySelector('.sv-lightbox'); if (!b) return;
    if (e.key === 'Escape') { const v = b.querySelector('video'); if (v) v.pause(); b.remove(); } else if (e.key === 'ArrowRight' && b._step) b._step(1); else if (e.key === 'ArrowLeft' && b._step) b._step(-1); });
  addEventListener('resize', () => { SV.style.setProperty('--vw', Math.min(SV.clientWidth, PAGE_MAX) + 'px'); if (svKey === 'art') layoutWall(); });
  // the six filmstrip frames open their sections
  const FRAME_KEYS = ['film', 'social', 'photo'];
  // Art & Photography: the film rolls on its own (drag or scroll it any time, click to choose);
  // every three seconds the frame passing the middle lifts out of the film and flies up into the big picture
  (function photoShow() { let pre = false, last = 0, busy = false, row = null, X = 1, idle = 0, prev = 0, down = false, sx = 0, sl = 0, moved = 0;
    const loop = () => { const half = row.scrollWidth / 2; if (row.scrollLeft >= half) row.scrollLeft -= half; else if (row.scrollLeft < 1) row.scrollLeft += half; X = row.scrollLeft; };
    const hook = r => { row = r; row.scrollLeft = 1;
      const hold = () => { idle = performance.now() + 2500; };
      row.addEventListener('pointerdown', e => { down = true; moved = 0; sx = e.clientX; sl = row.scrollLeft; row.classList.add('drag'); hold(); });
      addEventListener('pointerup', () => { if (down) { down = false; row.classList.remove('drag'); hold(); } });
      row.addEventListener('pointermove', e => { if (!down) return; moved = Math.max(moved, Math.abs(e.clientX - sx)); row.scrollLeft = sl - (e.clientX - sx); loop(); hold(); });
      row.addEventListener('click', e => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } else hold(); }, true);
      row.addEventListener('wheel', hold, { passive: true }); row.addEventListener('scroll', () => { if (performance.now() < idle) loop(); }, { passive: true }); };
    const show = (v, nx) => { const n = +nx.dataset.p, src = IMGP(P2(n)) + PHV(n);   // the picture leaves the film and is in the big frame at once: never two of the same on screen
      v.innerHTML = `<img alt="" src="${src}">`; document.getElementById('pano-t').textContent = 'Photograph ' + (+nx.dataset.k + 1);
      SV.querySelectorAll('.ph-roll .fr').forEach(x => { const on = x.dataset.p === nx.dataset.p; x.classList.toggle('sel', on); }); };
    const tick = now => { requestAnimationFrame(tick); const v = document.getElementById('pano-view'), r = SV.querySelector('.ph-roll .row');
      if (!v || !r) { pre = false; row = null; H = []; at = -1; Q = null; return; }
      if (r !== row) hook(r);
      { const W0 = document.documentElement.clientWidth, W = Math.min(W0, PAGE_MAX), side = (W0 - W) / 2;   // the big picture and every film roll: the same black border on both sides
        SV.querySelectorAll('.pano, .ph-roll, .art-rolls').forEach(pn => { const L = pn.parentElement.getBoundingClientRect().left, ml = Math.round(side + 24 - L) + 'px';
          if (pn.style.marginLeft !== ml) { pn.style.marginLeft = ml; pn.style.width = (W - 48) + 'px'; pn.style.justifySelf = 'start'; pn.style.overflow = 'hidden'; } }); }
      if (!pre) { pre = true; PHOTO_ORDER.forEach(n => { const i = new Image(); i.src = IMGP(P2(n - 1)) + PHV(n - 1); }); last = now; prev = now; r.querySelectorAll('.fr.sel').forEach(x => r.querySelectorAll(`.fr[data-p="${x.dataset.p}"]`).forEach(y => y.classList.add('sel'))); }
      const dt = Math.min(.05, (now - prev) / 1000); prev = now;
      if (now > idle && !down) { const half = row.scrollWidth / 2; const pitch = (row.querySelector('.fr') || {}).offsetWidth + 14 || 490; X += pitch / 5 * dt; if (X >= half) X -= half; row.scrollLeft = X; } else X = row.scrollLeft;
      if (now < idle || now - last < 5000) return; last = now;
      step(1); };
    /* Oct 26: the big picture plays Sandy's order (favourites first), keeps a history, and has back / forward arrows */
    let Q = null, H = [], at = -1;
    const nextPick = () => { if (!Q) Q = PHOTO_SEQ.slice(1); else if (!Q.length) Q = PHOTO_SEQ.slice().sort(() => Math.random() - .5);   /* after the full set: fully random */
      if (Q.length > PHOTO_SEQ.length - 9) return Q.shift();   /* the favourites always play in their order, even if one is passing in the film */
      const seen = new Set(); if (row) row.querySelectorAll('.fr').forEach(x => { const b = x.getBoundingClientRect(); if (b.right > 0 && b.left < innerWidth) seen.add(+x.dataset.p + 1); });
      const cur = H[at]; let k = Q.findIndex(n => n !== cur && !seen.has(n)); if (k < 0) k = Q.findIndex(n => n !== cur); if (k < 0) k = 0;
      return Q.splice(k, 1)[0]; };
    const showN = n => { const v = document.getElementById('pano-view'), r = SV.querySelector('.ph-roll .row'); if (!v || !r) return; const x = r.querySelector(`.fr[data-p="${n - 1}"]`); if (x) show(v, x); };
    const step = d => { if (!H.length) { H = [PHOTO_SEQ[0]]; at = 0; }
      if (d < 0) { if (at > 0) { at--; showN(H[at]); } return; }
      if (at < H.length - 1) { at++; showN(H[at]); return; }
      const n = nextPick(); H.push(n); at = H.length - 1; showN(n); };
    SV.addEventListener('click', e => { const b = e.target.closest('.pano-nav'); if (!b) return; e.preventDefault(); e.stopPropagation(); step(b.classList.contains('next') ? 1 : -1); last = performance.now() + 4000; }, true);
    SV.addEventListener('click', e => { const x = e.target.closest('.ph-roll .fr'); if (x) { show(document.getElementById('pano-view'), x); last = performance.now(); if (!H.length) { H = [PHOTO_SEQ[0]]; at = 0; } H = H.slice(0, at + 1); H.push(+x.dataset.p + 1); at = H.length - 1; } });
    requestAnimationFrame(tick); })();
  SV.addEventListener('click', e => { const g = e.target.closest('.fw-go'); if (g) { e.preventDefault(); showSection(g.dataset.go); } });
  AV.querySelectorAll('.frame').forEach((f, i) => f.addEventListener('click', () => { if (AV.classList.contains('ready')) showSection(FRAME_KEYS[i]); }));
  // header: wordmark goes home, the three words go to their pages
  document.querySelector('.mark').addEventListener('click', () => { if (document.body.classList.contains('artist-on')) resetAll(); });
  navBtns.forEach(b => { b.addEventListener('pointerdown', e => e.stopPropagation()); b.addEventListener('click', e => {
    e.stopPropagation();
    const k = b.dataset.go;
    if (k === 'artist') { if (b.dataset.back) showSection(b.dataset.back); else if (AV.classList.contains('ready')) showArtist(); }
    else showSection(k);
  }); });

  // ---- Restart: back to the very beginning from anywhere
  function resetAll() { document.documentElement.classList.remove('direct'); Site.loadLater();
    try { music.pause(); } catch (e) {}
    document.body.classList.remove('playing');
    frameEl.classList.remove('show', 'to-band'); frameEl.style.top = ''; skipBtn.hidden = true; document.getElementById('replay').hidden = true;
    closeArtist(); stopTorus(); closeMenu(); resetBud();
    for (let i = 0; i < WN; i++) WV[i].set(0, 0, 0);
    if (mode !== 'shape') setMode('shape');
    if (phase !== 'idle') { phase = 'return'; phaseT = 0; }
    Site.at({ page: '' }); setMark(false);
  }
  const restartBtn = document.getElementById('restart');
  restartBtn.addEventListener('pointerdown', e => e.stopPropagation());
  restartBtn.addEventListener('click', e => { e.stopPropagation(); resetAll(); });
  /* Nov 1: on the homepage (three circles) a "Replay intro" pill sits where "Skip intro" was; it plays the intro again from the start */
  const replayIntroBtn = document.getElementById('replay-intro');
  replayIntroBtn.addEventListener('pointerdown', e => e.stopPropagation());
  replayIntroBtn.addEventListener('click', e => { e.stopPropagation(); replayIntroBtn.hidden = true; resetAll();
    const go = () => { if (phase === 'idle') introGo(); else setTimeout(go, 60); }; setTimeout(go, 60); });
  (function replayIntroShow() { requestAnimationFrame(replayIntroShow);
    const want = phase === 'menu' && !document.body.classList.contains('artist-on') && !introActive;
    if (replayIntroBtn.hidden === want) replayIntroBtn.hidden = !want; })();

  // ---- Corner wordmark: stretch DOME IMMERSION to the exact width of SEENIK
  function fitMark() {
    const h1 = document.querySelector('.mark h1'), sp = document.querySelector('.mark span');
    if (!h1 || !sp) return;
    const rng = document.createRange();
    const width = el => { rng.selectNodeContents(el); const r = rng.getClientRects(); let a = Infinity, b = -Infinity; for (const x of r) { a = Math.min(a, x.left); b = Math.max(b, x.right); } return b - a; };
    // measure ink width without the trailing letter-space
    const ls1 = parseFloat(getComputedStyle(h1).letterSpacing) || 0;
    const target = width(h1) - ls1;
    sp.style.letterSpacing = '0px';
    const natural = width(sp), n = sp.textContent.length;
    sp.style.letterSpacing = Math.max(0, (target - natural) / (n - 1)) + 'px';
    sp.style.marginRight = '-' + sp.style.letterSpacing;
  }
  fitMark(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitMark);
  addEventListener('resize', fitMark);

  // ---- Resize
  let dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio, 2);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.position.z = innerWidth < 600 ? 8.2 : 6.2;
    camera.updateProjectionMatrix();
    const visH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(22.5));
    visHalfW = visH * camera.aspect / 2;
    wingW = Math.max(3.2, visHalfW * 2.3);
    sc.width = innerWidth * dpr; sc.height = innerHeight * dpr;
    if (typeof placeFrame === 'function' && phase !== 'idle') placeFrame();
    if (typeof layoutMenu === 'function' && phase === 'menu') layoutMenu();
  }
  addEventListener('resize', resize); resize();

  // ---- Animate
  const R = 0.75;
  let t0 = performance.now();
  function frame(now) {
    const dt = Math.max(0, Math.min(2, (now - t0) / 16.67)); t0 = now;
    const spin = reduced ? 0.0006 : 0.0022;
    group.rotation.y += spin * dt;
    group.rotation.x = Math.sin(now * 0.00018) * 0.35;
    group.position.y = Math.sin(now * 0.0006) * 0.08;
    dust.rotation.y += 0.0003 * dt;
    farDust.rotation.y -= 0.00012 * dt; { const mx = PAR.x, my = PAR.y; [[stars1, .08], [stars2, .25], [stars3, .6]].forEach(([L, k]) => { L.position.x += ((-mx * k) - L.position.x) * .04; L.position.y += ((my * k * .6) - L.position.y) * .04; }); stars3.position.z = Math.sin(now * 0.00015) * 0.3; }
    group.updateMatrixWorld();
    mouse.speed *= 0.92;

    fieldsNow.length = 0;
    if (budState === 'forming' || budState === 'ready') fieldsNow.push({ x: budPos.x, y: budPos.y, z: budPos.z, r: RING_R * discScale * Math.min(1, ringVis + 0.2) });
    updateMenu(dt, now);
    updateTorus(dt, now);
    let disturbed = 0;
    if (mouse.active) {
      ray.setFromCamera(ndc, camera);
      inv.copy(group.matrixWorld).invert();
      ro.copy(ray.ray.origin).applyMatrix4(inv);
      rd.copy(ray.ray.direction).transformDirection(inv);
    }
    const push = 0.016 + mouse.speed * 0.05 + burstPending * 0.35;
    for (let i = 0; i < N; i++) {
      const p = P[i], v = V[i];
      if (mouse.active && mode === 'shape') {
        tmp.copy(p).sub(ro);
        const tt = tmp.dot(rd);
        tmp2.copy(rd).multiplyScalar(tt).add(ro);       // closest point on ray
        tmp.copy(p).sub(tmp2);                           // offset from ray
        const d = tmp.length();
        const reach = R * (1 + burstPending * 1.6);
        if (d < reach && tt > 0) {
          const f = Math.pow(1 - d / reach, 2) * push;
          tmp.normalize().multiplyScalar(f);
          v.add(tmp);
          v.addScaledVector(home[i], f * 0.35 / 1.7);
          if (heat[i] < 0.3) disturbed++;
          heat[i] = Math.min(1, heat[i] + f * 6);
        }
      }
      if (fieldsNow.length) {
        tmp.copy(p).applyMatrix4(group.matrixWorld);
        for (const fl of fieldsNow) {
          const depth = (camera.position.z - tmp.z) / (camera.position.z - fl.z);
          const fr = fl.r * 1.25 * depth;
          const fx = tmp.x - fl.x * depth, fy = tmp.y - fl.y * depth, fd = Math.hypot(fx, fy);
          if (fd < fr * 1.5) {
            const f = Math.pow(1 - fd / (fr * 1.5), 2) * 0.008 * dt;
            tmp2.set(fx, fy, 0);
            inv.copy(group.matrixWorld).invert();
            v.add(tmp2.transformDirection(inv).multiplyScalar(f));
          }
        }
      }
      const ks = (phase === 'idle' || phase === 'return' || phase === 'end' || phase === 'menu' || phase === 'artist') ? 0.018 : 0;
      const hm = (phase === 'end' || phase === 'menu' || phase === 'artist') ? stickHome[i] : home[i];
      v.x += (hm.x - p.x) * ks * dt;
      v.y += (hm.y - p.y) * ks * dt;
      v.z += (hm.z - p.z) * ks * dt;
      v.multiplyScalar(Math.pow(0.9, dt));
      p.addScaledVector(v, dt);
      heat[i] *= Math.pow(0.975, dt);
    }

    // ---- floating word inside the sphere (stays readable while the sphere turns around it)
    if (phase === 'idle' || phase === 'return') {
      wordGroup.rotation.y = Math.sin(now * 0.00045) * 0.42;
      wordGroup.rotation.x = Math.sin(now * 0.00033) * 0.12;
      wordGroup.position.y = Math.sin(now * 0.0007 + 1) * 0.06;
    } else { wordGroup.rotation.set(0, 0, 0); wordGroup.position.set(0, 0, 0); }
    wordGroup.updateMatrixWorld();
    wordGroup.visible = shapeFade > 0.01;
    if (WN && shapeFade > 0.01 && phase === 'idle') {
      let wro, wrd;
      if (mouse.active && mode === 'shape') {
        inv.copy(wordGroup.matrixWorld).invert();
        wro = ray.ray.origin.clone().applyMatrix4(inv);
        wrd = ray.ray.direction.clone().transformDirection(inv);
      }
      const fieldOn = budState === 'forming' || budState === 'ready';
      const fieldR = 0.26 * discScale * 1.2 * Math.min(1, ringVis + 0.2);
      const fieldL = new THREE.Vector3(), FIELD_BAND = fieldR * 1.6;
      let fieldRL = 0;
      if (fieldOn) {
        // where the ring sits over the word, seen from the camera (the word is deeper than the ring)
        const dep = camera.position.z / (camera.position.z - budPos.z);
        inv.copy(wordGroup.matrixWorld).invert();
        fieldL.set(budPos.x * dep, budPos.y * dep, 0).applyMatrix4(inv);
        fieldRL = RING_R * discScale * dep * Math.min(1, ringVis + 0.2);
      }
      const reachW = 0.4 * (1 + burstPending * 2.5);
      const pushW = 0.012 + mouse.speed * 0.045 + burstPending * 0.3;
      for (let i = 0; i < WN; i++) {
        const p = WP[i], v = WV[i], s = WH[i];
        if (wro) {
          tmp.copy(p).sub(wro);
          const tt = tmp.dot(wrd);
          tmp2.copy(wrd).multiplyScalar(tt).add(wro);
          tmp.copy(p).sub(tmp2);
          const d = tmp.length();
          if (d < reachW) {
            const f = Math.pow(1 - d / reachW, 2) * pushW;
            tmp.normalize().multiplyScalar(f);
            v.add(tmp); v.z += f * (Math.random() - 0.4) * 1.5;
            if (wHeat[i] < 0.3) disturbed += 0.01;
            wordDisturb += f;
            wHeat[i] = Math.min(1, wHeat[i] + f * 8);
          }
        }
        if (fieldOn) {   // a soft push that eases off with distance: the letters part around the ring
          const fx = p.x - fieldL.x, fy = p.y - fieldL.y, fd = Math.hypot(fx, fy), reach = fieldRL * 1.35;
          if (fd < reach) {
            const f = Math.pow(1 - fd / reach, 2) * 0.004 * dt;
            v.x += fx / (fd + 1e-4) * f; v.y += fy / (fd + 1e-4) * f;
          }
        }
        v.x += (s.x - p.x) * 0.02 * dt; v.y += (s.y - p.y) * 0.02 * dt; v.z += (s.z - p.z) * 0.02 * dt;
        v.multiplyScalar(Math.pow(0.9, dt));
        p.addScaledVector(v, dt);
        wHeat[i] *= Math.pow(0.97, dt);
        const o = i * 3;
        let rx = p.x, ry = p.y, dim = 1;
        if (fieldOn) {
          // the field bends the letters around it: everything within reach is spread evenly
          // into a soft band outside the ring (and dimmed by the same amount), so no second circle forms
          const fx = p.x - fieldL.x, fy = p.y - fieldL.y, fd = Math.hypot(fx, fy), reach = fieldR + FIELD_BAND;
          // the black field disc hides anything behind it
        }
        wPos[o] = rx; wPos[o + 1] = ry; wPos[o + 2] = p.z;
        const b = (wBase[i] + wHeat[i] * 0.6) * shapeFade * dim;
        wCol[o] = b * 0.96; wCol[o + 1] = b * 0.98; wCol[o + 2] = b;
      }
      if (wGeo) { wGeo.attributes.position.needsUpdate = true; wGeo.attributes.color.needsUpdate = true; }   // Dec 21: a page address opens at once, maybe before the word shape is built
    }

    // ---- the ring: appears as you move through the letters, follows the cursor, grows near the word's centre
    if ((phase === 'idle' && mode === 'shape') || phase === 'end') {
      if (budState === 'hidden' && phase === 'idle') {
        // Click appears only when you reach the centre of the dome
        if (mouse.active) {
          const o = ray.ray.origin, d = ray.ray.direction, tz = (RING_Z - o.z) / d.z;
          tmp.set(o.x + d.x * tz, o.y + d.y * tz, RING_Z);
          if (Math.hypot(tmp.x, tmp.y) < CENTRE_R) showRing(tmp, 'Click');
        }
      } else if (mouse.active) {
        const o = ray.ray.origin, d = ray.ray.direction, tz = (RING_Z - o.z) / d.z;
        tmp.set(o.x + d.x * tz, o.y + d.y * tz, RING_Z);
        const held = phase !== 'end' || Math.hypot(tmp.x - budPos.x, tmp.y - budPos.y) < RING_R * 1.15;
        if (held) budPos.lerp(tmp, Math.min(1, 0.28 * dt));   // Click follows the cursor; Begin moves only when you hold it
      }
    }
    {   // heading for Skip intro: the Click disc lets go just before the cursor reaches the button
      const sk = document.getElementById('skip-intro');
      if (phase === 'idle' && mouse.active && sk && !sk.hidden && (budState === 'forming' || budState === 'ready')) {
        const r = sk.getBoundingClientRect(), pad = 70;
        if (mouse.px > r.left - pad && mouse.px < r.right + pad && mouse.py > r.top - pad && mouse.py < r.bottom + pad) {
          budState = 'hidden'; budHit.hidden = true; ringLabel.classList.remove('show'); ringScreen.r = 0; }
      }
    }
    wordDisturb = 0;
    if (budState !== 'hidden') budT += dt;
    if (budState === 'forming' && budT > 70) budState = 'ready';
    const near = phase === 'idle' ? Math.max(0, 1 - Math.hypot(budPos.x, budPos.y * 1.8) / 1.5) : 0;
    const sGoal = 1;
    discScale += (sGoal - discScale) * Math.min(1, 0.05 * dt);
    discSpin += dt * (0.012 + near * 0.05);
    ringVis += ((budState === 'forming' || budState === 'ready' ? 1 : 0) - ringVis) * Math.min(1, 0.05 * dt);
    if (budState === 'burst') { budGroup.position.set(0, 0, 0); budGroup.rotation.set(0, 0, 0); }
    else { budGroup.position.copy(budPos); budGroup.rotation.set(Math.sin(now * 0.0008) * 0.12, Math.sin(now * 0.0011) * 0.2, 0); }
    const discGrow = budState === 'ready' ? Math.max(0, Math.min(1, (budT - 72) / 18)) : 0;   // only once the ring has gathered
    fieldDisc.visible = discGrow > 0.02;
    fieldDisc.scale.setScalar(Math.max(0.01, discGrow * discScale));
    budGroup.updateMatrixWorld();
    budGroup.visible = budState !== 'hidden' && !(dvOn && budState === 'burst' && budT > 40);   /* Nov 1: the Click ring's exploding dots are cut before they dim into black specks */
    if (budState !== 'hidden') {
      const bv = budState === 'burst' ? Math.max(0, 1 - budT / 60) : ringVis;
      for (let i = 0; i < BN; i++) {
        const p = BP[i], v = BV[i], s = ring[i];
        if (budState !== 'burst') {
          const a = s.a + discSpin * s.sp, rr = s.r * discScale;
          const k = budState === 'forming' ? s.k : 0.14;
          v.x += (Math.cos(a) * rr - p.x) * k * dt; v.y += (Math.sin(a) * rr - p.y) * k * dt; v.z += (s.z - p.z) * k * dt;
        }
        v.multiplyScalar(Math.pow(budState === 'burst' ? 0.96 : 0.86, dt));
        p.addScaledVector(v, dt);
        const o = i * 3;
        bPos[o] = p.x; bPos[o + 1] = p.y; bPos[o + 2] = p.z;
        const b = s.b * bv * (0.8 + 0.2 * Math.sin(now * 0.004 + i));
        bCol[o] = b; bCol[o + 1] = b * 0.98; bCol[o + 2] = b * 0.95;
      }
      budGeo.attributes.position.needsUpdate = true; budGeo.attributes.color.needsUpdate = true;
    }
    // plain text label + clickable area follow the ring on screen
    if (budState === 'forming' || budState === 'ready') {
      tmp.copy(budPos).project(camera);
      tmp2.copy(budPos).add(new THREE.Vector3(RING_R * discScale, 0, 0)).project(camera);
      const sx = (tmp.x + 1) / 2 * innerWidth, sy = (1 - tmp.y) / 2 * innerHeight;
      const rpx = Math.max(30, Math.abs(tmp2.x - tmp.x) / 2 * innerWidth);
      ringLabel.style.left = sx + 'px'; ringLabel.style.top = sy + 'px';
      ringScreen.x = sx; ringScreen.y = sy; ringScreen.r = rpx * (ringVis > 0.3 ? 0.95 : 0);
      ringLabel.style.fontSize = Math.max(10, rpx * 0.24) + 'px';
      if (ringVis > 0.5) ringLabel.classList.add('show');
      budHit.style.left = sx + 'px'; budHit.style.top = sy + 'px';
      budHit.style.width = budHit.style.height = (rpx * 2.1) + 'px';
      budHit.hidden = !(budState === 'ready' || (budState === 'forming' && ringVis > 0.3));
    }

    // ---- the click sequence
    if (phase !== 'idle') {
      phaseT += dt;
      if (phase === 'burst' && phaseT > 50) { phase = 'dance'; phaseT = 0; startPlate(); if (!introActive) frameEl.classList.add('show'); skipBtn.hidden = false; }
      if (phase === 'return' && phaseT > 120) { phase = 'idle'; phaseT = 0; }
      if (phase === 'dance') { readMusic(now); if (!dvOn) stepPlate(dt, now, false); }   /* Nov 1: the old sand-plate cymatics never runs under the desktop intro video */
      const sphereVis = phase === 'burst' ? Math.max(0, 1 - phaseT / 50)
        : phase === 'return' ? Math.min(1, phaseT / 90) : 0;
      points.material.opacity = shapeFade * sphereVis;
      lines.material.opacity = shapeFade * sphereVis;
      const half = frameSize / 2;
      if (WN && PU && PU.length !== WN) startPlate();   // arriving straight on a page: the word is built after the plate was laid
      for (let i = 0; i < WN; i++) {
        const p = WP[i], v = WV[i], o = i * 3;
        let k;
        if (dvOn && (phase === 'burst' || phase === 'dance')) {
          // Nov 1: the explosion hovers over the plate; as the intro's whoosh throws the sand out to the web, the grains land exactly on the web lines (sampled from the cymatics frame at 0.55 s) and are gone, the picture's sand takes over
          const mt = music.currentTime || 0, cR = half * 0.9228, j2 = (i % DV_WEB_N) * 2, tx = DV_WEB[j2] * cR, ty = DV_WEB[j2 + 1] * cR;
          if (mt < 0.3) { v.multiplyScalar(Math.pow(0.9, dt)); p.addScaledVector(v, dt);
            const hp = Math.min(0.08, mt * 0.25) * dt; p.x += (tx * 1.08 - p.x) * hp; p.y += (ty * 1.08 - p.y) * hp; p.z += (0.3 - p.z) * hp; k = wBase[i] + 0.6; }
          else if (mt < 0.55) { const a = Math.min(1, (dt / 60) / Math.max(1 / 60, 0.55 - mt)); v.multiplyScalar(Math.pow(0.8, dt));
            p.x += (tx - p.x) * a; p.y += (ty - p.y) * a; p.z += (0.3 - p.z) * a; k = wBase[i] + 0.6; }
          else { k = 0; p.set(1e5, 1e5, 0); v.set(0, 0, 0); }
        } else if (phase === 'burst') {
          v.multiplyScalar(Math.pow(0.95, dt)); p.addScaledVector(v, dt);
          k = wBase[i] + 0.6;
        } else if (phase === 'dance' || phase === 'end' || phase === 'menu' || phase === 'artist') {
          // sand on the plate: the points fall onto the plate, then follow the vibration
          const land = phase !== 'dance' ? 0.25 : Math.min(0.35, 0.02 + phaseT * 0.004);
          v.multiplyScalar(Math.pow(0.88, dt)); p.addScaledVector(v, dt);
          p.x += (PU[i] * half - p.x) * land * dt; p.y += (PV[i] * half - p.y) * land * dt; p.z += (0.3 - p.z) * land * dt;
          k = (phase === 'menu' || phase === 'artist') ? 0 : phase === 'end' ? 0.75 * Math.max(0, 1 - phaseT / 70) * (introActive ? 0 : 1) : (0.85 + B * 0.25) * (introActive ? Math.max(0, 1 - phaseT / 30) : 1);
        } else {
          const s = WH[i];
          v.x += (s.x - p.x) * 0.02 * dt; v.y += (s.y - p.y) * 0.02 * dt; v.z += (s.z - p.z) * 0.02 * dt;
          v.multiplyScalar(Math.pow(0.9, dt)); p.addScaledVector(v, dt);
          k = wBase[i] * shapeFade;
        }
        wPos[o] = p.x; wPos[o + 1] = p.y; wPos[o + 2] = p.z;
        wCol[o] = k; wCol[o + 1] = k * 0.98; wCol[o + 2] = k * 0.95;
      }
      if (wGeo) { wGeo.attributes.position.needsUpdate = true; wGeo.attributes.color.needsUpdate = true; }   // Dec 21: a page address opens at once, maybe before the word shape is built
    }

    // ---- spiral flow
    flowGroup.visible = flowFade > 0.01;
    if (flowFade > 0.01) {
      let mx = 1e9, my = 1e9;
      if (mouse.active && mode === 'flow') {
        const o = ray.ray.origin, d = ray.ray.direction, tz = -o.z / d.z;
        mx = o.x + d.x * tz; my = o.y + d.y * tz;
      }
      const reach = 0.55 * (1 + burstPending * 2);
      const pushF = 0.01 + mouse.speed * 0.045 + burstPending * 0.2;
      const damp = Math.pow(0.935, dt);
      for (let i = 0; i < FN; i++) {
        fu[i] += fspd[i] * dt * (0.55 + fu[i] * 1.3);
        if (fu[i] > 1) fu[i] -= 1;
        const u = fu[i];
        pathPoint(fside[i], u, fa[i], fb[i], fph[i], now, wv);
        const o3 = i * 3;
        const px = wv.x + off[o3], py = wv.y + off[o3 + 1];
        const dx = px - mx, dy = py - my, d2 = dx * dx + dy * dy;
        if (d2 < reach * reach) {
          const d = Math.sqrt(d2) + 1e-4, f = Math.pow(1 - d / reach, 2) * pushF;
          // push away and curl around the cursor so the flow swirls past it
          ov[o3] += (dx / d - dy / d * 0.6) * f;
          ov[o3 + 1] += (dy / d + dx / d * 0.6) * f;
          ov[o3 + 2] += f * (Math.random() - 0.3);
          if (fheat[i] < 0.3) disturbed += 0.015;
          fheat[i] = Math.min(1, fheat[i] + f * 9);
        }
        if (centerBurst) {
          const L = Math.hypot(px, py) + 0.05, f = (0.05 + Math.random() * 0.2) / Math.max(0.5, L * 0.5);
          ov[o3] += px / L * f; ov[o3 + 1] += py / L * f; ov[o3 + 2] += (Math.random() - 0.2) * f;
          fheat[i] = 1;
        }
        ov[o3] -= off[o3] * 0.01 * dt; ov[o3 + 1] -= off[o3 + 1] * 0.01 * dt; ov[o3 + 2] -= off[o3 + 2] * 0.01 * dt;
        ov[o3] *= damp; ov[o3 + 1] *= damp; ov[o3 + 2] *= damp;
        off[o3] += ov[o3] * dt; off[o3 + 1] += ov[o3 + 1] * dt; off[o3 + 2] += ov[o3 + 2] * dt;
        domeMap(wv.x + off[o3], wv.y + off[o3 + 1], wv.z + off[o3 + 2], wv);
        fPos[o3] = wv.x; fPos[o3 + 1] = wv.y; fPos[o3 + 2] = wv.z;
        fheat[i] *= Math.pow(0.965, dt);
        // fade in at the wing tip, glow brighter as it winds into the eye, fade out at the centre
        const life = Math.min(1, 0.25 + u * 12) * (u > 0.95 ? (1 - u) / 0.05 : 1);
        const b = (fbr[i] * (u < KS ? 0.75 + u : 1.35) + fheat[i] * 0.7) * life * flowFade;
        fCol[o3] = b * (0.9 + u * 0.1); fCol[o3 + 1] = b * 0.96; fCol[o3 + 2] = b;
      }
      flowGeo.attributes.position.needsUpdate = true; flowGeo.attributes.color.needsUpdate = true;
    }
    centerBurst = 0;

    // cross-fade between spiral and shape
    const tl = mode === 'flow' ? 1 : 0;
    flowFade += (tl - flowFade) * 0.04 * dt;
    shapeFade += ((1 - tl) - shapeFade) * 0.04 * dt;
    group.visible = shapeFade > 0.01;
    if (phase === 'idle') { points.material.opacity = shapeFade; lines.material.opacity = shapeFade; }
    facesMesh.material.opacity = 0.55 * shapeFade * (dvOn && phase !== 'idle' ? (phase === 'burst' ? Math.max(0, 1 - phaseT / 50) : 0) : 1);   /* Nov 1: the exploded dome's dark faces never stay stretched across the screen under the intro video */

    burstPending = 0;

    if (disturbed > 2 && now - lastNote > 90) {
      lastNote = now;
      note(pickSemi() + (Math.random() < 0.3 ? 12 : 0), Math.min(1, 0.35 + disturbed / 20));
    }

    // write buffers
    for (let i = 0; i < N; i++) {
      const p = P[i], h = heat[i];
      ptPos[i * 3] = p.x; ptPos[i * 3 + 1] = p.y; ptPos[i * 3 + 2] = p.z;
      const b = 0.95 + h * 0.5;
      ptCol[i * 3] = b * (0.92 + h * 0.08); ptCol[i * 3 + 1] = b * 0.96; ptCol[i * 3 + 2] = b;
    }
    ptGeo.attributes.position.needsUpdate = true; ptGeo.attributes.color.needsUpdate = true;

    for (let e = 0; e < edges.length; e++) {
      const [a, b] = edges[e], pa = P[a], pb = P[b];
      const o = e * 6;
      lnPos[o] = pa.x; lnPos[o + 1] = pa.y; lnPos[o + 2] = pa.z;
      lnPos[o + 3] = pb.x; lnPos[o + 4] = pb.y; lnPos[o + 5] = pb.z;
      const len = pa.distanceTo(pb);
      const stretch = Math.max(0, Math.min(1, 1.6 - len * 2.4)); // fade as lines stretch apart
      const h = (heat[a] + heat[b]) * 0.5;
      const c = (0.72 + h * 0.4) * (0.4 + stretch * 0.6);
      lnCol[o] = lnCol[o + 3] = c * 0.94;
      lnCol[o + 1] = lnCol[o + 4] = c * 0.97;
      lnCol[o + 2] = lnCol[o + 5] = c;
    }
    lnGeo.attributes.position.needsUpdate = true; lnGeo.attributes.color.needsUpdate = true;

    for (let f = 0; f < faces.length; f++) {
      const tri = faces[f];
      for (let j = 0; j < 3; j++) {
        const p = P[tri[j]], o = f * 9 + j * 3;
        fcPos[o] = p.x; fcPos[o + 1] = p.y; fcPos[o + 2] = p.z;
      }
    }
    fcGeo.attributes.position.needsUpdate = true;
    fcGeo.computeVertexNormals();

    {   // space preview, the black strip: only the geodesic field and the three discs are drawn; every other particle in the scene is held back
      const strip = document.body.classList.contains('space-band') && !document.body.classList.contains('artist-on'), held = [];
      if (strip) scene.children.forEach(c => { if (c.isLight || c === endGroup || menuRings.some(m => m.g === c) || !c.visible) return; c.visible = false; held.push(c); });
      if (strip) endGroup.children.forEach(c => { if (c.isPoints && c.geometry !== eGeo && c.visible) { c.visible = false; held.push(c); } });
      renderer.render(scene, camera);
      held.forEach(c => c.visible = true);
    }
    renderStars(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
