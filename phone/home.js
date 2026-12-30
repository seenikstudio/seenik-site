/* The Mirror and the Seenik page: each one long page that scrolls down, in the computer website's own order, with one rhythm from top to bottom.
   Only the story and the 14 chapters slide sideways (Sandy, Dec 25), so there is no Next button here. */
(() => {
  const P = Phone, D = DATA, icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  /* the website's own hand and magnifying glass (js/demo-reel.js) */
  const HAND = icon('<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M11 11.5V4a1.5 1.5 0 0 1 3 0v7.5"/><path d="M14 11.5V5.5a1.5 1.5 0 0 1 3 0V13"/><path d="M17 9.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1.5a6.5 6.5 0 0 1-5.3-2.7L3.5 15.6a1.6 1.6 0 0 1 2.4-2.1L8 15.5"/>');
  const GLASS = icon('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/><path d="M10.5 7.5v6M7.5 10.5h6"/>');
  const loop = f => `<video data-m="m/${f}.mp4" poster="i/${f}.jpg" muted loop playsinline preload="none"></video>`;
  const film = h => `<div class="film">${h}</div>`, contact = '<button class="pill" data-go="contact">contact</button>';
  const top = k => `<div class="top"><b>SEENIK</b><i>Dome Immersion</i><nav>${[['studio', 'The Studio'], ['home', 'The Mirror'], ['artist', 'The Artist']].map(([v, t]) => `<button data-v="${v}" class="${v === k ? 'on' : ''}">${t}</button>`).join('')}</nav></div>`;
  const pages = {
    studio: [
      `<img class="logo" src="i/logo.webp" alt="Seenik"><h1>Bringing a music&#8209;driven story<br>to the fulldome in seamless,<br>dreamlike immersion.</h1>`,
      `<div class="drop">${loop('drop')}</div><h1>Grounded in earth imagery and the<br>geometric patterns of creation</h1>${film('<img class="wide" src="i/journey.jpg" alt="">')}`,
      `<h1>Based in North Vancouver,<br>where the mountains meet the sea</h1>${film('<img class="wide" src="i/pier.jpg" alt="">')}${contact}<small class="rights">© 2026 Seenik. All rights reserved.</small>`
    ],
    home: [
      `<div id="eye"><canvas></canvas><div class="t3"><span>THE MIRROR</span><b>A FULLDOME CINEMATIC 48-min EXPERIENCE</b></div></div>
       <div class="start"><button class="big" id="to14" aria-label="14 Chapters"><em>14</em>Chapters</button><button id="moon" aria-label="Begin here: the story of the 14 chapters"><i class="pic round"></i><span class="lab">begin here</span></button></div>`,
      `<h1>Experience the power<br>of the elemental forces</h1>${film(`<div class="quad">${D.elements.map(([f, n]) => `<div><div class="pic">${loop('el-' + f)}</div><span class="lab">${n}</span></div>`).join('')}</div>`)}`,
      `<h1>Demo Reel</h1><div id="reel"></div>${P.line(317, 1)}<div class="btns"><button id="rplay">play</button><button id="rin">inside the dome</button><button id="rreset">reset</button></div>`,
      `<h1>Live at the Planetarium</h1>${film(`<div id="plan" class="pic" style="background-image:url(i/planetarium.jpg)">${P.redButton('Play the clip')}</div>`)}<div class="text"><p>${D.planetarium}</p></div>`,
      `<h1>Demo Reel Explainer</h1><div id="exopen" class="pic round" style="background-image:url(i/ex7_geometry.jpg)">${P.redButton('Play the explainer')}</div><div class="text"><small class="k">${D.explainer[0].k}</small><h3>${D.explainer[0].t}</h3><p>${D.explainer[0].p}</p></div>`,
      `<div class="pic" id="gal">${loop('galaxy')}</div><h1>The same patterns that<br>build a galaxy build us</h1><div class="text mids"><h3>Partner with The Mirror</h3><p>Investment and sponsorship opportunities available.</p></div>${contact}<small class="rights">© 2026 Seenik. All rights reserved.</small>`
    ]
  };
  const Q = s => document.querySelector(s);
  /* a phone can draw every letter larger than the page asks for (Sandy's: 15 %). All headers share one size: 17, or less, so that the longest line keeps 24 on each side */
  const fit = () => { const all = [...document.querySelectorAll('.long h1')], root = document.body.style; root.setProperty('--hs', '17px'); const w = Math.max(...all.map(e => e.scrollWidth)); root.setProperty('--hs', Math.min(17, 17 * 345 / w).toFixed(2) + 'px'); };
  /* only what is on the screen moves: a film stops when it is scrolled past, and the reel's sound sinks away */
  const share = (e, H) => { const r = e.getBoundingClientRect(); return P.clamp((Math.min(r.bottom, H) - Math.max(r.top, 0)) / Math.min(r.height || 1, H), -9, 1); };
  Object.entries(pages).forEach(([id, list]) => {
    const view = document.getElementById(id), sc = view.querySelector('.long'); sc.innerHTML = '<div class="track">' + top(id) + list.map(h => `<section${/id="(reel|exopen)"/.test(h) ? ' class="dark"' : ''}>${h}</section>`).join('') + '</div>';
    const s = P.header(() => {}); s.querySelector('.back').remove(); view.appendChild(s);
    sc.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => { if (b.dataset.v === id) pg.to(0); else if (b.dataset.v === 'artist') P.openArtist('artist'); else P.go(b.dataset.v); }));
    sc.querySelectorAll('[data-go=contact]').forEach(b => b.addEventListener('click', () => P.openArtist('contact')));
    const films = [...sc.querySelectorAll('video[data-m]')];
    const look = () => { const H = innerHeight, here = P.view === id;
      films.forEach(v => { const k = here ? share(v, H) : -9; if (k > -1.2) P.source(v, v.dataset.m); if (k > .25) { if (v.paused) P.play(v); } else if (!v.paused) v.pause(); });
      if (here && P.artistAhead) P.artistAhead(P.pagers[id].at() === list.length - 1 ? 'contact' : 'artist');
      if (id === 'home') { P.homePage = here && share(Q('#eye'), H) > 0 ? 0 : 1; P.reelSeen(here ? share(Q('#reel'), H) : -9); } };
    /* the films wait until the page stands still, so nothing disturbs the slide */
    const pg = P.pagers[id] = P.pager(sc, sc.firstChild, { axis: 'y', count: list.length, at: i => i * sc.clientHeight, land: look });
    P.resized.push(() => { if (P.started) look(); }); P.leave[id] = look; P.enter[id] = look;
  });
  P.resized.push(fit); document.fonts.ready.then(fit); document.fonts.addEventListener('loadingdone', fit);
  Q('#reel').dataset.hand = HAND; Q('#reel').dataset.glass = GLASS;
  Q('#moon').addEventListener('click', () => P.openStory()); Q('#to14').addEventListener('click', () => P.openDNA());
  Q('#plan').addEventListener('click', () => P.watch('/mirror-preview/demo-reel/Mirror_in_the_dome_phone.mp4')); Q('#exopen').addEventListener('click', () => P.openExplainer());
})();
