/* Hover quarter-turn for the shop cards: scrubs the tub's turntable (frames 0–90°) with a critically damped spring (ω = 3)
   and back. Only with a fine pointer and motion allowed. Frames are fetched after the first hover on that card,
   coarse-to-fine so the turn works from the start, three requests at a time, one retry. */
import type { Formato, ProductoId } from '#/data/productos'
import { imagenes } from '#/data/productos'

interface Cuadro {
  ok: boolean
  src: string
}
const cuadros = new Map<ProductoId, Cuadro[]>()
const ORDEN_CARGA = [0, 9, 5, 2, 7, 4, 1, 8, 3, 6]

/** The format the browser picked for the card stills (AVIF where it decodes it), reused for frames and the drawer's still. */
export function formatoBote(): Formato {
  const img = document.querySelector<HTMLImageElement>('[data-bote] img')
  return /\.avif(\?|$)/.test(img?.currentSrc ?? '') ? 'avif' : 'webp'
}

function cargar(id: ProductoId) {
  if (cuadros.has(id)) return
  const f = formatoBote()
  const dense = (window.devicePixelRatio || 1) >= 1.5 // 720 × 900 on dense screens, else 432 × 540
  const fr: Cuadro[] = Array.from({ length: 10 }, (_, k) => ({ ok: false, src: imagenes.giro(id, k, f, dense) }))
  cuadros.set(id, fr)
  const cola = [...ORDEN_CARGA]
  const siguiente = () => {
    const k = cola.shift()
    if (k == null) return
    const c = fr[k]
    const pedir = (reintento: boolean) => {
      const im = new Image()
      im.decoding = 'async'
      im.onload = () =>
        (im.decode ? im.decode() : Promise.resolve())
          .catch(() => {})
          .then(() => {
            c.ok = true
            arrancar()
            siguiente()
          })
      im.onerror = () => (reintento ? window.setTimeout(() => pedir(false), 400) : siguiente())
      im.src = c.src
    }
    pedir(true)
  }
  siguiente()
  siguiente()
  siguiente()
}

export interface Giro {
  id: ProductoId
  /** The card's tub box: gets [data-turn] while a frame is shown. */
  caja: HTMLElement
  /** The turntable <img> laid over the still. */
  cuadro: HTMLImageElement
  ang: number
  vel: number
  meta: number
  mostrado: string | null
}

const activos = new Set<Giro>()
let raf = 0
let ultimo = 0

function arrancar() {
  if (!raf) {
    ultimo = 0
    raf = requestAnimationFrame(paso)
  }
}

function paso(t: number) {
  raf = 0
  const dt = ultimo ? Math.min((t - ultimo) / 1000, 1 / 30) : 1 / 60
  ultimo = t
  let ocupado = false
  activos.forEach((g) => {
    const w = 3
    const x = g.ang - g.meta
    g.vel += (-w * w * x - 2 * w * g.vel) * dt
    g.ang += g.vel * dt
    if (Math.abs(x) < 0.05 && Math.abs(g.vel) < 0.05) {
      g.ang = g.meta
      g.vel = 0
    } else ocupado = true
    mostrar(g)
  })
  if (ocupado) raf = requestAnimationFrame(paso)
}

function mostrar(g: Giro) {
  const fr = cuadros.get(g.id)
  const encendido = g.meta > 0 || g.ang > 4
  let c: Cuadro | null = null
  if (encendido && fr) {
    const k = Math.max(0, Math.min(9, Math.round(g.ang / 10)))
    for (let d = 0; d < 10 && !c; d++)
      for (const kk of [k - d, k + d])
        if (kk >= 0 && kk <= 9 && fr[kk].ok) {
          c = fr[kk]
          break
        }
  }
  if (c && g.mostrado !== c.src) {
    g.cuadro.src = c.src
    g.mostrado = c.src
  }
  g.caja.toggleAttribute('data-turn', !!c)
}

export function nuevoGiro(id: ProductoId, caja: HTMLElement, cuadro: HTMLImageElement): Giro {
  const g: Giro = { id, caja, cuadro, ang: 0, vel: 0, meta: 0, mostrado: null }
  activos.add(g)
  return g
}
export function girar(g: Giro) {
  cargar(g.id)
  g.meta = 90
  arrancar()
}
export function regresar(g: Giro) {
  g.meta = 0
  arrancar()
}
export function soltar(g: Giro) {
  activos.delete(g)
}
