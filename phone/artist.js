/* The opening and The Artist: Sandy's own, exactly as the website lays them out on a phone (artist-frame/make.py), running in one frame.
   The page starts on the opening: dome, Click, the intro film, the three circles. The Artist's circle goes on inside the frame; the other two lead to the phone's own pages. */
(() => {
  const P = Phone, view = document.getElementById('artist'), order = { studio: 'studio', mirror: 'home' }; let frame, ready = false, want = null, opening = false;
  const say = (phone, page) => frame.contentWindow.postMessage({ phone, page }, '*');
  const load = url => { ready = false; if (frame) frame.remove(); frame = document.createElement('iframe'); frame.title = 'The Artist'; frame.src = url; view.appendChild(frame); };
  addEventListener('message', e => { if (!frame || e.source !== frame.contentWindow || !e.data) return; const m = e.data.artist;
    if (m === 'ready') { ready = true; if (want) { say('on', want); want = null; } return; }
    if (!order[m]) return; if (!opening) { P.go(order[m]); return; }
    /* out of the opening: the circles burst, then the page comes up in their place */
    opening = false; setTimeout(() => { document.body.classList.add('soft'); P.go(order[m]); setTimeout(() => { document.body.classList.remove('soft'); load('a/index.html?rest&v=777ed9a5#artist'); }, 1300); }, 450); });
  P.openArtist = page => { opening = false; if (ready) say('on', page); else { want = page; if (!frame) load('a/index.html?rest&v=777ed9a5#artist'); } P.go('artist'); };
  P.leave.artist = () => { if (!opening && ready) say('rest'); };
  P.startOpening = () => { opening = true; P.started = true; load('a/index.html?v=777ed9a5'); };
})();
