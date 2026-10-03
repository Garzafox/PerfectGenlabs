// Variant A · Estudio — the real-time product shot (React Three Fiber 8 + three r169, no build, no drei).
// One fixed transparent <Canvas>; every tub slot on the page (hero, line-up, the four cards) is a DOM element whose
// rectangle is scissored out of that canvas and drawn with its own scene + camera. Units are cm, y = 0 is the table.
import React from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { Canvas, useFrame, useThree, createPortal } from '@react-three/fiber';

const h = React.createElement;
const TAU = Math.PI * 2;

/* ---------------------------------------------------------------- measurements (_kit/medidas.json) */
const M = { R: 4.5, baseCorner: 0.3, labelY0: 0.6, labelY1: 8.5, shoulder: 8.95, ringY1: 9.1, ringR: 4.4,
            lidR: 4.5, lidTop: 10.5, lidCorner: 0.22, filmY0: 8.8, ribs: 120, ribDepth: 0.012 };

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const V2 = (x, y) => new THREE.Vector2(x, y);
const arc = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return V2(cx + Math.cos(a) * r, cy + Math.sin(a) * r); });
/* resample a profile evenly by arc length, so lathe v (= point index) is proportional to distance -> textures are not stretched */
function resample(pts, n) {
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const out = []; let j = 1;
  for (let k = 0; k <= n; k++) { const s = L.at(-1) * k / n; while (j < pts.length - 1 && L[j] < s) j++;
    const t = (s - L[j - 1]) / Math.max(1e-9, L[j] - L[j - 1]); out.push(pts[j - 1].clone().lerp(pts[j], Math.min(1, Math.max(0, t)))); }
  return out;
}

/* ---------------------------------------------------------------- geometry */
function bodyGeometry(seg = 192) {      // base corner r 0.3, straight wall (taper < 1 %), small round into the ring at the shoulder
  const p = [V2(0, 0), ...arc(M.R - M.baseCorner, M.baseCorner, M.baseCorner, -Math.PI / 2, 0, 12),
    V2(M.R, M.shoulder - 0.06), ...arc(M.R - 0.06, M.shoulder - 0.06, 0.06, 0, Math.PI / 2, 4), V2(M.ringR, M.shoulder), V2(0, M.shoulder)];
  return new THREE.LatheGeometry(p, seg, -Math.PI, TAU);
}
function ringGeometry(seg = 192) {      // the recessed lid/body ring, Ø 8.8 x 0.15: reads as a dark line
  const g = new THREE.CylinderGeometry(M.ringR, M.ringR, M.ringY1 - M.shoulder, seg, 1, true, -Math.PI, TAU);
  g.translate(0, (M.shoulder + M.ringY1) / 2, 0); return g;
}
function labelGeometry(seg = 256) {     // open cylinder just proud of the wall; thetaStart = -PI puts u = 0.5 (front) on +Z
  const hgt = M.labelY1 - M.labelY0;
  const g = new THREE.CylinderGeometry(M.R + 0.012, M.R + 0.012, hgt, seg, 1, true, -Math.PI, TAU);
  g.translate(0, M.labelY0 + hgt / 2, 0); return g;
}
/* Lid: lathe with real knurl ribs on the side band (120 ribs, 0.025 cm: under the shrink wrap they are barely visible,
   as in the photos). Normals on the ribbed band are analytic, so there is no lathe-seam crease. */
function lidGeometry(seg = 720, ribs = true) {
  const y0 = M.ringY1, yt = M.lidTop, R = M.lidR, c = M.lidCorner;
  const side = [9.16, 9.2, 9.24, 9.31, 9.34, 9.37, 9.4, 9.6, 9.8, 10.0, 10.12, 10.16, 10.2];
  const groove = y => (Math.abs(y - 9.34) < 0.001 ? -0.03 : 0);       // the faint line low on the lid side (photos)
  const p = [V2(M.ringR - 0.02, y0), V2(R - 0.035, y0), ...arc(R - 0.035, y0 + 0.035, 0.035, -Math.PI / 2, 0, 3),
    ...side.map(y => V2(R + groove(y), y)), V2(R, yt - c), ...arc(R - c, yt - c, c, 0, Math.PI / 2, 10), V2(R - c - 0.001, yt)];
  const g = new THREE.LatheGeometry(p, seg, -Math.PI, TAU);
  if (!ribs) return g;
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  const band = y => { const a = THREE.MathUtils.smoothstep(y, 9.4, 9.48), b = 1 - THREE.MathUtils.smoothstep(y, 10.12, 10.2); return a * b; };
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), b = band(y); if (b <= 0) continue;
    const phi = -Math.PI + uv.getX(i) * TAU, sn = Math.sin(phi), cs = Math.cos(phi);
    const r = R + M.ribDepth * b * (0.5 + 0.5 * Math.cos(M.ribs * phi)), dr = -M.ribDepth * b * 0.5 * M.ribs * Math.sin(M.ribs * phi);
    pos.setXYZ(i, r * sn, y, r * cs);
    const k = dr / r; const nx = sn - cs * k, nz = cs + sn * k, l = Math.hypot(nx, nz);   // n_radial - t * r'/r
    nor.setXYZ(i, nx / l, 0, nz / l);
  }
  return g;
}
function lidTopGeometry(seg = 192) {    // the bare top of the lid inside the shrink band's opening: matte, slightly dusty plastic
  const g = new THREE.CircleGeometry(M.lidR - M.lidCorner, seg); g.rotateX(-Math.PI / 2); g.translate(0, M.lidTop, 0); return g;
}
/* Shrink-wrap film: a shell 0.03 cm off the lid, from y 8.8 (over the body band and the ring) across the whole top.
   Its silhouette is made slightly lumpy with periodic noise; the lathe normals are kept (wrinkles come from the normal map). */
const FILM_IN = 3.55;            // inner radius of the band's opening on the top (line-up photo: inner/outer ellipse ≈ 0.79)
function filmProfile() {
  const t = 0.03, R = M.lidR + t, c = M.lidCorner + t, yt = M.lidTop + t;
  return [V2(M.R + 0.004, M.filmY0 - 0.02), V2(R, M.filmY0 + 0.02), V2(R, yt - c), ...arc(R - c, yt - c, c, 0, Math.PI / 2, 12), V2(FILM_IN, yt + 0.01), V2(FILM_IN - 0.03, yt - 0.02)];
}
const filmLen = (() => { const p = filmProfile(); let L = 0; for (let i = 1; i < p.length; i++) L += p[i].distanceTo(p[i - 1]); return L; })();
function filmGeometry(seg = 256, rows = 90) {
  const R = M.lidR + 0.03, c = M.lidCorner + 0.03;
  const g = new THREE.LatheGeometry(resample(filmProfile(), rows), seg, -Math.PI, TAU);
  const r = rng(7), waves = Array.from({ length: 9 }, () => ({ k: 2 + Math.floor(r() * 9), f: 1 + r() * 4, p: r() * TAU, a: 0.4 + r() }));
  const n = (phi, s) => waves.reduce((acc, w) => acc + w.a * Math.sin(w.k * phi + w.f * s + w.p), 0) / 6;
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), rad = Math.hypot(x, z), phi = -Math.PI + uv.getX(i) * TAU;
    if (y < M.filmY0 + 0.05) continue;                                  // the film's bottom edge stays tight on the body
    if (rad > R - c * 0.9) { const d = 1 + 0.012 * n(phi, y * 3) / rad; pos.setX(i, x * d); pos.setZ(i, z * d); }
    else pos.setY(i, y + 0.02 * (0.6 + 0.4 * n(phi * 1.7, rad * 3)));    // crinkled annulus stands a little proud
  }
  return g;
}

/* ---------------------------------------------------------------- procedural textures (built in the browser, 0 bytes) */
function canvas2d(w, hh) { const c = document.createElement('canvas'); c.width = w; c.height = hh; return [c, c.getContext('2d', { willReadFrequently: true })]; }
function heightToNormal(hf, w, hh, k, wrapY) {   // OpenGL convention (green = +v); canvas row 0 is v = 1
  const [c, x] = canvas2d(w, hh), img = x.createImageData(w, hh), d = img.data;
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
    const il = (i - 1 + w) % w, ir = (i + 1) % w, ju = wrapY ? (j - 1 + hh) % hh : Math.max(0, j - 1), jd = wrapY ? (j + 1) % hh : Math.min(hh - 1, j + 1);
    const dx = (hf[j * w + ir] - hf[j * w + il]) * 0.5 * k, dv = (hf[jd * w + i] - hf[ju * w + i]) * 0.5 * k;
    const l = Math.hypot(dx, dv, 1), o = (j * w + i) * 4;
    d[o] = (-dx / l * 0.5 + 0.5) * 255; d[o + 1] = (dv / l * 0.5 + 0.5) * 255; d[o + 2] = (1 / l * 0.5 + 0.5) * 255; d[o + 3] = 255;
  }
  x.putImageData(img, 0, 0); return c;
}
function grainTexture() {      // fine tileable grain (paper / moulded plastic)
  const w = 256, r = rng(3), hf = new Float32Array(w * w);
  for (let o = 0; o < 3; o++) { const s = [4, 16, 64][o], a = [0.25, 0.45, 1][o], g = new Float32Array((s + 1) * (s + 1)).map(() => r());
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const fx = i / w * s, fy = j / w * s, x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0;
      const G = (a1, b1) => g[(b1 % s) * (s + 1) + (a1 % s)];
      hf[j * w + i] += a * ((G(x0, y0) * (1 - tx) + G(x0 + 1, y0) * tx) * (1 - ty) + (G(x0, y0 + 1) * (1 - tx) + G(x0 + 1, y0 + 1) * tx) * ty); } }
  for (let i = 0; i < hf.length; i++) hf[i] += r() * 0.35;
  const t = new THREE.CanvasTexture(heightToNormal(hf, w, w, 2.2, true));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
/* Shrink-band wrinkles, laid out on the film's lathe UVs (u around; v from the bottom edge, up the side, round the corner
   and over the top to the opening). Side: tight film, gentle horizontal waviness and a few long creases. Corner and top
   annulus: dense crinkles with trapped air (that is the silvery ring in the photos). Returns the normal map plus a
   haze map (colour = milky scatter, alpha = how much the film hides the lid). */
const EXPT = Float32Array.from({ length: 2049 }, (_, i) => Math.exp(-i / 256));
const EXP = t => (t >= 8 ? 0 : EXPT[(t * 256) | 0]);
function filmTextures() {
  const W = 2048, H = 256, hf = new Float32Array(W * H), dens = new Float32Array(W * H), r = rng(11);
  const rowOf = s => (1 - s / filmLen) * H;                             // arc length from the bottom edge -> canvas row
  const rSideTop = rowOf(0.04 + 1.46), rCornerEnd = rowOf(0.04 + 1.46 + 0.39);
  function crease(x, y, ang, len, sig, amp, curl, dn = 0) {
    const rad = Math.ceil(sig * 3), w = amp / (sig * 2.2), is2 = 1 / (2 * sig * sig);
    for (let s = 0; s < len; s++) {
      const taper = Math.max(0, Math.sin(Math.PI * Math.min(1, (s + 0.5) / len))) ** 0.7, xr = Math.round(x), yr = Math.round(y);
      for (let dj = -rad; dj <= rad; dj++) { const yy = yr + dj; if (yy < 0 || yy >= H) continue;
        for (let di = -rad; di <= rad; di++) { const xx = ((xr + di) % W + W) % W, e = EXP(((xr + di - x) ** 2 + (yy - y) ** 2) * is2);
          hf[yy * W + xx] += w * taper * e; if (dn) dens[yy * W + xx] += dn * e * taper; } }
      x += Math.cos(ang); y += Math.sin(ang); ang += (r() - 0.5) * curl;
    }
  }
  const blob = (x, y, rx, ry, amp) => { const Rx = Math.ceil(rx * 2.5), Ry = Math.ceil(ry * 2.5);
    for (let dj = -Ry; dj <= Ry; dj++) { const yy = Math.round(y) + dj; if (yy < 0 || yy >= H) continue;
      for (let di = -Rx; di <= Rx; di++) { const xx = ((Math.round(x) + di) % W + W) % W; hf[yy * W + xx] += amp * Math.exp(-(di * di) / (2 * rx * rx) - (dj * dj) / (2 * ry * ry)); } } };
  const sgn = () => (r() < 0.5 ? -1 : 1);
  // side: long soft horizontal undulations + some long creases
  for (let i = 0; i < 90; i++) blob(r() * W, rSideTop + r() * (H - rSideTop), 30 + r() * 90, 4 + r() * 10, sgn() * (0.6 + r() * 0.8));
  for (let i = 0; i < 46; i++) crease(r() * W, rSideTop + 6 + r() * (H - rSideTop - 12), (r() - 0.5) * 0.35, 60 + r() * 260, 1.2 + r() * 1.4, sgn() * (0.35 + r() * 0.45), 0.03);
  for (let i = 0; i < 26; i++) crease(r() * W, rSideTop + r() * 20, Math.PI / 2 + (r() - 0.5) * 1.2, 10 + r() * 40, 1 + r(), sgn() * 0.5, 0.1);
  // corner + annulus: dense crinkles (also raise the haze density)
  for (let i = 0; i < 900; i++) { const y = r() * (rSideTop + 4); crease(r() * W, y, r() * TAU, 6 + r() * 30, 0.7 + r() * 1.1, sgn() * (0.4 + r() * 0.6), 0.35, 0.5); }
  for (let i = 0; i < 160; i++) crease(r() * W, rCornerEnd + 6, -Math.PI / 2 + (r() - 0.5) * 0.4, 20 + r() * 60, 0.9 + r() * 1.2, sgn() * (0.5 + r() * 0.5), 0.05, 0.6);
  for (let i = 0; i < 60; i++) blob(r() * W, r() * rSideTop, 6 + r() * 14, 4 + r() * 8, sgn() * (0.5 + r() * 0.5));
  const nor = new THREE.CanvasTexture(heightToNormal(hf, W, H, 1.7, false)); nor.wrapS = THREE.RepeatWrapping;
  // haze: low on the tight side, high on the crinkled ring, a bright line at the folded edge of the opening
  const [c, x] = canvas2d(W, H), img = x.createImageData(W, H), d = img.data;
  for (let j = 0; j < H; j++) { const ring = 1 - THREE.MathUtils.smoothstep(j, rCornerEnd - 8, rSideTop + 4), lip = Math.exp(-((j - 2) ** 2) / 6);
    for (let i = 0; i < W; i++) { const k = j * W + i, dn = Math.min(1, dens[k] * 0.6);
      const a = Math.min(0.85, 0.13 + ring * (0.16 + 0.45 * dn) + lip * 0.4), wht = Math.min(1, 0.1 + ring * (0.22 + 0.5 * dn) + lip * 0.5);
      const o = k * 4; d[o] = d[o + 1] = d[o + 2] = wht * a * 255; d[o + 3] = 255; img.data[o + 1] = img.data[o + 1]; dens[k] = a; } }
  x.putImageData(img, 0, 0);
  const haze = new THREE.CanvasTexture(c); haze.colorSpace = THREE.SRGBColorSpace; haze.wrapS = THREE.RepeatWrapping;
  const [c2, x2] = canvas2d(W, H), img2 = x2.createImageData(W, H);
  for (let k = 0; k < W * H; k++) { const v = dens[k] * 255; img2.data[k * 4] = img2.data[k * 4 + 1] = img2.data[k * 4 + 2] = v; img2.data[k * 4 + 3] = 255; }
  x2.putImageData(img2, 0, 0);
  const alpha = new THREE.CanvasTexture(c2); alpha.wrapS = THREE.RepeatWrapping;
  return { nor, haze, alpha };
}
/* Label "ORM": R = iridescence (rim mask), G = roughness (satin paper with soft blotches, black ink a touch smoother,
   metallic rims smoother), B = metalness (rims). Built from the kit's 2048 artwork + rim mask. */
function labelORM(labelImg, rimImg, seed) {
  const w = 2048, hh = 572, [c, x] = canvas2d(w, hh);
  x.drawImage(labelImg, 0, 0, w, hh); const L = x.getImageData(0, 0, w, hh).data;
  x.clearRect(0, 0, w, hh); x.drawImage(rimImg, 0, 0, w, hh); const Rm = x.getImageData(0, 0, w, hh).data;
  const r = rng(seed), gs = 48, gv = 14, g = new Float32Array((gs + 1) * (gv + 1)).map(() => r());
  const out = x.createImageData(w, hh), d = out.data;
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
    const o = (j * w + i) * 4, lum = (0.3 * L[o] + 0.59 * L[o + 1] + 0.11 * L[o + 2]) / 255, rim = Rm[o] / 255;
    const fx = i / w * gs, fy = j / hh * gv, x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0, G = (a, b) => g[b * (gs + 1) + a];
    const n = (G(x0, y0) * (1 - tx) + G(x0 + 1, y0) * tx) * (1 - ty) + (G(x0, y0 + 1) * (1 - tx) + G(x0 + 1, y0 + 1) * tx) * ty;
    const ink = 1 - THREE.MathUtils.smoothstep(lum, 0.12, 0.35);
    let rough = 0.5 - 0.07 * ink + 0.1 * (n - 0.5) + 0.04 * (r() - 0.5);
    rough = rough * (1 - rim) + 0.3 * rim;
    d[o] = rim * 255; d[o + 1] = rough * 255; d[o + 2] = rim * 0.65 * 255; d[o + 3] = 255;
  }
  x.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}
/* Ground shadow, baked once: tight contact occlusion at the base rim + a soft penumbra pushed away from the key light.
   The tub is a cylinder, so its shadow does not change as it turns (no per-frame shadow pass needed). */
function shadowTexture(dx, dz, soft, dark) {
  const N = 512, S = 30, k = N / S, [c, x] = canvas2d(N, N), cx = N / 2, cy = N / 2;
  const pen = x.createRadialGradient(cx + dx * k, cy - dz * k, 3.6 * k, cx + dx * k, cy - dz * k, (4.6 + soft) * k);
  pen.addColorStop(0, `rgba(0,0,0,${0.42 * dark})`); pen.addColorStop(0.45, `rgba(0,0,0,${0.2 * dark})`); pen.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = pen; x.fillRect(0, 0, N, N);
  const ao = x.createRadialGradient(cx, cy, 4.15 * k, cx, cy, 5.3 * k);
  ao.addColorStop(0, `rgba(0,0,0,${0.85 * dark})`); ao.addColorStop(0.25, `rgba(0,0,0,${0.5 * dark})`); ao.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = ao; x.fillRect(0, 0, N, N);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ---------------------------------------------------------------- studio lighting: light panels -> PMREM (no HDRI download) */
const LUZ = {
  estudio: { bg: [0.1, 0.1, 0.1], env: 1.0, shadow: [1.1, 1.6, 3.6, 1],
    panels: [ // [w, h, x, y, z, intensity, colour]
      [60, 60, 0, -9, 0, 0.32, '#ffffff'],     // the sweep bouncing light up
      [10, 12, -8, 5, 10, 4.2, '#fff6ea'],      // key softbox, front left
      [12, 10, 8, 1, 11, 1.7, '#ffffff'],      // fill, front right
      [14, 14, 0, 14, 1, 1.6, '#ffffff'],      // overhead (lid top / film glare)
      [1.6, 18, -10, 3, -6, 5.0, '#ffffff'],   // strip, back left (edge highlight)
      [1.6, 18, 10, 3, -6, 4.0, '#ffffff'],    // strip, back right
      [22, 0.5, 2, 11, 8, 7, '#ffffff'],       // thin overhead tube in front: crisp broken glints in the wrinkles
    ] },
  cocina: { bg: [0.16, 0.16, 0.155], env: 1.35, shadow: [0, 0.5, 2.0, 1.15],
    panels: [
      [20, 7, 0, 13, 3, 5.0, '#fbfbf8'],       // ceiling light above the counter
      [26, 0.7, 0, 9, 4, 12, '#fffaf2'],       // ceiling tube in front (the long glare in the photos)
      [26, 0.7, 0, 9, -5, 6, '#fffaf2'],       // ceiling tube behind
      [40, 14, 0, 4, 18, 0.5, '#e8e2d8'],      // lit wall behind the photographer
      [5, 5, -12, 2, 4, 0.6, '#ffd2a0'],       // warm lamp
      [30, 8, 0, 2, -15, 0.2, '#8a7060'],      // cabinets
      [60, 60, 0, -9, 0, 0.1, '#c8bca8'],      // counter
    ] },
  ventana: { bg: [0.12, 0.13, 0.15], env: 1.0, shadow: [-1.8, 0.6, 4.2, 0.9],
    panels: [
      [10, 12, 13, 4, 3, 4.5, '#eaf2ff'],      // window, right
      [10, 10, -13, 2, 2, 0.5, '#ffe9d2'],     // warm wall bounce
      [60, 60, 0, -9, 0, 0.3, '#ffffff'],
      [14, 14, 0, 14, 0, 0.6, '#f4f8ff'],
    ] },
};
function buildEnv(gl, key) {
  const L = LUZ[key], s = new THREE.Scene();
  s.background = new THREE.Color(...L.bg);
  const geo = new THREE.PlaneGeometry(1, 1);
  for (const [w, hh, x, y, z, I, col] of L.panels) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(I), side: THREE.DoubleSide }));
    m.scale.set(w, hh, 1); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  }
  const pm = new THREE.PMREMGenerator(gl), rt = pm.fromScene(s, 0, 0.1, 100);
  pm.dispose(); s.traverse(o => o.material && o.material.dispose()); geo.dispose();
  return rt.texture;
}

/* ---------------------------------------------------------------- boot */
export async function boot({ P, S, CMP, STILL, syncUI, q }) {
  const loader = new THREE.TextureLoader();
  const SOLO = CMP || !!STILL;
  const load = url => loader.loadAsync(url);
  const imgLoad = url => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const t0 = performance.now();

  const [maps, rims] = await Promise.all([
    Promise.all(P.map(p => load(`a/${p.id}-2048.webp`))),
    Promise.all(P.map(p => imgLoad(`a/${p.id}-rim.webp`))),
  ]);

  const G = { body: bodyGeometry(), ring: ringGeometry(), label: labelGeometry(), lid: lidGeometry(), lidTop: lidTopGeometry(), film: filmGeometry(), shadow: new THREE.PlaneGeometry(30, 30) };
  const tg = performance.now(); const grain = grainTexture(); const tf = performance.now(); const FT = filmTextures(), wrinkle = FT.nor; const to = performance.now();
  const grainBody = grain.clone(); grainBody.repeat.set(36, 18); grainBody.needsUpdate = true;
  const grainLabel = grain.clone(); grainLabel.repeat.set(30, 8.5); grainLabel.needsUpdate = true;
  const orms = P.map((p, i) => labelORM(maps[i].image, rims[i], 20 + i));
  const genT = { grain: Math.round(tf - tg), film: Math.round(to - tf), orm: Math.round(performance.now() - to), load: Math.round(tg - t0) };

  const MAT = {
    body: new THREE.MeshPhysicalMaterial({ color: '#262626', roughness: 0.58, metalness: 0, specularIntensity: 0.55, normalMap: grainBody, normalScale: V2(0.18, 0.18) }),
    ring: new THREE.MeshPhysicalMaterial({ color: '#060606', roughness: 0.9 }),
    lid: new THREE.MeshPhysicalMaterial({ color: '#1c1c1c', roughness: 0.42, specularIntensity: 0.7, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
    // the film adds only its reflection: black base, no base specular, clearcoat with wrinkle normals, silver sheen at grazing
    // angles; premultiplied "film" blending = dst * (1 - opacity) + reflection
    lidTop: new THREE.MeshPhysicalMaterial({ color: '#222222', roughness: 0.55, specularIntensity: 0.6, normalMap: grainBody, normalScale: V2(0.12, 0.12) }),
    film: new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: FT.haze, alphaMap: FT.alpha, roughness: 1, metalness: 0, specularIntensity: 0,
      clearcoat: 1, clearcoatRoughness: 0.035, clearcoatNormalMap: wrinkle, clearcoatNormalScale: V2(1, 1),
      normalMap: wrinkle, normalScale: V2(0.6, 0.6), sheen: 0.35, sheenRoughness: 0.35, sheenColor: new THREE.Color('#9aa3ad'),
      transparent: true, opacity: 1, depthWrite: false, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }),
  };
  const labelMat = (map, orm) => new THREE.MeshPhysicalMaterial({ map, roughness: 1, roughnessMap: orm, metalness: 1, metalnessMap: orm,
    iridescence: 0.4, iridescenceMap: orm, iridescenceIOR: 1.4, iridescenceThicknessRange: [360, 480], iridescenceThicknessMap: orm,
    specularIntensity: 0.8, clearcoat: 0.1, clearcoatRoughness: 0.4, normalMap: grainLabel, normalScale: V2(0.05, 0.05) });
  window.__MAT = MAT;
  const labels = P.map((p, i) => labelMat(maps[i], orms[i]));            // line-up + cards (2048)
  const heroLabel = labelMat(maps[S.idx], orms[S.idx]);                   // hero: upgraded to 4096 for the chosen product
  const shadows = Object.fromEntries(Object.entries(LUZ).map(([k, L]) => [k, shadowTexture(...L.shadow)]));
  const shadowMat = k => new THREE.MeshBasicMaterial({ map: shadows[k], transparent: true, depthWrite: false, toneMapped: false });
  const heroShadow = shadowMat(S.luz), studioShadow = shadowMat('estudio');

  const hi = {}, hiTex = {};                                               // 4096 cache (promises / loaded)
  const RD = { n: SOLO ? 1e9 : 4 };                                        // frames until window.__ready
  function prepMap(t, gl) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = gl.capabilities.getMaxAnisotropy(); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; }
  async function heroHi(gl) {
    const i = S.idx, id = P[i].id;
    if (!hi[id]) hi[id] = load(`a/${id}-4096.webp`).then(t => { prepMap(t, gl); return t; });
    const t = await hi[id]; hiTex[id] = t; if (S.idx === i) { heroLabel.map = t; window.__inv && window.__inv(); }
  }

  const stats = window.__stats = { gen: genT, setup: 0, textures: { label2048: maps[0].image.width + '×' + maps[0].image.height } };

  /* ---------------- React tree ---------------- */
  // small slots (line-up, cards) use a lighter set: no rib geometry (invisible at that size), fewer segments
  const GL = { body: bodyGeometry(96), ring: ringGeometry(96), label: labelGeometry(128), lid: lidGeometry(160, false), lidTop: lidTopGeometry(96), film: filmGeometry(128, 48) };
  function Tub({ mat, groupRef, yaw = 0, x = 0, shadow, lite }) {
    const G0 = lite ? GL : G;
    return h('group', { position: [x, 0, 0] },
      shadow && h('mesh', { geometry: G.shadow, material: shadow, rotation: [-Math.PI / 2, 0, 0], position: [0, 0.003, 0], renderOrder: -1 }),
      h('group', { ref: groupRef, rotation: [0, yaw, 0] },
        h('mesh', { geometry: G0.body, material: MAT.body }),
        h('mesh', { geometry: G0.ring, material: MAT.ring }),
        h('mesh', { geometry: G0.label, material: mat }),
        h('mesh', { geometry: G0.lid, material: MAT.lid }),
        h('mesh', { geometry: G0.lidTop, material: MAT.lidTop }),
        h('mesh', { geometry: G0.film, material: MAT.film, renderOrder: 2 })));
  }

  // per-view camera framing. aspect = w / h of the slot
  const FOTO = { 'creatina': [19.7, 7.28, -8.1, -2.7, -3.3], 'colageno': [18.4, 5.51, -6.2, 3.9, 3.0], 'colageno-berry': [15.1, 4.71, 2.2, -0.6, 0.4], 'electrolitos': [25.7, 10.05, -23.6, 0.7, 0.2] };
  const ROLL = +(q.get('roll') ?? -1);   // medidas.json roll sign is opposite to three's rotateZ (checked against the photos)
  function frameHero(cam, w, hh) {
    if (CMP) {                       // the reference photo's own camera (medidas.json camaras_foto): cm from the base on the axis
      let [d, y, pitch, , roll] = FOTO[P[S.idx].id]; d *= +(q.get('dk') || 1); y += +(q.get('dy') || 0);
      cam.fov = 64; cam.position.set(0, y, d); cam.up.set(0, 1, 0);
      cam.lookAt(0, y + d * Math.tan(pitch * Math.PI / 180), 0); cam.rotateZ(ROLL * roll * Math.PI / 180); return;
    }
    const a = w / hh, f = 22, tn = Math.tan(f * Math.PI / 360), e = S.elev;
    const D = Math.max((10.5 * 1.42 / 2) / tn, (9 * 1.62 / 2) / (tn * a));
    const ty = 5.1;
    cam.fov = f; cam.position.set(0, ty + D * Math.sin(e), D * Math.cos(e)); cam.lookAt(0, ty, 0);
  }
  const LINE_X = [-1.5, -0.5, 0.5, 1.5].map(k => k * 11);
  function frameLine(cam, w, hh) {
    const a = w / hh, f = 16, tn = Math.tan(f * Math.PI / 360), e = 7 * Math.PI / 180;
    const D = Math.max((10.5 * 1.3 / 2) / tn, (46 * 1.08 / 2) / (tn * a)), ty = 5.0;
    cam.fov = f; cam.position.set(0, ty + D * Math.sin(e), D * Math.cos(e)); cam.lookAt(0, ty, 0);
  }
  function frameCard(cam, w, hh) {   // tub ~78 % of the slot height, standing near the bottom like C's drawn tubs
    const a = w / hh, f = 20, tn = Math.tan(f * Math.PI / 360), e = 7 * Math.PI / 180;
    const D = Math.max((10.5 / 0.78 / 2) / tn, (9 / 0.8 / 2) / (tn * a));
    const ty = 5.25 + (0.5 - 0.47) * 2 * D * tn;
    cam.fov = f; cam.position.set(0, ty + D * Math.sin(e), D * Math.cos(e)); cam.lookAt(0, ty, 0);
  }

  function Scenes() {
    const { gl, invalidate } = useThree();
    const heroRef = React.useRef();
    const V = React.useMemo(() => {
      const mk = (el, frame, env) => ({ el, frame, scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(22, 1, 1, 400), env });
      const v = [mk(document.getElementById('heroStage'), frameHero, 'hero')];
      if (!SOLO) { v.push(mk(document.getElementById('lineStage'), frameLine, 'estudio'));
        P.forEach((p, i) => v.push(mk(document.getElementById('card' + i), frameCard, 'estudio'))); }
      return v;
    }, []);
    const envs = React.useRef({});
    const env = k => envs.current[k] || (envs.current[k] = buildEnv(gl, k));
    const applyLuz = () => {
      V.forEach(v => { const k = v.env === 'hero' ? S.luz : v.env; v.scene.environment = env(k); v.scene.environmentIntensity = LUZ[k].env; });
      heroShadow.map = shadows[S.luz]; heroShadow.needsUpdate = true;
    };
    React.useMemo(applyLuz, []);
    React.useEffect(() => {
      window.__inv = invalidate;
      const f = () => { applyLuz(); heroLabel.map = hiTex[P[S.idx].id] || maps[S.idx]; heroLabel.roughnessMap = heroLabel.metalnessMap = heroLabel.iridescenceMap = heroLabel.iridescenceThicknessMap = orms[S.idx];
        heroHi(gl); invalidate(); };
      S.on.add(f);
      const inv = () => invalidate();
      addEventListener('scroll', inv, { passive: true }); addEventListener('resize', inv);
      maps.forEach(t => prepMap(t, gl));
      [...orms, grainBody, grainLabel, FT.nor, FT.haze, FT.alpha].forEach(t => { t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy()); t.needsUpdate = true; });
      if (SOLO) heroHi(gl).then(() => { RD.n = 4; invalidate(); }); else setTimeout(() => heroHi(gl), 1200);
      return () => { S.on.delete(f); removeEventListener('scroll', inv); removeEventListener('resize', inv); };
    }, []);

    const clock = { last: performance.now() };
    function step(now) {                       // hero turntable physics; returns true while something moves
      const dt = Math.min(0.05, (now - clock.last) / 1000); clock.last = now;
      let moving = false;
      if (S.drag) moving = true;
      else if (S.target != null) { const d = S.target - S.yaw; S.yaw += d * (1 - Math.exp(-dt * 7)); if (Math.abs(d) < 0.0015) { S.yaw = S.target; S.target = null; } moving = true; }
      else {
        if (Math.abs(S.yawVel) > 0.01) { S.yaw += S.yawVel * dt; S.yawVel *= Math.exp(-dt * 3.2); moving = true; } else S.yawVel = 0;
        if (S.auto && now > S.resumeAt) { const ramp = Math.min(1, (now - S.resumeAt) / 1500); S.yaw += (TAU / 40) * dt * ramp; moving = true; }
      }
      if (Math.abs(S.elev - S.elevT) > 1e-4) { S.elev += (S.elevT - S.elev) * (1 - Math.exp(-dt * 8)); moving = true; }
      if (heroRef.current) heroRef.current.rotation.y = -S.yaw;
      return moving;
    }
    function draw(g, Wd, H) {                  // scissor every visible slot out of the one canvas
      g.setScissorTest(false); g.clear(true, true, true); g.setScissorTest(true);
      let heroVisible = false;
      for (const v of V) {
        const r = v.el.getBoundingClientRect();
        if (r.bottom <= 0 || r.top >= H || r.right <= 0 || r.left >= Wd || r.width < 4 || r.height < 4) continue;
        if (v.env === 'hero') heroVisible = true;
        const y = H - r.bottom;
        g.setViewport(r.left, y, r.width, r.height); g.setScissor(r.left, y, r.width, r.height);
        v.cam.aspect = r.width / r.height; v.frame(v.cam, r.width, r.height); v.cam.updateProjectionMatrix();
        g.render(v.scene, v.cam);
      }
      g.setScissorTest(false);
      return heroVisible;
    }
    // uncapped cost: n frames back to back, each forced to finish on the GPU with a 1-pixel readback
    window.__bench = (n = 120) => { const px = new Uint8Array(4), c = gl.getContext(), sz = gl.getSize(new THREE.Vector2());
      draw(gl, sz.x, sz.y); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, px);
      const t = performance.now(); for (let i = 0; i < n; i++) { step(performance.now()); draw(gl, sz.x, sz.y); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, px); }
      const ms = (performance.now() - t) / n; gl.info.autoReset = false; gl.info.reset(); draw(gl, sz.x, sz.y); const info = { ...gl.info.render }; gl.info.autoReset = true;
      return { ms, calls: info.calls, triangles: info.triangles, renderer: (() => { const e = c.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; })(),
               canvas: [gl.domElement.width, gl.domElement.height], dpr: gl.getPixelRatio() }; };
    useFrame((state) => {
      const tA = performance.now();
      const moving = step(tA);
      const heroVisible = draw(state.gl, state.size.width, state.size.height);
      stats.cpu = (stats.cpu || 0) * 0.95 + (performance.now() - tA) * 0.05;
      if (RD.n > 0 && --RD.n === 0) { window.__ready = true; stats.setup = Math.round(performance.now() - t0); }
      if ((heroVisible && moving) || RD.n > 0 || window.__fpsOn) state.invalidate();
    }, 1);

    return h(React.Fragment, null,
      createPortal(h(Tub, { mat: heroLabel, groupRef: heroRef, shadow: CMP ? null : heroShadow }), V[0].scene),
      SOLO ? null : createPortal(h(React.Fragment, null, ...P.map((p, i) => h(Tub, { key: p.id, lite: true, mat: labels[i], x: LINE_X[i], yaw: Math.atan2(-LINE_X[i], 60) * 0.85, shadow: studioShadow }))), V[1].scene),
      ...(SOLO ? [] : P.map((p, i) => createPortal(h(Tub, { lite: true, mat: labels[i], yaw: -0.16, shadow: studioShadow }), V[2 + i].scene))));
  }

  class Guard extends React.Component {
    constructor(p) { super(p); this.state = { err: false }; }
    static getDerivedStateFromError() { return { err: true }; }
    componentDidCatch(e) { console.warn('3D desactivado:', e && e.message); window.__fallback && window.__fallback(); }
    render() { return this.state.err ? null : this.props.children; }
  }

  window.__live = true;
  if (q.has('fps')) startFps();
  createRoot(document.getElementById('gl')).render(h(Guard, null, h(Canvas, {
    frameloop: 'demand', dpr: [1, 2], gl: { antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false },
    camera: { position: [0, 5, 30], fov: 22 }, style: { position: 'absolute', inset: 0 },
    onCreated: ({ gl }) => { gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1; gl.setClearColor(0x000000, 0); gl.autoClear = true; },
  }, h(Scenes))));
  syncUI();

  function startFps() {        // ?fps: continuous rendering, rAF frame rate + an uncapped GPU-synced cost per frame
    window.__fpsOn = true; S.auto = true;
    const el = document.getElementById('fps'); el.style.display = 'block';
    let n = 0, t = performance.now();
    const tick = () => { n++; const now = performance.now(); if (now - t > 1000) { const f = n * 1000 / (now - t); window.__fps = f;
      el.textContent = `${f.toFixed(0)} fps · js ${(stats.cpu || 0).toFixed(2)} ms`; n = 0; t = now; } requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
}
