/* Moon click: the ORIGINAL moon firework (Mirror r4, Dec 19, seenik-site 1b66564), put back by Sandy, Dec 20 evening:
   "Yeah, those are the fireworks just put it back" / "I don't want there to be a massive delay in between the next page arriving" /
   "the sparks can be in the air". Everything else fades to black, the moon swells a touch, then bursts into ONE big sphere of
   silver moonlight sparks (Dec 20 night, Sandy: "silver sparks like moonlight", no yellow) that droop a little and glitter as they fade. Same drawing as r4; the only change is that the random
   numbers come from a seed, so the 14 Chapters page (it loads this file too) carries on the very same sparks over its fade-in:
   the page arrives while the sparks are still in the air. Same clock on both pages (sessionStorage {t0, x, y, r, seed}).
   Code + review recipe: seenik-library website/mirror-studio-preview/moon-firework-options/. */
(function () {
  var KEY = 'moonfw', FADE = .6, BURST = 0, END = BURST + 1.85, NAV = 1.25;   // Dec 21 night: the chapters page starts loading as the sparks begin to fade (was 1.75; the gap of black after them was too long)
    //   // Dec 21 (Sandy): ONE explosion only, the big one, the instant she clicks; then the chapters page
  function cl(x) { return Math.max(0, Math.min(1, x)); }
  function ease(x) { x = cl(x); return x * x * (3 - 2 * x); }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function build(P) {   // P: {X, Y, R (moon radius), W, H, seed}
    var r = rng(P.seed || 5), K = 2.2, base = Math.min(P.W, P.H) * .42 * K, sp = [];
    for (var i = 0; i < 420; i++) { var u = r() * 2 - 1, a = r() * Math.PI * 2, c = Math.sqrt(1 - u * u), s = base * (.8 + r() * .2);   // a sphere of sparks, seen from the front
      sp.push({ vx: Math.cos(a) * c * s, vy: Math.sin(a) * c * s, life: 1.3 + r() * .5, hue: 210 + r() * 14, lit: 64 + r() * 28, w: 1 + r() * .8, ph: r() * 99 }); }
    return { X: P.X, Y: P.Y, R: P.R, W: P.W, H: P.H, K: K, grav: P.H * .1, sp: sp, vid: P.vid || null };
  }
  function at(S, p, t) { var f = (1 - Math.exp(-S.K * t)) / S.K; return [S.X + p.vx * f, S.Y + (p.vy + S.grav / S.K) * f - S.grav * t / S.K]; }
  function draw(g, S, t) {   // t = seconds since the click
    var X = S.X, Y = S.Y, R = S.R;
    var mA = 1 - ease((t - BURST) / .45), sc = 1 + .06 * ease((t - .35) / .27);
    if (mA > 0) {   // the moon stays, swells a touch, and fades as the sparks leave it (Mirror page only: it has the moon video)
      var vid = S.vid;
      if (vid && vid.readyState >= 2) { g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = mA; g.beginPath(); g.arc(X, Y, R * .83 * sc, 0, 7); g.clip(); g.fillStyle = '#000'; g.fill();
        g.globalCompositeOperation = 'lighter'; g.drawImage(vid, X - R * sc, Y - R * sc, 2 * R * sc, 2 * R * sc); g.restore(); }
      if (vid) { var gl = g.createRadialGradient(X, Y, R * .7 * sc, X, Y, R * 2.1 * sc); gl.addColorStop(0, 'rgba(232,238,255,' + (.22 * mA).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(232,238,255,0)');
        g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = gl; g.beginPath(); g.arc(X, Y, R * 2.1 * sc, 0, 7); g.fill(); g.restore(); }
    }
    var tb = t - BURST; if (tb <= 0) return;
    g.save(); g.globalCompositeOperation = 'lighter';
    var fl = Math.exp(-tb / .18) * .45; if (fl > .01) { var f = g.createRadialGradient(X, Y, 0, X, Y, R * 1.7); f.addColorStop(0, 'rgba(228,236,255,' + fl.toFixed(3) + ')'); f.addColorStop(1, 'rgba(228,236,255,0)'); g.fillStyle = f; g.beginPath(); g.arc(X, Y, R * 1.7, 0, 7); g.fill(); }
    g.lineCap = 'round';
    for (var q = 0; q < S.sp.length; q++) { var p = S.sp[q]; if (tb > p.life) continue; var k = tb / p.life;
      var A = cl(tb / .05) * (k < .55 ? 1 : 1 - ease((k - .55) / .45));
      if (k > .6) A *= .45 + .55 * Math.pow(.5 + .5 * Math.sin(tb * 43 + p.ph), 2);   // the crackle: they glitter as they go
      if (A < .01) continue;
      var hue = p.hue, lit = p.lit - 22 * k, xy = at(S, p, tb), x = xy[0], y = xy[1], px = x, py = y;
      for (var j = 1; j <= 6; j++) { var o = at(S, p, Math.max(0, tb - j * .035));   // the fading trail
        g.strokeStyle = 'hsla(' + hue + ',22%,' + lit + '%,' + (A * .55 * (1 - j / 7)).toFixed(3) + ')'; g.lineWidth = p.w; g.beginPath(); g.moveTo(px, py); g.lineTo(o[0], o[1]); g.stroke(); px = o[0]; py = o[1]; }
      g.fillStyle = 'hsla(' + hue + ',22%,' + Math.min(96, lit + 12) + '%,' + A.toFixed(3) + ')'; g.beginPath(); g.arc(x, y, p.w * 1.1, 0, 7); g.fill(); }
    g.restore();
  }
  window.MoonFW = { KEY: KEY, FADE: FADE, BURST: BURST, END: END, NAV: NAV, build: build, draw: draw };

  /* On the chapters page: the same sparks carry on, over the page's fade-in, until the last one has gone. */
  function land(d) {
    var start = function () {
      var W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
      var c = document.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;background:transparent;z-index:2147483647';
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); var g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      var st = document.createElement('style'); st.textContent = 'html.moonfw::after{z-index:2147483646!important}';   // the arrival veil sits just under the sparks
      document.documentElement.appendChild(st); document.documentElement.classList.add('moonfw'); document.body.appendChild(c);
      var S = build({ X: d.x * W, Y: d.y * H, R: d.r * W, W: W, H: H, seed: d.seed });
      (function frame() {
        var t = (Date.now() - d.t0) / 1000;
        g.clearRect(0, 0, W, H);
        if (t > END) { c.remove(); st.remove(); document.documentElement.classList.remove('moonfw'); return; }
        draw(g, S, t); requestAnimationFrame(frame);
      })();
    };
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  }
  window.MoonFW.land = land;
  if (/[?&]story=1/.test(location.search) && !/\/mirror-preview\//.test(location.pathname)) {
    var d = null; try { d = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch (err) {}
    if (d && Date.now() - d.t0 < 4000 && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) land(d);
  }
})();
