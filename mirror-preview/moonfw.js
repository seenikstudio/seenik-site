/* Moon click: MOON SPARKS BECOME STARS (Sandy, Dec 20 PM; replaces the white Prayer Lights starbursts of Dec 20 AM).
   Sandy: "much more simple... it just looks too noisy and busy" / "all the sparks coming from the moon would meet a place in
   the stars in the next page" / "every spark needs to find a home on the next page and it needs to land there".
   So: fewer sparks (3 rings x 24 on the same 24 axes, no starbursts, no ricochet). They leave the moon's edge in moon white and
   glide out. The chapters page (it loads this file too) gives every spark its own home in the empty sky around its words and
   panels, and the spark curves smoothly into that home, landing as a small star while the page fades in. The stars stay on
   the chapters page behind everything (a still, softly twinkling layer), so every spark really lives there afterwards.
   Same clock on both pages: the Mirror page saves {t0, x, y, r, seed} in sessionStorage; both pages share the outward glide law,
   so the hand-off never jumps. No core, no bloom, no flash.
   Code + review recipe: seenik-library website/mirror-studio-preview/moon-firework-options/. */
(function () {
  var TAU = Math.PI * 2, KEY = 'moonfw', N_RING = 24, RINGS = 3, END = 2.4;
  function ss(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // the outward glide, shared by both pages: r(t) = MR + D (1 - e^(-t / tau)), starting a little later for each ring
  var TAU_S = .32, DEL = [0, .05, .1], FR = [.2, .3, .4];
  function build(P) {   // P: {X, Y, R (moon radius), W, H, seed}
    var X = P.X, Y = P.Y, W = P.W, H = P.H, r = rng(P.seed || 5);
    var Dm = Math.max(Math.hypot(X, Y), Math.hypot(W - X, Y), Math.hypot(X, H - Y), Math.hypot(W - X, H - Y));
    var sp = [];
    for (var i = 0; i < RINGS; i++) for (var b = 0; b < N_RING; b++) {
      var a = b / N_RING * TAU;
      sp.push({ ring: i, a: a, ux: Math.cos(a), uy: Math.sin(a), D: Dm * FR[i] * (.92 + r() * .16), d0: DEL[i],
                land: 1.0 + i * .08 + r() * .22, sr: .8 + r() * .7, sb: .5 + r() * .4, ph: r() * TAU, home: null });
    }
    return { X: X, Y: Y, MR: P.R, W: W, H: H, sp: sp, r: r };
  }
  function glide(S, p, t) {   // position + velocity on the outward glide at time t
    var u = Math.max(0, t - p.d0), k = Math.exp(-u / TAU_S), rr = S.MR + p.D * (1 - k), v = t > p.d0 ? p.D * k / TAU_S : 0;
    return [S.X + p.ux * rr, S.Y + p.uy * rr, p.ux * v, p.uy * v];
  }
  // chapters page: from the moment it takes over (ts), each spark follows a smooth curve from where it is, at the speed it has,
  // to its home, arriving at p.land with no speed (Hermite curve)
  function aim(S, ts, homes) {
    var used = [];
    S.sp.forEach(function (p) {
      var g = glide(S, p, ts), want = p.D * 1.9 + 40, best = -1, bs = 1e18;
      for (var h = 0; h < homes.length; h++) {
        if (used[h]) continue;
        var dx = homes[h][0] - S.X, dy = homes[h][1] - S.Y, d = Math.hypot(dx, dy), da = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - p.a), Math.cos(Math.atan2(dy, dx) - p.a)));
        var sc = da * da * 9 + Math.pow((d - want) / (want + 1), 2);
        if (sc < bs) { bs = sc; best = h; }
      }
      if (best < 0) { p.home = [g[0] + p.ux * 200, g[1] + p.uy * 200]; } else { used[best] = 1; p.home = homes[best]; }
      p.ts = ts; p.T = Math.max(.35, p.land - ts); p.P0 = [g[0], g[1]]; p.V0 = [g[2], g[3]];
    });
  }
  function at(S, p, t) {
    if (!p.home || t <= p.ts) { var g = glide(S, p, t); return [g[0], g[1], 0]; }
    var s = Math.min(1, (t - p.ts) / p.T), s2 = s * s, s3 = s2 * s, T = p.T;
    var h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2;
    return [h00 * p.P0[0] + h10 * p.V0[0] * T + h01 * p.home[0], h00 * p.P0[1] + h10 * p.V0[1] * T + h01 * p.home[1], s];
  }
  var HEAD = '244,247,255', TRAIL = '214,226,255';   // moon white with a breath of silver-blue
  function star(g, x, y, rad, al) {   // how a landed spark looks: a small still star with a faint halo
    g.fillStyle = 'rgba(' + TRAIL + ',' + (al * .14).toFixed(3) + ')'; g.beginPath(); g.arc(x, y, rad * 2.6, 0, TAU); g.fill();
    g.fillStyle = 'rgba(' + HEAD + ',' + al.toFixed(3) + ')'; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  }
  function draw(g, S, t, onlyFlying) {   // the sparks in flight (and landed ones unless onlyFlying)
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (var q = 0; q < S.sp.length; q++) {
      var p = S.sp[q]; if (t <= p.d0) continue;
      var c = at(S, p, t), landed = p.home && t >= p.land;
      if (landed) { if (!onlyFlying) star(g, p.home[0], p.home[1], p.sr, p.sb * (.8 + .2 * Math.sin(t * 1.3 + p.ph))); continue; }
      var k = c[2];   // 0 = gliding out, 1 = home
      // short fading tail
      g.lineWidth = 1.9 - .9 * k;
      var px = c[0], py = c[1];
      for (var j = 1; j <= 4; j++) {
        var tt = t - .045 * j; if (tt <= p.d0) break;
        var o = at(S, p, tt);
        g.strokeStyle = 'rgba(' + TRAIL + ',' + (.38 * Math.pow(1 - j / 5, 1.6) * (1 - k)).toFixed(3) + ')';
        g.beginPath(); g.moveTo(px, py); g.lineTo(o[0], o[1]); g.stroke(); px = o[0]; py = o[1];
      }
      var rad = 2.3 + (p.sr - 2.3) * ss(k), al = .95 + (p.sb - .95) * ss(k);
      star(g, c[0], c[1], rad, al * Math.min(1, (t - p.d0) / .05));
    }
    g.restore();
  }
  window.MoonFW = { END: END, KEY: KEY, build: build, draw: draw };

  /* On the chapters page: give every spark its home, land it, and keep the stars. */
  function land(d) {
      var start = function () {
        var W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
        var mk = function (css) { var c = document.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;background:transparent;' + css; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); var g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return [c, g]; };
        var top = mk('z-index:2147483647'), sky = mk('');   // top = sparks in flight (over the arrival veil); sky = the stars they become, behind the page
        var st = document.createElement('style'); st.textContent = 'html.moonfw::after{z-index:2147483646!important}';   // the arrival veil sits just under the sparks
        document.documentElement.appendChild(st); document.documentElement.classList.add('moonfw');
        document.body.appendChild(top[0]);
        var sv = document.getElementById('stars'); if (sv && sv.parentNode) sv.parentNode.insertBefore(sky[0], sv.nextSibling); else document.body.insertBefore(sky[0], document.body.firstChild);
        sky[0].id = 'moon-stars';
        var S = window.__moonStars = build({ X: d.x * W, Y: d.y * H, R: d.r * W, W: W, H: H, seed: d.seed }), ts = (Date.now() - d.t0) / 1000, aimed = false;
        // homes: empty sky only (not on panels, pictures or words), spread out evenly, drawn from the same seed
        var free = function (x, y) {
          if (x < 14 || y < 70 || x > W - 14 || y > H - 14) return false;
          var els = document.elementsFromPoint(x, y);
          for (var i = 0; i < els.length; i++) {
            var e = els[i]; if (e === top[0] || e === sky[0] || e === document.documentElement || e === document.body) continue;
            if (e.tagName === 'CANVAS' && (e.id === 'space' || e.id === 'stage' || e.id === 'stars')) continue;
            if (/^(IMG|VIDEO|SVG|PICTURE|BUTTON|A|H1|H2|H3|P|SPAN|LABEL|IFRAME)$/i.test(e.tagName)) return false;
            var cs = getComputedStyle(e), bg = cs.backgroundColor, al = /rgba?\(([^)]+)\)/.exec(bg), a = al ? (al[1].split(',')[3] === undefined ? 1 : +al[1].split(',')[3]) : 0;
            if (a > .05 || (cs.backgroundImage && cs.backgroundImage !== 'none') || (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none')) return false;
          }
          return true;
        };
        var pick = function () {
          var homes = [], tries = 0, need = S.sp.length + 30, R = S.r;
          while (homes.length < need && tries < need * 14) {   // best of 8 candidates each time: an even spread, like a real sky
            tries++; var bx = 0, by = 0, bd = -1;
            for (var c = 0; c < 8; c++) {
              var x = 16 + R() * (W - 32), y = 72 + R() * (H - 88), md = 1e9;
              for (var h = 0; h < homes.length; h++) md = Math.min(md, Math.hypot(homes[h][0] - x, homes[h][1] - y));
              if (md > bd && free(x, y)) { bd = md; bx = x; by = y; }
            }
            if (bd >= 0) homes.push([bx, by]);
          }
          return homes;
        };
        (function frame() {
          var t = (Date.now() - d.t0) / 1000;
          if (!aimed && (document.documentElement.classList.contains('story-go') || t > ts + .5)) { try { aim(S, t, pick()); } catch (err) { aim(S, t, []); } aimed = true; }   // wait until the page has laid out its words and panels
          var tg = top[1], kg = sky[1];
          tg.clearRect(0, 0, W, H);
          var done = aimed; for (var i = 0; i < S.sp.length; i++) if (t < S.sp[i].land) { done = false; break; }
          var veil = parseFloat(getComputedStyle(document.documentElement, '::after').opacity || '0');
          if (done && t > 1.3 && !(veil > .02)) {   // every spark is home and the page is in: hand the stars to the sky layer
            top[0].remove(); st.remove(); document.documentElement.classList.remove('moonfw');
            (function twinkle() { var tt = (Date.now() - d.t0) / 1000; kg.clearRect(0, 0, W, H); draw(kg, S, tt, false); if (sky[0].isConnected) setTimeout(function () { requestAnimationFrame(twinkle); }, 90); })();
            return;
          }
          draw(tg, S, t, false);
          requestAnimationFrame(frame);
        })();
        addEventListener('resize', function () { sky[0].remove(); }, { once: true });   // a resized window has a different sky: let the stars go
      };
      if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  }
  window.MoonFW.land = land;
  if (/[?&]story=1/.test(location.search) && !/\/mirror-preview\//.test(location.pathname)) {
    var d = null; try { d = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch (err) {}
    if (d && Date.now() - d.t0 < 3000 && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) land(d);
  }
})();
