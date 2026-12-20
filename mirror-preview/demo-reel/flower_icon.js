// "Click here for sound" on the Demo Reel page (Sandy, Dec 19): her golden Flower of Life (S01-B-B3 r02, rated 5) at moon size.
// Idle: drawn, still, one slow breath every 8 counts (no turning, ever).
// Click = count 1 of the music (Almost Human, 100 BPM, 1 count = 0.6 s). The flower un-draws ON the counts:
//   count 1 the bounding circle, count 2 the outer ring (12 circles), count 3 the inner ring (6), count 4 the centre circle
//   becomes a small symmetrical puff of tiny gold sparks (6-fold, same centre and axes as the flower).
// Each step starts on its count and lands a quarter count early. Burst starts at 1.76 s so the sparks are flying ON count 4
// (same as the 14 Chapters snowflake). Look from seenik-library song01-intro/1-B-sacred-geometry-builds-01-18/B03_flower_of_life/scene.js.
const CT = .6, POP = 1.76, S3 = Math.sqrt(3);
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
export function drawFlower(cx, W, sec, s, style = 'B', fill = .86) {
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, W, W); cx.translate(W / 2, W / 2);
  const R = W * .5 / 1.6 * fill / 3;   // canvas is 160 % of the icon box
  const br = .5 - .5 * Math.cos(sec / CT / 8 * Math.PI * 2), gk = .85 + .15 * br;
  // what is still drawn: step k starts on count k+1 (k*0.6 s) and is gone a quarter count early (0.45 s later)
  const step = k => s < 0 ? 1 : 1 - ez((s - k * CT) / (.75 * CT));
  const pOuter = step(0), pr = [s < 0 ? 1 : 1 - ez((s - 1.5) / .26), step(2), step(1)];   // the centre circle shrinks to a point just before 4, into the sparks
  cx.lineCap = 'round';
  // symmetric un-draw: each arc shrinks from both ends toward its middle (ring circles toward the flower's centre; the bounding circle as 6 arcs)
  const arc = (x, y, r, a0, p, w, col, blur) => { if (p <= .002 || r <= .5) return; cx.beginPath(); cx.arc(x, y, r, a0 - p * Math.PI, a0 + p * Math.PI); cx.lineWidth = w; cx.strokeStyle = col; cx.shadowColor = 'rgba(241,180,90,.9)'; cx.shadowBlur = blur; cx.stroke(); };
  for (const pass of [0, 1]) {
    C.forEach(([x, y, k]) => { const a0 = Math.atan2(y, -x), rr = k === 0 ? R * (s < 0 ? 1 : 1 - ez((s - 1.5) / .26)) : R;   // centre circle shrinks into the sparks
      if (k === 0) { if (rr > .5) { cx.beginPath(); cx.arc(0, 0, rr, 0, Math.PI * 2); cx.lineWidth = pass ? Math.max(1, R * .035) : R * .16; cx.strokeStyle = pass ? `rgba(246,205,120,${gk})` : `rgba(168,106,38,${.13 * gk})`; cx.shadowColor = 'rgba(241,180,90,.9)'; cx.shadowBlur = pass ? R * .18 : 0; cx.stroke(); } return; }
      arc(x * R, -y * R, rr, a0, pr[k], pass ? Math.max(1, R * .035) : R * .16, pass ? `rgba(246,205,120,${gk})` : `rgba(168,106,38,${.13 * gk})`, pass ? R * .18 : 0); });
    for (let j = 0; j < 6; j++) arc(0, 0, 3 * R, j * Math.PI / 3 + Math.PI / 6, pOuter / 6, pass ? Math.max(1.2, R * .045) : R * .2, pass ? `rgba(246,205,120,${gk})` : `rgba(168,106,38,${.15 * gk})`, pass ? R * .22 : 0);
  }
  cx.shadowBlur = 0; const wave = (sec / CT % 8) / 4;
  N.forEach(([x, y, d]) => { const k = d < .5 ? 0 : d < 1.5 ? 1 : 2, v = s < 0 ? 1 : d > 2.1 ? pOuter : pr[k], g = Math.exp(-Math.pow((d / 3 - wave) / .12, 2)), a = v * (.25 + .75 * g);
    if (a < .02) return; const rr = R * (.05 + .07 * g) * 3; const grd = cx.createRadialGradient(x * R, -y * R, 0, x * R, -y * R, rr); grd.addColorStop(0, `rgba(255,242,208,${a})`); grd.addColorStop(1, 'rgba(255,242,208,0)'); cx.fillStyle = grd; cx.beginPath(); cx.arc(x * R, -y * R, rr, 0, Math.PI * 2); cx.fill(); });
  if (s >= POP) { const b = s - POP; cx.globalCompositeOperation = 'lighter';
    for (const q of STYLES[style].sp) { const t = b - q.dl; if (t <= 0) continue; const f = 1 - ez((t - .35) / .75); if (f <= 0) continue;
      const d = R * q.d * eo(t / .55), x = Math.cos(q.a) * d, y = -Math.sin(q.a) * d, tw = .8 + .2 * Math.sin(t * 28 + q.a * 3);
      const rr = R * .06 * q.s * (1 + .5 * Math.exp(-t * 9)), al = f * tw;
      const grd = cx.createRadialGradient(x, y, 0, x, y, rr * 2.6); grd.addColorStop(0, `rgba(255,238,196,${al})`); grd.addColorStop(.35, `rgba(246,192,104,${.65 * al})`); grd.addColorStop(1, 'rgba(246,192,104,0)');
      cx.fillStyle = grd; cx.beginPath(); cx.arc(x, y, rr * 2.6, 0, Math.PI * 2); cx.fill();
      if (q.st) { cx.strokeStyle = `rgba(255,236,190,${.8 * al})`; cx.lineWidth = Math.max(1, R * .02); const L = rr * 2.4; cx.beginPath();   // tiny 6-point star, on the flower's axes
        for (let i = 0; i < 3; i++) { const aa = i * Math.PI / 3; cx.moveTo(x - Math.cos(aa) * L, y - Math.sin(aa) * L); cx.lineTo(x + Math.cos(aa) * L, y + Math.sin(aa) * L); } cx.stroke(); } }
    cx.globalCompositeOperation = 'source-over'; }
  return s >= POP + 1.4;   // true once everything is gone
}
export function mountFlower(host, o = {}) {
  const cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:-30%;width:160%;height:160%;pointer-events:none;animation:wsnowFloat 7.4s ease-in-out infinite';
  host.appendChild(cv); const cx = cv.getContext('2d');
  let t0 = performance.now(), clickT = -1, clock = null, alive = true, vis = true;
  new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe(cv);
  const frame = () => { if (!alive) return; requestAnimationFrame(frame); if (!vis) return;
    const W = Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1)); if (!W) return; if (cv.width !== W) cv.width = cv.height = W;
    const now = performance.now(); let s = -1;
    if (clickT >= 0) { s = (now - clickT) / 1000; if (clock) { const m = clock(); if (m > 0 && m < 4) s = m; } }   // follow the music's own clock
    if (drawFlower(cx, W, (now - t0) / 1000, s, o.style || 'B')) { alive = false; cv.remove(); } };
  frame();
  return { fly(clk) { if (clickT < 0) { clickT = performance.now(); clock = clk || null; } } };
}
