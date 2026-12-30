// The Orsevelle Archive: a scroll-driven walk through a curved gallery (three.js).
// If anything here fails, the page falls back to the plain grid below it.
import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;
const section = $('#ll'), pin = $('#ll-pin'), canvas = $('#ll-gl');
const base = new URL('.', import.meta.url).href;
const PROJECTS = JSON.parse($('#ll-data').textContent);
const N = PROJECTS.length;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V3 = THREE.Vector3;

/* ---------- helpers ---------- */
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp((p - a) / (b - a));
const eIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const eSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
const Y = new V3(0, 1, 0);

/* ---------- scroll track: 60% walk, 40% projects ---------- */
const T = { gate: 0.02, desc: 0.30, dive: 0.42, tilt: 0.55, lift: 0.60 };
const WALK_VH = 1080, STEP_VH = 80;
const trackVh = calm ? N * 60 : WALK_VH + N * STEP_VH;
section.style.height = `${trackVh + 100}vh`;
let W = 1, H = 1, trackPx = 1, trackTop = 0;
const pOf = (y) => {
  const f = clamp((y - trackTop) / trackPx);
  if (calm) return 0.6 + f * 0.4 * 0.999;
  const vh = f * trackVh;
  return vh < WALK_VH ? (vh / WALK_VH) * 0.6 : 0.6 + ((vh - WALK_VH) / (N * STEP_VH)) * 0.4;
};
const yOf = (p) => {
  if (calm) return trackTop + clamp((p - 0.6) / 0.4) * trackPx;
  const vh = p < 0.6 ? (p / 0.6) * WALK_VH : WALK_VH + ((p - 0.6) / 0.4) * N * STEP_VH;
  return trackTop + (vh / trackVh) * trackPx;
};
const projP = (i) => 0.6 + ((i + 0.5) / N) * 0.4;

const lenis = !calm && window.Lenis
  ? new window.Lenis({ lerp: 0.075, wheelMultiplier: 0.85, smoothWheel: true, syncTouch: true, syncTouchLerp: 0.08, autoRaf: false })
  : null;
const scrollToP = (p) => {
  if (lenis) lenis.scrollTo(yOf(p), { duration: 2.2, easing: eIO });
  else scrollTo(0, yOf(p));
};
// Lenis must not move the page behind an open overlay.
$$('dialog').forEach((d) => new MutationObserver(() => (d.open ? lenis?.stop() : lenis?.start())).observe(d, { attributes: true, attributeFilter: ['open'] }));

/* ---------- renderer ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor('#0B0A0A', 1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, 1, 0.05, 200);
const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
// Photographs are decoded off the main thread, so one arriving mid-walk does not hold the walk up.
const photo = async (name, t) => {
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.flipY = false;
  const r = await fetch(`${base}img/${name}.webp`);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  t.image = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  await nextFrame();
  t.needsUpdate = true; renderer.initTexture(t);
  return t;
};

/* ---------- wall path: curvature integrated along its length ---------- */
const CARD_H = 1.2, ROW_GAP = 0.17, COL_GAP = 0.18, RCARD = 26;
const CARD_W0 = CARD_H * 1.6, STEP_A = CARD_W0 + COL_GAP;
const S1 = 46, S_TURN = 6, R_LONG = 32, R_ROOM = 10, S_ARC = R_ROOM * 1.95, S_OUT = 8, S_STRAIGHT = 30;
const S_END = S1 + S_TURN + S_ARC + S_OUT + S_STRAIGHT, S_BEGIN = -6, ds = 0.05;
const kAt = (s) => {
  if (s < S1) return 1 / R_LONG;
  if (s < S1 + S_TURN) return lerp(1 / R_LONG, 1 / R_ROOM, eSine((s - S1) / S_TURN));
  if (s < S1 + S_TURN + S_ARC) return 1 / R_ROOM;
  if (s < S1 + S_TURN + S_ARC + S_OUT) return lerp(1 / R_ROOM, 0, eSine((s - S1 - S_TURN - S_ARC) / S_OUT));
  return 0;
};
const path = [];
{
  let x = 0, z = 0, h = 0;
  const steps = Math.round((S_END + 0.5) / ds);
  for (let i = 0; i <= steps; i++) { path.push({ x, z, h }); h += kAt(i * ds) * ds; x += Math.cos(h) * ds; z += Math.sin(h) * ds; }
  x = 0; z = 0; h = 0;
  for (let i = 0; i < Math.round(-S_BEGIN / ds); i++) { x -= Math.cos(h) * ds; z -= Math.sin(h) * ds; h -= kAt(0) * ds; path.unshift({ x, z, h }); }
}
const wallAt = (s) => {
  const q = path[clamp(Math.round((s - S_BEGIN) / ds), 0, path.length - 1)];
  const c = Math.cos(q.h), n = Math.sin(q.h);
  return { P: new V3(q.x, 0, q.z), T: new V3(c, 0, n), O: new V3(n, 0, -c) };
};
const pathAt = (s, y, d) => { const w = wallAt(s); return w.P.addScaledVector(w.O, -d).setY(y); };

/* ---------- card rows round the half tube ---------- */
const RT = 3.3, PHI0 = (-74 * Math.PI) / 180, PHI1 = (108 * Math.PI) / 180;
const PHI_STEP = (CARD_H + ROW_GAP) / RT;
const ROWS = Math.floor((PHI1 - PHI0) / PHI_STEP) - 1;
const rows = [];
let total = 0;
for (let k = 0; k < ROWS; k++) {
  const phi = PHI0 + (k + 0.5) * PHI_STEP, inset = RT * (1 - Math.cos(phi)), S = [], L = [];
  let len = 0, last = null;
  for (let s = S_BEGIN; s <= S_END + 1e-6; s += ds) {
    const w = wallAt(s), p = w.P.addScaledVector(w.O, -inset);
    if (last) len += p.distanceTo(last);
    last = p; S.push(s); L.push(len);
  }
  const n = Math.floor(len / STEP_A);
  rows.push({ phi, S, L, n, start: total }); total += n;
}
const sOnRow = (r, len) => {
  let a = 0, b = r.L.length - 1;
  while (a < b) { const m = (a + b) >> 1; if (r.L[m] < len) a = m + 1; else b = m; }
  return r.S[a];
};
const tmp = { x: new V3(), up: new V3(), n: new V3(), s: new V3() };
const placeCard = (r, len, scale, out) => {
  const w = wallAt(sOnRow(r, len)), c = Math.cos(r.phi), s = Math.sin(r.phi);
  tmp.n.copy(w.O).multiplyScalar(c).addScaledVector(Y, s);
  tmp.up.copy(w.O).multiplyScalar(-s).addScaledVector(Y, c);
  tmp.x.crossVectors(tmp.up, tmp.n);
  const centre = w.P.addScaledVector(w.O, -RT).setY(RT).addScaledVector(tmp.n, RT - RCARD);
  return out.makeBasis(tmp.x, tmp.up, tmp.n).scale(tmp.s.setScalar(scale)).setPosition(centre);
};

const accent = new THREE.Color('#C9C4BE'), accentTarget = accent.clone();
const COLS = 6, POOL = N * COLS;
const TH = CARD_W0 / RCARD;
const cardGeo = new THREE.CylinderGeometry(RCARD, RCARD, CARD_H, 8, 1, true, -TH / 2, TH);
const cardPick = new Int16Array(total);
{
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rect = new Float32Array(total * 4), id = new Float32Array(total);
  let last = -1;
  for (let i = 0; i < total; i++) {
    let k; do k = Math.floor(rnd() * POOL); while (k === last);
    last = k; cardPick[i] = k; id[i] = i;
    rect.set([((k % COLS) + 0.004) / COLS, (Math.floor(k / COLS) + 0.004) / N, 0.992 / COLS, 0.992 / N], i * 4);
    rnd();
  }
  cardGeo.setAttribute('aRect', new THREE.InstancedBufferAttribute(rect, 4));
  cardGeo.setAttribute('aId', new THREE.InstancedBufferAttribute(id, 1));
}
const RBOX = 'float rbox(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}';
const cardMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: { uMap: { value: null }, uHover: { value: -1 }, uAccent: { value: accent }, uFloor: { value: new THREE.Color('#E2DDD5') }, uRoom: { value: 0 } },
  vertexShader: `attribute vec4 aRect;attribute float aId;varying vec2 vUv;varying vec4 vRect;varying float vId;varying float vY;
    void main(){vUv=uv;vRect=aRect;vId=aId;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vY=w.y;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `uniform sampler2D uMap;uniform float uHover;uniform vec3 uAccent;uniform vec3 uFloor;uniform float uRoom;
    varying vec2 vUv;varying vec4 vRect;varying float vId;varying float vY;${RBOX}
    void main(){
      vec2 uv=vec2(1.-vUv.x,vUv.y);
      float d=rbox((uv-.5)*vec2(1.6,1.),vec2(.8,.5),.035);
      if(d>0.)discard;
      vec3 c=texture2D(uMap,vec2(vRect.x+uv.x*vRect.z,1.-(vRect.y+(1.-uv.y)*vRect.w))).rgb;
      float near=exp(-max(vY,0.)/7.);
      c*=.9+.25*near;c+=uFloor*.05*near;
      c*=mix(1.,.5-.12*smoothstep(2.5,6.5,vY),uRoom);
      c=mix(c,c*.55,smoothstep(-.012,0.,d));
      if(abs(vId-uHover)<.5)c=mix(c,uAccent*1.15,smoothstep(-.03,-.018,d));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
});
const cards = new THREE.InstancedMesh(cardGeo, cardMat, total);
cards.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
cards.frustumCulled = false;
scene.add(cards);

let slide = 0, projStep = 0, liftIdx = -1, liftT = 0, wallKey = '';
const mat = new THREE.Matrix4();
function placeWall() {
  const key = `${Math.round(slide * 1000)}:${liftIdx}:${liftT > 0.001}`;
  if (key === wallKey) return;
  wallKey = key;
  for (const r of rows) {
    const loop = r.n * STEP_A;
    for (let j = 0; j < r.n; j++) {
      const i = r.start + j, len = ((((j + 0.5) * STEP_A + slide) % loop) + loop) % loop;
      cards.setMatrixAt(i, placeCard(r, len, i === liftIdx && liftT > 0.001 ? 0 : 1, mat));
    }
  }
  cards.instanceMatrix.needsUpdate = true;
  cards.boundingSphere = null;
}

/* ---------- the figure's place, floor and shadow ---------- */
const S_DESC = S1 - 3, S_MAN = S1 + S_TURN + R_ROOM * 0.95;
const MAN_AT = pathAt(S_MAN, 0, 4.2);
const ROOM_L = (() => { const w = wallAt(S_MAN); return w.T.multiplyScalar(Math.cos(0.95)).addScaledVector(w.O, Math.sin(0.95)).normalize(); })();
const RIGHT = new V3().crossVectors(ROOM_L, Y).normalize();
const MAN_YAW = Math.atan2(-ROOM_L.x, -ROOM_L.z);
const START = MAN_AT.clone().addScaledVector(ROOM_L, -0.8);

const floorMat = new THREE.ShaderMaterial({
  transparent: true,
  uniforms: { uGlowC: { value: new THREE.Vector2(MAN_AT.x, -MAN_AT.z) }, uA: { value: new THREE.Color('#EDE9E3') }, uB: { value: new THREE.Color('#77716A') }, uGlow: { value: 1 }, uRoom: { value: 0 }, uMan: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform vec2 uGlowC;uniform vec2 uMan;uniform vec3 uA;uniform vec3 uB;uniform float uGlow;uniform float uRoom;varying vec2 vP;
    void main(){
      float d=length(vP-uGlowC)/5.;
      vec3 c=mix(uA,uB,smoothstep(.05,1.,d));
      c*=max(1.08-.42*d*d,0.)*uGlow;
      float m=length(vP-uMan)/2.6;
      c=mix(c,c*(.16+.95*exp(-m*m)),uRoom);
      gl_FragColor=vec4(c,1.-smoothstep(.9,2.4,d));
      #include <colorspace_fragment>
    }`,
});
const floor = new THREE.Mesh(new THREE.CircleGeometry(160, 200), floorMat);
floor.rotation.x = -Math.PI / 2; floor.position.y = 0.002;
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 vUv;void main(){float a=smoothstep(1.,0.,length((vUv-.5)*2.));gl_FragColor=vec4(.08,.05,.03,a*.55);}',
}));
shadow.rotation.set(-Math.PI / 2, 0, 0.35); shadow.scale.set(0.9, 2.2, 1); shadow.visible = false;
scene.add(floor, shadow);

/* ---------- the figure ---------- */
const man = new THREE.Group();
scene.add(man, new THREE.HemisphereLight(0xf9f6f3, 0x1a1918, 0.9));
const sun = new THREE.DirectionalLight(0xf2ede6, 1.5);
sun.position.copy(MAN_AT).add(new V3(2.5, 5, 3)); sun.target.position.copy(MAN_AT);
scene.add(sun, sun.target);
let rig = null;
const loadFigure = () => new GLTFLoader().loadAsync(`${base}models/figure.glb`).then(async (g) => {
  const root = g.scene;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), s = 1.8 / (box.max.y - box.min.y);
  const holder = new THREE.Group();
  holder.rotation.y = Math.PI; holder.scale.setScalar(s); holder.position.y = -box.min.y * s;
  holder.add(root);
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false; o.renderOrder = 20;
    o.material.transparent = true; o.material.depthWrite = true;
    o.material.onBeforeCompile = (sh) => {
      sh.uniforms.uRimC = { value: accent };
      sh.fragmentShader = `uniform vec3 uRimC;\n${sh.fragmentShader}`.replace('#include <dithering_fragment>', `#include <dithering_fragment>
        float fr=pow(1.-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.),4.);gl_FragColor.rgb+=uRimC*fr*.55;`);
    };
  });
  // Made ready off to the side, so the figure joining the room does not hold up a walk already under way.
  await renderer.compileAsync(holder, camera, scene);
  const maps = new Set(); root.traverse((o) => { if (o.isMesh && o.material.map) maps.add(o.material.map); });
  for (const m of maps) { await nextFrame(); renderer.initTexture(m); }
  await nextFrame();
  man.add(holder);
  const mixer = new THREE.AnimationMixer(root);
  const clip = (n) => mixer.clipAction(THREE.AnimationClip.findByName(g.animations, n));
  const walk = clip('walk'), idle = clip('idle');
  walk.play(); walk.timeScale = 0; idle.play();
  rig = { mixer, walk, idle, dur: walk.getClip().duration };
  shadow.visible = true;
}).catch((e) => console.warn('The figure did not load', e));
function moveFigure(w, dt) {
  const step = clamp(w / 0.8), turn = eSine(seg(w, 0.55, 1));
  man.position.lerpVectors(START, MAN_AT, eSine(step));
  man.rotation.y = MAN_YAW + 0.32 * turn - 0.1;
  shadow.position.set(man.position.x + 0.25, 0.006, man.position.z + 0.55);
  floorMat.uniforms.uMan.value.set(man.position.x, -man.position.z);
  if (!rig) return;
  const ww = step > 0 && step < 1 ? Math.min(1, Math.sin(step * Math.PI) * 2.2) : 0;
  rig.walk.time = Math.min(step, 0.9999) * rig.dur;
  rig.walk.setEffectiveWeight(ww); rig.idle.setEffectiveWeight(1 - ww);
  rig.mixer.update(dt);
}

/* ---------- the floating card ---------- */
const stills = [], shown = [];
const still = (i) => (stills[i] ||= (() => {
  const t = new THREE.Texture();
  photo(`${PROJECTS[i].id}-still`, t).catch((e) => console.warn('A photograph did not load', e));
  return t;
})());
// Each still eases in by 4% over nine seconds while it is on show.
const setRect = (v, i, now) => {
  const z = calm || !shown[i] ? 1 : 1 + 0.04 * eSine(Math.min(1, (now - shown[i]) / 9000)), w = 1 / z;
  return v.set((1 - w) * 0.3, (1 - w) / 2, w, w);
};
const plainVert = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const floatMat = new THREE.ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false,
  uniforms: { uA: { value: null }, uB: { value: null }, uRA: { value: new THREE.Vector4(0, 0, 1, 1) }, uRB: { value: new THREE.Vector4(0, 0, 1, 1) }, uWipe: { value: 1 }, uAccent: { value: accent }, uOp: { value: 0 } },
  vertexShader: plainVert,
  fragmentShader: `uniform sampler2D uA;uniform sampler2D uB;uniform vec4 uRA;uniform vec4 uRB;uniform float uWipe;uniform vec3 uAccent;uniform float uOp;varying vec2 vUv;${RBOX}
    vec3 page(sampler2D t,vec4 r,vec2 u){return texture2D(t,vec2(r.x+u.x*r.z,1.-(r.y+(1.-u.y)*r.w))).rgb;}
    void main(){
      float d=rbox((vUv-.5)*vec2(1.6,1.),vec2(.8,.5),.018);
      if(d>0.)discard;
      float strip=min(floor(vUv.x*10.),9.);
      float s=clamp(uWipe*1.6-strip/9.*.6,0.,1.);
      vec3 c=mix(page(uA,uRA,vUv),page(uB,uRB,vUv),step(1.-vUv.y,s));
      float trans=step(.001,s)*step(s,.999);
      c=mix(c,vec3(.97,.95,.92),smoothstep(.86,.9,fract(vUv.x*10.))*trans*.85);
      c=mix(c,vec3(1.),trans*(1.-smoothstep(0.,.02,abs((1.-vUv.y)-s)))*.7);
      c=mix(c,uAccent*1.2,smoothstep(-.012,-.006,d));
      gl_FragColor=vec4(c,uOp);
      #include <colorspace_fragment>
    }`,
});
const floatCard = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), floatMat);
floatCard.renderOrder = 10; floatCard.visible = false; floatCard.frustumCulled = false;
const glowMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uC: { value: accent }, uOp: { value: 0 } },
  vertexShader: plainVert,
  fragmentShader: 'uniform vec3 uC;uniform float uOp;varying vec2 vUv;void main(){vec2 p=(vUv-.5)*2.;float a=smoothstep(1.,.25,max(abs(p.x)*.92,abs(p.y)));gl_FragColor=vec4(uC*a*.35*uOp,1.);}',
});
const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMat);
glow.visible = false;
scene.add(glow, floatCard);

/* ---------- layout, and keeping the card clear of the text ---------- */
const VIEW = { roomPos: new V3(), roomLook: new V3(), cardPos: new V3(), cardW: 4, fovRoom: 50, fovTunnel: 70 };
const camFit = new THREE.PerspectiveCamera();
const lookQ = (() => { const m = new THREE.Matrix4(); return (from, to, up, out = new THREE.Quaternion()) => out.setFromRotationMatrix(m.lookAt(from, to, up)); })();

function fitCard() {
  const o = pin.getBoundingClientRect();
  const rect = (el) => { const r = el.getBoundingClientRect(); return r.width ? { l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top } : { l: 0, r: 0, t: 0, b: 0 }; };
  const top = parseFloat(getComputedStyle(html).getPropertyValue('--top')) || 72;
  const pj = rect($('.ll-proj')), ix = rect($('.ll-index')), tools = rect($('.ll-tools'));
  const pad = Math.max(12, W * 0.012), portrait = W / H < 0.9;
  ix.l -= Math.max(24, Math.min(W, H * 1.6) * 0.028);
  const boxes = portrait
    ? [{ l: W * 0.05, r: W * 0.95, t: ix.b + pad, b: pj.t - pad, cap: 0.9, cy: 0.42 }, { l: W * 0.05, r: ix.l - 2 * pad, t: tools.b + pad, b: pj.t - pad, cap: 0.9, cy: 0.5 }]
    : [{ l: W * 0.04, r: ix.l - 3 * pad, t: Math.max(top + pad, tools.b), b: pj.t - pad, cap: 0.5, cy: 0 }, { l: W * 0.04, r: pj.l - 3 * pad, t: Math.max(top + pad, tools.b), b: H * 0.86, cap: 0.5, cy: 0 }];
  let box = null, pw = -Infinity;
  for (const b of boxes) { const w = Math.min(b.r - b.l, (b.b - b.t) * 1.6, W * b.cap); if (w > pw) { pw = w; box = b; } }
  pw = Math.max(pw, 120);
  let px, py; const h = pw / 1.6;
  if (portrait) { px = (box.l + box.r) / 2; py = box.t + Math.max(h / 2, (box.b - box.t) * box.cy); }
  else { px = clamp(W * 0.45, box.l + pw / 2, Math.max(box.l + pw / 2, box.r - pw / 2)); py = box.t + Math.min(h / 2, (box.b - box.t) / 2); }

  camFit.fov = VIEW.fovRoom; camFit.aspect = W / H; camFit.updateProjectionMatrix();
  camFit.position.copy(VIEW.roomPos); camFit.up.copy(Y); camFit.lookAt(VIEW.roomLook); camFit.updateMatrixWorld(true);
  const D = 5.3, th = Math.tan((camFit.fov * Math.PI) / 360), asp = W / H;
  const r = new V3(), u = new V3(), f = new V3(), q = new THREE.Quaternion(), c = new V3();
  camFit.matrixWorld.extractBasis(r, u, f); f.negate();
  for (let i = 0; i < 6; i++) {
    VIEW.cardPos.copy(camFit.position).addScaledVector(f, D).addScaledVector(r, ((px / W) * 2 - 1) * D * th * asp).addScaledVector(u, (1 - (py / H) * 2) * D * th);
    VIEW.cardW = (pw / W) * 2 * D * th * asp;
    lookQ(camFit.position, VIEW.cardPos, Y, q);
    const s = VIEW.cardW / 1.6; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      c.set(a * 0.8 * s, b * 0.5 * s, 0).applyQuaternion(q).add(VIEW.cardPos).project(camFit);
      const X = ((c.x + 1) / 2) * W, Z = ((1 - c.y) / 2) * H;
      x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Z); y1 = Math.max(y1, Z);
    }
    const bw = box.r - box.l, bh = box.b - box.t, k = Math.min(1, bw / (x1 - x0), bh / (y1 - y0));
    if (k > 0.999 && x0 > box.l - 0.5 && x1 < box.r + 0.5 && y0 > box.t - 0.5 && y1 < box.b + 0.5) break;
    const ox = (x0 + x1) / 2 - px, oy = (y0 + y1) / 2 - py, k2 = k > 0.999 ? 1 : k * 0.995;
    const hw = ((x1 - x0) * k2) / 2, hh = ((y1 - y0) * k2) / 2;
    pw *= k2;
    px = clamp(px + ox, box.l + hw, Math.max(box.l + hw, box.r - hw)) - ox * k2;
    py = clamp(py + oy, box.t + hh, Math.max(box.t + hh, box.b - hh)) - oy * k2;
  }
}
function layout() {
  W = pin.clientWidth; H = pin.clientHeight;
  trackTop = section.getBoundingClientRect().top + scrollY;
  trackPx = Math.max(1, section.offsetHeight - H);
  renderer.setSize(W, H, false);
  const a = W / H, portrait = a < 0.9;
  camera.aspect = a; camera.updateProjectionMatrix();
  VIEW.fovRoom = portrait ? 66 : a < 1.3 ? 58 : 50;
  VIEW.fovTunnel = portrait ? 84 : 70;
  VIEW.roomPos.copy(MAN_AT).addScaledVector(ROOM_L, portrait ? -4.5 : -4).addScaledVector(RIGHT, portrait ? -0.35 : -0.6).setY(portrait ? 1.7 : 1.62);
  VIEW.roomLook.copy(VIEW.roomPos).addScaledVector(ROOM_L, 7.2).setY(portrait ? 2.3 : 2);
  fitCard();
}

/* ---------- camera ---------- */
const W_DIVE_END = MAN_AT.clone().addScaledVector(ROOM_L, -1).setY(5.6);
const W_DIVE_LOOK = MAN_AT.clone().addScaledVector(ROOM_L, 0.45);
const C = MAN_AT.clone().setY(1);
const Q_DIVE = lookQ(W_DIVE_END, W_DIVE_LOOK, ROOM_L);
const polar = (v) => {
  const d = v.clone().sub(C), back = -d.dot(ROOM_L), up = d.y;
  return { side: d.addScaledVector(ROOM_L, back).setY(0), r: Math.hypot(back, up), t: Math.atan2(back, up) };
};
const pA = polar(W_DIVE_END);
const look = new V3(), upV = new V3(), side = new V3();
function tunnel(a, d, posOut, qOut) {
  posOut.copy(pathAt(a, RT, RT));
  const w = wallAt(a);
  look.copy(posOut).addScaledVector(w.T, Math.cos(0.1) * 10).addScaledVector(w.O, -Math.sin(0.1) * 10).lerp(MAN_AT, 0.35 * d * d);
  lookQ(posOut, look, Y, qOut);
}
const endPos = new V3(), endQ = new THREE.Quaternion();
tunnel(S_DESC, 1, endPos, endQ);
function cameraAt(p, time) {
  if (p < T.gate) tunnel(lerp(-1.2, -0.6, eIO(p / T.gate)), 0, camera.position, camera.quaternion);
  else if (p < T.desc) { const d = eSine(seg(p, T.gate, T.desc)); tunnel(lerp(-0.6, S_DESC, d), d, camera.position, camera.quaternion); }
  else if (p < T.dive) {
    const k = eIO(seg(p, T.desc, T.dive));
    camera.position.lerpVectors(endPos, W_DIVE_END, k); camera.quaternion.slerpQuaternions(endQ, Q_DIVE, k);
  } else {
    const u = seg(p, T.dive, T.tilt), k = u * u * u * (u * (6 * u - 15) + 10), B = polar(VIEW.roomPos);
    const r = lerp(pA.r, B.r, 1 - (1 - k) ** 1.6), t = lerp(pA.t, B.t, k);
    camera.position.copy(C).addScaledVector(ROOM_L, -r * Math.sin(t)).add(side.lerpVectors(pA.side, B.side, k));
    camera.position.y = C.y + r * Math.cos(t);
    look.lerpVectors(W_DIVE_LOOK, VIEW.roomLook, k);
    upV.lerpVectors(ROOM_L, Y, Math.sin((k * Math.PI) / 2)).normalize();
    lookQ(camera.position, look, upV, camera.quaternion);
    if (!calm) {
      const drift = 0.5 * eIO(seg(p, 0.6, 0.64));
      camera.position.addScaledVector(RIGHT, (Math.sin(projStep * 1.7) * 0.06 * drift + Math.sin(time * 0.21) * 0.015) * k);
      camera.position.y += Math.cos(projStep * 1.3) * 0.03 * drift * k;
    }
  }
}

/* ---------- lifting one card off the wall ---------- */
const liftFrom = { pos: new V3(), q: new THREE.Quaternion() };
const flip = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI);
function pickLift() {
  const want = pathAt(S_MAN + 0.9, 2.45, 0), c = new V3(), best = new THREE.Matrix4();
  let min = Infinity;
  for (let i = 0; i < total; i++) {
    cards.getMatrixAt(i, mat); c.set(0, 0, RCARD).applyMatrix4(mat);
    const d = c.distanceToSquared(want);
    if (d < min) { min = d; liftIdx = i; liftFrom.pos.copy(c); best.copy(mat); }
  }
  liftFrom.q.setFromRotationMatrix(best).multiply(flip);
}
const flatQ = new THREE.Quaternion();
function moveCard() {
  const on = liftT > 0.001 && liftIdx >= 0;
  floatCard.visible = glow.visible = on;
  if (!on) return;
  lookQ(camera.position, VIEW.cardPos, Y, flatQ);
  floatCard.position.lerpVectors(liftFrom.pos, VIEW.cardPos, liftT);
  floatCard.position.y += Math.sin(liftT * Math.PI) * 0.35;
  floatCard.quaternion.slerpQuaternions(liftFrom.q, flatQ, liftT);
  floatCard.scale.setScalar(lerp(CARD_H, VIEW.cardW / 1.6, liftT));
  floatMat.uniforms.uOp.value = clamp(liftT * 6);
  // Set the glow just behind the card, away from the camera.
  glow.position.copy(floatCard.position).addScaledVector(look.set(0, 0, -1).applyQuaternion(floatCard.quaternion), 0.05);
  glow.quaternion.copy(floatCard.quaternion);
  glow.scale.set(VIEW.cardW * 1.35 * liftT, (VIEW.cardW / 1.6) * 1.5 * liftT, 1);
  glowMat.uniforms.uOp.value = liftT;
}

/* ---------- projects ---------- */
const room = $('#ll-room'), slot = $('#ll-slot'), lineEl = $('#ll-line'), quoteEl = $('#ll-quote'), count = $('#ll-count');
const go = $('#ll-open'), statusEl = $('#ll-status'), buttons = $$('#ll-list button');
let cur = -1, wipeT = 1, roomOn = false, textTimer = 0;
const ease = 'cubic-bezier(.2,.7,.2,1)';
function setTitle(name, dir, reveal) {
  const old = $$('span', slot), el = document.createElement('span');
  for (const ch of name) { const e = document.createElement('em'); e.textContent = ch === ' ' ? '\u00a0' : ch; el.append(e); }
  slot.append(el);
  if (calm) return old.forEach((o) => o.remove());
  if (reveal) [...el.children].forEach((e, k) => e.animate([{ transform: 'translateY(105%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 800, delay: 120 + 45 * k, easing: ease, fill: 'backwards' }));
  else el.animate([{ transform: `translateY(${dir * 100}%)` }, { transform: 'none' }], { duration: 520, easing: ease });
  old.forEach((o) => { o.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${-dir * 100}%)`, opacity: 0.2 }], { duration: 520, easing: ease, fill: 'forwards' }).onfinish = () => o.remove(); });
}
function setProject(i, reveal) {
  if (i === cur) return;
  const prev = cur, c = PROJECTS[i], now = performance.now();
  cur = i; shown[i] = now;
  setTitle(c.name, prev < 0 || i > prev ? 1 : -1, reveal);
  count.textContent = `${i + 1} / ${N}`;
  go.href = c.href; go.firstElementChild.textContent = `See ${c.name}`;
  statusEl.textContent = `${i + 1} of ${N}: ${c.name}. ${c.line}`;
  lineEl.style.opacity = quoteEl.style.opacity = 0;
  clearTimeout(textTimer);
  textTimer = setTimeout(() => { lineEl.textContent = c.cloth; quoteEl.textContent = c.line; lineEl.style.opacity = quoteEl.style.opacity = 1; }, calm ? 0 : 200);
  buttons.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-current', k === i); });
  pin.style.setProperty('--accent', c.accent); accentTarget.set(c.accent);
  const a = prev < 0 ? i : prev, u = floatMat.uniforms;
  u.uA.value = still(a); u.uB.value = still(i);
  setRect(u.uRA.value, a, now); setRect(u.uRB.value, i, now);
  wipeT = prev < 0 || calm ? 1 : 0;
  projStep = i;
  sound.blip();
  for (const n of [i + 1, i - 1]) if (PROJECTS[n]) still(n);
}

/* ---------- sound, made in the browser ---------- */
const sound = (() => {
  const b = $('#ll-sound'); let ctx, master, wind, on = false;
  const build = () => {
    ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 420; low.connect(master);
    for (const [f, g] of [[55, 0.05], [82.41, 0.035], [110.3, 0.018]]) {
      const o = ctx.createOscillator(), v = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; v.gain.value = g; o.connect(v).connect(low); o.start();
    }
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ctx.createBufferSource(), band = ctx.createBiquadFilter(); n.buffer = buf; n.loop = true;
    band.type = 'bandpass'; band.frequency.value = 650; band.Q.value = 0.7;
    wind = ctx.createGain(); wind.gain.value = 0; n.connect(band).connect(wind).connect(master); n.start();
  };
  b.addEventListener('click', async () => {
    on = !on; b.textContent = on ? 'Sound off' : 'Sound on';
    if (!ctx) build();
    await ctx.resume(); master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.4);
  });
  document.addEventListener('visibilitychange', () => { if (ctx && on) document.hidden ? ctx.suspend() : ctx.resume(); });
  return {
    speed(v) { if (on) wind.gain.setTargetAtTime(clamp(Math.abs(v) * 0.0035, 0, 0.12), ctx.currentTime, 0.08); },
    blip() {
      if (!on) return;
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(660, t); o.frequency.exponentialRampToValueAtTime(330, t + 0.18);
      g.gain.setValueAtTime(0.035, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      o.connect(g).connect(master); o.start(t); o.stop(t + 0.3);
    },
    quiet(q) { if (on) master.gain.setTargetAtTime(q ? 0 : 0.9, ctx.currentTime, 0.4); },
  };
})();

/* ---------- pointer ---------- */
const ndc = new THREE.Vector2(9, 9), ray = new THREE.Raycaster();
let mouse = false, hover = -1;
pin.addEventListener('pointermove', (e) => { const r = pin.getBoundingClientRect(); mouse = e.pointerType === 'mouse'; ndc.set(((e.clientX - r.left) / W) * 2 - 1, 1 - ((e.clientY - r.top) / H) * 2); });
pin.addEventListener('pointerleave', () => { mouse = false; });
const nowEl = $('#ll-now'), nowName = $('b', nowEl);
function hoverAt(p) {
  let id = -1;
  if (!calm && mouse && p > 0.02 && p < T.desc + 0.04) {
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObject(cards).find((x) => x.distance < 40);
    if (h) id = h.instanceId;
  }
  if (id === hover) return;
  hover = id; cardMat.uniforms.uHover.value = id;
  canvas.style.cursor = id < 0 ? '' : 'pointer';
  if (id >= 0) nowName.textContent = PROJECTS[Math.floor(cardPick[id] / COLS)].name;
  nowEl.classList.toggle('on', id >= 0);
}
canvas.addEventListener('click', () => { if (hover >= 0) scrollToP(projP(Math.floor(cardPick[hover] / COLS))); });
buttons.forEach((b, i) => b.addEventListener('click', () => scrollToP(projP(i))));
$$('[data-all]').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  const to = $('#all'), y = to.getBoundingClientRect().top + scrollY;
  if (lenis) lenis.scrollTo(y, { duration: 1.2, easing: eIO, onComplete: () => to.focus({ preventScroll: true }) });
  else { scrollTo(0, y); to.focus({ preventScroll: true }); }
}));

/* ---------- frame ---------- */
const caps = $$('.ll-cap').map((el, i) => [el, ...[[0.13, 0.21], [0.225, 0.31], [0.335, 0.41]][i]]);
const title = $('#ll-title'), hint = $('#ll-hint'), header = $('.top');
const letters = $$('i', title);
if (calm) title.classList.add('gone');
let last = performance.now(), lastY = null, vel = 0, pCam = -1, fov = 0, shut = false;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  lenis?.raf(now);
  const y = lenis ? lenis.animatedScroll : scrollY, past = y - trackTop - trackPx;
  header.style.transform = past > 0 ? `translateY(${-Math.min(past, H)}px)` : '';
  if (past > H) { if (!shut) { shut = true; sound.quiet(true); } lastY = y; return; }   // gallery is off screen
  if (shut) { shut = false; sound.quiet(false); }
  vel = lerp(vel, dt ? (y - (lastY ?? y)) / dt / 60 : 0, 0.25); lastY = y; sound.speed(vel);
  const p = pOf(y);

  slide += (projStep * STEP_A - slide) * (calm ? 1 : 1 - 0.004 ** dt);
  pCam = pCam < 0 || Math.abs(p - pCam) > 0.2 ? p : pCam + (p - pCam) * (1 - Math.exp(-6.5 * dt));
  const f = lerp(VIEW.fovTunnel, VIEW.fovRoom, eIO(seg(pCam, T.desc, T.tilt)));
  if (Math.abs(f - fov) > 0.01) { fov = camera.fov = f; camera.updateProjectionMatrix(); }
  cameraAt(pCam, now / 1000);
  camera.updateMatrixWorld();

  const roomness = seg(p, 0.38, T.tilt);
  liftT = calm ? 1 : eIO(seg(p, T.tilt, T.lift));
  if (p < T.dive) liftIdx = -1;
  else if (roomness >= 1 && liftIdx < 0) { placeWall(); pickLift(); }
  placeWall();
  if (!calm) {
    letters.forEach((el, i) => { const at = 0.03 + (((i * 8) % letters.length) / letters.length) * 0.045; el.style.opacity = clamp((at + 0.007 - p) / 0.007, 0, 0.999); });   // .999, so the fade is ready from the start
    title.classList.toggle('gone', p > 0.085); title.style.setProperty('--halo', Math.min(0.999, 1 - seg(p, 0.03, 0.08))); hint.classList.toggle('on', p < 0.03);
    caps.forEach(([el, a, b]) => el.classList.toggle('on', p > a && p < b));
  }
  hoverAt(p);
  moveFigure(calm ? 1 : seg(p, 0.43, 0.59), dt);
  accent.lerp(accentTarget, 1 - 0.02 ** dt);

  const want = calm || p >= T.lift - 0.012 || (roomOn && p >= T.lift - 0.03);
  if (want !== roomOn) { roomOn = want; room.classList.toggle('on', want); if (want) cur = -1; }
  if (want) setProject(clamp(Math.floor(((p - 0.6) / 0.4) * N), 0, N - 1), cur < 0);
  else if (p > 0.4 && !floatMat.uniforms.uB.value) { floatMat.uniforms.uA.value = floatMat.uniforms.uB.value = still(0); }
  wipeT = Math.min(1, wipeT + dt / 0.38);
  floatMat.uniforms.uWipe.value = eIO(wipeT);
  if (cur >= 0) setRect(floatMat.uniforms.uRB.value, cur, now);
  moveCard();

  cardMat.uniforms.uRoom.value = floorMat.uniforms.uRoom.value = roomness;
  floorMat.uniforms.uGlow.value = lerp(1, 0.92, roomness);
  renderer.render(scene, camera);
}

/* ---------- getting ready ---------- */
// A browser prepares each new kind of drawing the first time it appears, which used to stall the walk. So everything the
// walk will need is drawn once, early: the room with its card and glow, then painted over by the real view in the same frame.
function warm() {
  const seen = [floatCard.visible, glow.visible, shadow.visible], u = floatMat.uniforms, op = u.uOp.value;
  if (!u.uB.value) u.uA.value = u.uB.value = still(0);
  floatCard.visible = glow.visible = shadow.visible = true; u.uOp.value = 0.5;
  cameraAt(0.62, 0); camera.updateMatrixWorld();
  floatCard.position.copy(VIEW.cardPos); glow.position.copy(VIEW.cardPos); floatCard.quaternion.copy(camera.quaternion); glow.quaternion.copy(camera.quaternion);
  renderer.render(scene, camera);
  [floatCard.visible, glow.visible, shadow.visible] = seen; u.uOp.value = op;
  cameraAt(Math.max(0, pCam), 0); camera.updateMatrixWorld(); renderer.render(scene, camera);
}
// The remaining photographs follow one at a time, well before they are lifted off the wall.
const fetchStills = (i = 0) => { if (i < N) { still(i); setTimeout(fetchStills, 350, i + 1); } };

/* ---------- start ---------- */
layout();
new ResizeObserver(layout).observe(pin);
document.fonts.ready.then(layout);
const ready = () => pin.classList.add('is-ready');
const blank = new THREE.DataTexture(new Uint8Array([11, 10, 10, 255]), 1, 1); blank.needsUpdate = true;
cardMat.uniforms.uMap.value = blank;
placeWall(); warm();
photo(Math.min(screen.width, screen.height) < 700 ? 'wall-s' : 'wall', new THREE.Texture())
  .then((t) => { cardMat.uniforms.uMap.value = t; ready(); setTimeout(fetchStills, 1200); }, () => html.classList.add('flat'));
loadFigure();
setTimeout(ready, 4500);
canvas.addEventListener('webglcontextlost', () => html.classList.add('flat'));
requestAnimationFrame(frame);
window.__longlook = { scrollToP, projP, VIEW, camera, floatCard, renderer, get p() { return pOf(lenis ? lenis.animatedScroll : scrollY); }, get rig() { return rig; }, total, rows: rows.map((r) => r.n) };
