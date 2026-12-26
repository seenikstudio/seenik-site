/* Everything is in place: fit the drawing to this phone and play the opening, or open the page an address asks for (…/#story, #chapters, #ch-3, #mirror, #reel, #artist, #proj-3 …). */
Phone.size(); document.body.dataset.view = 'artist'; document.getElementById('artist').classList.add('on');
(() => {
  const P = Phone, to = decodeURIComponent(location.hash.slice(1)), ch = +(/^ch-(\d+)$/.exec(to) || [])[1], part = { mirror: 0, elements: 1, reel: 2, phone: 3, about: 4 }[to];
  if (!to) { P.startOpening(); return; }
  P.started = true; document.body.classList.add('soft'); setTimeout(P.unsoft, 1300); setTimeout(P.artistWarm, 2500);
  if (part !== undefined) { P.go('home', true); P.pagers.home.jump(part); P.enter.home(); } else if (to === 'studio') P.go('studio', true); else if (to === 'story') P.openStory(true); else if (ch >= 1 && ch <= 14) P.openChapter(ch - 1, true); else if (/^ch/.test(to)) P.openDNA(true); else P.openArtist(to);
})();
