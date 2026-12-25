/* Tilt a chapter's dome (Dec 24, Sandy: "We can just have them tiltable", no zoom, never mirrored, "the integrity of the asset needs to stay the same").
   The film itself is never touched. While nobody tilts, the original video element is what you see. Only during a tilt a drawing of that same film, bent into a dome, lies over it.
   The dome is seen straight on through a lens without perspective, so at no tilt every point of the film sits exactly where it is in the film: nothing jumps, grows or flips when a tilt begins or ends.
   Screen right is always film right. (The Dec 21 version stood its camera on the other side of the dome, looking back, and that is what mirrored it; it also spread the picture as on a globe, which enlarged the middle.)
   Drag down = the dome leans back, drag up = back to flat. Scrolling is not listened to at all, so it always moves the page. */
(() => {
  const ON = ['S03_chapter'];   // the chapters that can tilt
  const MAX = 42 * Math.PI / 180, SEG = 128, SEL = ON.map(n => `#section-view .wp-hero video[src*="${n}"]`).join();
  let gl, cv, pr, tex, n = 0, uT, uB, cur = null, t = 0, back = 0, raf = 0, drag = null, dragged = 0;
  const init = () => {
    if (cv) return !!gl; cv = document.createElement('canvas'); gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) return false;
    const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(pr, o); }; pr = gl.createProgram();
    sh(gl.VERTEX_SHADER, `#version 300 es
      in vec2 p; uniform float t; out vec2 v; void main() { float h = sqrt(max(0., 1. - dot(p, p))), c = cos(t), s = sin(t); v = vec2(.5 + p.x * .5, .5 - p.y * .5); gl_Position = vec4(p.x, p.y * c + h * s, (h * c - p.y * s) * .5, 1.); }`);
    sh(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float; in vec2 v; uniform sampler2D f; uniform float b; out vec4 o; void main() { o = vec4(texture(f, v, b).rgb, 1.); }`);
    gl.linkProgram(pr); gl.useProgram(pr); uT = gl.getUniformLocation(pr, 't'); uB = gl.getUniformLocation(pr, 'b');
    const P = [], I = [], R = 64; for (let r = 0; r <= R; r++) for (let a = 0; a <= SEG; a++) { const q = Math.sin(r / R * Math.PI / 2), f = a / SEG * 2 * Math.PI; P.push(q * Math.cos(f), q * Math.sin(f)); }
    for (let r = 0; r < R; r++) for (let a = 0; a < SEG; a++) { const i = r * (SEG + 1) + a, j = i + SEG + 1; I.push(i, j, i + 1, i + 1, j, j + 1); } n = I.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, x]) => gl.texParameteri(gl.TEXTURE_2D, k, x));
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.GEQUAL); gl.clearDepth(0); return true; };   // where the dome folds over itself, the inside (the far side) is what you see
  const off = () => { if (cur) { cur.style.opacity = ''; cv.remove(); } cur = null; t = back = 0; cancelAnimationFrame(raf); raf = 0; };
  const draw = () => { raf = 0; const v = cur; if (!v) return; if (!v.isConnected) return off();
    if (back) { t = Math.max(0, t - back); if (!t) back = 0; } if (!t && !drag) return off();
    const r = v.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return off();
    const h = v.parentNode.getBoundingClientRect(), D = devicePixelRatio || 1, X = Math.round(r.left * D), Y = Math.round(r.top * D), w = Math.round(r.right * D) - X, q = Math.round(r.bottom * D) - Y;   /* on whole screen pixels, where the browser puts the film: in between them the drawing went soft */
    if (cv.width !== w || cv.height !== q) { cv.width = w; cv.height = q; }
    cv.style.cssText = `position:absolute;z-index:2;pointer-events:none;left:${X / D - h.left - v.parentNode.clientLeft}px;top:${Y / D - h.top - v.parentNode.clientTop}px;width:${w / D}px;height:${q / D}px`;
    if (v.readyState >= 2) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v); gl.generateMipmap(gl.TEXTURE_2D);
      gl.viewport(0, 0, w, q); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform1f(uT, t); gl.uniform1f(uB, -3 + 2.5 * Math.min(1, t / .3));   /* flat: as crisp as the browser shows the film; leaning: a little steadier, so fine lines don't crawl */ gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0);
      if (cv.parentNode !== v.parentNode) v.parentNode.appendChild(cv); v.style.opacity = '0'; }
    raf = requestAnimationFrame(draw); };
  const film = e => { const h = e.target.closest && e.target.closest('.wp-hero'), v = h && h.querySelector('video'); return v && v.matches(SEL) ? v : null; };
  addEventListener('pointerdown', e => { if (e.button || (e.target.closest && e.target.closest('button, a'))) return; const v = film(e); if (v && v.readyState >= 2) drag = { v, y: e.clientY, t: v === cur ? t : 0, on: false }; }, true);   // heard first: the page keeps presses inside the chapters to itself
  addEventListener('pointermove', e => { if (!drag) return; const d = e.clientY - drag.y; if (!drag.on) { if (Math.abs(d) < 6 || !init()) return; drag.on = true; if (cur !== drag.v) off(); cur = drag.v; }
    back = 0; t = Math.max(0, Math.min(MAX, drag.t + d / drag.v.getBoundingClientRect().height * 1.6)); if (!raf) raf = requestAnimationFrame(draw); });
  const up = () => { if (!drag) return; if (drag.on) { dragged = performance.now(); if (t < .07) back = .01; } drag = null; };   // nearly flat settles to flat, and the original film is back
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  addEventListener('dragstart', e => { if (film(e)) e.preventDefault(); });
  addEventListener('click', e => { if (performance.now() - dragged < 300 && dragged) { dragged = 0; e.stopImmediatePropagation(); e.preventDefault(); } }, true);   // the end of a tilt is not a click: it neither pauses nor starts the panel
  window.DomeTilt = { set: (v, a) => { if (!init()) return; if (cur !== v) off(); cur = v; back = 0; t = a; drag = drag || null; if (!raf) raf = requestAnimationFrame(draw); }, off };   // for the picture checks
})();
