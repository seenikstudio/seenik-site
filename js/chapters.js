/* The 14 Chapters page. Chapters.enter() is called when the page opens, shown() when it becomes visible, leave() when the visitor goes elsewhere.
   Nothing in here runs while another page is open. */
window.Chapters = (() => {
let open = false; const ins = [], shows = [], outs = [], frames = [];
let covers, coversIn = true;   // album pictures of one chapter; coversIn: they are there, or have had their moment
const onEnter = f => ins.push(f), onShown = f => shows.push(f), onLeave = f => outs.push(f), eachFrame = f => frames.push(f);
const every = (f, ms) => { setInterval(() => { if (open) f(); }, ms); ins.push(() => f()); };
const listen = (ev, f, capture) => document.addEventListener(ev, e => { if (open) f(e); }, capture);
const listenWin = (ev, f, capture) => window.addEventListener(ev, e => { if (open) f(e); }, capture);
const loop = now => { if (!open) return; frames.forEach(f => f(now)); requestAnimationFrame(loop); };
const SV = document.getElementById('section-view');

/* a clip's still, once it has arrived */
const still = v => { const p = v.getAttribute('poster'); if (!p) return false; if (!v._still) { v._still = new Image(); v._still.src = p; } return v._still.complete && v._still.naturalWidth > 0; };

/* the pre-visualization plays inside the panel (one sound at a time; the site's music stays off on this page) */
(() => {
  const music = () => Site.sound.stopSiteMusic();
  const stopVids = except => document.querySelectorAll('#section-view .wsong').forEach(sec => { if (sec === except) return; const vid = sec.querySelector('.wvid'); if (!vid || vid.hidden) return; vid.querySelectorAll('video').forEach(v => { v.pause(); v.remove(); }); vid.hidden = true; const b = sec.querySelector('.wbtn.pv'); if (b) b.classList.remove('on'); document.dispatchEvent(new Event('ws-pv')); });
  /* album pictures for the "Hear the full song on Spotify" rows (from Spotify, at page load) */
  const art = {};   // track -> the address of its album picture, once it has loaded (640 px; the smaller one if that is missing)
  const loaded = u => new Promise((r, no) => { const p = new Image(); p.onload = () => r(u); p.onerror = no; p.src = u; });
  const ask = (u, n = 0) => fetch(u).then(r => { if (!r.ok) throw r.status; return r.json(); }).catch(e => { if (n > 3) throw e; return new Promise(r => setTimeout(r, 700 * 2 ** n)).then(() => ask(u, n + 1)); });   // Spotify sometimes doesn't answer: asked again after .7, 1.4, 2.8 and 5.6 s
  const cover = sp => art[sp] || (art[sp] = ask('https://open.spotify.com/oembed?url=https://open.spotify.com/track/' + sp).then(j => { const u = j.thumbnail_url; return loaded(u.replace(/ab67616d0000(1e02|4851)/, 'ab67616d0000b273')).catch(() => u); }));
  covers = s => Promise.all([...s.querySelectorAll('a.wfull[data-sp], a.wpl[data-sp]')].map(b => cover(b.dataset.sp).then(u => { const im = b.querySelector('.cv'); if (!im.getAttribute('src')) im.src = u; }).catch(() => { delete art[b.dataset.sp]; })));
  /* the pre-visualization of the chapter in view opens its file ahead of the click (its first moments only, a few hundred KB), so the click plays at once (Dec 24: it waited 1.4 to 4 s for the file) */
  let pre = null, stay = null;
  const clip = u => { const f = document.createElement('video'); f.dataset.v = u; f.playsInline = true; f.preload = 'metadata'; f.src = u; return f; };
  const drop = () => { if (pre) { pre.removeAttribute('src'); pre.load(); } pre = stay = null; };
  onLeave(drop);
  every(() => { const b = [...document.querySelectorAll('#section-view .wsong .wbtn.pv')].find(b => { const r = b.closest('.wsong').querySelector('.wpanel').getBoundingClientRect(), m = innerHeight / 2; return r.top < m && r.bottom > m; }), u = b && b.dataset.v;
    if (!u || !b.closest('.wsong').querySelector('.wvid').hidden) return; if (u !== stay) { stay = u; return; }   // the visitor has stayed here for a moment
    if (!pre || pre.dataset.v !== u) { drop(); stay = u; pre = clip(u); } }, 700);
  listen('pointerover', e => { const b = e.target.closest && e.target.closest('.wbtn.pv'); if (b && pre && pre.dataset.v === b.dataset.v) pre.preload = 'auto'; });
  listen('click', e => {
    const c = e.target.closest && e.target.closest('.wbtn.pv, .wvid-x'); if (!c) return; const sec = c.closest('.wsong'); if (!sec) return; e.preventDefault();
    const vid = sec.querySelector('.wvid'), pv = sec.querySelector('.wbtn.pv');
    const stopVid = () => { vid.querySelectorAll('video').forEach(f => { f.pause(); f.remove(); }); vid.hidden = true; pv.classList.remove('on'); document.dispatchEvent(new Event('ws-pv')); };
    if (c.classList.contains('wvid-x') || !vid.hidden) { stopVid(); return; }
    stopVids(sec); music();
    const f = pre && pre.dataset.v === c.dataset.v && !pre.error ? pre : clip(c.dataset.v); pre = null; f.poster = c.dataset.v.replace('.mp4', '.jpg'); f.controls = true; f.preload = 'auto';
    vid.appendChild(f); vid.hidden = false; c.classList.add('on'); f.play().catch(() => {});
  });
})();
/* The invitation to begin (Sandy Dec 22: "click here to begin", "best with sound on"): a see-through veil over the whole panel of the song in view, only while the songs wait (see "waiting" below).
   A click on it starts that song with sound; a start from elsewhere (the snowflake) fades it away. When the visitor scrolls to another song the veil fades out there and in here. Look: .bl4 in css/chapters.css */
const Invite = { el: null, start: null,
  design(start) { const el = document.createElement('div'); el.className = 'bl4'; el.setAttribute('role', 'button'); el.setAttribute('aria-label', 'Click here to begin. Best with sound on.');
    el.innerHTML = '<div class="stack"><span class="g">best with sound on</span><span class="line"></span><span class="pill"><span class="ring"></span>click here to begin</span></div>';
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    el.addEventListener('click', e => { e.stopPropagation(); if (el._done) return; el._done = true; el.querySelector('.pill').classList.add('lit'); start(el);
      setTimeout(() => { el.classList.remove('on'); el.classList.add('out'); }, 380); setTimeout(() => el.remove(), 930); });
    return el; },
  show(panel) { if (this.el && this.el.parentNode === panel) return; this.leave(); panel.appendChild(this.el = this.design(el => this.start(el.parentNode))); },
  leave() { const el = this.el; this.el = null; if (!el || el._done) return; el._done = true; el.classList.remove('on'); el.classList.add('out'); setTimeout(() => el.remove(), 550); } };

/* Dec 19 (Sandy): each chapter's music and its dome reel are ONE file, so they always move together.
   The chapter on screen starts from its first count with its music; the others stay silent.
   Browsers allow sound only after the visitor's first click on the page; until then the button beside the reel turns the sound on. */
(() => {
  let on = false, act = null;   /* on = the visitor has clicked on this page, so sound is allowed */
  onEnter(() => { on = false; act = null; waiting = true; hush = Site.sound.muted(); hushAll(); setMV(MV); });
  onShown(() => { shown = true; pick(); });
  onLeave(() => { els().forEach(m => m.pause()); on = false; act = null; waiting = shown = false; Invite.leave(); });
  const els = () => [...document.querySelectorAll('#section-view .wp-hero video[data-seg], #section-view audio.wst-au')];
  const box = el => (el.tagName === 'AUDIO' ? el.closest('section') : el.closest('.wpanel')) || el.parentNode;
  const vis = el => { if (el.closest('.wp-hero.big')) return 1;   /* this film fills the screen (js/big-dome.js): in full view, wherever its panel stands on the page behind it */
    const r = box(el).getBoundingClientRect(), h = innerHeight; if (!r.height) return 0; return Math.max(0, Math.min(r.bottom, h) - Math.max(r.top, 0)) / Math.min(r.height, h); };
  const pvOn = () => [...document.querySelectorAll('#section-view .wvid video')].some(v => !v.paused);
  const paint = () => els().forEach(el => { const b = (el.closest('.wp-r') || el.parentNode).querySelector('.whp'); if (!b) return; const m = !on, p = on && el.paused;
    b.classList.toggle('muted', m); b.classList.toggle('paused', p); b.setAttribute('aria-label', m ? 'Sound on' : p ? 'Play' : 'Pause'); });
  /* Dec 19 (Sandy): scrolling away fades the music out; the next chapter starts when you land on it */
  const tgt = el => Math.max(0, Math.min(1, (vis(el) - .35) / .35));
  /* Sandy Dec 19: the speaker button in the header (by CONTACT) mutes ALL page sound: story music and every chapter reel */
  let hush = false;
  const hushAll = () => { Site.sound.setMuted(hush); if (hush) Site.sound.stopSiteMusic();
    document.querySelectorAll('#section-view video, #section-view audio').forEach(m => { if (hush) m.muted = true; });
    if (!hush && act && on && !pvOn()) { act.muted = false; if (act.paused) act.play().catch(() => {}); } };
  /* one tap = mute everything, tap again = sound back (no volume slider step first) */
  listenWin('click', e => { if (!(e.target.closest && e.target.closest('#snd'))) return; e.stopImmediatePropagation(); e.preventDefault(); hush = !hush; hushAll(); }, true);
  listenWin('pointerdown', e => { if (e.target.closest && e.target.closest('#snd')) e.stopImmediatePropagation(); }, true);
  /* One sound level for everything on these pages (Sandy, Jan 2: "100% audio needs to be level"). The numbers are each film's own loudness, measured over its whole length (LUFS); whatever is louder than -18 is turned down to it.
     A new film: measure it (ffmpeg, ebur128), write its number here; quieter than -18 = make the file louder */
  const LOUD = { S01_chapter: -9.9, S02_chapter: -18, S03_chapter: -18, S04_chapter: -16.1, S05_chapter: -17.8, S06_chapter: -13.7, S07_chapter: -14.1, S08_chapter: -16.8, S09_chapter: -18, S10_chapter: -18, S11_chapter: -18, S12_chapter: -10.9, S13_chapter: -14.9, S14_chapter: -10.7, almost_human: -9.5,
    S01_previs: -10.2, S02_previs: -14.5, S03_previs: -18.4, S04_previs: -12.5, S05_previs: -16.1, S06_previs: -11.1, S07_previs: -12.5, S08_previs: -16.5, S09_previs: -11.3, S10_previs: -10.6, S11_previs: -15, S12_previs: -10.7 };
  const LV = el => { if (el._lv) return el._lv; const k = Object.keys(LOUD).find(n => (el.currentSrc || el.src || el.dataset.v || '').includes(n)); return k ? (el._lv = Math.min(1, 10 ** ((-18 - LOUD[k]) / 20))) : 1; };
  let MV = .8;  /* page volume from the volume line under CLICK HERE FOR SOUND */
  const vpaint = () => document.querySelectorAll('#section-view .wvol').forEach(w => { const p = Math.round(MV * 100); w.querySelector('.wvol-t i').style.width = p + '%'; w.querySelector('b').style.left = p + '%'; w.setAttribute('aria-valuenow', p); });
  const setMV = v => { MV = Math.max(0, Math.min(1, v)); vpaint(); if (act) act.volume = Math.max(0, Math.min(1, (act._fv == null ? 1 : act._fv) * MV * LV(act))); };
  let vdrag = null; const vAt = (w, x) => { const r = w.getBoundingClientRect(); setMV((x - r.left) / r.width); };
  listen('pointerdown', e => { const w = e.target.closest && e.target.closest('.wvol'); if (!w) return; e.preventDefault(); e.stopPropagation(); vdrag = w; try { w.setPointerCapture(e.pointerId); } catch (_) {} vAt(w, e.clientX); }, true);
  listen('pointermove', e => { if (vdrag) vAt(vdrag, e.clientX); }, true);
  listen('pointerup', () => { vdrag = null; }, true);
  listen('click', e => { if (e.target.closest && e.target.closest('.wvol')) { e.stopImmediatePropagation(); } }, true);
  listen('keydown', e => { const w = e.target.closest && e.target.closest('.wvol'); if (!w) return; if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { setMV(MV + .05); e.preventDefault(); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { setMV(MV - .05); e.preventDefault(); } }, true);
  const start = el => { el._fv = Math.max(.15, tgt(el)); el.volume = el._fv * MV * LV(el); el.currentTime = 0; const quiet = !on || pvOn() || hush; el.muted = quiet;
    if (el.tagName === 'AUDIO' && quiet) el.pause(); else el.play().catch(() => {}); el.dispatchEvent(new Event('ws-start')); };
  /* the dewy leaf: a click makes the beetle jump out at you, then the music starts (Paradisio for the story arc) */
  const leaf = b => { if (b._busy || !b._ico) return; b._busy = 1; const au = document.querySelector('#section-view audio.wst-au'); b._ico.fly(au ? () => (au.paused ? 0 : au.currentTime) : null); b.classList.add('on');
      setTimeout(() => { if (waiting) { begin(au); return; } if (au) { if (act && act !== au) act.muted = true; act = au; } if (!on) wake(); else if (au) start(au); }, 0); };  /* Sandy Dec 19: the music starts the instant she clicks */
  /* every song waits on its still picture until one click starts them all, with sound (Sandy Dec 22: "if I go directly to the song it's playing it shouldn't be playing"), whether the visitor
     came straight to a song or scrolled past the snowflake. That click is the snowflake, a song's panel or the invitation; begin(el) is the start, and with nothing given it starts the song in view.
     While the songs wait, act is the story's music when the story panel is in view (silent, as before the snowflake), and otherwise nothing. */
  let waiting = false, shown = false;
  const inView = () => els().filter(el => el.tagName === 'VIDEO').map(el => [vis(el), el]).sort((a, b) => b[0] - a[0])[0];
  const begin = el => { if (!waiting) return; el = el || (inView() || [])[1]; waiting = false; on = true; act = el; Invite.leave(); if (el && !(el.tagName === 'AUDIO' && (hush || pvOn()))) start(el); paint(); };
  Invite.start = panel => begin(panel.querySelector('.wp-hero video[data-seg]'));
  const pick = () => { if (document.hidden) return; if (waiting) { const a = document.querySelector('#section-view audio.wst-au'), s = inView();
      if (a && vis(a) > .7) { if (act !== a) { act = a; start(a); } } else if (act && vis(act) < .2) act = null;
      if (!shown) return; const p = !act && s && s[0] > 0 && box(s[1]), was = Invite.el && Invite.el.parentNode;
      if (!p || !p.querySelector('.wvid').hidden) Invite.leave();   // the story panel is in view, or the visitor is watching this song's pre-visualization
      else if (!was || was === p || s[0] > vis(was.querySelector('.wp-hero video')) + .1) Invite.show(p);
      return; } let best = null, bv = .7;
    els().forEach(el => { const v = vis(el); if (v > bv) { bv = v; best = el; } });
    if (!best && act && vis(act) >= (act.tagName === 'AUDIO' ? .2 : .35)) best = act;
    if (best !== act) { if (act) { act.muted = true; if (act.tagName === 'AUDIO' || vis(act) === 0) act.pause(); } act = best; if (act) start(act); }
    els().forEach(el => { if (el === act || el.tagName === 'AUDIO') return; const v = vis(el); if (v > 0 && el.paused && !el._held) el.play().catch(() => {}); else if (v === 0 && !el.paused) el.pause(); });
    paint(); };
  const wake = () => { if (waiting) { if (act) begin(act); return !waiting; } if (on) return false; on = true; if (act && !pvOn() && !hush) { if (act.tagName === 'AUDIO') start(act); else { act.muted = false; if (act.paused) act.play().catch(() => {}); } } paint(); return true; };
  listen('click', e => {
    if (e.target.closest && e.target.closest('.bl4')) return;   // the invitation starts the song itself
    let b = e.target.closest && e.target.closest('.whp');
    { const pn = !b && e.target.closest && e.target.closest('.wpanel'); if (pn && !e.target.closest('button, a, .wvid, .wst, input')) b = pn.querySelector('.whp'); }  /* Sandy Dec 19: a click anywhere on a panel plays / pauses it */
    const lf = e.target.closest && e.target.closest('.wleaf'); if (lf) { e.preventDefault(); leaf(lf); return; }
    const pan = e.target.closest && e.target.closest('.wpanel'); const own = pan && pan.querySelector('.wp-hero video[data-seg], audio.wst-au');
    if (waiting && own && own.tagName === 'VIDEO') { if (b) { e.preventDefault(); begin(own); } return; }
    if (own && own !== act && !on) { if (act) act.muted = true; act = own; }
    const woke = wake(); e.__woke = woke;
    if (!b) return; e.preventDefault(); if (woke) return;
    const v = (b.closest('.wp-r') || b.parentNode).querySelector('video');
    if (v !== act) { if (act) { act.muted = true; if (act.tagName === 'AUDIO') act.pause(); } act = v; if (!v.paused) { v._held = 1; v.pause(); } else start(v); }  /* Sandy Dec 20 BLANKET RULE: a click on a playing panel always pauses it (music and visuals), never anything else */
    else if (v.paused) { v._held = 0; v.muted = pvOn() || hush; v.play().catch(() => {}); } else { v._held = 1; v.pause(); }
    paint();
  }, true);
  listen('keydown', () => wake(), true);
  listen('play', e => { if (e.target.closest && e.target.closest('.wvid')) { if (!e.target._set) { e.target._set = 1; e.target.volume = MV * LV(e.target); } if (waiting) pick(); if (act) { act.muted = true; if (act.tagName === 'AUDIO') act.pause(); } } }, true);
  const pvOff = () => setTimeout(() => { if (act && on && !pvOn() && !hush) { act.muted = false; if (act.tagName === 'AUDIO' && act.paused) start(act); } }, 50);
  listen('pause', e => { if (e.target.closest && e.target.closest('.wvid')) pvOff(); }, true);
  listen('ws-pv', () => { pvOff(); pick(); });
  listen('visibilitychange', () => { if (document.hidden) { els().forEach(el => el.pause()); } else if (act) { act._held = 0; start(act); } });
  let tq = 0; listen('scroll', () => { if (!tq) tq = setTimeout(() => { tq = 0; pick(); }, 120); }, true);
  every(pick, 400);
  every(() => { if (act && on) { const t = tgt(act); if (act._fv == null) act._fv = t; act._fv += (t - act._fv) * .35; act.volume = Math.max(0, Math.min(1, act._fv * MV * LV(act))); } }, 50);
  /* label: which reel asset is playing (Song N · name), and the kaleidoscope / footage stills follow it */
  /* Sandy Dec 21: one shared WebGL kaleidoscope for every KALEIDOSCOPE box: an 8-fold mirror of a wedge from the centre of the pre-viz playing below it (no spin) */
  (() => { const gc = document.createElement('canvas'); gc.width = gc.height = 480; const gl = gc.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true }); if (!gl) return;
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; }, pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 v;uniform sampler2D t;uniform vec4 C;const float N=8.;void main(){float r=length(v);float a=atan(v.y,v.x);float w=3.14159265/N;a=mod(a,2.*w);a=abs(a-w);vec2 q=vec2(cos(a),sin(a))*r*.48;vec2 uv=vec2(.5+q.x*.5625,.5-q.y);if(C.w>.5){float rr=r<C.z?r/C.z*.032:.60+(r-C.z)/(1.-C.z)*.30;uv=C.xy+vec2(sin(a)*.9,cos(a))*rr;}vec3 c=texture2D(t,uv).rgb;float m=1.-smoothstep(.985,1.,r);gl_FragColor=vec4(c*m,m);}'));
    gl.linkProgram(pr); gl.useProgram(pr); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
    const lp = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
    const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    let last = 0; const draw = now => { if (now - last < 33) return; last = now;
      document.querySelectorAll('#section-view canvas.wkal').forEach(c => { const r = c.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || !r.width) return; const v = c.closest('.wp-r') && (c.closest('.wp-r').querySelector('video.wkalsrc') || c.closest('.wp-r').querySelector('video.wflat')); if (!v) return;
        const first = v.readyState < 2; if (first && (c._t !== undefined || !still(v))) return;   // until its clip is here it is drawn from the clip's still, the same picture as the clip's first frame
        if (!first && v.paused && c._t === v.currentTime) return; c._t = first ? 'still' : v.currentTime; try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, first ? v._still : v); } catch (e) { return; } const kc = (c.dataset.kc || '0,0,1,0').split(',').map(Number); gl.uniform4f(gl.getUniformLocation(pr, 'C'), kc[0], kc[1], kc[2], kc[3]); gl.viewport(0, 0, 480, 480); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); const x = c._x || (c._x = c.getContext('2d')); x.clearRect(0, 0, 480, 480); x.drawImage(gc, 0, 0); }); };
    eachFrame(draw); })();
  every(() => document.querySelectorAll('#section-view video.wfree').forEach(v => { { const r = v.getBoundingClientRect(), vis = r.width && r.bottom > 0 && r.top < innerHeight; if (!vis) v._s0 = 0; else if (!v._s0) { v._s0 = 1; try { v.currentTime = 0; } catch (e) {} } } /* Sandy Dec 21: restarts from its beginning every time the panel comes back into view */ const h = v.closest('.wp-r').querySelector('.wp-hero video'); if (!h) return; if (h.paused) { if (!v.paused) v.pause(); } else if (v.paused) v.play().catch(() => {}); }), 250); /* plays with its panel, not time-synced */
  every(() => document.querySelectorAll('#section-view video.wsync').forEach(v => { const h = v.closest('.wp-r').querySelector('.wp-hero video'); if (!h) return; if (h.paused) { if (!v.paused) v.pause(); return; } if (v.paused) v.play().catch(() => {}); if (Math.abs(v.currentTime - h.currentTime) > 0.12) v.currentTime = h.currentTime; }), 200); /* Dec 20: sidebar clip follows the dome */
  const tick = () => document.querySelectorAll('#section-view .wp-hero video[data-seg]').forEach(v => { const names = v.dataset.names.split('|'); let i = (Math.floor((v.currentTime + 0.02) / parseFloat(v.dataset.seg)) % names.length); if (v.dataset.cuts) { const cu = v.dataset.cuts.split(',').map(Number); i = 0; cu.forEach((c, k) => { if (v.currentTime + 0.02 >= c) i = k; }); } const t = v.dataset.song + ' ' + (i + 1) + ' · ' + names[i]; const c = v.parentNode.querySelector('figcaption'); if (c && c.textContent !== t) c.textContent = t; if (v.dataset.pair && v._pi !== i) { v._pi = i; const r = v.closest('.wp-r'); r.querySelector('img.k').src = v.dataset.pair + 'pk_' + i + '.jpg'; r.querySelector('img.f').src = v.dataset.pair + 'pf_' + i + '.jpg'; } });
  every(tick, 100);
})();

/* The 14 Chapters story panel: whole arc, one part glows at a time with its words above; loops */
(() => {
  const DWELL = 4800; /* Sandy Dec 19: Almost Human (Molife, Epidemic Sound), 100 BPM, F minor like Bakka: one dot per 8 counts = 4.8 s, each new dot on beat 1 */
  const T0 = 0.0; /* the clip starts on the first beat drop (20.40 s into the track); Dec 20: the Sub & kick waveform (low-passed 120 Hz twice) shows every kick block starting right on the 100 BPM grid (+0.013 s), so the counts sit on the grid */
  const au = w => w.querySelector('audio.wst-au'); /* our own Bakka clip (24 counts from count 1, loops); when it plays, the parts follow its counts */
  const playing = w => { const a = au(w); return a && !a.paused && !a.muted; };
  /* Sandy Dec 20: the music's own clock, smoothed. Firefox reports currentTime in steps, which made the visuals trail the sound; we lock a steady clock to it instead, plus a hair of lead for the time sound takes to reach the speakers */
  const LEAD = 0.04, PRE = 0.6;
  const mt = w => { const a = au(w), n = performance.now() / 1000, c = a.currentTime;
    if (c !== w._lc) { w._lc = c; if (w._a0 == null || Math.abs((n - w._a0) - c) > 0.15) w._a0 = n - c; else w._a0 += ((n - c) - w._a0) * 0.08; }
    return Math.max(0, n - w._a0) + LEAD; };
  const R = [[-4, 28.6], [25.8, 51.8], [49.1, 75.1], [72.3, 104]]; /* each part's stretch of the arc, in % (slide's 4 columns) */
  const show = (w, i) => {
    i = ((i % 4) + 4) % 4; w.dataset.i = i; w.dataset.run = 1;
    w.style.setProperty('--wa', R[i][0] + '%'); w.style.setProperty('--wb', R[i][1] + '%');
    w.querySelectorAll('.wst-c').forEach(e => e.classList.toggle('on', +e.dataset.i === i));
    w.querySelectorAll('.wst-s').forEach(e => e.classList.toggle('on', +e.dataset.i === i));
    w._ts = performance.now(); w._ti = i;
    clearTimeout(w._t); w._t = 0; if (!w._man && !w._hold && !playing(w)) w._t = setTimeout(() => show(w, i + 1), DWELL);
  };
  /* the tiny pause button in the corner: holds the story and its music (Sandy Dec 19) */
  const hold = (w, h) => { w._hold = h; const b = w.querySelector('.wst-p'); if (b) { b.classList.toggle('paused', h); b.setAttribute('aria-label', h ? 'Play' : 'Pause'); }
    const a = au(w); clearTimeout(w._t); w._t = 0;
    if (h) { if (a && !a.paused) { a.pause(); a._wasOn = 1; } } else { if (a && a._wasOn) { a._wasOn = 0; a.play().catch(() => {}); } show(w, +w.dataset.i); } };
  /* the corner button, or a click anywhere on the panel (Sandy Dec 19: clicking a panel plays / pauses it) */
  listen('click', e => { if (!e.target.closest) return; const b = e.target.closest('.wst-p') || (!e.target.closest('.wst-s') && e.target.closest('.wst')); if (!b) return; e.preventDefault(); if (e.__woke) return; const w = b.closest('.wst'); hold(w, !w._hold); });
  /* the gold light: from The Container on count 1 it moves at an even pace and reaches each next orb exactly as that part lights up; during part 4 it travels back to The Container, landing on count 1 */
  const tl = () => { document.querySelectorAll('.wst[data-run]').forEach(w => { const l = w.querySelector('.wst-line i'); if (!l) return; let e;
    if (w._hold) return;
    if (w._man) e = (+w.dataset.i) * DWELL;
    else if (playing(w)) e = (Math.max(0, mt(w) - T0) * 1000) % (4 * DWELL);
    else e = (w._ti || 0) * DWELL + Math.min(DWELL - 1, performance.now() - (w._ts || performance.now()));
    const _c = (e - 3 * DWELL) / (DWELL / 8); const f = e < 3 * DWELL ? e / (3 * DWELL) : (_c < 1 ? 1 : Math.max(0, 1 - (_c - 1) / 6));   /* Sandy Dec 19: part 4 = sits on Remembrance count 1, leaves on 2, Human Miracle on 4, Living World on 6, The Container on 8 */
    l.style.width = (Math.max(0, Math.min(1, f)) * 100) + '%';
    /* the orbs feel the beat: each one swells up during the count before its part and is at full glow ON count 1; the lit orb breathes on every count;
       on the way back the light touches The Human Miracle (count 4) and The Living World (count 6) and they answer it */
    const B = DWELL / 8, sm = x => x * x * (3 - 2 * x), br = .5 + .5 * Math.cos(2 * Math.PI * ((e % (2 * B)) / (2 * B)));   /* Sandy Dec 20: one breath every 2 counts, glowing on 1, 3, 5, 7 */
    w.querySelectorAll('.wst-s').forEach(o => { const j = +o.dataset.i, d = ((e - j * DWELL) % (4 * DWELL) + 4 * DWELL) % (4 * DWELL); let L = 0;
      if (j === 3 || j === 0) { /* the return: The Container lights as the line lands on count 8, The Remembrance lets go with it */
        if (j === 3) L = d < DWELL ? (_c < 6.5 ? 1 : 1 - sm(Math.min(1, (_c - 6.5) / .5))) : (d > 4 * DWELL - B ? sm((d - (4 * DWELL - B)) / B) : 0);
        else L = d < DWELL - B ? 1 : (d < DWELL ? 1 - sm((d - (DWELL - B)) / B) : (e >= 3 * DWELL ? sm(Math.max(0, Math.min(1, (_c - 6.5) / .5))) : 0)); }
      else if (d < DWELL - B) L = 1; else if (d < DWELL) L = 1 - sm((d - (DWELL - B)) / B); else if (d > 4 * DWELL - B) L = sm((d - (4 * DWELL - B)) / B);
      if (e >= 3 * DWELL && (j === 1 || j === 2)) { const tc = j === 2 ? 3 : 5;   /* orb 2 = The Human Miracle (count 4), orb 1 = The Living World (count 6): the order the line reaches them */ const x = _c - tc; if (x > -.4) L = Math.max(L, x < 0 ? sm(1 + x / .4) : Math.exp(-x / .6));   /* full glow ON the beat as the line passes */ }
      const g = L * (.78 + .22 * (L > .99 ? br : 1)), ii = o.querySelector('i');
      ii.style.filter = 'brightness(' + (.78 + .4 * L + .12 * g * br).toFixed(3) + ')'; ii.style.transform = 'scale(' + (1 + .15 * L).toFixed(3) + ')';
      ii.style.boxShadow = 'inset -3px -4px 8px rgba(0,0,0,' + (.55 - .15 * L).toFixed(2) + '), 0 0 ' + (8 + 14 * g).toFixed(1) + 'px ' + (6 * g).toFixed(1) + 'px rgba(255,214,140,' + (.35 + .5 * g).toFixed(2) + '), 0 0 ' + (50 * g).toFixed(1) + 'px ' + (16 * g).toFixed(1) + 'px rgba(226,191,114,' + (.4 * g).toFixed(2) + ')'; });
  }); };
  eachFrame(tl);
  every(() => document.querySelectorAll('.wst[data-run]').forEach(w => { if (w._man || w._hold) return;
    if (playing(w)) { const i = Math.floor(Math.max(0, mt(w) + PRE - T0) * 1000 / DWELL) % 4;  /* switched one count early so the words and the arc glow land ON count 1 */ if (i !== +w.dataset.i) show(w, i); else if (w._t) { clearTimeout(w._t); w._t = 0; } }
    else if (!w._t) w._t = setTimeout(() => show(w, +w.dataset.i + 1), DWELL); }), 60);
  listen('click', e => {
    const t = e.target.closest && e.target.closest('.wst-s'); if (!t) return;
    const w = t.closest('.wst'); w._man = 1; show(w, +t.dataset.i); /* Sandy: once someone clicks, they control it */
  });
  const init = () => document.querySelectorAll('.wst:not([data-ok])').forEach(w => {
    w.dataset.ok = 1;
    const go = () => { if (w._on) return; w._on = 1; show(w, 0); };
    const a = au(w); if (a) a.addEventListener('ws-start', () => { if (w._hold) hold(w, false); if (!w._man) { w._on = 1; show(w, 0); } });
    w._go = go;
    /* leaving the panel and coming back resets it to the 4-second auto-advance */
    new IntersectionObserver(es => { const v = es.some(x => x.isIntersecting);
      if (v && !w._on) go();
      else if (v && w._away) { w._away = 0; w._man = 0; if (w._hold) hold(w, false); show(w, +w.dataset.i + 1); }
      else if (!v && w._on) w._away = 1; }, { threshold: .4 }).observe(w);
  });
  const same = () => { const ref = document.querySelector('.wpanel:not(.warc-panel)'); if (!ref) return;
    document.querySelectorAll('.wpanel.warc-panel').forEach(p => { const h = ref.getBoundingClientRect().height; if (h > 200 && Math.abs(p.offsetHeight - h) > 1) p.style.height = h + 'px'; }); };
  every(same, 700); listenWin('resize', same);
  listen('visibilitychange', () => { if (!document.hidden) document.querySelectorAll('.wst[data-run]').forEach(w => { if (w._man) { w._man = 0; show(w, +w.dataset.i + 1); } }); });
  onEnter(init);
  onShown(v => { const w = document.querySelector('#section-view .wst'); if (v.story && w) { w._on = 1; show(w, 0); } });   /* the arc begins at the moment the page is seen */
})();

/* Sandy Dec 20: approved chapter panel template ("Ocean panel labels v2"), desktop only:
   sidebar = Kaleidoscope (2D asset) | Stock footage (pre-visualization) | play button + asset name; STORYBOARD label centred between board and tiles */
(() => {
  const fit = s => { const sf = s.querySelector('.sf'), pv = s.querySelector('small.pv'); if (sf && pv) { const W = sf.getBoundingClientRect().width; if (W) { let ls = .2; for (let k = 0; k < 30; k++) { pv.style.letterSpacing = ls + 'em'; const w = pv.getBoundingClientRect().width; ls += (W - w) / (pv.textContent.length * 10) * .9; } } }
    const L = s.querySelector('.wp-l'), l = s.querySelector('.sblab'); if (L && l) { const mo = L.querySelector('.wp-mosaic'), g = L.querySelector('.wp-pv'), r = L.getBoundingClientRect(); const a = mo.getBoundingClientRect().bottom, b = g.getBoundingClientRect().top; l.style.top = ((a + b) / 2 - l.getBoundingClientRect().height / 2 - r.top) + 'px'; } };
  const setup = s => { if (s._t) return; s._t = 1; const pr = s.querySelector('.wp-pair'), btn = s.querySelector('.wp-hero .whp'), cap = s.querySelector('.wp-hero figcaption'); if (!pr) return;
    const w = document.createElement('div'); w.className = 'wnow'; if (btn) w.appendChild(btn); const nm = document.createElement('div'); nm.className = 'nm'; w.appendChild(nm); pr.appendChild(w);
    const nmSet = () => { const t = cap ? cap.textContent : ''; const i = t.lastIndexOf(' · '); nm.textContent = i >= 0 ? t.slice(i + 3) : ''; }; nmSet(); if (cap) new MutationObserver(nmSet).observe(cap, { childList: true, characterData: true, subtree: true });
    const c = pr.querySelectorAll('figcaption'); if (c[0]) c[0].innerHTML = 'Kaleidoscope<small class="d2">2D asset</small>'; if (c[1]) c[1].innerHTML = '<span class="sf">Stock footage</span><small class="pv">Pre-visualization</small>';
    const L = s.querySelector('.wp-l'); if (L) { const l = document.createElement('div'); l.className = 'sblab mid'; l.textContent = 'Storyboard'; L.appendChild(l); }
    s.querySelectorAll('.wp-pv img').forEach(i => i.addEventListener('load', () => fit(s), { once: true })); fit(s); };
  every(() => { if (innerWidth <= 760) return; document.querySelectorAll('#section-view .wsong.tpl').forEach(setup);
    /* Sandy Dec 21: every chapter panel exactly the story arc panel's width */
    /* Sandy Dec 21: ONE panel width everywhere = the Mirror page panels (demo-reel wide: min(1352px, 96vw - 48px)); story arc + all 14 chapters, centred */
    const TW = Math.min(1352, innerWidth * .96 - 48), sv = document.querySelector('#section-view'); if (!sv) return; const vr = sv.getBoundingClientRect(); const sr = { width: TW, left: vr.left + (sv.clientWidth - TW) / 2 };
    document.querySelectorAll('#section-view .warc-panel, #section-view .wsong.tpl .wpanel').forEach(p => { const f = p.closest('.fs'); p.style.setProperty('max-width', 'none', 'important'); let r = p.getBoundingClientRect(); if (!r.width) return; const d = sr.width - r.width; if (Math.abs(d) > .5) { f.style.setProperty('width', (f.getBoundingClientRect().width + d) + 'px', 'important'); f.style.setProperty('max-width', 'none', 'important'); r = p.getBoundingClientRect(); } const dx = sr.left - r.left; if (Math.abs(dx) > .5) f.style.setProperty('margin-left', (parseFloat(getComputedStyle(f).marginLeft) + dx) + 'px', 'important'); }); }, 400);
  let rq = 0; listenWin('resize', () => { clearTimeout(rq); rq = setTimeout(() => document.querySelectorAll('#section-view .wsong.tpl').forEach(s => { if (s._t) fit(s); }), 150); });
  listen('scroll', () => document.querySelectorAll('#section-view .wsong.tpl').forEach(s => { if (s._t && !s._f) { const r = s.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) { s._f = 1; fit(s); } } }), true);
})();

/* the snowflake sound button */
onEnter(async () => { const c = SV.querySelector('.wleaf3-c'); if (!c) return;
  try { const { mountSnow } = await snow(); if (c.isConnected) c.closest('.wleaf3')._ico = mountSnow(c, {}); } catch (e) { console.error('snow', e); } });
onLeave(() => { const b = SV.querySelector('.wleaf3'); if (b && b._ico) b._ico.remove(); });
let snowMod = null; const snow = () => snowMod || (snowMod = import('/js/snowicon.js'));

/* what loads when: everything in a chapter other than the one being opened waits (its addresses sit in data-later) */
const MEDIA = 'video, audio, .m-board, .wp-pair img';
const html = v => { const t = document.createElement('template'); t.innerHTML = ChaptersView(); const first = v.ch ? 'wsong-' + v.ch : 'wstory';
  t.content.querySelectorAll('section').forEach(s => { if (s.id !== first) s.querySelectorAll(MEDIA).forEach(m => { ['src', 'poster'].forEach(k => { if (m.hasAttribute(k)) { m.setAttribute('data-later-' + k, m.getAttribute(k)); m.removeAttribute(k); } }); }); });
  /* the opened chapter: pictures first, its clips right after them (they show their still until then) */
  const f = t.content.getElementById(first); if (f) { f.querySelectorAll('img').forEach(i => { i.loading = 'eager'; if (i.matches('.m-board, .wp-pair img')) i.setAttribute('fetchpriority', 'high'); }); f.querySelectorAll('video[src]').forEach(m => { m.setAttribute('data-later-src', m.getAttribute('src')); m.removeAttribute('src'); }); }
  /* no clip starts by itself, but each is fetched as far ahead as before */
  t.content.querySelectorAll('video[autoplay]').forEach(m => { m.removeAttribute('autoplay'); m.setAttribute('preload', 'auto'); });
  const d = document.createElement('div'); d.appendChild(t.content); return d.innerHTML; };
const load = s => { covers(s); const w = [...s.querySelectorAll('[data-later-src], [data-later-poster]')]; w.forEach(m => ['poster', 'src'].forEach(k => { const a = 'data-later-' + k; if (m.hasAttribute(a)) { m.setAttribute(k, m.getAttribute(a)); m.removeAttribute(a); } }));
  return Promise.race([new Promise(r => setTimeout(r, 4000)), Promise.all(w.map(m => m.tagName === 'IMG' ? m.decode().catch(() => {}) : new Promise(r => { if (m.readyState >= 2) r(); else ['loadeddata', 'error'].forEach(e => m.addEventListener(e, r, { once: true })); })))]); };
let near = null; onLeave(() => { if (near) near.disconnect(); near = null; });
const sections = () => [...SV.querySelectorAll('section.wsong')];
/* a clip is done when all of it is here, when the browser has stopped fetching it, or when it can't be fetched */
const fetched = m => m.error || m.networkState === 1 || m.networkState === 3 || (m.buffered.length && m.buffered.end(m.buffered.length - 1) >= m.duration - .2);
/* the opened chapter's clips, and any other chapter already loading, finish before the next chapter starts: all at once, they stopped the one that was playing */
const quiet = async first => { while (open && first.isConnected && ([...SV.querySelectorAll('.wvid video')].some(v => !v.paused) || first.querySelector('video[data-later-src]') || ![...SV.querySelectorAll('.wsong video[src]')].every(fetched))) await new Promise(r => setTimeout(r, 250)); };
/* a chapter just below or above the opened one shows its pictures at once; its clips wait for the opened chapter's, unless it is scrolled into view */
const soon = async (first, s) => { covers(s); while (open && s.isConnected && !seen(s) && (first.querySelector('video[data-later-src]') || ![...first.querySelectorAll('video[src]')].every(fetched))) await new Promise(r => setTimeout(r, 150)); if (open && s.isConnected) load(s); };
const watch = v => { const first = document.getElementById(v.ch ? 'wsong-' + v.ch : 'wstory');
  near = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) soon(first, e.target); }), { root: SV, rootMargin: '700px 0px' }); sections().forEach(s => { if (s !== first) near.observe(s); }); };
const loadRest = async v => { const all = sections(), at = Math.max(0, all.findIndex(s => s.id === (v.ch ? 'wsong-' + v.ch : 'wstory')));
  await Promise.race([MirrorEye.warm(), new Promise(r => setTimeout(r, 4000))]);   // the Mirror is one click away: its eye comes before the other chapters
  for (const s of all.map((s, i) => [Math.abs(i - at) - (i > at ? .5 : 0), s]).sort((a, b) => a[0] - b[0]).map(x => x[1])) { await quiet(all[at]); if (!open || !s.isConnected) return; await load(s); } };

/* the opened chapter's pictures start loading while the old page is still fading out */
let held = [], heldFor;
const ahead = v => { const key = v.ch || 'story'; if (heldFor === key && held.length) return; heldFor = key; const t = document.createElement('template'); t.innerHTML = ChaptersView(); const s = t.content.getElementById(v.ch ? 'wsong-' + v.ch : 'wstory');
  if (s) covers(s);
  held = s ? [...[...s.querySelectorAll('video[poster]')].map(v => v.getAttribute('poster')), ...[...s.querySelectorAll('img[src]')].map(i => i.getAttribute('src'))].map(u => { const p = new Image(); p.src = u; p.decode().catch(() => {}); return p; }) : []; };

/* where the page opens: a chapter sits 130 px from the top (on a screen too short for that, its panel sits right under the header, so the whole panel shows), the story panel 110 px lower than its section */
const place = v => { if (v.ch) { const e = document.getElementById('wsong-' + v.ch); if (e) { e.scrollIntoView({ block: 'start', behavior: 'instant' }); const r = e.querySelector('.wpanel').getBoundingClientRect(); if (r.bottom > innerHeight - 8) SV.scrollTop += r.top - 140; } }
  else if (v.story) { const e = document.getElementById('wstory'); if (e) { e.scrollIntoView({ block: 'start', behavior: 'instant' }); SV.scrollTop -= 110; } } };
/* everything on screen can be drawn: pictures decoded, clips showing their still (the same picture as their first frame), kaleidoscope painted, snowflake there */
const seen = e => { const r = e.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; };
const ready = () => coversIn && ![...SV.querySelectorAll('img[data-later-src]')].some(seen) && [...SV.querySelectorAll('img')].every(i => !seen(i) || !i.getAttribute('src') || (i.complete && i.naturalWidth)) && [...SV.querySelectorAll('.wsong video')].every(v => !seen(v) || v.readyState >= 2 || still(v))
  && [...SV.querySelectorAll('canvas.wkal')].every(c => !seen(c) || c._t !== undefined) && [...SV.querySelectorAll('.wleaf3')].every(b => !seen(b) || b._ico);

return {
  enter(v) { open = true; Site.sound.stopSiteMusic(); ins.forEach(f => f(v)); place(v); { const s = document.getElementById(v.ch ? 'wsong-' + v.ch : 'wstory'); coversIn = !s; if (s) Promise.race([covers(s), new Promise(r => setTimeout(r, 250))]).then(() => { coversIn = true; }); }
    { const s = document.getElementById(v.ch ? 'wsong-' + v.ch : 'wstory'); Promise.race([new Promise(r => setTimeout(r, 1200)), Promise.all([...s.querySelectorAll('img[src]')].map(i => i.decode().catch(() => {})))]).then(() => { if (open && s.isConnected) load(s); }); } requestAnimationFrame(loop); },
  place, ready, html, ahead, isOpen: () => open,
  shown(v) { shows.forEach(f => f(v)); watch(v); loadRest(v); },
  leave() { outs.forEach(f => f()); open = false; SV.querySelectorAll('.wsong video, .wsong audio').forEach(m => m.pause()); held = []; },
  warm() { snow().catch(() => {}); }
};
})();
