// Variant C · Mostrador — the 3D scene (loaded by ../c.html only when WebGL is on; see ../../BRIEF-BOTES.md). Units: cm.
import React, { Suspense, useMemo, useRef, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { Canvas, useThree, useFrame, useLoader } from '@react-three/fiber';
// only drei's reflector (its own file: the full drei index drags in three-stdlib, hls.js, troika… ≈ 1.5 MB)
import { MeshReflectorMaterial } from '@react-three/drei/core/MeshReflectorMaterial.js';

const h = React.createElement;
const store = window.store;
const q = new URLSearchParams(location.search);
const BAKE = q.get('bake');                  // scene | card | foto  (stills + comparar.py captures)
const BID = q.get('id') || 'creatina';
const BYAW = +(q.get('yaw') || 0);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches && !q.has('motion');
const MOBILE = matchMedia('(max-width: 700px)').matches;
const IDS = ['creatina', 'electrolitos', 'colageno', 'colageno-berry'];

/* ---------- tub geometry (cm, from _kit/medidas.json) ---------- */
const M = { R: 4.5, labelY0: 0.6, labelY1: 8.5, shoulder: 8.95, ringY1: 9.1, ringR: 4.4, lidR: 4.5, lidTop: 10.5, lidCorner: 0.22, baseCorner: 0.3 };
function bodyGeometry() {
  const p = [new THREE.Vector2(0, 0)];
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * Math.PI / 2; p.push(new THREE.Vector2(M.R - M.baseCorner + Math.cos(a) * M.baseCorner, M.baseCorner + Math.sin(a) * M.baseCorner)); }
  p.push(new THREE.Vector2(M.R, M.shoulder - 0.05), new THREE.Vector2(M.R - 0.05, M.shoulder), new THREE.Vector2(M.ringR, M.shoulder), new THREE.Vector2(M.ringR, M.ringY1), new THREE.Vector2(0, M.ringY1));
  return new THREE.LatheGeometry(p, 96, -Math.PI, Math.PI * 2);
}
// lid profile (optionally pushed outwards by `o` for the shrink-wrap shell); the top is subdivided so its UVs carry wrinkles
function lidProfile(o = 0, from = M.ringY1, cap = true) {
  const R = M.lidR + o, top = M.lidTop + o, c = M.lidCorner + o * 0.5;
  const p = [];
  if (o > 0) p.push(new THREE.Vector2(M.R + o, from), new THREE.Vector2(M.R + o, M.ringY1));
  else p.push(new THREE.Vector2(M.ringR, M.ringY1), new THREE.Vector2(R, M.ringY1));
  for (let i = 1; i <= 5; i++) p.push(new THREE.Vector2(R, M.ringY1 + (top - c - M.ringY1) * i / 5));
  for (let i = 1; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; p.push(new THREE.Vector2(R - c + Math.cos(a) * c, top - c + Math.sin(a) * c)); }
  if (cap) for (let i = 1; i <= 6; i++) p.push(new THREE.Vector2((R - c) * (1 - i / 6), top));
  return p;
}
const lidGeometry = () => new THREE.LatheGeometry(lidProfile(0), 96, -Math.PI, Math.PI * 2);
const wrapGeometry = () => new THREE.LatheGeometry(lidProfile(0.03, 8.72, false), 96, -Math.PI, Math.PI * 2);   // side + rounded edge
// the film over the flat top: a disc with planar UVs, so its creases run straight instead of in rings
function wrapTopGeometry() { const g = new THREE.CircleGeometry(M.lidR - M.lidCorner + 0.02, 96); g.rotateX(-Math.PI / 2); g.translate(0, M.lidTop + 0.03, 0); return g; }
function labelGeometry() {
  const hgt = M.labelY1 - M.labelY0;
  const g = new THREE.CylinderGeometry(M.R + 0.012, M.R + 0.012, hgt, 160, 1, true, -Math.PI, Math.PI * 2);
  g.translate(0, M.labelY0 + hgt / 2, 0);
  return g;
}

/* ---------- procedural textures (0 bytes on the wire) ---------- */
// shrink-wrap wrinkles: random streaks -> height -> normal map
function wrinkleNormals() {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, N, N);
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    const y0 = rnd() * N, x0 = rnd() * N, len = 60 + rnd() * 300, tilt = (rnd() - 0.5) * 0.5;
    const v = rnd() > 0.5 ? 255 : 0; x.strokeStyle = `rgba(${v},${v},${v},${0.1 + rnd() * 0.25})`; x.lineWidth = 2 + rnd() * 7;
    for (const dx of [0, -N, N]) { x.beginPath(); x.moveTo(x0 + dx, y0); x.quadraticCurveTo(x0 + dx + len / 2, y0 + tilt * len + (rnd() - 0.5) * 18, x0 + dx + len, y0 + tilt * len * 2); x.stroke(); }
  }
  const b = document.createElement('canvas'); b.width = b.height = N; const bx = b.getContext('2d'); bx.filter = 'blur(3px)'; bx.drawImage(c, 0, 0);
  const hgt = bx.getImageData(0, 0, N, N).data, out = bx.createImageData(N, N), o = out.data, k = 7;
  const H = (i, j) => hgt[(((j + N) % N) * N + ((i + N) % N)) * 4] / 255;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let nx = (H(i - 1, j) - H(i + 1, j)) * k, ny = (H(i, j - 1) - H(i, j + 1)) * k, nz = 1; const l = Math.hypot(nx, ny, nz);
    const p = (j * N + i) * 4; o[p] = (nx / l * 0.5 + 0.5) * 255; o[p + 1] = (ny / l * 0.5 + 0.5) * 255; o[p + 2] = (nz / l * 0.5 + 0.5) * 255; o[p + 3] = 255;
  }
  bx.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(b); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); t.colorSpace = THREE.NoColorSpace;
  return t;
}
// the kitchen behind the counter in the owner's photo: cream worktop + clutter on top, dark wood doors, steel bar handles; blurred
const KW = 460, KH = 150, KY0 = -70;              // backdrop plane size in cm and its bottom edge (world y)
function kitchen() {
  const W = 2048, Hh = 680, c = document.createElement('canvas'); c.width = W; c.height = Hh;
  const x = c.getContext('2d'); const sx = W / KW, sy = Hh / KH;
  const X = cm => (cm + KW / 2) * sx, Y = cm => (KH - (cm - KY0)) * sy;     // world (x, y) -> canvas px
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const g = x.createLinearGradient(0, 0, 0, Hh);
  g.addColorStop(0, '#4a4641'); g.addColorStop(1, '#0b0908'); x.fillStyle = g; x.fillRect(0, 0, W, Hh);
  // clutter + wall above the worktop (y > 18)
  for (let i = 0; i < 90; i++) { const cx = X(-KW / 2 + rnd() * KW), cy = Y(19 + rnd() * 30), w = (6 + rnd() * 22) * sx, hh = (4 + rnd() * 16) * sy;
    const l = 50 + rnd() * 150; x.fillStyle = `rgba(${l + 10},${l + 6},${l},${0.3 + rnd() * 0.5})`; x.fillRect(cx, cy - hh, w, hh); }
  // worktop edge: cream, lit
  const wt = x.createLinearGradient(0, Y(19), 0, Y(14.5)); wt.addColorStop(0, '#a29d95'); wt.addColorStop(0.5, '#e2ddd4'); wt.addColorStop(1, '#8a857d');
  x.fillStyle = wt; x.fillRect(0, Y(19), W, Y(14.5) - Y(19));
  // doors: dark brown wood, 45 cm wide, gaps between them
  const doorW = 46;
  for (let d = -KW / 2; d < KW / 2; d += doorW) {
    const dg = x.createLinearGradient(0, Y(14.5), 0, Y(KY0)); dg.addColorStop(0, '#2e2420'); dg.addColorStop(0.35, '#211915'); dg.addColorStop(1, '#0d0a09');
    x.fillStyle = dg; x.fillRect(X(d) + 2.2 * sx, Y(14.5), (doorW - 1.2) * sx, Y(KY0) - Y(14.5));
    // wood grain streaks
    for (let k = 0; k < 14; k++) { x.fillStyle = `rgba(${rnd() > 0.5 ? '90,60,40' : '10,6,4'},${0.05 + rnd() * 0.08})`; x.fillRect(X(d + 1 + rnd() * (doorW - 2)), Y(14), (0.4 + rnd() * 1.6) * sx, Y(KY0) - Y(14)); }
    // vertical steel handles near the door edge (both sides of a pair)
    const hx = (d / doorW) % 2 === 0 ? d + doorW - 4.5 : d + 3.5;
    const hg = x.createLinearGradient(X(hx), 0, X(hx + 1.6), 0); hg.addColorStop(0, '#6a6661'); hg.addColorStop(0.45, '#e4e0da'); hg.addColorStop(1, '#55524e');
    x.fillStyle = hg; x.fillRect(X(hx), Y(10), 1.6 * sx, (Y(-12) - Y(10)));
  }
  // an overhead light pool on the doors, warm
  const pool = x.createRadialGradient(X(-40), Y(6), 10, X(-40), Y(6), 120 * sx); pool.addColorStop(0, 'rgba(255,205,150,.08)'); pool.addColorStop(1, 'rgba(255,190,120,0)');
  x.fillStyle = pool; x.fillRect(0, 0, W, Hh);
  const b = document.createElement('canvas'); b.width = W; b.height = Hh; const bx = b.getContext('2d'); bx.filter = 'blur(7px)'; bx.drawImage(c, 0, 0);
  const t = new THREE.CanvasTexture(b); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ---------- one tub ---------- */
const GEO = { body: null };
function geos() { if (!GEO.body) Object.assign(GEO, { body: bodyGeometry(), lid: lidGeometry(), wrap: wrapGeometry(), wrapTop: wrapTopGeometry(), label: labelGeometry() }); return GEO; }
let WRINKLE = null;
const wrinkles = () => WRINKLE || (WRINKLE = wrinkleNormals());

function useLabelMaterial(id) {
  const gl = useThree(s => s.gl);
  const [map, mask] = useLoader(THREE.TextureLoader, [`c/${id}-2048.webp`, `c/${id}-mask.webp`]);
  return useMemo(() => {
    const an = gl.capabilities.getMaxAnisotropy();
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = an; map.needsUpdate = true;
    mask.colorSpace = THREE.NoColorSpace; mask.anisotropy = an; mask.needsUpdate = true;
    return new THREE.MeshPhysicalMaterial({
      map, roughness: 1, roughnessMap: mask, metalness: 1, metalnessMap: mask,      // satin paper; rims metallic + smoother
      iridescence: 1, iridescenceMap: mask, iridescenceIOR: 1.45, iridescenceThicknessRange: [260, 620],
      specularIntensity: 0.55, clearcoat: 0.12, clearcoatRoughness: 0.45,
    });
  }, [map, mask, gl]);
}
// the focused tub swaps in its 4096 label so the back panels read
function upgradeLabel(mat, id, gl) {
  if (mat.userData.hi) return; mat.userData.hi = true;
  new THREE.TextureLoader().load(`c/${id}-4096.webp`, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = gl.capabilities.getMaxAnisotropy(); const old = mat.map; mat.map = t; mat.needsUpdate = true; old.dispose(); });
}

const MAT = {};
function sharedMats() {
  if (MAT.body) return MAT;
  MAT.body = new THREE.MeshPhysicalMaterial({ color: '#0d0d0d', roughness: 0.78, specularIntensity: 0.5 });
  MAT.lid = new THREE.MeshPhysicalMaterial({ color: '#0b0b0b', roughness: 0.38, specularIntensity: 0.8 });   // the gloss on top comes from the wrap
  // shrink wrap: additive, specular only (black diffuse), smooth, with wrinkle normals -> broken glossy streaks
  MAT.wrap = new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: 0.07, metalness: 0, specularIntensity: 1, ior: 1.75, /* F0 ~ 0.07: film over a glossy lid */ normalMap: wrinkles(), normalScale: new THREE.Vector2(0.55, 0.55),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 1.4 });
  const top = wrinkles().clone(); top.repeat.set(0.9, 0.9); top.offset.set(0.3, 0.1); top.rotation = 0.6; top.needsUpdate = true;
  MAT.wrapTop = MAT.wrap.clone(); MAT.wrapTop.normalMap = top; MAT.wrapTop.normalScale = new THREE.Vector2(0.45, 0.45);
  return MAT;
}

const Tub = React.forwardRef(function Tub({ id, matRef, ...props }, ref) {
  const g = geos(), m = sharedMats(), label = useLabelMaterial(id);
  useEffect(() => { if (matRef) matRef.current = label; }, [label]);
  return h('group', { ...props, ref },
    h('mesh', { geometry: g.body, material: m.body }),
    h('mesh', { geometry: g.label, material: label }),
    h('mesh', { geometry: g.lid, material: m.lid }),
    h('mesh', { geometry: g.wrap, material: m.wrap, renderOrder: 2 }),
    h('mesh', { geometry: g.wrapTop, material: m.wrapTop, renderOrder: 2 }));
});

/* ---------- layouts: where the four tubs stand (cm, counter plane y = 0) ---------- */
// left -> right like the photo: Colágeno, Electrolitos, Creatina, Berry (outer two closer, as in the photo)
const ORDER = [2, 1, 0, 3];
const LAYOUT = {
  wide: { slots: [[-15.6, 4.2, 9], [-5.2, -3.6, 3], [5.2, -3.6, -4], [15.6, 4.2, -11]], half: [27, 10.5], target: [0, 4.2, 0], pitch: -22, focusZ: 13 },
  tall: { slots: [[-5.25, 5, 8], [-5.0, -14, 3], [5.0, -14, -4], [5.25, 5, -10]], half: [11.4, 14.5], target: [0, 4.0, -3], pitch: -31, focusZ: 12 },
};
// ?layout=foto: the owner's photo itself (3 tubs, Creatina parked off-frame), only for the side-by-side check
LAYOUT.foto = { slots: [[-9.8, 5.5, 14], [0, -3.5, 2], [60, -40, 0], [10.4, 5.5, -32]], half: [18.5, 10.5], target: [0, 4.6, 0], pitch: -24, focusZ: 13, fov: 46 };
const layoutFor = aspect => q.get('layout') === 'foto' ? LAYOUT.foto : aspect < 0.9 ? LAYOUT.tall : LAYOUT.wide;
const D2R = Math.PI / 180;
const damp = (a, b, k, dt) => RM ? b : a + (b - a) * (1 - Math.exp(-k * dt));

/* camera pose -> position/target, fitted to the viewport */
function pose(L, aspect, fov, focusPos, f, px, py, sc) {
  const vt = Math.tan(fov * D2R / 2), ht = vt * aspect;
  // overview: fit the layout box
  const dOver = Math.max(L.half[0] / ht, L.half[1] / vt);
  const tO = new THREE.Vector3(...L.target), pO = -L.pitch * D2R;
  // focus: the tub fills ~70 % of the height (or the width on phones)
  const tall = aspect < 0.9, dFoc = tall ? Math.max(10.5 / vt, 7.6 / ht) : Math.max(8.8 / vt, 6.6 / ht);
  const tF = new THREE.Vector3(focusPos.x, tall ? 5.9 : 3.9, focusPos.z), pF = 12 * D2R;
  const t = tO.lerp(tF, f), d = dOver + (dFoc - dOver) * f, pitch = pO + (pF - pO) * f + py * 1.6 * D2R + sc * 6 * D2R;
  const yaw = px * 3.2 * D2R;
  const pos = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(d * (1 + sc * 0.12)).add(t);
  return { pos, t };
}

const input = { px: 0, py: 0, sc: 0 };
function Lineup() {
  const { camera, size, gl, invalidate } = useThree();
  const groups = useRef([]), mats = IDS.map(() => useRef());
  const st = useRef(IDS.map(() => ({ x: 0, z: 0, yaw: 0, extra: 0, lift: 0, init: false })));
  const anim = useRef({ f: 0, px: 0, py: 0, sc: 0, side: 0, focus: -1 });
  const drag = useRef(null);
  const [hover, setHover] = useState(-1);
  useEffect(() => { document.body.style.cursor = hover >= 0 ? 'pointer' : ''; }, [hover]);
  useEffect(() => { const f = () => invalidate(); store.listeners.add(f); return () => store.listeners.delete(f); }, []);

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 20), aspect = size.width / size.height, L = layoutFor(aspect), a = anim.current;
    const focusPos = new THREE.Vector3(0, 0, L.focusZ);
    a.f = damp(a.f, store.focus >= 0 ? 1 : 0, 3.2, dt);
    a.px = damp(a.px, RM ? 0 : input.px, 2.5, dt); a.py = damp(a.py, RM ? 0 : input.py, 2.5, dt); a.sc = damp(a.sc, RM ? 0 : input.sc, 4, dt);
    // side changes always turn the same way (+180°)
    if (store.focus !== a.focus) { a.focus = store.focus; a.side = 0; }
    if (store.side !== a.side && store.focus >= 0) { st.current[store.focus].extra += Math.PI; a.side = store.side; }
    const fov = L.fov || 28; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const cam = pose(L, aspect, camera.fov, focusPos, a.f, a.px, a.py, a.sc);
    camera.position.copy(cam.pos); camera.lookAt(cam.t);
    let moving = Math.abs(a.f - (store.focus >= 0 ? 1 : 0)) > 0.002 || Math.abs(a.px - input.px) + Math.abs(a.py - input.py) + Math.abs(a.sc - input.sc) > 0.002;
    IDS.forEach((id, i) => {
      const s = st.current[i], slot = L.slots[ORDER.indexOf(i)], foc = store.focus === i, grp = groups.current[i];
      if (!grp) return;
      const tx = foc ? focusPos.x : slot[0], tz = foc ? focusPos.z : slot[1];
      // face the (overview) camera from where the tub stands, plus the slot's own small turn
      const face = foc ? 0 : slot[2] * D2R;
      if (!foc && s.extra % (2 * Math.PI) !== 0) s.extra = Math.ceil(s.extra / (2 * Math.PI) - 1e-6) * 2 * Math.PI; // finish the turn forwards
      const dragYaw = foc && drag.current ? drag.current.yaw : 0;
      const tyaw = face + s.extra + dragYaw;
      if (!s.init) { s.x = tx; s.z = tz; s.yaw = tyaw; s.init = true; }
      s.x = damp(s.x, tx, 3.4, dt); s.z = damp(s.z, tz, 3.4, dt); s.yaw = drag.current && foc ? tyaw : damp(s.yaw, tyaw, 3.0, dt);
      s.lift = damp(s.lift, hover === i && !foc ? 1 : 0, 8, dt);
      grp.position.set(s.x, 0, s.z); grp.rotation.y = s.yaw;
      grp.scale.setScalar(1 + s.lift * 0.015);
      if (Math.abs(s.x - tx) + Math.abs(s.z - tz) + Math.abs(s.yaw - tyaw) > 0.002) moving = true;
      if (foc && mats[i].current) upgradeLabel(mats[i].current, id, gl);
    });
    if (moving) invalidate();
    if (!window.__ready && state.clock.elapsedTime > 0.6) window.__ready = true;
  });

  const onDown = i => e => { if (store.focus !== i) return; e.stopPropagation(); drag.current = { x0: e.clientX, yaw: 0, moved: false };
    e.target.setPointerCapture?.(e.pointerId); };
  const onMove = i => e => { const d = drag.current; if (!d || store.focus !== i) return; const dx = e.clientX - d.x0; if (Math.abs(dx) > 6) d.moved = true; d.yaw = dx * 0.012; invalidate(); };
  const onUp = i => e => { const d = drag.current; if (!d) return; drag.current = null;
    if (d.moved) { const s = st.current[i], n = Math.round(d.yaw / Math.PI); s.yaw = s.yaw; s.extra += d.yaw; // keep where it was let go, then snap to front/back
      const snapped = Math.round(s.extra / Math.PI) * Math.PI; s.extra = snapped; const side = ((Math.round(snapped / Math.PI) % 2) + 2) % 2;
      anim.current.side = side; store.set({ side }); d.cancelClick = true; lastDragUp = performance.now(); } };
  const onClick = i => e => { e.stopPropagation(); if (performance.now() - lastDragUp < 250) return;
    if (store.focus === i) store.set({ focus: -1, side: 0 });          // click again: back to the line
    else store.set({ focus: i, side: 1 });                              // bring it forward, turned to show the back
  };
  return h('group', null, IDS.map((id, i) => h(Tub, { key: id, id, matRef: mats[i], ref: el => groups.current[i] = el,
    onClick: onClick(i), onPointerDown: onDown(i), onPointerMove: onMove(i), onPointerUp: onUp(i),
    onPointerOver: e => { e.stopPropagation(); setHover(i); }, onPointerOut: () => setHover(-1) })));
}
let lastDragUp = 0;

/* ---------- the room ---------- */
function Room() {
  const tex = useMemo(kitchen, []);
  return h('group', null,
    h('mesh', { position: [0, KY0 + KH / 2 - 22, -125] }, h('planeGeometry', { args: [KW, KH] }), h('meshBasicMaterial', { map: tex, fog: false })),
  );
}
function Counter() {
  return h('mesh', { rotation: [-Math.PI / 2, 0, 0], position: [0, 0, 20] },
    h('planeGeometry', { args: [300, 130] }),
    h(MeshReflectorMaterial, { resolution: MOBILE ? 512 : 1024, blur: [320, 110], mixBlur: 0.9, mixStrength: 1.35, mixContrast: 1.0, mirror: 1,
      roughness: 0.6, depthScale: 1.2, minDepthThreshold: 0.4, maxDepthThreshold: 1.3, depthToBlurRatioBias: 0.25,
      color: '#4a4541', metalness: 0.35 }));
}
// far edge of the counter: a thin lit bevel line where it meets the dark beyond
function CounterEdge() {
  return h('mesh', { position: [0, -0.4, -45.2] }, h('boxGeometry', { args: [300, 0.8, 0.4] }), h('meshStandardMaterial', { color: '#1a1714', roughness: 0.4 }));
}
// warm, dim indoor light: a ceiling panel + a wall bounce + a window behind the camera (reflections) and a soft key (shading)
// image-based light without drei's Environment: a few emissive panels rendered once into a PMREM cube (like drei's
// Lightformers, colour x intensity, not tone-mapped). Children are <Former>s; nothing here is drawn in the visible scene.
function Former({ form = 'rect', intensity = 1, color = '#fff', position, rotation = [0, 0, 0], scale = 1 }) {
  return { form, intensity, color, position, rotation, scale };   // read as data by RoomEnv, never mounted
}
function RoomEnv({ bg, children }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const room = new THREE.Scene(); room.background = new THREE.Color(bg);
    React.Children.toArray(children).filter(Boolean).forEach(el => {
      const f = Former(el.props);
      const geo = f.form === 'circle' ? new THREE.CircleGeometry(1, 48) : new THREE.PlaneGeometry(1, 1);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(f.color).multiplyScalar(f.intensity), side: THREE.DoubleSide, toneMapped: false }));
      m.position.set(...f.position); m.rotation.set(...f.rotation);
      const sc = Array.isArray(f.scale) ? f.scale : [f.scale, f.scale, 1]; m.scale.set(sc[0], sc[1], sc[2] || 1);
      room.add(m);
    });
    const pm = new THREE.PMREMGenerator(gl), env = pm.fromScene(room, 0, 0.5, 1000).texture;
    scene.environment = env;
    return () => { scene.environment = null; env.dispose(); pm.dispose(); room.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); };
  }, [gl, scene, bg]);
  return null;
}
function Lights({ card }) {
  return h(React.Fragment, null,
    h(RoomEnv, { bg: card ? '#5e5a54' : '#0e0b09' },
      h(Former, { form: 'rect', intensity: card ? 2.2 : 1.5, color: card ? '#faf8f4' : '#fff1de', position: [0, 70, 15], rotation: [Math.PI / 2, 0, 0], scale: [60, 22, 1] }),
      h(Former, { form: 'rect', intensity: card ? 4 : 7, color: '#fbf4ea', position: [0, 36, 90], rotation: [0, Math.PI, 0], scale: [170, 24, 1] }),
      h(Former, { form: 'rect', intensity: 1.0, color: '#b3ada4', position: [0, 52, -110], scale: [320, 90, 1] }),     // the lit room behind: what the lid tops reflect
      // the ceiling light mirrored in the glossy counter in front of the tubs: what the vertical lid sides actually reflect
      h(Former, { form: 'rect', intensity: card ? 2.6 : 4.6, color: card ? '#f4f2ee' : '#efe2cf', position: [0, -34, 85], rotation: [-0.38, Math.PI, 0], scale: [150, 26, 1] }),
      h(Former, { form: 'circle', intensity: 6, color: '#fff1dc', position: [-38, 55, 45], scale: 7 }),
      // cards only: two tall studio strips -> vertical highlights down the tub's edges
      card ? h(Former, { form: 'rect', intensity: 2.6, color: '#ffffff', position: [-55, 15, 35], rotation: [0, 1.0, 0], scale: [12, 70, 1] }) : null,
      card ? h(Former, { form: 'rect', intensity: 1.8, color: '#ffffff', position: [55, 15, 35], rotation: [0, -1.0, 0], scale: [12, 70, 1] }) : null,
      h(Former, { form: 'rect', intensity: card ? 1.2 : 0.5, color: '#ffe7c7', position: [90, 20, 10], rotation: [0, -Math.PI / 2, 0], scale: [60, 30, 1] })),
    h('ambientLight', { intensity: 0.2, color: '#ffe8d0' }),
    h('spotLight', { position: [-30, 75, 55], angle: 0.6, penumbra: 1, intensity: card ? 3.0 : 2.3, decay: 0, color: card ? '#fff4e6' : '#ffeacc' }),
    h('directionalLight', { position: [40, 30, 30], intensity: card ? 0.6 : 0.55, color: '#ffe9cc' }));
}

/* ---------- interaction inputs: pointer + scroll parallax, pause off-screen ---------- */
function Driver() {
  const { setFrameloop, invalidate } = useThree();
  useEffect(() => {
    const hero = document.getElementById('hero');
    const pm = e => { const r = hero.getBoundingClientRect(); input.px = ((e.clientX - r.left) / r.width - 0.5) * 2; input.py = ((e.clientY - r.top) / r.height - 0.5) * 2; invalidate(); };
    const sc = () => { const r = hero.getBoundingClientRect(); input.sc = Math.min(1, Math.max(0, -r.top / r.height)); invalidate(); };
    hero.addEventListener('pointermove', pm); addEventListener('scroll', sc, { passive: true });
    const io = new IntersectionObserver(([en]) => setFrameloop(en.isIntersecting ? (RM ? 'demand' : 'always') : 'never'));
    io.observe(hero);
    return () => { hero.removeEventListener('pointermove', pm); removeEventListener('scroll', sc); io.disconnect(); };
  }, []);
  return null;
}

/* ---------- optional depth of field: vanilla postprocessing 6.36 (lazy; ~110 KB). The @react-three/postprocessing
   wrapper was tried first (2.16.3, same ?deps= set: one three, one fiber) but it pulls three-stdlib + maath, ~1.2 MB. ---------- */
let PPM = null;
const DOF_T = new THREE.Vector3();
function Dof() {
  const { gl, scene, camera, size } = useThree();
  const [pp, setPP] = useState(PPM);
  useEffect(() => { if (!PPM) import('postprocessing').then(m => { PPM = m; setPP(m); }); }, []);
  const comp = useMemo(() => {
    if (!pp) return null;
    const c = new pp.EffectComposer(gl, { multisampling: 4, frameBufferType: THREE.HalfFloatType });
    c.addPass(new pp.RenderPass(scene, camera));
    const dof = new pp.DepthOfFieldEffect(camera, { worldFocusDistance: 60, worldFocusRange: 26, bokehScale: 1.4, height: 540 });
    c.addPass(new pp.EffectPass(camera, dof, new pp.ToneMappingEffect({ mode: pp.ToneMappingMode.NEUTRAL })));
    return { c, dof };
  }, [pp, gl, scene, camera]);
  useEffect(() => { if (!comp) return; const prev = gl.toneMapping; gl.toneMapping = THREE.NoToneMapping;   // the effect pass tone-maps instead
    return () => { gl.toneMapping = prev; comp.c.dispose(); }; }, [comp]);
  useEffect(() => { comp && comp.c.setSize(size.width, size.height); }, [comp, size]);
  useFrame((st, dtRaw) => {          // priority 1: this component renders the frame
    if (!comp) { st.gl.render(st.scene, st.camera); return; }
    const dt = Math.min(dtRaw, 0.05), L = layoutFor(size.width / size.height);
    // focus on the tub in front, or on the middle of the line (a little in front of the axis: the label surface)
    const tz = (store.focus >= 0 ? L.focusZ : (L.slots[1][1] + L.slots[0][1]) / 2) + 3;
    DOF_T.set(0, 5, damp(DOF_T.z || tz, tz, 3, dt));
    const f = DOF_T.f = damp(DOF_T.f || 0, store.focus >= 0 ? 1 : 0, 3, dt);
    const e = comp.dof; e.target = null;
    e.cocMaterial.worldFocusDistance = st.camera.position.distanceTo(DOF_T);
    e.cocMaterial.worldFocusRange = 30 - f * 16;
    e.bokehScale = 1.2 + f * 2.6;                                  // line: near-sharp; one tub forward: the rest go soft
    comp.c.render(dt);
  }, 1);
  return null;
}

/* ---------- bake modes ---------- */
// photo camera of the kit's reference front photos (r3f-boot ?cam=foto)
const FOTO = { 'creatina': [19.7, 7.28, -8.1], 'colageno': [18.4, 5.51, -6.2], 'colageno-berry': [15.1, 4.71, 2.2], 'electrolitos': [25.7, 10.05, -23.6] };
function BakeCam() {
  const { camera, size } = useThree();
  useFrame(() => {
    if (BAKE === 'foto') { const [d, y, p] = FOTO[BID]; camera.fov = 60; camera.position.set(0, y, d); camera.lookAt(0, y + d * Math.tan(p * D2R), 0); }
    else { camera.fov = 17; const d = 60; const pt = 11 * D2R; camera.position.set(0, 5.6 + Math.sin(pt) * d, Math.cos(pt) * d); camera.lookAt(0, 5.6, 0); }
    camera.updateProjectionMatrix();
  });
  useFrame((s) => { if (s.clock.elapsedTime > 0.8) window.__ready = true; });
  return null;
}
// soft ground shadow for the card stills: a radial blob (tight contact + wide falloff)
function SoftShadow() {
  const tex = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    let g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(20,18,15,.55)'); g.addColorStop(0.45, 'rgba(20,18,15,.38)'); g.addColorStop(0.62, 'rgba(20,18,15,.12)'); g.addColorStop(1, 'rgba(20,18,15,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }, []);
  return h('mesh', { rotation: [-Math.PI / 2, 0, 0], position: [0, 0.01, 0.4] }, h('planeGeometry', { args: [15.5, 13] }), h('meshBasicMaterial', { map: tex, transparent: true, depthWrite: false, toneMapped: false }));
}
function BakeScene() {
  const card = BAKE === 'card';
  return h(React.Fragment, null,
    h('color', { attach: 'background', args: [card ? '#F1F0EA' : '#f0efe8'] }),
    h(Lights, { card: true }),
    h(BakeCam),
    h(Suspense, { fallback: null }, h(Tub, { id: BID, rotation: [0, -BYAW * D2R, 0] })),
    card ? h(SoftShadow) : null);
}

/* ---------- app ---------- */
function App({ dof }) {
  if (BAKE === 'card' || BAKE === 'foto')
    return h(Canvas, { dpr: 1, gl: { antialias: true, preserveDrawingBuffer: true }, camera: { fov: 17, near: 1, far: 500 },
      onCreated: ({ gl, scene, camera }) => { window.__r3f = { gl, scene, camera }; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = BAKE === 'card' ? 1.35 : 1.15; } }, h(BakeScene));
  return h(Canvas, {
      dpr: BAKE ? 1 : [1, MOBILE ? 2 : 1.75], frameloop: RM ? 'demand' : 'always',
      gl: { antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!BAKE },
      camera: { fov: 28, near: 1, far: 600, position: [0, 20, 60] },
      onCreated: ({ gl, scene, camera }) => { window.__r3f = { gl, scene, camera }; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; scene.fog = new THREE.Fog('#0d0a08', 120, 260); },
    },
    h('color', { attach: 'background', args: ['#0d0a08'] }),
    h(Lights, { card: false }),
    h(Room), h(Counter), h(CounterEdge),
    h(Suspense, { fallback: null }, h(Lineup)),
    BAKE ? null : h(Driver),
    dof ? h(Dof) : null);
}


/* ---------- entry points for c.html ---------- */
let root = null;
export function start(el, { dof = false } = {}) { root = root || createRoot(el); root.render(h(App, { dof })); }
export function setDof(dof) { root && root.render(h(App, { dof })); }
