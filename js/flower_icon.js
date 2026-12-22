// "Click here for sound" on the Demo Reel page (Sandy, Dec 19): her golden Flower of Life (S01-B-B3 r02, rated 5) at moon size.
// Idle: drawn, still, one slow breath every 8 counts (no turning, ever).
// Click = count 1 of the music (Almost Human, 100 BPM, 1 count = 0.6 s). The flower un-draws ON the counts:
//   count 1 the bounding circle, count 2 the outer ring (12 circles), count 3 the inner ring (6), count 4 the centre circle
//   becomes a small symmetrical puff of tiny gold sparks (6-fold, same centre and axes as the flower).
// Each step starts on its count and lands a quarter count early. r2 (Sandy, Dec 20): the burst starts exactly ON count 4.
// r5 (Sandy, Dec 20 night): "nothing fancy", acknowledge the music: click = count 1, a quick flare as it draws in, and it bursts ON count 2 into the small inside layer, gone about 1.2 s later.
// r4 (Sandy, Dec 20 night): only the inside layer of the burst (36 stars, small), less glow on the flower so it reads as the Flower of Life.
// r3 (Sandy, Dec 20): the main beats are 2, 4, 6 and 8. Count 1 = the click and the sound. On count 2 tiny sparks ignite on every node and
//   the whole flower draws in to one point; it is gone ON count 4 and a BIG gold firework explodes there (6-fold, long trails, glitter);
//   on count 6 every star breaks into a small six-point crackle; on count 8 the hanging glitter flashes once and is gone.
// The clock passed to fly() is the music's time; Almost Human's kick blocks start exactly on the 100 BPM grid, so count 4 = the 4th kick. Look from seenik-library song01-intro/1-B-sacred-geometry-builds-01-18/B03_flower_of_life/scene.js.
const CT = .6, POP = .6, S3 = Math.sqrt(3);
const C = [[0, 0, 0]];
for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; C.push([Math.cos(a), Math.sin(a), 1]); }
for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; C.push([2 * Math.cos(a), 2 * Math.sin(a), 2]); const b = a + Math.PI / 6; C.push([S3 * Math.cos(b), S3 * Math.sin(b), 2]); }
const N = []; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const x = i + j * .5, y = j * S3 / 2, d = Math.hypot(x, y); if (d < 2.95) N.push([x, y, d]); }
const ez = x => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x));
const eo = x => (x = Math.max(0, Math.min(1, x)), 1 - Math.pow(1 - x, 3));
// spark layouts: every one is 6-fold, on the flower's own axes. Each spark: angle, distance (in circle radii), size, delay
const ax = (n, off = 0) => Array.from({ length: n }, (_, i) => off + i * Math.PI * 2 / n);
export const STYLES = {
  A: { name: 'Six rays', sp: ax(6).flatMap(a => [.7, 1.25, 1.8, 2.35].map((d, j) => ({ a, d, s: 1 - j * .15, dl: j * .04 }))) },
  B: { name: 'Twelve-point halo', sp: [...ax(6).map(a => ({ a, d: 2.6, s: 1, dl: 0 })), ...ax(6, Math.PI / 6).map(a => ({ a, d: 2.25, s: .8, dl: .03 }))] },
  C: { name: 'Flower seeds', sp: N.filter(([, , d]) => d > .5).map(([x, y, d]) => ({ a: Math.atan2(y, x), d: d * .95, s: d < 1.5 ? .9 : .7, dl: d * .03 })) },
  D: { name: 'Two rings of tiny stars', sp: [...ax(6).map(a => ({ a, d: 1.3, s: 1, dl: 0, st: 1 })), ...ax(12, Math.PI / 12).map(a => ({ a, d: 2.5, s: .7, dl: .06, st: 1 }))] },
};
const K = 7;   // r3: the canvas is 700 % of the icon box, so the burst has room (pointer-events none)
const GOLD = (a, k) => k > .66 ? `rgba(255,222,150,${a})` : k > .33 ? `rgba(248,196,110,${a})` : `rgba(196,128,48,${a})`;
// r3 burst layout (built once): every layer is 6-fold on the flower's own axes, so it mirrors itself
const OUT = ax(120).map((a, i) => ({ a, m: i % 20 === 0 ? 1.4 : 1, D: 16 * (i % 20 === 0 ? 1.05 : i % 2 ? .96 : 1) })), MID = ax(60, Math.PI / 60).map(a => ({ a, m: .85, D: 10.5 })), INN = ax(36).map(a => ({ a, m: .7, D: 5.5 }));
const STARS = INN, KD = 2.5, GV = 1.4;   // drag and a touch of gravity (in circle radii)
const sd = (D, t) => D * (1 - Math.exp(-KD * t)), sfall = t => GV / KD * (t - (1 - Math.exp(-KD * t)) / KD);
let _r = 7; const rnd = () => (_r = (_r * 16807) % 2147483647) / 2147483647;
const GL = Array.from({ length: 260 }, () => { const o = Math.floor(rnd() * 36), tb = .12 + rnd() * 1.0; return { o, tb, vx: (rnd() - .5) * 1.4, vy: (rnd() - .5) * 1.4, ph: rnd() * 99, f: 18 + rnd() * 30 }; });
export function drawFlower(cx, W, sec, s, style = 'B', fill = .86, fy = 0) {
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, W, W); cx.translate(W / 2, W / 2 + fy);   // fy: the slow float, drawn sub-pixel smooth
  const R = W * .5 / K * fill / 3;
  const br = .5 - .5 * Math.cos(sec / CT / 8 * Math.PI * 2), gk = .85 + .15 * br;
  const g = s < 0 ? 0 : ez(s / (.75 * CT));   // count 2: the flower draws in; a point a quarter count before 4
  const sc = 1 - .985 * g, fl = s < 0 ? 0 : Math.exp(-Math.pow((s - .22) / .14, 2)), lit = 1 + .9 * fl;   // r4 (Sandy): still and crisp at rest; the glow is only a quick flare as it draws in, before the burst
  cx.lineCap = 'round';
  if (s < POP) {
    cx.save(); cx.scale(sc, sc);
    for (const pass of [0, 1]) {
      const lw = pass ? Math.max(1, R * .035) / Math.max(sc, .25) : R * .16, col = pass ? `rgba(246,205,120,${Math.min(1, gk * lit)})` : `rgba(168,106,38,${.05 * gk * lit})`;
      cx.shadowColor = 'rgba(241,180,90,.9)'; cx.shadowBlur = pass ? R * (.07 + .3 * fl) * sc : 0;
      C.forEach(([x, y]) => { cx.beginPath(); cx.arc(x * R, -y * R, R, 0, Math.PI * 2); cx.lineWidth = lw; cx.strokeStyle = col; cx.stroke(); });
      cx.beginPath(); cx.arc(0, 0, 3 * R, 0, Math.PI * 2); cx.lineWidth = pass ? Math.max(1.2, R * .045) / Math.max(sc, .25) : R * .2; cx.stroke();
    }
    cx.restore(); cx.shadowBlur = 0;
    const wave = (sec / CT % 8) / 4, ig = -1;   // count 2: tiny sparks ignite on every node
    N.forEach(([x, y, d]) => { const gg = Math.exp(-Math.pow((d / 3 - wave) / .12, 2)); let a = (.25 + .75 * gg) * .6, rr = R * (.05 + .07 * gg) * 2;
      if (ig >= 0) { const f = Math.exp(-ig * 4); a = 1; rr = R * (.2 + .35 * f) * (.8 + .35 * Math.pow(.5 + .5 * Math.sin(ig * 34 + d * 7), 2)) / Math.max(sc, .35) * sc; }
      const X = x * R * sc, Y = -y * R * sc; const grd = cx.createRadialGradient(X, Y, 0, X, Y, rr); grd.addColorStop(0, `rgba(255,232,176,${a})`); grd.addColorStop(.4, `rgba(248,190,100,${.6 * a})`); grd.addColorStop(1, 'rgba(248,196,110,0)'); cx.fillStyle = grd; cx.beginPath(); cx.arc(X, Y, rr, 0, Math.PI * 2); cx.fill(); });
    if (g > .5) { const a = .8 * ez((g - .5) / .5), rr = R * (.3 + .35 * a); const grd = cx.createRadialGradient(0, 0, 0, 0, 0, rr); grd.addColorStop(0, `rgba(250,204,120,${a})`); grd.addColorStop(1, 'rgba(248,190,100,0)'); cx.fillStyle = grd; cx.beginPath(); cx.arc(0, 0, rr, 0, Math.PI * 2); cx.fill(); }   // the gathered point
    return false;
  }
  // ON count 4: the burst
  const b = s - POP, END8 = 3 * CT + .75 * CT, fin = 1 - ez((b - 4 * CT) / (.75 * CT));   // count 8 flash, gone a quarter count early
  cx.globalCompositeOperation = 'lighter';
  if (b < .3) { const a = 1 - ez(b / .3), rr = R * (1.5 + 3.5 * ez(b / .12)); const grd = cx.createRadialGradient(0, 0, 0, 0, 0, rr); grd.addColorStop(0, `rgba(240,170,70,${.35 * a})`); grd.addColorStop(1, 'rgba(240,160,60,0)'); cx.fillStyle = grd; cx.beginPath(); cx.arc(0, 0, rr, 0, Math.PI * 2); cx.fill(); }
  const head = (st, t) => { const d = sd(st.D, t); return [Math.cos(st.a) * d * R, (-Math.sin(st.a) * d + sfall(t)) * R]; };
  const lifeA = 1 - ez((b - .45) / .75), hb = .35 + .65 * ez(b / .1);   // hb: the crowded centre doesn't add up to white in the first instant   // heads burn through count 6, then fade by count 7
  if (lifeA > 0) for (const st of STARS) {
    const span = .1 + .25 * ez(b / .5), n = 12; let [px, py] = head(st, b);
    for (let k = 1; k <= n; k++) { const tt = b - span * k / n; if (tt < 0) break; const [qx, qy] = head(st, tt), f = 1 - k / n;
      cx.strokeStyle = GOLD(.5 * f * f * lifeA * hb, f); cx.lineWidth = Math.max(1, R * .07 * st.m * (.4 + .6 * f)); cx.beginPath(); cx.moveTo(px, py); cx.lineTo(qx, qy); cx.stroke(); px = qx; py = qy; }
    const [hx, hy] = head(st, b), tw = .8 + .2 * Math.sin(b * 31 + st.a * 7), rr = R * .15 * st.m * tw, ha = lifeA * hb;
    const grd = cx.createRadialGradient(hx, hy, 0, hx, hy, rr * 2.2); grd.addColorStop(0, `rgba(255,224,156,${ha})`); grd.addColorStop(.35, `rgba(246,184,92,${.6 * ha})`); grd.addColorStop(1, 'rgba(248,192,104,0)');
    cx.fillStyle = grd; cx.beginPath(); cx.arc(hx, hy, rr * 2.2, 0, Math.PI * 2); cx.fill(); }
  // count 6: every outer star breaks into a tiny six-point crackle, on the flower's axes
  const c6 = -1;   // r5: no crackle, nothing fancy
  if (c6 >= 0 && c6 < 1.2) { const a = 1 - ez((c6 - .3) / .7);
    for (const st of INN) { const [hx, hy] = head(st, 2 * CT);
      for (let k = 0; k < 6; k++) { const aa = k * Math.PI / 3 + Math.PI / 6, d = R * 1.5 * eo(c6 / .5) * st.m, x = hx + Math.cos(aa) * d, y = hy - Math.sin(aa) * d + R * .6 * c6 * c6, rr = R * .09 * (1 + .4 * Math.sin(c6 * 50 + k));
        cx.fillStyle = `rgba(255,220,150,${a})`; cx.beginPath(); cx.arc(x, y, rr, 0, Math.PI * 2); cx.fill(); } } }
  // glitter shed from the trails; on count 8 it flashes once and goes
  const fl8 = Math.exp(-Math.pow((b - 4 * CT - .05) / .08, 2));
  for (const q of []) { if (b < q.tb) continue; const st = INN[q.o], age = b - q.tb, [x0, y0] = head(st, q.tb), x = x0 + q.vx * R * (1 - Math.exp(-2 * age)), y = y0 + q.vy * R * (1 - Math.exp(-2 * age)) + R * .5 * age * age;
    const a = Math.min(1, age / .1) * (.35 + .65 * Math.pow(.5 + .5 * Math.sin(b * q.f + q.ph), 3)) * fin * (1 + 1.5 * fl8), rr = Math.max(.8, R * .045);
    cx.fillStyle = `rgba(255,214,140,${Math.min(1, a)})`; cx.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  cx.globalCompositeOperation = 'source-over';
  return b > 1.3;   // true once everything is gone
}
export function mountFlower(host, o = {}) {
  const cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:-300%;width:700%;height:700%;pointer-events:none;z-index:5';   // r2: the float is drawn in the canvas (the CSS float stepped in whole pixels)
  host.appendChild(cv); const cx = cv.getContext('2d');
  let t0 = performance.now(), clickT = -1, clock = null, alive = true, vis = true;
  new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe(cv);
  const frame = () => { if (!alive) return; requestAnimationFrame(frame); if (!vis) return;
    const W = Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1)); if (!W) return; if (cv.width !== W) cv.width = cv.height = W;
    const now = performance.now(); let s = -1;
    if (clickT >= 0) { s = (now - clickT) / 1000; if (clock) { const m = clock(); if (m > 0 && m < 7) s = m; } }   // follow the music's own clock
    const sec = (now - t0) / 1000, fy = -Math.cos(sec / 7.4 * Math.PI * 2) * 4 * W / cv.clientWidth;   // 4 px up and down every 7.4 s, like the moon
    if (drawFlower(cx, W, sec, s, o.style || 'B', .86, fy)) { alive = false; cv.remove(); } };
  frame();
  return { fly(clk) { if (clickT < 0) { clickT = performance.now(); clock = clk || null; } } };
}
