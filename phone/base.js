/* Shared by every page of the phone site: the screen (393 wide, as tall as the phone allows), moving between views, one sound at a time, the sound button. */
const Phone = (() => {
  const app = document.getElementById('app'), views = [...document.querySelectorAll('.view')], order = ['studio', 'home', 'artist', 'story', 'chapters'];
  const P = { S: 1, W: 393, H: 760, view: 'artist', leave: {}, enter: {}, resized: [], pagers: {} };
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = x => (x = clamp(x), x * x * (3 - 2 * x));

  /* S = how much the drawing is scaled; W x H = the phone's screen in the drawing's own pixels. The pages fill the whole width: H is 660 on Sandy's Samsung inside the Claude app, about 850 on a tall phone */
  const size = () => {
    const w = innerWidth, h = innerHeight; if (!w || !h) return;
    P.S = Math.min(w / 393, h / 630); P.W = w / P.S; P.H = h / P.S;
    app.style.width = P.W + 'px'; app.style.height = P.H + 'px'; app.style.setProperty('--H', P.H + 'px'); app.style.transform = `scale(${P.S})`;
    P.resized.forEach(f => f());
  };
  addEventListener('resize', size);
  /* the end of a soft arrival: the opening's page is put away unseen. (It used to slide off to the right on top of the new page: Sandy's "black swipe", Dec 26) */
  P.unsoft = () => { const a = document.getElementById('artist'); a.style.transition = 'none'; document.body.classList.remove('soft'); void a.offsetWidth; requestAnimationFrame(() => { a.style.transition = ''; }); };

  /* The phone's own Back (Sandy, Dec 26: closing a film closed the whole website). Everything that opens is one step in the browser's history: a page, a film, a picture, a write-up.
     Back takes the last step back, exactly like the page's own back arrow and ×, which use the same way. A step that no longer leads anywhere (null) is passed over */
  const steps = []; let going = 0; try { history.replaceState({ n: 0 }, ''); } catch (e) {}
  P.step = f => { steps.push(f); try { history.pushState({ n: steps.length }, ''); } catch (e) {} };
  P.back = other => { if (!steps.length) { if (other) other(); return; } const t = performance.now(); if (t - going < 600) return; going = t; history.back(); };
  P.forget = test => steps.forEach((f, i) => { if (f && test(f)) steps[i] = null; });
  addEventListener('popstate', e => { going = 0; const n = (e.state && e.state.n) || 0; if (n > steps.length) { while (steps.length < n) steps.push(null); return; } let did = false; while (steps.length > n) { const f = steps.pop(); if (f) { did = true; f(); } } if (!did && n) history.back(); });

  /* the next view comes in from the right, going back brings the last one from the left. quiet = this is a step back, or the way out of the opening */
  const go = (to, quiet) => {
    if (to === P.view) return; const from = P.view; if (!quiet) P.step(() => from === 'artist' ? P.openArtist('', true) : go(from, true)); P.view = document.body.dataset.view = to;
    if (P.leave[from]) P.leave[from](to);
    views.forEach(v => { v.classList.toggle('on', v.id === to); v.classList.toggle('left', v.id !== to && (to === 'explainer' ? v.id === 'home' || v.id === 'studio' : v.id !== 'explainer' && order.indexOf(v.id) < order.indexOf(to))); });
    if (P.enter[to]) P.enter[to](from);
  };

  /* One slide = one movement (Sandy, Dec 25: "It jerks and then lands"). The browser's own scrolling, its snapping and a second scroll of ours used to run on top of each other; now nothing scrolls:
     the pages lie on one track, the track follows the finger, and when the finger lets go ONE animation carries it on, with the finger's own speed, to the page's place. It never goes past and never comes back.
     box = where the finger moves, track = what moves, o: axis, count, at(i) = a page's place, paint(x) = [[element, transform]] of what else moves along, start(), pick(i) when the finger lets go, land(i) when it stands still, locked() */
  const pager = (box, track, o) => {
    const Y = o.axis === 'y', SKIP = '.hit,.tl u', all = x => [[track, `translate3d(${Y ? '0,' + -x + 'px' : -x + 'px,0'},0)`], ...(o.paint ? o.paint(x) : [])];
    let x = 0, now = 0, run = null, g = null, wheel = 0;
    const put = v => { x = v; all(v).forEach(([e, t]) => { e.style.transform = t; }); };
    const live = () => { if (!run) return x; const m = new DOMMatrix(getComputedStyle(track).transform); return -(Y ? m.m42 : m.m41); };
    const stop = () => { if (!run) return; const v = live(), r = run; run = null; r.forEach(a => { a.onfinish = null; a.cancel(); }); put(v); };
    const u = (v = live()) => { let i = 0; while (i < o.count - 2 && v >= o.at(i + 1)) i++; return clamp(i + (v - o.at(i)) / (o.at(i + 1) - o.at(i)), 0, o.count - 1); };
    const land = i => { now = i; if (o.land) o.land(i); };
    const jump = i => { stop(); now = i; put(o.at(i)); };
    /* speed = design pixels a millisecond, in the direction of the numbers */
    const to = (i, speed = 0) => { stop(); i = clamp(i, 0, o.count - 1); const a = x, b = o.at(i), D = Math.abs(b - a); if (o.pick) o.pick(i); if (D < .5) { put(b); land(i); return; }
      const v = Math.max(0, speed * Math.sign(b - a)), T = clamp(v ? Math.min(3 * D / v, 460) : 460, 240, 460), easing = `cubic-bezier(.25,${Math.min(1, .25 * v * T / D).toFixed(3)},.35,1)`, from = all(a), t0 = document.timeline.currentTime;
      run = all(b).map(([e, t], k) => { const m = e.animate([{ transform: from[k][1] }, { transform: t }], { duration: T, easing, fill: 'both' }); m.startTime = t0; return m; }); now = i;
      run[0].onfinish = () => { const r = run; run = null; put(b); r.forEach(m => m.cancel()); land(i); }; };
    const spot = e => { const t = e.touches[0]; return { p: (Y ? t.clientY : t.clientX) / P.S, q: (Y ? t.clientX : t.clientY) / P.S, t: e.timeStamp }; };
    const drop = () => { const d = g; g = null; if (!d || !d.on) return; const l = d.pts, z = l[l.length - 1]; let f = l[0]; for (const s of l) if (z.t - s.t <= 90) { f = s; break; }
      const v = d.end - z.t > 70 || z.t === f.t ? 0 : -(z.p - f.p) / (z.t - f.t), w = u(x), dx = x - d.x0, dir = Math.abs(v) > .18 ? Math.sign(v) : Math.abs(dx) > 14 ? Math.sign(dx) : 0;
      to(w % 1 < .001 || w % 1 > .999 ? Math.round(w) : dir > 0 ? Math.ceil(w) : dir < 0 ? Math.floor(w) : Math.round(w), v); };
    box.addEventListener('touchstart', e => { if (e.touches.length > 1) { /* a second finger is a zoom, never a swipe */ if (g && g.on) to(now); g = null; return; } if ((o.locked && o.locked()) || e.target.closest(SKIP)) return; const s = spot(e); g = { s, on: false, pts: [] }; if (run) { /* caught in mid slide: it stays under the finger */ stop(); g.on = true; grab(s); } }, { passive: true });
    const grab = s => { const w = u(x), k = Math.round(w), exact = Math.abs(w - k) < .002; g.x0 = x; g.p0 = s.p; g.lo = o.at(Math.max(0, exact ? k - 1 : Math.floor(w))); g.hi = o.at(Math.min(o.count - 1, exact ? k + 1 : Math.ceil(w))); g.pts = [s]; };
    box.addEventListener('touchmove', e => { if (!g || e.touches.length > 1) return; const s = spot(e); if (!g.on) { const dp = Math.abs(s.p - g.s.p), dq = Math.abs(s.q - g.s.q); if (dp < 6 && dq < 6) return; if (dq > dp) { g = null; return; } g.on = true; if (o.start) o.start(); grab(s); return; }
      g.pts.push(s); if (g.pts.length > 12) g.pts.shift(); put(clamp(g.x0 - (s.p - g.p0), g.lo, g.hi)); }, { passive: true });
    ['touchend', 'touchcancel'].forEach(k => box.addEventListener(k, e => { if (!g || e.touches.length) return; g.end = e.timeStamp; drop(); }, { passive: true }));
    box.addEventListener('wheel', e => { const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX, t = e.timeStamp, quiet = t - wheel > 160; wheel = t; if (!quiet || run || Math.abs(d) < 4 || (o.locked && o.locked())) return; if (o.start) o.start(); to(now + Math.sign(d)); }, { passive: true });
    P.resized.push(() => { if (o.relay) o.relay(); if (!o.free || !o.free()) jump(now); });
    return { put, to, jump, stop, u, at: () => now, x: live, moving: () => !!run || !!(g && g.on) };
  };

  /* every sound rises slowly from silence. An iPhone ignores a page's volume setting, so the sound runs through the phone's own mixer (Web Audio).
     The files are already at one low level, and those marked `baked` (they always start at 0:00) carry their own fade, so nothing can ever come in loud even without the mixer */
  let ctx = null; const mixer = self.origin !== 'null' && (window.AudioContext || window.webkitAudioContext), RISE = 3;
  const wake = () => { if (!mixer) return; if (!ctx) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} try { ctx = new mixer(); } catch (e) { return; } } if (ctx.state !== 'running') ctx.resume().catch(() => {}); };
  ['touchend', 'click'].forEach(k => document.addEventListener(k, wake, { capture: true, passive: true }));
  const rise = m => { if (!ctx || m.direct) { if (m.level) m.volume = m.level; return; } if (!m._gain) { try { const s = ctx.createMediaElementSource(m), g = ctx.createGain(); s.connect(g); g.connect(ctx.destination); m._gain = g; } catch (e) { m.direct = true; return; } } const g = m._gain.gain; g.cancelScheduledValues(0); g.setValueAtTime(0, ctx.currentTime); m._rise = true; };
  const soft = m => { if (!m._rise) return; m._rise = false; const g = m._gain.gain, t = ctx.currentTime, L = m.level || 1; g.cancelScheduledValues(0); if (m.baked && m.currentTime < .3) { g.setValueAtTime(L, t); return; } g.setValueAtTime(0, t); for (let k = 1; k <= 12; k++) g.linearRampToValueAtTime(L * (k / 12) ** 2, t + RISE * k / 12); };

  /* a sound always leaves the way it came: it sinks to silence, then stops. Playing it again in the meantime cancels that */
  const fade = (m, s = 1.3) => { if (m.paused || m._out) return; let g = m._gain && m._gain.gain, end; const v0 = m.volume; if (g) { const t = ctx.currentTime, v = g.value; g.cancelScheduledValues(0); g.setValueAtTime(v, t); for (let k = 1; k <= 12; k++) g.linearRampToValueAtTime(v * (1 - k / 12) ** 2, t + s * k / 12); }
    else { const t0 = performance.now(); end = setInterval(() => { m.volume = v0 * Math.max(0, 1 - (performance.now() - t0) / 1000 / s) ** 2; }, 40); }
    const stop = () => { clearInterval(end); clearTimeout(id); m._out = null; m.volume = v0; }, id = setTimeout(() => { stop(); m._quit = true; m.pause(); }, s * 1000 + 40); m._out = stop; };
  const stay = m => { if (m._out) { m._out(); rise(m); soft(m); } };

  /* sound: one button on every page, one film or song at a time */
  let hush = false; const all = new Set();
  const media = m => { all.add(m); m.muted = hush; m.addEventListener('playing', () => soft(m)); m.addEventListener('play', () => { if (!m.loud) return; all.forEach(o => { if (o !== m && o.loud && !o.paused) fade(o, .6); }); }); return m; };
  const setHush = h => { hush = h; document.body.classList.toggle('hush', h); all.forEach(m => { if (m.loud) { if (!h) rise(m); m.muted = h; if (!h) soft(m); } }); };
  document.addEventListener('click', e => { if (e.target.closest('.snd')) { e.stopPropagation(); setHush(!hush); } }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) all.forEach(m => { if (m.loud && !m.paused) m.pause(); }); });

  /* a loud film: it plays with sound because a press started it; if the phone still refuses, it plays silently and the next touch turns the sound on */
  const play = m => { if (m.loud) { wake(); stay(m); if (m.paused) rise(m); m.muted = hush; } const p = m.play(); if (p) p.catch(err => { if (!m.loud || err.name !== 'NotAllowedError') return;
      m.muted = true; m.play().catch(() => {}); addEventListener('pointerup', () => { if (!m.paused) { rise(m); m.muted = hush; soft(m); } }, { once: true, capture: true }); }); };

  /* a film that will not stream is fetched whole instead */
  const source = (m, url) => { if (m._url === url) return; m._url = url; m._whole = false; m.src = url; };
  const drop = m => { if (!m._url) return; if (m._out) m._out(); m._url = null; m.pause(); if (m._blob) { URL.revokeObjectURL(m._blob); m._blob = null; } m.removeAttribute('src'); m.load(); };
  document.addEventListener('error', e => { const m = e.target; if (!(m instanceof HTMLMediaElement) || !m._url || m._whole) return;
    m._whole = true; const url = m._url, want = m._want; fetch(url).then(r => r.ok ? r.blob() : Promise.reject(r.status)).then(b => { if (m._url !== url) return; m._blob = URL.createObjectURL(b); m.src = m._blob; if (want && want()) play(m); }).catch(() => {}); }, true);

  const speaker = '<button class="snd" aria-label="Sound on or off"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path class="w" d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.5a8 8 0 0 1 0 11"/><path class="x1" d="M16 9.5l5 5M21 9.5l-5 5"/></svg></button>';
  const arrow = '<svg width="22" height="14" viewBox="0 0 22 14" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 7H1.5M7 1.5L1.5 7 7 12.5"/></svg>';
  const header = (on, logo) => { const h = el(`<header>${logo ? '<b>SEENIK</b>' : ''}<button class="back go" aria-label="Back">${arrow}</button>${speaker}</header>`); h.querySelector('.back').addEventListener('click', on); return h; };
  /* the way on, only where a page slides sideways: the back button's twin, bottom right. `words` only on the prompt to start from the beginning */
  const next = (label, id, words) => `<button class="nx" id="${id}" aria-label="${label}">${words ? `<span>${label}</span>` : ''}<i class="go">${arrow}</i></button>`;

  const red = '<svg viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="pg" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#ff8a80"/><stop offset=".42" stop-color="#e5262c"/><stop offset="1" stop-color="#6e0a0e"/></radialGradient></defs><circle cx="32" cy="32" r="31" fill="url(#pg)"/><path d="M25.5 19v26l21-13z" fill="#fff"/></svg>';
  const redButton = label => `<button class="red" aria-label="${label}">${red}</button>`;
  const dots = (n, on = 0) => `<div class="dots">${Array.from({ length: n }, (_, i) => `<i class="${i === on ? 'on' : ''}"></i>`).join('')}</div>`;
  const mark = (box, on) => box.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('on', i === on));

  /* the line under a film: it fills as the film plays, and a finger can pull it to any place. `turned` = the line lies along the phone's long side */
  const fmt = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  const line = (total, y) => `<div class="tl" ${y ? `style="width:345px"` : ''}><u role="slider" aria-label="Place in the film"><em></em></u><small>0:00 / ${fmt(total)}</small></div>`;
  const timeline = (box, m, total, turned = () => false, onSeek) => {
    const bar = box.querySelector('u'), fill = box.querySelector('em'), text = box.querySelector('small'); let held = false;
    const paint = t => { const d = m.duration || total; fill.style.width = (d ? clamp(t / d) * 100 : 0) + '%'; text.textContent = fmt(t) + ' / ' + fmt(Math.round(d)); };
    const at = e => { const r = bar.getBoundingClientRect(), f = clamp(turned() ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width), t = f * ((m.duration || total) - .1); if (m.readyState) { m.currentTime = t; paint(t); if (onSeek) onSeek(); } };
    bar.addEventListener('pointerdown', e => { e.stopPropagation(); held = true; bar.setPointerCapture(e.pointerId); at(e); });
    bar.addEventListener('pointermove', e => { if (held) at(e); });
    ['pointerup', 'pointercancel'].forEach(k => bar.addEventListener(k, () => { held = false; }));
    box.addEventListener('click', e => e.stopPropagation());
    ['timeupdate', 'loadedmetadata'].forEach(k => m.addEventListener(k, () => { if (!held) paint(m.currentTime); }));
    paint(0);
  };

  /* a film on the whole phone, sideways while the phone is upright; a tap pauses and plays, × closes */
  const pl = document.getElementById('player');
  pl.innerHTML = '<div class="bed"><video playsinline preload="auto"></video></div><button class="x" aria-label="Close">×</button>';
  const bed = pl.querySelector('.bed'), film = media(pl.querySelector('video')); film.loud = film.baked = film.direct = true; bed.appendChild(el(line(0)));
  const tall = () => innerHeight > innerWidth;
  const lay = () => { const a = Math.max(innerWidth, innerHeight), b = Math.min(innerWidth, innerHeight), t = tall(); Object.assign(bed.style, { width: (t ? a : innerWidth) + 'px', height: (t ? b : innerHeight) + 'px', transform: `translate(-50%,-50%)${t ? ' rotate(90deg)' : ''}` }); };
  P.resized.push(lay); timeline(bed.querySelector('.tl'), film, 0, tall);
  let hideT; const peek = () => { pl.classList.add('show'); clearTimeout(hideT); hideT = setTimeout(() => pl.classList.remove('show'), 2200); };
  film.addEventListener('play', () => { pl.classList.add('run'); peek(); }); film.addEventListener('pause', () => pl.classList.remove('run'));
  pl.addEventListener('click', e => { if (e.target.closest('.x')) { P.back(shutFilm); return; } if (film.paused) play(film); else { film.pause(); } });
  /* a film with sound is running (the story's music is no film) */
  P.still = () => pl.classList.contains('on') || [...all].some(m => m.loud && m.tagName === 'VIDEO' && !m.paused && !m._out);
  const shutFilm = () => { pl.classList.remove('on'); drop(film); };
  /* on the website the long films are the site's own files, mastered loud: DATA.levels holds how much softer each one plays */
  const watch = url => { const l = (DATA.levels || {})[url]; film.level = l; if (l) film.baked = film.direct = false; lay(); pl.classList.add('on'); P.step(shutFilm); film._want = () => pl.classList.contains('on'); source(film, url); play(film); };

  /* the uploaded films may only run through the mixer if they come from this page's own address; otherwise they keep the fade inside the file */
  const uploaded = url => { if (mixer) fetch(url, { headers: { Range: 'bytes=0-1' } }).then(r => { film.direct = !(r.ok && r.type === 'basic' && new URL(r.url).origin === self.origin); }).catch(() => {}); };

  return Object.assign(P, { el, pager, next, arrow, uploaded, gain: m => m._gain, audio: () => ctx, clamp, ease, size, go, fade, media, play, source, drop, header, redButton, red, dots, mark, line, timeline, watch, tall, hush: () => hush, clickOnly: null });
})();
