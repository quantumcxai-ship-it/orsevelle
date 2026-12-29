// Shared by every page: panels, search, the rain-glass section and the inquiry form.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const load = (img) => {
    if (img.dataset.srcset) { img.srcset = img.dataset.srcset; delete img.dataset.srcset; }
    if (img.dataset.src) { img.src = img.dataset.src; delete img.dataset.src; }
  };

  /* panels: every one is a native dialog that slides in and out */
  const open = (d) => {
    if (d.open) return;
    $$('img[data-src]', d).forEach(load);
    d.classList.remove('bye'); d.showModal(); d.scrollTop = 0;
    document.documentElement.style.overflow = 'hidden';
    if (d.id === 'search') $('input', d).focus();
  };
  const close = (d) => new Promise((done) => {
    if (!d.open) return done();
    const end = () => { d.classList.remove('bye'); d.close(); done(); };
    if (calm.matches) return end();
    d.classList.add('bye');
    const t = setTimeout(end, 800);
    d.addEventListener('animationend', (e) => { if (e.target === d && !e.pseudoElement) { clearTimeout(t); end(); } }, { once: true });
  });
  window.QCX = { $, $$, calm, load, open, close, mod: (n, m) => ((n % m) + m) % m, clamp: (x, a, b) => Math.min(b, Math.max(a, x)) };
  document.addEventListener('click', (e) => {
    const o = e.target.closest('[data-open]');
    if (o) open(document.getElementById(o.dataset.open));
    else if (e.target.closest('[data-close]')) close(e.target.closest('dialog'));
    else if (e.target.matches('dialog')) {           // a click on the scrim lands on the dialog itself
      const r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY > r.bottom) close(e.target);
    }
  });
  $$('dialog').forEach((d) => {
    d.addEventListener('cancel', (e) => { e.preventDefault(); close(d); });
    d.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
  });
  $$('.ix-cards li').forEach((li, i) => li.style.setProperty('--i', i));

  /* search */
  const items = $$('#find-grid li'), count = $('#find-count'), all = count.textContent;
  items.forEach((li, i) => li.style.setProperty('--i', i));
  // Escape in a search field would only clear it; here it closes the panel, as it does everywhere else.
  $('#q').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); close($('#search')); } });
  $('#q').addEventListener('input', (e) => {
    const raw = e.target.value.trim(), w = raw.toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    items.forEach((li) => { li.hidden = !w.every((x) => li.dataset.text.includes(x)); if (!li.hidden) n++; });
    count.textContent = !w.length ? all : n ? `${n} ${n === 1 ? 'piece' : 'pieces'} matching “${raw}”` : `Nothing matches “${raw}”. Try silk, velvet, collar or train.`;
  });

  /* rain on the glass: loaded only when near, and paused when out of sight */
  const v = $('.or-photo video');
  if (v && !calm.matches && !navigator.connection?.saveData) {
    v.addEventListener('playing', () => v.classList.add('on'));
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { if (v.dataset.src) { v.src = v.dataset.src; delete v.dataset.src; } v.play().catch(() => {}); } else v.pause();
    }, { rootMargin: '40%' }).observe(v);
  }

  /* the form */
  const KEY = 'qcx-email', tell = (n, detail) => document.dispatchEvent(new CustomEvent(`qcx:${n}`, { detail }));
  const goodEmail = (s) => !s ? 'Please add your email.' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) ? '' : 'That email looks incomplete. Check the part after the @.';
  const say = (f, m) => {
    if (m) tell('wrong', f.closest('.step'));
    m ? f.setAttribute('aria-invalid', 'true') : f.removeAttribute('aria-invalid');
    document.getElementById(f.getAttribute('aria-describedby')).textContent = m; return !m;
  };
  const start = $('[data-start]');
  start?.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = $('input', start), s = f.value.trim();
    if (!say(f, goodEmail(s))) { f.focus(); return; }
    try { sessionStorage.setItem(KEY, s); } catch {}
    location.href = start.action;
  });
  const form = $('#inquiry');
  if (!form) return;
  try { const s = sessionStorage.getItem(KEY); if (s) { form.elements.email.value = s; sessionStorage.removeItem(KEY); } } catch {}
  const rules = {
    name: (s) => s ? '' : 'Please add your name.',
    email: goodEmail,
    message: (s) => s.length > 9 ? '' : 'Please write a sentence or two.',
  };
  const names = Object.keys(rules), steps = $$('.step', form), go = $('.or-go', form), status = $('#form-status');
  const check = (k) => say(form.elements[k], rules[k](form.elements[k].value.trim()));
  let at = 0;
  const show = (i, focus = true) => {
    const dir = i < at ? -1 : 1; at = i; steps.forEach((s, k) => { s.hidden = k !== i; });
    $('#step-n').textContent = `${i + 1} of ${steps.length}`; $('#step-back').hidden = !i;
    go.setAttribute('aria-label', i < steps.length - 1 ? 'Next' : 'Send note');
    if (focus) { form.elements[names[i]].focus(); tell('step', { step: steps[i], dir }); }
  };
  $('#steps').hidden = false; show(0, false);
  $('#step-back').addEventListener('click', () => show(at - 1));
  names.forEach((k) => form.elements[k].addEventListener('input', (e) => { if (e.target.hasAttribute('aria-invalid') && !rules[k](e.target.value.trim())) check(k); }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!check(names[at])) { form.elements[names[at]].focus(); return; }
    if (at < steps.length - 1) { show(at + 1); return; }
    const bad = names.findIndex((k) => !check(k));
    if (bad > -1) { show(bad); return; }
    const first = form.elements.name.value.trim().split(/\s+/)[0], url = form.dataset.endpoint;
    const done = (m) => { steps.forEach((s) => { s.hidden = true; }); go.hidden = $('#steps').hidden = true; status.textContent = m; status.focus(); tell('done', status); };
    if (!url) return done(`Thank you, ${first}. Your note is complete. This is a concept site, so it was not sent to anyone.`);
    go.disabled = true;
    try {
      const r = await fetch(url, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      if (!r.ok) throw r;
      done(`Thank you, ${first}. Your note has been sent.`);
    } catch { status.textContent = 'Your note could not be sent. Nothing you wrote is lost, so please try again in a moment.'; }
    go.disabled = false;
  });
})();
