// ===== Seenik: floating through real space (preview) =====
// Stars, gas layers and the globular cluster are real 3D objects; the camera drifts forward through them.
// Imagery: ESA/Hubble & ESA/Webb (CC BY 4.0). Stars were removed from the nebula photos and rebuilt as 3D points.
(function () {
  const D = window.SPACE_DATA; if (!D || !window.THREE) return;
  const PHONE = Math.min(innerWidth, innerHeight) <= 760 && matchMedia('(pointer: coarse)').matches || innerWidth <= 760;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Desktop and phone have their own settings: phone changes never touch the desktop look
  const Q = PHONE ? {
    dpr: 1, stars: 6500, cluster: 2200, haze: 0, tex: '-m', octaves: 3, starScale: 1.25, xs: 0.24, ys: 1.15, wash: 0, gas: 1.35, cl: [-14, -62]   // Oct 25: phone space richer: twice the stars, brighter gas, the nebulae drawn in toward the middle of the narrow screen
  } : {
    dpr: Math.min(devicePixelRatio, 1.5), stars: 9000, cluster: 5000, haze: 0, tex: '', octaves: 4, starScale: 1.0, xs: 1, ys: 1, wash: 0, gas: 0.8, cl: [-64, -26]
  };
  const L = 380;            // length of the looping stretch of space we drift through
  const SPEED = reduced ? 0.35 : 1.7;   // units per second, forward

  const canvas = document.getElementById('space');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Q.dpr);
  renderer.setClearColor(0x000000, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 3000);
  const U = { uTime: { value: 0 }, uTravel: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uPx: { value: 500 } };

  const loadTex = (src) => { const t = new THREE.Texture(); const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = src;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; return t; };
  const TEX = { orion: loadTex(D['orion' + Q.tex]), pillars: loadTex(D['pillars' + Q.tex]), cigar: loadTex(D['cigar' + Q.tex]), contact: loadTex(window.CONTACT_DATA ? (PHONE ? CONTACT_DATA.imgM : CONTACT_DATA.img) : D['orion' + Q.tex]) };

  // ---------- shared GLSL noise ----------
  const NOISE = `
    float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < ${Q.octaves}; i++){ s += a*vn(p); p = p*2.03 + 17.1; a *= 0.5; } return s; }`;

  // ---------- gas layers: thin, see-through sheets of real nebula gas at many depths ----------
  const gasVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const gasFrag = `
    precision highp float;
    uniform sampler2D map; uniform float uTime, uOpacity, uBias, uLo, uHi, uWisp, uFlow, uSeed, uCalm, uOver, uGain, uSoft;
    uniform vec2 uRes, uUvOff, uUvScale; uniform vec3 uTint;
    varying vec2 vUv;
    ${NOISE}
    void main(){
      vec2 p = vUv;
      float t = uTime * 0.018;
      // slow flowing distortion: the gas breathes and drifts instead of sitting still like a photo
      vec2 q = vec2(fbm(p*2.2 + vec2(t, -t*0.7) + uSeed), fbm(p*2.2 + vec2(-t*0.6, t) + uSeed*1.7)) - 0.5;
      vec2 suv = uUvOff + (p + q * uFlow) * uUvScale;
      vec3 c = texture2D(map, suv, uBias).rgb;
      float lum = max(c.r, max(c.g, c.b));
      float m = smoothstep(uLo, uHi, lum);
      // wispy layers: a moving mist mask so only curls of the gas show, and they change over time
      float w = fbm(p*3.1 + q*1.5 + vec2(t*0.5, t*0.3) + uSeed*3.0);
      m *= mix(1.0, smoothstep(0.38, 0.72, w), uWisp);
      // soft, irregular edges: never a rectangle
      float d = length((p - 0.5) * 2.0);
      float edge = 1.0 - smoothstep(0.2, 0.95, d + (fbm(p*3.7 + uSeed) - 0.5) * 0.55);   // melts into black sooner
      // keep the centre calm for the dome and logo
      vec2 sc = gl_FragCoord.xy / uRes - 0.5; sc.x *= uRes.x / uRes.y;
      float calm = mix(uCalm, 1.0, smoothstep(0.10, 0.48, length(sc)));
      float a = m * edge * calm * uOpacity;
      c = c * uTint * uGain;
      // softer: the white-hot core is pulled down and turned to a soft pink
      float wh = smoothstep(0.28, 0.8, min(c.r, min(c.g, c.b)));
      c = mix(c, vec3(0.8, 0.5, 0.66) * max(c.r, max(c.g, c.b)), wh * 0.85 * uSoft);
      c = mix(c, c / (1.0 + c * 1.4), uSoft) * (1.0 - 0.15 * uSoft);
      c = c / (1.0 + c * 0.55) * 1.3;
      if (uOver > 0.5) gl_FragColor = vec4(c, a);        // dark dust that hides what is behind it
      else gl_FragColor = vec4(c * a, 1.0);              // glowing gas: light adds up
    }`;
  const gasLayers = [];
  function gas(o) {
    // Oct 25: the phone gets every sheet too, so its space is as full as the desktop's
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: TEX[o.tex] }, uTime: U.uTime, uRes: U.uRes, uOpacity: { value: 0 }, uBias: { value: o.bias || 0 },
        uLo: { value: o.lo ?? 0.04 }, uHi: { value: o.hi ?? 0.5 }, uWisp: { value: o.wisp || 0 }, uFlow: { value: o.flow ?? 0.06 },
        uSeed: { value: Math.random() * 10 }, uCalm: { value: o.calm ?? 0.25 }, uOver: { value: o.over ? 1 : 0 },
        uGain: { value: o.gain || 1 }, uSoft: { value: o.soft || 0 }, uTint: { value: new THREE.Color(o.tint || 0xffffff) },
        uUvOff: { value: new THREE.Vector2(...(o.uvOff || [0, 0])) }, uUvScale: { value: new THREE.Vector2(...(o.uvScale || [1, 1])) } },
      vertexShader: gasVert, fragmentShader: gasFrag, transparent: true, depthWrite: false, depthTest: false,
      blending: o.over ? THREE.NormalBlending : THREE.AdditiveBlending });
    const asp = o.asp || 1;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(o.size * asp, o.size), mat);
    mesh.rotation.z = o.rot || 0; mesh.renderOrder = o.order || 0;
    scene.add(mesh);
    gasLayers.push({ mesh, mat, o });
    return mesh;
  }
  const PA = 1335 / 1280, CA = 863 / 1280;   // image shapes (height / width)

  // Orion: three sheets at different depths (deep glow, main structure, fine wisps)
  gas({ tex: 'orion', size: 330, x: -95, y: 42, z0: 0,   bias: 4, lo: 0.02, hi: 0.6, opacity: 0.38, flow: 0.04, order: 1, soft: 1, only: ['', 'studio'], arr: true });
  gas({ tex: 'orion', size: 270, x: -80, y: 34, z0: 45,  bias: 0.5, lo: 0.10, hi: 0.75, opacity: 0.6, flow: 0.05, order: 2, soft: 1, only: ['', 'studio'], arr: true });
  gas({ tex: 'orion', size: 230, x: -70, y: 28, z0: 85,  bias: 1.5, lo: 0.12, hi: 0.8, wisp: 0.9, opacity: 0.5, flow: 0.08, order: 3, rot: 0.15, desk: true, soft: 1, only: ['', 'studio'], arr: true });
  // Pillars of Creation, on the opposite side and half a loop later: its glow, then the dark dust columns in front
  // The Mirror: its own soft pink haze, the same glow on both sides, nothing sharp or pointy
  gas({ tex: 'orion', size: 340, x: -95, y: 34, z0: L * 0.5, only: ['mirror', ''], arr: -440, bias: 4, lo: 0.02, hi: 0.6, opacity: 0.42, flow: 0.05, order: 1, soft: 1, uvOff: [0.08, 0.08], uvScale: [0.84, 0.84], rot: 0.35 });
  gas({ tex: 'orion', size: 340, x: 95, y: 34, z0: L * 0.5, only: ['mirror', ''], arr: -440, bias: 4, lo: 0.02, hi: 0.6, opacity: 0.42, flow: 0.05, order: 1, soft: 1, uvOff: [0.92, 0.08], uvScale: [-0.84, 0.84], rot: -0.35 });
  gas({ tex: 'orion', size: 270, x: -82, y: 28, z0: L * 0.5 + 45, only: ['mirror', ''], arr: -395, bias: 1.6, lo: 0.12, hi: 0.8, wisp: 0.9, opacity: 0.4, flow: 0.09, order: 2, soft: 1, uvOff: [0.15, 0.2], uvScale: [0.6, 0.6], desk: true });
  gas({ tex: 'orion', size: 270, x: 82, y: 28, z0: L * 0.5 + 45, only: ['mirror', ''], arr: -395, bias: 1.6, lo: 0.12, hi: 0.8, wisp: 0.9, opacity: 0.4, flow: 0.09, order: 2, soft: 1, uvOff: [0.85, 0.2], uvScale: [-0.6, 0.6], desk: true });
  const CA2 = (window.CONTACT_DATA && CONTACT_DATA.asp) || 1;
  gas({ tex: 'contact', size: PHONE ? 260 : 400, asp: CA2, x: 0, y: 6, z0: 0, zN: 646 - 330 - 60, bias: 0.3, lo: 0.0, hi: 0.05, opacity: 1, gain: PHONE ? 1.7 : 2.6,   /* Oct 25: phone zoomed out and less white */ flow: 0.03, calm: 0.9, order: 1, near: true, only: ['contact'], arr: true });
  gas({ tex: 'contact', size: 360, asp: CA2, x: 0, y: 6, z0: 0, zN: 646 - 260 - 60, bias: 1.5, lo: 0.08, hi: 0.5, wisp: 0.9, opacity: 0.35, gain: 2, flow: 0.09, calm: 0.9, order: 2, near: true, only: ['contact'], desk: true, arr: true });
  // drifting haze close by: crops of the real gas, misty and faint, that you pass through
  const crops = [[0.15, 0.2], [0.45, 0.35], [0.3, 0.55], [0.55, 0.1], [0.1, 0.5], [0.5, 0.55], [0.25, 0.05], [0.6, 0.6], [0.05, 0.3], [0.4, 0.15]];
  for (let i = 0; i < Q.haze; i++) {
    const side = i % 2 ? 1 : -1, ang = Math.random() * Math.PI * 2;
    const r = 30 + Math.random() * 60;
    gas({ tex: 'orion', size: 70 + Math.random() * 80, x: Math.cos(ang) * r, y: Math.sin(ang) * r * 0.7,
      z0: (i + 0.5) / Q.haze * L, bias: 2.5, lo: 0.08, hi: 0.7, wisp: 1, flow: 0.12, opacity: 0.32, calm: 0.05,
      uvOff: crops[i % crops.length], uvScale: [0.4, 0.4], rot: Math.random() * 6.28, order: 0 });
  }
  // the Cigar Galaxy, very far away; it never comes closer
  const cigar = gas({ tex: 'cigar', size: 34, asp: 1 / CA, x: 0, y: 0, z0: 0, bias: 0, lo: 0.03, hi: 0.5, opacity: 0.9, flow: 0.0, calm: 0.5, rot: -0.5, order: -1, far: true });
  // a faint wash of colour far behind everything, so space is never flat black
  const wash1 = gas({ tex: 'orion', size: 2600, x: 0, y: 0, z0: 0, bias: 7, lo: 0.0, hi: 0.9, opacity: 0.22, flow: 0.1, calm: 0.4, order: -3, far: true, rot: 0.6 });
  const wash2 = gas({ tex: 'orion', size: 2400, x: 0, y: 0, z0: 0, bias: 7, lo: 0.0, hi: 0.9, opacity: 0.14, flow: 0.1, calm: 0.4, order: -2, far: true, rot: 2.4, tint: 0xb8c8ff });
  const FAR = [[cigar, 260 * Q.xs, 150 * Q.ys, -1500], [wash1, -500, 260, -1900], [wash2, 600, -420, -1800]];

  // ---------- stars: round, soft, different sizes and colours, scattered at every depth ----------
  const starVert = `
    precision highp float;
    attribute vec3 color; attribute float size; attribute float phase;
    uniform float uTime, uTravel, uPx, uL, uCluster, uFade;
    varying vec3 vCol; varying float vA;
    void main(){
      vec3 p = position;
      float fade = 1.0;
      if (uCluster < 0.5) {
        p.z = mod(p.z + uTravel, uL) - uL * 0.85;
        fade = smoothstep(-uL * 0.85, -uL * 0.6, p.z);
      }
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float dist = max(-mv.z, 0.1);
      float px = size * uPx / dist;                 // true size on screen
      float tw = 0.82 + 0.18 * sin(uTime * (1.3 + fract(phase * 7.0) * 2.2) + phase * 40.0);
      float b = 1.0;
      if (px < 1.6) { b = (px * px) / (1.6 * 1.6); px = 1.6; }   // tiny stars: dimmer, not smaller (no flicker)
      gl_PointSize = min(px * 2.6, 64.0);           // room for the soft glow around the core
      vA = uFade * b * fade * mix(1.0, tw, smoothstep(5.0, 1.0, px)) * smoothstep(0.5, 4.0, dist);
      vCol = color;
      gl_Position = projectionMatrix * mv;
    }`;
  const starFrag = `
    precision highp float;
    varying vec3 vCol; varying float vA;
    void main(){
      vec2 d = gl_PointCoord - 0.5; float r2 = dot(d, d) * 4.0 * 6.76;   // r = 1 at the core edge
      float core = exp(-r2 * 1.6);
      float glow = exp(-r2 * 0.25) * 0.16;
      float a = (core + glow) * vA;
      if (a < 0.003) discard;
      gl_FragColor = vec4(vCol * a + vec3(core * core * 0.25 * vA), 1.0);
    }`;
  function starMat(cluster) {
    return new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uTravel: U.uTravel, uPx: U.uPx, uL: { value: L }, uCluster: { value: cluster ? 1 : 0 }, uFade: { value: 1 } },
      vertexShader: starVert, fragmentShader: starFrag, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
  }
  const PALETTE = [[0.62, 0.74, 1.0], [0.75, 0.84, 1.0], [0.9, 0.94, 1.0], [1.0, 1.0, 1.0], [1.0, 0.95, 0.86], [1.0, 0.86, 0.66], [1.0, 0.72, 0.5]];
  const PW = [0.10, 0.16, 0.2, 0.2, 0.16, 0.12, 0.06];
  const pick = () => { let r = Math.random(); for (let i = 0; i < PW.length; i++) { r -= PW[i]; if (r <= 0) return PALETTE[i]; } return PALETTE[3]; };
  {
    const N = Q.stars, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), sz = new Float32Array(N), ph = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      let x, y; do { x = (Math.random() * 2 - 1) * 170; y = (Math.random() * 2 - 1) * 120; } while (Math.hypot(x, y * 1.4) < 7);
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = Math.random() * L;
      const c = pick(), br = 0.35 + Math.pow(Math.random(), 3) * 1.3;
      col[i * 3] = c[0] * br; col[i * 3 + 1] = c[1] * br; col[i * 3 + 2] = c[2] * br;
      sz[i] = (0.05 + Math.pow(Math.random(), 4) * 0.32 + (Math.random() < 0.025 ? 0.35 + Math.random() * 0.4 : 0)) * Q.starScale; ph[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(sz, 1)); g.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
    const pts = new THREE.Points(g, starMat(false)); pts.frustumCulled = false; pts.renderOrder = 6; scene.add(pts);
  }
  // a deep, fixed background of very distant stars (they barely move)
  {
    const N = PHONE ? 1500 : 4000, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), sz = new Float32Array(N), ph = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), R = 1400;
      pos[i * 3] = Math.cos(a) * s * R; pos[i * 3 + 1] = u * R * 0.8; pos[i * 3 + 2] = -Math.abs(Math.sin(a) * s * R) - 200;
      const c = pick(), br = 0.25 + Math.pow(Math.random(), 4) * 0.9;
      col[i * 3] = c[0] * br; col[i * 3 + 1] = c[1] * br; col[i * 3 + 2] = c[2] * br;
      sz[i] = 0.4 + Math.random() * 1.2; ph[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(sz, 1)); g.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
    var deep = new THREE.Points(g, starMat(true)); deep.frustumCulled = false; deep.renderOrder = -1; scene.add(deep);
  }

  // ---------- NGC 1466: the globular cluster as a real 3D ball of stars ----------
  // star positions, brightness and colour come from the Hubble image; depth is rebuilt so it is a sphere you can see around
  const cluster = new THREE.Group();   // built but not shown (removed from view at Sandy's request)
  {
    const S = D.stars, total = S.length / 6, N = Math.min(Q.cluster, total), R = 16;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), sz = new Float32Array(N), ph = new Float32Array(N);
    const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283 * v); };
    for (let i = 0, j = 0; i < N && j < total; j++) {
      const nx = S[j * 6], ny = S[j * 6 + 1], rn = Math.hypot(nx, ny);
      if (rn > 0.92 || Math.random() < Math.pow(rn / 0.92, 3) * 0.8) continue;   // round ball: the photo's square corners are left out
      const x = nx * R, y = ny * R, f = S[j * 6 + 2];
      const rp = Math.hypot(x, y), depth = Math.sqrt(Math.max(R * R * 0.55 - rp * rp, 0)) * 0.55 + 1.6;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = gauss() * depth;
      const br = 0.45 + Math.min(f, 1) * 1.1;
      col[i * 3] = S[j * 6 + 3] * br; col[i * 3 + 1] = S[j * 6 + 4] * br; col[i * 3 + 2] = S[j * 6 + 5] * br;
      sz[i] = 0.08 + Math.pow(Math.min(f, 1), 1.2) * 0.26; ph[i] = Math.random(); i++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(sz, 1)); g.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
    const pts = new THREE.Points(g, starMat(true)); pts.frustumCulled = false; cluster.add(pts);
    // the soft unresolved glow of countless fainter stars in the core
    const c = document.createElement('canvas'); c.width = c.height = 128; const x2 = c.getContext('2d');
    const gr = x2.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,246,228,0.55)'); gr.addColorStop(0.25, 'rgba(240,232,222,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x2.fillStyle = gr; x2.fillRect(0, 0, 128, 128);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: 0.6 }));
    glow.scale.set(R * 1.6, R * 1.6, 1); cluster.add(glow); cluster.userData.glow = glow;
  }
  const CL = { x: Q.cl[0], y: Q.cl[1], z0: L * 0.25 };

  // ---------- camera: slow forward drift + parallax from the mouse, touch or phone tilt ----------
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', e => { look.tx = (e.clientX / innerWidth - 0.5) * 2; look.ty = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });
  let tilt0 = null;
  function onTilt(e) {
    if (e.gamma == null) return;
    if (!tilt0) tilt0 = { b: e.beta, g: e.gamma };
    look.tx = Math.max(-1, Math.min(1, (e.gamma - tilt0.g) / 25));
    look.ty = Math.max(-1, Math.min(1, (e.beta - tilt0.b) / 25));
  }
  if (PHONE) {
    addEventListener('deviceorientation', onTilt, { passive: true });
    addEventListener('touchend', function ask() {   // iPhone asks for permission to read tilt
      removeEventListener('touchend', ask);
      if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().catch(() => {});
    }, { passive: true });
  }

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    U.uRes.value.set(w * Q.dpr, h * Q.dpr);
    U.uPx.value = (h * Q.dpr * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  }
  addEventListener('resize', resize); resize();

  const wrapZ = z0 => ((z0 + travel) % L + L) % L - L * 0.85;
  // nebulae sit off to the side in the dark: you drift past the edge of one, it fades before you are inside it, then black space until the next
  const LN = 760;
  const nebZ0 = z0 => z0 >= L * 0.7 ? LN * 0.75 + (z0 - L * 0.75) : z0 >= L * 0.45 ? LN * 0.5 + (z0 - L * 0.5) : (z0 > 5 && z0 < 10) ? LN * 0.25 : z0;
  const wrapN = z0 => ((nebZ0(z0) + nebT) % LN + LN) % LN - LN * 0.85;
  let nebT = LN * 0.12;
  const SPOT = { studio: 246, mirror: 626, artist: 436, contact: 100 };   // each page its own place: Studio = Orion, Mirror = pink haze both sides, Artist = black space and stars only
  let homeSet = false, curPage = '', warpDone = 0, warpAt = -1e9, warpGoal = null, warpJumped = true, gasK = 1, scrollBoost = 0;
  const BACK = 40, GLIDE = 120, TAU = 0.55;   // a short glide (most of it in the first ~2 s), ending a little short of the new nebula
  const lastScroll = new WeakMap();
  addEventListener('scroll', e => { const el = e.target === document ? document.scrollingElement : e.target; if (!el || !el.scrollTop && !el.scrollLeft && !lastScroll.has(el)) return;
    const v = (el.scrollTop || 0) + (el.scrollLeft || 0), d = Math.abs(v - (lastScroll.get(el) ?? v)); lastScroll.set(el, v); scrollBoost += Math.min(d, 200) * 0.12; }, true);
  let menuK = 0, travel = 0, last = performance.now(), t0 = last;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (document.body.classList.contains('artist-on') && !document.body.classList.contains('space-bled')) return;   // pages without the space world: nothing to draw
    // menu open: the space world fills with colour so the black band reads clearly against it
    menuK += ((document.body.classList.contains('space-band') ? 1 : 0) - menuK) * Math.min(1, dt * 0.8);
    // pages: each one has its own place in space. Choosing a page flies you there (fast, then easing in);
    // scrolling a page also carries you forward, so near stars stream past faster than far ones
    const SVc = document.querySelector('#section-view.on .ct-sleek');
    const pg = document.body.classList.contains('space-bled') ? (SVc ? 'contact' : document.body.dataset.spacePage) : '';
    // travelling between pages: one smooth glide. Speed rises and then eases away (t·e^-t/τ) until only the normal
    // slow float is left, so there is no stop and restart. The flight covers a short, fixed distance; the new page's
    // nebula is put in place while the gas is briefly faded out at the start of the glide.
    // travelling between pages: one continuous glide, no fade-out and no gap. The new page's nebula is already out
    // ahead in the dark and you fly up to it while the last one slips away behind you and fades.
    if (pg !== curPage || !homeSet) { homeSet = true;
      warpAt = now; warpDone = 0;
      for (const G of gasLayers) { const o = G.o; if (!o.arr) continue;
        const a = o.arr === true ? (o.zN != null ? o.zN + SPOT.contact - BACK - LN * 0.85 : o.z0 + SPOT.studio - BACK - LN * 0.85) : o.arr;
        if ([].concat(o.only).includes(pg)) o.zLive = a - GLIDE; }
    }
    curPage = pg || '';
    let extra = 0;
    {
      const ts = (now - warpAt) / 1000;
      if (ts >= 0 && ts < 8) {
        const f = 1 - (1 + ts / TAU) * Math.exp(-ts / TAU);
        extra += GLIDE * f - warpDone; warpDone = GLIDE * f;
      }
      gasK = 1;
    }
    extra += scrollBoost; scrollBoost = 0;
    travel = (travel + dt * SPEED + extra) % L; nebT = (nebT + dt * SPEED + extra) % LN;
    U.uTime.value = (now - t0) / 1000; U.uTravel.value = travel;
    // parallax: the camera slides a little, so near things move more than far things
    look.x += (look.tx - look.x) * Math.min(1, dt * 1.6); look.y += (look.ty - look.y) * Math.min(1, dt * 1.6);
    const tt = U.uTime.value;
    const sx = Math.sin(tt * 0.031) * 3 + look.x * 7, sy = Math.cos(tt * 0.023) * 2 - look.y * 4.5;
    camera.position.set(sx, sy, 0);
    camera.lookAt(sx * 0.35 + Math.sin(tt * 0.017) * 6, sy * 0.35 + Math.cos(tt * 0.013) * 3, -100);
    camera.rotation.z += Math.sin(tt * 0.011) * 0.03;
    for (const G of gasLayers) {
      const o = G.o; if (o.far) continue;
      if (o.zLive != null) o.zLive += dt * SPEED + extra;
      if (PHONE && o.tex === 'contact' && o.zLive != null) o.zLive = Math.min(o.zLive, -300);   // Oct 25 phone: Orion stops drifting closer, so you keep seeing the whole nebula, not its white centre
      const z = o.zLive != null ? o.zLive : o.zN != null ? ((o.zN + nebT) % LN + LN) % LN - LN * 0.85 : wrapN(o.z0);
      // gentle sideways drift so every sheet moves on its own
      G.mesh.position.set(o.x * 1.6 * Q.xs + Math.sin(tt * 0.02 + o.z0) * 4, o.y * 1.2 * Q.ys + Math.cos(tt * 0.017 + o.z0) * 3, z);
      const fadeIn = THREE.MathUtils.smoothstep(z, -LN * 0.85, -LN * 0.62);
      const fadeOut = o.near ? 1 - THREE.MathUtils.smoothstep(z, -70, -20) : 1 - THREE.MathUtils.smoothstep(z, -o.size * 1.15, -o.size * 0.6);
      // page-specific sheets: the mirrored Orion only on The Mirror; the Pillars never on The Mirror
      const pk = o.only ? ([].concat(o.only).includes(curPage) ? 1 : 0) : (o.tex === 'pillars' && curPage === 'mirror' ? 0 : 1);
      G.pk = (G.pk ?? pk) + (pk - (G.pk ?? pk)) * Math.min(1, dt * 1.5);
      G.mat.uniforms.uOpacity.value = o.opacity * Q.gas * fadeIn * fadeOut * G.pk * gasK;
      G.mesh.visible = G.mat.uniforms.uOpacity.value > 0.003;
    }
    for (const [m, x, y, z] of FAR) { m.position.set(camera.position.x + x, camera.position.y + y, z); m.material.uniforms.uOpacity.value = m === cigar ? 0.9 : (m === wash1 ? 0.22 : 0.14) * Math.max(Q.wash, menuK * 3.5); m.visible = m.material.uniforms.uOpacity.value > 0.003; }
    const cz = wrapZ(CL.z0);
    cluster.position.set(CL.x, CL.y, cz);
    cluster.rotation.y = tt * 0.02; cluster.rotation.x = 0.3;
    const cf = THREE.MathUtils.smoothstep(cz, -L * 0.85, -L * 0.6) * (1 - THREE.MathUtils.smoothstep(cz, -20, 10));
    cluster.visible = false; cluster.userData.glow.material.opacity = 0.6 * cf;
    cluster.children[0].material.uniforms.uFade.value = cf;
    deep.position.copy(camera.position);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
  window.__space = { renderer, scene, camera, Q, setTravel: v => { travel = v % L; nebT = v * 2 % LN; menuK = document.body.classList.contains('space-band') ? 1 : 0; } };
})();
