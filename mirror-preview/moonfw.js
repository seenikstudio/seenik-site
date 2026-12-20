/* Moon click firework: PRAYER LIGHTS in moon white (Sandy, Dec 20; option 5 of the 8 moon firework options).
   From The Hum 31 "Fireworks for the prayers": three rings of small lights (24 each, same centre, same 24 axes) leave the
   moon's edge, travel out and rise a little, then each light opens into a small starburst that glitters as it fades.
   White because it's the moon, but never a glare: no core, no bloom, no flash; the lights start at the moon's edge.
   Sandy, Dec 20: the next page fades in while the lights are on their way out. So the same firework (same seed, same
   clock) keeps drawing on the chapters page after it loads: the Mirror page saves {t0, x, y, r, seed} in sessionStorage,
   and this file, loaded by chapters.html too, picks it up and finishes it on a see-through overlay that ignores clicks.
   Code + review video recipe: seenik-library website/mirror-studio-preview/moon-firework-options/. */
(function () {
  var TAU = Math.PI * 2, END = 2.1, KEY = 'moonfw';
  function ss(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  function drag(v, K, t) { return v * (1 - Math.exp(-K * t)) / K; }
  function fall(G, K, t) { var f = (1 - Math.exp(-K * t)) / K; return G / K * (t - f); }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function build(P) {   // P: {X, Y, R (moon radius), W, H, seed}
    var X = P.X, Y = P.Y, W = P.W, H = P.H;
    var Dm = Math.max(Math.hypot(X, Y), Math.hypot(W - X, Y), Math.hypot(X, H - Y), Math.hypot(W - X, H - Y));
    var s = Dm / 1225, r = rng(P.seed || 5), n = 24, m = 16, rings = [];
    var RR = [420, 760, 1150], TP = [.42, .52, .62];
    for (var i = 0; i < 3; i++) {
      var sp = [];
      for (var b = 0; b < n; b++) for (var k = 0; k < m; k++) { var a = r() * TAU, v = (250 + r() * 170) * s; sp.push({ b: b, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ph: r() * 99 }); }
      rings.push({ i: i, R: RR[i] * s, tp: TP[i], t0: i * .05, sp: sp });
    }
    return { X: X, Y: Y, MR: P.R, s: s, n: n, rings: rings };
  }
  function bead(S, ring, b, tt) {   // a light of a ring at ring time tt
    var a = b / S.n * TAU, rr = S.MR + ring.R * Math.pow(ss(Math.min(tt / ring.tp, 1)), .7);
    return [S.X + Math.cos(a) * rr, S.Y + Math.sin(a) * rr - 90 * S.s * tt];
  }
  function spark(S, ring, p, ta) {
    var o = bead(S, ring, p.b, ring.tp);
    return [o[0] + drag(p.vx, 3, ta), o[1] + drag(p.vy, 3, ta) + fall(260 * S.s, 3, ta) - 90 * S.s * ta];
  }
  var HEAD = '244,247,255', TRAIL = '214,226,255';   // moon white with a breath of silver-blue
  function draw(g, S, t) {
    var e = 1 - ss((t - 1.55) / .55); if (e <= 0) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (var q = 0; q < S.rings.length; q++) {
      var ring = S.rings[q], tt = t - ring.t0, b, j, p;
      if (tt <= 0) continue;
      if (tt < ring.tp) {   // the lights travelling out, short tails
        g.lineWidth = 1.8;
        for (j = 0; j < 4; j++) {
          var ta0 = tt - .07 * j / 4, ta1 = tt - .07 * (j + 1) / 4; if (ta0 < 0) break; if (ta1 < 0) ta1 = 0;
          g.strokeStyle = 'rgba(' + TRAIL + ',' + (.42 * Math.pow(1 - j / 4, 1.6) * e).toFixed(3) + ')'; g.beginPath();
          for (b = 0; b < S.n; b++) { var p0 = bead(S, ring, b, ta0), p1 = bead(S, ring, b, ta1); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); }
          g.stroke();
        }
        g.fillStyle = 'rgba(' + HEAD + ',' + (.95 * e).toFixed(3) + ')'; g.beginPath();
        for (b = 0; b < S.n; b++) { var h = bead(S, ring, b, tt); g.moveTo(h[0] + 2.4, h[1]); g.arc(h[0], h[1], 2.4, 0, TAU); }
        g.fill();
      } else {              // each light opens into a small starburst that glitters as it fades
        var ta = tt - ring.tp, A = (1 - ss((ta - .35) / .8)) * e; if (A <= .005) continue;
        g.lineWidth = 1.3;
        for (j = 0; j < 4; j++) {
          var u0 = ta - .14 * j / 4, u1 = ta - .14 * (j + 1) / 4; if (u0 < 0) break; if (u1 < 0) u1 = 0;
          g.strokeStyle = 'rgba(' + TRAIL + ',' + (.42 * A * Math.pow(1 - j / 4, 1.6)).toFixed(3) + ')'; g.beginPath();
          for (var z = 0; z < ring.sp.length; z++) { p = ring.sp[z]; var a0 = spark(S, ring, p, u0), a1 = spark(S, ring, p, u1); g.moveTo(a0[0], a0[1]); g.lineTo(a1[0], a1[1]); }
          g.stroke();
        }
        var buckets = [[], [], [], [], []];   // the twinkle, in 5 brightness steps (one fill per step)
        for (var y = 0; y < ring.sp.length; y++) { p = ring.sp[y]; var w = .45 + .55 * Math.pow(.5 + .5 * Math.sin(t * 50 + p.ph), 2); buckets[Math.min(4, Math.floor(w * 5))].push(p); }
        for (var k = 0; k < 5; k++) {
          if (!buckets[k].length) continue;
          g.fillStyle = 'rgba(' + HEAD + ',' + (A * (k + .5) / 5).toFixed(3) + ')'; g.beginPath();
          for (var c = 0; c < buckets[k].length; c++) { var hp = spark(S, ring, buckets[k][c], ta); g.moveTo(hp[0] + 1.5, hp[1]); g.arc(hp[0], hp[1], 1.5, 0, TAU); }
          g.fill();
        }
      }
    }
    g.restore();
  }
  window.MoonFW = { END: END, KEY: KEY, build: build, draw: draw };

  /* On the chapters page: finish the firework the Mirror page started, over the page as it fades in. */
  if (/[?&]story=1/.test(location.search) && !/\/mirror-preview\//.test(location.pathname)) {
    var d = null; try { d = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch (err) {}
    if (d && Date.now() - d.t0 < END * 1000 && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      var start = function () {
        var st = document.createElement('style'); st.textContent = 'html.moonfw::after{z-index:2147483646!important}';   // the chapters page's black arrival veil sits just under the lights
        document.documentElement.appendChild(st); document.documentElement.classList.add('moonfw');
        var W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1), cv = document.createElement('canvas');
        cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483647;pointer-events:none;background:transparent';
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); (document.body || document.documentElement).appendChild(cv);
        var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
        var S = build({ X: d.x * W, Y: d.y * H, R: d.r * W, W: W, H: H, seed: d.seed });
        (function frame() {
          var t = (Date.now() - d.t0) / 1000; g.clearRect(0, 0, W, H);
          if (t >= END) { cv.remove(); st.remove(); document.documentElement.classList.remove('moonfw'); return; }
          draw(g, S, t); requestAnimationFrame(frame);
        })();
      };
      if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
    }
  }
})();
