(function phLoops() {   /* Oct 27 phone: start the Studio loops only on the phone, once they are on the page */
  setInterval(() => { if (innerWidth > 760) return; document.querySelectorAll('video.ph-loop[data-src]').forEach(v => { v.src = v.dataset.src; v.removeAttribute('data-src'); v.muted = true; v.play().catch(() => {}); }); }, 500);
})();
