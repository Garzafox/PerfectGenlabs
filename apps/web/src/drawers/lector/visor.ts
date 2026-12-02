/* What the label reader shows, whichever way it is drawn: the live 3D tub (./lector, fetched with import() on the first
   open) or, with no WebGL, reduced motion, ?nogl or a load failure, the stills + flat 3× panels. LabelReader renders
   `leer()` and forwards clicks; this module owns the mode, the view state of both ways and the 3D controller's life.
   What it needs from the browser (the 3D module, WebGL, reduced motion) comes in as Dependencias, so its tests run it
   against a fake Lector. */
import type { ProductoId } from '#/data/productos'
import { menosMovimiento } from '#/lib/movimiento'
import { cajaPoster } from './encuadre'
import type * as ModuloLector from './lector'
import type { EstadoLector, Lector, Vista } from './lector'

export type Modo = 'idle' | 'loading' | 'live' | 'nogl'

export interface EstadoVisor {
  modo: Modo
  /** Panel facing the viewer; null while the tub sits between two. */
  vista: Vista | null
  zoomed: boolean
  /** The 3× reading panels are on the 3D tub. */
  hires: boolean
  zoom: number
  /** The live tub is on screen (the still fades out). */
  vivo: boolean
}

export interface ElementosVisor {
  /** Takes the pointer; the 3D tub fills it. */
  stage: HTMLElement
  /** Where the canvas goes. */
  host: HTMLElement
  /** Scroller of the flat 3× panel. */
  flat: HTMLElement
  /** E's still, placed where the 3D camera puts the tub. */
  poster: HTMLElement
}

export interface Visor {
  /** Current state; a new object on every change (useSyncExternalStore). */
  leer: () => EstadoVisor
  suscribir: (fn: () => void) => () => void
  /** Pick the mode and, with WebGL, fetch and mount the 3D tub. Returns the teardown. */
  conectar(el: ElementosVisor): () => void
  /** Every open and every product change: front view, no zoom. */
  abrir(id: ProductoId): void
  /** Drawer closed: the render loop pauses. */
  cerrar(): void
  snap(v: Vista): void
  zoom(k: 'in' | 'out' | 'toggle'): void
}

export interface Dependencias {
  /** Fetches the 3D tub's module. */
  cargar: () => Promise<Pick<typeof ModuloLector, 'mount'>>
  /** Whether to draw the live tub: false with reduced motion, ?nogl or no WebGL. */
  conGL: () => boolean
  /** Reduced motion, handed to the 3D tub. */
  menosMovimiento: () => boolean
}

const INICIAL: EstadoVisor = { modo: 'idle', vista: 'frente', zoomed: false, hires: false, zoom: 1, vivo: false }
const NUEVA_VISTA = { vista: 'frente', zoomed: false, hires: false, zoom: 1, vivo: false } satisfies Partial<EstadoVisor>

function sinWebGL() {
  if (menosMovimiento() || new URLSearchParams(location.search).has('nogl')) return true
  try {
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2') ?? c.getContext('webgl')
    /* only a probe: hand the context back now, browsers cap how many can be alive */
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !gl
  } catch {
    return true
  }
}

const NAVEGADOR: Dependencias = { cargar: () => import('./lector'), conGL: () => !sinWebGL(), menosMovimiento }

/** Keeps the still where the camera puts the tub at zoom 1, so the cross-fade to the live tub barely moves. */
function colocarPoster(stage: HTMLElement, poster: HTMLElement) {
  const colocar = () => {
    const W = stage.clientWidth
    const H = stage.clientHeight
    if (!W || !H) return
    const c = cajaPoster(W, H)
    poster.style.height = c.height.toFixed(1) + 'px'
    poster.style.left = c.left.toFixed(1) + 'px'
    poster.style.top = c.top.toFixed(1) + 'px'
  }
  const ro = new ResizeObserver(colocar)
  ro.observe(stage)
  colocar()
  return () => ro.disconnect()
}

const CLAVES_ESTADO: ReadonlyArray<keyof EstadoVisor> = ['modo', 'vista', 'zoomed', 'hires', 'zoom', 'vivo']

function crearAlmacen() {
  let e = INICIAL
  const fns = new Set<() => void>()
  return {
    leer: () => e,
    suscribir: (fn: () => void) => {
      fns.add(fn)
      return () => fns.delete(fn)
    },
    poner: (p: Partial<EstadoVisor>) => {
      const siguiente = { ...e, ...p }
      if (CLAVES_ESTADO.every((k) => e[k] === siguiente[k])) return
      e = siguiente
      fns.forEach((fn) => fn())
    },
  }
}

export function crearVisor(id0: ProductoId, dep: Dependencias = NAVEGADOR): Visor {
  const { leer, suscribir, poner } = crearAlmacen()
  let id = id0
  let abierto = false
  let ctl: Lector | null = null
  let flat: HTMLElement | null = null
  const fallar = (err: unknown) => {
    if (leer().modo === 'nogl') return
    console.warn('Lector 3D no disponible; se usan imágenes fijas.', err)
    ctl?.pause()
    poner({ modo: 'nogl', vivo: false, zoomed: false })
  }

  return {
    leer,
    suscribir,
    conectar(el) {
      flat = el.flat
      const quitarPoster = colocarPoster(el.stage, el.poster)
      let vigente = true
      let guard: ReturnType<typeof setTimeout> | undefined
      if (!dep.conGL()) poner({ modo: 'nogl' })
      else {
        poner({ modo: 'loading' })
        guard = setTimeout(() => !ctl && fallar(new Error('el módulo 3D no respondió')), 15000)
        dep
          .cargar()
          .then((m) => {
            if (!vigente || leer().modo !== 'loading') return
            const c = m.mount(el.stage, el.host, {
              rm: dep.menosMovimiento(),
              onError: (err) => vigente && fallar(err),
              onState: (st: EstadoLector) => st.id === id && poner({ vista: st.view, zoomed: st.zoomed, hires: st.hires, zoom: st.zoom }),
              onLive: (lid) => lid === id && leer().modo === 'live' && poner({ vivo: true }),
            })
            clearTimeout(guard)
            ctl = c
            poner({ modo: 'live' })
            if (c.show(id)) poner({ vivo: true })
            if (!abierto) c.pause()
          })
          .catch((err) => vigente && fallar(err))
      }
      return () => {
        vigente = false
        clearTimeout(guard)
        quitarPoster()
        ctl?.dispose()
        ctl = null
        flat = null
        poner({ modo: 'idle', vivo: false })
      }
    },
    abrir(nid) {
      id = nid
      abierto = true
      poner(NUEVA_VISTA)
      if (ctl && leer().modo === 'live' && ctl.show(nid)) poner({ vivo: true })
    },
    cerrar() {
      abierto = false
      ctl?.pause()
    },
    snap(v) {
      if (leer().modo === 'live' && ctl) return ctl.snap(v)
      poner({ vista: v })
      if (leer().modo === 'nogl' && leer().zoomed) flat?.scrollTo(0, 0)
    },
    zoom(k) {
      if (leer().modo === 'live' && ctl) return ctl.zoom(k)
      if (leer().modo === 'nogl' && k === 'toggle') poner({ zoomed: !leer().zoomed })
    },
  }
}
