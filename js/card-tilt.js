(function () {   // the glass cards tilt toward the pointer and the highlight follows it
  addEventListener('pointermove', e => document.querySelectorAll('#section-view .reel-intro.st-intro, #section-view .reel-intro.mir-open').forEach(cd => {
    const r = cd.getBoundingClientRect(); if (!r.width) return; const x = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width - .5)), y = Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height - .5));
    cd.style.setProperty('--ry', (x * 6).toFixed(2) + 'deg'); cd.style.setProperty('--rx', (-y * 5).toFixed(2) + 'deg'); cd.style.setProperty('--hx', (x + .5) * 100 + '%'); cd.style.setProperty('--hy', (y + .5) * 100 + '%'); }), { passive: true });
})();
