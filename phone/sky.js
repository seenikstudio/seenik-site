/* The website's own stars (js/space.js: the same stars, sizes, colours, drift and phone settings), behind the two long pages and the story; behind the chapters and the explainer it is plain black (Sandy, Dec 25: "those little fake stars just look like noise").
   They only drift: no twinkle, and they glide to a stop while a film with sound plays (Sandy likes them moving, never flickering).
   Only the stars: the coloured gas is left out so the pages stay black. */
(() => {
  const P = Phone, T = THREE, cv = document.getElementById('sky'); let R; try { R = new T.WebGLRenderer({ canvas: cv, antialias: false, alpha: false }); } catch (e) { return; }
  const L = 380, SPEED = 1.7, SCALE = 1.25, dpr = Math.min(2, devicePixelRatio || 1); R.setPixelRatio(dpr); R.setClearColor(0, 1);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .5, 3000), U = { uTime: { value: 0 }, uTravel: { value: 0 }, uPx: { value: 500 }, uMin: { value: 1.6 * dpr } };
  const vert = `precision highp float; attribute vec3 color; attribute float size, phase; uniform float uTime, uTravel, uPx, uL, uFar, uMin; varying vec3 vCol; varying float vA;
    void main(){ vec3 p = position; float fade = 1.0; if (uFar < .5) { p.z = mod(p.z + uTravel, uL) - uL * .85; fade = smoothstep(-uL * .85, -uL * .6, p.z); }
      vec4 mv = modelViewMatrix * vec4(p, 1.0); float dist = max(-mv.z, .1), px = size * uPx / dist, b = 1.0;
      if (px < uMin) { b = (px * px) / (uMin * uMin); px = uMin; } gl_PointSize = min(px * 2.6, 64.0 * uMin / 1.6);
      vA = b * fade * smoothstep(.5, 4.0, dist); vCol = color; gl_Position = projectionMatrix * mv; }`;
  const frag = `precision highp float; varying vec3 vCol; varying float vA; void main(){ vec2 d = gl_PointCoord - .5; float r2 = dot(d, d) * 4.0 * 6.76, core = exp(-r2 * 1.6), glow = exp(-r2 * .25) * .16, a = (core + glow * smoothstep(1.0, .55, length(d) * 2.0)) * vA; if (a < .003) discard; gl_FragColor = vec4(vCol * a + vec3(core * core * .25 * vA), 1.0); }`;
  const COL = [[.62, .74, 1], [.75, .84, 1], [.9, .94, 1], [1, 1, 1], [1, .95, .86], [1, .86, .66], [1, .72, .5]], W = [.1, .16, .2, .2, .16, .12, .06], pick = () => { let r = Math.random(); for (let i = 0; i < 7; i++) { r -= W[i]; if (r <= 0) return COL[i]; } return COL[3]; }, rnd = Math.random;
  const add = (N, far, one) => { const a = { position: [], color: [], size: [], phase: [] }; for (let i = 0; i < N; i++) { const s = one(), c = pick(); a.position.push(...s.p); a.color.push(...c.map(x => x * s.b)); a.size.push(s.s); a.phase.push(rnd()); }
    const g = new T.BufferGeometry(); Object.entries(a).forEach(([k, v]) => g.setAttribute(k, new T.Float32BufferAttribute(v, v.length / N)));
    const o = new T.Points(g, new T.ShaderMaterial({ uniforms: { ...U, uL: { value: L }, uFar: { value: far } }, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending })); o.frustumCulled = false; scene.add(o); return o; };
  add(6500, 0, () => { let x, y; do { x = (rnd() * 2 - 1) * 170; y = (rnd() * 2 - 1) * 120; } while (Math.hypot(x, y * 1.4) < 7); return { p: [x, y, rnd() * L], b: .35 + rnd() ** 3 * 1.3, s: (.05 + rnd() ** 4 * .32 + (rnd() < .025 ? .35 + rnd() * .4 : 0)) * SCALE }; });
  const deep = add(1500, 1, () => { const u = rnd() * 2 - 1, a = rnd() * 6.2832, s = Math.sqrt(1 - u * u), r = 1400; return { p: [Math.cos(a) * s * r, u * r * .8, -Math.abs(Math.sin(a) * s * r) - 200], b: .25 + rnd() ** 4 * .9, s: .4 + rnd() * 1.2 }; });
  let sized = true; P.resized.push(() => { sized = true; R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); U.uPx.value = innerHeight * dpr * .5 / Math.tan(Math.PI / 6); });
  let last = 0, travel = 0, t = 0, pace = 1, lit = 0; const frame = now => { requestAnimationFrame(frame); if (now - last < 30) return; if (P.view !== 'chapters' && P.view !== 'explainer' && P.view !== 'artist') lit = now; else if (now - lit > 600) return; const real = Math.min(.05, (now - last) / 1000), to = P.still() ? 0 : 1; last = now; if (!to && pace < .004) { pace = 0; if (!sized) return; } sized = false;
    pace += (to - pace) * Math.min(1, real * 2.2); const dt = real * pace; t += dt; travel = (travel + dt * SPEED) % L; U.uTime.value = t; U.uTravel.value = travel;
    const sx = Math.sin(t * .031) * 3, sy = Math.cos(t * .023) * 2; cam.position.set(sx, sy, 0); cam.lookAt(sx * .35 + Math.sin(t * .017) * 6, sy * .35 + Math.cos(t * .013) * 3, -100); deep.position.copy(cam.position); R.render(scene, cam); };
  requestAnimationFrame(frame);
})();
