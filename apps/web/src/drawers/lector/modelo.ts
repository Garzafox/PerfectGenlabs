import {
  AdditiveBlending,
  AmbientLight,
  BackSide,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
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
  RepeatWrapping,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  Vector2,
  WebGLRenderer,
} from 'three'
import type { MeshPhysicalMaterialParameters, Object3D } from 'three'
import { requerir } from '#/lib/requerir'
import type { Caja } from './camara'
import { LH, LR } from './camara'
import { CY, FOV, M } from './encuadre'

export function bodyGeometry() {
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
export function lidGeometry() {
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
export function wrapGeometry() {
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
export function labelGeometry() {
  const g = new CylinderGeometry(LR, LR, LH, 256, 1, true, -Math.PI, Math.PI * 2)
  g.translate(0, M.labelY0 + LH / 2, 0)
  return g
}
/** A patch of the same cylinder covering exactly one label-px box (the 3× reading panels). */
export function patchGeometry([x0, y0, x1, y1]: Caja) {
  const u0 = x0 / 4096
  const u1 = x1 / 4096
  const yt = M.labelY1 - (y0 / 1144) * LH
  const yb = M.labelY1 - (y1 / 1144) * LH
  const g = new CylinderGeometry(LR + 0.006, LR + 0.006, yt - yb, 96, 1, true, -Math.PI + u0 * Math.PI * 2, (u1 - u0) * Math.PI * 2)
  g.translate(0, (yt + yb) / 2, 0)
  return g
}

const ARRUGAS_W = 1024
const ARRUGAS_H = 512

type Pincel = CanvasRenderingContext2D
type Azar = () => number

function lienzo(W: number, H: number) {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  return { c, x: requerir(c.getContext('2d', { willReadFrequently: true }), 'canvas 2d') }
}

function manchasSuaves(x: Pincel, r: Azar) {
  for (let i = 0; i < 46; i++) {
    const u = r() * ARRUGAS_W
    const v = r() * ARRUGAS_H
    const rad = 30 + r() * 90
    const gr = x.createRadialGradient(u, v, 0, u, v, rad)
    const lt = r() < 0.5
    gr.addColorStop(0, lt ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.22)')
    gr.addColorStop(1, 'rgba(128,128,128,0)')
    x.fillStyle = gr
    x.fillRect(u - rad, v - rad, rad * 2, rad * 2)
  }
}

function arrugasLargas(x: Pincel, r: Azar) {
  for (let i = 0; i < 340; i++) {
    const len = ARRUGAS_H * (0.04 + r() * 0.26)
    const ang = (r() - 0.5) * 1.2
    const u = r() * ARRUGAS_W
    const v0 = r() * ARRUGAS_H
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
}

function pliegues(x: Pincel, r: Azar) {
  for (let i = 0; i < 70; i++) {
    const v = ARRUGAS_H - r() * ARRUGAS_H * 0.2
    const u = r() * ARRUGAS_W
    const len = 30 + r() * 120
    x.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.45)' : 'rgba(0,0,0,.45)'
    x.lineWidth = 1 + r() * 2.5
    x.beginPath()
    x.moveTo(u, v)
    x.quadraticCurveTo(u + len / 2, v + (r() - 0.5) * 18, u + len, v + (r() - 0.5) * 8)
    x.stroke()
  }
}

function alturasANormales(x: Pincel, origen: HTMLCanvasElement) {
  const W = ARRUGAS_W
  const H = ARRUGAS_H
  const { x: bx } = lienzo(W, H)
  bx.filter = 'blur(1.6px)'
  bx.drawImage(origen, 0, 0)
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
}

export function wrinkleNormals() {
  const { c, x } = lienzo(ARRUGAS_W, ARRUGAS_H)
  let sd = 11
  const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647
  x.fillStyle = '#808080'
  x.fillRect(0, 0, ARRUGAS_W, ARRUGAS_H)
  x.lineCap = 'round'
  manchasSuaves(x, r)
  arrugasLargas(x, r)
  pliegues(x, r)
  alturasANormales(x, c)
  const t = new CanvasTexture(c)
  t.wrapS = RepeatWrapping
  t.colorSpace = NoColorSpace
  t.anisotropy = 8
  return t
}

interface Softbox {
  w: number
  h: number
  pos: [number, number, number]
  k: number
  col?: number
}

function studioScene() {
  const s = new Scene()
  s.add(
    new Mesh(new SphereGeometry(60, 32, 16), new MeshBasicMaterial({ color: new Color(0x2a2926).multiplyScalar(0.55), side: BackSide })),
  )
  const box = ({ w, h, pos, k, col = 0xfffaf0 }: Softbox) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(col).multiplyScalar(k), side: DoubleSide }))
    m.position.set(...pos)
    m.lookAt(0, 0, 0)
    s.add(m)
  }
  box({ w: 46, h: 16, pos: [0, 34, 6], k: 2.6 })
  box({ w: 9, h: 46, pos: [-34, 6, 16], k: 3.4 })
  box({ w: 7, h: 40, pos: [33, 4, -4], k: 2.0, col: 0xf4f7ff })
  box({ w: 30, h: 9, pos: [-6, 12, 44], k: 1.6 })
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
export function labelMaterial(map: Texture, rim: Texture | null, extra: MeshPhysicalMaterialParameters = {}) {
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
export function soltarMallas(root: Object3D) {
  root.traverse((ob) => {
    if (!(ob instanceof Mesh)) return
    ob.geometry.dispose()
    for (const m of Array.isArray(ob.material) ? ob.material : [ob.material]) {
      for (const v of Object.values(m)) if (v instanceof Texture) v.dispose()
      m.dispose()
    }
  })
}

function nombreGL(renderer: WebGLRenderer) {
  try {
    const c = renderer.getContext()
    const e = c.getExtension('WEBGL_debug_renderer_info')
    return `${e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER)} · WebGL ${renderer.capabilities.isWebGL2 ? 2 : 1}`
  } catch {
    return ''
  }
}

function crearRenderer(host: HTMLElement) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = 1
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2))
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'
  host.appendChild(renderer.domElement)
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
  return { renderer, glName: nombreGL(renderer), tex }
}

const LUCES: ReadonlyArray<readonly [readonly [number, number, number], number]> = [
  [[-7, 11, 13], 1.55],
  [[9, 4, 7], 0.45],
  [[2, 9, -14], 1.1],
]

function ambientar(renderer: WebGLRenderer, scene: Scene) {
  const pm = new PMREMGenerator(renderer)
  const studio = studioScene()
  const envRT = pm.fromScene(studio, 0.02)
  scene.environment = envRT.texture
  scene.environmentIntensity = 1
  pm.dispose()
  soltarMallas(studio)
  scene.add(new AmbientLight(0xffffff, 0.18))
  for (const [p, k] of LUCES) {
    const l = new DirectionalLight(0xffffff, k)
    l.position.set(...p)
    scene.add(l)
  }
  return envRT
}

function armarTub(scene: Scene) {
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
  return { group, label, patchGroup }
}

export function armarEscena(host: HTMLElement) {
  const { renderer, glName, tex } = crearRenderer(host)
  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV, 1, 0.3, 200)
  camera.position.set(0, CY, 40)
  const envRT = ambientar(renderer, scene)
  return { renderer, glName, tex, scene, camera, envRT, ...armarTub(scene) }
}
