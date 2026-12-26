/* The story: Sandy's arc with room above and below it; the part we look at stands in the centre and is lit, its neighbours show partly, dim (Sandy, Dec 25). It moves by itself with Almost Human (100 BPM, 8 counts a part, count 1 at 0:00), a finger can take over at any time.
   One more swipe after The Remembrance brings the DNA of the 14 chapters. */
(() => {
  const P = Phone, D = DATA, view = document.getElementById('story'), sc = view.querySelector('.scroller'), au = P.media(document.getElementById('music')); au.loud = au.baked = true;
  const AR = 4122 / 1127, PC = [.136, .3955, .6396, .865], EDGE = [-.06, .26, .5446, .7365, 1.06], PART = 4.8; let H = 400, WIDE, X = [0, 1, 2, 3];
  const box = P.el(`<div class="arcbox"><img src="i/arc_whole.webp" alt="" draggable="false"></div>`), img = box.firstChild;
  const pin = P.el(`<div class="pinned"><i class="shade"></i><i class="shade"></i><div class="fit"><div class="mid" style="top:58px"><h1>The 14 Chapters</h1></div>${D.parts.map(p => `<div class="words"><h3>${p[0]}<em>${p[1]}</em></h3><p>${p[2]}</p></div>`).join('')}<div class="mid" style="bottom:31px">${P.dots(4)}</div>${P.next('14 Chapters', 'todna')}</div></div>`);
  const words = [...pin.querySelectorAll('.words')], shade = [...pin.querySelectorAll('.shade')];

  /* the DNA, exactly as Sandy chose it: two gold strands, the chapters on one of them, the names in two straight columns */
  const dna = () => { const s = 45.4, y0 = 130, A = 50, ph = y => ((y - y0) / s - 6.5) * Math.PI / 3, w = (y, k) => 196.5 + k * A * Math.sin(ph(y)), lo = y0 - 24, hi = y0 + 13 * s + 24;
    const part = (k, front, st) => { let q = '', d = ''; for (let y = lo; y <= hi; y += 1) { const f = k * Math.cos(ph(y)) > 0; if (f === front) d += (d ? 'L' : 'M') + w(y, k).toFixed(1) + ' ' + y; if ((f !== front || y + 1 > hi) && d) { q += `<path d="${d}" ${st}/>`; d = ''; } } return q; };
    let rungs = ''; for (let y = lo + 4; y <= hi; y += s / 4) if (Math.abs(w(y, 1) - w(y, -1)) > 14) rungs += `<path d="M${w(y, -1).toFixed(1)} ${y}H${w(y, 1).toFixed(1)}" stroke="#e7b765" stroke-width="1" opacity=".42"/>`;
    const back = 'stroke="#9a783d" stroke-width="2"';
    return `<svg style="position:absolute;left:0;top:0" width="393" height="760" viewBox="0 0 393 760" fill="none" stroke-linecap="round">${part(1, false, back)}${part(-1, false, back)}${rungs}${[1, -1].map(k => part(k, true, 'stroke="#000" stroke-width="8"') + part(k, true, 'stroke="#f2c878" stroke-width="3"')).join('')}</svg>`
      + D.songs.map((c, i) => { const y = y0 + i * s, x = w(y, 1), left = x > 196.5, n = i + 1;
        return `<button class="orb" data-n="${i}" style="top:${y - 22.5}px"><i style="left:${x - 19}px;background-image:url(i/t${String(n).padStart(2, '0')}.jpg)"></i><span style="${left ? `left:${196.5 - A - 14 - 200}px;text-align:right` : `left:${196.5 + A + 14}px`}">${left ? `${c.name}&ensp;<em>${n}</em>` : `<em>${n}</em>&ensp;${c.name}`}</span></button>`; }).join('')
      + '<i style="position:absolute;left:121.5px;top:80px;width:100px;height:100px;border-radius:50%;mix-blend-mode:screen;pointer-events:none;background:radial-gradient(closest-side,#ffe6b000 42%,#ffe0a0a0 44%,#e7b7653a 66%,#0000 100%)"></i>'; };
  const page = P.el(`<div class="dna"><div class="fit"><div class="mid" style="top:58px"><h1>14 Chapters</h1></div><div class="strand" style="left:0;top:0;width:393px;height:760px;transform-origin:196.5px 106px">${dna()}</div>${P.next('Start from the beginning', 'start')}</div></div>`);
  const track = P.el('<div class="track"></div>'); track.append(box, page); sc.append(track, pin); view.appendChild(P.header(() => P.back(() => { if (where() > 3.5 && !direct) pg.to(3); else P.go('home', true); })));

  const strand = page.querySelector('.strand'), HK = 1.0331; let direct = false, auto = false, deep = false; const rise = () => { deep = false; auto = false; pg.to(3); };   /* the DNA is one step further than the story it follows */
    /* HK: the whole picture is this much taller than the old crop, so the art itself keeps the size Sandy likes */
  /* the chapter names: 15, or less where the phone draws letters larger, so that the longest keeps 20 to the edge of the glass */
  const names = k => { const all = [...page.querySelectorAll('.orb span')]; page.style.setProperty('--ds', '15px'); all.forEach(e => e.style.width = 'max-content'); const w = Math.max(...all.map(e => e.offsetWidth)); all.forEach(e => e.style.width = '200px'); if (w) page.style.setProperty('--ds', Math.min(15, 15 * (176.5 / k - 64) / w).toFixed(2) + 'px'); };
  const lay = () => { H = P.clamp((P.H - 280) * .7, 230, 340); const top = 80 + (P.H - 62 - 100 - 80 - H) / 2; WIDE = H * HK * AR; X = PC.map(p => (p - PC[0]) * WIDE); const room = P.H - 172, k = Math.min(.82, room / 638); strand.style.transform = `translateY(${98 - 106 + (room - 638 * k) / 2}px) scale(${k})`; names(k); box.style.width = X[3] + P.W + 'px'; pin.style.width = P.W + 'px'; page.style.left = X[3] + P.W + 'px'; page.style.width = P.W + 'px';
    Object.assign(img.style, { left: P.W / 2 - PC[0] * WIDE + 'px', top: top + 'px', width: WIDE + 'px', height: H * HK + 'px' }); shade.forEach(e => Object.assign(e.style, { top: top - 1 + 'px', height: H * HK + 2 + 'px', width: P.W + 'px' })); };

  /* u = 0..3 the four parts, 4 = the DNA */
  const pos = u => u >= 3 ? X[3] + (u - 3) * P.W : X[Math.floor(u)] + (u % 1) * (X[Math.floor(u) + 1] - X[Math.floor(u)]);
  /* what moves along with the arc: the words' page leaves with The Remembrance, and the light, a window as wide as the part, slides with the story */
  const along = x => { let i = 0; while (i < 2 && x >= X[i + 1]) i++; const f = P.clamp((x - X[i]) / (X[i + 1] - X[i])), mix = a => a[i] + (a[i + 1] - a[i]) * f, at = e => P.W / 2 + (e - mix(PC)) * WIDE;
    return [[pin, `translate3d(${-Math.max(0, x - X[3])}px,0,0)`], [shade[0], `translate3d(${at(mix(EDGE.slice(0, 4))) - P.W + 18}px,0,0)`], [shade[1], `translate3d(${at(mix(EDGE.slice(1))) - 18}px,0,0)`]]; };
  const pg = P.pagers.story = P.pager(sc, track, { axis: 'x', count: 5, at: i => pos(i), paint: along, relay: () => lay(), free: () => auto, start: () => { auto = false; }, land: i => { if (i === 4 && !deep) { deep = true; P.step(rise); } else if (i < 4 && deep) { deep = false; P.forget(f => f === rise); } } }), where = () => pg.u();
  const paint = u => { words.forEach((w, i) => { const d = i === 3 ? Math.max(0, 3 - u) : Math.abs(u - i); w.style.opacity = P.clamp(1.15 - d * 2.6).toFixed(3); }); P.mark(pin, Math.min(3, Math.round(u))); };

  /* the music's own clock, smoothed (the phone reports it in steps) */
  let t0 = null, lastC = -1; const clock = () => { const n = performance.now() / 1000, c = au.currentTime; if (c !== lastC) { lastC = c; if (t0 == null || Math.abs(n - t0 - c) > .15) t0 = n - c; else t0 += (n - c - t0) * .08; } return Math.max(0, n - t0); };
  /* each part holds for 4 counts, then the arc glides over 4 counts and lands on the next part exactly on count 1; it rests on The Remembrance */
  const path = t => { if (t >= 3 * PART) return 3; const k = Math.floor(t / PART), f = t / PART - k; return k + P.ease((f - .5) * 2); };
  const frame = () => { if (P.view !== 'story') return; requestAnimationFrame(frame); if (auto && !au.paused && !au._out) { const x = pos(path(clock())); pg.put(x); if (x >= X[3]) { auto = false; pg.jump(3); } } const u = where(); paint(u); quiet(u); };
  /* on the DNA the music sinks away; back in the story it rises again */
  let sunk = false; const quiet = u => { if (u > 3.35 && !sunk) { sunk = !au.paused || direct; P.fade(au, 1.6); } else if (u < 3.1 && sunk) { sunk = false; if (direct) { direct = false; if (!au.paused) return; } P.play(au); } };

  /* a tap pauses the story and its music, another plays it on */
  const press = e => { if (e.target.closest('#todna')) { auto = false; pg.to(4); return; } sunk = false; if (au.paused) { P.play(au); t0 = null; } else au.pause(); }; box.addEventListener('click', press); pin.addEventListener('click', press);
  page.addEventListener('click', e => { const o = e.target.closest('.orb'); if (o) P.openChapter(+o.dataset.n); else if (e.target.closest('#start')) P.openChapter(0); });

  P.openDNA = quiet => { lay(); deep = direct = sunk = true; auto = false; P.go('story', quiet); pg.jump(4); paint(4); };
  P.openStory = quiet => { lay(); deep = direct = sunk = false; auto = true; t0 = null; lastC = -1; au.currentTime = 0; P.play(au); pg.jump(0); paint(0); P.go('story', quiet); };
  P.enter.story = from => { requestAnimationFrame(frame); if (from === 'chapters') { auto = false; pg.jump(4); } };
  P.leave.story = () => { P.fade(au); sunk = true; auto = false; };
})();
