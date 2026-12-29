// Words in motion, run by Motion (the plain-website version of Framer Motion).
// Every block of text has its own way of arriving, so no two neighbours move alike.
// Text is only taken apart while it moves; the moment it lands, the original text is put back untouched.
import { animate, inView, spring } from './vendor/motion.min.js';
const { $, $$, calm } = window.QCX, root = document.documentElement;
const OUT = [.16, 1, .3, 1], T = (transform) => ({ transform }), mid = (i, n) => i - (n - 1) / 2;

/* ---- the moves. by: what the text is cut into. from: where piece i of n starts. order: which piece goes first ---- */
const centre = (i, n) => Math.abs(mid(i, n)), back = (i, n) => n - 1 - i, shuffle = (i, n) => (i * 7 + 3) % n;
const FX = {
  gather:  { by: 'c', from: (i, n) => T(`translateX(${(mid(i, n) * .32).toFixed(2)}em)`), order: centre, gap: 14, time: 1.1 },          // spread letters draw together
  hinge:   { by: 'c', from: () => T('perspective(400px) rotateX(-95deg)'), origin: '50% 100%', gap: 26, time: .9 },                     // letters stand up from the baseline
  type:    { by: 'c', from: () => ({}), gap: 24, time: .06 },                                                                       // typed out
  zip:     { by: 'l', from: (i) => T(`translateX(${i % 2 ? 44 : -44}px)`), gap: 90, time: 1 },                                          // lines close from both sides
  swing:   { by: 'w', from: () => T('translateY(70%) rotate(11deg)'), origin: '0 100%', gap: 60, bounce: .3, time: .95 },               // words swing up on a corner
  drop:    { by: 'w', from: () => T('translateY(-90%)'), gap: 55, bounce: .38, time: .85 },                                             // words fall and settle
  zoom:    { by: 'w', from: () => T('scale(1.5)'), gap: 55, time: .85 },                                                                // words come down onto the page
  wave:    { by: 'c', from: () => T('translateY(60%)'), order: centre, gap: 32, bounce: .25, time: .9 },                                // letters rise from the middle out
  lean:    { by: 'l', from: () => T('translateX(-46px) skewX(16deg)'), gap: 110, time: 1.05 },                                          // lines slide in leaning, then straighten
  fan:     { by: 'w', from: (i, n) => T(`translateX(${(mid(i, n) * -.5).toFixed(2)}em) scaleX(.55)`), order: centre, gap: 45, time: .9 }, // words open outwards
  fold:    { by: 'l', from: () => T('perspective(500px) rotateX(82deg)'), origin: '50% 0', gap: 120, time: 1.05 },                      // lines unfold downwards
  ink:     { by: 'w', from: () => ({}), gap: 45, time: .8 },                                                                        // words soak in
  scatter: { by: 'c', from: (i) => T(`translate(${(i * 5) % 3 - 1}em,${(i * 7) % 5 - 2 >= 0 ? .7 : -.7}em)`), order: shuffle, gap: 16, time: .95 }, // loose letters find their places
  zigzag:  { by: 'c', from: (i) => T(`translateY(${i % 2 ? 85 : -85}%)`), gap: 20, time: .85 },                                         // odd and even letters meet
  trail:   { by: 'w', from: () => T('translateX(52px)'), order: back, gap: 45, time: .95 },                                             // last word first, from the right
  tumble:  { by: 'w', from: () => T('perspective(500px) rotateY(88deg)'), origin: '0 50%', gap: 60, time: 1 },                          // words turn like pages
  stretch: { by: 'c', from: () => T('scaleY(0)'), origin: '50% 86%', gap: 26, time: .9 },                                               // letters grow out of the line
  sag:     { by: 'w', from: (i) => T(`translateY(-45%) rotate(${i % 2 ? 7 : -7}deg)`), gap: 60, bounce: .2, time: 1 },                   // words loosen, then hang straight
};

/* ---- taking text apart, and putting it back ---- */
const make = (tag, text) => { const e = document.createElement(tag); if (text) e.textContent = text; return e; };
const cut = (el, by) => {
  const nodes = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (t) => (t.data.trim() && !t.parentElement.closest('svg,.sr') ? 1 : 2) });
  while (walk.nextNode()) nodes.push(walk.currentNode);
  const big = by === 'c' && parseFloat(getComputedStyle(el).fontSize) > 26, words = [], letters = [], undo = [], range = document.createRange();
  nodes.forEach((t) => {
    const spots = big ? [...t.data].map((_, i) => { range.setStart(t, i); range.setEnd(t, i + 1); return range.getBoundingClientRect(); }) : null, box = make('t-x'); let at = 0;
    t.data.split(/(\s+)/).forEach((part) => {
      if (!part.trim()) { if (part) box.append(part); at += part.length; return; }
      const w = make('t-w', by === 'c' ? '' : part); words.push(w); box.append(w);
      if (by === 'c') [...part].forEach((ch, i) => {            // big letters keep their kerning, so nothing shifts when the text is put back
        const c = make('t-c', ch); letters.push(c); w.append(c);
        if (spots && i) { const k = spots[at + i].left - spots[at + i - 1].right; if (Math.abs(k) > .05 && Math.abs(k) < 20) c.style.marginLeft = `${k.toFixed(2)}px`; }
      });
      at += part.length;
    });
    undo.push([box, t]);
  });
  undo.forEach(([box, t]) => t.replaceWith(box));
  let groups = by === 'c' ? letters.map((c) => [c]) : words.map((w) => [w]);
  if (by === 'l') { const rows = new Map(); words.forEach((w) => { const y = Math.round(w.getBoundingClientRect().top / 6); rows.set(y, [...(rows.get(y) || []), w]); }); groups = [...rows.values()]; }
  return { groups, undo: () => undo.forEach(([box, t]) => { if (box.isConnected) box.replaceWith(t); }) };
};
const busy = new WeakMap();
const play = (el, name, wait = 0) => {
  busy.get(el)?.(); el.style.opacity = '';
  let fx = FX[name]; const size = el.textContent.trim().length; if (!size) return;
  if (fx.by === 'c' && size > 60) fx = { ...fx, by: 'w' };      // long copy moves by the word
  el.classList.add('tx-on');
  const { groups, undo } = cut(el, fx.by), n = groups.length, gap = Math.min(fx.gap, 620 / n), order = fx.order || ((i) => i); if (!n) { el.classList.remove('tx-on'); return undo(); }
  const runs = groups.flatMap((g, i) => {
    const from = fx.from(i, n), frames = { opacity: [0, 1] }; if (from.transform) frames.transform = [from.transform, 'none'];
    const at = (wait + order(i, n) * gap) / 1000, how = fx.bounce ? { type: spring, bounce: fx.bounce, duration: fx.time } : { duration: fx.time, ease: OUT };
    if (fx.origin) g.forEach((p) => { p.style.transformOrigin = fx.origin; });
    return g.map((p) => animate(p, frames, { ...how, delay: at, opacity: { duration: Math.min(.45, fx.time), ease: 'linear', delay: at } }));
  });
  let over = false; const end = () => { if (over) return; over = true; busy.delete(el); runs.forEach((r) => r.cancel()); undo(); el.classList.remove('tx-on'); };
  busy.set(el, end); Promise.all(runs.map((r) => r.finished)).then(end, end);
};

/* ---- when: the first time a block comes into view ---- */
// On a slow connection this file can arrive after the words are already being read. Then whatever is on screen stays put.
let late = false; const inSight = (el) => { const b = el.getBoundingClientRect(); return b.top < innerHeight && b.bottom > 0 && b.width > 0; };
const hide = (el) => { el.style.opacity = 0; };
const show = (trigger, ...parts) => {
  const own = parts.filter(([el]) => el); if (!trigger || !own.length || (late && inSight(trigger))) return;
  own.forEach(([el]) => hide(el)); inView(trigger, () => own.forEach(([el, fx, wait]) => play(el, fx, wait)), { margin: '0px 0px -8% 0px' });
};
const each = (q, moves, wait = 0) => $$(q).forEach((el, i) => show(el, [el, moves[i % moves.length], wait]));
const now = (...parts) => { if (!late) parts.forEach(([el, fx, wait]) => { if (el) play(el, fx, wait); }); };
const turned = (els, attr, on, go) => els.forEach((el, i) => new MutationObserver(() => { const is = on(el); if (is && !el.was) go(el, i); el.was = is; }).observe(el, { attributes: true, attributeFilter: [attr] }));

if (!calm.matches) Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]).then(() => {
  const seenAt = performance.getEntriesByType('paint')[0]?.startTime; late = seenAt !== undefined && performance.now() - seenAt > 1900;
  root.classList.add('tx');

  /* header: arrives once a visit, then answers the pointer */
  let met = true; try { met = sessionStorage.getItem('qcx-top'); sessionStorage.setItem('qcx-top', '1'); } catch {}
  if (!met && !document.body.matches('.home')) now([$('.top .brand'), 'gather', 0], [$('.concept'), 'type', 250], ...$$('.top-nav a').map((a, i) => [a, ['zigzag', 'stretch', 'drop'][i], 200 + i * 130]));
  if (matchMedia('(hover:hover)').matches) {
    const answer = ['zigzag', 'stretch', 'wave', 'hinge', 'scatter', 'gather'];
    $$('.brand,.top-nav a,.or-cols a,.lb-more .ln>span,.ix-foot nav a').forEach((a, i) => (a.closest('a') || a).addEventListener('pointerenter', () => { if (!busy.has(a)) play(a, answer[i % answer.length]); }));
  }

  /* collections: three captions in the gallery, then the grid */
  turned($$('.ll-cap'), 'class', (e) => e.classList.contains('on'), (e, i) => now([$('h2', e), ['gather', 'stretch', 'swing'][i], 120], [$('p', e), ['ink', 'zip', 'fold'][i], 420]));
  now([$('.ll-tools a'), 'zigzag', 500], [$('.ll-tools button'), 'hinge', 700], [$('.ll-hint'), 'wave', 900]);
  each('.long h2', ['hinge']);
  $$('.lineup a').forEach((a, i) => show(a, [$('strong', a), ['gather', 'zigzag', 'stretch', 'scatter', 'wave', 'drop'][i], 380], [$(':scope>span:last-child', a), ['fold', 'trail', 'zip', 'ink', 'lean', 'fan'][i], 560]));

  /* a collection: its name and line, the tag, the garment cards */
  const NAME = ['gather', 'stretch', 'hinge', 'zigzag', 'wave', 'scatter'], LINE = ['zip', 'ink', 'fold', 'trail', 'lean', 'fan'];
  const intros = $$('.rw-intro'), introduce = (e, i) => now([$('.rw-name', e), NAME[i], 0], [$('p:last-child', e), LINE[i], 180]);
  intros.forEach((e, i) => { e.was = !e.hasAttribute('aria-hidden'); if (e.was) introduce(e, i); });
  turned(intros, 'aria-hidden', (e) => !e.hasAttribute('aria-hidden'), introduce);
  now(...$$('.rw-tabs a').map((a, i) => [a, ['drop', 'zigzag', 'hinge', 'gather', 'stretch', 'scatter'][i], i * 60]), [$('.rw-look>span'), 'type', 500], [$('.rw-read'), 'trail', 620]);
  $$('.rail .card:not([data-far]) .meta').forEach((m, i) => now([$('h3', m), ['swing', 'tumble'][i], 350 + i * 120], [$('p', m), ['lean', 'zip'][i], 480 + i * 120]));

  /* maison */
  show($('.s-index'), [$('.s-index'), 'zip', 0]); show($('.s-tag'), [$('.s-tag'), 'type', 250]); show($('.s-btn'), [$('.s-btn'), 'trail', 300]);
  show($('.s-card'), [$('.s-card>span'), 'fold', 300]); show($('.s-scroll'), [$('.s-scroll'), 'wave', 200]);
  each('.maison-lead p', ['lean']); each('.making>h2', ['swing']); each('.cloths h2', ['stretch']);
  $$('.making li').forEach((li, i) => { const h = $('h3', li), p = $('p', li); show(h, [h, ['gather', 'sag', 'zigzag', 'drop'][i], 60]); show(p, [p, ['fold', 'trail', 'fan', 'zip'][i], 160]); });
  $$('.cloths li').forEach((li, i) => { const h = $('h3', li), p = $('p', li); show(h, [h, ['wave', 'tumble', 'scatter', 'hinge', 'gather'][i], 200 + i * 60]); show(p, [p, ['ink', 'zip', 'lean', 'sag', 'fold'][i], 320 + i * 60]); });

  /* the rain glass and the footer, which is also the inquiry page */
  const or = $('.or'), ask = or?.matches('.or-ask');
  if (or) {
    const on = $('.or-text', or), foot = $('.or-foot', or), d = ask ? 250 : 0;
    show(on, [$(ask ? 'h1 span' : 'h2 span', or), ask ? 'gather' : 'scatter', 60], [$('.or-note', or), ask ? 'fold' : 'ink', 300 + d], [$('.step:not([hidden]) label', or), 'type', 520 + d], [$('.or-hint', or), 'trail', 800 + d], [$('#step-n'), 'zigzag', 700 + d]);
    show(foot, ...$$('.or-cols>div', foot).flatMap((c, i) => [[$('h3', c), ['drop', 'stretch', 'type'][i], d + i * 110], ...$$('li a', c).map((a, k) => [a, ['zigzag', 'trail', 'gather', 'swing', 'hinge', 'lean'][(k + i * 3) % 6], d + 140 + i * 110 + k * 55]), [$(':scope>p', c), 'zip', d + 360]]),
      ...$$('.or-still p span', foot).map((s, i) => [s, ['wave', 'tumble'][i], d + 420 + i * 120]));
    document.addEventListener('qcx:step', (e) => play($('label', e.detail.step), ['hinge', 'gather', 'wave'][$$('.step').indexOf(e.detail.step) % 3], 120));
  }

  /* credits */
  if ($('.plain')) { now([$('.plain>h1'), 'stretch', 0]); each('.plain>p', ['zip', 'ink', 'fold', 'trail', 'lean'], 120); $$('.plain li').forEach((li, i) => { const [a, b] = li.children, m = ['gather', 'drop', 'zigzag', 'trail', 'hinge', 'swing', 'type', 'lean', 'wave', 'tumble']; show(li, [a, m[i % 10], 0], [b, m[(i + 3) % 10], 120]); }); }

  /* panels: played each time one opens */
  const opened = (id, go) => { const d = $(id); if (d) turned([d], 'open', (e) => e.open, go); };
  opened('#index', (d) => {
    now([$('h2', d), 'gather', 350], [$('.ix-foot p', d), 'ink', 900], ...$$('.ix-foot nav a', d).map((a, i) => [a, ['drop', 'zigzag', 'trail', 'hinge', 'wave'][i % 5], 700 + i * 70]));
    $$('.ix-cards li', d).forEach((li, i) => now([$('.ix-n', li), ['drop', 'swing', 'zoom', 'tumble', 'stretch', 'zigzag'][i], 450 + i * 70], [$('.ix-t', li), ['zip', 'trail', 'fold', 'lean', 'ink', 'fan'][i], 560 + i * 70]));
  });
  opened('#search', (d) => { now([$('h2', d), 'type', 350], [$('#find-count'), 'fan', 600]); });
  opened('#quick', (d) => now([$('#qv-head'), 'type', 350], [$('#qv-name'), 'swing', 420], [$('#qv-made'), 'zip', 520], [$('#qv-text'), 'fold', 640]));
  opened('#notes', (d) => now([$('.bar p', d), 'type', 350]));
  $$('.notes article').forEach((a, k) => {
    show($('h2', a), [$('h2', a), NAME[(k + 1) % 6], 320], [$('.lead', a), LINE[(k + 2) % 6], 480]);
    const m = ['zigzag', 'lean', 'drop', 'zip', 'gather', 'fold', 'swing', 'trail', 'tumble'];
    $$('dl>div', a).forEach((e, i) => show(e, [$('dt', e), m[(i + k) % 9], 60], [$('dd', e), m[(i + k + 1) % 9], 160]));
    $$('h3', a).forEach((h, i) => show(h, [h, ['stretch', 'scatter', 'hinge'][i % 3], 60])); $$(':scope>p:not(.lead)', a).forEach((p, i) => show(p, [p, ['ink', 'trail', 'fold'][i % 3], 60]));
  });
  late = false;                                               // everything from here on is a fresh arrival
});
