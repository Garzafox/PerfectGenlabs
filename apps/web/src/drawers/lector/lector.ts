/* 3D label reader for the "Ver etiqueta" drawer: a real-size tub (10.5 × 9 cm) wearing the full label texture, with
   drag-to-spin + inertia, snaps to the front / nutrition table / instructions panels, zoom (buttons, wheel, pinch,
   double tap) and 3× reading panels swapped in when the screen asks for more detail than the base texture has.
   Loaded with a dynamic import() the first time the drawer opens, so three.js never weighs on the first page load. */
import { Mesh, Raycaster, Vector2 } from 'three'
import type { CylinderGeometry, MeshPhysicalMaterial, Texture } from 'three'
import type { ProductoId } from '#/data/productos'
import { imagenes } from '#/data/productos'
import { requerir } from '#/lib/requerir'
import type { Camara, Panel, Vista } from './camara'
import { crearCamara, PAN } from './camara'
import { armarEscena, labelMaterial, patchGeometry, soltarMallas } from './modelo'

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

interface Parche {
  k: Panel
  map: Texture
  rim: Texture
  mesh: Mesh<CylinderGeometry, MeshPhysicalMaterial>
}

interface Estado {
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
  W: number
  H: number
  want: ProductoId | null
  muerto: boolean
}

type Escena = ReturnType<typeof armarEscena>

interface Contexto extends Escena {
  stage: HTMLElement
  o: OpcionesLector
  cam: Camara
  C: Estado
  dprMaxZ: number
  emit: () => void
}

function crearContexto(stage: HTMLElement, host: HTMLElement, o: OpcionesLector): Contexto {
  const escena = armarEscena(host)
  const dprMaxZ = Math.min(devicePixelRatio || 1, 3)
  const C: Estado = {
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
    W: 400,
    H: 400,
    want: null,
    muerto: false,
  }
  const emit = () => o.onState?.({ id: cam.id, view: cam.view, zoomed: cam.zoomed, hires: !!C.patches, zoom: cam.zoom })
  const cam = crearCamara({ rm: !!o.rm, dprMax: dprMaxZ, alCambiar: emit })
  return { ...escena, stage, o, cam, C, dprMaxZ, emit }
}

function crearBucle(k: Contexto, paso: (dt: number) => boolean) {
  const { C, cam, renderer, scene, camera, o } = k
  let raf = 0
  let last = 0
  function inv() {
    if (!raf && !C.paused) raf = requestAnimationFrame(frame)
  }
  function frame(t: number) {
    raf = 0
    const dtRaw = last && t - last < 250 ? (t - last) / 1000 : 1 / 60
    last = t
    if (paso(dtRaw)) inv()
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
  function cancelar() {
    if (!raf) return
    cancelAnimationFrame(raf)
    raf = 0
  }
  return { inv, cancelar }
}

function colocarCamara({ camera, group }: Contexto, pose: { fov: number; y: number; z: number; mira: number; giro: number }) {
  if (Math.abs(camera.fov - pose.fov) > 1e-4) {
    camera.fov = pose.fov
    camera.updateProjectionMatrix()
  }
  camera.position.set(0, pose.y, pose.z)
  camera.lookAt(0, pose.mira, 0)
  group.rotation.y = pose.giro
}

function ajustarResolucion({ C, cam, renderer, dprMaxZ }: Contexto, moviendo: boolean) {
  const wantDpr = cam.zoom > 1.25 ? dprMaxZ : Math.min(devicePixelRatio || 1, 2)
  if (C.dprZ === wantDpr || cam.dragging || moviendo) return
  C.dprZ = wantDpr
  renderer.setPixelRatio(wantDpr)
  renderer.setSize(C.W, C.H, false)
}

function refrescarInterfaz({ C, cam, emit }: Contexto) {
  const now = performance.now()
  if (now - C.lastUi <= 120) return
  C.lastUi = now
  if (!cam.seguirVista()) emit()
}

function avanzar(k: Contexto, dt: number, cargarParches: (id: ProductoId) => void) {
  const { C, cam, renderer } = k
  const { moviendo, pose } = cam.paso(dt)
  colocarCamara(k, pose)
  if (!C.hires && cam.id && cam.pxPorCm() * renderer.getPixelRatio() > 150) {
    C.hires = true
    cargarParches(cam.id)
  }
  ajustarResolucion(k, moviendo)
  refrescarInterfaz(k)
  return moviendo || cam.dragging
}

function crearTexturas(k: Contexto, inv: () => void) {
  const { C, cam, label, patchGroup, tex } = k

  async function cargarEtiqueta(id: ProductoId) {
    C.want = id
    const [a, b] = await Promise.all([loadImage(imagenes.etiqueta(id)), scaled(imagenes.etiqueta(id, '-rim'), 2048)])
    if (C.want !== id) return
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

  function limpiarParches() {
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

  function crearParche(id: ProductoId, rimBase: Texture, { k: panel, im }: { k: Panel; im: HTMLImageElement }): Parche {
    const b = PAN[id][panel]
    const map = tex(im)
    const r = rimBase.clone()
    r.repeat.set((b[2] - b[0]) / 4096, (b[3] - b[1]) / 1144)
    r.offset.set(b[0] / 4096, 1 - b[3] / 1144)
    r.needsUpdate = true
    const mesh = new Mesh(patchGeometry(b), labelMaterial(map, r, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
    mesh.renderOrder = 1
    patchGroup.add(mesh)
    return { k: panel, map, rim: r, mesh }
  }

  async function cargarParches(id: ProductoId) {
    try {
      const list = await Promise.all((['tabla', 'instr'] as const).map((p) => loadImage(imagenes.zoom(id, p)).then((im) => ({ k: p, im }))))
      if (C.muerto || cam.id !== id || !C.hires || C.texId !== id || !C.rim) return
      limpiarParches()
      const rimBase = C.rim
      C.patches = list.map((item) => crearParche(id, rimBase, item))
      k.emit()
      inv()
    } catch (e) {
      console.warn(e)
    }
  }

  return { cargarEtiqueta, limpiarParches, cargarParches }
}

function crearMedida(k: Contexto, inv: () => void) {
  const { stage, C, cam, renderer, camera } = k
  function resize() {
    const r = stage.getBoundingClientRect()
    if (!r.width || !r.height) return
    C.W = r.width
    C.H = r.height
    cam.medir(C.W, C.H)
    renderer.setSize(C.W, C.H, false)
    camera.aspect = C.W / C.H
    camera.updateProjectionMatrix()
    inv()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(stage)
  resize()
  return { resize, desconectar: () => ro.disconnect() }
}

interface Gestos {
  pts: Map<number, { x: number; y: number }>
  lastMove: number
  pinchD: number
  tap: { t: number; x: number; y: number }
  moved: number
  ray: Raycaster
}

const distanciaDedos = (g: Gestos) => {
  const [a, b] = [...g.pts.values()]
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
}

function alBajar({ stage, C, cam }: Contexto, g: Gestos, inv: () => void) {
  return (e: PointerEvent) => {
    if (e.button !== 0 || C.paused) return
    stage.setPointerCapture(e.pointerId)
    g.pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    cam.agarrar()
    g.moved = 0
    g.lastMove = performance.now()
    stage.setAttribute('data-dragging', '')
    if (g.pts.size === 2) {
      g.pinchD = distanciaDedos(g)
      cam.empezarPellizco()
    }
    inv()
  }
}

function alMover({ cam }: Contexto, g: Gestos, inv: () => void) {
  return (e: PointerEvent) => {
    const p = g.pts.get(e.pointerId)
    if (!p) return
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    p.x = e.clientX
    p.y = e.clientY
    g.moved += Math.abs(dx) + Math.abs(dy)
    if (g.pts.size >= 2 && g.pinchD) cam.pellizcar(distanciaDedos(g) / g.pinchD)
    else {
      const now = performance.now()
      const dtm = Math.max(1, now - g.lastMove)
      g.lastMove = now
      cam.arrastrar(dx, dy, dtm)
    }
    inv()
  }
}

function tocarDoble({ stage, camera, label, cam }: Contexto, g: Gestos, e: PointerEvent) {
  cam.tocarDoble(() => {
    const r = stage.getBoundingClientRect()
    const ndc = new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    g.ray.setFromCamera(ndc, camera)
    return g.ray.intersectObject(label, false)[0]?.point ?? null
  })
}

function registrarToque(k: Contexto, g: Gestos, e: PointerEvent) {
  const now = performance.now()
  if (now - g.tap.t < 330 && Math.hypot(e.clientX - g.tap.x, e.clientY - g.tap.y) < 24) {
    tocarDoble(k, g, e)
    g.tap.t = 0
  } else g.tap = { t: now, x: e.clientX, y: e.clientY }
}

function alSubir(k: Contexto, g: Gestos, inv: () => void) {
  return (e: PointerEvent) => {
    if (!g.pts.has(e.pointerId)) return
    g.pts.delete(e.pointerId)
    if (g.pts.size < 2) g.pinchD = 0
    if (g.pts.size) return
    k.stage.removeAttribute('data-dragging')
    k.cam.soltar(performance.now() - g.lastMove < 90)
    if (g.moved < 8 && e.type === 'pointerup') registrarToque(k, g, e)
    inv()
  }
}

function alRueda({ stage, cam }: Contexto, inv: () => void) {
  return (e: WheelEvent) => {
    const cursor = () => {
      const r = stage.getBoundingClientRect()
      return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2] as const
    }
    if (!cam.rueda(e.deltaY, e.ctrlKey, cursor)) return
    e.preventDefault()
    inv()
  }
}

function alTeclear({ cam }: Contexto, inv: () => void) {
  return (e: KeyboardEvent) => {
    if (!cam.tecla(e.key)) return
    e.preventDefault()
    inv()
  }
}

function crearPuntero(k: Contexto, inv: () => void, signal: AbortSignal) {
  const g: Gestos = { pts: new Map(), lastMove: 0, pinchD: 0, tap: { t: 0, x: 0, y: 0 }, moved: 0, ray: new Raycaster() }
  const { stage } = k
  const subir = alSubir(k, g, inv)
  stage.addEventListener('pointerdown', alBajar(k, g, inv), { signal })
  stage.addEventListener('pointermove', alMover(k, g, inv), { signal })
  stage.addEventListener('pointerup', subir, { signal })
  stage.addEventListener('pointercancel', subir, { signal })
  stage.addEventListener('wheel', alRueda(k, inv), { passive: false, signal })
  stage.addEventListener('keydown', alTeclear(k, inv), { signal })
  return { olvidar: () => g.pts.clear() }
}

interface Partes {
  bucle: ReturnType<typeof crearBucle>
  texturas: ReturnType<typeof crearTexturas>
  medida: ReturnType<typeof crearMedida>
  puntero: ReturnType<typeof crearPuntero>
  ac: AbortController
}

function crearApi(k: Contexto, { bucle, texturas, medida, puntero, ac }: Partes): Lector {
  const { C, cam, o, stage, scene, envRT, renderer } = k
  const api: Lector = {
    gl: k.glName,
    show(id) {
      C.paused = false
      C.hires = false
      texturas.limpiarParches()
      const changed = cam.abrir(id)
      if (changed) {
        C.live = false
        C.frames = 0
        texturas.cargarEtiqueta(id).catch((err) => o.onError?.(err))
      } else C.frames = 0
      medida.resize()
      bucle.inv()
      return changed ? false : C.live
    },
    snap(view) {
      cam.snap(view)
      bucle.inv()
    },
    zoom(z) {
      cam.acercar(z)
      bucle.inv()
    },
    pause() {
      C.paused = true
      bucle.cancelar()
      cam.soltar(false)
      puntero.olvidar()
      stage.removeAttribute('data-dragging')
    },
    dispose() {
      if (C.muerto) return
      api.pause()
      C.muerto = true
      C.want = null
      medida.desconectar()
      ac.abort()
      texturas.limpiarParches()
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

/** stage: the element that takes the pointer; host: where the canvas goes. */
export function mount(stage: HTMLElement, host: HTMLElement, o: OpcionesLector): Lector {
  const k = crearContexto(stage, host, o)
  const bucle = crearBucle(k, (dt) => avanzar(k, dt, (id) => void texturas.cargarParches(id)))
  const texturas = crearTexturas(k, bucle.inv)
  const medida = crearMedida(k, bucle.inv)
  const ac = new AbortController()
  const puntero = crearPuntero(k, bucle.inv, ac.signal)
  return crearApi(k, { bucle, texturas, medida, puntero, ac })
}
