/* Crisp, steady shrinking for a chapter film (Final Montage, After Life). A browser shrinks a film by skipping pixels, so its thin gold lines blink at the top, bottom, left and right.
   This draws the same film's picture on a canvas right on top of it, at the exact size it is shown, with every pixel counted (bicubic). The film itself, its sound, timing and clicks are untouched.
   ONLY lists the seconds of a film that need it: there it fades in and out in .13 s, and everywhere else the plain film shows, as sharp as it is (Final Montage: the sun, and nothing else).
   No WebGL, or a film shown nearly as big as it is: nothing happens and the page shows the film as before. */
(function () {
  const FILMS = ['S14_chapter', 'S12_chapter'].map(n => `#section-view .wp-hero video[src*="${n}"]`).join();
  const ONLY = { S14_chapter: [5.05, 8.85] }, FADE = .13;
  const VS = '#version 300 es\nvoid main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); }';
  const FS = `#version 300 es
precision highp float; uniform highp sampler2D film; uniform vec2 size; out vec4 o;
float cubic(float x){ x = abs(x); return x < 1. ? (1.5*x - 2.5)*x*x + 1. : x < 2. ? ((-.5*x + 2.5)*x - 4.)*x + 2. : 0.; }
void main(){ ivec2 n = textureSize(film, 0); vec2 k = vec2(n)/size, c = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y)*k - .5; ivec2 a = ivec2(ceil(c - 2.*k)), b = ivec2(floor(c + 2.*k));
  vec3 s = vec3(0.); float w = 0.;
  for (int y = a.y; y <= b.y; y++){ float v = cubic((float(y) - c.y)/k.y); for (int x = a.x; x <= b.x; x++){ float u = v*cubic((float(x) - c.x)/k.x); s += u*texelFetch(film, clamp(ivec2(x, y), ivec2(0), n - 1), 0).rgb; w += u; } }
  o = vec4(clamp(s/w, 0., 1.), 1.); }`;
  function start(v) {
    if (v._crisp) return; v._crisp = 1;
    const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true }); if (!gl) return;
    const sh = (t, s) => { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); return q; }, p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return; gl.useProgram(p);
    const size = gl.getUniformLocation(p, 'size'); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
    cv.className = 'crisp'; cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:absolute;z-index:1;pointer-events:none;border-radius:50%;display:none'; v.after(cv);
    const only = Object.entries(ONLY).filter(([n]) => (v.currentSrc || v.src).includes(n)).map(e => e[1])[0];
    let ok = true; cv.addEventListener('webglcontextlost', () => { ok = false; cv.style.display = 'none'; });
    const draw = () => {
      if (!ok || v.readyState < 2 || !v.videoWidth) return;
      if (only) { const t = v.currentTime, a = Math.min(t - only[0], only[1] - t) / FADE; if (a <= 0) { cv.style.display = 'none'; return; } cv.style.opacity = Math.min(1, a); }
      const d = devicePixelRatio || 1, r = v.getBoundingClientRect(), h = v.offsetParent && v.offsetParent.getBoundingClientRect(); if (!h || !r.width) return;
      const s = Math.round(r.width * d); if (v.videoWidth / s < 1.1) { cv.style.display = 'none'; return; }
      if (cv.width !== s) cv.width = cv.height = s;
      const x = Math.round(r.left * d) / d - h.left - v.offsetParent.clientLeft, y = Math.round(r.top * d) / d - h.top - v.offsetParent.clientTop, z = s / d + 'px';        /* whole screen pixels, so the picture is not softened again */
      cv.style.left = x + 'px'; cv.style.top = y + 'px'; cv.style.width = cv.style.height = z; cv.style.display = 'block';
      gl.viewport(0, 0, s, s); gl.uniform2f(size, s, s); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    if (v.requestVideoFrameCallback) { const next = () => { draw(); requestAnimationFrame(draw); v.requestVideoFrameCallback(next); };          /* and once more a moment later: Firefox can hand over the picture before */ v.requestVideoFrameCallback(next); }
    else { let last = -1; const next = () => { if (v.currentTime !== last && v.offsetParent) { last = v.currentTime; draw(); } requestAnimationFrame(next); }; next(); }
    v.addEventListener('seeked', () => { draw(); requestAnimationFrame(draw); setTimeout(draw, 80); }); addEventListener('resize', draw); if (window.ResizeObserver) new ResizeObserver(draw).observe(v);
  }
  const look = () => document.querySelectorAll(FILMS).forEach(start); look(); new MutationObserver(look).observe(document.documentElement, { childList: true, subtree: true });
})();
