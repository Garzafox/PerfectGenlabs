/* The reader's framing: the tub's size, where the camera stands at zoom 1, and where the tub lands on screen from there.
   Pure maths (no three.js), shared by the 3D reader and by the still that stands in for it until it is live, so the
   cross-fade lines up. */

export const D2R = Math.PI / 180
/** Vertical field of view at zoom 1 (degrees). */
export const FOV = 22
export const TANH = Math.tan((FOV / 2) * D2R)
/** The tub (cm; y from the base). */
export const M = {
  R: 4.5,
  labelY0: 0.6,
  labelY1: 8.5,
  shoulder: 8.95,
  ringY1: 9.1,
  ringR: 4.4,
  lidR: 4.5,
  lidTop: 10.5,
  lidCorner: 0.22,
  baseCorner: 0.3,
}
/** Height the camera looks at with no pan. */
export const CY = 5.25
/** Camera elevation on every open. */
export const ELEV = 7 * D2R

/** Front surface → camera at zoom 1, for a W × H stage: the tub fitted to 1.27 × its height or 1.36 × its width. */
export const s0Of = (W: number, H: number) => Math.max((M.lidTop * 1.27) / 2 / TANH, (2 * M.R * 1.36) / 2 / (TANH * (W / H)))

/** Camera (y, z) for a view `half` cm tall above and below its centre at the tub's front surface, through a `fov`° lens,
    `elev` above the horizon, aimed at (0, ty, 0). */
export function camara(half: number, fov: number, elev: number, ty: number) {
  const dist = M.R + half / Math.tan((fov / 2) * D2R)
  return { y: ty + Math.sin(elev) * dist, z: Math.cos(elev) * dist }
}

/** Screen y (css px from the top) of the point (0, y, z) at zoom 1, front view, no pan. */
export function yPantalla(W: number, H: number, y: number, z: number) {
  const c = camara(s0Of(W, H) * TANH, FOV, ELEV, CY)
  const dy = y - c.y
  const dz = z - c.z
  const f = -Math.sin(ELEV) * dy - Math.cos(ELEV) * dz
  const u = Math.cos(ELEV) * dy - Math.sin(ELEV) * dz
  return H / 2 - (u / f / TANH) * (H / 2)
}

/** E's still: 720 × 900, tub box 121–599 × 166–784. */
const FIJA = { w: 720, h: 900, top: 166, bot: 784 }

/** Where E's still goes (css px in the stage) so its tub sits where the camera puts the live one at zoom 1. */
export function cajaPoster(W: number, H: number) {
  /* matched on the base and the width; 1.03 and −0.7 % measured on screenshots */
  const top = yPantalla(W, H, M.lidTop, -(M.lidR - M.lidCorner))
  const bot = yPantalla(W, H, 0, M.R) - 0.007 * H
  const k = ((bot - top) / (FIJA.bot - FIJA.top)) * 1.03
  return { left: W / 2 - (FIJA.w / 2) * k, top: bot - FIJA.bot * k, height: FIJA.h * k }
}
