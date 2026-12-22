(function galaxy3D() {   /* Oct 27: the galaxy as a glowing disc deep in space: black becomes see-through, near stars pass in front, the view turns with the mouse / phone tilt and shifts as you scroll */
  if (!window.THREE) return;
  const PH = innerWidth <= 760, m = { x: 0, y: 0, tx: 0, ty: 0, used: 0 };
  addEventListener('pointermove', e => { m.tx = e.clientX / innerWidth * 2 - 1; m.ty = e.clientY / innerHeight * 2 - 1; m.used = performance.now(); }, { passive: true });
  addEventListener('deviceorientation', e => { if (e.gamma == null) return; m.tx = Math.max(-1, Math.min(1, e.gamma / 30)); m.ty = Math.max(-1, Math.min(1, (e.beta - 45) / 30)); m.used = performance.now(); }, { passive: true });
  let host = null, R, sc, cam, gal, stars, U, vid, cv;
  const build = h => {
    vid = h.querySelector('video.gx-src'); if (!vid) { host = h; return; }
    if (PH && vid.dataset.ph && !vid.dataset.swapped) { vid.dataset.swapped = 1; vid.src = vid.dataset.ph; vid.play().catch(() => {}); }
    if (vid.readyState < 2) return;   // wait for the first frame
    try { const t = document.createElement('canvas'); t.width = t.height = 2; const g2 = t.getContext('2d'); g2.drawImage(vid, 0, 0, 2, 2); g2.getImageData(0, 0, 1, 1); } catch (e) { host = h; return; }   /* opened from the Mac's files: the plain video floats instead (black blended away) */
    host = h;
    if (PH && vid.dataset.ph && !vid.dataset.swapped) { vid.dataset.swapped = 1; vid.src = vid.dataset.ph; vid.play().catch(() => {}); }
    try { R = new THREE.WebGLRenderer({ alpha: true, premultipliedAlpha: true, antialias: true }); } catch (e) { R = null; return; }
    R.setPixelRatio(Math.min(PH ? 3 : 2, devicePixelRatio)); R.setClearColor(0x000000, 0);
    cv = R.domElement; cv.className = 'gx-3d'; h.appendChild(cv);
    sc = new THREE.Scene(); cam = new THREE.PerspectiveCamera(34, 16 / 9 * (100 / 124), .05, 50); cam.position.set(0, 0, 3.2);
    const tex = new THREE.VideoTexture(vid); tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
    U = { tex: { value: tex } };
    const ph = 2 * 3.2 * Math.tan(17 * Math.PI / 180) * .86, pw = ph * 16 / 9;
    gal = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, premultipliedAlpha: true,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform sampler2D tex; varying vec2 v; void main(){ vec3 c = texture2D(tex, v).rgb; float e = smoothstep(0., .06, v.x) * smoothstep(1., .94, v.x) * smoothstep(0., .08, v.y) * smoothstep(1., .92, v.y); c *= e; float a = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c, a); }' }));
    gal.position.z = -.4; gal.position.y = PH ? 0 : .1; if (PH) gal.scale.setScalar(1.4); sc.add(gal);   /* phone: the galaxy reaches the left and right edges of the screen */   /* desktop: lifted a little, closer to 'The same patterns…' above it */
    const N = PH ? 140 : 320, pos = new Float32Array(N * 3), sz = new Float32Array(N), phs = new Float32Array(N);
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() * 2 - 1) * 2.1; pos[i * 3 + 1] = (Math.random() * 2 - 1) * 1.25; pos[i * 3 + 2] = -.2 + Math.random() * 2.6; sz[i] = .5 + Math.pow(Math.random(), 3) * 2.4; phs[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('size', new THREE.BufferAttribute(sz, 1)); g.setAttribute('phase', new THREE.BufferAttribute(phs, 1));
    U.time = { value: 0 }; U.px = { value: R.getPixelRatio() * 22 };
    stars = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float size; attribute float phase; uniform float time, px; varying float a; void main(){ vec3 p = position; p.z = mod(position.z + time * .05 * (.5 + phase) + .2, 2.6) - .2; vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; float d = -mv.z; gl_PointSize = size * px / d; vec2 s = gl_Position.xy / gl_Position.w; a = (.55 + .45 * sin(time * 1.1 + phase * 40.)) * (1. - smoothstep(.7, 1., max(abs(s.x), abs(s.y)))) * smoothstep(.25, .9, d) * smoothstep(3.4, 2.6, d); }',
      fragmentShader: 'varying float a; void main(){ vec2 d = gl_PointCoord - .5; float k = exp(-dot(d, d) * 20.) * a; if (k < .01) discard; gl_FragColor = vec4(vec3(.85, .9, 1.) * k, k); }' }));
    stars.frustumCulled = false; sc.add(stars);
    h.classList.add('gx-on');
  };
  (function f(now) { requestAnimationFrame(f);
    const h = document.querySelector('#section-view.on .mir-galaxy.gx');
    if (!h) { if (R) { R.dispose(); R.forceContextLoss(); if (cv) cv.remove(); R = null; } host = null; return; }
    if (h !== host) { if (R) { R.dispose(); R.forceContextLoss(); if (cv) cv.remove(); R = null; } build(h); }
    if (!R) return;
    const live = vid && vid.readyState >= 2 && !vid.paused; h.classList.toggle('gx-on', live); cv.style.visibility = live ? '' : 'hidden';   /* the 3D shows only while the video is really playing; otherwise the plain galaxy shows */
    const r = cv.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
    if (cv.width !== Math.round(r.width * R.getPixelRatio())) R.setSize(r.width, r.height, false);
    const t = now / 1000, idle = now - m.used > 4000;
    const tx = idle ? Math.sin(t * .17) * .45 : m.tx, ty = idle ? Math.sin(t * .12) * .3 : m.ty;
    m.x += (tx - m.x) * .04; m.y += (ty - m.y) * .04;
    const c = Math.max(-1, Math.min(1, (r.top + r.height / 2 - innerHeight / 2) / innerHeight));   // -1 above, 0 centred, 1 below
    cam.position.x = m.x * .35; cam.position.y = -m.y * .22 + c * .3; cam.lookAt(0, c * .12, -.4);
    gal.rotation.set(.18 + m.y * .1 + c * .08, m.x * .14, 0);
    U.time.value = t; R.render(sc, cam);
  })();
})();
