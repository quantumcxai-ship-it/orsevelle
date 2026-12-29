// Maison: one needle, one thread. It winds from side to side through "How a garment is made", slipping behind each
// picture and coming out again, then dives into the satin and wanders through the cloth shelf while the page holds still.
// Everything it hides behind sits one layer above it, so going behind a picture is real and needs no switching on and off.
(() => {
  const { $, $$, calm, clamp } = window.QCX;
  const track = $('.track'), shelf = $('.cloths'), pin = $('.shelf'), row = $('.cloths ul');
  // Fetch the four garment pictures once the page has opened, so none is still blank when the visitor (or the needle) gets there.
  const fetchAhead = () => { if (!navigator.connection?.saveData) $$('.track img').forEach((img) => { img.loading = 'eager'; }); };
  if (document.readyState === 'complete') fetchAhead(); else addEventListener('load', fetchAhead, { once: true });
  if (calm.matches || !shelf || !track) return;               // without this file the fabrics are a plain grid
  const STEP = 20, LONG = 62, EYE = .58;                       // stitch spacing, needle length, where on the screen the eye rides
  const make = (name, html = '') => { const el = document.createElement('div'); el.className = name; el.innerHTML = html; el.setAttribute('aria-hidden', 'true'); return el; };
  const needle = make('needle', '<b></b>'), sewnA = make('stitches'), sewnB = make('stitches');
  $('.maison').prepend(needle); track.prepend(sewnA); pin.prepend(sewnB);
  // Drawn all but invisibly while the page loads, so the graphics driver prepares for it then and not mid-scroll.
  needle.classList.add('warm'); setTimeout(() => needle.classList.remove('warm'), 700);

  /* ---- the route ---- */
  let W = 0, H = 0, on = false, down = 0, top0 = 0, total = 0, join = 0, held1 = 0, run = 0, slide = 0, out = 0, xOut = 0, dots = [], shown = 0, seen = '';
  let X = [], Y = [], S = [], U = [];                          // samples along the curve: place, distance, and the scroll it is reached at
  const find = (list, v) => { let a = 0, b = list.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (list[m] <= v) a = m; else b = m; } return [a, clamp((v - list[a]) / (list[b] - list[a] || 1), 0, 1)]; };
  const mix = (list, [i, t]) => list[i] + (list[i + 1] - list[i]) * t;
  const point = (s) => { const k = find(S, s); return [mix(X, k), mix(Y, k)]; };
  const sew = (P, edge) => {                                         // a smooth curve through every point (centripetal Catmull-Rom, so it never loops or overshoots)
    X = []; Y = []; S = [];
    P = [[2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]], ...P, P.at(-1).map((v, k) => 2 * v - P.at(-2)[k])];
    for (let i = 1; i < P.length - 2; i++) {
      const [a, b, c, d] = P.slice(i - 1, i + 3), k = (p, q) => Math.sqrt(Math.hypot(q[0] - p[0], q[1] - p[1])) || 1, t1 = k(a, b), t2 = t1 + k(b, c), t3 = t2 + k(c, d), n = Math.ceil((t2 - t1) ** 2 / 5);
      for (let j = 0; j < n; j++) {
        const t = t1 + (t2 - t1) * j / n, at = (e) => {
          const A = (a[e] * (t1 - t) + b[e] * t) / t1, B = (b[e] * (t2 - t) + c[e] * (t - t1)) / (t2 - t1), C = (c[e] * (t3 - t) + d[e] * (t - t2)) / (t3 - t2);
          return ((A * (t2 - t) + B * t) / t2 * (t2 - t) + (B * (t3 - t) + C * (t - t1)) / (t3 - t1) * (t - t1)) / (t2 - t1);
        };
        X.push(at(1) < down ? clamp(at(0), edge, W - edge) : at(0)); Y.push(at(1));
      }
    }
    X.forEach((x, i) => S.push(i ? S[i - 1] + Math.hypot(x - X[i - 1], Y[i] - Y[i - 1]) : 0)); total = S.at(-1);
  };
  const right = (el) => { const r = document.createRange(); r.selectNodeContents(el); return Math.max(0, ...[...r.getClientRects()].map((b) => b.right)); };

  const layout = () => {
    W = document.documentElement.clientWidth; on = innerHeight >= 480; const small = W <= 800;
    shelf.classList.toggle('sewn', on); row.style.transform = ''; shelf.style.height = ''; dots = []; shown = 0; sewnA.innerHTML = sewnB.innerHTML = '';
    if (!on) { needle.style.visibility = seen = 'hidden'; cancelAnimationFrame(raf); raf = 0; return; }
    H = pin.offsetHeight;
    const o = track.getBoundingClientRect(), box = pin.getBoundingClientRect(), P = []; down = shelf.getBoundingClientRect().top - o.top;
    const pics = $$('li', track).map((li) => { const r = $('.mf,img', li).getBoundingClientRect(), p = $('p', li); return { l: r.left, r: r.right, w: r.width, t: r.top - o.top, b: r.bottom - o.top, h: r.height, words: Math.max(right($('h3', li)), right(p)), end: li.getBoundingClientRect().top - o.top + p.offsetTop + p.offsetHeight }; });
    const [a, b, c, d] = pics;
    if (small) {                                               // one column: out through the side, down past the words, across the gap, behind the next
      P.push([a.l + a.w * .6, a.t + a.h * .3]);
      pics.forEach((p, i) => {
        const left = i % 2 === 0, m = left ? p.l / 2 : (p.r + W) / 2, away = left ? 1 : -1;
        P.push([p.l + p.w * (left ? .4 : .6), p.t + p.h * .55], [m, p.t + p.h * .84], [m, p.end + 8]);
        if (pics[i + 1]) P.push([W / 2 - away * W * .12, p.end + (pics[i + 1].t - p.end) * .8], [W / 2 + away * W * .22, pics[i + 1].t + 40]);
      });
    } else {
      const gap = (a.r + b.l) / 2;
      P.push([b.l + b.w * .34, -56], [b.l + b.w * .1, b.t * .3], [gap, b.t * 1.05], [gap - 4, a.t + a.h * .4], [a.r - 70, a.t + a.h * .52]);
      [[a, b, c], [c, d]].forEach(([p, q, next]) => {
        const low = Math.min(p.b + 150, q.b - 90), px = Math.min(Math.max(p.words + 60, p.l + p.w * .8), p.r - 34), qx = Math.min(Math.max(q.words + 60, q.l + q.w * .84), q.r - 34);
        P.push([p.l + p.w * .55, p.t + p.h * .72]);
        if (p.words + 50 < p.r) P.push([px, p.b], [px + (gap - px) * .3, p.b + (low - p.b) * .62], [gap, low]);   // out below, beside the words
        else P.push([p.r, p.t + p.h * .84], [gap, p.t + p.h * .9]);                                              // no room there: out of the side
        P.push([q.l + 90, Math.min(low, q.b - 90) - 12]);
        if (q.words + 50 < q.r) P.push([q.l + q.w * .62, q.b - 110], [qx, q.b], [qx - 30, q.end + (next ? 18 : -10)]);
        else P.push([q.l + 60, q.b - 60], [q.l - 22, q.b - 6], [gap, q.end - 10]);
        if (next) { const y = (q.end + d.t) / 2; if (q.words + 50 < q.r) P.push([q.l + q.w * .5, y + 8]); P.push([gap, Math.max(y + 24, next.t + next.h * .1)], [next.r - 80, next.t + next.h * .24], [next.l + next.w * .45, next.t + next.h * .42]); }
      });
    }
    const first = row.firstElementChild.getBoundingClientRect(), T = first.top - box.top, B = first.bottom - box.top, low = B + Math.min(52, (H - B) * .6), h = B - T, e = P.at(-1)[0], x1 = first.left + first.width * .38, D = W - x1;
    const on2 = (x, y) => P.push([x, down + y]);
    if (small) { on2(W - 14, 20); on2(W * .84, T - 78); on2(W * .56, T - 27); on2(first.left + first.width * .4, T + 34); }
    else { on2(e - (e - W * .42) * .22, T * .46); on2(W * .46, T - 52); on2(first.left + first.width * .8, T + 14); }
    on2(first.left + first.width * .3, T + h * .5); on2(x1, B - 4);
    (small ? [[.2, low], [.42, low - 4], [.55, B - 12], [.63, B - h * .3], [.7, B - 8], [.84, low]]
      : [[.07, low], [.17, B - 6], [.27, T + h * .5], [.37, T + 6], [.48, T - 74], [.59, T + 6], [.66, T + h * .5], [.74, B - 6], [.87, low]]).forEach(([x, y]) => on2(x1 + D * x, y));
    on2(W + 30, low - 10); on2(W + 130, low - 10);
    sew(P, small ? 7 : -1e4); top0 = P[0][1];

    const cut = Y.findIndex((y) => y >= down); join = S[cut];
    // Beside the steps the needle stays near one height on screen, but sideways stretches get their own share of the scroll so it never darts.
    U = S.slice(0, cut + 1).map((s, i) => .35 * (Y[i] - top0) + .65 * s * (Y[cut] - top0) / join); for (let i = 1; i < U.length; i++) U[i] = Math.max(U[i], U[i - 1] + .01);
    const into = S[Y.findIndex((y, i) => i > cut && y >= down + T)]; out = S[Y.findIndex((y, i) => i > cut && y >= down + B - 6)]; xOut = x1;
    held1 = join + (into - join) * .62;                        // how far it has come when the shelf locks to the screen
    slide = Math.max(0, row.scrollWidth - W); run = Math.max((total - held1) * .72, slide * 1.35);
    shelf.style.height = `${Math.round(H + run + 40)}px`;
    const A = document.createDocumentFragment(), C = document.createDocumentFragment();
    for (let s = 0; s + 12 < total; s += STEP) {
      const i = document.createElement('i'), [x, y] = point(s), [q, r] = point(s + 12), low = s >= join - 1; dots.push(i); (low ? C : A).append(i);
      i.style.transform = `translate(${((x + q) / 2 - 6 - (low ? 0 : o.left)).toFixed(2)}px,${((y + r) / 2 - .5 - (low ? down : 0)).toFixed(2)}px) rotate(${Math.atan2(r - y, q - x).toFixed(3)}rad)`;
    }
    sewnA.append(A); sewnB.append(C); shown = 0; s = goal(); wake();
  };

  /* scroll position -> distance along the thread */
  const goal = () => {
    const a = H * EYE - track.getBoundingClientRect().top;
    if (a <= down) return a <= top0 ? 0 : mix(S, find(U, a - top0));
    if (a <= down + H * EYE) return join + (held1 - join) * (a - down) / (H * EYE);
    return held1 + (total - held1) * clamp((a - down - H * EYE) / run, 0, 1);
  };

  /* ---- every frame ---- */
  let s = 0, last = 0, raf = 0, drag = null, nx = 0, ny = 0;
  const frame = (now) => {
    const dt = Math.min(.04, (now - last) / 1000 || .016); last = now;
    const to = goal(); s += (to - s) * (1 - Math.exp(-dt * 11)); if (Math.abs(to - s) < .05) s = to;
    const n = clamp(Math.ceil((s - 6) / STEP), 0, dots.length);
    while (shown < n) dots[shown++].style.opacity = 1; while (shown > n) dots[--shown].style.opacity = 0;
    row.style.transform = `translate3d(${(-slide * clamp((s - out) / ((total - out) * .9), 0, 1)).toFixed(2)}px,0,0)`;
    window.QCX.drift?.();
    // The eye sits on the thread and the point a needle's length further along it, so it only ever turns to where it is going.
    const [x, y] = point(s), [q, r] = point(Math.min(total, s + LONG)), lift = s < join ? track.getBoundingClientRect().top : pin.getBoundingClientRect().top - down;
    nx = x; ny = y + lift; const vis = s > 2 && s < total - LONG && ny > -LONG && ny < innerHeight + LONG;
    if (seen !== (seen = vis ? 'visible' : 'hidden')) { needle.style.visibility = seen; if (vis) needle.firstChild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, easing: 'cubic-bezier(.16,1,.3,1)' }); }
    if (vis) needle.style.transform = `translate3d(${nx.toFixed(2)}px,${ny.toFixed(2)}px,0) rotate(${(Math.atan2(r - y, q - x) * 180 / Math.PI - 90).toFixed(2)}deg)`;
    raf = s !== to ? requestAnimationFrame(frame) : 0;         // sleeps as soon as the needle has caught up
  };
  const wake = () => { if (!raf && on) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  /* ---- drag the needle or the cloth, or use the arrow keys: each one simply scrolls the page ---- */
  const near = (e) => { if (!on || s < out - 1) return false; const [x, y] = point(Math.min(total, s + LONG / 2)); return Math.hypot(e.clientX - x, e.clientY - y + down - pin.getBoundingClientRect().top) < 44; };
  const share = () => (total - out) / (total - held1) * run;    // the scroll between leaving the satin and the end
  pin.addEventListener('pointerdown', (e) => {
    if (!on || e.button) return; const cloth = row.contains(e.target); if (!(cloth ? s >= held1 : near(e))) return;
    drag = { id: e.pointerId, x: e.clientX, rate: cloth ? -share() * .9 / Math.max(slide, 1) : share() / (W - xOut) }; pin.setPointerCapture(e.pointerId); shelf.classList.add('held');
  });
  pin.addEventListener('pointermove', (e) => {
    if (!drag) { if (e.pointerType === 'mouse') pin.classList.toggle('near', !row.contains(e.target) && near(e)); return; }
    if (drag.id !== e.pointerId) return; scrollBy({ top: (e.clientX - drag.x) * drag.rate, behavior: 'instant' }); drag.x = e.clientX;
  });
  const drop = (e) => { if (drag?.id === e.pointerId) { drag = null; shelf.classList.remove('held'); } };
  pin.addEventListener('pointerup', drop); pin.addEventListener('pointercancel', drop);
  row.addEventListener('dragstart', (e) => e.preventDefault());
  row.addEventListener('keydown', (e) => {
    const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!way || !on) return; e.preventDefault();
    const start = shelf.getBoundingClientRect().top + scrollY + run - share(), step = share() * .9 / 4, k = Math.round((scrollY - start) / step) + way;
    scrollTo({ top: start + clamp(k, 0, 4) * step, behavior: 'smooth' });
  });

  let size = ''; const key = () => `${document.documentElement.clientWidth}/${innerHeight >= 480 ? pin.offsetHeight : 0}/${track.offsetHeight}`;
  const check = () => { if (key() !== size) { layout(); size = key(); } };
  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', check);
  new ResizeObserver(check).observe(track); document.fonts.ready.then(() => { size = ''; check(); });
})();
