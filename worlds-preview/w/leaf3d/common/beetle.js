// Procedural beetle (C1 Colorado potato beetle, C2 black ground beetle): domed elytra, pronotum, head,
// six jointed legs driven by a deterministic tripod gait, antennae. Body space: +x forward, +y up (away
// from the surface it walks on), +z left. Units: 1 = body length.
import { THREE, poseRod, ik2, footAt, ss } from './dome.js';

function canvasTex(w, h, fn) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d'); const im = cx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b] = fn(x / (w - 1), 1 - y / (h - 1)); const i = (y * w + x) * 4;
    im.data[i] = r * 255; im.data[i + 1] = g * 255; im.data[i + 2] = b * 255; im.data[i + 3] = 255;
  }
  cx.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// ellipsoid with poles along +x (front, uv.y = 1) / -x (back); u = 0 is the top centre line
function ellipsoid(rx, ry, rz, seg = 48) {
  const g = new THREE.SphereGeometry(1, seg, seg / 2);
  g.rotateZ(-Math.PI / 2); g.scale(rx, ry, rz); return g;
}

export const COLORADO = {
  elytra: (u, v) => {                                   // 5 black stripes per wing case on cream, black suture
    const cream = [0.95, 0.88, 0.7], blk = [0.06, 0.05, 0.04], belly = [0.85, 0.45, 0.16];
    const a = Math.min(u, 1 - u);                         // 0 = top centre line .. 0.5 = belly
    if (a > 0.31) return belly;
    const w = a / 0.31;                                   // across one wing case
    const taper = 0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, Math.max(0, (v - 0.04) / 0.9)));
    if (w < 0.035) return blk;
    const stripes = [0.17, 0.35, 0.54, 0.73, 0.9];
    for (let k = 0; k < 5; k++) {
      const c = stripes[k] + (k === 1 || k === 2 ? (0.5 - v) * 0.05 : 0);
      const hw = (k === 4 ? 0.038 : 0.045) * (0.55 + 0.45 * taper);
      if (Math.abs(w - c) < hw && v > 0.05 && v < 0.985) return blk;
    }
    if (w > 0.97) return [0.75, 0.6, 0.38];
    return cream;
  },
  pronotum: (u, v) => {
    const o = [0.86, 0.47, 0.13], blk = [0.06, 0.04, 0.03];
    const a = Math.min(u, 1 - u), sgn = u < 0.5 ? 1 : -1;
    const spots = [[0, 0.62, 0.07, 0.16], [0.07, 0.45, 0.035, 0.07], [0.13, 0.62, 0.04, 0.08], [0.2, 0.42, 0.035, 0.06], [0.22, 0.7, 0.03, 0.05]];
    for (const [sa, sv, ra, rv] of spots) { const da = (a - sa) / ra, dv = (v - sv) / rv; if (da * da + dv * dv < 1) return blk; }
    if (a > 0.3) return [0.55, 0.28, 0.08];
    return o;
  },
  head: (u, v) => { const a = Math.min(u, 1 - u); if (a < 0.07 && v < 0.6) return [0.07, 0.05, 0.03]; return [0.82, 0.44, 0.12]; },
  leg: 0xb4581b, legDark: 0x2a160a, antenna: 0x1a0f08,
  clearcoat: 1, roughness: 0.42, ccRough: 0.12,
};
export const BLACK = {
  elytra: (u, v) => { const a = Math.min(u, 1 - u); const g = 0.03 + 0.012 * Math.sin(a * 140); return a < 0.008 ? [0.01, 0.01, 0.012] : [g, g * 1.02, g * 1.1]; },
  pronotum: () => [0.025, 0.025, 0.03], head: () => [0.02, 0.02, 0.022],
  leg: 0x0b0b0d, legDark: 0x050506, antenna: 0x080809,
  clearcoat: 1, roughness: 0.3, ccRough: 0.05, sheenBlue: true, ely: [0.43, 0.17, 0.26], elyY: 0.18, pro: [0.14, 0.12, 0.2],
};

export class Beetle {
  constructor(look, envMap, scale = 1) {
    this.look = look; this.S = scale;
    const g = this.group = new THREE.Group();
    const mk = (fn, w, h) => new THREE.MeshPhysicalMaterial({
      map: canvasTex(w, h, fn), roughness: look.roughness, clearcoat: look.clearcoat, clearcoatRoughness: look.ccRough,
      envMap, envMapIntensity: 1.0, iridescence: look.sheenBlue ? 0.35 : 0, iridescenceIOR: 1.6,
    });
    const body = this.body = new THREE.Group(); g.add(body);
    const E = look.ely || [0.37, 0.27, 0.3], P = look.pro || [0.13, 0.15, 0.21];
    const ely = new THREE.Mesh(ellipsoid(E[0], E[1], E[2], 64), mk(look.elytra, 1024, 256)); ely.position.set(-0.12, look.elyY ?? 0.25, 0); body.add(ely);
    const pro = new THREE.Mesh(ellipsoid(P[0], P[1], P[2], 40), mk(look.pronotum, 512, 128)); pro.position.set(0.27, 0.22, 0); body.add(pro);
    const head = this.head = new THREE.Group(); head.position.set(0.38, 0.18, 0); body.add(head);
    const hd = new THREE.Mesh(ellipsoid(0.085, 0.085, 0.12, 32), mk(look.head, 256, 64)); hd.position.set(0.05, 0, 0); head.add(hd);
    const eyeM = new THREE.MeshPhysicalMaterial({ color: 0x050505, roughness: 0.2, clearcoat: 1, envMap });
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), eyeM); e.position.set(0.07, 0.02, s * 0.095); head.add(e); }
    const legM = new THREE.MeshPhysicalMaterial({ color: look.leg, roughness: 0.4, clearcoat: 0.8, envMap });
    const darkM = new THREE.MeshPhysicalMaterial({ color: look.legDark, roughness: 0.45, clearcoat: 0.6, envMap });
    const rod = (r0, r1, m) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 1, 10, 1), m); c.geometry.translate(0, 0, 0); g.add(c); return c; };
    const joint = (r, m) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m); g.add(s); return s; };
    // legs: coxa (body), rest foot (body), femur, tibia lengths, gait phase (tripod: L1 R2 L3 vs R1 L2 R3)
    const L = [[0.3, 0.6, 0.42, 0.24, 0.26], [0.15, 0.13, 0.52, 0.27, 0.3], [0.02, -0.38, 0.47, 0.3, 0.33]];
    this.legs = [];
    const LS = look.legScale || 1;   // shorter legs for round bugs (ladybug); 1 = unchanged for every other bug
    L.forEach(([cx, fx0, fz0, l10, l20], i) => { const fx = fx0 * (0.5 + 0.5 * LS), fz = fz0 * LS, l1 = l10 * LS, l2 = l20 * LS;
      for (const s of [1, -1]) {
        const ph = ((i % 2 === 0) === (s > 0)) ? 0 : 0.5;
        this.legs.push({ coxa: new THREE.Vector3(cx, 0.1, s * 0.12), rest: new THREE.Vector3(fx, -0.02, s * fz), l1, l2, ph, s,
          fem: rod(0.032, 0.026, legM), tib: rod(0.022, 0.014, darkM), tar: rod(0.012, 0.008, darkM), kn: joint(0.028, legM), an: joint(0.016, darkM) });
      }
    });
    this.ant = [];
    for (const s of [1, -1]) this.ant.push({ s, a: rod(0.012, 0.01, darkM), b: rod(0.016, 0.022, new THREE.MeshPhysicalMaterial({ color: look.antenna, roughness: 0.5, envMap })) });
    g.scale.setScalar(1);
  }
  // t: time in counts; bodyAt(t) -> {pos, quat}; project(p) -> {p, n}; period: stride in counts; look: head yaw
  pose(t, bodyAt, project, period, headYaw = 0, antennaWave = 0) {
    const S = this.S, B = bodyAt(t);
    this.body.position.copy(B.pos); this.body.quaternion.copy(B.quat); this.body.scale.setScalar(S);
    this.head.rotation.set(0, headYaw, 0);
    this.body.updateMatrixWorld(true);
    const M = this.body.matrixWorld, up = new THREE.Vector3(0, 1, 0).applyQuaternion(B.quat);
    const bodyAtS = (tt) => { const b = bodyAt(tt); return { pos: b.pos, quat: b.quat.clone() }; };
    for (const L of this.legs) {
      const hip = L.coxa.clone().applyMatrix4(M);
      const restS = L.rest.clone().multiplyScalar(S);
      const foot = footAt(t, period, L.ph, 0.55, restS, bodyAtS, project, 0.12 * S);
      const side = new THREE.Vector3(0, 0, L.s).applyQuaternion(B.quat);
      const pole = up.clone().multiplyScalar(1.4).add(side);
      // tarsus: last short segment lies along the surface toward the outside
      const tarDir = foot.clone().sub(hip); tarDir.addScaledVector(up, -tarDir.dot(up)).normalize();
      const ankle = foot.clone().addScaledVector(tarDir, -0.1 * S).addScaledVector(up, 0.03 * S);
      const knee = ik2(hip, ankle, L.l1 * S, L.l2 * S, pole);
      poseRod(L.fem, hip, knee); poseRod(L.tib, knee, ankle); poseRod(L.tar, ankle, foot);
      L.fem.scale.x = L.fem.scale.z = S; L.tib.scale.x = L.tib.scale.z = S; L.tar.scale.x = L.tar.scale.z = S;
      L.kn.position.copy(knee); L.kn.scale.setScalar(S); L.an.position.copy(ankle); L.an.scale.setScalar(S);
    }
    // antennae: two segments, sweeping gently (they feel the way ahead)
    this.head.updateMatrixWorld(true);
    const HM = this.head.matrixWorld;
    for (const A of this.ant) {
      const w = antennaWave * Math.sin(t * Math.PI * 0.5 + A.s) * 0.12;
      const b0 = new THREE.Vector3(0.11, 0.03, A.s * 0.07).applyMatrix4(HM);
      const b1 = new THREE.Vector3(0.24, 0.08 + w * 0.3, A.s * (0.15 + w)).applyMatrix4(HM);
      const b2 = new THREE.Vector3(0.36, 0.07 + w * 0.5, A.s * (0.2 + w * 1.5)).applyMatrix4(HM);
      poseRod(A.a, b0, b1); poseRod(A.b, b1, b2); A.a.scale.x = A.a.scale.z = S; A.b.scale.x = A.b.scale.z = S;
    }
  }
}
