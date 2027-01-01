/* Tilt a chapter's dome (Dec 24, Sandy: "We can just have them tiltable", no zoom, never mirrored, "the integrity of the asset needs to stay the same").
   The film itself is never touched. While nobody tilts, the original video element is what you see. Only during a tilt a drawing of that same film, bent into a dome, lies over it.
   The dome is seen straight on through a lens without perspective, so at no tilt every point of the film sits exactly where it is in the film: nothing jumps, grows or flips when a tilt begins or ends.
   Screen right is always film right. (The Dec 21 version stood its camera on the other side of the dome, looking back, and that is what mirrored it; it also spread the picture as on a globe, which enlarged the middle.)
   Dec 31 (Sandy: "I like being able to see through it... it should be translucent"): it leans as far as the Demo Reel's dome (55 degrees), the film spreads over the half-sphere as it does there while it leans, and the near wall is see-through.
   Drag down = the dome leans back, drag up = back to flat. Scrolling is not listened to at all, so it always moves the page. */
(() => {
  /* Every chapter tilts, with the site's little hand (tilts the dome, and lays it flat again) and a Reset button (Sandy, Dec 26). No magnifier: there is no zoom. */
  const HAND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M11 11.5V4a1.5 1.5 0 0 1 3 0v7.5"/><path d="M14 11.5V5.5a1.5 1.5 0 0 1 3 0V13"/><path d="M17 9.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1.5a6.5 6.5 0 0 1-5.3-2.7L3.5 15.6a1.6 1.6 0 0 1 2.4-2.1L8 15.5"/></svg>', LEAN = 55 * Math.PI / 180, GLIDE = 900;
  const MAX = 62 * Math.PI / 180, SEG = 128, SEL = '#section-view .wp-hero video[data-seg]';
  let gl, cv, pr, tex, n = 0, uT, uB, uG, cur = null, t = 0, back = 0, raf = 0, drag = null, dragged = 0, move = null;
  const init = () => {
    if (cv) return !!gl; cv = document.createElement('canvas'); gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) return false;
    const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(pr, o); }; pr = gl.createProgram();
    sh(gl.VERTEX_SHADER, `#version 300 es
      in vec2 p; uniform highp float t; out vec2 v; void main() { float r = length(p), k = smoothstep(0., 1., t / .96), A = r * 1.5707963, m = mix(r, sin(A), k), h = mix(sqrt(max(0., 1. - r * r)), cos(A), k), c = cos(t), s = sin(t); vec2 q = r > 0. ? p / r * m : p; v = vec2(.5 + p.x * .5, .5 - p.y * .5); gl_Position = vec4(q.x, q.y * c + h * s, (h * c - q.y * s) * .5, 1.); }`);
    sh(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float; in vec2 v; uniform sampler2D f; uniform float b, t, g; out vec4 o; void main() { float k = min(1., t / .3), e = length(v - .5) * 2., a = 1. - k * smoothstep(1. - .03 * k, 1. - .012 * k + .0001, e); vec3 c = texture(f, v, b).rgb * a; if (g > 0.) { c *= .8; a *= max(.2, .6 * max(c.r, max(c.g, c.b))); } o = vec4(c, a); }   /* leaning: the last sliver of the rim, stretched there into a ragged band, fades out */`);
    gl.linkProgram(pr); gl.useProgram(pr); uT = gl.getUniformLocation(pr, 't'); uB = gl.getUniformLocation(pr, 'b'); uG = gl.getUniformLocation(pr, 'g');
    const P = [], I = [], R = 64; for (let r = 0; r <= R; r++) for (let a = 0; a <= SEG; a++) { const q = Math.sin(r / R * Math.PI / 2), f = a / SEG * 2 * Math.PI; P.push(q * Math.cos(f), q * Math.sin(f)); }
    for (let r = 0; r < R; r++) for (let a = 0; a < SEG; a++) { const i = r * (SEG + 1) + a, j = i + SEG + 1; I.push(i, j, i + 1, i + 1, j, j + 1); } n = I.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, x]) => gl.texParameteri(gl.TEXTURE_2D, k, x));
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.enable(gl.CULL_FACE); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); return true; };
  const crisp = (v, s) => { const c = v.parentNode && v.parentNode.querySelector('canvas.crisp'); if (c && c.style.visibility !== s) c.style.visibility = s; };   // After Life's steady drawing of the flat film steps aside too
  const off = () => { if (cur) { cur.style.opacity = ''; crisp(cur, ''); cv.remove(); } cur = null; move = null; t = back = 0; cancelAnimationFrame(raf); raf = 0; };
  const draw = () => { raf = 0; const v = cur; if (!v) return; if (!v.isConnected) return off();
    if (move) { const k = Math.min(1, (performance.now() - move.at) / GLIDE); t = move.from + (move.to - move.from) * k * k * (3 - 2 * k); if (k === 1) move = null; }
    if (back) { t = Math.max(0, t - back); if (!t) back = 0; } if (!t && !drag && !move) return off();
    const r = v.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return off();
    const h = v.parentNode.getBoundingClientRect(), D = devicePixelRatio || 1, X = Math.round(r.left * D), Y = Math.round(r.top * D), w = Math.round(r.right * D) - X, q = Math.round(r.bottom * D) - Y;   /* on whole screen pixels, where the browser puts the film: in between them the drawing went soft */
    if (cv.width !== w || cv.height !== q) { cv.width = w; cv.height = q; }
    cv.style.cssText = `position:absolute;z-index:2;pointer-events:none;left:${X / D - h.left - v.parentNode.clientLeft}px;top:${Y / D - h.top - v.parentNode.clientTop}px;width:${w / D}px;height:${q / D}px`;
    if (v.readyState >= 2) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v); gl.generateMipmap(gl.TEXTURE_2D);
      gl.viewport(0, 0, w, q); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(uT, t); gl.uniform1f(uB, -3 + 2.5 * Math.min(1, t / .3));   /* flat: as crisp as the browser shows the film; leaning: a little steadier, so fine lines don't crawl */ 
      /* Dec 31 (Sandy: "I like being able to see through it... it should be translucent"): first the far side, seen from inside, whole; then the near side over it like lit glass, so where the two overlap both show */
      gl.disable(gl.BLEND); gl.cullFace(gl.BACK); gl.uniform1f(uG, 0); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0);
      gl.enable(gl.BLEND); gl.cullFace(gl.FRONT); gl.uniform1f(uG, 1); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0);
      if (cv.parentNode !== v.parentNode) v.parentNode.appendChild(cv); v.style.opacity = '0'; crisp(v, 'hidden'); }
    raf = requestAnimationFrame(draw); };
  const film = e => { const h = e.target.closest && e.target.closest('.wp-hero'), v = h && h.querySelector('video'); return v && v.matches(SEL) ? v : null; };
  addEventListener('pointerdown', e => { if (e.button || (e.target.closest && e.target.closest('button, a'))) return; const v = film(e); if (v && v.readyState >= 2) drag = { v, y: e.clientY, t: v === cur ? t : 0, on: false }; }, true);   // heard first: the page keeps presses inside the chapters to itself
  addEventListener('pointermove', e => { if (!drag) return; const d = e.clientY - drag.y; if (!drag.on) { if (Math.abs(d) < 6 || !init()) return; drag.on = true; if (cur !== drag.v) off(); cur = drag.v; }
    back = 0; move = null; t = Math.max(0, Math.min(MAX, drag.t + d / drag.v.getBoundingClientRect().height * 1.6)); if (!raf) raf = requestAnimationFrame(draw); });
  const up = () => { if (!drag) return; if (drag.on) { dragged = performance.now(); if (t < .07) back = .01; } drag = null; };   // nearly flat settles to flat, and the original film is back
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  addEventListener('dragstart', e => { if (film(e)) e.preventDefault(); });
  /* the hand and Reset glide the dome there; the panel under them keeps playing */
  const glide = (v, to) => { if (!init()) return; if (cur !== v) { if (!to) return; off(); cur = v; } back = 0; move = { from: t, to, at: performance.now() }; if (!raf) raf = requestAnimationFrame(draw); };
  addEventListener('click', e => { const b = e.target.closest && e.target.closest('.dt-hand, .dt-reset'); if (!b) return; e.stopImmediatePropagation(); e.preventDefault(); const v = b.parentNode.querySelector('video');
    glide(v, b.classList.contains('dt-hand') && !(cur === v && (move ? move.to : t) > .05) ? LEAN : 0); }, true);
  /* the film sits on whole screen pixels: in between them Firefox puts the film one pixel away from the drawing, a tiny step when a tilt starts */
  const seat = v => { if (cur === v || !v.isConnected) return; const D = devicePixelRatio || 1, [x, y] = v._seat || [0, 0], r = v.getBoundingClientRect(); if (!r.width) return;
    const a = r.left - x, b = r.top - y, X = Math.round(a * D) / D - a, Y = Math.round(b * D) / D - b; if (Math.abs(X - x) + Math.abs(Y - y) < .02) return; v._seat = [X, Y]; v.style.translate = `${X}px ${Y}px`; };
  const seats = () => document.querySelectorAll(SEL).forEach(seat);
  addEventListener('resize', () => requestAnimationFrame(seats)); addEventListener('pointerover', e => { const v = film(e); if (v) seat(v); }, true);
  const RO = window.ResizeObserver && new ResizeObserver(es => es.forEach(e => seat(e.target)));
  const dress = () => document.querySelectorAll(SEL).forEach(v => { if (v._tilt) return; v._tilt = 1; if (RO) RO.observe(v); [600, 2500, 5000].forEach(ms => setTimeout(seat, ms, v)); v.insertAdjacentHTML('afterend', `<button type="button" class="dt-hand" aria-label="Tilt the dome" title="Drag to tilt the dome">${HAND}</button><button type="button" class="dt-reset">Reset</button>`); });
  dress(); new MutationObserver(dress).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener('click', e => { if (performance.now() - dragged < 300 && dragged) { dragged = 0; e.stopImmediatePropagation(); e.preventDefault(); } }, true);   // the end of a tilt is not a click: it neither pauses nor starts the panel
  window.DomeTilt = { set: (v, a) => { if (!init()) return; if (cur !== v) off(); cur = v; back = 0; t = a; drag = drag || null; if (!raf) raf = requestAnimationFrame(draw); }, off };   // for the picture checks
})();
