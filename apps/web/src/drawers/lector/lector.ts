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
import type { MeshPhysicalMaterialParameters, Object3D } from 'three'
import type { ProductoId } from '#/data/productos'
import { imagenes } from '#/data/productos'
import { requerir } from '#/lib/requerir'
import type { Caja, Panel, Vista } from './camara'
import { crearCamara, LH, LR, PAN } from './camara'
import { CY, FOV, M } from './encuadre'

export type { Vista }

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

/* ---------- geometry (cm; y from the base; the tub's size lives in ./encuadre, the label's in ./camara) ---------- */
function bodyGeometry() {
  const p = [new Vector2(0, 0)]
  for (let i = 0; i <= 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * (Math.PI / 2)
    p.push(new Vector2(M.R - M.baseCorner + Math.cos(a) * M.baseCorner, M.baseCorner + Math.sin(a) * M.baseCorner))
  }
  p.push(
    new Vector2(M.R, M.shoulder - 0.05),
    new Vector2(M.R - 0.05, M.shoulder),
    new Vector2(M.ringR, M.shoulder),
    new Vector2(M.ringR, M.ringY1),
    new Vector2(0, M.ringY1),
  )
  return new LatheGeometry(p, 160, -Math.PI, Math.PI * 2)
}
function lidGeometry() {
  const p = [
    new Vector2(M.ringR, M.ringY1),
    new Vector2(M.lidR - 0.03, M.ringY1),
    new Vector2(M.lidR, M.ringY1 + 0.04),
    new Vector2(M.lidR, M.lidTop - M.lidCorner),
  ]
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
  const x = requerir(c.getContext('2d', { willReadFrequently: true }), 'canvas 2d')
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
  const bx = requerir(blur.getContext('2d', { willReadFrequently: true }), 'canvas 2d')
  bx.filter = 'blur(1.6px)'
  bx.drawImage(c, 0, 0)
  bx.filter = 'none'
  const src = bx.getImageData(0, 0, W, H).data
  const out = x.createImageData(W, H)
  const d = out.data
  const k = 2.2
  const hgt = (i: number, j: number) => (src[(((j + H) % H) * W + ((i + W) % W)) * 4] ?? 0) / 255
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
  const x = requerir(c.getContext('2d'), 'canvas 2d')
  x.imageSmoothingQuality = 'high'
  x.drawImage(im, 0, 0, c.width, c.height)
  return c
}

/* ---------- shared look: studio environment built in code (dark room + softboxes, no HDR download) ---------- */
function studioScene() {
  const s = new Scene()
  s.add(
    new Mesh(new SphereGeometry(60, 32, 16), new MeshBasicMaterial({ color: new Color(0x2a2926).multiplyScalar(0.55), side: BackSide })),
  )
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
  const fl = new Mesh(
    new PlaneGeometry(120, 120),
    new MeshBasicMaterial({ color: new Color(0xd9d6cc).multiplyScalar(0.35), side: DoubleSide }),
  )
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
  const x = requerir(c.getContext('2d'), 'canvas 2d')
  const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2)
  const paradas: ReadonlyArray<readonly [number, number]> = [
    [0, 0.62],
    [0.56, 0.6],
    [0.6, 0.5],
    [0.64, 0.3],
    [0.7, 0.17],
    [0.8, 0.07],
    [0.9, 0.02],
    [1, 0],
  ]
  for (const [o, a] of paradas) g.addColorStop(o, `rgba(0,0,0,${a})`)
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
    for (const m of Array.isArray(ob.material) ? ob.material : [ob.material]) {
      for (const v of Object.values(m)) if (v instanceof Texture) v.dispose()
      m.dispose()
    }
  })
}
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
  const luces: Array<[[number, number, number], number]> = [
    [[-7, 11, 13], 1.55],
    [[9, 4, 7], 0.45],
    [[2, 9, -14], 1.1],
  ]
  for (const [p, k] of luces) {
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
  const label = new Mesh<ReturnType<typeof labelGeometry>, MeshBasicMaterial | MeshPhysicalMaterial>(
    labelGeometry(),
    new MeshBasicMaterial({ visible: false }),
  )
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

  /* ---------- state; the camera rules live in ./camara ---------- */
  interface Parche {
    k: Panel
    map: Texture
    rim: Texture
    mesh: Mesh<CylinderGeometry, MeshPhysicalMaterial>
  }
  const dprMaxZ = Math.min(devicePixelRatio || 1, 3)
  interface EstadoLector {
    hires: boolean
    dprZ: number | null
    lastUi: number
    map: Texture | null
    rim: Texture | null
    texId: ProductoId | null
    frames: number
    live: boolean
    paused: boolean
    patches: Parche[] | null
  }
  const C: EstadoLector = {
    hires: false,
    dprZ: null,
    lastUi: 0,
    map: null,
    rim: null,
    texId: null,
    frames: 0,
    live: false,
    paused: false,
    patches: null,
  }
  const emit = () => o.onState?.({ id: cam.id, view: cam.view, zoomed: cam.zoomed, hires: !!C.patches, zoom: cam.zoom })
  const cam = crearCamara({ rm: !!o.rm, dprMax: dprMaxZ, alCambiar: emit })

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
    if (C.map && C.texId === cam.id) {
      C.frames++
      if (C.frames < 6) inv()
      if (C.frames === 3 && !C.live) {
        C.live = true
        o.onLive?.(requerir(cam.id))
      }
    }
  }
  function tick(dt: number) {
    const { moviendo, pose } = cam.paso(dt)
    if (Math.abs(camera.fov - pose.fov) > 1e-4) {
      camera.fov = pose.fov
      camera.updateProjectionMatrix()
    }
    camera.position.set(0, pose.y, pose.z)
    camera.lookAt(0, pose.mira, 0)
    group.rotation.y = pose.giro
    // 3× reading panels once the screen asks for more than the 4096 label gives (≈ 145 px/cm)
    if (!C.hires && cam.id && cam.pxPorCm() * renderer.getPixelRatio() > 150) {
      C.hires = true
      void loadPatches(cam.id)
    }
    const wantDpr = cam.zoom > 1.25 ? dprMaxZ : Math.min(devicePixelRatio || 1, 2)
    if (C.dprZ !== wantDpr && !cam.dragging && !moviendo) {
      C.dprZ = wantDpr
      renderer.setPixelRatio(wantDpr)
      renderer.setSize(W, H, false)
    }
    const now = performance.now()
    if (now - C.lastUi > 120) {
      C.lastUi = now
      if (!cam.seguirVista()) emit()
    }
    if (moviendo || cam.dragging) inv()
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
      if (muerto || cam.id !== id || !C.hires || C.texId !== id || !C.rim) return
      clearPatches()
      const rimBase = C.rim
      C.patches = list.map(({ k, im }) => {
        const b = PAN[id][k]
        const map = tex(im)
        const r = rimBase.clone()
        r.repeat.set((b[2] - b[0]) / 4096, (b[3] - b[1]) / 1144)
        r.offset.set(b[0] / 4096, 1 - b[3] / 1144)
        r.needsUpdate = true
        const mesh = new Mesh(
          patchGeometry(b),
          labelMaterial(map, r, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
        )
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
  let W = 400
  let H = 400
  function resize() {
    const r = stage.getBoundingClientRect()
    if (!r.width || !r.height) return
    W = r.width
    H = r.height
    cam.medir(W, H)
    renderer.setSize(W, H, false)
    camera.aspect = W / H
    camera.updateProjectionMatrix()
    inv()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(stage)
  resize()

  /* ---------- pointer: drag = spin with inertia, vertical drag = tilt (pan when zoomed); pinch / wheel = zoom; double tap = zoom there ---------- */
  const pts = new Map<number, { x: number; y: number }>()
  let lastMove = 0
  let pinchD = 0
  const distanciaDedos = () => {
    const [a, b] = [...pts.values()]
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }
  let tap = { t: 0, x: 0, y: 0 }
  let moved = 0
  const ray = new Raycaster()
  const ac = new AbortController()
  const on = { signal: ac.signal }
  stage.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || C.paused) return
      stage.setPointerCapture(e.pointerId)
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      cam.agarrar()
      moved = 0
      lastMove = performance.now()
      stage.setAttribute('data-dragging', '')
      if (pts.size === 2) {
        pinchD = distanciaDedos()
        cam.empezarPellizco()
      }
      inv()
    },
    on,
  )
  stage.addEventListener(
    'pointermove',
    (e) => {
      const p = pts.get(e.pointerId)
      if (!p) return
      const dx = e.clientX - p.x
      const dy = e.clientY - p.y
      p.x = e.clientX
      p.y = e.clientY
      moved += Math.abs(dx) + Math.abs(dy)
      if (pts.size >= 2 && pinchD) {
        cam.pellizcar(distanciaDedos() / pinchD)
        inv()
        return
      }
      const now = performance.now()
      const dtm = Math.max(1, now - lastMove)
      lastMove = now
      cam.arrastrar(dx, dy, dtm)
      inv()
    },
    on,
  )
  const up = (e: PointerEvent) => {
    if (!pts.has(e.pointerId)) return
    pts.delete(e.pointerId)
    if (pts.size < 2) pinchD = 0
    if (pts.size) return
    stage.removeAttribute('data-dragging')
    cam.soltar(performance.now() - lastMove < 90)
    const now = performance.now()
    if (moved < 8 && e.type === 'pointerup') {
      if (now - tap.t < 330 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 24) {
        cam.tocarDoble(() => {
          const r = stage.getBoundingClientRect()
          const ndc = new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
          ray.setFromCamera(ndc, camera)
          return ray.intersectObject(label, false)[0]?.point ?? null
        })
        tap.t = 0
      } else tap = { t: now, x: e.clientX, y: e.clientY }
    }
    inv()
  }
  stage.addEventListener('pointerup', up, on)
  stage.addEventListener('pointercancel', up, on)
  stage.addEventListener(
    'wheel',
    (e) => {
      const cursor = () => {
        const r = stage.getBoundingClientRect()
        return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2] as const
      }
      // the drawer scrolls normally until the reader is zoomed
      if (!cam.rueda(e.deltaY, e.ctrlKey, cursor)) return
      e.preventDefault()
      inv()
    },
    { passive: false, signal: ac.signal },
  )
  stage.addEventListener(
    'keydown',
    (e) => {
      if (!cam.tecla(e.key)) return
      e.preventDefault()
      inv()
    },
    on,
  )

  /* ---------- public controller ---------- */
  const api: Lector = {
    gl: glName,
    show(id) {
      C.paused = false
      C.hires = false
      clearPatches()
      const changed = cam.abrir(id)
      if (changed) {
        C.live = false
        C.frames = 0
        loadLabel(id).catch((err) => o.onError?.(err))
      } else C.frames = 0
      resize()
      inv()
      return changed ? false : C.live
    },
    snap(view) {
      cam.snap(view)
      inv()
    },
    zoom(k) {
      cam.acercar(k)
      inv()
    },
    pause() {
      C.paused = true
      if (raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
      cam.soltar(false)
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
      return { id: cam.id, view: cam.view, zoomed: cam.zoomed, live: C.live, zoom: cam.zoom }
    },
  }
  return api
}
