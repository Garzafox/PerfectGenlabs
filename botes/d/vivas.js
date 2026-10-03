// Botes D · Tarjetas vivas — the 3D half of ../d.html (throwaway prototype, BRIEF-BOTES §3-D).
// ONE <Canvas> (fixed over the viewport, frameloop="demand") + one drei <View> per slot element (scissor):
// 4 tienda cards, the label drawer, the line-up (one view, four tubs) and 4 Tablero row heads.
// Modes:  d.html              the page
//         d.html?still=<id>   one tub on a transparent canvas, for capturing d/fijos/*.webp (&lado=reverso for the back)
//         d.html?foto=<id>    the reference photo's camera on #f0efe8, for _kit/comparar.py
//         d.html?bench        spins every visible tub for 5 s and records fps / GPU time in window.__bench
import React from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Canvas, useThree, useFrame, invalidate, advance } from '@react-three/fiber';
import { View } from '@react-three/drei/web/View';

const h = React.createElement;
const Q = new URLSearchParams(location.search);
const M = window.__m || (window.__m = {});
M.modStart = performance.now();
const IDS = ['creatina', 'electrolitos', 'colageno', 'colageno-berry'];

// ---------------------------------------------------------------- tub geometry (medidas.json, cm; base at y = 0)
const T = { R: 4.5, labelY0: 0.6, labelY1: 8.5, shoulder: 8.95, ringY1: 9.1, ringR: 4.4, lidR: 4.5, lidTop: 10.5, lidCorner: 0.22, baseCorner: 0.3, H: 10.5 };
const SEG = 64;                                   // radial segments (r3f-boot uses 128/256): silhouette error < 0.2 px at card size
function bodyGeometry() {
  const p = [new THREE.Vector2(0, 0)];
  for (let i = 0; i <= 4; i++) { const a = -Math.PI / 2 + (i / 4) * Math.PI / 2; p.push(new THREE.Vector2(T.R - T.baseCorner + Math.cos(a) * T.baseCorner, T.baseCorner + Math.sin(a) * T.baseCorner)); }
  p.push(new THREE.Vector2(T.R, T.shoulder - 0.05), new THREE.Vector2(T.R - 0.05, T.shoulder), new THREE.Vector2(T.ringR, T.shoulder), new THREE.Vector2(T.ringR, T.ringY1));
  return new THREE.LatheGeometry(p, SEG, -Math.PI, Math.PI * 2);   // no top cap: the lid covers it
}
function lidGeometry() {
  const p = [new THREE.Vector2(T.ringR, T.ringY1), new THREE.Vector2(T.lidR, T.ringY1 + 0.02), new THREE.Vector2(T.lidR, T.lidTop - T.lidCorner)];
  for (let i = 1; i <= 4; i++) { const a = (i / 4) * Math.PI / 2; p.push(new THREE.Vector2(T.lidR - T.lidCorner + Math.cos(a) * T.lidCorner, T.lidTop - T.lidCorner + Math.sin(a) * T.lidCorner)); }
  p.push(new THREE.Vector2(T.lidR * 0.55, T.lidTop), new THREE.Vector2(0, T.lidTop));
  return new THREE.LatheGeometry(p, SEG, -Math.PI, Math.PI * 2);
}
function labelGeometry() {                        // u = 0.5 faces +Z (README §1), u grows to +X
  const hgt = T.labelY1 - T.labelY0;
  const g = new THREE.CylinderGeometry(T.R + 0.012, T.R + 0.012, hgt, SEG, 1, true, -Math.PI, Math.PI * 2);
  g.translate(0, T.labelY0 + hgt / 2, 0);
  return g;
}
const GEO = { body: bodyGeometry(), lid: lidGeometry(), label: labelGeometry(), shadow: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2) };
const TRIS = Object.values(GEO).reduce((n, g) => n + (g.index ? g.index.count : g.attributes.position.count) / 3, 0);

// ---------------------------------------------------------------- generated textures (no download)
// shrink-wrap: long, broken wrinkles running up the lid side and radially across the top (lathe v runs side -> top centre)
function wrinkleNormalMap() {
  const W = 512, H = 128, ht = new Float32Array(W * H);
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const waves = Array.from({ length: 26 }, () => ({ f: 3 + Math.floor(rnd() * 40), ph: rnd() * 6.28, a: 0.25 + rnd(), vf: 0.5 + rnd() * 2.5, vp: rnd() * 6.28 }));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H; let hgt = 0;
    for (const w of waves) hgt += w.a * Math.sin(6.2832 * w.f * u + w.ph + 1.6 * Math.sin(6.2832 * w.vf * v + w.vp)) * (0.6 + 0.4 * Math.sin(6.2832 * (w.f * 0.13) * u + w.vp));
    ht[y * W + x] = hgt;
  }
  const d = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, dx = ht[y * W + ((x + 1) % W)] - ht[y * W + ((x + W - 1) % W)], dy = ht[Math.min(H - 1, y + 1) * W + x] - ht[Math.max(0, y - 1) * W + x];
    const nx = -dx * 0.18, ny = -dy * 0.06, nz = 1, l = Math.hypot(nx, ny, nz);
    d[i * 4] = (nx / l * 0.5 + 0.5) * 255; d[i * 4 + 1] = (ny / l * 0.5 + 0.5) * 255; d[i * 4 + 2] = (nz / l * 0.5 + 0.5) * 255; d[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(d, W, H); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
// soft contact shadow: a cylinder's shadow does not change when it turns, so one baked texture serves every tub
function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const r0 = 128 * (T.R / 8);                     // plane is 16 cm wide -> tub edge at r0
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  const stop = (r, a) => grad.addColorStop(Math.min(1, r / 128), `rgba(0,0,0,${a})`);
  stop(0, 0.62); stop(r0 * 0.96, 0.62); stop(r0 * 1.02, 0.42); stop(r0 * 1.12, 0.22); stop(r0 * 1.32, 0.09); stop(r0 * 1.62, 0.025); stop(128, 0);
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------------------------------------------------------------- shared materials
const MAT = {
  body: new THREE.MeshStandardMaterial({ color: '#101010', roughness: 0.78, metalness: 0 }),
  lid: new THREE.MeshPhysicalMaterial({ color: '#0b0b0b', roughness: 0.45, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.07,
    clearcoatNormalMap: wrinkleNormalMap(), clearcoatNormalScale: new THREE.Vector2(0.4, 0.4) }),
  shadow: new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, toneMapped: false }),
};
MAT.lid.clearcoatNormalMap.repeat.set(3, 1);

// label textures: 1024 for cards / line-up / minis, 2048 for the drawer (loaded when it opens). Rim mask -> metalness.
const texLoader = new THREE.TextureLoader();
const labels = {};                                // key id@res -> { mat, ready: Promise }
let RENDERER = null;
function label(id, res) {
  const key = id + '@' + res;
  if (labels[key]) return labels[key];
  const load = (url, srgb) => new Promise((ok, ko) => texLoader.load(url, t => {
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = res >= 2048 ? 16 : 8;
    t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    if (RENDERER) RENDERER.initTexture(t);       // upload now, not on the first frame that uses it
    ok(t);
  }, undefined, ko));
  const e = { mat: null };
  e.ready = Promise.all([load(`d/tex/${id}-${res}.webp`, true), load(`d/tex/${id}-${res}-rim.webp`, false)]).then(([map, rim]) => {
    e.mat = new THREE.MeshStandardMaterial({ map, roughness: 0.46, metalness: 0.5, metalnessMap: rim });   // satin paper; blue-grey rims a little metallic
    e.bytes = (map.image.width * map.image.height * 4 + rim.image.width * rim.image.height * 4) * 4 / 3; // RGBA8 + mips
    invalidate();
    return e;
  });
  labels[key] = e;
  return e;
}
function useLabel(id, res) {
  const e = label(id, res);
  const [, force] = React.useReducer(x => x + 1, 0);
  const lo = res > 1024 ? label(id, 1024) : null;     // show the 1024 one while the 2048 loads
  const shown = e.mat || (lo && lo.mat);
  // re-render once each texture set is ready (also when it finished between this render and the effect: cached files)
  React.useEffect(() => { let live = true; const f = () => live && force(); e.ready.then(f); lo && lo.ready.then(f); return () => { live = false; }; }, [e]);
  return shown;
}

// ---------------------------------------------------------------- one shared environment (PMREM of RoomEnvironment)
let ENV = null;
// RoomEnvironment plus three long softboxes: they draw the long broken highlights the shrink-wrap shows in the photos
function studio() {
  const room = new RoomEnvironment(), box = new THREE.BoxGeometry(1, 1, 1);
  const strip = (pos, scale, k) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(k) }));
    m.position.set(...pos); m.scale.set(...scale); m.lookAt(0, 4, 0); room.add(m); };
  strip([-7, 6, 8], [1.2, 14, 0.2], 9);           // tall softbox front-left
  strip([8, 5, 5], [0.8, 12, 0.2], 5);            // thinner one front-right
  strip([0, 16, 4], [12, 0.6, 3], 7);             // overhead bar
  return room;
}
function SharedEnv() {
  const gl = useThree(s => s.gl);
  if (!ENV) { const pm = new THREE.PMREMGenerator(gl); ENV = pm.fromScene(studio(), 0.04).texture; pm.dispose(); }
  return null;
}
function Look() {                                 // per view scene: the shared env + one key light (no shadow maps)
  const scene = useThree(s => s.scene);
  React.useLayoutEffect(() => { scene.environment = ENV; scene.environmentIntensity = 0.95; }, [scene]);
  return h(React.Fragment, null,
    h('directionalLight', { position: [7, 12, 14], intensity: 1.25 }),
    h('directionalLight', { position: [-10, 6, -6], intensity: 0.5 }));
}

// ---------------------------------------------------------------- framing
// card / drawer / mini slots share one framing so a single set of stills fits all of them: the tub's bottom sits at 6 %
// of the slot height and the tub is 76 % tall, centred (vertical framing does not depend on the slot's aspect).
const FR = { fov: 22, elev: 10, fill: 0.74, bottom: 0.07 };
function frameCamera(cam, fr = FR) {
  const e = THREE.MathUtils.degToRad(fr.elev), c = new THREE.Vector3(0, T.H / 2, 0), v = new THREE.Vector3();
  const proj = (x, y, z) => v.set(x, y, z).project(cam).y;
  let d = (T.H * Math.cos(e) + 2 * T.R * Math.sin(e)) / (fr.fill * 2 * Math.tan(THREE.MathUtils.degToRad(fr.fov / 2)));
  const place = () => { cam.fov = fr.fov; cam.aspect = 1; cam.near = d * 0.5; cam.far = d * 2; cam.clearViewOffset();
    cam.position.set(0, c.y + d * Math.sin(e), d * Math.cos(e)); cam.lookAt(c); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); };
  for (let k = 0; k < 4; k++) { place(); const span = (proj(0, T.H, -T.R) - proj(0, 0, T.R)) / 2; d *= span / fr.fill; }
  place();
  // shift the lens (not the aim) so the tub's lowest point (front bottom rim) sits at `bottom` of the slot height
  const shift = (proj(0, 0, T.R) - (-1 + 2 * fr.bottom)) / 2;
  cam.setViewOffset(1, 1, 0, -shift, 1, 1);
  cam.updateProjectionMatrix();
}
function Cam({ setup }) {
  const set = useThree(s => s.set), size = useThree(s => s.size);
  const cam = React.useMemo(() => { const c = new THREE.PerspectiveCamera(); (setup || frameCamera)(c); return c; }, []);
  React.useLayoutEffect(() => { if (size.width && size.height) { cam.aspect = size.width / size.height; cam.updateProjectionMatrix(); } set({ camera: cam }); }, [cam, size.width, size.height]);
  return null;
}

// ---------------------------------------------------------------- motion: a critically damped spring per tub
const IDLE = THREE.MathUtils.degToRad(-5);        // 3/4-ish: camera 10° above, the front turned 5° (the brush names span ±62°, more turn clips them)
const QUARTER = Math.PI / 2;
const spring = (yaw = IDLE) => ({ yaw, vel: 0, target: yaw, w: 3.0, drag: false });
function step(s, dt) {
  if (s.drag) return false;
  dt = Math.min(dt, 1 / 30);
  const x = s.yaw - s.target, a = -s.w * s.w * x - 2 * s.w * s.vel;
  s.vel += a * dt; s.yaw += s.vel * dt;
  if (Math.abs(x) < 2e-4 && Math.abs(s.vel) < 2e-4) { s.yaw = s.target; s.vel = 0; return false; }
  return true;
}

function Tub({ id, st, res = 1024, x = 0, onDrawn, el, shadow = true }) {
  const mat = useLabel(id, res);
  const g = React.useRef();
  const drawn = React.useRef(false), seen = React.useRef(0);
  useFrame((_, dt) => {
    if (!g.current) return;
    if (step(st, dt) || M.benchOn) invalidate();
    if (M.benchOn) st.yaw += dt * 2.2;
    g.current.rotation.y = st.yaw;
    // the still under the slot hides on the 2nd on-screen frame (drei's View skips the first one after entering)
    if (!drawn.current) { if (!el || onScreen(el)) seen.current++; else seen.current = 0; if (seen.current >= 2 || (!el && seen.current)) { drawn.current = true; onDrawn && onDrawn(); } else if (seen.current) invalidate(); }
  });
  if (!mat) return null;
  return h('group', { position: [x, 0, 0] },
    shadow && h('mesh', { geometry: GEO.shadow, material: MAT.shadow, scale: [16, 1, 16], position: [0.25, 0.005, -0.35], renderOrder: 2 }),
    h('group', { ref: g, rotation: [0, st.yaw, 0] },
      h('mesh', { geometry: GEO.body, material: MAT.body }),
      h('mesh', { geometry: GEO.label, material: mat }),
      h('mesh', { geometry: GEO.lid, material: MAT.lid })));
}

// ---------------------------------------------------------------- tiny store (drawer state) for the React side
const store = { drawer: null, swiping: false, n: 0, subs: new Set() };
const setStore = (k, v) => { store[k] = v; store.n++; store.subs.forEach(f => f()); };
const useStore = sel => React.useSyncExternalStore(f => (store.subs.add(f), () => store.subs.delete(f)), () => sel(store));

// slots: everything the page offers to draw into
const slotState = new Map();                      // element -> spring
function stateOf(el) { if (!slotState.has(el)) slotState.set(el, spring()); return slotState.get(el); }
const onScreen = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; };
const markLive = el => () => { el.classList.add('live'); if (!M.live) { M.live = performance.now(); onFirstLive(); } };

function SlotView({ el, kind }) {
  const track = React.useMemo(() => ({ current: el }), [el]);
  const drawerOpen = useStore(s => !!s.drawer || (kind === 'card' && s.swiping));
  const st = stateOf(el);
  return h(View, { track, visible: !drawerOpen, index: 1 },
    h(Cam), h(Look), h(Tub, { id: el.dataset.id, st, el, onDrawn: markLive(el) }));
}
function DrawerView() {
  const d = useStore(s => s.drawer);
  if (!d) return null;
  return h(DrawerInner, { key: d.n, d });
}
function DrawerInner({ d }) {
  const track = React.useMemo(() => ({ current: d.el }), [d]);
  const hi = matchMedia('(min-width: 761px)').matches ? 2048 : 1024;
  return h(View, { track, index: 1 }, h(Cam), h(Look), h(Tub, { id: d.id, st: d.st, res: hi, el: d.el, onDrawn: markLive(d.el) }));
}
// line-up: one view, four tubs side by side (cheaper than four views); framing adapts to the slot's aspect
const LINE_GAP = 11.4;
function LineupCam({ el }) {
  const set = useThree(s => s.set);
  const cam = React.useMemo(() => new THREE.PerspectiveCamera(20, 1, 10, 400), []);
  React.useLayoutEffect(() => { set({ camera: cam }); }, [cam]);
  useFrame(() => {
    const a = el.clientWidth / Math.max(1, el.clientHeight), e = THREE.MathUtils.degToRad(9), t = Math.tan(THREE.MathUtils.degToRad(10));
    const halfW = 1.5 * LINE_GAP + T.R + 2.2, halfH = (T.H * Math.cos(e) + 2 * T.R * Math.sin(e)) / 2 / 0.8;
    const d = Math.max(halfH / t, halfW / (t * a)) + T.R;
    const c = new THREE.Vector3(0, T.H / 2 + 0.25, 0);
    cam.position.set(0, c.y + d * Math.sin(e), d * Math.cos(e)); cam.lookAt(c);
  }, 0);
  return null;
}
const lineupStates = IDS.map(() => spring());
function LineupView({ el }) {
  const track = React.useMemo(() => ({ current: el }), [el]);
  const drawerOpen = useStore(s => !!s.drawer);
  return h(View, { track, visible: !drawerOpen, index: 1 },
    h(LineupCam, { el }), h(Look),
    ...IDS.map((id, i) => h(Tub, { key: id, id, st: lineupStates[i], x: (i - 1.5) * LINE_GAP, el: i === 3 ? el : null, onDrawn: i === 3 ? markLive(el) : null })));
}

// keep #gl over the viewport in document space: set on every drawn frame, in the same frame as the draw
const GLHOST = () => document.getElementById('gl');
function glue() { const g = GLHOST(); if (g) g.style.transform = `translate3d(0, ${window.scrollY}px, 0)`; }

// ---------------------------------------------------------------- frame bookkeeping: clear, count, GPU timer
const F = { frames: 0, calls: 0, tris: 0, gpu: [], dts: [], last: 0, drew: false, visible: new Set() };
M.F = F;
function Bookkeeping() {
  const gl = useThree(s => s.gl);
  const timer = React.useMemo(() => { const c = gl.getContext(); const ext = c.getExtension('EXT_disjoint_timer_query_webgl2'); return ext ? { c, ext, q: null, pending: [] } : null; }, [gl]);
  M.gpuTimer = !!timer;
  useFrame(() => {                                // priority 0: before the views (priority 1)
    glue();
    const now = performance.now();
    if (F.last) F.dts.push(now - F.last); if (F.dts.length > 600) F.dts.shift();
    F.last = now; F.frames++;
    gl.info.reset();
    gl.setScissorTest(false); gl.clear(true, true); // a frame where no view draws must still wipe tubs that scrolled away
    if (timer) {
      const { c, ext } = timer;
      timer.pending = timer.pending.filter(q => {
        if (!c.getQueryParameter(q, c.QUERY_RESULT_AVAILABLE)) return true;
        if (!c.getParameter(ext.GPU_DISJOINT_EXT)) { F.gpu.push(c.getQueryParameter(q, c.QUERY_RESULT) / 1e6); if (F.gpu.length > 600) F.gpu.shift(); }
        c.deleteQuery(q); return false;
      });
      timer.q = c.createQuery(); c.beginQuery(ext.TIME_ELAPSED_EXT, timer.q);
    }
  }, 0);
  useFrame(() => {                                // after every view
    F.calls = gl.info.render.calls; F.tris = gl.info.render.triangles; F.drew = F.calls > 0;
    if (timer && timer.q) { timer.c.endQuery(timer.ext.TIME_ELAPSED_EXT); timer.pending.push(timer.q); timer.q = null; }
    meterTick();
  }, 100);
  return null;
}

// ---------------------------------------------------------------- the page app
function App({ cards, minis, lineup }) {
  return h(Canvas, {
    frameloop: 'demand', dpr: [1, 2], resize: { scroll: false, debounce: { scroll: 0, resize: 0 } },
    gl: { antialias: true, alpha: true, powerPreference: 'high-performance' },
    style: { position: 'absolute', inset: 0, pointerEvents: 'none' },
    onCreated: ({ gl }) => { RENDERER = gl; Object.values(labels).forEach(e => e.mat && [e.mat.map, e.mat.metalnessMap].forEach(t => gl.initTexture(t))); gl.toneMapping = THREE.NeutralToneMapping; gl.info.autoReset = false; gl.setClearColor(0x000000, 0); M.glReady = performance.now(); },
  },
    h(SharedEnv), h(Bookkeeping),
    ...cards.map(el => h(SlotView, { key: 'c' + el.dataset.id, el, kind: 'card' })),
    ...minis.map(el => h(SlotView, { key: 'm' + el.dataset.id, el, kind: 'mini' })),
    lineup ? h(LineupView, { key: 'line', el: lineup }) : null,
    h(DrawerView));
}

// ---------------------------------------------------------------- live meter in the tienda head + ficha "en este equipo"
const $ = s => document.querySelector(s);
let meterT = 0, runUntil = 0;
function meterTick() {
  const now = performance.now();
  runUntil = now + 400;
  if (now - meterT < 250) return; meterT = now;
  const dts = F.dts.slice(-30).filter(x => x < 250), fps = dts.length ? 1000 / (dts.reduce((a, b) => a + b, 0) / dts.length) : 0;
  const g = F.gpu.slice(-30), gpu = g.length ? g.reduce((a, b) => a + b, 0) / g.length : null;
  $('#meter').classList.add('run');
  $('#mK').textContent = `${Math.round(Math.min(fps, 240))} cuadros/s`;
  $('#mT').textContent = `${F.calls} draw calls${gpu != null ? ` · ${gpu.toFixed(2)} ms GPU` : ''}`;
}
setInterval(() => { if ($("#meter") && performance.now() > runUntil && $("#meter").classList.contains('run')) {
  $('#meter').classList.remove('run'); $('#mK').textContent = '0 cuadros/s'; $('#mT').textContent = 'en reposo · el canvas no dibuja'; } }, 300);

function fillHere() {
  if (!RENDERER) return;
  const set = (k, v) => { const el = document.querySelector(`[data-h="${k}"]`); if (el) el.textContent = v; };
  const c = RENDERER && RENDERER.getContext(), dbg = c && c.getExtension('WEBGL_debug_renderer_info');
  set('gl', c ? `${dbg ? c.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'WebGL 2'} · DPR ${RENDERER.getPixelRatio()}` : '—');
  set('mode', '3D en vivo');
  const tex = Object.values(labels).filter(e => e.mat), bytes = tex.reduce((a, e) => a + e.bytes, 0);
  set('tex', `${tex.length} etiquetas cargadas · ≈ ${(bytes / 1048576).toFixed(1)} MB en GPU`);
  let xfer = 0, n = 0; performance.getEntriesByType('resource').forEach(r => { xfer += r.transferSize || 0; n++; });
  const nav = performance.getEntriesByType('navigation')[0]; xfer += nav ? nav.transferSize : 0;
  set('xfer', `${(xfer / 1024).toFixed(0)} KB en ${n + 1} peticiones${xfer < 1000 ? ' (caché)' : ''}`);
  set('ttft', `imagen fija ${M.still ? Math.round(M.still) + ' ms' : '—'} · 3D ${M.live ? Math.round(M.live) + ' ms' : '—'}`);
  const mem = performance.memory ? `${(performance.memory.usedJSHeapSize / 1048576).toFixed(0)} MB de JS` : '—';
  set('mem', `${mem} · geometrías ${RENDERER.info.memory.geometries}, texturas ${RENDERER.info.memory.textures}`);
  set('calls', `${F.calls || '—'} draw calls / cuadro · ${F.tris ? F.tris.toLocaleString('es-MX') : '—'} triángulos`);
  set('idle', `${F.frames} cuadros dibujados desde que cargó`);
}
function onFirstLive() { setTimeout(fillHere, 50); }

// bench: spin every visible tub for `ms`, collect fps + GPU ms
function bench(ms = 5000) {
  return new Promise(ok => {
    F.dts.length = 0; F.gpu.length = 0; const f0 = F.frames, t0 = performance.now();
    M.benchOn = true; invalidate();
    setTimeout(() => {
      M.benchOn = false;
      // unwind: each spun tub settles on the nearest turn of its idle angle instead of spinning back
      [...slotState.values(), ...lineupStates, ...(store.drawer ? [store.drawer.st] : [])].forEach(s => { const d = s.yaw - s.target; s.yaw = s.target + (d - 2 * Math.PI * Math.round(d / (2 * Math.PI))); s.vel = 0; });
      invalidate(undefined, 2);
      const dts = F.dts.slice(1).sort((a, b) => a - b), g = F.gpu.slice().sort((a, b) => a - b);
      const mean = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), pct = (a, p) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : null;
      const r = { frames: F.frames - f0, secs: (performance.now() - t0) / 1000, fps: 1000 / mean(dts), p95ms: pct(dts, 0.95), gpuMean: g.length ? mean(g) : null, gpuP95: pct(g, 0.95), calls: F.calls, tris: F.tris, views: document.querySelectorAll('.slot').length };
      window.__bench = r; ok(r);
    }, ms);
  });
}
window.__benchRun = bench;
function wireBench() { $('#benchBtn').addEventListener('click', async () => {
  const out = $('#benchOut'); out.textContent = 'Midiendo… (5 s)';
  const r = await bench();
  out.textContent = `${r.fps.toFixed(0)} cuadros/s · p95 ${r.p95ms.toFixed(1)} ms entre cuadros${r.gpuMean != null ? ` · GPU ${r.gpuMean.toFixed(2)} ms/cuadro` : ' · GPU: sin timer query'} · ${r.calls} draw calls`;
  const el = document.querySelector('[data-h="frame"]'); if (el) el.textContent = out.textContent;
  fillHere();
}); }

// ---------------------------------------------------------------- wiring: hover, carousel, drawer drag, scroll
function wire(cards, minis, lineup) {
  const kick = () => invalidate(undefined, 2);
  // hover / focus a card: slow quarter-turn, back on leave
  document.querySelectorAll('.tile').forEach(tile => {
    const st = stateOf(tile.querySelector('.slot'));
    const on = () => { st.target = IDLE + QUARTER; kick(); }, off = () => { st.target = IDLE; kick(); };
    tile.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') on(); });
    tile.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') off(); });
    tile.addEventListener('focusin', on); tile.addEventListener('focusout', e => { if (!tile.contains(e.relatedTarget)) off(); });
  });
  document.querySelectorAll('.rh').forEach(b => {
    const st = stateOf(b.querySelector('.slot'));
    b.addEventListener('pointerenter', () => { st.target = IDLE + QUARTER; kick(); });
    b.addEventListener('pointerleave', () => { st.target = IDLE; kick(); });
  });
  // phone carousel: the card that snaps into view turns a quarter and comes back (there is no hover on touch)
  const phone = matchMedia('(max-width: 760px)');
  const tiles = document.getElementById('tiles');
  let swipeT = 0, pendingTurn = null;
  const endSwipe = () => { if (!store.swiping) return; setStore('swiping', false); kick();
    requestAnimationFrame(() => requestAnimationFrame(() => tiles.classList.remove('swiping')));   // live tubs drawn first, then the stills go
    if (pendingTurn !== null) { const k = pendingTurn; pendingTurn = null; turnOnce(k); } };
  tiles.addEventListener('scroll', () => {
    if (!phone.matches) return;
    if (!store.swiping) { tiles.classList.add('swiping'); cards.forEach(el => { const st = stateOf(el); clearTimeout(st._t); st.yaw = st.target = IDLE; st.vel = 0; }); setStore('swiping', true); kick(); }
    clearTimeout(swipeT); swipeT = setTimeout(endSwipe, 160);
  }, { passive: true });
  tiles.addEventListener('scrollend', () => { clearTimeout(swipeT); endSwipe(); });
  const turnOnce = k => { const st = stateOf(cards[k]); st.target = IDLE + QUARTER; kick();
    clearTimeout(st._t); st._t = setTimeout(() => { st.target = IDLE; kick(); }, 1300); };
  document.addEventListener('pg:active', e => {
    if (!phone.matches) return;
    if (store.swiping) { pendingTurn = e.detail; return; }
    const st = stateOf(cards[e.detail]); st.target = IDLE + QUARTER; kick();
    clearTimeout(st._t); st._t = setTimeout(() => { st.target = IDLE; kick(); }, 1300);
  });
  // line-up: the tub under the pointer turns
  if (lineup) {
    lineup.addEventListener('pointermove', e => {
      const r = lineup.getBoundingClientRect(), k = Math.max(0, Math.min(3, Math.floor((e.clientX - r.left) / r.width * 4)));
      lineupStates.forEach((s, i) => { const t = i === k ? IDLE + QUARTER : IDLE; if (s.target !== t) { s.target = t; kick(); } });
    });
    lineup.addEventListener('pointerleave', () => { lineupStates.forEach(s => { s.target = IDLE; }); kick(); });
  }
  // keep every view glued to its element: any scroll (page, carousel, drawer body) or layout change -> one frame
  const io = new IntersectionObserver(es => { es.forEach(en => en.isIntersecting ? F.visible.add(en.target) : F.visible.delete(en.target)); invalidate(undefined, 2); }, { rootMargin: '120px' });
  [...cards, ...minis, lineup].filter(Boolean).forEach(el => io.observe(el));
  // 2 frames: drei's View flips its own isOffscreen state one frame after the element enters the viewport
  const onScroll = () => { if (F.visible.size || F.drew || store.drawer) invalidate(undefined, 2); };   // nothing on screen -> no frames at all
  document.addEventListener('scroll', onScroll, { capture: true, passive: true });
  addEventListener('resize', kick);
  new ResizeObserver(kick).observe(document.body);
  document.fonts && document.fonts.ready.then(kick);

  // drawer: freeze the cards into a 2D snapshot under the scrim, lift the canvas above the drawer, draw only the drawer tub
  const freeze = document.getElementById('freeze');
  document.addEventListener('pg:drawer', e => {
    const d = e.detail;
    if (d.open) {
      if (!store.drawer) {
        advance(performance.now());              // render the cards once more and copy them before the buffer is presented
        const src = RENDERER.domElement; freeze.width = src.width; freeze.height = src.height;
        freeze.getContext('2d').drawImage(src, 0, 0);
      }
      const st = spring(); setStore('drawer', { el: d.el, id: d.id, st, n: store.n });
      document.documentElement.classList.add('dr-open');
      const t0 = performance.now(); const follow = () => { invalidate(); if (performance.now() - t0 < 450) requestAnimationFrame(follow); }; follow();
      dragWire(d.el, st);
    } else {
      setStore('drawer', null);
      document.documentElement.classList.remove('dr-open');
      invalidate();
    }
  });
  document.addEventListener('pg:flip', e => {
    const d = store.drawer; if (!d) return;
    const st = d.st, base = Math.round((st.yaw - IDLE) / (2 * Math.PI)) * 2 * Math.PI;
    st.target = IDLE + base + (e.detail.back ? Math.PI : 0); kick();
  });
}
function dragWire(el, st) {
  let x0 = 0, y0 = 0, t0 = 0, yaw0 = 0, id = null, last = 0, lastX = 0, horiz = null;
  el.addEventListener('pointerdown', e => { id = e.pointerId; x0 = lastX = e.clientX; y0 = e.clientY; yaw0 = st.yaw; t0 = last = performance.now(); horiz = e.pointerType === 'mouse' ? true : null; st.vel = 0; });
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    if (horiz === null) { const dx = Math.abs(e.clientX - x0), dy = Math.abs(e.clientY - y0); if (dx + dy < 6) return; horiz = dx > dy; if (!horiz) { id = null; return; } }
    if (!st.drag) { st.drag = true; el.setPointerCapture(id); }
    const k = (2 * Math.PI) / (el.clientWidth * 2.4), now = performance.now();
    st.yaw = yaw0 + (e.clientX - x0) * k;
    const v = (e.clientX - lastX) * k / Math.max(1, now - last) * 1000; st.vel = st.vel * 0.6 + v * 0.4; last = now; lastX = e.clientX;
    st.target = st.yaw; invalidate();
  });
  const up = e => { if (e.pointerId !== id) return; id = null; if (!st.drag) return; st.drag = false;
    st.target = st.yaw + THREE.MathUtils.clamp(st.vel, -12, 12) * 0.22; invalidate(); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}

// ---------------------------------------------------------------- capture modes (stills, comparar.py)
function SoloTub({ id, yaw, setup, bg }) {   // ?foto: no floor shadow (the photos are hand-held), so comparar.py boxes the tub only
  const st = React.useMemo(() => spring(yaw), []);
  return h(React.Fragment, null, h(SharedEnv), h(Cam, { setup }), h(Look), bg ? h('color', { attach: 'background', args: [bg] }) : null,
    h(Tub, { id, st, res: 2048, shadow: !setup, onDrawn: () => setTimeout(() => { window.__ready = true; }, 300) }));
}
function solo(id, yaw, setup, bg) {
  document.body.innerHTML = '<div id="solo"></div>';
  const host = document.getElementById('solo');
  const w = +(Q.get('w') || 520), hh = +(Q.get('h') || 600);
  Object.assign(document.documentElement.style, { background: bg ? bg : 'transparent' });
  Object.assign(document.body.style, { margin: 0, background: 'transparent' });
  Object.assign(host.style, setup ? { position: 'fixed', inset: 0 } : { width: w + 'px', height: hh + 'px' });
  createRoot(host).render(h(Canvas, { frameloop: 'always', dpr: 1, gl: { antialias: true, alpha: true, preserveDrawingBuffer: true },
    onCreated: ({ gl }) => { RENDERER = gl; gl.toneMapping = THREE.NeutralToneMapping; gl.setClearColor(0x000000, 0); } },
    h(SoloTub, { id, yaw, setup, bg })));
}
// the reference photos' cameras (medidas.json -> camaras_foto), as r3f-boot.html?cam=foto
const FOTO = { 'creatina': [19.7, 7.28, -8.1], 'colageno': [18.4, 5.51, -6.2], 'colageno-berry': [15.1, 4.71, 2.2], 'electrolitos': [25.7, 10.05, -23.6] };
const fotoCam = id => cam => { const [d, y, p] = FOTO[id]; cam.fov = 60; cam.near = 1; cam.far = 200; cam.position.set(0, y, d);
  cam.lookAt(0, y + d * Math.tan(THREE.MathUtils.degToRad(p)), 0); cam.updateProjectionMatrix(); };

const PAGE = !Q.has('still') && !Q.has('foto');
if (PAGE) IDS.forEach(id => label(id, 1024));   // card labels start now (this module is imported from <head>), before the DOM exists
function init() {
  if (Q.has('still')) solo(Q.get('still'), IDLE + (Q.get('lado') === 'reverso' ? Math.PI : 0));
  else if (Q.has('foto')) solo(Q.get('foto'), 0, fotoCam(Q.get('foto')), '#f0efe8');
  else {
    const cards = [...document.querySelectorAll('.slot[data-slot="card"]')];
    const minis = [...document.querySelectorAll('.slot[data-slot="mini"]')];
    const lineup = document.getElementById('lineup');
    glue();
    createRoot(document.getElementById('gl')).render(h(App, { cards, minis, lineup }));
    wire(cards, minis, lineup); wireBench();
    document.querySelector('[data-m="views"]').textContent = cards.length + minis.length + 2;
    Promise.all(IDS.map(id => label(id, 1024).ready)).then(() => {
      setTimeout(() => { window.__ready = true; fillHere(); }, 400);
    });
    M.tris = TRIS;
    if (Q.has('bench')) Promise.all(IDS.map(id => label(id, 1024).ready)).then(() => setTimeout(() => bench(5000), 800));
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
