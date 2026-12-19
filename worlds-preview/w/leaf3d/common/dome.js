// Song 7 "Small life" library: shared dome renderer + helpers.
// Level 180° domemaster (equidistant fisheye): image centre = zenith (+Y), rim = horizon, no front, tilt 0°.
// A cube camera (5 faces, no floor face) renders the item's scene; a post pass remaps to the fisheye,
// supersamples 4 taps per pixel, tone-maps (ACES) and fades from/to black.
import * as THREE from '../vendor/three.module.js';

export { THREE };
export const BPM_DEFAULT = 107.4;              // beat = 0.5587 s; every timing in the items is in counts

export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
// growth / travel in beat steps: advances on each count (eased in the first 55% of the count, then holds)
export const beatStep = (c, k = 0.55) => Math.floor(c) + ss(0, k, c - Math.floor(c));
// a softer "surge" step: always moving a little, a bit more on each count (for walking creatures)
export const beatSurge = (c, amt = 0.35) => c - amt * Math.sin(2 * Math.PI * c) / (2 * Math.PI);

export const NOISE_GLSL = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float h31(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y); }
float vnoise3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i+vec3(0,0,0)), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*vnoise(p); p = p*2.03 + 17.1; a *= 0.5; } return s; }
float fbm3(vec3 p){ float a = 0.5, s = 0.0; for(int i=0;i<4;i++){ s += a*vnoise3(p); p = p*2.03 + 17.1; a *= 0.5; } return s; }
`;

// Soft out-of-focus backdrop: a sky gradient with big round bokeh discs (circles stay circles: they are
// defined by angle on the sphere). opts: top, mid, horizon colours (linear), sun dir, bokeh colours.
export function bokehSky(o) {
  const U = {
    uTop: { value: new THREE.Color(...o.top) }, uMid: { value: new THREE.Color(...o.mid) }, uHor: { value: new THREE.Color(...o.horizon) },
    uSun: { value: o.sun.clone().normalize() }, uSunCol: { value: new THREE.Color(...(o.sunCol || [1.6, 1.25, 0.8])) },
    uBok: { value: new THREE.Color(...(o.bokeh || [0.35, 0.5, 0.18])) }, uBok2: { value: new THREE.Color(...(o.bokeh2 || [0.9, 0.8, 0.5])) },
    uBokAmt: { value: o.bokehAmt ?? 1 }, uTime: { value: 0 }, uLow: { value: o.lowBand ?? 0.35 },
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uTop, uMid, uHor, uSun, uSunCol, uBok, uBok2; uniform float uBokAmt, uTime, uLow; varying vec3 vD; ${NOISE_GLSL}
      // one layer of bokeh discs on a sphere: cells in (azimuth, elevation), a disc per cell
      vec3 bokehLayer(vec3 d, float cells, float rad, float seed, vec3 col, float elevMax){
        float az = atan(d.z, d.x); float el = asin(clamp(d.y, -1.0, 1.0));
        vec2 g = vec2(az*cells/6.2831853, el*cells/6.2831853*2.0) + seed;
        vec2 id = floor(g); vec3 acc = vec3(0.0);
        for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){
          vec2 c = id + vec2(float(i), float(j));
          float h = h21(c + seed*3.1);
          if (h > 0.32) continue;
          vec2 o = vec2(h21(c+1.7), h21(c+9.3));
          vec2 cc = (c + o - seed);
          float caz = cc.x*6.2831853/cells; float cel = cc.y*6.2831853/cells*0.5;
          if (cel > elevMax) continue;
          vec3 cd = vec3(cos(cel)*cos(caz), sin(cel), cos(cel)*sin(caz));
          float ang = acos(clamp(dot(d, cd), -1.0, 1.0));
          float r = rad*(0.6 + 0.8*h21(c+4.4));
          float disc = 1.0 - smoothstep(r*0.7, r, ang);
          float rim = smoothstep(r*0.55, r*0.92, ang)*disc;
          acc += col*(0.35 + 0.6*h21(c+2.2))*(disc*0.4 + rim*0.15);
        }
        return acc;
      }
      void main(){ vec3 d = normalize(vD); float h = d.y;
        vec3 c = mix(uHor, uMid, smoothstep(-0.05, uLow, h)); c = mix(c, uTop, smoothstep(uLow, 1.0, h));
        float s = max(dot(d, uSun), 0.0); c += uSunCol*(pow(s, 18.0)*0.22 + pow(s, 80.0)*0.5);   // r3: tighter sun glow, less white haze
        float low = 1.0 - smoothstep(0.05, 0.75, h);
        c += uBokAmt*low*bokehLayer(d, 26.0, 0.075, 0.0, uBok, 0.9);
        c += uBokAmt*low*0.6*bokehLayer(d, 40.0, 0.045, 7.3, uBok2*(0.4+0.8*pow(s,2.0)), 0.9);
        c *= 0.92 + 0.16*fbm(d.xz*3.0 + d.y);
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 64, 32), mat);
  m.frustumCulled = false; m.renderOrder = -10;
  return { mesh: m, uniforms: U };
}

// Tube along a list of points (CatmullRom), with radius function r(u) and optional per-vertex colour.
export function tube(points, radiusFn, tubSeg = 200, radSeg = 16, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal');
  const frames = curve.computeFrenetFrames(tubSeg, closed);
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= tubSeg; i++) {
    const u = i / tubSeg, P = curve.getPointAt(u), N = frames.normals[i], B = frames.binormals[i], r = radiusFn(u);
    for (let j = 0; j <= radSeg; j++) {
      const v = j / radSeg * Math.PI * 2, cx = -r * Math.cos(v), cy = r * Math.sin(v);
      const n = new THREE.Vector3().addScaledVector(N, -Math.cos(v)).addScaledVector(B, Math.sin(v)).normalize();
      pos.push(P.x + cx * N.x + cy * B.x, P.y + cx * N.y + cy * B.y, P.z + cx * N.z + cy * B.z);
      nor.push(n.x, n.y, n.z); uv.push(u, j / radSeg);
    }
  }
  for (let i = 0; i < tubSeg; i++) for (let j = 0; j < radSeg; j++) {
    const a = i * (radSeg + 1) + j, b = a + radSeg + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.userData.curve = curve; g.userData.frames = frames;
  return g;
}

// A rod (tapered cylinder) mesh from a to b, re-posed every frame.
const _up = new THREE.Vector3(0, 1, 0);
export function poseRod(mesh, a, b) {
  const d = new THREE.Vector3().subVectors(b, a); const L = d.length();
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.quaternion.setFromUnitVectors(_up, d.multiplyScalar(1 / Math.max(L, 1e-6)));
  mesh.scale.set(1, L, 1);
}
// 2-bone IK: hip -> knee -> foot with segment lengths l1, l2, knee pushed toward `pole`.
export function ik2(hip, foot, l1, l2, pole) {
  const d = new THREE.Vector3().subVectors(foot, hip); let L = d.length();
  L = Math.min(L, (l1 + l2) * 0.999); const dir = d.normalize();
  const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L); const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const side = new THREE.Vector3().copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
  return hip.clone().addScaledVector(dir, a).addScaledVector(side, h);
}

// Deterministic gait (a pure function of time, so any frame can render alone, in any order):
// each leg has a phase; it plants at the body pose of mid-stance, swings in an arc to the next plant.
// bodyAt(t) -> {pos, quat, normal}; restFoot: Vector3 in body space; project(p) -> {p, n} on the surface.
export function footAt(t, period, phase, duty, restFoot, bodyAt, project, lift) {
  const k = Math.floor((t - phase * period) / period), t0 = k * period + phase * period;
  const plant = (kk) => { const tm = kk * period + phase * period + duty * period * 0.5; const B = bodyAt(tm);
    const w = restFoot.clone().applyQuaternion(B.quat).add(B.pos); return project(w); };
  const f = (t - t0) / period;
  if (f < duty) return plant(k).p;
  const a = plant(k), b = plant(k + 1); const u = ss(0, 1, (f - duty) / (1 - duty));
  const p = a.p.clone().lerp(b.p, u); const n = a.n.clone().lerp(b.n, u).normalize();
  const move = clamp(a.p.distanceTo(b.p) / (lift * 1.5 + 1e-6));     // no stamping on the spot when the body is still
  return p.addScaledVector(n, lift * move * Math.sin(Math.PI * u));
}

export class Dome {
  constructor(canvas, item, opts) {
    const o = this.o = Object.assign({ width: 1024, face: 1024, bpm: BPM_DEFAULT }, opts);
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.setSize(o.width, o.width, false);
    this.item = item;
    item.init?.(r, Math.max(Math.PI / o.width, 2 / o.face));
    this.cubeRT = new THREE.WebGLCubeRenderTarget(o.face, { type: THREE.HalfFloatType, generateMipmaps: false });
    this.rig = new THREE.Object3D();
    const dirs = [[1, 0, 0, 0, 1, 0], [-1, 0, 0, 0, 1, 0], [0, 1, 0, 0, 0, -1], [0, -1, 0, 0, 0, 1], [0, 0, 1, 0, 1, 0], [0, 0, -1, 0, 1, 0]];
    this.cams = dirs.map(([x, y, z, ux, uy, uz]) => { const c = new THREE.PerspectiveCamera(90, 1, 0.1, 5000); c.up.set(-ux, -uy, -uz); c.lookAt(x, y, z); this.rig.add(c); return c; });
    this.post = new THREE.ShaderMaterial({
      uniforms: { uCube: { value: this.cubeRT.texture }, uExp: { value: 1 }, uRes: { value: o.width }, uSat: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `uniform samplerCube uCube; uniform float uExp, uRes, uSat; varying vec2 vUv;
        vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
        vec3 dirAt(vec2 p){ float r = length(p); float th = min(r,1.0)*1.5707963; float ph = atan(p.y, p.x); return vec3(sin(th)*cos(ph), cos(th), sin(th)*sin(ph)); }
        void main(){ vec2 p = vUv*2.0 - 1.0; float px = 2.0/uRes; vec3 c = vec3(0.0);
          c += textureCube(uCube, dirAt(p + vec2(-0.25,-0.25)*px)).rgb; c += textureCube(uCube, dirAt(p + vec2(0.25,-0.25)*px)).rgb;
          c += textureCube(uCube, dirAt(p + vec2(-0.25, 0.25)*px)).rgb; c += textureCube(uCube, dirAt(p + vec2(0.25, 0.25)*px)).rgb;
          c *= 0.25*uExp; float l = dot(c, vec3(0.2126,0.7152,0.0722)); c = max(mix(vec3(l), c, uSat), 0.0);
          c = pow(aces(c), vec3(1.0/2.2)); float m = 1.0 - smoothstep(1.0 - px, 1.0, length(p));
          gl_FragColor = vec4(c*m, 1.0); }`,
      depthTest: false, depthWrite: false,
    });
    this.postScene = new THREE.Scene(); this.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post));
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  setCount(c) {
    const it = this.item;
    it.update(c, c * 60 / this.o.bpm);
    for (const cam of this.cams) { cam.near = it.near; cam.far = it.far; cam.updateProjectionMatrix(); }
    this.rig.position.copy(it.eye); this.rig.rotation.set(0, it.yaw || 0, 0);
    const F = it.fade ?? 2;
    const fade = ss(0, F, c) * (it.endBlack === false ? 1 : ss(it.counts, it.counts - F, c));
    this.post.uniforms.uExp.value = (it.exposure ?? 1) * fade;
    this.post.uniforms.uSat.value = it.saturation ?? 1;
  }
  render() {
    const r = this.renderer, s = this.item.scene;
    s.add(this.rig); this.rig.updateMatrixWorld(true);
    for (const i of [0, 1, 2, 4, 5]) { r.setRenderTarget(this.cubeRT, i); r.render(s, this.cams[i]); }
    r.setRenderTarget(null); r.render(this.postScene, this.postCam); r.getContext().finish();
  }
}

// Merge geometries that all have position/normal/uv (+index). Small stand-in for BufferGeometryUtils.
export function merge(geos) {
  const P = [], N = [], UV = [], I = []; let off = 0;
  for (const g0 of geos) {
    const g = g0.index ? g0 : g0; const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); UV.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0); }
    if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + off); else for (let i = 0; i < p.count; i++) I.push(i + off);
    off += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); return g;
}
// Closest point on a sampled curve tube of radius r(u): returns {p (on surface), n, u}.
export function tubeProjector(curve, radiusFn, samples = 3000) {
  const pts = [], us = [];
  for (let i = 0; i <= samples; i++) { const u = i / samples; us.push(u); pts.push(curve.getPointAt(u)); }
  return (q) => {
    let bi = 0, bd = 1e9;
    for (let i = 0; i <= samples; i++) { const d = pts[i].distanceToSquared(q); if (d < bd) { bd = d; bi = i; } }
    const c = pts[bi], n = q.clone().sub(c); const T = curve.getTangentAt(us[bi]); n.addScaledVector(T, -n.dot(T)).normalize();
    return { p: c.clone().addScaledVector(n, radiusFn(us[bi])), n, u: us[bi] };
  };
}
// Travel profile: walk segments [[startCount, endCount], ...] -> s(c) in 0..1 with eased starts/stops and a
// little surge on every count (steps land on the beat).
export function walkProfile(segs, total, surge = 0.25, ramp = 1) {
  const dt = 1 / 240, tab = [0]; let acc = 0;
  for (let c = dt; c <= total + 1e-9; c += dt) {
    let v = 0; for (const [a, b] of segs) v = Math.max(v, ss(a, a + ramp, c) * ss(b, b - ramp, c));
    acc += v * (1 + surge * Math.cos(2 * Math.PI * c)) * dt; tab.push(acc);
  }
  return (c) => { const i = clamp(c / dt, 0, tab.length - 1); const i0 = Math.floor(i), f = i - i0; return (tab[i0] + ((tab[i0 + 1] ?? tab[i0]) - tab[i0]) * f) / acc; };
}
