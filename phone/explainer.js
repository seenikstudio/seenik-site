/* The Demo Reel Explainer: 8 slides, 8 counts each, on Almost Human (100 BPM). Ported from js/demo-reel.js: the picture cuts in on count 2, the dome tilts and comes back flat,
   the picture leaves on count 8. On the sun the flat ceiling comes down; the flyover grows out of the circle until it fills the phone. */
(() => {
  const P = Phone, T = THREE, S = DATA.explainer, view = document.getElementById('explainer'), au = document.getElementById('music');
  const e_ = P.ease, CT = .6, CARD = 8, LOOP = S.length * CARD, TRK = 153.6, SIDE = 393, RAD = SIDE / 2 / 1.12; let CY = 254;   /* the middle of the circle */
  view.innerHTML = `<div class="fly"><div class="lens"><div class="land"><img src="i/squamish_fly_wide_still2.jpg" alt=""><video data-m="/mirror-preview/demo-reel/squamish_fly_wide_still2.mp4" muted playsinline preload="none"></video><i></i></div></div><div class="wipe"></div></div><div class="fit"><canvas style="left:0;width:${SIDE}px;height:${SIDE}px"></canvas>${S.map((o, i) => `<div class="lft words8"><small class="k">${o.k}</small><h2>${o.t}</h2><p>${o.p}</p></div>`).join('')}<div class="mid" style="bottom:20px">${P.dots(8)}</div></div>`;
  view.appendChild(P.header(() => P.back(() => P.go('home', true))));
  const cv = view.querySelector('canvas'), fly = view.querySelector('.fly'), lens = fly.querySelector('.lens'), land = lens.firstChild, wipe = fly.querySelector('.wipe'), [fimg, fvid] = land.children, words = [...view.querySelectorAll('.words8')];
  let shows = [], rd, sc, cam, U, US, UG, tex, whale, wt, live = false, run = false, G0 = 0, a0 = null, lc0 = -1, cur = -1;

  const build = () => { if (rd) return; rd = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); sc = new T.Scene(); cam = new T.PerspectiveCamera(30, 1, .1, 50); const ld = new T.TextureLoader(), fine = t => { t.anisotropy = 8; t.minFilter = T.LinearMipmapLinearFilter; return t; };
    tex = S.map(o => o.fly ? null : fine(ld.load(`i/${o.img}.jpg`))); whale = P.el('<video class="hid" muted playsinline preload="auto"></video>'); whale.muted = true; view.appendChild(whale); P.source(whale, '/mirror-preview/demo-reel/ex5_whale.mp4'); wt = fine(new T.Texture(whale));
    const NG = 96, pos = [], idx = []; for (let j = 0; j <= NG; j++) for (let i = 0; i <= NG; i++) pos.push(i / NG * 2 - 1, j / NG * 2 - 1, 0); for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) { const a = j * (NG + 1) + i, b = a + 1, c = a + NG + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    U = { tB: { value: tex[0] }, b: { value: 0 }, ra: { value: 1 }, low: { value: 0 }, sr: { value: 1 } };
    const m = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide, transparent: true, depthWrite: false,
      vertexShader: 'uniform float low, sr; varying vec2 vU; void main(){ vec2 a = position.xy; vec2 dc = vec2(a.x*sqrt(1.0-a.y*a.y*.5), a.y*sqrt(1.0-a.x*a.x*.5)); float r = min(1.0, length(dc)), th = r*1.5707963, ph = atan(dc.y, dc.x); vU = .5 + dc*.5; vec3 Q = vec3(sin(th)*cos(ph), cos(th), sin(th)*sin(ph)); float te = sr*1.5707963; if (low > .5) Q = vec3(dc.x*sin(te), cos(te), dc.y*sin(te)); gl_Position = projectionMatrix * modelViewMatrix * vec4(Q, 1.0); }',
      fragmentShader: 'uniform sampler2D tB; uniform float b, low; varying vec2 vU; void main(){ float ed = low > .5 ? 1.0 - smoothstep(.482, .5, length(vU - .5)) : 1.0; gl_FragColor = vec4(texture2D(tB, vU).rgb * b * ed, b * ed); }' })); m.frustumCulled = false; sc.add(m);
    /* the glowing blue outline */
    UG = { ra: U.ra }; const N = 720, p = [], ix = []; for (let i = 0; i <= N; i++) { const f = i / N * Math.PI * 2; p.push(f, -1, 0, f, 1, 0); if (i < N) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(p, 3)); rg.setIndex(ix);
    [[.0035, 1, '.61, .77, 1.0', false], [.012, .35, '.37, .6, 1.0', true], [.028, .14, '.37, .6, 1.0', true]].forEach(([hw, a, col, soft]) => { const r = new T.Mesh(rg, new T.ShaderMaterial({ uniforms: UG, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      vertexShader: `varying float vS; void main(){ vS = position.y; vec2 Q = vec2(cos(position.x), sin(position.x)) * (1.0 + vS * ${hw.toFixed(4)}); gl_Position = projectionMatrix * modelViewMatrix * vec4(Q.x, 0.0, Q.y, 1.0); }`, fragmentShader: `uniform float ra; varying float vS; void main(){ float g = ${soft ? 'exp(-vS*vS*3.0)' : '1.0'}; gl_FragColor = vec4(vec3(${col}) * g * ${a.toFixed(3)} * ra, 1.0); }` })); r.renderOrder = 3; r.frustumCulled = false; sc.add(r); });
    US = { a: { value: 0 } }; const wall = new T.Mesh(new T.SphereGeometry(1, 96, 48, 0, Math.PI * 2, 0, Math.PI / 2), new T.ShaderMaterial({ uniforms: US, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, side: T.FrontSide,
      vertexShader: 'varying vec3 vN, vV; void main(){ vec4 q = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * position); vV = normalize(-q.xyz); gl_Position = projectionMatrix * q; }', fragmentShader: 'uniform float a; varying vec3 vN, vV; void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vec3(.37, .6, 1.0) * (pow(f, 5.0) * .75 + .035) * a, 1.0); }' })); wall.renderOrder = 1; sc.add(wall); size(); };
  const size = () => { CY = 58 + 197 + P.clamp((P.H - 690) / 3, -6, 60); cv.style.top = CY - SIDE / 2 + 'px'; words.forEach(w => { w.style.top = CY + RAD + Math.min(40, (P.H - CY - RAD - 190) / 2 + 6) + 'px'; }); if (rd) { const n = Math.round(SIDE * P.S * Math.min(3, devicePixelRatio || 1)); rd.setPixelRatio(1); rd.setSize(n, n, false); }
    const h = P.H, w = h * 1920 / 874, W = Math.max(w, P.W); [fimg, fvid].forEach(e => Object.assign(e.style, { height: W * 874 / 1920 + 'px', width: W + 'px', left: P.W / 2 - W * .5 - (W - P.W) * .02 + 'px', top: '0px' }));
    /* The circle that opens over the mountain (count 2 to 6) and the black that closes it (count 8) are prepared animations on the graphics chip, so nothing is drawn anew while the film runs:
       a round lens grows, the land inside is scaled against it and so stands still (as on the computer website, squamish-even-dec25) */
    const cx = P.W / 2, far = Math.hypot(cx, Math.max(CY, h - CY)), s0 = RAD / far, N = 96, K = [...Array(N + 1)].map((_, i) => { const s = s0 + (1 - s0) * e_(i / N); return [i / N * 4 / 7, s]; }); K.push([1, 1]);
    Object.assign(lens.style, { left: cx - far + 'px', top: CY - far + 'px', width: 2 * far + 'px', height: 2 * far + 'px' }); Object.assign(land.style, { left: far - cx + 'px', top: far - CY + 'px', width: P.W + 'px', height: h + 'px', transformOrigin: `${cx}px ${CY}px` });
    Object.assign(wipe.style, { left: -.01 * P.W + 'px', top: -.01 * h + 'px', width: 1.02 * P.W + 'px', height: 1.02 * h + 'px' });
    shows.forEach(a => a.cancel()); const o = { duration: 7 * CT * 1000, fill: 'both' };
    shows = [lens.animate(K.map(([t, s]) => ({ offset: t, transform: `scale(${s})` })), o), land.animate(K.map(([t, s]) => ({ offset: t, transform: `scale(${1 / s})` })), o),
      wipe.animate([{ offset: 0, transform: 'scale(0)' }, ...[...Array(25)].map((_, i) => ({ offset: (6 + i / 24) / 7, transform: `scale(${e_(i / 24)})` }))], o)]; shows.forEach(a => a.pause()); };
  /* the three run by themselves and are only put right when they are clearly off the music */
  const show = lc => { const at = (lc - 1) * CT * 1000, off = Math.abs(shows[0].currentTime - at) > 120; shows.forEach(a => { if (run && at < 7 * CT * 1000 - 30) { if (off || a.playState !== 'running') { a.currentTime = at; a.play(); } } else { if (a.playState === 'running') a.pause(); a.currentTime = at; } }); };
  P.resized.push(size);

  const clock = () => { if (!run) return G0; if (au.paused || au.readyState < 2) return G0; const n = performance.now() / 1000, c = au.currentTime; if (c !== lc0) { lc0 = c; if (a0 == null || Math.abs(n - a0 - c) > .15) a0 = n - c; else a0 += (n - c - a0) * .08; } G0 = Math.max(0, n - a0) / CT; return G0; };
  const seek = g => { G0 = g; a0 = null; lc0 = -1; au.currentTime = (g * CT) % TRK; };
  /* the mountain's film runs from count 1, unseen; on count 2 its picture is there at once, already moving, at its final size and place (Sandy, Dec 26: only the circle opens) */
  const film = (v, lc) => { const c0 = v === fvid ? 0 : 1, on = lc != null && lc >= c0, at = on ? Math.min((lc - c0) * CT, (v.duration || 9) - .05) : 0; if (!on) { if (!v.paused) v.pause(); if (v.currentTime && !v.seeking) v.currentTime = 0; return false; } if (v.readyState < 2) return false; if (!v.seeking && Math.abs(v.currentTime - at) > (v === fvid && run ? .8 : .2)) v.currentTime = at; if (run && at < v.duration - .06) { if (v.paused) v.play().catch(() => {}); } else if (!v.paused) v.pause(); return true; };
  const TILT = 45 * Math.PI / 180, LOW = 62 * Math.PI / 180, SUN0 = .56;
  const draw = () => { const g = clock(), gl = g % LOOP, ci = Math.floor(gl / CARD), lc = gl - ci * CARD, o = S[ci];
    if (ci !== cur) { cur = ci; words.forEach((w, i) => w.classList.toggle('on', i === ci)); P.mark(view, ci); }
    /* the flyover: the footage already lies in its place; the circle grows and shows it, count 2 to count 6; count 8 wipes it out from the centre */
    const flying = !!o.fly && lc >= 1; if (o.fly || !fvid.paused || fvid.currentTime) fvid.style.opacity = film(fvid, o.fly ? lc : null) ? 1 : 0;
    fly.style.visibility = flying ? 'visible' : 'hidden'; cv.style.visibility = flying ? 'hidden' : '';
    if (flying) show(lc);
    const swim = film(whale, o.film ? lc : null); if (swim) wt.needsUpdate = true; if (tex[ci]) U.tB.value = swim ? wt : tex[ci];
    const e = o.fly ? 0 : o.low ? LOW * (e_((lc - 2) / 1.5) - e_(lc - 6)) : TILT * (e_((lc - 2) / 1.5) - e_((lc - 4) / 1.5)), la = lc - 1;
    U.low.value = o.low ? 1 : 0; U.sr.value = SUN0 + (1 - SUN0) * e_((lc - 2.5) / 3); US.a.value = o.low && lc < 7 ? e / LOW : 0;
    U.b.value = o.fly || la < 0 ? 0 : e_(la / .12) * (1 - e_((lc - 7) / .12)); U.ra.value = flying ? 0 : ci === 0 && g >= LOOP ? e_(lc) : 1;
    const a = Math.PI / 2 - e, ty = .5, Dd = 1.12 / Math.tan(15 * Math.PI / 180) + ty; cam.position.set(0, ty - Dd * Math.sin(a), Dd * Math.cos(a)); cam.up.set(0, Math.cos(a), Math.sin(a)); cam.lookAt(0, ty, 0); if (!flying) rd.render(sc, cam); };
  const loop = () => { if (!live) return; requestAnimationFrame(loop); draw(); };

  au.addEventListener('pause', () => { if (P.view === 'explainer') { run = false; whale && whale.pause(); fvid.pause(); } });
  const resume = () => { run = true; a0 = null; lc0 = -1; P.play(au); }, pause = () => { clock(); run = false; au.pause(); };
  let sx = null, moved = false; view.addEventListener('touchstart', e => { sx = e.touches[0].clientX; moved = false; }, { passive: true });
  view.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) < 40) return; moved = true; const i = Math.floor(G0 % LOOP / CARD); seek(((i + (dx < 0 ? 1 : -1) + 8) % 8) * CARD + (run ? 0 : 1.2)); });
  view.addEventListener('click', e => { if (e.target.closest('header') || moved) { moved = false; return; } if (run) pause(); else resume(); });
  P.openExplainer = () => { build(); P.source(fvid, fvid.dataset.m); fvid.preload = 'auto'; seek(0); cur = -1; resume(); P.go('explainer'); };
  P.enter.explainer = () => { live = true; requestAnimationFrame(loop); };
  P.leave.explainer = () => { live = false; clock(); run = false; P.fade(au); whale.pause(); fvid.pause(); };
  P.explainer = { seek, pause, draw };
})();
