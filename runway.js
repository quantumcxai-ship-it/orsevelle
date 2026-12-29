// Collection pages: six looks stand in a line. One number, p, places every model, card and digit.
(() => {
  const { $, $$, calm, open, mod: wrap, clamp } = window.QCX;
  // depth stops from d = -1 (leaving past the rail) to d = 5 (arriving out of the haze)
  const KX = [1.2, .744, .496, .346, .235, .15, .085], KF = [1.14, .89, .777, .704, .651, .616, .59], KH = [1.18, .832, .574, .436, .334, .258, .19], KO = [1, 1, 1, 1, .86, .5, 0];
  const root = $('#rw'), stage = $('#stage'), rail = $('#rail'), ring = $('#ring'), roll = $('#roll'), tabs = $$('.rw-tabs a'), N = tabs.length;
  // Each model carries four ready-blurred copies. Fading between them looks like depth of field without running a live filter.
  const people = $$('.m').map((e) => ({ e, r: +e.dataset.ratio, imgs: $$('img', e), o: [], a: '' }));
  const cards = $$('.card'), texts = $$('[data-text]'), notes = $$('[data-notes]');
  const line = $('#tabline'), LAG = .62;                      // on arrival the whole line walks up from LAG steps back
  let spots = [], W = 0, H = 0, base = 0, cardS = 0, side = false, dirty = true, p = +root.dataset.index, target = p, last = 0, shown = p, raf = 0, lag = calm.matches ? 0 : LAG, t0 = 0;

  const size = () => {
    W = stage.clientWidth; H = stage.clientHeight; base = H * 1.2;
    side = getComputedStyle(cards[0]).width === '170px';
    people.forEach((m) => { m.e.style.width = `${base * m.r}px`; m.e.style.height = `${base}px`; });
    cardS = side ? 170 : cards[0].offsetHeight;
    spots = tabs.map((t) => ({ x: t.offsetLeft, w: t.offsetWidth }));
    dirty = true; wake();
  };
  const fade = (img, v, m, k) => { if (m.o[k] === v) return; m.o[k] = v; img.style.opacity = v; img.style.visibility = v > 0 ? 'visible' : 'hidden'; };
  const paint = () => {
    people.forEach((m, i) => {
      let d = wrap(i - p + lag, N); if (d > N - 1) d -= N;
      const k = clamp(d + 1, 0, 6), a = Math.floor(k), b = Math.min(6, a + 1), t = k - a, mix = (A) => A[a] + (A[b] - A[a]) * t;
      // on narrow screens, and for the gown with the long train, height gives way to width
      const room = (side || W < 700 ? .9 : .5) + .4 * clamp(-d, 0, 1), cap = Math.min(1, room * W / (KH[1] * H * m.r)), wide = 1 - (1 - cap) * clamp(1.2 - Math.max(0, d) * .1, .8, 1);
      const h = mix(KH) * H * wide, s = h / base, w = h * m.r, x = Math.min(mix(KX) * W - w / 2, d >= 0 ? W - w - 6 : W + (1 + d) * -(w + 6)), y = mix(KF) * H - h;
      m.e.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${s.toFixed(4)})`;
      const q = clamp(d, 0, 4), lo = Math.floor(q), f = +(q - lo).toFixed(3);
      m.imgs.forEach((img, j) => fade(img, j === lo ? +(1 - f ** 3).toFixed(3) : j === lo + 1 ? f : 0, m, j));
      const o = mix(KO).toFixed(3); if (o !== m.a) { m.a = o; m.e.style.opacity = o; }
      m.e.style.zIndex = 100 - Math.round(d * 10);
    });
    const at = wrap(p, N), lo = Math.floor(at) % N, hi = (lo + 1) % N, f = at - Math.floor(at), ease = f * f * (3 - 2 * f);
    washes.forEach((w, i) => { const o = i === lo ? 1 : i === hi ? +ease.toFixed(3) : 0; if (w.o !== o) { w.o = o; w.style.opacity = o; } if (o) w.style.zIndex = i === hi ? 1 : 0; });
    texts.forEach((t, i) => {
      let d = wrap(i - p, N); if (d > N / 2) d -= N; const o = +clamp(1 - Math.abs(d) * 2.4, 0, 1).toFixed(3);
      if (t.o !== o) { t.o = o; t.style.opacity = o; t.style.visibility = o ? 'visible' : 'hidden'; t.style.transform = `translate3d(${(-d * 60).toFixed(1)}px,0,0)`; }
    });
    const A = spots[lo], B = spots[hi]; line.style.transform = `translate3d(${(A.x + (B.x - A.x) * ease).toFixed(1)}px,0,0) scaleX(${((A.w + (B.w - A.w) * ease) / 100).toFixed(4)})`;
    const all = cardS * cards.length;
    cards.forEach((c, i) => {
      let y = wrap(i * cardS - p * 2 * cardS, all); if (y > all - cardS) y -= all;
      c.style.transform = side ? `translate3d(${y.toFixed(1)}px,0,0)` : `translate3d(0,${y.toFixed(1)}px,0)`;
    });
    roll.style.transform = `translate3d(0,${(-wrap(p, N) * roll.firstElementChild.offsetHeight).toFixed(1)}px,0)`;
  };
  // Words, colour and address follow whichever look is nearest the front.
  const settle = () => {
    const k = wrap(Math.round(p), N); if (k === shown) return; shown = k;
    texts.forEach((t, i) => { t.toggleAttribute('aria-hidden', i !== k); if (i !== k) t.setAttribute('aria-hidden', 'true'); });
    people.forEach((m, i) => { m.e.classList.toggle('first', i === k); i === k ? m.e.removeAttribute('aria-hidden') : m.e.setAttribute('aria-hidden', 'true'); });
    tabs.forEach((t, i) => i === k ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'));
    notes.forEach((t, i) => { t.hidden = i !== k; });
    stage.dataset.tone = tones[k];
    if (tabs[k].parentElement.scrollWidth > tabs[k].parentElement.clientWidth) tabs[k].parentElement.scrollTo({ left: tabs[k].offsetLeft - 20, behavior: calm.matches ? 'auto' : 'smooth' });
    const name = tabs[k].textContent; document.title = `${name} | QuantumCX`; $('#rw-status').textContent = name;
    try { history.replaceState(null, '', tabs[k].href); } catch {}
  };
  const tones = root.dataset.tones.split(' '), washes = $$('.wash');
  tabs.forEach((t) => { t.href = t.href; });                    // fix addresses before the page's own address changes

  const frame = (now) => {
    const dt = Math.min(50, now - last) || 16; last = now; const was = p;
    if (calm.matches) p = target; else p += (target - p) * (1 - Math.exp(-dt * .0072));
    if (Math.abs(target - p) < .0004) p = target;
    if (lag) { t0 ||= now; const u = Math.min(1, (now - t0) / 1500); lag = LAG * (1 - u) ** 3; dirty = true; }
    if (p !== was || dirty) { dirty = false; paint(); settle(); }
    cx += (mx - cx) * .32; cy += (my - cy) * .32;
    ring.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;
    raf = lag || p !== target || down || Math.abs(mx - cx) + Math.abs(my - cy) > .1 ? requestAnimationFrame(frame) : 0;
  };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const to = (k) => { let d = wrap(k - Math.round(target), N); if (d > N / 2) d -= N; target = Math.round(target) + d; wake(); };

  let mx = 0, my = 0, cx = 0, cy = 0, down = false, x0 = 0, st = 0, moved = 0, wheelT = 0;
  stage.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { const r = stage.getBoundingClientRect(); cx = mx = e.clientX - r.left; cy = my = e.clientY - r.top; ring.classList.add('show'); wake(); } });
  stage.addEventListener('pointerleave', () => ring.classList.remove('show'));
  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top;
    if (down) { const dx = e.clientX - x0; moved = Math.max(moved, Math.abs(dx)); target = st + dx / Math.max(150, W * .2); }
    wake();
  });
  stage.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('a,button')) return;
    down = true; x0 = e.clientX; st = target; moved = 0; stage.setPointerCapture(e.pointerId); ring.classList.add('drag');
  });
  const release = (e) => {
    if (!down) return; down = false; ring.classList.remove('drag');
    if (moved < 6) { const hit = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.classList?.contains('m')); if (hit) { const d = Math.round(wrap(+hit.dataset.i - target, N)); if (d > 0 && d < N) target = Math.round(target) + d; } }
    else target = Math.round(target);
    wake();
  };
  stage.addEventListener('pointerup', release); stage.addEventListener('pointercancel', release);
  root.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.target.closest('.open .card-note')) return;
    e.preventDefault(); target += clamp(e.deltaY + e.deltaX, -120, 120) / 420; wake();
    clearTimeout(wheelT); wheelT = setTimeout(() => { target = Math.round(target); wake(); }, 150);
  }, { passive: false });
  document.addEventListener('keydown', (e) => {
    if ($('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
    const s = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!s) return;
    e.preventDefault(); target = Math.round(target) + s; wake();
  });
  stage.addEventListener('dragstart', (e) => e.preventDefault());
  $('.rw-tabs').addEventListener('click', (e) => { const a = e.target.closest('[data-k]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); to(+a.dataset.k); });

  /* rail: swipe on phones, notes on the cards */
  let rx = null, rs = 0;
  rail.addEventListener('pointerdown', (e) => { if (side) { rx = e.clientX; rs = target; } });
  addEventListener('pointermove', (e) => { if (rx !== null) { target = rs - (e.clientX - rx) / (cardS * 2); wake(); } });
  const letGo = () => { if (rx !== null) { rx = null; target = Math.round(target); wake(); } };
  addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo);
  rail.addEventListener('click', (e) => {
    const b = e.target.closest('.add'); if (!b) return;
    const c = b.closest('.card'), on = !c.classList.contains('open');
    $$('.card.open').forEach((x) => { x.classList.remove('open'); $('.add', x).setAttribute('aria-expanded', 'false'); });
    c.classList.toggle('open', on); b.setAttribute('aria-expanded', on);
  });
  rail.addEventListener('focusin', (e) => { rail.scrollTop = rail.scrollLeft = 0; if (e.target.matches(':focus-visible')) to(+e.target.closest('.card').dataset.of); });

  addEventListener('resize', size); size(); { const ro = new ResizeObserver(size); tabs.forEach((t) => ro.observe(t)); }
  { const t = tabs[shown], r = t.parentElement; if (r.scrollWidth > r.clientWidth) r.scrollLeft = t.offsetLeft - 20; }
})();
