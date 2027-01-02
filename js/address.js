/* Which page an address opens. Loaded first, so the right page is known before anything is drawn.
   Every address ever given out keeps working:
     /                                        the opening
     /#studio  /#mirror  /#artist  /#contact … /#proj-3      (also under /mirror-preview/)
     /worlds-preview/chapters.html            the 14 Chapters      ?ch=1…14 a chapter      ?story=1 the story panel
     /demo-reel/  or  /mirror-preview/demo-reel/      the Demo Reel page      #reel  #phone  #about its sections */
window.Site = {
  parse(l) {
    const hash = decodeURIComponent((l.hash || '').slice(1)), path = l.pathname;
    if (/^\/worlds-preview\/(chapters\.html)?$/.test(path) || hash === 'worlds') { const ch = +(/[?&]ch=(\d{1,2})(?!\d)/.exec(l.search) || [])[1]; return { page: 'worlds', ch: ch >= 1 && ch <= 14 ? ch : 0, story: /[?&]story=1/.test(l.search) }; }
    if (/^(\/mirror-preview)?\/demo-reel\/(index\.html)?$/.test(path)) return { page: 'reel', at: /^(reel|phone|about)$/.test(hash) ? hash : '' };
    const m = /^proj-(\d+)$/.exec(hash); if (m) return { page: 'proj', n: +m[1] };
    return { page: hash };
  },
  address(v) {
    if (!v.page) return '/';
    if (v.page === 'worlds') return '/worlds-preview/chapters.html' + (v.ch ? '?ch=' + v.ch : v.story ? '?story=1' : '');
    if (v.page === 'reel') return '/demo-reel/' + (v.at ? '#' + v.at : '');
    return '/#' + (v.page === 'proj' ? 'proj-' + v.n : v.page);
  }
};
Site.start = Site.parse(location);
/* files the arriving page doesn't need: on the opening they load at once; straight on another page they wait until it is showing, or until the visitor moves on */
{ let q = Site.start.page ? [] : null;
  Site.later = f => { if (q) q.push(f); else f(); };
  Site.loadLater = () => { const w = q || []; q = null; w.forEach(f => f()); }; }
/* an address with a page opens straight on it: the opening and the Artist view are not drawn on the way */
if (Site.start.page && Site.start.page !== 'artist') document.documentElement.classList.add('direct');
/* a link straight to a chapter's full screen (&full=1): black until its dome is there (js/big-dome.js) */
if (Site.start.ch && /[?&]full=1/.test(location.search)) document.documentElement.classList.add('bd-wait');
/* Back while a dome fills the screen (js/big-dome.js) only makes it small again. Window events reach listeners in the order they were added, so this one stands before the router's */
addEventListener('popstate', e => { if (window.BigDome && BigDome.back()) e.stopImmediatePropagation(); });
