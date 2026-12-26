/* The 14 chapters: one a screen, swiped left and right. The film plays with its sound; the kaleidoscope and the stock footage run with it. Press any picture and it fills the phone. */
(() => {
  const P = Phone, D = DATA, view = document.getElementById('chapters'), sc = view.querySelector('.scroller'), STEP0 = 393; track = P.el('<div class="track"></div>'); let Z = .94, STEP = STEP0; sc.appendChild(track);
  const big = document.getElementById('big'), nn = n => String(n).padStart(2, '0');
  /* Spotify and play: two balls of the same size and the same light (Sandy, Dec 25) */
  const spotify = '<svg viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="sg" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#9dffb9"/><stop offset=".42" stop-color="#1ed760"/><stop offset="1" stop-color="#07501f"/></radialGradient></defs><circle cx="32" cy="32" r="31" fill="url(#sg)"/><g fill="none" stroke="#fff" stroke-linecap="round"><path d="M17 26.5c9.5-3 21-2.2 30 2.8" stroke-width="4.2"/><path d="M19 34.3c7.8-2.3 17-1.6 24.2 2.3" stroke-width="3.5"/><path d="M20.8 41.5c6.1-1.7 13-1.2 18.6 1.8" stroke-width="2.9"/></g></svg>';
  const way = s => `<a href="${s.spotify}" target="_blank" rel="noopener" aria-label="Listen on Spotify">${spotify}</a>`;
  /* the song's number, its name and its length, taken from Sandy's own line: "Song 03 · Sunflower Dance (3:04)" */
  const song = l => { const [n, ...r] = l.split(' · '), t = r.join(' · '); return [n, t.replace(/\s*\([\d:]+\).*/, ''), /\(([\d:]+)\)/.exec(t)[1]]; };
  const at = (x, y, w, h) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px;`;
  const list = D.songs.map((s, i) => { const n = nn(i + 1), [no, title, len] = song(s.line), k = s.kal, still = k.img || 's' + n;
    const kal = k.video ? `<video class="free" data-m="m/${k.video}.mp4" poster="i/${k.img}.jpg" muted loop playsinline preload="none"></video>` : k.img && !k.src ? `<img src="i/${k.img}.jpg" alt="" loading="lazy">` : '<canvas width="480" height="480"></canvas>';
    const e = P.el(`<div class="chap"><div class="in">
      <small class="num" style="top:16px">${no}</small><h2 class="mid" style="top:44px">${s.name}</h2><small class="song" style="top:92px">${title} · ${len}</small><button class="gdot" aria-label="Read about ${s.name}" style="left:168.5px;top:110px"><i></i><i></i><i></i></button>
      <div class="pic round zoomable" data-as="3D asset" style="${at(20, 170, 232, 232)}"><video class="hero" data-m="m/S${n}.mp4" poster="i/c${n}.jpg" loop playsinline preload="none"></video></div><small class="nm fade" style="left:20px;top:409px;width:232px">3D asset</small>
      <div class="pic round zoomable" data-as="Kaleidoscope" style="${at(264, 170, 109, 109)}">${kal}</div><small class="nm side fade" style="top:285px">Kaleidoscope</small>
      <div class="pic zoomable wide" data-as="Stock footage" style="${at(262, 320, 111, 62.4)}border-radius:10px;overflow:hidden">${s.stock ? `<video class="stock" data-m="m/S${n}_stock.mp4" poster="i/s${n}.jpg" muted loop playsinline preload="none"></video>` : `<img src="i/s${n}.jpg" alt="" loading="lazy">`}</div><small class="nm side fade" style="top:409px">Stock footage</small>
      <div class="board zoomable wide" data-as="Storyboard" style="${at(20, 436, 353, (353 / s.board).toFixed(1))}"><img src="i/b${n}.jpg" alt="Storyboard" loading="lazy" decoding="sync" style="display:block;width:100%;height:100%"></div><small class="nm fade" style="left:20px;top:${(443 + 353 / s.board).toFixed(1)}px;width:353px">Storyboard</small>
      <div class="ways fade">${s.previs ? `<div class="pv" role="button" tabindex="0">${way(s)}${P.red}pre-visualization</div>` : way(s)}</div>
      ${k.src ? `<video class="hid src" data-m="m/${k.src}.mp4" muted loop playsinline preload="none"></video>` : ''}</div></div>`);
    track.appendChild(e); const q = c => e.querySelector(c), c = { e, in: e.firstElementChild, hero: P.media(q('.hero')), canvas: q('canvas'), stock: q('.stock'), films: [...e.querySelectorAll('video')], still };
    c.hero.loud = true; c.from = q('.src') || c.stock; c.side = c.films.filter(v => v !== c.hero); c.side.forEach(v => { v.muted = true; }); return c; });
  const dots = P.el(`<div class="dots" style="position:absolute;left:0;right:0">${''}</div>`); dots.innerHTML = P.el(P.dots(14)).innerHTML; view.appendChild(dots);
  const marks = i => [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
  view.appendChild(P.header(() => P.back(() => P.go('story', true))));

  const on = P.el(`<button class="on-go go" aria-label="Next chapter">${P.arrow}</button>`); view.appendChild(on); on.addEventListener('click', () => pg.to(Math.min(13, pg.at() + 1)));
  const lay = () => { STEP = P.W; Z = Math.min(1, (P.H - 6) / 702); const side = (P.W - 393 * Z) / 2, top = (P.H - 702 * Z) / 2 - 9; list.forEach(c => { c.e.style.width = STEP + 'px'; c.in.style.transform = `translate(${side}px,${top + 8}px) scale(${Z})`; }); dots.style.top = P.H - 22 + 'px'; on.style.top = P.H - 54 + 'px'; };

  let cur = -1, open = null, held = false;
  const picked = i => { marks(i); on.classList.toggle('off', i > 12); };
  const run = c => { held = false; P.play(c.hero); };
  /* the pictures of this chapter and the two on either side are fetched and unpacked before they are swiped to; the storyboard used to come in late (Sandy, Dec 26) */
  const ahead = i => list.forEach((c, k) => { if (Math.abs(k - i) > 2) return; c.e.querySelectorAll('img').forEach(m => { m.loading = 'eager'; if (m.decode) m.decode().catch(() => {}); }); });
  const at_ = i => { if (i === cur) return; const old = list[cur]; cur = i; picked(i);
    if (old) { P.fade(old.hero, .6); old.side.forEach(v => v.pause()); }
    list.forEach((c, k) => c.films.forEach(v => { if (Math.abs(k - i) <= 1) { v.preload = 'auto'; P.source(v, v.dataset.m); } else P.drop(v); }));
    ahead(i); const c = list[i]; if (!c) return; c.hero._want = () => cur === i && !held && P.view === 'chapters'; try { c.films.forEach(v => { if (v.readyState) v.currentTime = 0; }); } catch (e) {} run(c); };
  /* one swipe slides one chapter to its place; its film starts when it stands there, so nothing disturbs the slide */
  const pg = P.pagers.chapters = P.pager(sc, track, { axis: 'x', count: 14, at: i => i * STEP, relay: () => lay(), pick: picked, land: i => { if (P.view === 'chapters') at_(i); }, locked: () => !!open });

  /* one kaleidoscope for all chapters: an 8-fold mirror of a wedge from the centre of the clip (the same as on the computer version); it never turns */
  const kaleido = (() => { const gc = document.createElement('canvas'); gc.width = gc.height = 960; const gl = gc.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true }); if (!gl) return null;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision highp float;varying vec2 v;uniform sampler2D t;const float N=8.;void main(){float r=length(v);float a=atan(v.y,v.x);float w=3.14159265/N;a=mod(a,2.*w);a=abs(a-w);vec2 q=vec2(cos(a),sin(a))*r*.48;vec3 c=texture2D(t,vec2(.5+q.x*.5625,.5-q.y)).rgb;float m=1.-smoothstep(.985,1.,r);gl_FragColor=vec4(c*m,m);}'));
    gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const lp = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR));
    return (from, to, size) => { try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, from); } catch (e) { return; } gl.viewport(0, 960 - size, size, size); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); if (to.width !== size) to.width = to.height = size; const x = to.getContext('2d'); x.clearRect(0, 0, size, size); x.drawImage(gc, 0, 0, size, size, 0, 0, size, size); }; })();
  const stills = i => { const c = list[i]; if (!c || !c.canvas || c.drawn || !kaleido) return; c.drawn = 1; const im = new Image(); im.onload = () => { if (c.drawn === 1) kaleido(im, c.canvas, 480); }; im.src = `i/${c.still}.jpg`; };

  /* the side pictures follow the film: they pause with it and stay on its clock (the free ones just run beside it) */
  let last = 0; const frame = now => { if (P.view !== 'chapters') return; requestAnimationFrame(frame); if (now - last < 32) return; last = now; const c = list[cur]; if (!c || pg.moving()) return; [cur - 1, cur, cur + 1].forEach(stills);
    c.side.forEach(v => { if (c.hero.paused) { if (!v.paused) v.pause(); return; } if (v.paused && v.readyState > 1) v.play().catch(() => {}); if (!v.classList.contains('free') && cur !== 13 && !v.seeking && Math.abs(v.currentTime - c.hero.currentTime) > .2 && c.hero.currentTime < v.duration - .1) v.currentTime = c.hero.currentTime; });
    if (c.canvas && kaleido && c.from.readyState > 1 && (!c.from.paused || c.drawn === 1)) { c.drawn = 2; kaleido(c.from, c.canvas, open && open.contains(c.canvas) ? 960 : 480); } };

  /* a picture fills the phone where it stands, so the film and its music never stop. Wide pictures lie sideways while the phone is upright */
  const pan = { x: 0, y: 0, s: 1 }, flat = () => { pan.x = pan.y = 0; pan.s = 1; big.classList.remove('near'); };
  const fill = () => { if (!open) return; open.style.transform = ''; const r = open.getBoundingClientRect(), q = r.width / open.offsetWidth, W = innerWidth, H = innerHeight, wide = open.classList.contains('wide'), side = wide && P.tall();
    const w = r.width, h = r.height, k = wide ? (side ? Math.min(H / w, W / h) : Math.min(W / w, H / h)) : Math.min(W, H) * .97 / w;
    const dx = (W / 2 - (r.left + w / 2)) / q, dy = (H / 2 - (r.top + h / 2)) / q; return `translate(${dx + pan.x / q}px,${dy + pan.y / q}px) scale(${pan.s})${side ? ' rotate(90deg)' : ''} scale(${k})`; };
  const shut = () => { if (!open) return; const o = open; flat(); open = null; view.classList.remove('opened'); big.classList.remove('on'); o.classList.add('moving'); o.style.transform = ''; setTimeout(() => o.classList.remove('moving', 'full'), 460); };
  const show = z => { flat(); open = z; const t = fill(); z.classList.add('full'); void z.offsetWidth; z.classList.add('moving'); view.classList.add('opened'); z.style.transform = t; setTimeout(() => z.classList.remove('moving'), 460);
    big.innerHTML = `<button class="x" aria-label="Close">×</button>${z.classList.contains('wide') ? '' : `<h3 style="top:${Math.min(innerHeight - 40, innerHeight / 2 + Math.min(innerWidth, innerHeight) / 2 + 22)}px">${z.dataset.as}</h3>`}`; big.classList.add('on'); P.step(shut); };
  P.resized.push(() => { if (open) { open.classList.remove('moving'); open.style.transform = fill(); } });
  big.addEventListener('click', e => { if (e.target.closest('.x')) P.back(shut); });

  /* two fingers make an open picture bigger, one finger moves it; pinching it small again puts it back */
  const pts = new Map(); let grip = null, slid = false;
  const hold = () => { const a = [...pts.values()], n = a.length; if (!n) { grip = null; return; } const x = a.reduce((s, p) => s + p.x, 0) / n, y = a.reduce((s, p) => s + p.y, 0) / n; return { n, x, y, d: n > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0 }; };
  const place = () => { const mx = Math.max(0, (pan.s - 1) * innerWidth / 2), my = Math.max(0, (pan.s - 1) * innerHeight / 2); pan.x = P.clamp(pan.x, -mx, mx); pan.y = P.clamp(pan.y, -my, my); open.classList.remove('moving'); open.style.transform = fill(); };
  view.addEventListener('pointerdown', e => { if (!open) return; if (!pts.size) slid = false; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); grip = hold(); });
  addEventListener('pointermove', e => { if (!open || !pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); const g = hold(), o = grip; if (!o || o.n !== g.n) { grip = g; return; }
    if (g.n === 1 && pan.s <= 1.01) return; if (g.n > 1 || Math.hypot(g.x - o.x, g.y - o.y) > 3) slid = true; if (!slid) return;
    const s = g.n > 1 ? P.clamp(pan.s * g.d / o.d, 1, 5) : pan.s, k = s / pan.s, cx = innerWidth / 2, cy = innerHeight / 2; pan.x = g.x - cx - (o.x - cx - pan.x) * k; pan.y = g.y - cy - (o.y - cy - pan.y) * k; pan.s = s; grip = g; big.classList.toggle('near', s > 1.04); place(); });
  ['pointerup', 'pointercancel'].forEach(k => addEventListener(k, e => { if (pts.delete(e.pointerId)) grip = hold(); }));

  /* the write-up waits inside the little glowing dot under the name (the Artist page's own dot): a press and it grows out of the dot over everything, a tap or a swipe and it goes back in. The film plays on */
  const says = P.el('<div class="says" role="dialog"><div><small class="k"></small><h2></h2><p></p></div></div>'); view.appendChild(says); let wx = 0, wy = 0;
  const hushWords = () => says.classList.remove('on');
  const tell = (d, o) => { const r = d.getBoundingClientRect(), [k, h, t] = says.firstChild.children; k.textContent = o.line; h.textContent = o.name; t.textContent = o.say;
    says.style.setProperty('--at', `${(r.left + r.width / 2) / P.S}px ${(r.top + r.height / 2) / P.S}px`); void says.offsetWidth; says.classList.add('on'); P.step(hushWords); };
  const shutWords = () => { if (says.classList.contains('on')) P.back(hushWords); }; says.addEventListener('click', shutWords); says.addEventListener('touchstart', e => { wx = e.touches[0].clientX; wy = e.touches[0].clientY; }, { passive: true });
  says.addEventListener('touchend', e => { const t = e.changedTouches[0]; if (Math.hypot(t.clientX - wx, t.clientY - wy) > 24) shutWords(); }, { passive: true });

  const toggle = c => { if (c.hero.paused) run(c); else { held = true; c.hero.pause(); } };
  sc.addEventListener('click', e => { const c = list[cur], box = e.target.closest('.chap'); if (!c) return; if (e.target.closest('a')) { held = true; c.hero.pause(); return; }
    if (open) { if (slid) slid = false; else toggle(c); return; }
    if (box && box !== c.e) { pg.to(list.findIndex(o => o.e === box)); return; }
    if (e.target.closest('.pv')) { held = true; c.hero.pause(); P.watch(D.songs[cur].previs); return; }
    const g = e.target.closest('.gdot'); if (g) { tell(g, D.songs[cur]); return; }
    const z = e.target.closest('.zoomable'); if (z) show(z); else toggle(c); });

  let ready = false;
  P.openChapter = (i, quiet) => { lay(); /* this press lets every chapter's film play with sound later, when it is swiped to */ if (!ready) { ready = true; list.forEach(c => c.hero.load()); }
    cur = -1; P.go('chapters', quiet); pg.jump(i); at_(i); requestAnimationFrame(frame); };
  P.leave.chapters = () => { shut(); hushWords(); list.forEach(c => { P.fade(c.hero); c.side.forEach(v => v.pause()); }); setTimeout(() => { if (P.view !== 'chapters') { list.forEach(c => c.films.forEach(P.drop)); cur = -1; } }, 1500); };
  P.uploaded(D.songs[0].previs); lay();
})();
