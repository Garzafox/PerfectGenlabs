/* The lector's camera: how the tub is turned, where the camera stands and what it looks at, driven by commands (open,
   snap, zoom, keys, drag, pinch, wheel, double tap) and advanced frame by frame with `paso(dt)`. Pure maths (no three.js,
   no DOM), so the rules that make the label readable are tested without WebGL; lector.ts feeds it the pointer and the
   stage size and copies its pose into three.js. The tub's size and the camera at zoom 1 come from ./encuadre. */
import type { ProductoId } from '#/data/productos'
import { requerir } from '#/lib/requerir'
import { camara, CY, D2R, ELEV, FOV, M, s0Of, TANH } from './encuadre'

export type Vista = 'frente' | 'tabla' | 'instr'
export type Panel = 'tabla' | 'instr'
export type Caja = readonly [x0: number, y0: number, x1: number, y1: number]

/** Back panels in label px (4096 × 1144) = the zoom textures' boxes. */
export const PAN: Record<ProductoId, Record<Panel, Caja>> = {
  creatina: { tabla: [291, 94, 1261, 1102], instr: [3172, 91, 4019, 1116] },
  colageno: { tabla: [316, 46, 1239, 1106], instr: [3121, 51, 4069, 1086] },
  'colageno-berry': { tabla: [286, 65, 1274, 1118], instr: [3116, 89, 4074, 1109] },
  electrolitos: { tabla: [276, 92, 1296, 1105], instr: [3176, 97, 4074, 1097] },
}

/** The label's radius (just outside the body) and height, cm. */
export const LR = M.R + 0.012
export const LH = M.labelY1 - M.labelY0

/** Above this zoom the camera counts as zoomed: a snap frames the panel instead of turning to it, the toggle and a double
    tap zoom back out, and vertical drags and the arrow keys pan instead of tilting. */
export const ZOOM_CERCA = 1.05
const cerca = (z: number) => z > ZOOM_CERCA

/** Hermite step from 0 at `a` to 1 at `b` (three's MathUtils.smoothstep). */
export function suave(x: number, a: number, b: number) {
  if (x <= a) return 0
  if (x >= b) return 1
  const t = (x - a) / (b - a)
  return t * t * (3 - 2 * t)
}
const limitar = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** Tub rotation.y = -yaw puts label u at the front. */
const yawOfU = (u: number) => (u - 0.5) * Math.PI * 2
const uOf = (id: ProductoId): Record<Vista, number> => ({
  frente: 0.5,
  tabla: (PAN[id].tabla[0] + PAN[id].tabla[2]) / 2 / 4096,
  instr: (PAN[id].instr[0] + PAN[id].instr[2]) / 2 / 4096,
})
const boxCm = (b: Caja) => ({
  w: 2 * LR * Math.sin(((b[2] - b[0]) / 4096) * Math.PI),
  h: ((b[3] - b[1]) / 1144) * LH,
  yc: M.labelY1 - ((b[1] + b[3]) / 2 / 1144) * LH,
  yt: M.labelY1 - (b[1] / 1144) * LH,
})

/** Where three.js puts the camera and the tub for one frame. */
export interface Pose {
  /** Vertical field of view, degrees: longer as you zoom, so the panel's lines curve less. */
  fov: number
  /** Camera position (x is always 0). */
  y: number
  z: number
  /** Height on the tub's axis the camera looks at. */
  mira: number
  /** The tub's rotation.y. */
  giro: number
}

/** A point on the label, in the tub's world coordinates (the raycast hit under a double tap). */
export interface Punto {
  x: number
  y: number
  z: number
}

export interface OpcionesCamara {
  /** Reduced motion: snaps and zoom jump instead of easing; no inertia. */
  rm: boolean
  /** The device pixel ratio the zoomed reader renders at: zoom stops where the label's texture runs out of detail. */
  dprMax: number
  /** The product, the view or `zoomed` changed. */
  alCambiar?: () => void
}

export type Camara = ReturnType<typeof crearCamara>

interface Estado {
  id: ProductoId | null
  view: Vista | null
  zoomed: boolean
  /** The view the last snap asked for, so the toggle frames it while the tub is still turning there. */
  vistaDestino: Vista | null
  yaw: number
  yawT: number | null
  vel: number
  /** Drag velocity, for the inertia on release. */
  velArrastre: number
  elev: number
  zoom: number
  zoomT: number
  pan: number
  panT: number
  drag: boolean
  pinch: number
  W: number
  H: number
  s0: number
}

const estadoInicial = (): Estado => ({
  id: null,
  view: 'frente',
  zoomed: false,
  vistaDestino: null,
  yaw: 0,
  yawT: null,
  vel: 0,
  velArrastre: 0,
  elev: ELEV,
  zoom: 1,
  zoomT: 1,
  pan: 0,
  panT: 0,
  drag: false,
  pinch: 1,
  W: 400,
  H: 400,
  s0: 30,
})

function crearNucleo(o: OpcionesCamara) {
  const C = estadoInicial()
  const sOf = (z: number) => C.s0 / z
  const cssPxPerCm = (z: number) => C.H / (2 * sOf(z) * TANH)
  /** cm per css px at the front surface */
  const wpp = (z: number) => (2 * sOf(z) * TANH) / C.H
  const zMax = () => Math.max(2.6, (C.s0 * 2 * TANH * 640) / (C.H * o.dprMax))

  function setState(p: Partial<Pick<Estado, 'id' | 'view' | 'zoomed'>>) {
    const { id = C.id, view = C.view, zoomed = C.zoomed } = p
    const ch = id !== C.id || view !== C.view || zoomed !== C.zoomed
    C.id = id
    C.view = view
    C.zoomed = zoomed
    if (ch) o.alCambiar?.()
    return ch
  }

  /** The panel in front of the camera, or null between panels. */
  function facing(): Vista | null {
    if (!C.id) return 'frente'
    const u = (((0.5 + C.yaw / (2 * Math.PI)) % 1) + 1) % 1
    const us = uOf(C.id)
    let best: Vista = 'frente'
    let bd = 9
    for (const k of ['frente', 'tabla', 'instr'] as const) {
      const d = Math.abs(wrapA((u - us[k]) * 2 * Math.PI))
      if (d < bd) {
        bd = d
        best = k
      }
    }
    return bd < 0.62 ? best : null
  }

  /** The zoom that makes a view readable: the whole front, or a back panel either whole or, if that leaves its smallest
      print (~1 mm) too small, at least ~10 css px per mm on wide screens and ~9 on phones. */
  function readZoom(view: Vista) {
    const b: Caja = view === 'frente' ? [1290, 0, 2806, 1144] : PAN[requerir(C.id)][view]
    const cm = boxCm(b)
    const a = C.W / C.H
    const sFit = Math.max((cm.h * 1.08) / 2 / TANH, (cm.w * 1.1) / 2 / (TANH * a))
    const sLeg = C.H / (2 * TANH * (C.W >= 640 ? 120 : 95))
    const s = view === 'frente' ? sFit : Math.min(sFit, sLeg)
    return { z: Math.min(zMax(), Math.max(1.3, C.s0 / s)), cm }
  }

  return { C, o, sOf, cssPxPerCm, wpp, zMax, setState, facing, readZoom }
}

type Nucleo = ReturnType<typeof crearNucleo>

function crearMandos({ C, o, sOf, zMax, setState, facing, readZoom }: Nucleo) {
  function setYawT(target: number) {
    C.vel = 0
    C.yawT = C.yaw + wrapA(target - C.yaw)
    if (o.rm) {
      C.yaw = C.yawT
      C.yawT = null
    }
  }

  function setZoom(z: number, pan?: number) {
    C.zoomT = Math.max(1, Math.min(zMax(), z))
    if (pan != null) C.panT = pan
    if (C.zoomT <= 1.001) C.panT = 0
    if (o.rm) {
      C.zoom = C.zoomT
      C.pan = C.panT
    }
    setState({ zoomed: cerca(C.zoomT) })
  }

  /** Zoom to read a view, turned and panned so a panel wider or taller than the screen starts at its left / top edge. */
  function frameView(view: Vista) {
    const r = readZoom(view)
    const half = sOf(r.z) * TANH
    const halfW = (half * C.W) / C.H
    let yaw = yawOfU(uOf(requerir(C.id))[view])
    let pan = r.cm.yc - CY
    if (view !== 'frente') {
      const b = PAN[requerir(C.id)][view]
      if (r.cm.w * 1.02 > 2 * halfW) yaw = (b[0] / 4096 - 0.5) * 2 * Math.PI - Math.asin(Math.max(-0.99, (-halfW * 0.96) / LR))
      if (r.cm.h * 1.04 > 2 * half) pan = r.cm.yt - half * 0.9 - CY
    }
    setYawT(yaw)
    setZoom(r.z, pan)
  }

  function snap(view: Vista) {
    C.vistaDestino = view
    if (cerca(C.zoomT) && view !== 'frente') frameView(view)
    else {
      setYawT(yawOfU(uOf(requerir(C.id))[view]))
      if (cerca(C.zoomT)) setZoom(1)
    }
    setState({ view })
  }

  /** The zoom buttons and keys: in, out, or the toggle between zoom 1 and reading the view in front. */
  function acercar(k: 'in' | 'out' | 'toggle') {
    if (k === 'toggle') {
      if (cerca(C.zoomT)) return setZoom(1)
      return frameView((C.yawT != null && C.vistaDestino) || facing() || 'frente')
    }
    setZoom(C.zoomT * (k === 'in' ? 1.4 : 1 / 1.4))
  }

  return { setYawT, setZoom, snap, acercar }
}

type Mandos = ReturnType<typeof crearMandos>

function crearTeclado({ C }: Nucleo, m: Mandos) {
  const hecho = (accion: () => void) => () => {
    accion()
    return true
  }
  const girar = (signo: number) => hecho(() => m.setYawT((C.yawT ?? C.yaw) + signo * 15 * D2R))
  const desplazar = (delta: number) => () => {
    if (!cerca(C.zoomT)) return false
    m.setZoom(C.zoomT, C.panT + delta)
    return true
  }
  const acercar = (k: 'in' | 'out') => hecho(() => m.acercar(k))
  const reiniciar = hecho(() => {
    m.setZoom(1)
    m.snap('frente')
  })
  const acciones = new Map<string, () => boolean>([
    ['ArrowLeft', girar(-1)],
    ['ArrowRight', girar(1)],
    ['ArrowUp', desplazar(0.6)],
    ['ArrowDown', desplazar(-0.6)],
    ['+', acercar('in')],
    ['=', acercar('in')],
    ['-', acercar('out')],
    ['_', acercar('out')],
    ['0', reiniciar],
    ['Home', reiniciar],
  ])
  return (k: string) => acciones.get(k)?.() ?? false
}

function crearGestos({ C, o, wpp, zMax, setState, facing, readZoom }: Nucleo, m: Mandos) {
  return {
    /** A finger or the mouse goes down: the tub stops where it is. */
    agarrar() {
      C.drag = true
      C.yawT = null
      C.vel = 0
      C.velArrastre = 0
    },
    /** The pointer moved (dx, dy css px, `ms` since the last move): spin, and tilt, or pan when zoomed. */
    arrastrar(dx: number, dy: number, ms: number) {
      const w = wpp(C.zoom)
      const dYaw = ((-dx * w) / LR) * (C.zoom < 1.2 ? 1.15 : 1)
      C.yaw += dYaw
      C.velArrastre = C.velArrastre * 0.6 + (dYaw / ms) * 1000 * 0.4
      if (cerca(C.zoom)) {
        C.panT += dy * w
        C.pan = C.panT
      } else C.elev = limitar(C.elev + dy * 0.25 * D2R, -5 * D2R, 20 * D2R)
    },
    /** The last pointer is up. `lanzar`: it was still moving, so the tub spins on (unless reduced motion). */
    soltar(lanzar: boolean) {
      C.drag = false
      if (lanzar && !o.rm) C.vel = limitar(C.velArrastre, -14, 14)
    },
    /** A second finger came down: pinches scale the zoom from here. */
    empezarPellizco() {
      C.pinch = C.zoomT
    },
    /** The two fingers are `escala` times as far apart as when the pinch started. */
    pellizcar(escala: number) {
      C.zoomT = C.zoom = Math.max(1, Math.min(zMax(), C.pinch * escala))
      setState({ zoomed: cerca(C.zoomT) })
    },
    /** Double tap: zoom out if zoomed, else zoom in to read the panel, centred on the label point under the finger if any. */
    tocarDoble(punto: () => Punto | null) {
      if (cerca(C.zoomT)) return m.setZoom(1)
      const hit = punto()
      const v = facing() || 'tabla'
      const rz = readZoom(v === 'frente' ? 'tabla' : v).z
      if (!hit) return m.setZoom(rz)
      m.setYawT(C.yaw + Math.atan2(hit.x, hit.z))
      m.setZoom(Math.max(rz, 1.8), hit.y - CY)
    },
    /** A wheel step with the cursor at `cursor()` (css px from the stage's centre), which stays over the same point of the
        label. Returns false when the drawer should scroll instead: until the reader is zoomed, only a pinch (ctrl + wheel)
        zooms. */
    rueda(deltaY: number, ctrl: boolean, cursor: () => readonly [cx: number, cy: number]) {
      if (!(ctrl || C.zoomT > 1.02)) return false
      const [cx, cy] = cursor()
      const w0 = wpp(C.zoomT)
      const z = Math.max(1, Math.min(zMax(), C.zoomT * Math.exp(-deltaY * (ctrl ? 0.01 : 0.0022))))
      const w1 = wpp(z)
      C.yawT = (C.yawT ?? C.yaw) + (cx * (w0 - w1)) / LR
      C.vel = 0
      m.setZoom(z, C.panT + cy * (w1 - w0))
      return true
    },
  }
}

function avanzarYaw(C: Estado, dt: number) {
  if (C.drag) return false
  if (C.yawT != null) {
    const k = 1 - Math.exp(-dt * 7.5)
    const d = C.yawT - C.yaw
    C.yaw += d * k
    if (Math.abs(d) >= 0.0008) return true
    C.yaw = C.yawT
    C.yawT = null
    return false
  }
  if (Math.abs(C.vel) > 0.002) {
    C.yaw += C.vel * dt
    C.vel *= Math.exp(-dt / 0.55)
    return true
  }
  C.vel = 0
  return false
}

function avanzarHacia(valor: number, meta: number, k: number) {
  if (Math.abs(meta - valor) > 0.0005) return { valor: valor + (meta - valor) * k, moviendo: true }
  return { valor: meta, moviendo: false }
}

function avanzar({ C, sOf }: Nucleo, dtRaw: number): { moviendo: boolean; pose: Pose } {
  const dt = Math.min(dtRaw, 1 / 20)
  let moviendo = avanzarYaw(C, dt)
  const kz = 1 - Math.exp(-dt * 8)
  const z = avanzarHacia(C.zoom, C.zoomT, kz)
  C.zoom = z.valor
  const half = sOf(C.zoom) * TANH
  const zf = suave(C.zoom, 1, 1.35)
  /* the view never leaves the tub: from the label's foot to the lid */
  const lo = Math.min(0, M.labelY0 + half * 0.55 - CY)
  const hi = Math.max(0, M.lidTop - half * 0.6 - CY)
  C.panT = limitar(C.panT, lo, hi)
  const p = avanzarHacia(C.pan, C.panT, kz)
  C.pan = p.valor
  moviendo = moviendo || z.moviendo || p.moviendo
  const elev = C.elev * (1 - suave(C.zoom, 1, 1.7))
  const fov = FOV - 11 * suave(C.zoom, 1.1, 2.4)
  const mira = CY + C.pan * zf
  const cam = camara(half, fov, elev, mira)
  return { moviendo, pose: { fov, y: cam.y, z: cam.z, mira, giro: -C.yaw } }
}

export function crearCamara(o: OpcionesCamara) {
  const n = crearNucleo(o)
  const { C } = n
  const m = crearMandos(n)
  return {
    get id() {
      return C.id
    },
    get view() {
      return C.view
    },
    get zoomed() {
      return C.zoomed
    },
    get zoom() {
      return C.zoom
    },
    get yaw() {
      return C.yaw
    },
    get pan() {
      return C.pan
    },
    get elev() {
      return C.elev
    },
    get dragging() {
      return C.drag
    },
    pxPorCm: () => n.cssPxPerCm(C.zoom),
    zMax: n.zMax,
    readZoom: (view: Vista) => n.readZoom(view).z,

    /** The stage's size in css px. */
    medir(W: number, H: number) {
      C.W = W
      C.H = H
      C.s0 = s0Of(W, H)
    },

    abrir(id: ProductoId) {
      const changed = id !== C.id
      C.yaw = 0
      C.yawT = null
      C.vel = 0
      C.elev = ELEV
      C.zoom = C.zoomT = 1
      C.pan = C.panT = 0
      C.vistaDestino = null
      if (changed) C.id = id
      n.setState({ id, view: 'frente', zoomed: false })
      return changed
    },

    snap: m.snap,
    acercar: m.acercar,

    /** A key on the stage. Returns false for keys it doesn't use, so they keep their default. */
    tecla: crearTeclado(n, m),
    ...crearGestos(n, m),

    /** Moves `dt` seconds on: eases toward the targets, spins on with inertia, keeps the view on the tub. */
    paso: (dtRaw: number) => avanzar(n, dtRaw),

    /** Once the tub has settled, the view follows the panel in front. Returns whether it changed. */
    seguirVista() {
      const f = n.facing()
      return C.yawT == null && f !== C.view && n.setState({ view: f })
    },
  }
}
