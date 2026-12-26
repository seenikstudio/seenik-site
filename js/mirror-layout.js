/* r4 Dec 19 (Sandy): The Mirror on desktop is FOUR screens. Each one fills the window under the menu bar exactly, with its content centred both ways
   and scaled down to fit a short window: 1) the Mirror eye with its title, 2) 14 CHAPTERS + the moon + "begin here" over the two film strips of 7,
   3) EXPERIENCE THE POWER OF THE ELEMENTAL FORCES over the four elementals in two rows of two squares, 4) the galaxy with its line.
   Screen n sits exactly one window-height (minus the menu bar) below screen n-1. Phones scroll as before. window.__msScreens() reports the fit. */
(() => {
  const SV = document.getElementById('section-view'); if (!SV) return;
  const PROPS = ['margin-top', 'margin-bottom', 'margin-left', 'margin-right', 'width', 'justify-self', 'top', 'left', 'font-size', 'line-height', 'letter-spacing', 'padding', 'height'];
  let touched = new Set(), last = null;
  const set = (el, p, v) => { const val = typeof v === 'number' ? v.toFixed(1) + 'px' : v; if (el.style.getPropertyValue(p) !== val) el.style.setProperty(p, val, 'important'); touched.add(el); };
  const num = (el, p) => { const v = parseFloat(el.style.getPropertyValue(p)); return isNaN(v) ? parseFloat(getComputedStyle(el).getPropertyValue(p)) || 0 : v; };
  const L = el => { let y = 0; for (let e = el; e && e !== SV; e = e.offsetParent) y += e.offsetTop; return { top: y, bottom: y + el.offsetHeight }; };   // layout position: entrances (scale) never move it
  const off = () => { if (!SV.classList.contains('ms-screens')) return; SV.classList.remove('ms-screens'); SV.style.removeProperty('--ms-hw'); touched.forEach(el => PROPS.forEach(p => el.style.removeProperty(p))); touched = new Set();
    SV.querySelectorAll('.ms-dr-line').forEach(e => e.remove()); };   /* Dec 23 (Sandy's white lines): the title lines sit beside the page's content, so they stayed behind on every page opened after The Mirror; they leave with it now */
  const run = () => {
    const q = s => SV.querySelector(s);
    if (!(SV.classList.contains('on') && innerWidth > 760 && q('.mir-stage') && !q('.st-stage'))) { off(); return null; }
    const stage = q('.mir-stage'), hero = q('.mir-hero'), moon = q('.ms-moon-sec'), row = q('.ms-moon-row'), reel = q('.ms-reel'), wind = q('.mir-sing.mir-wind'), fr = q('.fr.mir-wide:not(.mir-lined)'),
      vids = fr && fr.querySelector('.el-vids'), close = q('.mir-sing.mir-close'), gal = q('.mir-galaxy'), gv = gal && gal.querySelector('video');
    if (!hero || !row || !reel || !wind || !vids || !close || !gv) return null;
    SV.classList.add('ms-screens');
    /* r15 (Sandy, Dec 20: "the whole thing is jerking up and down"): the layout settles, then stays put. Positions are read in whole pixels, so re-measuring
       every quarter second could nudge everything a pixel up and back. Now it only re-lays out for 4 s after the window size, the fonts or a block's height changes. */
    { const ef0 = q('.ms-demo-f'), key = [innerWidth, innerHeight, ef0 ? Math.round(ef0.offsetHeight / 8) : 0, Math.round(gv.offsetHeight / 8), Math.round(row.offsetHeight / 4), document.fonts ? document.fonts.status : '', SV.getAnimations ? SV.getAnimations({ subtree: true }).filter(a => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations !== Infinity).length : 0].join(':')   /* and after any entrance or grow has finished */, now = performance.now();
      if (key !== run.key) { run.key = key; run.t = now; }
      if (now - run.t > 4000 && last && SV.classList.contains('ms-screens')) return last; }
    /* r7 Dec 19 (Sandy): the elementals are a film strip with their title UNDER it; the galaxy line drops under the galaxy */
    { const tp = el => { while (el.parentElement && el.parentElement !== SV && !el.parentElement.classList.contains('sv-body')) el = el.parentElement; return el; };
      const fT = tp(fr), wT = tp(wind), gT = tp(gal), cT = tp(close);
      if (gT.nextElementSibling !== cT && gT !== cT) gT.after(cT);
      { let pv = tp(reel); [wT, fT, tp(q('.ms-dr-sec')), tp(q('.ms-demo'))].forEach(x => { if (x && x !== pv) { if (pv.nextElementSibling !== x) pv.after(x); pv = x; } }); }   /* r12: chapters, elementals (title above), DEMO REEL, Dome Viewer... */
      if (!vids.querySelector('.ms-el-spr')) vids.insertAdjacentHTML('afterbegin', '<i class="ms-el-spr t" aria-hidden="true"></i><i class="ms-el-spr b" aria-hidden="true"></i>'); }
    if (!vids.querySelector('.ms-el-lab')) vids.insertAdjacentHTML('afterbegin', ['Murmurations', 'Cymatics', 'Fractals', 'Kaleidoscopes'].map((t, i) => `<b class="ms-el-lab l${i + 1}">${t}</b>`).join(''));
    const bar = document.querySelector('.chrome .top'), T = bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0, A = innerHeight - T, U = A * .9, G = Math.max(22, Math.min(60, A * .045)), vw = SV.clientWidth;
    [wind, close].forEach(w => set(w, 'top', 0));
    const gap = (a, b, el, d0) => { const d = d0 - (L(b).top - L(a).bottom); if (Math.abs(d) > .5) set(el, 'margin-top', num(el, 'margin-top') + d); };

    /* 1: the eye's outer circle (1544/2400 of its picture) fills 90% of the screen's height */
    const pic = hero.querySelector('.mir-par img'), ring = () => (pic ? pic.offsetWidth : hero.offsetWidth * 1.05) * 1544 / 2400;
    const hw = Math.min(vw + 150, U / (ring() / hero.offsetWidth)); if (Math.abs(hw - hero.offsetWidth) > 1) SV.style.setProperty('--ms-hw', hw.toFixed(1) + 'px');
    /* 2: the strips narrow until 14 CHAPTERS, the moon and both strips fit (their height follows their width) */
    set(reel, 'justify-self', 'center'); set(reel, 'margin-left', 0); set(reel, 'margin-right', 0); set(moon, 'margin-bottom', 0);
    const drs0 = q('.ms-dr-sec'), drr0 = q('.ms-dr-row'), ch0 = row.querySelector('.ms-ch'), dch = drr0 && drr0.querySelector('.ms-ch');
    if (dch && ch0) { const cs = getComputedStyle(ch0); ['font-size', 'line-height', 'letter-spacing', 'padding'].forEach(k => set(dch, k, cs.getPropertyValue(k))); set(dch, 'width', ch0.offsetWidth); set(dch, 'height', ch0.offsetHeight); }   /* r8: DEMO REEL is set exactly like 14 CHAPTERS */
    { const mk0 = q('.ms-sky'), dk0 = drr0 && drr0.querySelector('.ms-dr-sky'); if (mk0 && dk0) set(dk0, 'width', mk0.offsetWidth / .873); }   /* the dome's rim spans the moon's width */   /* same title box as 14 CHAPTERS, so the dome lands at the moon's x */
    gap(row, reel, reel, G * .8);
    for (let i = 0; i < 6; i++) { const h2 = L(reel).bottom - L(row).top, w = reel.offsetWidth, want = Math.max(vw * .4, Math.min(vw, w * (1 + (U - h2) / reel.offsetHeight))); if (Math.abs(want - w) < 1) break; set(reel, 'width', want); }
    /* r5 Dec 19 (Sandy): the moon is the biggest circle on this screen: every chapter tile stays smaller than the moon (strip back to its earlier size or smaller) */
    /* r9 Dec 19 (Sandy): both film strips exactly as wide as "Experience the power of the elemental forces" (title size unchanged); never taller than the screen allows */
    { const wt = wind.querySelector('.mir-big') || wind, rgT = document.createRange(); rgT.selectNodeContents(wt); const twT = rgT.getBoundingClientRect().width || wt.offsetWidth; if (twT > 100 && Math.abs(reel.offsetWidth - Math.min(twT, reel.offsetWidth * 1.4)) > .5) set(reel, 'width', Math.min(twT, reel.offsetWidth * 1.4)); }
    { const pic = reel.querySelector('.ms-pic'), sk = q('.ms-sky'); for (let i = 0; pic && sk && i < 3; i++) { const maxPic = sk.offsetWidth * .97; if (pic.offsetWidth <= maxPic + .5) break; set(reel, 'width', reel.offsetWidth * maxPic / pic.offsetWidth); } }
    gap(row, reel, reel, G * .8);
    /* 3: the squares as big as fits under the line (never wider than the strips) */
    const wb = wind.querySelector('.mir-big') || wind, lab = vids.querySelector('.ms-el-lab'), lh = lab.offsetHeight, lg = Math.round(lh * .8), rg = Math.round(G * .7), cg = Math.round(G * .7);
    const rg0 = document.createRange(); rg0.selectNodeContents(wb); const tw = rg0.getBoundingClientRect().width || wb.offsetWidth;   /* r6 (Sandy): one row of four, as wide as the title's words */
    const drH = drr0 ? (L(drr0).bottom - L(drr0).top) + G * .8 : 0;   /* r8: DEMO REEL + dome sit over the strip on this screen */
    const sq0 = Math.floor(Math.max(80, Math.min((U - (L(wb).bottom - L(wb).top) - G - (lh + lg) - 2 * (12 + Math.round(G * .5)) - drH), (reel.offsetWidth - 3 * cg - 2.4 * cg) / 4)));   /* r8: the elementals strip is as wide as the chapters strips */
    const sq = run.sq || sq0;   /* r13 (Sandy): the elemental strip exactly as wide as the 14 Chapters strips */
    [['--ms-sq', sq], ['--ms-lg', lg], ['--ms-rg', rg], ['--ms-cg', cg]].forEach(([k, v]) => { if (SV.style.getPropertyValue(k) !== v + 'px') SV.style.setProperty(k, v + 'px'); });
    /* 4: the galaxy as wide as fits under its line */
    const cb = close.querySelector('.mir-big') || close;
    set(gal, 'width', Math.min(vw, (U - (L(cb).bottom - L(cb).top) - G) * 16 / 9)); set(gal, 'justify-self', 'center'); set(gal, 'margin-left', 0); set(gal, 'margin-right', 0);
    gap(gv, cb, close, G);
    /* each screen's content centred in its own window-height, top to bottom */
    const drs = q('.ms-dr-sec'), drr = q('.ms-dr-row');   /* Dec 19: the Demo Reel dome is screen 3 */
    /* r7 Dec 19 (Sandy): DEMO REEL mirrors 14 CHAPTERS on the same screen: strip -> DEMO REEL is the same gap as 14 CHAPTERS -> strip, the dome sits where the moon sits, at the moon's size */
    /* the eye centred in the first window */
    if (drs && drr) {   /* r8b (Sandy): screen 3 copies screen 2 exactly: DEMO REEL at the height of 14 CHAPTERS (same left too), the dome on the moon's centre, the strip at the chapter strip's height */
      const dch2 = drr.querySelector('.ms-ch'), ch2 = row.querySelector('.ms-ch');
      const mk = q('.ms-sky'), dk = drr.querySelector('.ms-dr-sky'); if (mk && dk) { const a = mk.getBoundingClientRect(), b = dk.getBoundingClientRect(), dx = (a.left + a.width / 2) - (b.left + b.width / 2); if (Math.abs(dx) > .5) set(drr, 'left', num(drr, 'left') + dx); }
      { const a = ch2.getBoundingClientRect(), b = dch2.getBoundingClientRect(), dx = a.left - b.left; if (Math.abs(dx) > .5) set(dch2, 'left', num(dch2, 'left') + dx); }
      set(drr, 'top', 0); }
    const em = q('.ms-demo'), ef = em && em.querySelector('demo-reel'), Hc = L(cb).bottom - L(gv).top;
    { const t = L(hero).top, d = T + (A - (L(hero).bottom - t)) / 2 - t; if (Math.abs(d) > .5) set(stage, 'margin-top', num(stage, 'margin-top') + d); }
    /* r9i Dec 19 (Sandy): the galaxy and its line move up together by exactly the line's own text height (the capitals' height); their spacing stays the same */
    { const cs = getComputedStyle(cb), cx = (window.__capCx = window.__capCx || document.createElement('canvas').getContext('2d')); cx.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      const th = cx.measureText('H').actualBoundingBoxAscent || parseFloat(cs.fontSize) * .7; const tv = '0 ' + (-th).toFixed(1) + 'px'; set(close, 'translate', tv); set(gal, 'translate', tv); 
      /* r9n Dec 20 (Sandy): "Experience the power of the elemental forces" sits dead centre between the strip's bottom edge and the nebula's top edge,
         and the line under the galaxy sits the same distance below the nebula's bottom edge. The nebula's visible edges are measured on the galaxy picture:
         top 13 % and bottom 72 % of its box (Chromium render of vid/galaxy-float.mp4, Dec 20). Both words move by a translate only, so nothing else shifts. */
      const caps = el => { const c2 = getComputedStyle(el); cx.font = c2.fontWeight + ' ' + c2.fontSize + ' ' + c2.fontFamily; const m = cx.measureText('H'), lh = parseFloat(c2.lineHeight) || parseFloat(c2.fontSize) * 1.6,
          fa = m.fontBoundingBoxAscent || parseFloat(c2.fontSize) * .8, fd = m.fontBoundingBoxDescent || parseFloat(c2.fontSize) * .2, base = (lh - fa - fd) / 2 + fa, ch = m.actualBoundingBoxAscent || parseFloat(c2.fontSize) * .7;
        return { top: base - ch, bot: base }; };   /* the capitals' top and bottom inside the line box */
      const sb = vids.querySelector('.ms-el-spr.b'), gT = L(gal).top - th, gH = gal.offsetHeight, gTv = em ? T + 3 * A + (A - Hc) / 2 - (L(gv).top - L(gal).top) - th : gT, nTop = gTv + gH * .13, nBot = gT + gH * .72;   /* r10: the title keeps its place from the 4-screen page (galaxy then on screen 4) */
      if (sb && gH > 50) { const sB = L(sb).bottom, wc = caps(wb), wTop = L(wb).top, dyW = (sB + nTop) / 2 - (wTop + (wc.top + wc.bot) / 2), _ = 0;
        const gap = A * .1541, cc = caps(cb), cTop = L(cb).top - th + cc.top, dyC = (nBot + gap) - cTop; set(close, 'translate', '0 ' + (dyC - th).toFixed(1) + 'px');
      } }
    /* r12 Dec 20 (Sandy): ONE spacing rule. Every section title sits between two faint lines (the DEMO REEL lines, as they look now), 48 px from each line;
       80 px from a section's lower line to its film strip, and from a strip to the next section; 32 px between two strips. Order: 14 Chapters, the elementals
       (their words above the strip), DEMO REEL + the dome portal, then the Demo Reel page (Dome Viewer, Live at the Planetarium, Demo Reel Explainer), galaxy last. */
    if (em && ef && ef.shadowRoot && ef.shadowRoot.querySelector('#reel')) {
      const inside = ef.shadowRoot;
      const LG = 48, SG = 80, KG = 32, LW = reel.offsetWidth, LX = (() => { let x = 0; for (let e = reel; e && e !== SV; e = e.offsetParent) x += e.offsetLeft; return x; })();
      const line = (c, y) => { let e = SV.querySelector('.ms-dr-line.' + c); if (!e) { e = document.createElement('i'); e.className = 'ms-dr-line ' + c; e.setAttribute('aria-hidden', 'true'); SV.appendChild(e); }
        const tp2 = y.toFixed(1) + 'px', l2 = LX.toFixed(1) + 'px', w2 = LW.toFixed(1) + 'px'; if (e.style.top !== tp2) e.style.top = tp2; if (e.style.left !== l2) e.style.left = l2; if (e.style.width !== w2) e.style.width = w2; };
      const mv = (el, d) => { if (Math.abs(d) > .5) set(el, 'margin-top', Math.round(num(el, 'margin-top') + d)); };
      const capsOf = el => { const c2 = getComputedStyle(el), cx2 = (window.__capCx = window.__capCx || document.createElement('canvas').getContext('2d')); cx2.font = c2.fontWeight + ' ' + c2.fontSize + ' ' + c2.fontFamily;
        const m = cx2.measureText('H'), lh = parseFloat(c2.lineHeight) || parseFloat(c2.fontSize) * 1.6, fa = m.fontBoundingBoxAscent || parseFloat(c2.fontSize) * .8, fd = m.fontBoundingBoxDescent || parseFloat(c2.fontSize) * .2, base = (lh - fa - fd) / 2 + fa;
        return { top: base - (m.actualBoundingBoxAscent || parseFloat(c2.fontSize) * .7), bot: base }; };
      const ch = row.querySelector('.ms-ch'), sky = q('.ms-sky'), bg = q('.ms-begin'), cc1 = capsOf(ch);
      const cBox = () => [Math.min(L(ch).top + cc1.top, L(sky).top), Math.max(L(ch).top + cc1.bot, bg ? L(bg).bottom : L(sky).bottom)];
      /* 14 CHAPTERS: lines round the title + moon; the screen starts 40 px under the eye's window */
      let b = cBox(); mv(moon, (T + A + 40 + 1 + LG) - b[0]); b = cBox();
      const vis = el => { const h = el.offsetHeight, k = 1, c = L(el).top + h / 2; return { top: c - h / 2 * k, bottom: c + h / 2 * k, k, c, h }; };   /* r15: measured at their final size (the 94 % is only their entrance), so the layout never changes as they grow in */
      const s1 = reel.firstElementChild, s2 = reel.lastElementChild; mv(reel, (b[1] + LG + 1 + SG) - vis(s1).top);
      b = cBox(); line('c2', b[1] + LG);   /* r13 (Sandy, Dec 20): big titles get ONE faint line, under the title only */
      SV.querySelectorAll('.ms-dr-line.c1, .ms-dr-line.t').forEach(e => e.remove());
      const XG = SG + 1 + LG;   /* the same gap from the last chapter strip to the elemental words as from the elemental strip to DEMO REEL */
      /* the elementals: their words 80 px under the chapter strips, the strip 32 px under the words */
      const wc = capsOf(wb), wv = () => vis(wb), wcap = y => { const v = wv(); return v.c + (y - v.h / 2) * v.k; };   /* the words grow to 110 % as they come in */
      /* r13b (Sandy): the words sit close to their line, the same small gap "Live at the Planetarium" has to its line (letters to line, as you see it) */
      let PG = LG; { const ph2 = inside.querySelector('#phone .head h2'); if (ph2 && ph2.offsetHeight) PG = LG + ph2.offsetHeight - capsOf(ph2).bot; }
      mv(wind, (vis(s2).bottom + XG) - wcap(wc.top)); line('w', wcap(wc.bot) + PG);   /* words, one line under them, the strip 80 px under the line, like 14 CHAPTERS */
      mv(fr, (wcap(wc.bot) + PG + 1 + SG) - vis(vids).top);
      { const sp = vids.querySelector('.ms-el-spr.t'), sw = sp ? sp.offsetWidth : 0, tw = s1.offsetWidth; if (sw > 50 && Math.abs(tw - sw) > .5) run.sq = sq + (tw - sw) / 4; }
      /* DEMO REEL + the dome portal between their lines, 80 px under the elementals strip */
      const dch = drr.querySelector('.ms-ch'), dk = drr.querySelector('.ms-dr-sky'), dc = capsOf(dch);
      const dBox = () => [Math.min(L(dch).top + dc.top, L(dk).top), Math.max(L(dch).top + dc.bot, L(dk).bottom)];
      let e2 = dBox(); mv(drs, (vis(vids).bottom + XG) - e2[0]); e2 = dBox(); line('b', e2[1] + LG);
      /* r14 Dec 20 (Sandy): 14 CHAPTERS drops so its baseline sits on the baseline of "begin here"; DEMO REEL sits the exact same distance above its line;
         the dome portal's rim sits as far above its line as the moon with "begin here" does above the 14 Chapters line (48 px). Lines and strips stay put. */
      { const bc = capsOf(bg), bBase = L(bg).top + bc.bot, chBase = L(ch).top + cc1.bot, lineC = b[1] + LG, D1 = lineC - bBase, lineB = e2[1] + LG, dBase = L(dch).top + dc.bot;
        set(ch, 'translate', '0 ' + (bBase - chBase).toFixed(1) + 'px'); set(dch, 'translate', '0 ' + (lineB - D1 - dBase).toFixed(1) + 'px');
        const pb = drr.querySelector('.ms-dr'), rimB = L(dk).top + dk.offsetHeight * (1 + .8734) / 2; set(pb, 'translate', '0 ' + (lineB - LG - rimB).toFixed(1) + 'px');
 }
      /* the Demo Reel page starts on that lower line: its Dome Viewer title shares it */
      { const lw = LW.toFixed(1) + 'px'; if (ef.style.getPropertyValue('--lw') !== lw) ef.style.setProperty('--lw', lw); }
      const sr2 = SV.getBoundingClientRect(), er = em.getBoundingClientRect(); if (Math.abs(er.width - vw) > .5 || Math.abs(er.left - sr2.left) > .5) { set(em, 'width', vw); set(em, 'margin-left', num(em, 'margin-left') - (er.left - sr2.left)); }
      { inside.querySelectorAll('section').forEach((sc, i, all) => { const fs = sc.querySelector('.fs'), hd = sc.querySelector('.head'); if (!fs || !hd) return;
          const o = 0, mb = (SG - o).toFixed(1) + 'px';   /* the strips are drawn at 94 %: measure the gaps to what you see */
          if (hd.style.marginBottom !== mb) hd.style.marginBottom = mb; if (sc.id === 'reel') { if (sc.style.paddingTop !== mb) sc.style.paddingTop = mb; }   /* r13: no DOME VIEWER title: its strip sits 80 px under the DEMO REEL line, like the chapter strips */ const pb = i === all.length - 1 ? '0px' : mb; if (sc.style.paddingBottom !== pb) sc.style.paddingBottom = pb; }); }
      mv(em, (e2[1] + LG + 1) - L(em).top);
      /* the galaxy 80 px under the last strip; room under it to centre it in the last window */
      const pill = inside.querySelector('#partner .pt-pill');
      if (pill && pill.offsetHeight && gal.offsetHeight > 50) {   /* Dec 21 (Sandy): the CONTACT pill to the galaxy = the same space as the explainer's film strip to the band's top line. Same visible edges as r9n: the nebula's top at 13 % of its box */
        const st = [...inside.querySelectorAll('#about .fs')].pop(), ph = inside.querySelector('#partner .head');
        const G = st && ph ? ph.getBoundingClientRect().top - st.getBoundingClientRect().bottom : SG;   /* the gap from the explainer's film strip to the band's top line */
        const pB = pill.getBoundingClientRect().bottom, gr = gal.getBoundingClientRect(), vT = gr.top + gr.height * .13;
        mv(gal, (pB + G) - vT); }
      else mv(gal, (L(em).bottom + SG) - L(gv).top);
      set(close, 'margin-bottom', Math.max(0, L(gv).top - (A - Hc) / 2 + A - L(close).bottom)); }
    last = true; return last; };
  const open = () => SV.classList.contains('on') && SV.querySelector('.mir-stage');
  setInterval(() => { if (window.__calm) return; /* the mountain is flying (demo-reel.js) */ if (open() || SV.classList.contains('ms-screens')) run(); }, 250); addEventListener('resize', run);
  /* lays the page out every frame until the eye keeps its size and place for 3 frames; the router shows the page after that, so nothing jolts */
  window.MirrorLayout = { run, settled: () => new Promise(done => { const t0 = performance.now(); let was = '', n = 0;
    const f = () => { if (!open() || innerWidth <= 760) return done(); run(); const r = SV.querySelector('.mir-hero').getBoundingClientRect(), k = [Math.round(r.top), Math.round(r.width), SV.scrollHeight >> 3].join();
      n = k === was ? n + 1 : 0; was = k; if (n >= 2 || performance.now() - t0 > 1500) return done(); requestAnimationFrame(f); }; f(); }) };
})();
