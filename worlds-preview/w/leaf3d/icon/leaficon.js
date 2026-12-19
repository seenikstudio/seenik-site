// Live "Click here for sound" icon (Sandy, Dec 19): the RIGHT leaf of the Lemon Leaf model (YouniqueIdeaStudio, CC Attribution)
// with its OWN natural texture, floating in space in 3D (tilted, soft drift), a tiny true-to-scale ladybug walking on it.
// Click: the ladybug opens its wing cases, unfolds its wings and flies away; the leaf lets go and floats down like a real leaf.
// No spinning: the leaf only sways, rocks and tilts as it falls.  Source: seenik-library song07-earth-plants/7-B-small-life-01-07/c12_leaf_live/
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { Beetle } from '../common/beetle.js';

const LADY = {
  elytra: (u, v) => { const spots = [[0.3, 0.45], [0.55, 0.25], [0.72, 0.6], [0.4, 0.8]]; const a = Math.min(u, 1 - u);
    if (a < 0.01) return [0.01, 0.01, 0.01];
    for (const [su, sv] of spots) { const du = (u > 0.5 ? 1 - u : u) - su * 0.5, dv = v - sv; if (du * du * 4 + dv * dv < 0.012) return [0.012, 0.01, 0.01]; }
    return [0.6, 0.035, 0.015]; },
  pronotum: () => [0.02, 0.02, 0.02], head: () => [0.015, 0.015, 0.015], legScale: 0.6,
  leg: 0x0b0b0d, legDark: 0x050506, antenna: 0x080809,
  clearcoat: 1, roughness: 0.25, ccRough: 0.04, sheenBlue: false,
  ely: [0.36, 0.19, 0.28], elyY: 0.18, pro: [0.09, 0.09, 0.19],          // a domed oval, a little longer than wide (not a ball)
};
const LEN = 12;              // leaf length in scene units (a lemon leaf ~ 9 cm, so 1 unit ~ 7.5 mm)
const BUG = 0.95;            // ladybug ~ 1 unit long ~ 7 mm: true to scale on the leaf
const BPM = 107;             // Paradisio
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export async function mountLeaf(host, opts = {}) {
  const PX = opts.leafPx || 170;                       // leaf length on the page, CSS px (about moon-button size)
  const CW = 560, CH = 980, IY = 190;                  // overlay canvas; icon centre sits IY px from its top (room to fly up and fall down)
  const cv = document.createElement('canvas'); cv.className = 'wleaf3-cv';
  Object.assign(cv.style, { position: 'absolute', left: '50%', top: '50%', width: CW + 'px', height: CH + 'px', transform: `translate(-50%, ${-IY}px)`, pointerEvents: 'none', zIndex: 40 });
  host.appendChild(cv);
  const R = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, premultipliedAlpha: true });
  R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.setSize(CW, CH, false); R.setClearColor(0, 0);
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  // camera: perspective, looking down at the leaf at a slant, so it reads as a real object floating in space
  const pxu = PX / LEN, visH = CH / pxu, FOV = 18, dist = visH / (2 * Math.tan(FOV * Math.PI / 360));
  const cam = new THREE.PerspectiveCamera(FOV, CW / CH, dist * 0.5, dist * 2);
  const EL = 42 * Math.PI / 180;                         // camera 52 deg above the leaf's plane
  cam.position.set(0, Math.sin(EL) * dist, Math.cos(EL) * dist); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const SU = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);   // screen up, in the world
  const SR = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);   // screen right
  const HOME = SU.clone().multiplyScalar((CH / 2 - IY) / pxu);           // icon spot in the world
  // light: soft sky, warm key from the upper left, a little light through the leaf from below
  scene.add(new THREE.HemisphereLight(0xf4ffe8, 0x1a2a10, 1.1));
  const key = new THREE.DirectionalLight(0xfff2dc, 2.3); key.position.set(-30, 60, 10); scene.add(key);
  const back = new THREE.DirectionalLight(0xd0ffb0, 0.7); back.position.set(20, -40, -20); scene.add(back);
  const envS = new THREE.Scene(); envS.add(new THREE.HemisphereLight(0xffffff, 0x334422, 1.2));
  const env = new THREE.PMREMGenerator(R).fromScene(envS).texture;

  // ---- the leaf: the model's right-hand leaf, its own texture
  const gl = await new GLTFLoader().loadAsync(new URL('./lemon_leaf.glb', import.meta.url).href);
  const g = gl.scene, keep = [];
  g.traverse((m) => { if (!m.isMesh) return; if (m.geometry.attributes.position.count < 3000) { m.visible = false; return; }
    const pos = m.geometry.attributes.position, idx = m.geometry.index, tri = [];
    for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2); if (pos.getX(a) > 0.6 && pos.getX(b) > 0.6 && pos.getX(c) > 0.6) tri.push(a, b, c); }
    if (tri.length) { m.geometry.setIndex(tri); keep.push(m); } else m.visible = false; });
  const mats = [];
  keep.forEach((m) => { const mt = m.material; mt.side = THREE.DoubleSide; mt.transparent = true; mt.depthWrite = true;
    if (mt.map) { mt.map.anisotropy = 8; mt.emissive = new THREE.Color(0x1d4a0a); mt.emissiveMap = mt.map; mt.emissiveIntensity = 0.45; } mats.push(mt); });
  const up = new THREE.Group(); up.add(g); up.rotation.x = -Math.PI / 2; up.updateMatrixWorld(true);
  const box = new THREE.Box3(), tv = new THREE.Vector3();
  keep.forEach((m) => { const pos = m.geometry.attributes.position, idx = m.geometry.index; for (let i = 0; i < idx.count; i++) box.expandByPoint(tv.fromBufferAttribute(pos, idx.getX(i)).applyMatrix4(m.matrixWorld)); });
  const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()); const sc = LEN / Math.max(size.x, size.z);
  const w = new THREE.Group(); up.position.sub(c); w.add(up); w.scale.setScalar(sc); w.rotation.y = Math.PI / 4 + Math.PI;   // stalk down-right, tip up-left
  const fl = new THREE.Group(); scene.add(fl); fl.add(w);                       // fl = the floating leaf (+ the bug while it walks)

  // height field of the leaf's top surface (for the bug's feet), in fl space
  fl.updateMatrixWorld(true); const rc = new THREE.Raycaster(); const N = 72, HX = 8.5;
  const HF = new Float32Array(N * N).fill(NaN);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = -HX + 2 * HX * i / (N - 1), z = -HX + 2 * HX * j / (N - 1);
    rc.set(new THREE.Vector3(x, 40, z), new THREE.Vector3(0, -1, 0)); const h = rc.intersectObjects(keep, false)[0]; if (h) HF[j * N + i] = h.point.y; }
  const hAt = (x, z) => { const fx = (x + HX) / (2 * HX) * (N - 1), fz = (z + HX) / (2 * HX) * (N - 1); const i = Math.max(0, Math.min(N - 2, Math.floor(fx))), j = Math.max(0, Math.min(N - 2, Math.floor(fz)));
    const u = fx - i, v = fz - j; const q = (a, b) => { const h = HF[b * N + a]; return isNaN(h) ? 0 : h; };
    return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };

  // ---- the ladybug walks a slow loop on the leaf, pausing now and then
  const bug = new Beetle(LADY, env, BUG); fl.add(bug.group);
  const AX = new THREE.Vector3(-1, 0, -1).normalize(), CR = new THREE.Vector3(1, 0, -1).normalize(), C0 = new THREE.Vector3(0.6, 0, 0.6);
  const UP = new THREE.Vector3(0, 1, 0);
  const prog = (t) => t * 0.55 + (10 / (2 * Math.PI)) * 0.55 * Math.sin(2 * Math.PI * t / 10);   // speed drops to 0 once every 10 counts
  const pathAt = (p) => { const a = 2 * Math.PI * p / 26; return C0.clone().addScaledVector(AX, 2.4 * Math.sin(a)).addScaledVector(CR, 0.85 * Math.sin(2 * a) * 0.9); };
  const bodyAt = (t) => { const p = prog(t), P = pathAt(p), Q = pathAt(p + 0.05); const d = Q.sub(P); d.y = 0; d.normalize();
    const q = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(-d.z, d.x)); P.y = hAt(P.x, P.z) + 0.03; return { pos: P, quat: q }; };
  const project = (p) => ({ p: new THREE.Vector3(p.x, hAt(p.x, p.z), p.z), n: UP.clone() });
  // wing cases (two halves) and wings, for the take-off
  const body = bug.body, ely = body.children[0]; const E = LADY.ely;
  const halves = [1, -1].map((s) => { const geo = new THREE.SphereGeometry(1, 40, 20, s > 0 ? 0 : Math.PI, Math.PI, 0, Math.PI / 2); geo.scale(E[0], E[1], E[2]);
    const m = new THREE.Mesh(geo, ely.material); const hg = new THREE.Group(); hg.position.copy(ely.position); hg.add(m); hg.visible = false; body.add(hg); return hg; });
  const wingShape = new THREE.Shape(); wingShape.absellipse(0, 0, 0.62, 0.2, 0, Math.PI * 2);
  const wingMat = new THREE.MeshBasicMaterial({ color: 0xe6d6b8, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false });
  const wings = [1, -1].map((s) => { const geo = new THREE.ShapeGeometry(wingShape, 24); geo.rotateX(-Math.PI / 2); geo.rotateY(s * 1.25); geo.translate(-0.05, 0, s * 0.55);
    const m = new THREE.Mesh(geo, wingMat); const wg = new THREE.Group(); wg.position.set(0.05, 0.3, 0); wg.add(m); body.add(wg); return wg; });

  // ---- time + states
  let t0 = performance.now(), flyT = -1, alive = true, vis = true;
  const io = new IntersectionObserver((es) => { vis = es[0].isIntersecting; }, { rootMargin: '200px' }); io.observe(host);
  const fade = (o) => { mats.forEach((m) => { m.opacity = o; }); };
  let lastF = 0, sinkAcc = 0; let bugFree = false, bugP0 = null, bugQ0 = null;
  function frame(now) {
    if (!alive) return; requestAnimationFrame(frame); if (!vis) return;
    const sec = (now - t0) / 1000, cnt = sec * BPM / 60;
    // pose the walk with the leaf at rest (feet land on its surface), then let the whole thing float
    fl.position.set(0, 0, 0); fl.quaternion.identity(); fl.updateMatrixWorld(true);
    const fs = flyT < 0 ? -1 : sec - flyT;
    if (!bugFree) bug.pose(fs < 0 ? cnt : (flyT * BPM / 60), bodyAt, project, 0.9, 0.0, fs < 0 ? 0.6 : 0.2);
    // idle float: a slow drift and bob, a gentle rock (tilt only, no turning in the picture)
    const T = 2 * Math.PI * sec / 7.5, T2 = 2 * Math.PI * sec / 4.7;
    const pos = HOME.clone().addScaledVector(SR, 0.22 * Math.sin(T)).addScaledVector(SU, 0.3 * Math.sin(T + 0.9)).addScaledVector(UP, 0.35 * Math.sin(T2));
    const rx = 0.07 * Math.sin(T + 1.7), rz = 0.06 * Math.sin(T2 + 0.4); let ry = 0;
    if (fs >= 0) {
      // take-off: wing cases open (0-0.45 s), wings unfold and buzz, lift off at 0.7 s and fly up and away
      const o = ss(0.0, 0.45, fs); ely.visible = o < 0.02; halves.forEach((h, k) => { const s = k ? -1 : 1; h.visible = !ely.visible; h.rotation.set(-s * 1.05 * o, s * 0.35 * o, 0.35 * o); });
      wingMat.opacity = 0.55 * ss(0.25, 0.55, fs); const buzz = Math.sin(fs * 2 * Math.PI * 23);
      wings.forEach((wg, k) => { const s = k ? -1 : 1; wg.scale.setScalar(ss(0.2, 0.6, fs)); wg.rotation.set(-s * (0.25 + 0.7 * buzz * ss(0.4, 0.6, fs)), 0, 0); });
      if (fs > 0.7 && !bugFree) { bugFree = true; scene.attach(bug.group); bugP0 = bug.group.position.clone(); }
      if (bugFree) { const u = fs - 0.7;   // flies up and to the right, off into the dark, getting smaller
        const p = bugP0.clone().addScaledVector(SU, 2.2 * u + 3.2 * u * u).addScaledVector(SR, 1.0 * u + 1.6 * u * u).addScaledVector(UP, 0.8 * Math.min(u, 0.6));
        p.addScaledVector(SR, 0.25 * Math.sin(u * 7)); bug.group.position.copy(p); bug.group.scale.setScalar(Math.max(0.35, 1 - 0.25 * u)); bug.group.visible = u < 3.2; }
      // the leaf lets go at 0.9 s and floats down: a slow pendulum sway, sinking fastest in the middle of each swing
      const f = Math.max(0, fs - 0.9);
      if (f > 0) { const sw = 2 * Math.PI * f / 2.6, A = ss(0, 1.2, f);
        const dt = Math.min(0.05, Math.max(0, f - lastF)); lastF = f;
        sinkAcc += dt * (1.2 + 3.4 * A * (0.35 + 0.65 * Math.abs(Math.cos(sw)))); const sink = sinkAcc;   // sinks fastest through the bottom of each swing
        pos.addScaledVector(SU, -sink).addScaledVector(SR, 3.2 * A * Math.sin(sw)).addScaledVector(UP, -0.6 * f);
        // rocks into each swing like a real leaf (tilt), a small sway of the tip, never a full turn
        ry = 0.16 * A * Math.sin(sw + 0.5); fl.rotation.set(rx + 0.55 * A * Math.cos(sw), ry, rz + 0.3 * A * Math.sin(sw), 'XYZ');
        fade(1 - ss(4.6, 6.4, f)); if (f > 6.5) { stop(); return; } }
    }
    fl.position.copy(pos); if (fs < 0.9) fl.rotation.set(rx, ry, rz, 'XYZ');
    R.render(scene, cam);
  }
  requestAnimationFrame(frame);
  function stop() { alive = false; io.disconnect(); cv.style.transition = 'opacity .6s'; cv.style.opacity = 0; setTimeout(() => { cv.remove(); R.dispose(); }, 700); }
  return { dbg: () => ({ vis, alive, lost: R.getContext().isContextLost(), flyT }), fly() { if (flyT < 0) flyT = (performance.now() - t0) / 1000; }, flying: () => flyT >= 0 };
}
