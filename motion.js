// Motion for everything that used to stand still: one curve, one entrance per kind of thing.
// Nothing here runs for people who ask for less motion, and without this file every page is simply still.
(() => {
  const { $, $$, calm, clamp } = window.QCX;
  if (calm.matches) return;
  const OUT = 'cubic-bezier(.16,1,.3,1)', SOFT = 'cubic-bezier(.65,0,.15,1)';
  const play = (el, frames, duration, delay = 0, easing = OUT, more = {}) => el.animate(frames, { duration, delay, easing, fill: 'backwards', ...more });

  /* ---- entrances: `set` hides a thing before it is seen, `go` brings it in ---- */
  const kinds = {
    // small text and buttons
    up: { set: (e) => { e.style.opacity = 0; }, go: (e, w) => { e.style.opacity = ''; play(e, [{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 750, w); } },
    // cloth and rows that arrive from the side
    side: { set: (e) => { e.style.opacity = 0; }, go: (e, w) => { e.style.opacity = ''; play(e, [{ transform: 'translateX(56px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 950, w); } },
    // headlines: each word rises out of its own slot
    words: {
      set: (e) => { split(e); e.mw.forEach((s) => { s.style.transform = 'translateY(112%)'; }); },
      go: (e, w) => { const gap = Math.min(55, 420 / e.mw.length); e.mw.forEach((s, i) => { s.style.transform = ''; play(s, [{ transform: 'translateY(112%)' }, { transform: 'none' }], 950, w + i * gap); }); },
    },
    // a line that already sits inside a clipped heading
    slot: { set: (e) => { e.style.transform = 'translateY(105%)'; }, go: (e, w) => { e.style.transform = ''; play(e, [{ transform: 'translateY(105%)' }, { transform: 'none' }], 950, w); } },
    // photographs: a shutter lifts while the picture holds still and settles back.
    // Two opposite slides do the work, because animated clip-path stalls Chrome.
    shutter: {
      set: (e) => { frame(e); e.mid.style.transform = 'translateY(101%)'; },
      go: async (e, w) => {
        await Promise.race([e.decode().catch(() => {}), new Promise((r) => setTimeout(r, 900))]);
        const o = [w, SOFT]; e.mid.style.transform = '';
        play(e.mid, [{ transform: 'translateY(101%)' }, { transform: 'none' }], 1100, ...o);
        play(e, [{ transform: 'translateY(-101%)' }, { transform: 'none' }], 1100, ...o);
        play(e.inner, [{ transform: 'scale(1.16)' }, { transform: 'none' }], 1700, w);
      },
    },
    // photographs that fill their box already
    settle: { set: () => {}, go: (e, w) => play(e, [{ transform: 'scale(1.14)' }, { transform: 'none' }], 1900, w) },
    draw: { set: () => {}, go: (e, w) => play(e, [{ transform: 'scaleX(0)' }, { transform: 'none' }], 1000, w, OUT, { pseudoElement: '::after' }) },
  };
  const split = (e) => {
    e.innerHTML = e.textContent.trim().split(/\s+/).map((t) => `<span class="mw"><span>${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span></span>`).join(' ');
    e.mw = $$('.mw>span', e);
  };
  const frame = (img) => {
    if (img.box) return;
    const box = document.createElement('span'), mid = document.createElement('span'), inner = document.createElement('span');
    box.className = 'mf'; mid.className = inner.className = 'mf-in'; img.replaceWith(box); box.append(mid); mid.append(inner); inner.append(img);
    img.mid = mid; img.inner = inner; img.box = box;
  };

  /* ---- groups: when the first element comes into view, its parts follow in order ---- */
  const seen = new IntersectionObserver((list) => {
    let i = 0;
    list.forEach(({ isIntersecting, boundingClientRect: r, target }) => {
      if (!isIntersecting && !(r.bottom < 0 && r.height)) return;
      seen.unobserve(target);
      const wait = isIntersecting ? Math.min(i++ * 80, 400) : 0;
      target.parts.forEach(([el, kind, w]) => kinds[kind].go(el, wait + w));
    });
  }, { rootMargin: '0px 0px -10% 0px' });
  const group = (trigger, ...parts) => {
    if (!trigger) return;
    trigger.parts = parts.filter(([el]) => el); trigger.parts.forEach(([el, kind]) => kinds[kind].set(el));
    seen.observe(trigger);
  };
  const each = (q, kind) => $$(q).forEach((e) => group(e, [e, kind, 0]));

  /* collections: the six-look grid */
  each('.long h2', 'words');
  $$('.lineup li').forEach((li) => group(li, [$('img', li), 'shutter', 0], [$('strong', li), 'words', 420], [$('a>span', li), 'up', 520]));

  /* maison */
  each('.s-index,.s-tag,.s-btn,.s-card,.s-scroll', 'up');
  each('.maison-lead p', 'up'); each('.making h2,.cloths h2', 'words');
  $$('.making li').forEach((li) => group(li, [$('img', li), 'shutter', 0], [$('h3', li), 'up', 380], [$('p', li), 'up', 470]));
  const shelf = $('.cloths ul');
  if (shelf) group(shelf, ...$$('li', shelf).map((li, i) => [li, 'side', i * 90]));

  /* footer */
  const foot = $('footer.or');
  if (foot) {
    group($('.or-text', foot), [$('h2 span', foot), 'slot', 0], [$('.or-note', foot), 'up', 160], [$('.or-form', foot), 'up', 280], [$('.step', foot), 'draw', 380]);
    group($('.or-foot', foot), ...$$('.or-cols>div', foot).map((d, i) => [d, 'up', i * 90]), [$('.or-still img', foot), 'settle', 0], [$('.or-still p', foot), 'up', 360]);
  }

  /* credits, and the craft notes inside their panel */
  each('.plain li', 'up');
  $$('.notes article').forEach((a) => {
    group($('h2', a), [$('h2', a), 'words', 260], [$('.lead', a), 'up', 380]);
    $$('.specs>div,.crafts>div,h3,:scope>p:not(.lead)', a).forEach((e) => group(e, [e, 'up', 60]));
    $$(':scope>img', a).forEach((e) => { frame(e); group(e.box, [e, 'shutter', 0]); });
  });

  /* ---- tied to the scroll ---- */
  const wide = matchMedia('(hover:hover) and (min-width:801px)');
  const drift = $$('.making li img,.lineup img').map((img) => ({ img, box: img.box, x: false }));
  if (shelf) $$('img', shelf).forEach((img) => { const box = document.createElement('span'); box.className = 'mf'; img.replaceWith(box); box.append(img); drift.push({ img, box, x: true }); });
  drift.forEach((d) => d.box.classList.add('drifts'));
  const lead = $('.maison-lead h2'); if (lead) split(lead);
  const paint = () => {
    raf = 0; const vh = innerHeight, vw = innerWidth;
    for (const d of drift) {
      const r = d.box.getBoundingClientRect(); if (r.bottom < -80 || r.top > vh + 80 || r.right < -80 || r.left > vw + 80) continue;
      const v = d.x ? (r.left + r.width / 2) / vw - .5 : wide.matches ? (r.top + r.height / 2) / vh - .5 : 0;
      d.img.style.translate = d.x ? `${(clamp(v, -.6, .6) * -7).toFixed(2)}% 0` : `0 ${(clamp(v, -.7, .7) * -6).toFixed(2)}%`;
    }
    if (lead) {                                                 // the sentence inks in as you read it
      const r = lead.getBoundingClientRect(), n = lead.mw.length, u = clamp((vh * .9 - r.top) / (vh * .5 + r.height * .5), 0, 1) * (n + 3);
      lead.mw.forEach((s, i) => { const o = (.2 + .8 * clamp((u - i) / 3, 0, 1)).toFixed(2); if (s.o !== o) { s.o = o; s.style.opacity = o; } });
    }
  };
  let raf = 0; const wake = () => { if (!raf) raf = requestAnimationFrame(paint); };
  window.QCX.drift = wake;                                      // needle.js moves the fabrics, so it asks for a repaint too
  if (drift.length) { addEventListener('scroll', wake, { passive: true }); addEventListener('resize', wake); wake(); }

  /* ---- the form answers back ---- */
  const swap = (el, dir) => play(el, [{ transform: `translateX(${28 * dir}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 600);
  document.addEventListener('qcx:step', (e) => { swap(e.detail.step, e.detail.dir); play(e.detail.step, [{ transform: 'scaleX(0)' }, { transform: 'none' }], 800, 80, OUT, { pseudoElement: '::after' }); play($('#step-n'), [{ transform: `translateY(${8 * e.detail.dir}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 400); });
  document.addEventListener('qcx:wrong', (e) => play(e.detail, [0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), 360, 0, 'ease-in-out'));
  document.addEventListener('qcx:done', (e) => { split(e.detail); e.detail.mw.forEach((s, i, all) => play(s, [{ transform: 'translateY(112%)' }, { transform: 'none' }], 900, i * Math.min(40, 420 / all.length))); });
})();
