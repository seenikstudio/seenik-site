/* The opening and The Artist: Sandy's own, exactly as the website lays them out on a phone (artist-frame/make.py), running in one frame.
   The page starts on the opening: dome, Click, the intro film, the three circles. The Artist's circle goes on inside the frame; the other two lead to the phone's own pages. */
(() => {
  const P = Phone, view = document.getElementById('artist'), order = { studio: 'studio', mirror: 'home' }; let frame, ready = false, want = null, opening = false;
  const say = (phone, page) => frame.contentWindow.postMessage({ phone, page }, '*');
  const load = url => { ready = false; if (frame) frame.remove(); frame = document.createElement('iframe'); frame.title = 'The Artist'; frame.src = url; view.appendChild(frame); };
  addEventListener('message', e => { if (!frame || e.source !== frame.contentWindow || !e.data) return; const m = e.data.artist;
    if (m === 'ready') { ready = true; if (P.view === 'home' && P.pagers.home.at() === 5 || P.view === 'studio' && P.pagers.studio.at() === 2) P.artistAhead('contact'); if (want !== null) { if (want === 'circles') say('circles'); else say('on', want); want = null; } return; }
    if (m === 'there') { if (come) come(); return; }
    /* a page opened inside the frame is a step too: the phone's Back returns to the one before */
    if (m === 'unstep') { P.back(); return; }
    if (m === 'circles') { opening = true; return; }
    if (m === 'step') { opening = false; P.step(Object.assign(() => say('back'), { frame: 1 })); return; }
    if (!order[m]) return; if (!opening) { P.go(order[m]); return; }
    /* out of the opening: the circles burst, then the page comes up in their place */
    opening = false; setTimeout(() => { document.body.classList.add('soft'); P.step(circles); P.go(order[m], true); setTimeout(() => { P.unsoft(); load('a/index.html?rest&v=6301a260#artist'); }, 1300); }, 450); });
  /* the page asked for is put in place inside the frame first, out of sight; only then does it slide in (Sandy, Dec 26: Contact "went by the artist page") */
  let come = null;
  /* one step back from the page a circle opened: the three circles again */
  const circles = () => { if (!frame) return; const show = () => { come = null; clearTimeout(late); opening = true; document.body.classList.add('soft'); P.go('artist', true); setTimeout(P.unsoft, 1000); }, late = setTimeout(show, 4000); come = show; if (ready) say('circles'); else want = 'circles'; };
  P.openArtist = (page, quiet) => { if (come) return; opening = false; const late = setTimeout(() => come && come(), 900); come = () => { come = null; clearTimeout(late); P.go('artist', quiet); };
    if (ready) say('on', page); else { want = page; if (!frame) load('a/index.html?rest&v=6301a260#artist'); } };
  P.artistAhead = page => { if (ready && !opening && !come && P.view !== 'artist') say('ahead', page); };
  P.leave.artist = () => { P.forget(f => f.frame); if (!opening && ready) say('rest'); };
  P.artistWarm = () => { if (!frame) load('a/index.html?rest&v=6301a260#artist'); };
  P.startOpening = () => { opening = true; P.started = true; load('a/index.html?v=6301a260'); };
})();
