/* <demo-reel>: the Dome Viewer, Live at the Planetarium and the Demo Reel Explainer.
   class "embed wide flow" = inside the Mirror page (Dome Viewer, planetarium, explainer, partner); class "page" = its own page (explainer, Dome Viewer, planetarium).
   From outside: el.play() plays the reel, el.shadowRoot holds its parts, el.ready says it can be shown. */
(() => {
const D3 = window.THREE;
/* a file that fails to arrive is asked for again, twice, so one dropped connection never leaves the reel empty */
const again = (get, left = 2) => get().catch(e => left ? new Promise(r => setTimeout(r, 400)).then(() => again(get, left - 1)) : Promise.reject(e));
const css = again(() => fetch('/css/demo-reel.css').then(r => r.ok ? r.text() : Promise.reject(r.status)));
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('not loaded: ' + src)); }; document.head.appendChild(s); });
let orbit = null; const need = () => orbit || (orbit = D3.OrbitControls ? Promise.resolve() : again(() => script('/dome/OrbitControls.js')).catch(e => { orbit = null; throw e; }));
const SECTION = {
about: `<section id="about">
  <div class="slide">
    <div class="head"><h1>Demo Reel Explainer</h1></div>
    <div class="wsnd-sec"><button type="button" class="wleaf3" aria-label="Click here for sound"><span class="wsnd-t wsnd-l">Click here</span><span class="wleaf3-c"></span><span class="wsnd-t wsnd-r">for sound</span></button></div>
    <div class="fs in">
      <div class="sprockets" aria-hidden="true"></div>
      <div class="row"><div class="panel" id="ex"></div></div>
      <div class="sprockets" aria-hidden="true"></div>
    </div>
  </div>
</section>`,
partner: `<section id="partner">
  <div class="slide">
    <div class="head"><h1>Partner with The Mirror</h1></div>
    <p class="pt-say">Investment and sponsorship opportunities available.</p>
    <div class="pt-go"><a class="pt-pill" href="/#contact">Contact</a></div>
  </div>
</section>`,
reel: `<section id="reel">
  <div class="slide">
    <div class="head"><h2>Dome Viewer</h2></div>
    <div class="fs in">
      <div class="sprockets" aria-hidden="true"></div>
      <div class="row">
        <div class="panel viewer" id="viewer">
          <div class="screen" id="gl">
            <canvas id="glc" aria-label="Dome viewer: drag to tilt and look around"></canvas>
            <button type="button" class="big" id="bigPlay" aria-label="Play the demo reel"><svg viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="pg" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#ff8a80"/><stop offset=".42" stop-color="#e5262c"/><stop offset="1" stop-color="#6e0a0e"/></radialGradient></defs><circle cx="32" cy="32" r="31" fill="url(#pg)"/><path d="M25.5 19v26l21-13z" fill="#fff"/></svg></button>
          </div>
          <div class="side">
            <h3>Dome viewer</h3>
            <ol>
              <li>Drag to tilt the dome.</li>
              <li>Zoom in and out.</li>
            </ol>
            <div class="vtips"><button type="button" class="vtip" id="vtilt" aria-label="Tilt the dome"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M11 11.5V4a1.5 1.5 0 0 1 3 0v7.5"/><path d="M14 11.5V5.5a1.5 1.5 0 0 1 3 0V13"/><path d="M17 9.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1.5a6.5 6.5 0 0 1-5.3-2.7L3.5 15.6a1.6 1.6 0 0 1 2.4-2.1L8 15.5"/></svg><span>Drag to tilt the dome.</span></button><button type="button" class="vtip" id="vzoom" aria-label="Zoom in"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/><path d="M10.5 7.5v6M7.5 10.5h6"/></svg><span>Zoom in and out.</span></button></div>
            <div class="ctl">
              <button type="button" id="pp">Play</button>
              <button type="button" id="inside" aria-pressed="false">Inside the dome</button>
              <button type="button" id="master">Reset</button>
            </div>
            <div><div class="bar" id="bar" role="slider" tabindex="0" aria-label="Place in the reel" aria-valuemin="0"><i><b id="pr"></b></i></div><span class="time" id="tm">0:00 / 5:17</span></div>
            <div class="rule" aria-hidden="true"></div>
            <p class="credit">Music: <strong>“Da Da Da” by Daily House</strong>. Not licensed for The Mirror; used here for this demo reel only.</p>
            <a class="sp" href="https://open.spotify.com/track/5vh0G0Kq0fGWvKzC4cEJOp" target="_blank" rel="noopener" aria-label="Listen to Da Da Da by Daily House on Spotify">
              <span class="pill"><img class="cv" id="cv" alt="" draggable="false"><span class="tx"><b>Da Da Da</b><small>Daily House · Listen on Spotify</small></span></span>
              <svg viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="sg" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#9dffc0"/><stop offset=".42" stop-color="#1ed760"/><stop offset="1" stop-color="#0a5a26"/></radialGradient></defs><circle cx="32" cy="32" r="31" fill="url(#sg)"/><g fill="none" stroke="#0b0b0b" stroke-linecap="round"><path d="M17 26.5c9.5-3 21-2.2 30 2.8" stroke-width="4.2"/><path d="M19 34.3c7.8-2.3 17-1.6 24.2 2.3" stroke-width="3.5"/><path d="M20.8 41.5c6.1-1.7 13-1.2 18.6 1.8" stroke-width="2.9"/></g></svg>
            </a>
          </div>
        </div>
      </div>
      <div class="sprockets" aria-hidden="true"></div>
    </div>
  </div>
</section>`,
phone: `<section id="phone">
  <div class="slide">
    <div class="head"><h2>Live at the Planetarium</h2></div>
    <div class="fs in">
      <div class="sprockets" aria-hidden="true"></div>
      <div class="row">
        <div class="panel phone-panel">
          <p class="cap">A short clip I filmed on my phone at the <strong>H.R. MacMillan Space Centre</strong>.<br>The dome is 65 feet across. Everything looks and sounds much bigger.</p>
          <div class="phone" id="ph">
            <div class="scr" id="scr">
              <video id="pv" data-clip="/mirror-preview/demo-reel/Mirror_in_the_dome_phone.mp4" poster="/mirror-preview/demo-reel/phone_poster.jpg" playsinline preload="metadata"></video>
              <button type="button" class="big" id="phPlay" aria-label="Play the phone video"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="url(#pg)"/><path d="M25.5 19v26l21-13z" fill="#fff"/></svg></button>
              <div class="ptl" id="ptl"><div class="bar" id="pbar" role="slider" tabindex="0" aria-label="Place in the clip" aria-valuemin="0"><i><b id="ppr"></b></i></div><span class="time" id="ptm">0:00 / 0:00</span></div>
            </div>
          </div>
        </div>
      </div>
      <div class="sprockets" aria-hidden="true"></div>
    </div>
  </div>
</section>`
};
const REEL = '<video id="v" data-clip="/mirror-preview/demo-reel/Mirror_Demo_Reel_r8_domeview_eq.mp4" crossorigin="anonymous" playsinline preload="metadata" style="display:none"></video>';

customElements.define('demo-reel', class extends HTMLElement {
  connectedCallback() {
    if (this._on) return; this._on = true; this._gl = []; this._stop = new AbortController(); this.hush = Site.sound.muted();
    const root = this.attachShadow({ mode: 'open' }), order = this.classList.contains('page') ? ['about', 'partner', 'reel', 'phone'] : ['reel', 'phone', 'about', 'partner'];
    this.ready = Promise.all([css, need()]).then(([text]) => { if (!this.isConnected) return;
      root.innerHTML = '<style>' + text + '</style><div class="root">' + order.map(k => SECTION[k]).join('\n') + REEL + '</div>';
      const size = () => this.style.setProperty('--dw', this.clientWidth + 'px'); size(); this._size = new ResizeObserver(size); this._size.observe(this);
      build(this, root); this._sound();
      /* its own page: the clips load at once. Inside the Mirror: after the eye, or as soon as the visitor touches the reel */
      const clips = () => { if (!this.isConnected) return; root.querySelectorAll('video[data-clip]').forEach(m => { const u = m.dataset.clip; m.removeAttribute('data-clip');
        if (m.dataset.whole == null) { m.src = u; return; }   /* the flight: all of it in memory before it plays, so it never waits for the internet */
        fetch(u).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => { if (this.isConnected) m.src = m._blob = URL.createObjectURL(b); }).catch(() => { m.src = u; }); }); };
      if (this.classList.contains('page')) clips(); else { MirrorEye.first(clips); root.addEventListener('pointerdown', clips, { capture: true, once: true }); } });
    document.addEventListener('site-sound', () => this._sound(), { signal: this._stop.signal });
    root.addEventListener('play', () => this._sound(), true);
    root.addEventListener('click', e => { if (e.target.closest('.pt-pill')) { e.preventDefault(); Site.go({ page: 'contact' }); } });
  }
  /* the site's sound button rules everything in here */
  _sound() { this.hush = Site.sound.muted(); [this._audio, ...this.shadowRoot.querySelectorAll('#v, #pv')].forEach(m => { if (m) m.muted = this.hush; }); }
  /* leaving the page: every sound, clip and drawing loop stops, and the graphics memory is given back */
  disconnectedCallback() { queueMicrotask(() => { if (!this.isConnected && !this._ended) this._end(); }); }   /* the Mirror's layout moves this element to its place; being moved is not leaving */
  _end() { this._ended = true; this._stop.abort(); if (this._size) this._size.disconnect(); [this._audio, ...this.shadowRoot.querySelectorAll('video')].forEach(m => { if (m) { m.pause(); m.removeAttribute('src'); m.load(); } });
    this._gl.forEach(r => { r.dispose(); r.forceContextLoss(); }); this._gl = []; }
  play() {}
  quiet() { [this._audio, ...this.shadowRoot.querySelectorAll('#v, #pv')].forEach(m => { if (m) m.pause(); }); }
});

/* one timeline for both players: the line fills as it plays, "0:00 / 5:17" beside it; a click goes to that place, and with drag on it can be pulled along.
   It never changes playing or paused: a playing clip plays on from the new place, a paused one stays paused there. */
const fmt = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
function timeline(m, bar, fill, label, { total = 0, onSeek } = {}) {
  let held = false, want = null;
  const paint = t => { const d = m.duration || total; fill.style.width = (d ? t / d * 100 : 0) + '%'; label.textContent = fmt(t) + ' / ' + fmt(Math.round(d)); bar.setAttribute('aria-valuenow', Math.round(t)); if (d) bar.setAttribute('aria-valuemax', Math.round(d)); bar.setAttribute('aria-valuetext', label.textContent); };
  const seek = t => { if (!m.duration) return; t = Math.max(0, Math.min(m.duration - .05, t)); if (m.seeking) want = t; else m.currentTime = t; paint(t); if (onSeek) onSeek(); };   /* while the picture is still catching up, only the newest place counts */
  const at = e => { const b = bar.getBoundingClientRect(); seek((e.clientX - b.left) / b.width * m.duration); };
  m.addEventListener('seeked', () => { if (want != null) { const t = want; want = null; m.currentTime = t; } });
  ['timeupdate', 'loadedmetadata'].forEach(ev => m.addEventListener(ev, () => { if (!held && want == null) paint(m.currentTime); }));
  bar.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); held = true; bar.classList.add('held'); try { bar.setPointerCapture(e.pointerId); } catch (_) {} at(e); });
  bar.addEventListener('pointermove', e => { if (held) at(e); });
  ['pointerup', 'pointercancel'].forEach(ev => bar.addEventListener(ev, () => { held = false; bar.classList.remove('held'); }));
  bar.addEventListener('keydown', e => { const k = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); seek(m.currentTime + k); } });
  paint(0);
}

function build(host, root) {
  const T3 = D3, $ = id => root.getElementById(id), signal = host._stop.signal, live = () => host.isConnected;
  /* slides expand in as they come into view */
  (() => { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('ms-in'); io.unobserve(e.target); } }), { threshold: .15 }); root.querySelectorAll('.in').forEach(el => io.observe(el)); })();

  /* the dome viewer: the reel's dome half (zenith to horizon) on a 3D half-sphere, as the audience sees it from inside. The viewer never turns by itself: only the visitor moves it. */
  (() => {
    const cv = $('glc'), box = $('gl'), viewer = $('viewer'), v = $('v');
    const pv = $('pv');
    const pp = $('pp'), inside = $('inside'), master = $('master'), bar = $('bar'), pr = $('pr'), tm = $('tm');
    const R = new T3.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); R.setClearColor(0, 0); host._gl.push(R);
    const scene = new T3.Scene(), cam = new T3.PerspectiveCamera(40, 1, .01, 100);
    const still = new T3.TextureLoader().load('/mirror-preview/demo-reel/hive_top_clean.jpg');   /* before play: the reel's opening hive */
    const vt = new T3.VideoTexture(v); vt.minFilter = T3.LinearMipmapLinearFilter; vt.magFilter = T3.LinearFilter; vt.generateMipmaps = true; vt.anisotropy = R.capabilities.getMaxAnisotropy(); still.anisotropy = vt.anisotropy; still.minFilter = T3.LinearMipmapLinearFilter;   /* r17 (Sandy): crisp lines: mipmaps + anisotropy, so the fine lines near the centre don't break up */
    const mat = new T3.MeshBasicMaterial({ map: still, side: T3.DoubleSide });
    const geo = new T3.SphereGeometry(1, 192, 96, 0, Math.PI * 2, 0, Math.PI / 2); geo.scale(-1, 1, 1);   /* reads the right way round from inside */
    { const dm = new T3.Mesh(geo, mat); dm.rotation.y = -Math.PI / 2; scene.add(dm); }   /* r17 (Sandy): the picture read upside down / mirrored; turned so THE MIRROR reads exactly like the dome master (checked against the reel frame at 74 s), front still at 6 o'clock */   /* r8 (Sandy): the dome master's bottom faces the viewer, so the tick sits at 6 o'clock */
    /* r17 (Sandy): the viewer's rim is the plain thin blue line again (the big glowing outline stays on the Explainer only) */
    const rim = new T3.Mesh(new T3.TorusGeometry(1.0, .004, 6, 256), new T3.MeshBasicMaterial({ color: 0x9fb4d8, transparent: true, opacity: .7 })); rim.rotation.x = Math.PI / 2; scene.add(rim);
    /* r6: a tiny tick on the rim at the top of the dome master (the reel's front), so up and down can be found */
    const tk = new T3.Line(new T3.BufferGeometry().setFromPoints([new T3.Vector3(0, 0, -1.008), new T3.Vector3(0, 0, -1.042)]), new T3.LineBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: .8 }));   /* Dec 21 (Sandy): no tick on the viewer (the dome only tilts up and down now) */
    cam.up.set(0, 0, 1);   /* r15 (Sandy): tilt from anywhere, Reset included: the orbit axis lies across the screen, so every drag direction tilts the dome (no turning at the flat view) */
    /* Dec 22: scrolling with the pointer over the dome moves the page. Only a trackpad pinch (it arrives as scroll with ctrlKey) still zooms; the magnifier zooms too.
       To have scroll zoom the dome again, delete this line and the one after the controls. */
    let ctl; cv.addEventListener('wheel', e => { ctl.enableZoom = e.ctrlKey; }, { passive: true });
    ctl = new T3.OrbitControls(cam, cv); ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.enablePan = false; ctl.minDistance = .3; ctl.maxDistance = 4.2; ctl.rotateSpeed = .6; ctl.zoomSpeed = .8; ctl.autoRotate = false;
    cv.addEventListener('wheel', () => { ctl.enableZoom = true; }, { passive: true });
    ctl.target.set(0, .3, 0);
    /* the starting view: from below and to the side, so it reads as a dome */
    const OUT = { p: new T3.Vector3(0, -1.927, 3.205), t: new T3.Vector3(0, .3, 0), f: 34 }   /* r15 (Sandy): same distance and lens as Reset, so the dome never changes size when it tilts */, IN = { p: new T3.Vector3(0, .02, .03), t: new T3.Vector3(0, .5, 0), f: 100 }, TOP = { p: new T3.Vector3(0, -3.6, .001), t: new T3.Vector3(0, .3, 0), f: 34 };
    cam.position.copy(TOP.p); cam.fov = TOP.f;   /* r12 (Sandy): the viewer opens flat, in the dome-master view, tick at 6 o'clock */ cam.updateProjectionMatrix();
    { ctl.update(); const az = ctl.getAzimuthalAngle(); ctl.minAzimuthAngle = az; ctl.maxAzimuthAngle = az; }   /* Dec 21 (Sandy): "restrict it just to go up and down": the dome tilts up and down only, never side to side, never turns */
    let tw = null; const go = (to, btn) => { const a = { p: cam.position.clone(), t: ctl.target.clone(), f: cam.fov }, t0 = performance.now(); tw = k => { const e = Math.min(1, (k - t0) / 1600), s = e * e * (3 - 2 * e); cam.position.lerpVectors(a.p, to.p, s); ctl.target.lerpVectors(a.t, to.t, s); cam.fov = a.f + (to.f - a.f) * s; cam.updateProjectionMatrix(); if (e >= 1) tw = null; };
      inside.setAttribute('aria-pressed', btn === inside ? 'true' : 'false'); };
    inside.addEventListener('click', () => go(inside.getAttribute('aria-pressed') === 'true' ? OUT : IN, inside.getAttribute('aria-pressed') === 'true' ? null : inside));
    master.addEventListener('click', () => go(TOP, null));
    { const vt = $('vtilt'), vz = $('vzoom');   /* r24 (Sandy): the hand tilts the dome (flat <-> tilted); the magnifier zooms in, and from close up it zooms back out */
      if (vt) vt.addEventListener('click', () => { const flat = Math.abs(cam.position.clone().sub(ctl.target).normalize().y) > .97; go(flat ? OUT : TOP, null); });
      if (vz) vz.addEventListener('click', () => { const d = cam.position.distanceTo(ctl.target), dir = cam.position.clone().sub(ctl.target).normalize(), nd = d > 1.6 ? d * .55 : 3.9; go({ p: ctl.target.clone().add(dir.multiplyScalar(nd)), t: ctl.target.clone(), f: 34 }, null); }); }   /* r8 (Sandy): Reset = the flat dome-master view, tick at 6 o'clock */   /* r6: Reset = back to the starting side view */
    ctl.addEventListener('start', () => { tw = null; });
    /* wide field of view when close: inside the dome it feels like sitting under it */
    ctl.addEventListener('change', () => { if (tw) return; const d = cam.position.distanceTo(ctl.target), f = d < .9 ? 34 + (1 - d / .9) * 66 : 34;   /* r15 (Sandy): no auto-shrink: the size only changes when she zooms */ if (Math.abs(f - cam.fov) > .3) { cam.fov = f; cam.updateProjectionMatrix(); } });
    const fit = () => { const w = box.clientWidth, h = box.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w || !h) return; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { R.setPixelRatio(d); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } };
    const loop = k => { if (!live()) return; requestAnimationFrame(loop); fit(); if (tw) tw(k); ctl.update(); R.render(scene, cam); }; requestAnimationFrame(loop);
    { const warm = () => { if (v.preload !== 'auto' && v.paused && !v.currentTime) { v.preload = 'auto'; try { v.load(); } catch (e) {} } };   /* Dec 21 (Sandy: "I want to press play and then have it start immediately"): the reel starts buffering as soon as the viewer comes near, not on the click */
      try { const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { warm(); io.disconnect(); } }, { rootMargin: '1200px 0px' }); io.observe(viewer || cv); } catch (e) { warm(); }
      setTimeout(warm, 6000); }
    const play = () => { if (v.paused) { if (!pv.paused) pv.pause(); mat.map = vt; mat.needsUpdate = true; v.play().catch(() => {}); } else v.pause(); };
    v.volume = .457; pv.volume = .65;   /* Jan 2 (Sandy: "100% audio needs to be level"): the reel (-13.1 LUFS) and the planetarium film (-16.3) as loud as the chapters: js/chapters.js, LOUD */
    host.play = () => { v.muted = host.hush; if (v.paused) play(); };   /* r25 (Sandy): the Mirror page's dome portal plays the reel here, with sound */
    $('bigPlay').addEventListener('click', play); pp.addEventListener('click', play);
    /* r6: a click or tap on the dome plays and pauses; a drag only tilts */
    let dn = null; cv.addEventListener('pointerdown', e => { dn = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn.x, e.clientY - dn.y) < 6 && performance.now() - dn.t < 350) play(); dn = null; });
    /* r6: when the ring of fire appears (189 s), tilt to the side view so the low ceiling shows; then the visitor is free again */
    let lastT = 0; v.addEventListener('timeupdate', () => { const t = v.currentTime; if (lastT < 188.4 && t >= 188.4 && t < 196) go(OUT, null); lastT = t; });
    v.addEventListener('seeked', () => { lastT = v.currentTime; });
    v.addEventListener('play', () => { if (host.pauseExplainer) host.pauseExplainer(); viewer.classList.add('on'); pp.textContent = 'Pause'; }); v.addEventListener('pause', () => { pp.textContent = 'Play'; }); v.addEventListener('ended', () => { viewer.classList.remove('on'); pp.textContent = 'Play'; });
    timeline(v, bar, pr, tm, { total: 317, onSeek: () => { mat.map = vt; mat.needsUpdate = true; } });
    /* the phone: one sound at a time */
    const ph = $('ph'), scr = $('scr');
    timeline(pv, $('pbar'), $('ppr'), $('ptm'));   /* Sandy Dec 21: drag to any place in the clip */
    $('ptl').addEventListener('click', e => e.stopPropagation());
    scr.addEventListener('click', () => { if (pv.paused) { if (!v.paused) v.pause(); pv.play().catch(() => {}); } else pv.pause(); });
    pv.addEventListener('play', () => { if (host.pauseExplainer) host.pauseExplainer(); ph.classList.add('on'); }); pv.addEventListener('pause', () => ph.classList.remove('on')); pv.addEventListener('ended', () => ph.classList.remove('on'));
  })();

  /* r6: the explainer, from Sandy's Demo Reel Explainer deck, in the order each thing appears in the reel */
  (() => {
    const D = '/mirror-preview/demo-reel/';
    /* Dec 20 (Sandy): word for word from her Canva deck "FINALTheMirror_Demo_Reel_Explainer" (DAHakOkhj5U): her kicker, title and paragraphs, one <p> per line of the slide.
       Only spelling typos fixed (cinematic, signature, I'm, its). The Low Ceiling slide is not in that deck: its words wait for Sandy. s = the grid caption (not shown in the panel). */
    const S = [
      { k: 'Hive · Torus · Tunnel', t: 'Living Geometry', img: 'ex7_geometry.jpg', s: 'Hive · Torus · Tunnel', p: ['Sacred geometries open the feature, representing the building blocks of life and creating the container for the story. Mathematically exact and locked to the beat.'] },
      { k: 'Fascia', t: 'Clockwork', img: 'ex4_clockwork.jpg', s: 'Fascia', p: ['Bands I called fascia move together like gears in a clock, stretching and pulsing with the music. Built in code.'] },
      { k: 'The Blue Jewel', t: 'Space', img: 'ex4_space.jpg', s: 'The Blue Jewel', p: ['Earth as a perfect sphere, wrapped in NASA satellite imagery. A proof of concept in 3JS, to be built upon in Unreal Engine at full cinematic quality.'] },
      { k: 'Whale', t: 'Block-ins Built in Code', img: 'ex5_whale.jpg', vid: 'ex5_whale.mp4', s: 'Whale', p: ['A 16-metre humpback whale, built entirely in code with no models or textures, to be recreated by a 3D artist in Maya and Unreal Engine.'] },
      { k: 'The Sun', t: 'The Low Ceiling', img: 'ex4_sun.jpg', low: 1, s: 'The Sun', p: ['An effect you can only feel in a dome: the sun fills the whole sky, and the ceiling seems to come down over the audience.'] },
      { k: 'Cymatics in Blender', t: 'Shaping Sound', img: 'ex4_sound.jpg', s: 'Cymatics in Blender', p: ['447 cymatic patterns from real Chladni plate physics, shifting in golden sand. These particle transitions play throughout the film, across fire, water, earth and sand.'] },
      { k: 'K-Patterns', t: 'Real Nature', img: 'ex4_nature.jpg', s: 'K-Patterns', p: ['Real moving imagery from licensed stock, our signature 2D asset. Kaleidoscoped, or placed at the zenith, the one spot on the dome with no warping.'] },
      { k: 'Terrain from Real Data', t: 'Flyovers', img: 'ex3_places.jpg', fly: 1, s: 'Terrain from Real Data', p: ['Squamish and Howe Sound, flown from real elevation and satellite data. A block-in to test flight comfort on the dome, to be remade in Unreal Engine.'] }
    ];
    const box = $('ex'); if (!box) return;
    const tx = (o, h) => `<div class="tx"><span class="exk">${o.k}</span><${h} class="ex-t">${o.t}</${h}>${o.p.map(x => `<p class="ex-p">${x}</p>`).join('')}${o.by ? `<span class="ex-by">${o.by}</span>` : ''}</div>`;
    box.classList.add('exs');
    box.innerHTML = S.map((o, i) => `<div class="st${i ? '' : ' on'}" aria-hidden="${i ? 'true' : 'false'}">${tx(o, 'h3')}<div class="im${o.imgs ? ' cyc' : ''}">${(o.imgs || [o.img]).map((m, j) => `<img src="${D + m}" alt=""${j ? '' : ' class="on"'}>`).join('')}</div></div>`).join('')
      + `<button type="button" class="arw prev" aria-label="Previous slide"></button><button type="button" class="arw next" aria-label="Next slide"></button><div class="dots">${S.map((o, i) => `<button type="button" aria-label="Slide ${i + 1}: ${o.t}"${i ? '' : ' class="on"'}></button>`).join('')}<span id="exn">1 / ${S.length}</span></div>`;
    /* r12 (Sandy): one fixed place for the words on every slide: the orange kicker on the same line, every headline on ONE line at one shared size */
    const fitTx = () => { const h = box.clientHeight; box.style.setProperty('--ex-top', Math.round(h * (host.classList.contains('wide') ? .06 : .3)) + 'px');
      if (host.classList.contains('wide')) { const s0 = box.querySelector('.st'), cs = getComputedStyle(s0), ih = s0.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom); box.style.setProperty('--ex-imw', Math.round(ih) + 'px'); box.style.setProperty('--ex-txw', Math.round(box.clientWidth * .345) + 'px'); 
        const ch = ih, mh = Math.max(...[...box.querySelectorAll('.st .tx')].map(e => e.offsetHeight)); if (mh > 20) box.querySelectorAll('.st .tx').forEach(e => { e.style.marginTop = Math.max(0, Math.round((ch - e.offsetHeight) / 2)) + 'px'; }); }   /* r24c (Sandy): each slide's words centred on the dome on their own */   /* r23 (Sandy): the words sit centred against the dome (the tallest slide's words centred, so every slide keeps the same top line) */
      if (host.classList.contains('wide')) requestAnimationFrame(() => { box.style.setProperty('--ex-dx', '0px'); const s1 = box.querySelector('.st.on') || box.querySelector('.st'), im = s1.querySelector('.im'), br = box.getBoundingClientRect(), bw = box.offsetWidth, sc = br.width / bw || 1;   /* r21 (Sandy): centre the group by what you see: words' left edge to the dome's blue rim */
        const L = Math.min(...[...s1.querySelectorAll('.tx > *')].map(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().left; })), ir = im.getBoundingClientRect(), Rr = ir.left + ir.width / 2 + ir.height * .445;
        box.style.setProperty('--ex-dx', Math.round(((br.right - Rr) - (L - br.left)) / 2 / sc) + 'px');  if (draw) draw(); });   /* the dome moves with its column, seen or not */
      const ts = [...box.querySelectorAll('.ex-t')], tx = box.querySelector('.st .tx'); if (!ts.length || !tx) return; box.style.removeProperty('--ex-ts');
      const fs = parseFloat(getComputedStyle(ts[0]).fontSize), avail = tx.clientWidth || tx.getBoundingClientRect().width;
      const wmax = Math.max(...ts.map(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width || e.scrollWidth; }));
      if (avail > 50 && wmax > avail) box.style.setProperty('--ex-ts', Math.floor(fs * avail / wmax) + 'px'); };
    addEventListener('resize', fitTx, { signal }); (document.fonts ? document.fonts.ready : Promise.resolve()).then(fitTx); new ResizeObserver(fitTx).observe(box);   /* measured again whenever the panel changes size: the Mirror gives the reel its full width a moment after it is built */
    /* r13 (Sandy picked option 3): the headline is written by a sweep of blue light on the beat; letters are spans, so nothing in the layout moves */
    box.querySelectorAll('.ex-t').forEach(h => { const s = h.textContent; h.setAttribute('aria-label', s); h.innerHTML = [...s].map(c => `<span aria-hidden="true">${c === ' ' ? '&nbsp;' : c}</span>`).join(''); });
    const st = [...box.querySelectorAll('.st')], dots = [...box.querySelectorAll('.dots button')], n = $('exn'); let cur = 0;
    let show = i => { cur = (i + S.length) % S.length; st.forEach((e, j) => { e.classList.toggle('on', j === cur); e.setAttribute('aria-hidden', j === cur ? 'false' : 'true'); }); dots.forEach((d, j) => d.classList.toggle('on', j === cur)); n.textContent = (cur + 1) + ' / ' + S.length; };
    box.querySelector('.prev').addEventListener('click', () => show(cur - 1)); box.querySelector('.next').addEventListener('click', () => show(cur + 1));
    dots.forEach((d, j) => d.addEventListener('click', () => show(j)));
    addEventListener('keydown', e => { const r = box.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; if (e.key === 'ArrowRight') show(cur + 1); if (e.key === 'ArrowLeft') show(cur - 1); }, { signal });
    let sx = null; box.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true }); box.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1)); sx = null; });
    /* r12 Dec 19 (Sandy): every picture is one live dome inside a glowing blue outline, the same size on every card. 8 counts per card on the story arc song
       "Almost Human" (100 BPM, 0.6 s a count; the clip starts on beat 1), each card switching on beat 1. Flat > 45 deg slant (dome seen from below) > flat, then the
       move to the next card. The last card is our real Squamish flyover: the picture grows out of the circle to fill the panel. Nothing turns. Sound only after a click. */
    const cvx = document.createElement('canvas');
    let rd; try { rd = new T3.WebGLRenderer({ canvas: cvx, antialias: true, alpha: true }); } catch (e) { return; }
    host._gl.push(rd); cvx.className = 'dome3'; box.appendChild(cvx); box.classList.add('has3');
    rd.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    const CT = .6, CARD = 8, LOOP = S.length * CARD;   /* counts */
    const sc = new T3.Scene(), cam = new T3.PerspectiveCamera(30, 1, .1, 50), ld = new T3.TextureLoader();
    const tx3 = S.map(o => { if (o.fly) return null; const t = ld.load(D + o.img); t.anisotropy = 8; t.minFilter = T3.LinearMipmapLinearFilter; return t; });
    /* the whale swims (Dec 23): its film starts when the picture arrives on count 2 and follows the counts; until it has loaded, the still stands in for that pass */
    const swim = S.map(o => { if (!o.vid) return null; const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = D + o.vid;
      const t = new T3.Texture(v); t.anisotropy = 8; t.minFilter = T3.LinearMipmapLinearFilter; v.addEventListener('seeked', () => { t.needsUpdate = true; if (!run && draw) draw.__k = ''; }); signal.addEventListener('abort', () => { v.pause(); v.removeAttribute('src'); v.load(); }); return { v, t, held: false, on: false }; });
    const swimming = (w, lc) => { const { v } = w, at = Math.max(0, lc - SH) * CT, end = v.duration - .05;
      if (lc < SH) { w.held = v.readyState < 3; w.on = false; if (!v.paused) v.pause(); if (v.currentTime && !v.seeking) v.currentTime = 0; return null; }
      if (!w.on && v.readyState < 2) w.held = true; if (w.held) return null; w.on = true;
      if (!v.seeking && Math.abs(v.currentTime - Math.min(at, end)) > .15) v.currentTime = Math.min(at, end);
      if (run && at < end) { if (v.paused) v.play().catch(() => {}); } else if (!v.paused) v.pause();
      if (v.readyState >= 2) w.t.needsUpdate = true; return w.t; };
    const NG = 96, pos = [], idx = [];
    for (let j = 0; j <= NG; j++) for (let i = 0; i <= NG; i++) pos.push(i / NG * 2 - 1, j / NG * 2 - 1, 0);
    for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) { const a = j * (NG + 1) + i, b = a + 1, c = a + NG + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    const U = { tB: { value: tx3[0] }, b: { value: 1 }, ra: { value: 1 }, bk: { value: 1 }, low: { value: 0 }, sr: { value: 1 } };
    const mat = new T3.ShaderMaterial({ uniforms: U, side: T3.DoubleSide, transparent: true, depthWrite: false,
      vertexShader: `uniform float low, sr; varying vec2 vU; void main(){ vec2 a = position.xy; vec2 dc = vec2(a.x*sqrt(1.0-a.y*a.y*.5), a.y*sqrt(1.0-a.x*a.x*.5)); float r = min(1.0, length(dc)), th = r*1.5707963, ph = atan(dc.y, dc.x);
        vU = .5 + dc*.5; vec3 P = vec3(sin(th)*cos(ph), cos(th), sin(th)*sin(ph)); float te = sr*1.5707963; if (low > .5) P = vec3(dc.x*sin(te), cos(te), dc.y*sin(te));   /* the sun is a flat ceiling: a level disc whose edge sits on the dome */
        gl_Position = projectionMatrix * modelViewMatrix * vec4(P, 1.0); }`,
      fragmentShader: `uniform sampler2D tB; uniform float b, bk, low; varying vec2 vU; void main(){ float ed = low > .5 ? 1.0 - smoothstep(.482, .5, length(vU - .5)) : 1.0; gl_FragColor = vec4(texture2D(tB, vU).rgb * b * bk * ed, b * ed);   /* premultiplied: nothing of a hidden picture leaks through */ }` });
    sc.add(new T3.Mesh(geo, mat));
    /* the glowing blue outline. r12 (Sandy): the SAME outline as the dome viewer (same thin bright core, same soft blue glow) */
    const UG = { ra: U.ra };
    const ringGeo = (() => { const N = 720, p = [], ix = []; for (let i = 0; i <= N; i++) { const f = i / N * Math.PI * 2; p.push(f, -1, 0, f, 1, 0); if (i < N) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; })();
    const ringMat = (hw, a, col, soft) => new T3.ShaderMaterial({ uniforms: UG, transparent: true, depthTest: false, depthWrite: false, blending: T3.AdditiveBlending, side: T3.DoubleSide,
      vertexShader: `varying float vS; void main(){ vS = position.y; vec2 P = vec2(cos(position.x), sin(position.x)) * (1.0 + vS * ${hw.toFixed(4)}); gl_Position = projectionMatrix * modelViewMatrix * vec4(P.x, 0.0, P.y, 1.0); }`,
      fragmentShader: `uniform float ra; varying float vS; void main(){ float g = ${soft ? 'exp(-vS*vS*3.0)' : '1.0'}; gl_FragColor = vec4(vec3(${col}) * g * ${a.toFixed(3)} * ra, 1.0); }` });
    const rimParts = [[.0035, 1, '.61, .77, 1.0', false], [.012, .35, '.37, .6, 1.0', true], [.028, .14, '.37, .6, 1.0', true]].map(([hw, a, c, s]) => { const m = new T3.Mesh(ringGeo, ringMat(hw, a, c, s)); m.renderOrder = 3; m.frustumCulled = false; sc.add(m); return m; });
    /* the empty dome above the sun's flat ceiling: only its edge shows, in the outline's blue */
    const US = { a: { value: 0 } }, wall = new T3.Mesh(new T3.SphereGeometry(1, 96, 48, 0, Math.PI * 2, 0, Math.PI / 2), new T3.ShaderMaterial({ uniforms: US, transparent: true, depthTest: false, depthWrite: false, blending: T3.AdditiveBlending, side: T3.FrontSide,
      vertexShader: `varying vec3 vN, vV; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * position); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform float a; varying vec3 vN, vV; void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vec3(.37, .6, 1.0) * (pow(f, 5.0) * .75 + .035) * a, 1.0); }` })); wall.renderOrder = 1; sc.add(wall);
    const shell = { visible: false };
    /* the same tick as the dome viewer: on the rim at 6 o'clock, with its partner on the frame below */
    const tick3 = new T3.Line(new T3.BufferGeometry().setFromPoints([new T3.Vector3(0, 0, -1.008), new T3.Vector3(0, 0, -1.042)]), new T3.LineBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: .8, depthTest: false })); tick3.renderOrder = 4; tick3.visible = false;   /* Dec 21 (Sandy): no tick under the circle (the dome doesn't turn any more) */
    const ftk = document.createElement('i'); ftk.className = 'exftk'; box.appendChild(ftk);
    const ez = x => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x)), TILT = 45 * Math.PI / 180, LOW = 62 * Math.PI / 180, SUN0 = .56;
    /* r17 (Sandy): the clock, in counts, locked to the music. Firefox reports the music's position in coarse steps, so a steady clock is locked to it
       (same method as the 14 Chapters page), plus a hair of lead for the speakers. r18 (Sandy: the waveform decides): the kick blocks of Almost Human start exactly on the 100 BPM grid
       (checked on the Sub & kick waveform), so count 1 = 0.00 s: every cut lands on the start of a kick block. Nothing moves until she clicks the Flower (or the panel). */
    const au = document.createElement('audio'); au.src = D + 'almost_human_story.m4a'; au.preload = 'auto'; au.loop = true; au.volume = .3; /* -9.5 LUFS: level with the chapters */   /* 153.6 s = 256 counts = 4 times round the 64-count explainer */
    const T0 = 0, LEAD = .04, TRK = 153.6; host._audio = au;
    let run = false, G0 = 2, t0 = performance.now(), vis = true, a0 = null, lc0 = -1;
    const mt = () => { const n = performance.now() / 1000, c = au.currentTime; if (c !== lc0) { lc0 = c; if (a0 == null || Math.abs((n - a0) - c) > .15) a0 = n - c; else a0 += ((n - c) - a0) * .08; } return Math.max(0, n - a0) + LEAD; };
    const playing = () => !au.paused && au.readyState > 1;
    const SH = 1;   /* Dec 21 LIVE (Sandy approved count 2; ?c1 = the old count-1 arrival). Was the PREVIEW (Sandy: "show me what it's like to come in on count two"): ?c2 = every picture arrives one beat later, on count 2; it still leaves at the start of count 8, the music and opening are unchanged */
    const clock = () => (!run ? G0 : playing() ? (mt() - T0) / CT : G0 + (performance.now() - t0) / 1000 / CT);
    const seekTo = g => { a0 = null; au.currentTime = (((g * CT + T0) % TRK) + TRK) % TRK; };
    const setG = g => { G0 = g; t0 = performance.now(); if (run && !au.paused) seekTo(g); };
    /* Dec 21 (Sandy): the Flyovers picture grows out of the dome circle to fill the panel; the mountain stays where it is, the image just expands. Count 8 wipes it out from the centre.
       A grey see-through shade sits behind the words; the growing picture reveals it. The footage flies with the counts, unseen until count 2, so it is already in its place when it shows.
       Dec 25 (Sandy: "it's not smooth", with a recording): the opening used to be redrawn step by step by this script, and a busy moment on the page swallowed steps. Now the whole opening is handed to the
       graphics chip before it starts: a round window (lens) that only gets scaled, and the footage inside it scaled against it. The rest of the page stands still meanwhile (calm). */
    const flw = document.createElement('div'); flw.className = 'flw'; flw.innerHTML = `<div style="position:absolute;border-radius:50%;overflow:hidden;will-change:transform"><img src="${D}squamish_fly_wide_still2.jpg" alt="" style="will-change:transform"><video muted playsinline preload="auto" data-clip="${D}squamish_fly_wide_still2.mp4" style="will-change:transform"></video><div style="position:absolute;width:0;height:0;transform-origin:0 0;will-change:transform"><i></i></div></div><b style="position:absolute;background:#050508;will-change:transform"></b>`; box.appendChild(flw);
    const lens = flw.firstChild, cover = flw.lastChild, [still, wv, flat] = lens.children, shade = flat.firstChild; wv.muted = true;
    signal.addEventListener('abort', () => { calm(false); if (wv._blob) URL.revokeObjectURL(wv._blob); });
    const OPEN = 4;   /* counts the mountain takes to fill the panel (Dec 23, Sandy: one count was "way too fast"); it starts on count 2 and is full on count 6 */
    const CIRCLE = .89, RATIO = 2560 / 1166, SOFT = .35; let rolled = false, held = false;   /* the dome circle's share of its box; the footage's shape; counts the first picture takes to appear in the circle, before it grows */
    const footage = lc => { if (lc == null) { held = false; if (rolled) { rolled = false; wv.pause(); wv.currentTime = 0; } return; }   /* another slide: back to its start */
      if (!rolled && wv.readyState < 3) held = held || lc >= SH - SOFT;   /* not here when the picture shows: its first frame stands in for this pass, so nothing jumps half way */
      wv.style.visibility = rolled && !held ? 'inherit' : 'hidden'; if (held || wv.readyState < 2 || wv.seeking) return;
      const at = Math.min(lc * CT, wv.duration - .05), end = at >= wv.duration - .05; if (Math.abs(wv.currentTime - at) > (rolled && run && !wv.paused && lc >= SH - SOFT ? 1 : .15)) wv.currentTime = at; else rolled = true;   /* once the mountain is on screen its film just plays: every small jump to catch up with the counts froze it for a moment */
      if (run && !end) { if (wv.paused) wv.play().catch(() => {}); } else if (!wv.paused) wv.pause(); };
    /* calm: while the mountain flies, everything else that draws on the page (stars, domes, small loops) waits; it goes on where it was afterwards, or at once when the page is touched */
    const rafN = window.requestAnimationFrame.bind(window), cafN = window.cancelAnimationFrame.bind(window), wait = new Map(); let calmOn = false, wid = 1e9, films = [];
    const calm = v => { if (v === calmOn) return; calmOn = v; window.__calm = v;
      if (v) { window.requestAnimationFrame = f => { if (!calmOn) return rafN(f); wait.set(++wid, f); return wid; }; window.cancelAnimationFrame = n => { if (!wait.delete(n)) cafN(n); };
        films = [...document.querySelectorAll('video'), ...root.querySelectorAll('video')].filter(m => m !== wv && !m.paused && m.muted); films.forEach(m => m.pause()); }
      else { window.requestAnimationFrame = rafN; window.cancelAnimationFrame = cafN; const q = [...wait.values()]; wait.clear(); q.forEach(f => rafN(f)); films.forEach(m => { if (m.isConnected && m.paused) m.play().catch(() => {}); }); films = []; } };
    let touched = 0; ['wheel', 'scroll', 'pointerdown', 'keydown', 'touchstart', 'resize'].forEach(e => addEventListener(e, () => { touched = performance.now(); calm(false); }, { signal, passive: true, capture: true }));
    /* the opening and the wipe, worked out once for this panel size */
    let open_ = null, wipe = null, layKey = '', away = null;
    const build = () => { const s = box.querySelector('.st.on'), br = box.getBoundingClientRect(), im = cvx.getBoundingClientRect(), tr = s.querySelector('.tx').getBoundingClientRect(), W = br.width, Hh = br.height, cx = im.left - br.left + im.width / 2, cy = im.top - br.top + im.height / 2;
      const key = [W, Hh, cx, cy, im.width, im.height, tr.left - br.left, tr.top - br.top, tr.width, tr.height].map(n => n.toFixed(1)).join(); if (key === layKey && open_) return; layKey = key;
      const q = Math.min(im.width, im.height) * CIRCLE, full = Math.max(2 * cx / (q * RATIO), 2 * (W - cx) / (q * RATIO), 2 * cy / q, 2 * (Hh - cy) / q) * 1.01, mx = Math.max(cx, W - cx), my = Math.max(cy, Hh - cy), R1 = Math.hypot(mx, my), vw = q * RATIO * full, vh = q * full;
      const at = (e, l, t, w, h) => Object.assign(e.style, { left: l + 'px', top: t + 'px', width: w + 'px', height: h + 'px' });
      at(lens, cx - q / 2, cy - q / 2, q, q); at(still, q / 2 - vw / 2, q / 2 - vh / 2, vw, vh); at(wv, q / 2 - vw / 2, q / 2 - vh / 2, vw, vh); at(flat, q / 2, q / 2, 0, 0);
      at(shade, tr.left - br.left - 30 - cx, tr.top - br.top - 26 - cy, tr.width + 60, tr.height + 52); at(cover, cx - mx * 1.02, cy - my * 1.02, mx * 2.04, my * 2.04);
      const N = 480, L = [], I = [], F = []; for (let n = 0; n <= N; n++) { const t = ez(n / N), rad = q / 2 + (R1 - q / 2) * t, z = 2 * rad / q;   /* Dec 26 (Sandy: from A directly to B, nothing in between): the wide shot stands in its final size and place from its first picture, and the circle is only a window opening over it; before, the picture grew too, and stopped a third of the way */
        L.push({ transform: `scale(${z.toFixed(6)})` }); I.push({ transform: `scale(${(1 / z).toFixed(6)})` }); F.push({ transform: `scale(${(1 / z).toFixed(6)})` }); }
      const C = []; for (let n = 0; n <= 60; n++) C.push({ transform: `scale(${ez(n / 60).toFixed(5)})` });
      [...(open_ || []), ...(wipe || [])].forEach(a => a.cancel());
      const mk = (e, k, d) => { const a = e.animate(k, { duration: d * CT * 1000, fill: 'both', easing: 'linear' }); a.pause(); a.currentTime = 0; return a; };
      open_ = [mk(lens, L, OPEN), mk(still, I, OPEN), mk(wv, I, OPEN), mk(flat, F, OPEN)]; wipe = [mk(cover, C, 1)]; };
    const drive = (as, c, d) => { const ms = Math.max(0, Math.min(d, c)) * CT * 1000, a = as[0], end = ms <= 0 || c >= d;   /* started once, then left alone: only a pause, an arrow or a real gap moves it */
      if (run && !end) { if (a.playState !== 'running' || Math.abs(a.currentTime - ms) > 80) { const t = document.timeline.currentTime - ms; as.forEach(x => { x.startTime = t; }); } }
      else if (a.playState === 'running' ? !(c >= d) : Math.abs(a.currentTime - ms) > 1) as.forEach(x => { x.pause(); x.currentTime = ms; }); };
    /* until a picture is there the blue circle stays, never an empty panel */
    const flyover = (o, lc) => { footage(o.fly ? lc : null); const here = !!o.fly && (still.naturalWidth > 0 || rolled), on = here && lc >= SH, t = on ? ez((lc - SH) / OPEN) : 0, s = box.querySelector('.st.on');
      calm(run && here && lc > .3 && lc < 7.95 && performance.now() - touched > 1500);
      st.forEach(e => e.classList.toggle('flyon', on && e === s)); box.classList.toggle('flyopen', t > .5 && lc < 7.5); cvx.style.visibility = t > 0 ? 'hidden' : '';
      if (!here) { if (flw._on) { flw._on = 0; const gone = run && lens._c > 7.8; lens.style.visibility = 'hidden'; flw.style.opacity = 1; if (gone) { away = flw.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400 }); away.onfinish = () => { away = null; if (!flw._on) flw.style.visibility = 'hidden'; }; } else flw.style.visibility = 'hidden'; } return false; }   /* the wipe is over: its dark melts into the panel */
      if (away) { away.cancel(); away = null; } flw._on = 1; lens._c = lc; build(); flw.style.visibility = 'visible'; lens.style.visibility = 'inherit';
      flw.style.opacity = on ? 1 : .002;   /* nearly invisible before count 2, so the graphics chip has the picture ready; on count 2 it is there at once */
      drive(open_, lc - SH, OPEN); drive(wipe, lc - 7, 1); return on; };
    const base = show; show = j => { const c = ((j % S.length) + S.length) % S.length; const g = clock(); setG(Math.floor(g / LOOP) * LOOP + c * CARD); base(c); if (draw) draw(); };
    /* pause / play, bottom-left of the panel; a click anywhere on the panel does the same */
    const pb = document.createElement('button'); pb.type = 'button'; pb.className = 'expp'; box.appendChild(pb);
    const xb = document.createElement('button'); xb.type = 'button'; xb.className = 'big exbig'; xb.setAttribute('aria-label', 'Play the explainer'); xb.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="url(#pg)"/><path d="M25.5 19v26l21-13z" fill="#fff"/></svg>'; box.appendChild(xb);   /* r22 (Sandy): the dome viewer's play button, in the middle of the explainer's dome, until it plays */
    const paint = () => { box.classList.toggle('run', run); pb.classList.toggle('on', run); pb.setAttribute('aria-label', run ? 'Pause' : 'Play'); };
    const lf = root.querySelector('.wleaf3');
    const start = () => { hushOthers(); run = true; if (draw) draw.__go = 1; G0 = 0; t0 = performance.now(); a0 = null; au.currentTime = 0; au.muted = host.hush; au.play().catch(() => {});
      if (lf && !lf._busy) { lf._busy = 1; lf.classList.add('on'); if (lf._ico) lf._ico.fly(() => (playing() ? mt() - T0 : -1)); } paint(); if (draw) draw(); };
    const pause = () => { G0 = clock(); run = false; calm(false); au.pause(); wv.pause(); swim.forEach(w => w && w.v.pause()); paint(); if (flw._on && draw) draw();   /* paused while the mountain opens: it stops right there */ };
    const resume = () => { hushOthers(); run = true; t0 = performance.now(); seekTo(G0); au.muted = host.hush; au.play().catch(() => {}); paint(); };
    host.pauseExplainer = () => { if (run) pause(); };
    const hushOthers = () => ['v', 'pv'].forEach(id => { const m = $(id); if (m && !m.paused) m.pause(); });   /* one sound at a time */
    const toggle = () => { if (!lf || !lf._busy) start(); else if (run) pause(); else resume(); };
    paint(); pb.addEventListener('click', e => { e.stopPropagation(); toggle(); });
    box.addEventListener('click', e => { if (e.target.closest('button, a')) return; toggle(); });
    xb.addEventListener('click', e => { e.stopPropagation(); toggle(); });
    /* the Flower of Life: one click un-draws it on the counts and starts the explainer from its first card with the music, on count 1 */
    { const c = lf && lf.querySelector('.wleaf3-c');
      if (c && host.classList.contains('page')) import('/js/flower_icon.js').then(({ mountFlower }) => { lf._ico = mountFlower(c, { style: 'A' }); }).catch(() => {});   /* sparks = option A until Sandy picks */
      if (lf) lf.addEventListener('click', () => { if (!lf._busy) start(); }); }
    const place = () => { const im = box.querySelector('.st.on .im') || box.querySelector('.im'), br = box.getBoundingClientRect(), r = im.getBoundingClientRect(); const w = Math.max(10, r.width), h = Math.max(10, r.height);
      if (cvx.__w !== w || cvx.__h !== h) { rd.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); cvx.__w = w; cvx.__h = h; }
      cvx.style.left = (r.left - br.left) + 'px'; cvx.style.top = (r.top - br.top) + 'px'; ftk.style.left = (r.left - br.left + w / 2) + 'px'; xb.style.left = (r.left - br.left + w / 2) + 'px'; xb.style.top = (r.top - br.top + h / 2) + 'px'; ftk.style.top = (r.top - br.top + h - 10) + 'px'; cvx.style.width = w + 'px'; cvx.style.height = h + 'px'; };
    new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe(box);
    /* r17 (Sandy): scroll away and the explainer music fades out at once and the explainer pauses; a click on the panel picks it up again */
    let fadeT = null; new IntersectionObserver(es => { const e = es[0]; if (((e.boundingClientRect.top < 0 && e.intersectionRatio < .6) || e.intersectionRatio < .25) && run && !fadeT) { const v0 = au.volume, s0 = performance.now();
        fadeT = setInterval(() => { const k = Math.min(1, (performance.now() - s0) / 600); au.volume = v0 * (1 - k); if (k >= 1) { clearInterval(fadeT); fadeT = null; pause(); au.volume = .3; } }, 30); } }, { threshold: [0, .25, .6, .8, 1] }).observe(box);
    var draw = () => {
      place(); const g = clock(), gl = ((g % LOOP) + LOOP) % LOOP, ci = Math.floor(gl / CARD), lc = gl - ci * CARD, o = S[ci];
      if (ci !== cur) base(ci);   /* the words change on the same frame as the picture */
      { const hs = st[ci].querySelectorAll('.ex-t span'), n = hs.length, ps = run ? lc / 2 * 1.3 - .15 : 9;   /* light sweep over counts 0-2, left to right; r21b (Sandy): when it isn't playing (arrows, paused), every title shows in full */
        if (ps < 1.4 || hs[0].__d !== ci + '' + Math.floor(g / LOOP)) { hs.forEach((s, i) => { const f = i / Math.max(1, n - 1), o = Math.max(0, Math.min(1, (ps - f) / .15)), gl = Math.exp(-Math.pow((ps - f) / .09, 2));
          s.style.opacity = o.toFixed(3); s.style.color = `rgb(${238 - 60 * gl | 0},${242 - 20 * gl | 0},255)`; s.style.textShadow = `0 0 ${(4 + 18 * gl).toFixed(1)}px rgba(110,160,255,${(.15 + .85 * gl).toFixed(2)})`; });
          if (ps >= 1.4) hs[0].__d = run ? ci + '' + Math.floor(g / LOOP) : ''; } }
      const flying = flyover(o, lc); swim.forEach((w, i) => { if (w && i !== ci && !w.v.paused) w.v.pause(); }); if (tx3[ci]) U.tB.value = (swim[ci] && swimming(swim[ci], lc)) || tx3[ci];
      /* Dec 23 (Sandy: "tilting it is supposed to make that low ceiling appear"): on the sun the dome tilts further and stays tilted while the sun, flat as a ceiling, comes down over the audience to the rim */
      const e = o.fly ? 0 : o.low ? LOW * (ez((lc - 2) / 1.5) - ez((lc - 6) / 1)) : TILT * (ez((lc - 2) / 1.5) - ez((lc - 4) / 1.5));   /* flat, slant from the top down, flat */
      U.low.value = o.low ? 1 : 0; U.sr.value = SUN0 + (1 - SUN0) * ez((lc - 2.5) / 3); US.a.value = o.low ? e / LOW * (lc < 7 ? 1 : 0) : 0;
      let ra = flying ? 0 : 1;   /* the outline: the flyover grows straight out of it */
      if (ci === 0 && g >= LOOP) ra = Math.min(ra, ez(lc / 1));   /* the outline comes back after the flyover; Dec 21 (Sandy): the very first time it is already there (it lives there before Play), so it never blinks in at the start */
      const la = lc - SH, b = o.fly || la < 0 ? 0 : (la < .12 ? ez(la / .12) : 1) * (1 - ez((lc - 7) / .12));   /* r14 (Sandy picked B): crisp on the beat: the picture cuts in on beat 1 and out on count 7, the outline holds alone for one beat */
      U.b.value = b; U.bk.value = (!run && !draw.__go) ? 0 : 1; U.ra.value = ra;   /* r21: before the first click the dome stays the empty black circle, as it always looked */ tick3.material.opacity = .8 * ra; ftk.style.opacity = ra;
      const el = Math.PI / 2 - e, ty = .5, Dd = 1.12 / Math.tan(15 * Math.PI / 180) / Math.min(1, cam.aspect) + ty;   /* r8b (Sandy): the whole circle always shows: fit the rim, never crop it */
      cam.position.set(0, ty - Dd * Math.sin(el), Dd * Math.cos(el)); cam.up.set(0, Math.cos(el), Math.sin(el));   /* a dome, seen from below and tilted from the top down, never a bowl */ cam.lookAt(0, ty, 0);
      if (cvx.style.visibility !== 'hidden') rd.render(sc, cam); };   /* Dec 25: the dome is hidden while the mountain opens, so it isn't drawn then: all the time goes to the flight */
    (function fr() { if (!live()) return; rafN(fr); if (!vis || document.hidden) { if (au.paused) t0 += 16; return; } const im = box.querySelector('.st.on .im'), k = im ? (q => [q.left, q.top, q.width, q.height].map(Math.round).join())(im.getBoundingClientRect()) + ',' + Math.round(box.getBoundingClientRect().left) : '';   /* r21: re-draw at rest when the layout moves (fonts, resize), so the dome sits on its column */
      if (run || !draw.__once || k !== draw.__k) { draw.__once = 1; draw.__k = k; draw(); } })();
  })();
  /* the track's cover, from Spotify's public page info */
  const cover = n => fetch('https://open.spotify.com/oembed?url=https://open.spotify.com/track/5vh0G0Kq0fGWvKzC4cEJOp').then(r => r.json()).then(j => { if (live()) $('cv').src = j.thumbnail_url; }).catch(() => { if (n < 4 && live()) setTimeout(() => cover(n + 1), 700 * 2 ** n); }); cover(0);   /* asked again when Spotify doesn't answer */
}
})();
