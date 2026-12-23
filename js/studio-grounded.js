(function stGroundedCentre() {   /* Oct 27 desktop: "Grounded in earth imagery..." sits halfway between the light of the water drop above and where the mountain picture's fade begins below */
  const fit = () => { const SV = document.querySelector('#section-view.on'); if (!SV || innerWidth <= 760) return;
    const v = SV.querySelector('.st-fern .st-drop-vid'), ph = SV.querySelector('.st-photo'), say = [...SV.querySelectorAll('.st-say')].find(e => /Grounded/.test(e.textContent)); if (!v || !ph || !say) return;
    const t = say.querySelector('.mir-big') || say, vr = v.getBoundingClientRect(), pr = ph.getBoundingClientRect();
    const cur = parseFloat(say.dataset.cy || '0'), tr = t.getBoundingClientRect(), mid = (tr.top + tr.bottom) / 2 - cur;
    const want = ((vr.top + vr.height * .874) + (pr.top + pr.height * .08)) / 2, d = Math.round(want - mid);
    if (Math.abs(d - cur) < 2) return; say.dataset.cy = d; say.style.translate = '0 ' + d + 'px'; };
  /* r2 Dec 19: off, msCentre centres the words now */
})();
