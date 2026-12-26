// ===== The Mirror: the eye in 3D (space preview) =====
// Sandy's eye picture is taken apart into layers that sit at different depths and is put back together live:
//   far     the nebula above the horizon: its brighter wisps sit nearer than the dark gas, and it swirls very slowly
//   middle  the iris below: a bowl, the pupil deepest, the fibres rising toward the rim, catching light as you move
//   glass   a glass sphere over the centre: it bends what is behind it, carries a soft reflection of light and a cool rim
//   near    the fine traced rings, lifted off the picture, float in front and turn slowly round the eye
//   dust    a few hundred motes of star dust drift through the space in front of and behind the eye
// With no mouse the whole thing sways on its own, so it always reads as 3D. Outside the outer ring the black melts into space.
(function () {
  /* the still picture has its own words in it, so it never shows together with the live eye: it is only the stand-in if the live eye can't draw */
  let ok = false, checked = 0, failed = false, host = null;
  /* Dec 26 (Sandy: "I saw only the words"): everything on The Mirror comes in at the same time as the eye, never before it (mirror.css, .eye-in) */
  const together = () => { const s = document.querySelector('#section-view .mir-stage'); if (s) s.classList.add('eye-in'); };
  const standIn = () => { failed = true; document.body.classList.add('eye-still'); together(); };
  window.MirrorEye = { warm: () => Promise.resolve(), ready: () => failed || (ok && host === document.querySelector('#section-view .mir-hero .mir-par')) };
  /* on the Mirror the eye is what you see first, so the page's clips start loading right after its pictures (5 s at most) */
  MirrorEye.first = f => Promise.race([MirrorEye.warm(), new Promise(r => setTimeout(r, 5000))]).then(f);
  const ED = window.EYE_DATA; if (!ED || !window.THREE || !ED.base || !ED.lines) { standIn(); return; }
  const PHONE = innerWidth <= 760;
  let R = null, imgs = null, U = null, scene, cam, cv, dust;
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth * 2 - 1; mouse.ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  addEventListener('deviceorientation', e => { if (e.gamma == null) return; mouse.tx = Math.max(-1, Math.min(1, e.gamma / 30)); mouse.ty = Math.max(-1, Math.min(1, (e.beta - 45) / 30)); }, { passive: true });
  const load = src => new Promise((r, no) => { const i = new Image(); i.onload = () => r(i); i.onerror = no; i.src = src; });
  let asked = null; const fetchEye = () => asked || (asked = Promise.all([load(ED.base), load(ED.lines)]).then(a => { imgs = a; }, standIn));
  MirrorEye.warm = fetchEye;   // its pictures ahead of time
  /* on every other page they come in quietly once that page is up, so the eye is there when The Mirror is opened */
  Site.later(() => { const go = () => setTimeout(fetchEye, 600); if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true }); });

  const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const FRAG = `
    precision highp float;
    uniform sampler2D base, lines; uniform float uTime, uB; uniform vec2 uM;
    varying vec2 vUv;
    const vec2 PX = vec2(2400.0, 1950.0);
    const vec2 C = vec2(1200.0, 975.0);          // centre of the rings
    const float HZ = 966.0;                       // the horizon line
    const float R_DOME = 588.0, R_IRIS = 455.0, R_OUT = 772.0;
    vec2 toUv(vec2 p){ return p / PX; }           // picture pixels (y down) -> texture coords
    vec3 S(sampler2D t, vec2 p, float b){ return texture2D(t, toUv(p), b).rgb; }
    float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
    float sq(float x){ return x * x; }
    vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
    void main(){
      vec2 p = vec2(vUv.x, 1.0 - vUv.y) * PX;     // this pixel, in picture coordinates
      p = C + (p - C) / (1.0 + 0.018 * uB);          // the whole eye drifts gently toward you and back
      vec2 d = p - C; float r = length(d);
      vec2 m = uM;                                 // where we are looking from (mouse + gentle sway), -1..1
      vec2 par = vec2(m.x, m.y) * 70.0;            // how far, in picture pixels, the nearest layer slides
      float above = 1.0 - smoothstep(HZ - 3.0, HZ + 3.0, p.y);

      // --- glass sphere: bends the light passing through it, a little more toward its rim
      float q = clamp(r / R_DOME, 0.0, 1.0), inDome = 1.0 - smoothstep(0.985, 1.0, r / R_DOME);
      float bulge = sqrt(max(0.0, 1.0 - q * q));
      vec2 refr = inDome * (-d * 0.045 * (1.0 - bulge) - par * 0.25 * bulge);

      // --- far: the nebula, sliding opposite to the near layers; brighter wisps sit nearer; a slow swirl
      float t = uTime;
      // the gas flows: a slow vortex (two crossfading turns so it never smears) plus curling drift
      float T1 = fract(t * 0.035), T2 = fract(t * 0.035 + 0.5), wv = 1.0 - abs(T1 * 2.0 - 1.0);
      float vf = exp(-r / 520.0);
      vec2 f1 = rot(d, -(T1 - 0.5) * 0.42 * vf), f2 = rot(d, -(T2 - 0.5) * 0.42 * vf);
      vec2 curl = vec2(vn(p / 160.0 + vec2(t * 0.06, 0.0)), vn(p / 160.0 + vec2(0.0, t * 0.05) + 7.3)) - 0.5;
      vec2 zf = -d * 0.03 * uB;                       // the far nebula moves less than the eye as you drift in: depth
      vec2 pn = C + f1 + curl * 30.0 + refr - par * 0.55 + zf;
      vec2 pn2 = C + f2 + curl * 30.0 + refr - par * 0.55 + zf;
      float lumN = dot(S(base, pn, 1.5), vec3(0.33));
      pn += par * 0.35 * lumN; pn2 += par * 0.35 * lumN;   // wisps lift toward the viewer
      vec3 neb = mix(S(base, pn2, 0.0), S(base, pn, 0.0), wv);
      neb *= 1.0 + 0.35 * (vn(p / 90.0 + vec2(t * 0.12, -t * 0.08)) - 0.5);   // light breathing through the gas

      // --- middle: the iris, a bowl (pupil deepest), fibres catching light as the view moves
      float qi = clamp(r / R_IRIS, 0.0, 1.0);
      float bowl = mix(-0.5, 0.25, smoothstep(0.15, 1.0, qi));
      vec2 pi = p + refr + par * bowl * (1.0 - smoothstep(0.95, 1.25, qi));
      float breathe = 1.0 + 0.06 * sin(t * 0.55) * (1.0 - smoothstep(0.2, 0.45, qi));
      pi = C + (pi - C) / breathe;
      vec3 iris = S(base, pi, 0.0);
      float ang = atan(d.y, d.x);
      float fib = vn(vec2(ang * 40.0 + t * 0.4, qi * 6.0 - t * 0.3));
      float lit = dot(normalize(vec2(cos(ang), sin(ang))), normalize(vec2(-m.x, m.y) + 1e-4));
      iris *= 1.0 + (0.3 * lit * smoothstep(0.3, 0.9, qi) + 0.22 * (fib - 0.5)) * (1.0 - above) * (1.0 - smoothstep(1.0, 1.15, qi));

      vec3 col = mix(iris, neb, above);
      // the space just outside the iris and dome (halo, rainbow, black) sits on the far layer too
      float outer = smoothstep(R_DOME * 0.98, R_DOME * 1.05, r);
      col = mix(col, S(base, p - par * 0.35, 0.0), outer * (1.0 - above));

      // --- glass: soft reflection of a window of light that slides as you move, and a cool rim
      vec2 hl = vec2(-0.32 - m.x * 0.22, -0.38 - m.y * 0.18) * R_DOME;
      float spec = exp(-dot((d - hl) / vec2(150.0, 95.0), (d - hl) / vec2(150.0, 95.0)));
      float sk = (length(d - vec2(40.0, 30.0) + par * 2.0) - R_DOME * 0.86) / 7.0; float streak = exp(-sk * sk) * smoothstep(0.15, -0.6, (d.x + d.y) / r);
      float rim = smoothstep(0.86, 0.995, q) * inDome;
      col += inDome * (vec3(0.92, 0.95, 1.0) * spec * 0.22 + vec3(0.8, 0.88, 1.0) * streak * 0.0) + vec3(0.55, 0.65, 1.0) * rim * 0.14;

      // --- a breath of bloom: bright parts glow softly
      col += S(base, p, 4.0) * 0.11;

      // --- the schematic: the geometry the eye and the nebula are built from, drawn in light ON the picture (locked to it, never sliding)
      // all of it sits at the depth of the glass dome, so it moves only as the eye itself moves
      vec2 ds = d + par * 0.25 * bulge;  float rs = length(ds);  float as = atan(ds.y, ds.x);
      const float TAU6 = 6.2831853;
      float scl = 1.8;                                   // picture pixels per screen pixel, roughly: keeps lines hairline-fine
      float sch = 0.0, hot = 0.0;
      // 1) the traced rings of the picture: light runs round them like comets, each ring at its own pace and direction.
      //    a bright white-gold head, a long cool-blue tail, and a soft bloom of light around the head
      float la = texture2D(lines, toUv(C + ds)).r;
      float laSoft = texture2D(lines, toUv(C + ds), 3.5).r;
      float rk = floor(rs / 14.0);
      float dir = mod(rk, 2.0) * 2.0 - 1.0, spd = (0.11 + 0.05 * mod(rk, 3.0)) * 0.5;   /* Dec 19 (Sandy): 50% slower */
      float ph = fract((as / TAU6) * dir - t * spd + rk * 0.37);
      float ph2 = fract(ph + 0.5);
      float head = exp(-ph * 60.0) + exp(-ph2 * 60.0) * 0.7;
      float tail = exp(-ph * 4.5) + exp(-ph2 * 4.5) * 0.7;
      float quiet = 1.0 - 0.6 * (1.0 - smoothstep(60.0, 140.0, abs(p.y - (HZ + 40.0))));   // softer behind the words
      sch += la * (0.42 + 0.12 * sin(t * 0.6 + rk)) * quiet;
      vec3 cometCol = la * tail * vec3(0.55, 0.75, 1.0) * 0.9 + (la + laSoft * 2.5) * head * vec3(1.0, 0.93, 0.78) * 1.6;
      // 4) the measure: fine degree marks round the outer ring, a longer mark every 30 deg; they light up as a sweep passes
      float deg = as / TAU6 * 360.0, fm = abs(fract(deg / 5.0 + 0.5) - 0.5) * 5.0, major = step(abs(fract(deg / 30.0 + 0.5) - 0.5) * 30.0, 0.4);
      float tickLen = mix(10.0, 24.0, major), inTick = step(R_OUT - 6.0 - tickLen, rs) * step(rs, R_OUT - 6.0);
      float tick = exp(-sq(fm * 0.0175 * rs / (0.9 * scl))) * inTick;
      float sweep = exp(-fract((as / TAU6) - t * 0.025) * 6.0);
      sch += tick * (0.35 + 0.65 * sweep);  hot += tick * sweep * 0.8;
      float ring = clamp(sch, 0.0, 1.0);
      col = col * (1.0 - ring * 0.25) + vec3(0.80, 0.88, 1.0) * ring * 0.85 + vec3(1.0, 0.95, 0.85) * clamp(hot, 0.0, 2.0) * 0.5 + cometCol * quiet;

      float still = 0.0;   // the words are no longer in the picture: they are live type above it

      // --- black melts into space outside the outer ring; inside, the picture stays (its darkest parts let space shimmer through)
      float lum = max(col.r, max(col.g, col.b));
      float a = smoothstep(0.03, 0.2, lum);
      float rr = r / R_OUT;
      a *= 1.0 - smoothstep(1.02, 1.2, rr);
      a = max(a, (1.0 - smoothstep(0.985, 1.03, rr)) * mix(0.62, 1.0, smoothstep(0.02, 0.18, lum)));
      a = max(a, max(still, ring));
      gl_FragColor = vec4(col * a, a);
    }`;

  function makeDust() {
    const N = PHONE ? 500 : 1400, pos = new Float32Array(N * 3), sz = new Float32Array(N), ph = new Float32Array(N);
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() * 2 - 1) * 1.9; pos[i * 3 + 1] = (Math.random() * 2 - 1) * 1.5; pos[i * 3 + 2] = Math.random() * 2.6 - 1.6; sz[i] = 0.4 + Math.pow(Math.random(), 3) * 2.2; ph[i] = Math.random(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('size', new THREE.BufferAttribute(sz, 1)); g.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
    dust = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uPx: { value: 1 } },
      vertexShader: `attribute float size; attribute float phase; uniform float uTime, uPx; varying float vA;
        void main(){ vec3 p = position; p.z = mod(position.z + uTime * 0.12 * (0.6 + phase) + 1.6, 3.0) - 1.6; p.x += sin(uTime * 0.05 + phase * 20.0) * 0.06;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; float dist = -mv.z;
          gl_PointSize = size * uPx / dist; vec2 sp = gl_Position.xy / gl_Position.w;
          vA = (0.55 + 0.4 * sin(uTime * 0.9 + phase * 30.0)) * (1.0 - smoothstep(0.55, 0.95, length(sp))) * smoothstep(0.8, 1.6, dist); }`,
      fragmentShader: `varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float a = exp(-dot(d, d) * 18.0) * vA; if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.85, 0.9, 1.0) * a, a); }`,
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    dust.frustumCulled = false; dust.renderOrder = 2; scene.add(dust);
  }

  function setup(h) {
    host = h; setTimeout(together, 8000);   /* a computer that can't draw it is not kept waiting */
    if (!R) {
      cv = document.createElement('canvas'); cv.className = 'eye-live';
      cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
      R = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true });
      R.setPixelRatio(Math.min(devicePixelRatio, PHONE ? 1.5 : 2)); R.setClearColor(0x000000, 0);
      const T = (im, mip) => { const t = new THREE.Texture(im); t.needsUpdate = true; t.flipY = false; t.magFilter = THREE.LinearFilter;
        t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = !!mip; return t; };
      U = { base: { value: T(imgs[0], true) }, lines: { value: T(imgs[1], true) }, uTime: { value: 0 }, uM: { value: new THREE.Vector2() }, uB: { value: 0 } };
      scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(40, 1600 / 1300, 0.01, 50); cam.position.set(0, 0, 3.2);
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false }));
      quad.frustumCulled = false; quad.renderOrder = -1; scene.add(quad);
      makeDust();
    }
    cv.style.transition = 'none'; cv.style.opacity = '0'; h.appendChild(cv); ok = false; checked = 0;
  }
  let t0 = performance.now(), last = t0; window.__eyeT0 = t0;   /* Nov 1: the eye's clock, for its sound */
  (function tick(now) {
    if (failed) return; requestAnimationFrame(tick);
    const h = document.querySelector('#section-view.on .mir-hero .mir-par');
    if (!h) { if (host && !document.body.contains(host)) host = null; return; }
    if (!imgs) { fetchEye(); return; }
    if (h !== host) { try { setup(h); } catch (e) { standIn(); return; } }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const w = host.clientWidth, hh = host.clientHeight; if (!w || !hh) return;
    const pr = R.getPixelRatio();
    if (cv.width !== Math.round(w * pr) || cv.height !== Math.round(hh * pr)) { R.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); dust.material.uniforms.uPx.value = hh * pr * 0.0045; }
    mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 1.6); mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 1.6);
    const t = (now - t0) / 1000;
    const mx = 0.0, my = 0.0;   // nothing slides sideways: depth comes only from the slow drift toward you and back   // no side-to-side sway on its own: only the mouse leans it, a little
    U.uTime.value = t; U.uM.value.set(mx, my); window.__eyeView = [mx, my];
    cam.position.set(mx * 0.08, -my * 0.06, 3.2); cam.lookAt(0, 0, 0); U.uB.value = Math.sin(t * 0.25);
    R.render(scene, cam);
    // the eye is shown once it really draws: with the page's own fade, or gently by itself when the page is already up
    if (!ok && checked < 40) { checked++; const gl = R.getContext(), px = new Uint8Array(4);
      gl.readPixels(Math.floor(cv.width / 2), Math.floor(cv.height * 0.35), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (px[3] > 20) { ok = true; together(); cv.style.opacity = '1'; }
      else if (checked === 40) { cv.style.display = 'none'; standIn(); } }
  })(performance.now());
})();
