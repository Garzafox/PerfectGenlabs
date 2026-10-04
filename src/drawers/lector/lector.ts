/* 3D label reader for the "Ver etiqueta" drawer: a real-size tub (10.5 × 9 cm) wearing the full label texture, with
   drag-to-spin + inertia, snaps to the front / nutrition table / instructions panels, zoom (buttons, wheel, pinch,
   double tap) and 3× reading panels swapped in when the screen asks for more detail than the base texture has.
   Loaded with a dynamic import() the first time the drawer opens, so three.js never weighs on the first page load. */
import {
  AdditiveBlending,
  AmbientLight,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  BackSide,
  Group,
  LatheGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  NoColorSpace,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  Vector2,
  WebGLRenderer,
} from 'three'
import type { Material, MeshPhysicalMaterialParameters, Object3D } from 'three'
import type { ProductoId } from '#/data/productos'
import { imagenes } from '#/data/productos'
import { camara, CY, D2R, ELEV, FOV, M, s0Of, TANH } from './encuadre'

export type Vista = 'frente' | 'tabla' | 'instr'
type Panel = 'tabla' | 'instr'
type Caja = readonly [x0: number, y0: number, x1: number, y1: number]

export interface EstadoLector {
  id: ProductoId | null
  view: Vista | null
  zoomed: boolean
  hires: boolean
  zoom: number
}

export interface OpcionesLector {
  /** Reduced motion: snaps and zoom jump instead of easing; no inertia. */
  rm: boolean
  onState?: (s: EstadoLector) => void
  /** First frames with this product's label are on screen. */
  onLive?: (id: ProductoId) => void
  onError?: (e: unknown) => void
}

export interface Lector {
  /** WebGL renderer name (diagnostics). */
  gl: string
  /** (Re)open on a product: front, no zoom, instantly. Returns true when it is already live with that product. */
  show(id: ProductoId): boolean
  snap(view: Vista): void
  zoom(k: 'in' | 'out' | 'toggle'): void
  pause(): void
  /** Stops for good: listeners, observer, GPU memory and the canvas. */
  dispose(): void
  readonly state: { id: ProductoId | null; view: Vista | null; zoomed: boolean; live: boolean; zoom: number }
}

/** Back panels in label px (4096 × 1144) = the zoom textures' boxes. */
const PAN: Record<ProductoId, Record<Panel, Caja>> = {
  creatina: { tabla: [291, 94, 1261, 1102], instr: [3172, 91, 4019, 1116] },
  colageno: { tabla: [316, 46, 1239, 1106], instr: [3121, 51, 4069, 1086] },
  'colageno-berry': { tabla: [286, 65, 1274, 1118], instr: [3116, 89, 4074, 1109] },
  electrolitos: { tabla: [276, 92, 1296, 1105], instr: [3176, 97, 4074, 1097] },
}

/* ---------- geometry (cm; y from the base; the tub's size and the camera live in ./encuadre) ---------- */
const LR = M.R + 0.012
const LH = M.labelY1 - M.labelY0

function bodyGeometry() {
  const p = [new Vector2(0, 0)]
  for (let i = 0; i <= 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * (Math.PI / 2)
    p.push(new Vector2(M.R - M.baseCorner + Math.cos(a) * M.baseCorner, M.baseCorner + Math.sin(a) * M.baseCorner))
  }
  p.push(new Vector2(M.R, M.shoulder - 0.05), new Vector2(M.R - 0.05, M.shoulder), new Vector2(M.ringR, M.shoulder), new Vector2(M.ringR, M.ringY1), new Vector2(0, M.ringY1))
  return new LatheGeometry(p, 160, -Math.PI, Math.PI * 2)
}
function lidGeometry() {
  const p = [new Vector2(M.ringR, M.ringY1), new Vector2(M.lidR - 0.03, M.ringY1), new Vector2(M.lidR, M.ringY1 + 0.04), new Vector2(M.lidR, M.lidTop - M.lidCorner)]
  for (let i = 1; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2)
    p.push(new Vector2(M.lidR - M.lidCorner + Math.cos(a) * M.lidCorner, M.lidTop - M.lidCorner + Math.sin(a) * M.lidCorner))
  }
  p.push(new Vector2(0, M.lidTop))
  return new LatheGeometry(p, 160, -Math.PI, Math.PI * 2)
}
/** Clear shrink-wrap: a skin just outside the lid, from y 8.8 over the top. */
function wrapGeometry() {
  const o = 0.02
  const r = M.lidR + o
  const c = M.lidCorner + o
  const pts: Vector2[] = []
  const side0 = 8.8
  const side1 = M.lidTop - M.lidCorner
  for (let i = 0; i <= 10; i++) pts.push(new Vector2(r - (i === 0 ? 0.06 : 0), side0 + ((side1 - side0) * i) / 10))
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2)
    pts.push(new Vector2(M.lidR - M.lidCorner + Math.cos(a) * c, side1 + Math.sin(a) * c))
  }
  const xt = M.lidR - M.lidCorner
  for (let i = 1; i <= 14; i++) pts.push(new Vector2(xt * (1 - i / 14), M.lidTop + o))
  return new LatheGeometry(pts, 160, -Math.PI, Math.PI * 2)
}
/** Label: open cylinder, u = 0.5 at +Z. */
function labelGeometry() {
  const g = new CylinderGeometry(LR, LR, LH, 256, 1, true, -Math.PI, Math.PI * 2)
  g.translate(0, M.labelY0 + LH / 2, 0)
  return g
}
/** A patch of the same cylinder covering exactly one label-px box (the 3× reading panels). */
function patchGeometry([x0, y0, x1, y1]: Caja) {
  const u0 = x0 / 4096
  const u1 = x1 / 4096
  const yt = M.labelY1 - (y0 / 1144) * LH
  const yb = M.labelY1 - (y1 / 1144) * LH
  const g = new CylinderGeometry(LR + 0.006, LR + 0.006, yt - yb, 96, 1, true, -Math.PI + u0 * Math.PI * 2, (u1 - u0) * Math.PI * 2)
  g.translate(0, (yt + yb) / 2, 0)
  return g
}

/** Procedural wrinkle normal map for the shrink-wrap. */
function wrinkleNormals() {
  const W = 1024
  const H = 512
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d', { willReadFrequently: true })!
  let sd = 11
  const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647
  x.fillStyle = '#808080'
  x.fillRect(0, 0, W, H)
  x.lineCap = 'round'
  for (let i = 0; i < 46; i++) {
    const u = r() * W
    const v = r() * H
    const rad = 30 + r() * 90
    const gr = x.createRadialGradient(u, v, 0, u, v, rad)
    const lt = r() < 0.5
    gr.addColorStop(0, lt ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.22)')
    gr.addColorStop(1, 'rgba(128,128,128,0)')
    x.fillStyle = gr
    x.fillRect(u - rad, v - rad, rad * 2, rad * 2)
  }
  for (let i = 0; i < 340; i++) {
    const len = H * (0.04 + r() * 0.26)
    const ang = (r() - 0.5) * 1.2
    const u = r() * W
    const v0 = r() * H
    x.strokeStyle = r() < 0.5 ? `rgba(255,255,255,${0.12 + r() * 0.28})` : `rgba(0,0,0,${0.12 + r() * 0.28})`
    x.lineWidth = 0.8 + r() * 2.6
    x.beginPath()
    let px = u
    let py = v0
    x.moveTo(px, py)
    for (let t = 0; t < 6; t++) {
      px += (Math.sin(ang) * len) / 6 + (r() - 0.5) * 6
      py += (Math.cos(ang) * len) / 6
      x.lineTo(px, py)
    }
    x.stroke()
  }
  for (let i = 0; i < 70; i++) {
    const v = H - r() * H * 0.2
    const u = r() * W
    const len = 30 + r() * 120
    x.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.45)' : 'rgba(0,0,0,.45)'
    x.lineWidth = 1 + r() * 2.5
    x.beginPath()
    x.moveTo(u, v)
    x.quadraticCurveTo(u + len / 2, v + (r() - 0.5) * 18, u + len, v + (r() - 0.5) * 8)
    x.stroke()
  }
  const blur = document.createElement('canvas')
  blur.width = W
  blur.height = H
  const bx = blur.getContext('2d', { willReadFrequently: true })!
  bx.filter = 'blur(1.6px)'
  bx.drawImage(c, 0, 0)
  bx.filter = 'none'
  const src = bx.getImageData(0, 0, W, H).data
  const out = x.createImageData(W, H)
  const d = out.data
  const k = 2.2
  const hgt = (i: number, j: number) => src[(((j + H) % H) * W + ((i + W) % W)) * 4] / 255
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const dx = (hgt(i + 1, j) - hgt(i - 1, j)) * k
      const dy = (hgt(i, j + 1) - hgt(i, j - 1)) * k
      const n = Math.hypot(dx, dy, 1)
      const o = (j * W + i) * 4
      d[o] = ((-dx / n) * 0.5 + 0.5) * 255
      d[o + 1] = ((dy / n) * 0.5 + 0.5) * 255
      d[o + 2] = ((1 / n) * 0.5 + 0.5) * 255
      d[o + 3] = 255
    }
  x.putImageData(out, 0, 0)
  const t = new CanvasTexture(c)
  t.wrapS = RepeatWrapping
  t.colorSpace = NoColorSpace
  t.anisotropy = 8
  return t
}

/* ---------- images / textures ---------- */
const imgs = new Map<string, Promise<HTMLImageElement>>()
function loadImage(url: string) {
  let p = imgs.get(url)
  if (!p) {
    p = new Promise<HTMLImageElement>((res, rej) => {
      const im = new Image()
      im.decoding = 'async'
      im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => res(im))
      im.onerror = () => {
        imgs.delete(url)
        rej(new Error('no image ' + url))
      }
      im.src = url
    })
    imgs.set(url, p)
  }
  return p
}
async function scaled(url: string, w: number): Promise<HTMLImageElement | HTMLCanvasElement> {
  const im = await loadImage(url)
  if (im.naturalWidth <= w) return im
  const c = document.createElement('canvas')
  c.width = w
  c.height = Math.round((im.naturalHeight * w) / im.naturalWidth)
  const x = c.getContext('2d')!
  x.imageSmoothingQuality = 'high'
  x.drawImage(im, 0, 0, c.width, c.height)
  return c
}

/* ---------- shared look: studio environment built in code (dark room + softboxes, no HDR download) ---------- */
function studioScene() {
  const s = new Scene()
  s.add(new Mesh(new SphereGeometry(60, 32, 16), new MeshBasicMaterial({ color: new Color(0x2a2926).multiplyScalar(0.55), side: BackSide })))
  const box = (w: number, hh: number, pos: [number, number, number], k: number, col = 0xfffaf0) => {
    const m = new Mesh(new PlaneGeometry(w, hh), new MeshBasicMaterial({ color: new Color(col).multiplyScalar(k), side: DoubleSide }))
    m.position.set(...pos)
    m.lookAt(0, 0, 0)
    s.add(m)
  }
  box(46, 16, [0, 34, 6], 2.6)
  box(9, 46, [-34, 6, 16], 3.4)
  box(7, 40, [33, 4, -4], 2.0, 0xf4f7ff)
  box(30, 9, [-6, 12, 44], 1.6)
  const fl = new Mesh(new PlaneGeometry(120, 120), new MeshBasicMaterial({ color: new Color(0xd9d6cc).multiplyScalar(0.35), side: DoubleSide }))
  fl.rotation.x = -Math.PI / 2
  fl.position.y = -18
  s.add(fl)
  return s
}
const MAT = {
  body: { color: '#101010', roughness: 0.74, metalness: 0, clearcoat: 0, specularIntensity: 0.6 },
  lid: { color: '#0b0b0b', roughness: 0.36, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.22 },
} satisfies Record<string, MeshPhysicalMaterialParameters>
const LABEL_MAT = { roughness: 0.5, metalness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.32, iridescence: 0.8, iridescenceIOR: 1.6 }
function labelMaterial(map: Texture, rim: Texture | null, extra: MeshPhysicalMaterialParameters = {}) {
  const m = new MeshPhysicalMaterial({
    map,
    metalnessMap: rim,
    iridescenceMap: rim,
    ...LABEL_MAT,
    metalness: rim ? LABEL_MAT.metalness : 0,
    iridescence: rim ? LABEL_MAT.iridescence : 0,
    ...extra,
  })
  m.iridescenceThicknessRange = [260, 520]
  return m
}
function shadowTexture() {
  const n = 256
  const c = document.createElement('canvas')
  c.width = c.height = n
  const x = c.getContext('2d')!
  const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2)
  for (const [o, a] of [[0, 0.62], [0.56, 0.6], [0.6, 0.5], [0.64, 0.3], [0.7, 0.17], [0.8, 0.07], [0.9, 0.02], [1, 0]]) g.addColorStop(o, `rgba(0,0,0,${a})`)
  x.fillStyle = g
  x.fillRect(0, 0, n, n)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}
/** Frees the geometry, materials and textures of every mesh under `root`. */
function soltarMallas(root: Object3D) {
  root.traverse((ob) => {
    if (!(ob instanceof Mesh)) return
    ob.geometry.dispose()
    for (const m of [ob.material].flat() as Material[]) {
      for (const v of Object.values(m)) if (v instanceof Texture) v.dispose()
      m.dispose()
    }
  })
}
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
const smooth = (x: number, a: number, b: number) => MathUtils.smoothstep(x, a, b)

/* ============================== mount ============================== */
/** stage: the element that takes the pointer; host: where the canvas goes. */
export function mount(stage: HTMLElement, host: HTMLElement, o: OpcionesLector): Lector {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = 1
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2))
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'
  host.appendChild(renderer.domElement)
  let glName = ''
  try {
    const c = renderer.getContext()
    const e = c.getExtension('WEBGL_debug_renderer_info')
    glName = `${e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER)} · WebGL ${renderer.capabilities.isWebGL2 ? 2 : 1}`
  } catch {
    /* diagnostics only */
  }
  const ANI = renderer.capabilities.getMaxAnisotropy()
  const tex = (src: HTMLImageElement | HTMLCanvasElement, color = true) => {
    const t = new Texture(src)
    t.colorSpace = color ? SRGBColorSpace : NoColorSpace
    t.anisotropy = ANI
    t.generateMipmaps = true
    t.minFilter = LinearMipmapLinearFilter
    t.magFilter = LinearFilter
    t.needsUpdate = true
    return t
  }

  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV, 1, 0.3, 200)
  camera.position.set(0, CY, 40)
  const pm = new PMREMGenerator(renderer)
  const studio = studioScene()
  const envRT = pm.fromScene(studio, 0.02)
  scene.environment = envRT.texture
  scene.environmentIntensity = 1
  pm.dispose()
  soltarMallas(studio)
  scene.add(new AmbientLight(0xffffff, 0.18))
  for (const [p, k] of [[[-7, 11, 13], 1.55], [[9, 4, 7], 0.45], [[2, 9, -14], 1.1]] as Array<[[number, number, number], number]>) {
    const l = new DirectionalLight(0xffffff, k)
    l.position.set(...p)
    scene.add(l)
  }
  const sh = new Mesh(
    new PlaneGeometry(16, 16).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity: 0.75, toneMapped: false }),
  )
  sh.position.y = 0.003
  sh.renderOrder = -1
  scene.add(sh)
  const group = new Group()
  scene.add(group)
  group.add(new Mesh(bodyGeometry(), new MeshPhysicalMaterial(MAT.body)))
  group.add(new Mesh(lidGeometry(), new MeshPhysicalMaterial(MAT.lid)))
  const label = new Mesh(labelGeometry(), new MeshBasicMaterial({ visible: false }) as MeshBasicMaterial | MeshPhysicalMaterial)
  group.add(label)
  const patchGroup = new Group()
  group.add(patchGroup)
  const wrap = new Mesh(
    wrapGeometry(),
    new MeshPhysicalMaterial({
      color: '#171717',
      roughness: 0.08,
      metalness: 0,
      normalMap: wrinkleNormals(),
      normalScale: new Vector2(0.42, 0.42),
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      envMapIntensity: 2.6,
      specularIntensity: 1,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
    }),
  )
  wrap.renderOrder = 2
  group.add(wrap)

  /* ---------- state + camera rig ---------- */
  interface Parche {
    k: Panel
    map: Texture
    rim: Texture
    mesh: Mesh<CylinderGeometry, MeshPhysicalMaterial>
  }
  const C = {
    id: null as ProductoId | null,
    view: 'frente' as Vista | null,
    zoomed: false,
    hires: false,
    snapView: null as Vista | null,
    yaw: 0,
    yawT: null as number | null,
    vel: 0,
    elev: ELEV,
    zoom: 1,
    zoomT: 1,
    pan: 0,
    panT: 0,
    drag: false,
    W: 400,
    H: 400,
    s0: 30,
    dprMaxZ: Math.min(devicePixelRatio || 1, 3),
    dprZ: null as number | null,
    lastUi: 0,
    rm: !!o.rm,
    map: null as Texture | null,
    rim: null as Texture | null,
    texId: null as ProductoId | null,
    frames: 0,
    live: false,
    paused: false,
    patches: null as Parche[] | null,
  }
  const emit = () => o.onState?.({ id: C.id, view: C.view, zoomed: C.zoomed, hires: !!C.patches, zoom: C.zoom })
  const sOf = (z: number) => C.s0 / z
  const cssPxPerCm = (z: number) => C.H / (2 * sOf(z) * TANH)
  const zMax = () => Math.max(2.6, (C.s0 * 2 * TANH * 640) / (C.H * C.dprMaxZ))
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
  function readZoom(view: Vista) {
    const b: Caja = view === 'frente' ? [1290, 0, 2806, 1144] : PAN[C.id!][view]
    const cm = boxCm(b)
    const a = C.W / C.H
    const sFit = Math.max((cm.h * 1.08) / 2 / TANH, (cm.w * 1.1) / 2 / (TANH * a))
    const sLeg = C.H / (2 * TANH * (C.W >= 640 ? 120 : 95)) // smallest print (~1 mm) ≥ ~10 css px wide screens, ≥ 9 px phones
    const s = view === 'frente' ? sFit : Math.min(sFit, sLeg)
    return { z: Math.min(zMax(), Math.max(1.3, C.s0 / s)), cm }
  }
  function setState(p: Partial<Pick<typeof C, 'id' | 'view' | 'zoomed'>>) {
    let ch = false
    for (const k of Object.keys(p) as Array<keyof typeof p>)
      if (C[k] !== p[k]) {
        ;(C as Record<string, unknown>)[k] = p[k]
        ch = true
      }
    if (ch) emit()
  }
  function setYawT(target: number) {
    C.vel = 0
    C.yawT = C.yaw + wrapA(target - C.yaw)
    if (C.rm) {
      C.yaw = C.yawT
      C.yawT = null
    }
  }
  function setZoom(z: number, pan?: number) {
    C.zoomT = Math.max(1, Math.min(zMax(), z))
    if (pan != null) C.panT = pan
    if (C.zoomT <= 1.001) C.panT = 0
    if (C.rm) {
      C.zoom = C.zoomT
      C.pan = C.panT
    }
    setState({ zoomed: C.zoomT > 1.05 })
    inv()
  }
  function frameView(view: Vista) {
    const r = readZoom(view)
    const half = sOf(r.z) * TANH
    const halfW = (half * C.W) / C.H
    let yaw = yawOfU(uOf(C.id!)[view])
    let pan = r.cm.yc - CY
    if (view !== 'frente') {
      const b = PAN[C.id!][view]
      if (r.cm.w * 1.02 > 2 * halfW) yaw = (b[0] / 4096 - 0.5) * 2 * Math.PI - Math.asin(Math.max(-0.99, (-halfW * 0.96) / LR))
      if (r.cm.h * 1.04 > 2 * half) pan = r.cm.yt - half * 0.9 - CY
    }
    setYawT(yaw)
    setZoom(r.z, pan)
  }

  /* demand frame loop: render only while something moves */
  let raf = 0
  let last = 0
  function inv() {
    if (!raf && !C.paused) raf = requestAnimationFrame(frame)
  }
  function frame(t: number) {
    raf = 0
    const dtRaw = last && t - last < 250 ? (t - last) / 1000 : 1 / 60
    last = t
    tick(dtRaw)
    renderer.render(scene, camera)
    if (C.map && C.texId === C.id) {
      C.frames++
      if (C.frames < 6) inv()
      if (C.frames === 3 && !C.live) {
        C.live = true
        o.onLive?.(C.id!)
      }
    }
  }
  function tick(dtRaw: number) {
    const dt = Math.min(dtRaw, 1 / 20)
    let moving = false
    if (!C.drag) {
      if (C.yawT != null) {
        const k = 1 - Math.exp(-dt * 7.5)
        const d = C.yawT - C.yaw
        C.yaw += d * k
        if (Math.abs(d) < 0.0008) {
          C.yaw = C.yawT
          C.yawT = null
        } else moving = true
      } else if (Math.abs(C.vel) > 0.002) {
        C.yaw += C.vel * dt
        C.vel *= Math.exp(-dt / 0.55)
        moving = true
      } else C.vel = 0
    }
    const kz = 1 - Math.exp(-dt * 8)
    if (Math.abs(C.zoomT - C.zoom) > 0.0005) {
      C.zoom += (C.zoomT - C.zoom) * kz
      moving = true
    } else C.zoom = C.zoomT
    const s = sOf(C.zoom)
    const half = s * TANH
    const zf = smooth(C.zoom, 1, 1.35)
    const lo = Math.min(0, M.labelY0 + half * 0.55 - CY)
    const hi = Math.max(0, M.lidTop - half * 0.6 - CY)
    C.panT = MathUtils.clamp(C.panT, lo, hi)
    if (Math.abs(C.panT - C.pan) > 0.0005) {
      C.pan += (C.panT - C.pan) * kz
      moving = true
    } else C.pan = C.panT
    const elev = C.elev * (1 - smooth(C.zoom, 1, 1.7))
    const fz = FOV - 11 * smooth(C.zoom, 1.1, 2.4) // longer lens as you zoom: the panel's lines curve less
    if (Math.abs(camera.fov - fz) > 1e-4) {
      camera.fov = fz
      camera.updateProjectionMatrix()
    }
    const ty = CY + C.pan * zf
    const cam = camara(half, fz, elev, ty)
    camera.position.set(0, cam.y, cam.z)
    camera.lookAt(0, ty, 0)
    group.rotation.y = -C.yaw
    // 3× reading panels once the screen asks for more than the 4096 label gives (≈ 145 px/cm)
    if (!C.hires && C.id && cssPxPerCm(C.zoom) * renderer.getPixelRatio() > 150) {
      C.hires = true
      loadPatches(C.id)
    }
    const wantDpr = C.zoom > 1.25 ? C.dprMaxZ : Math.min(devicePixelRatio || 1, 2)
    if (C.dprZ !== wantDpr && !C.drag && !moving) {
      C.dprZ = wantDpr
      renderer.setPixelRatio(wantDpr)
      renderer.setSize(C.W, C.H, false)
    }
    const now = performance.now()
    if (now - C.lastUi > 120) {
      C.lastUi = now
      const f = facing()
      if (C.yawT == null && f !== C.view) setState({ view: f })
      else emit()
    }
    if (moving || C.drag) inv()
  }

  /* ---------- textures per product ---------- */
  let want: ProductoId | null = null
  let muerto = false
  async function loadLabel(id: ProductoId) {
    want = id
    const [a, b] = await Promise.all([loadImage(imagenes.etiqueta(id)), scaled(imagenes.etiqueta(id, '-rim'), 2048)])
    if (want !== id) return
    const map = tex(a)
    const rim = tex(b, false)
    const oldMat = label.material
    const oldMap = C.map
    const oldRim = C.rim
    label.material = labelMaterial(map, rim)
    C.map = map
    C.rim = rim
    C.texId = id
    C.frames = 0
    setTimeout(() => {
      oldMat.dispose()
      oldMap?.dispose()
      oldRim?.dispose()
    }, 500)
    inv()
  }
  function clearPatches() {
    const old = C.patches
    C.patches = null
    patchGroup.clear()
    if (old)
      setTimeout(
        () =>
          old.forEach((p) => {
            p.mesh.geometry.dispose()
            p.mesh.material.dispose()
            p.map.dispose()
            p.rim.dispose()
          }),
        300,
      )
  }
  async function loadPatches(id: ProductoId) {
    try {
      const list = await Promise.all((['tabla', 'instr'] as const).map((k) => loadImage(imagenes.zoom(id, k)).then((im) => ({ k, im }))))
      if (muerto || C.id !== id || !C.hires || C.texId !== id || !C.rim) return
      clearPatches()
      const rimBase = C.rim
      C.patches = list.map(({ k, im }) => {
        const b = PAN[id][k]
        const map = tex(im)
        const r = rimBase.clone()
        r.repeat.set((b[2] - b[0]) / 4096, (b[3] - b[1]) / 1144)
        r.offset.set(b[0] / 4096, 1 - b[3] / 1144)
        r.needsUpdate = true
        const mesh = new Mesh(patchGeometry(b), labelMaterial(map, r, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
        mesh.renderOrder = 1
        patchGroup.add(mesh)
        return { k, map, rim: r, mesh }
      })
      emit()
      inv()
    } catch (e) {
      console.warn(e)
    }
  }

  /* ---------- size ---------- */
  function resize() {
    const r = stage.getBoundingClientRect()
    if (!r.width || !r.height) return
    C.W = r.width
    C.H = r.height
    C.s0 = s0Of(C.W, C.H)
    renderer.setSize(C.W, C.H, false)
    camera.aspect = C.W / C.H
    camera.updateProjectionMatrix()
    inv()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(stage)
  resize()

  /* ---------- pointer: drag = spin with inertia, vertical drag = tilt (pan when zoomed); pinch / wheel = zoom; double tap = zoom there ---------- */
  const pts = new Map<number, { x: number; y: number }>()
  let lastMove = 0
  let vx = 0
  let pinch: { d: number; z: number } | null = null
  let tap = { t: 0, x: 0, y: 0 }
  let moved = 0
  const wpp = () => (2 * sOf(C.zoom) * TANH) / C.H // cm per css px at the front surface
  const ray = new Raycaster()
  const ac = new AbortController()
  const on = { signal: ac.signal }
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || C.paused) return
    stage.setPointerCapture(e.pointerId)
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    C.drag = true
    C.yawT = null
    C.vel = 0
    vx = 0
    moved = 0
    lastMove = performance.now()
    stage.setAttribute('data-dragging', '')
    if (pts.size === 2) {
      const [a, b] = [...pts.values()]
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: C.zoomT }
    }
    inv()
  }, on)
  stage.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId)
    if (!p) return
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    p.x = e.clientX
    p.y = e.clientY
    moved += Math.abs(dx) + Math.abs(dy)
    if (pts.size >= 2 && pinch) {
      const [a, b] = [...pts.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      C.zoomT = C.zoom = Math.max(1, Math.min(zMax(), (pinch.z * d) / pinch.d))
      setState({ zoomed: C.zoomT > 1.05 })
      inv()
      return
    }
    const now = performance.now()
    const dtm = Math.max(1, now - lastMove)
    lastMove = now
    const dYaw = ((-dx * wpp()) / LR) * (C.zoom < 1.2 ? 1.15 : 1)
    C.yaw += dYaw
    vx = vx * 0.6 + ((dYaw / dtm) * 1000) * 0.4
    if (C.zoom > 1.05) {
      C.panT += dy * wpp()
      C.pan = C.panT
    } else C.elev = MathUtils.clamp(C.elev + dy * 0.25 * D2R, -5 * D2R, 20 * D2R)
    inv()
  }, on)
  const up = (e: PointerEvent) => {
    if (!pts.has(e.pointerId)) return
    pts.delete(e.pointerId)
    if (pts.size < 2) pinch = null
    if (pts.size) return
    C.drag = false
    stage.removeAttribute('data-dragging')
    if (performance.now() - lastMove < 90 && !C.rm) C.vel = MathUtils.clamp(vx, -14, 14)
    const now = performance.now()
    if (moved < 8 && e.type === 'pointerup') {
      if (now - tap.t < 330 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 24) {
        zoomAt(e)
        tap.t = 0
      } else tap = { t: now, x: e.clientX, y: e.clientY }
    }
    inv()
  }
  stage.addEventListener('pointerup', up, on)
  stage.addEventListener('pointercancel', up, on)
  function zoomAt(e: PointerEvent) {
    if (C.zoomT > 1.05) return setZoom(1)
    const r = stage.getBoundingClientRect()
    const ndc = new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hit = ray.intersectObject(label, false)[0]
    const v = facing() || 'tabla'
    const rz = readZoom(v === 'frente' ? 'tabla' : v).z
    if (!hit) return setZoom(rz)
    setYawT(C.yaw + Math.atan2(hit.point.x, hit.point.z))
    setZoom(Math.max(rz, 1.8), hit.point.y - CY)
  }
  stage.addEventListener(
    'wheel',
    (e) => {
      if (!(e.ctrlKey || C.zoomT > 1.02)) return // the drawer scrolls normally until the reader is zoomed
      e.preventDefault()
      const r = stage.getBoundingClientRect()
      const cy = e.clientY - r.top - r.height / 2
      const cx = e.clientX - r.left - r.width / 2
      const w0 = (2 * sOf(C.zoomT) * TANH) / C.H
      const z = Math.max(1, Math.min(zMax(), C.zoomT * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022))))
      const w1 = (2 * sOf(z) * TANH) / C.H
      C.yawT = (C.yawT ?? C.yaw) + (cx * (w0 - w1)) / LR
      C.vel = 0
      setZoom(z, C.panT + cy * (w1 - w0))
    },
    { passive: false, signal: ac.signal },
  )
  stage.addEventListener('keydown', (e) => {
    const k = e.key
    let hit = true
    if (k === 'ArrowLeft') setYawT((C.yawT ?? C.yaw) - 15 * D2R)
    else if (k === 'ArrowRight') setYawT((C.yawT ?? C.yaw) + 15 * D2R)
    else if (k === 'ArrowUp' && C.zoomT > 1.05) setZoom(C.zoomT, C.panT + 0.6)
    else if (k === 'ArrowDown' && C.zoomT > 1.05) setZoom(C.zoomT, C.panT - 0.6)
    else if (k === '+' || k === '=') api.zoom('in')
    else if (k === '-' || k === '_') api.zoom('out')
    else if (k === '0' || k === 'Home') {
      setZoom(1)
      api.snap('frente')
    } else hit = false
    if (hit) {
      e.preventDefault()
      inv()
    }
  }, on)

  /* ---------- public controller ---------- */
  const api: Lector = {
    gl: glName,
    show(id) {
      C.paused = false
      const changed = id !== C.id
      C.yaw = 0
      C.yawT = null
      C.vel = 0
      C.elev = ELEV
      C.zoom = C.zoomT = 1
      C.pan = C.panT = 0
      C.snapView = null
      C.hires = false
      clearPatches()
      if (changed) {
        C.id = id
        C.live = false
        C.frames = 0
        loadLabel(id).catch((err) => o.onError?.(err))
      } else C.frames = 0
      setState({ id, view: 'frente', zoomed: false })
      resize()
      inv()
      return changed ? false : C.live
    },
    snap(view) {
      C.snapView = view
      if (C.zoomT > 1.05 && view !== 'frente') frameView(view)
      else {
        setYawT(yawOfU(uOf(C.id!)[view]))
        if (C.zoomT > 1.05) setZoom(1)
      }
      setState({ view })
      inv()
    },
    zoom(k) {
      if (k === 'toggle') {
        if (C.zoomT > 1.05) return setZoom(1)
        return frameView((C.yawT != null && C.snapView) || facing() || 'frente')
      }
      setZoom(C.zoomT * (k === 'in' ? 1.4 : 1 / 1.4))
    },
    pause() {
      C.paused = true
      if (raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
      C.drag = false
      pts.clear()
      stage.removeAttribute('data-dragging')
    },
    dispose() {
      if (muerto) return
      api.pause()
      muerto = true
      want = null
      ro.disconnect()
      ac.abort()
      clearPatches()
      soltarMallas(scene)
      envRT.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
    get state() {
      return { id: C.id, view: C.view, zoomed: C.zoomed, live: C.live, zoom: C.zoom }
    },
  }
  return api
}
