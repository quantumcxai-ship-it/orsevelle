// Home: six looks on a studio floor. One wipe carries everything from one look to the next.
(() => {
  const { $, $$, calm, load, open, close, mod, clamp } = window.QCX;
  const EASE = 'cubic-bezier(.77,0,.18,1)', OUT = 'cubic-bezier(.16,1,.3,1)', EXIT = 'cubic-bezier(.7,0,.84,0)', D = 1150;
  const data = JSON.parse($('#lb-data').textContent), n = data.length;
  const lb = $('#lb'), layers = $$('.layer'), tints = $$('.tint'), word = $('#word'), seam = $('#seam'), lens = $('#lens'), cursor = $('#cursor'), body = document.body;
  const pad = (x) => String(x).padStart(2, '0');
  const anim = (el, frames, ms, easing = OUT, delay = 0, fill = 'backwards') => el.animate(frames, { duration: calm.matches ? 1 : ms, delay: calm.matches ? 0 : delay, easing, fill });
  let at = 0, busy = false, wordT = 0;

  /* wordmark */
  const fit = () => {
    word.style.fontSize = '';
    const max = innerWidth * (body.classList.contains('fs') ? 1.25 : .94), size = parseFloat(getComputedStyle(word).fontSize);
    const tall = innerHeight * .62;
    word.style.fontSize = `${Math.min(size * max / word.offsetWidth, tall, innerWidth * .3)}px`;
  };
  const ways = [                                                // each look spells its name in its own way: where letter i starts, and when
    (i, n, d) => [`translateY(${105 * d}%)`, i], (i, n, d) => [`translateX(${106 * d}%)`, d > 0 ? i : n - 1 - i],
    (i, n) => [`translateY(${i % 2 ? 105 : -105}%)`, i], (i, n, d) => [`translateY(${112 * d}%) rotate(${14 * d}deg)`, Math.abs(i - (n - 1) / 2)],
    (i, n) => [`translateY(-105%) scaleY(1.7)`, n - 1 - i], (i, n, d) => [`translate(${i % 2 ? 60 : -60}%,${105 * d}%)`, (i * 5 + 2) % n],
  ];
  const letters = (dir, delay = 0, gap = 28) => $$('i', word).forEach((l, i, all) => { const [from, turn] = ways[at % ways.length](i, all.length, dir); anim(l, [{ transform: from }, { transform: 'none' }], 900, OUT, delay + turn * gap); });
  const swapWord = (name, dir) => {
    clearTimeout(wordT);
    const old = $$('i', word);
    old.forEach((l, i) => anim(l, [{ transform: 'none' }, { transform: `translateY(${-105 * dir}%)` }], 520, EXIT, i * 18, 'both'));
    wordT = setTimeout(() => { word.innerHTML = [...name].map((l) => `<span><i>${l}</i></span>`).join(''); fit(); letters(dir); }, calm.matches ? 0 : 520 + old.length * 18);
  };

  /* hotspots */
  const place = (i = at) => {                                   // keep each tag on screen, flipping sides if it must
    const small = innerWidth <= 640, w = small ? 152 : 206, off = small ? 24 : 40;
    const layer = layers[i], r = $('.fig', layer), left = r.offsetLeft, width = r.offsetWidth;
    $$('.spot', layer).forEach((s) => {
      const x = left + width * parseFloat(s.style.left) / 100, fits = { left: x - off - w > 12, right: x + off + w < innerWidth - 12 };
      const want = s.dataset.side, other = want === 'left' ? 'right' : 'left', side = fits[want] || !fits[other] ? want : other;
      s.classList.toggle('left', side === 'left'); s.classList.toggle('right', side === 'right');
      const tag = $('.tag', s); tag.style.marginLeft = tag.style.marginRight = '';
      if (!fits[side]) tag.style[side === 'left' ? 'marginRight' : 'marginLeft'] = `${side === 'left' ? Math.min(0, x - off - w - 12) : Math.min(0, innerWidth - 12 - x - off - w)}px`;
    });
  };
  const spotsIn = (i, wait = 0) => $$('.spot', layers[i]).forEach((s, k) => {
    const t = wait + k * 140, right = s.classList.contains('right'), shut = right ? 'inset(-30px 100% -30px -30px)' : 'inset(-30px -30px -30px 100%)', from = `translateX(${right ? -14 : 14}px)`;
    anim($('.dot', s), [{ transform: 'scale(0)' }, { transform: 'scale(1.25)', offset: .6 }, { transform: 'scale(1)' }], 620, 'ease-out', t);
    anim($('.leg', s), [{ transform: 'scaleX(0)' }, { transform: 'none' }], 500, OUT, t + 180);
    anim($('.tag', s), [{ clipPath: shut }, { clipPath: 'inset(-30px)' }], 800, OUT, t + 320);
    anim($('.tag b', s), [{ transform: from }, { transform: 'none' }], 900, OUT, t + 380);
    anim($('.tag>span', s), [{ transform: from }, { transform: 'none' }], 900, OUT, t + 440);
  });
  const spotsOut = (i) => $$('.spot', layers[i]).flatMap((s) => {
    const right = s.classList.contains('right');
    return [anim($('.tag', s), [{ clipPath: 'inset(-30px)' }, { clipPath: right ? 'inset(-30px 100% -30px -30px)' : 'inset(-30px -30px -30px 100%)' }], 320, EASE, 0, 'both'),
      anim($('.leg', s), [{ transform: 'none' }, { transform: 'scaleX(0)' }], 260, EASE, 120, 'both'), anim($('.dot', s), [{ transform: 'none' }, { transform: 'scale(0)' }], 260, EASE, 160, 'both')];
  });

  /* words around the edge */
  const lines = $$('.lb-info [data-t]');
  const say = (d) => ({ name: d.name, season: `Season: ${d.season}`, cloth: d.cloth, count: `This look, ${d.pieces.length} pieces`, more: `See ${d.name}` });
  const entry = (i, d) => [`translateY(${110 * d}%)`, 'translateX(-104%)', `translateY(${-110 * d}%)`, 'translateX(104%)', `translateY(${110 * d}%) skewX(-24deg)`][(i + at) % 5];   // no two lines arrive alike
  const swapInfo = (dir) => {
    const t = say(data[at]);
    lines.forEach((l, i) => {
      const a = anim(l, [{ transform: 'none' }, { transform: `translateY(${-110 * dir}%)` }], 420, EXIT, i * 55, 'both');
      a.onfinish = () => { l.textContent = t[l.dataset.t]; a.cancel(); anim(l, [{ transform: entry(i, dir) }, { transform: 'none' }], 760); };
    });
    const m = $('#mark'), b = anim(m, [{ clipPath: 'inset(0)' }, { clipPath: 'inset(0 0 100% 0)' }], 450, EASE, 0, 'both');
    b.onfinish = () => { $$('span', m).forEach((s, i) => { if (i !== 1) s.textContent = data[at].mark[i ? 1 : 0]; }); b.cancel(); anim(m, [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0)' }], 760); };
  };
  const paint = () => {
    const d = data[at];
    body.classList.toggle('on-dark', d.tone === 'light'); lb.style.setProperty('--stage', d.stage);
    $('#reel').style.setProperty('--d', at + 1); $('#prog').style.transform = `scaleX(${(at + 1) / n})`;
    $('#more').href = $('#more').getAttribute('href').replace(/collections\/[^/]+/, `collections/${d.id}`);
    $$('[data-dot]').forEach((b, i) => i === at ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
    $$('#index [data-look]').forEach((a, i) => i === at ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  };

  /* The wipe. Each layer and its contents slide in opposite directions, so the picture stays
     still while its edge crosses the screen. (Animated clip-path stalls Chrome at this size.) */
  const X = (v) => ({ transform: `translateX(${v}%)` });
  const go = async (to, dir) => {
    to = mod(to, n); if (busy || to === at) return; busy = true;
    dir ||= to > at ? 1 : -1;
    const was = at, img = $('.fig-in>img', layers[to]); load(img);
    const gone = spotsOut(was);
    await Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
    at = to; const A = layers[was], B = layers[to];
    B.classList.add('on'); B.inert = false; A.inert = true; tints[to].classList.add('on', 'new'); place(to);
    const run = [
      anim(B, [X(100 * dir), X(0)], D, EASE), anim($('.pane', B), [X(-100 * dir), X(0)], D, EASE),
      anim(tints[to], [X(100 * dir), X(0)], D, EASE), anim(tints[to].firstChild, [X(-100 * dir), X(0)], D, EASE),
      anim(A, [X(0), X(-100 * dir)], D, EASE, 0, 'both'), anim($('.pane', A), [X(0), X(100 * dir)], D, EASE, 0, 'both'),
      anim($('.fig', A), [{ transform: 'none' }, { transform: `translateX(${-22 * dir}vw) scale(.94)` }], D, EASE, 0, 'both')];
    anim($('.fig', B), [{ transform: `translateX(${16 * dir}vw) scale(1.06)` }, { transform: 'none' }], D + 150, OUT, 60);
    $('span', seam).textContent = `${pad(to + 1)}, ${data[to].name}`; seam.style.visibility = 'visible';
    anim(seam, [{ transform: `translateX(${dir > 0 ? 100 : 0}vw)` }, { transform: `translateX(${dir > 0 ? 0 : 100}vw)` }], D, EASE).onfinish = () => { seam.style.visibility = ''; };
    paint(); swapWord(data[to].name, dir); swapInfo(dir); spotsIn(to, D - 380);
    $('#lb-status').textContent = B.getAttribute('aria-label');
    await run[0].finished.catch(() => {});
    A.classList.remove('on'); tints[was].classList.remove('on'); tints[to].classList.remove('new');
    [...run.slice(4), ...gone].forEach((a) => a.cancel());
    [1, -1].forEach((s) => load($('.fig-in>img', layers[mod(at + s, n)])));
    busy = false;
  };

  /* quick view */
  const quick = $('#quick');
  const view = (i, k) => {
    const d = data[i], p = d.pieces[k], T = (id, t) => { $(id).textContent = t; };
    T('#qv-head', `${d.name}, ${pad(i + 1)} of ${pad(n)}`); T('#qv-code', `Piece ${k + 1}, ${d.season}`); T('#qv-name', p.name); T('#qv-made', p.made); T('#qv-text', p.text); T('#qv-colour', p.colour);
    $('#qv-sw').style.background = p.hex; const im = $('#qv-img'); im.src = `img/${d.id}-detail-${k + 1}.webp`; im.alt = p.alt;
    const a = $('#qv-link'); a.href = `collections/${d.id}/`; $('span', a).textContent = `See ${d.name}`;
    $('#qv-notes').innerHTML = d.craft.map(([t, x]) => `<details><summary>${t}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg></summary><p>${x}</p></details>`).join('');
    $$('.qv-body>*').forEach((el, j) => el.style.setProperty('--i', j)); open(quick);
  };
  lb.addEventListener('click', (e) => {
    const t = e.target.closest('.tag'), s = e.target.closest('[data-step]'), d = e.target.closest('[data-dot]');
    if (t) view(at, +t.dataset.piece); else if (s) go(at + +s.dataset.step, +s.dataset.step); else if (d) go(+d.dataset.dot);
  });
  // On this page the index and search results move the stage instead of leaving it.
  document.addEventListener('click', async (e) => {
    const a = e.target.closest('dialog [data-look]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); const i = +a.dataset.look, k = a.dataset.piece;
    await close(a.closest('dialog')); await go(i); if (k) view(i, +k);
  });

  /* fullscreen */
  const fsBtn = $('#fs');
  const toggle = () => {
    const on = body.classList.toggle('fs'), s = $('span', fsBtn);
    ['.lb-info', '.lb-hint', '.top-nav'].forEach((q) => { $(q).inert = on; });
    fsBtn.setAttribute('aria-pressed', on); s.textContent = on ? 'Exit fullscreen' : 'Fullscreen'; anim(s, [{ transform: 'translateY(60%)' }, { transform: 'none' }], 520); fit();
  };
  fsBtn.addEventListener('click', toggle);

  /* keys and wheel */
  document.addEventListener('keydown', (e) => {
    if ($('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowRight') go(at + 1, 1); else if (e.key === 'ArrowLeft') go(at - 1, -1);
    else if (e.key.toLowerCase() === 'f' || (e.key === 'Escape' && body.classList.contains('fs'))) toggle();
  });
  let wheelAt = -2000;
  lb.addEventListener('wheel', (e) => {
    if (e.ctrlKey) return; e.preventDefault();
    const v = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(v) > 18 && e.timeStamp - wheelAt > 1300) { wheelAt = e.timeStamp; go(at + Math.sign(v), Math.sign(v)); }
  }, { passive: false });

  /* drag, hold to zoom, cursor, parallax */
  const Z = 2.4, glass = $('div', lens);
  let from = null, hold = 0, zoom = false, dragging = false, dx = 0, mx = 0, my = 0, sx = 0, sy = 0, raf = 0, label = '';
  const look = (e) => {
    const r = $('.fig-in>img', layers[at]).getBoundingClientRect();
    lens.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
    glass.style.backgroundSize = `${r.width * Z}px ${r.height * Z}px`;
    glass.style.backgroundPosition = `${115 - (e.clientX - r.left) * Z}px ${115 - (e.clientY - r.top) * Z}px`;
  };
  const setLabel = (t) => { if (t === label) return; label = t; if (t) $('span', cursor).textContent = t; cursor.classList.toggle('says', !!t); };
  const tick = () => {
    sx += (mx - sx) * .06; sy += (my - sy) * .06;
    const f = `translate3d(${(-18 * sx).toFixed(2)}px,${(-10 * sy).toFixed(2)}px,0) perspective(1400px) rotateY(${(4 * sx).toFixed(3)}deg)`;
    $$('.layer.on .fig-in').forEach((x) => { x.style.transform = f; });
    word.style.transform = `translate3d(${(46 * sx - .08 * -dx).toFixed(2)}px,${(22 * sy).toFixed(2)}px,0)`;
    raf = Math.abs(mx - sx) + Math.abs(my - sy) > .002 ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => { if (!raf && !calm.matches) raf = requestAnimationFrame(tick); };
  lb.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button,a') || busy) return;
    from = { x: e.clientX, y: e.clientY, id: e.pointerId }; dx = 0;
    if (e.target.closest('.hit')) hold = setTimeout(() => {
      zoom = true; const src = $('.fig-in>img', layers[at]).currentSrc.replace('-figure-s.', '-figure.');
      glass.style.backgroundImage = `url("${src}")`; glass.style.backgroundColor = data[at].stage; look(e); lens.classList.add('on'); setLabel('Zoom');
    }, 200);
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; wake();
      cursor.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
      if (from === null) { const t = e.target.closest?.('[data-cur]'), b = e.target.closest?.('button,a'); cursor.classList.toggle('over', !!b); setLabel(t ? t.dataset.cur : !b && e.target.closest?.('.lb') ? 'Drag' : ''); }
    }
    if (from === null || e.pointerId !== from.id) return;
    if (zoom) return look(e);
    const x = e.clientX - from.x; if (!dragging && Math.abs(x) < 6 && Math.abs(e.clientY - from.y) < 6) return;
    clearTimeout(hold); if (!dragging && Math.abs(x) < 6) return; dragging = true; dx = x;
    $('.fig', layers[at]).style.transform = `translateX(${dx * .35}px) rotate(${dx * .004}deg)`; wake(); setLabel(dx < 0 ? 'Next' : 'Previous');
  });
  const up = (e) => {
    if (from === null || e.pointerId !== from.id) return; clearTimeout(hold); from = null;
    if (zoom) { zoom = false; lens.classList.remove('on'); setLabel(''); return; }
    if (!dragging) return; dragging = false;
    const f = $('.fig', layers[at]), was = f.style.transform, d = dx; f.style.transform = ''; dx = 0; setLabel(''); wake();
    if (e.type === 'pointerup' && Math.abs(d) > 70) go(at - Math.sign(d), -Math.sign(d)); else anim(f, [{ transform: was }, { transform: 'none' }], 700);
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  lb.addEventListener('dragstart', (e) => e.preventDefault());
  lb.addEventListener('contextmenu', (e) => { if (zoom) e.preventDefault(); });
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    addEventListener('pointermove', () => document.documentElement.classList.add('has-cursor'), { once: true });
    addEventListener('pointerdown', () => cursor.classList.add('down')); addEventListener('pointerup', () => cursor.classList.remove('down'));
    document.documentElement.addEventListener('pointerleave', () => { cursor.style.visibility = 'hidden'; });
    document.documentElement.addEventListener('pointerenter', () => { cursor.style.visibility = ''; });
  }

  /* arrival */
  const reveal = (again) => {
    letters(1, 0, 40);
    anim($('.fig', layers[0]), [{ transform: again ? 'translateY(3vh) scale(1.03)' : 'translateY(14vh) scale(1.08)' }, { transform: 'none' }], again ? 1100 : 1500);
    if (!again) $$('.top>*').forEach((x, i) => anim(x, [{ transform: 'translateY(-120%)' }, { transform: 'none' }], 900, OUT, i * 50));
    lines.forEach((l, i) => anim(l, [{ transform: entry(i, 1) }, { transform: 'none' }], 760, OUT, 200 + i * 55));
    ['#mark', '.lb-hint', '.prog'].forEach((q) => anim($(q), [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 900, OUT, 350));
    spotsIn(0, 700);
  };
  paint(); place(); fit(); document.fonts.ready.then(fit);
  addEventListener('resize', () => { fit(); place(); });
  const loader = $('#loader'), html = document.documentElement, first = $('.fig-in>img', layers[0]);
  if (html.classList.contains('loading')) {
    try { sessionStorage.setItem('qcx-in', '1'); } catch {}
    $$('i', loader).forEach((l, i) => l.style.setProperty('--i', i));
    const T = performance.now(), num = $('b', loader);
    const roll = () => { const u = clamp((performance.now() - T) / 1100, 0, 1); num.textContent = String(Math.round(u * 100)).padStart(3, '0'); if (u < 1) requestAnimationFrame(roll); };
    roll();
    Promise.all([new Promise((r) => setTimeout(r, 1150)), Promise.race([first.decode().catch(() => {}), new Promise((r) => setTimeout(r, 2500))])]).then(() => {
      $$('i', loader).forEach((l, i) => l.animate([{ transform: 'none' }, { transform: 'translateY(-105%)' }], { duration: 420, delay: i * 25, easing: EXIT, fill: 'both' }));
      loader.animate([{ transform: 'none' }, { transform: 'translateY(-100%)' }], { duration: 1000, delay: 320, easing: EASE, fill: 'both' }).onfinish = () => { html.classList.remove('loading'); loader.remove(); };
      setTimeout(() => reveal(), 770);
    });
  } else { loader.remove(); reveal(true); }
  addEventListener('load', () => setTimeout(() => $$('.fig-in>img').forEach(load), 1500));
})();
