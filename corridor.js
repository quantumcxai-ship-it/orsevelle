// Maison: a room of photographs that rush in, then drift forever.
import * as THREE from './vendor/three.module.min.js';
const $ = (s) => document.querySelector(s), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cor = $('#cor'), canvas = $('#cor-gl'), story = $('#story'), media = $('.media'), bar = $('.top');

/* words */
const drop = (root, from, wait) => {
  if (root.classList.contains('seen')) return; root.classList.add('seen');
  if (!calm) root.querySelectorAll('.w').forEach((w, i) => w.animate([{ transform: `translateY(${from})`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 900, delay: wait + i * 45, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both' }));
};
setTimeout(() => drop(cor, '-.45em', 0), 2500);

/* scroll: header colour, parallax, story headline */
const toned = [...document.querySelectorAll('[data-tone]')];
const onScroll = () => {
  const r = story.getBoundingClientRect(), vh = innerHeight;
  if (r.top < vh && r.bottom > 0 && !calm) media.style.transform = `translate3d(0,${((clamp((vh - r.top) / (vh + r.height), 0, 1) - .5) * -14).toFixed(2)}%,0)`;
  if (r.top < vh * .55) drop(story, '.5em', 0);
  let tone = 'dark'; for (const s of toned) if (s.getBoundingClientRect().top <= 36) tone = s.dataset.tone;
  document.body.classList.toggle('on-dark', tone === 'light');
  // Past the photograph the header takes the colour of the section under it, so text never runs through the menu.
  let under = ''; if (r.bottom <= 36 && tone !== 'light') for (const s of document.querySelectorAll('.maison > *')) { const q = s.getBoundingClientRect(); if (q.top <= 36 && q.bottom > 36) { under = 'transparent'; for (let e = s; e && /, 0\)$|transparent/.test(under); e = e.parentElement) under = getComputedStyle(e).backgroundColor; } }
  if (bar.style.backgroundColor !== under) bar.style.backgroundColor = under;
};
addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll();

/* the room */
const HALF_H = 6, FAR = 78, COUNT = Math.ceil((FAR + 5) / 2) + 2, ORDER = ['left', 'right', 'floor', 'left', 'right', 'ceil', 'left', 'right', 'floor', 'right', 'left', 'ceil'];
const rand = (a, b) => a + Math.random() * (b - a), expoOut = (x) => x >= 1 ? 1 : 1 - 2 ** (-6 * x);
const travel = (t) => t <= 1.1 ? 10 * t + 290 * 1.1 / (6 * Math.LN2) * (1 - 2 ** (-6 * t / 1.1)) : travel(1.1) + 10 * (t - 1.1);
const start = async () => {
  if (navigator.connection?.saveData) throw 0;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor('#EAE5DD', 1);
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#EAE5DD', 0, FAR);
  const cam = new THREE.PerspectiveCamera(45, 1, .1, 200); cam.position.z = 5;
  const sheet = await new THREE.TextureLoader().loadAsync(canvas.dataset.sheet);
  sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = renderer.capabilities.getMaxAnisotropy();
  // One texture and one material for everything: each photograph picks its cell with its own UVs.
  const mat = new THREE.MeshBasicMaterial({ map: sheet, side: THREE.DoubleSide });
  let halfW = 6, turn = 0, lastCell = -1;
  const photos = Array.from({ length: COUNT }, (_, e) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); m.position.z = -FAR - e * 2; scene.add(m); return { m, on: false }; });
  const size = () => {
    const w = innerWidth, h = cor.clientHeight, aspect = w / h;
    renderer.setSize(w, h, false); cam.aspect = aspect; cam.setViewOffset(w, h, 0, h * (aspect < 1 ? 0 : .072), w, h); cam.updateProjectionMatrix();
    halfW = HALF_H * Math.max(aspect, .55);
  };
  const lay = (f) => {                                         // put a photograph flat on its surface
    const { m, s, v, a, b } = f, wall = s === 'left' || s === 'right';
    m.rotation.set(0, 0, 0);
    if (wall) { m.rotation.y = s === 'left' ? Math.PI / 2 : -Math.PI / 2; m.position.x = s === 'left' ? -halfW : halfW; m.position.y = v * HALF_H; m.scale.set(a, b, 1); }
    else { m.rotation.x = s === 'floor' ? -Math.PI / 2 : Math.PI / 2; m.position.y = s === 'floor' ? -HALF_H : HALF_H; m.position.x = v * halfW; m.scale.set(b, a, 1); }
  };
  const spawn = (f) => {
    const z = f.m.position.z, first = turn++; f.on = false;
    for (let q = 0; q < ORDER.length && !f.on; q++) {
      const s = ORDER[(first + q) % 12], wall = s === 'left' || s === 'right', ext = wall ? HALF_H : halfW;
      for (let i = 0; i < 24; i++) {
        const k = 1 - i * .018; let b, r, v;
        if (wall) { const bn = rand(.42, .78) * k, lim = Math.max(0, 1 - bn / 2 - .05); b = bn * HALF_H; r = rand(.78, 1.35); v = rand(-lim, lim); }
        else { const bn = rand(.15, .26) * k; b = Math.max(bn * halfW, 1.4 * bn / .22); r = rand(1.1, 1.45); v = rand(-.62, .62); }
        const a = b * r;
        if (Math.abs(v) * ext + b / 2 > ext - .25) continue;
        if (photos.some((o) => o !== f && o.on && o.s === s && Math.abs(o.m.position.z - z) < (o.a + a) / 2 + .35 && Math.abs(o.v - v) * ext < (o.b + b) / 2 + .35)) continue;
        Object.assign(f, { on: true, s, v, a, b, r, wall }); break;
      }
    }
    f.m.visible = f.on; if (!f.on) return; lay(f);
    let cell; do cell = Math.floor(Math.random() * 16); while (cell === lastCell); lastCell = cell;
    const c = .25, inset = .004, span = c - 2 * inset, ar = f.wall ? f.r : 1 / f.r, uw = ar >= 1 ? span : span * ar, vh = ar >= 1 ? span / ar : span;
    const u0 = (cell % 4) * c + inset + (span - uw) / 2, v0 = 1 - (Math.floor(cell / 4) + 1) * c + inset + (span - vh) / 2, uv = f.m.geometry.attributes.uv;
    [[0, 1], [1, 1], [0, 0], [1, 0]].forEach(([x, y], i) => uv.setXY(i, u0 + x * uw, v0 + y * vh)); uv.needsUpdate = true;
  };
  size(); photos.forEach(spawn);
  addEventListener('resize', () => { size(); photos.forEach((f) => f.on && lay(f)); if (calm) renderer.render(scene, cam); });
  drop(cor, '-.45em', 120);
  if (calm) { photos.forEach((f) => { f.m.position.z += 70 + FAR - 70; }); renderer.render(scene, cam); return; }
  let t = 0, gone = 0, last = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (!last) last = now;
    const dt = (now - last) / 1000; last = now; t += t < 1.3 ? dt : Math.min(dt, .1);
    let step = travel(t) - gone; gone += step; if (t > 1.3) step = Math.min(step, 1);
    const hidden = scrollY >= innerHeight - 1; if (hidden) return;
    step += expoOut(clamp(scrollY / innerHeight, 0, 1)) * 40 * Math.min(dt, .05);
    let min = Infinity; for (const f of photos) { f.m.position.z += step; min = Math.min(min, f.m.position.z); }
    photos.filter((f) => f.m.position.z > 5).sort((a, b) => b.m.position.z - a.m.position.z).forEach((f) => { min -= 2; f.m.position.z = min; spawn(f); });
    renderer.render(scene, cam);
  };
  requestAnimationFrame(frame);
  window.__cor = photos;
};
start().catch((e) => { if (e) console.warn('Corridor shown as a still:', e.message || e); cor.classList.add('plain'); drop(cor, '-.45em', 0); });
