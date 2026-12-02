import { fromAny } from '@total-typescript/shoehorn'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProductoId } from '#/data/productos'
import type { Lector, OpcionesLector } from './lector'
import type { Dependencias, ElementosVisor } from './visor'
import { crearVisor } from './visor'

/* A Lector that does nothing but remember what it was told; `opciones` are the callbacks the visor handed to mount. */
function lectorFalso(vivoAlMostrar = true) {
  let opciones!: OpcionesLector
  const show = vi.fn((_id: ProductoId) => vivoAlMostrar)
  const pause = vi.fn()
  const lector: Lector = {
    gl: 'falso',
    show,
    snap: vi.fn(),
    zoom: vi.fn(),
    pause,
    dispose: vi.fn(),
    state: { id: null, view: null, zoomed: false, live: false, zoom: 1 },
  }
  const mount = vi.fn((_s: HTMLElement, _h: HTMLElement, o: OpcionesLector) => {
    opciones = o
    return lector
  })
  return { lector, mount, show, pause, opciones: () => opciones }
}

const dependencias = (o: Partial<Dependencias> = {}): Dependencias => ({
  cargar: () => new Promise(() => {}),
  conGL: () => true,
  menosMovimiento: () => false,
  ...o,
})

/* stage of 0 × 0: the still is not placed, which is all the DOM these tests need */
const elementos = (scrollTo = vi.fn()) =>
  fromAny<ElementosVisor, unknown>({ stage: { clientWidth: 0, clientHeight: 0 }, host: {}, poster: {}, flat: { scrollTo } })

const pasar = () => new Promise((r) => setTimeout(r, 0))

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('crearVisor', () => {
  it('without WebGL shows the stills: snaps change the view and zoom toggles the flat panel', () => {
    const v = crearVisor('creatina', dependencias({ conGL: () => false }))
    const scrollTo = vi.fn()
    v.conectar(elementos(scrollTo))
    v.abrir('creatina')
    expect(v.leer().modo).toBe('nogl')
    v.zoom('toggle')
    expect(v.leer().zoomed).toBe(true)
    v.snap('tabla')
    expect(v.leer().vista).toBe('tabla')
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
  })

  it('loads the 3D tub, goes live and shows the open product', async () => {
    const f = lectorFalso()
    const v = crearVisor('creatina', dependencias({ cargar: async () => ({ mount: f.mount }) }))
    v.abrir('colageno')
    v.conectar(elementos())
    expect(v.leer().modo).toBe('loading')
    await pasar()
    expect(v.leer()).toMatchObject({ modo: 'live', vivo: true })
    expect(f.show).toHaveBeenCalledWith('colageno')
    expect(f.pause).not.toHaveBeenCalled()
  })

  it('pauses the 3D tub when it arrives after the drawer closed', async () => {
    const f = lectorFalso()
    const v = crearVisor('creatina', dependencias({ cargar: async () => ({ mount: f.mount }) }))
    v.abrir('creatina')
    v.conectar(elementos())
    v.cerrar()
    await pasar()
    expect(f.pause).toHaveBeenCalled()
  })

  it("follows the 3D tub's state for the open product only", async () => {
    const f = lectorFalso(false)
    const v = crearVisor('creatina', dependencias({ cargar: async () => ({ mount: f.mount }) }))
    v.abrir('creatina')
    v.conectar(elementos())
    await pasar()
    expect(v.leer().vivo).toBe(false)
    f.opciones().onState?.({ id: 'colageno', view: 'instr', zoomed: true, hires: true, zoom: 3 })
    expect(v.leer().vista).toBe('frente')
    f.opciones().onState?.({ id: 'creatina', view: 'tabla', zoomed: true, hires: true, zoom: 2 })
    expect(v.leer()).toMatchObject({ vista: 'tabla', zoomed: true, hires: true, zoom: 2 })
    f.opciones().onLive?.('colageno')
    expect(v.leer().vivo).toBe(false)
    f.opciones().onLive?.('creatina')
    expect(v.leer().vivo).toBe(true)
  })

  it('falls back to the stills when the 3D module fails or never answers', async () => {
    const falla = crearVisor('creatina', dependencias({ cargar: () => Promise.reject(new Error('sin red')) }))
    falla.conectar(elementos())
    await pasar()
    expect(falla.leer().modo).toBe('nogl')

    vi.useFakeTimers()
    const lento = crearVisor('creatina', dependencias())
    lento.conectar(elementos())
    vi.advanceTimersByTime(14999)
    expect(lento.leer().modo).toBe('loading')
    vi.advanceTimersByTime(1)
    expect(lento.leer().modo).toBe('nogl')
  })

  it('never mounts a 3D tub that arrives after the reader was torn down', async () => {
    const f = lectorFalso()
    let llegar!: () => void
    const v = crearVisor('creatina', dependencias({ cargar: () => new Promise((r) => (llegar = () => r({ mount: f.mount }))) }))
    const desconectar = v.conectar(elementos())
    desconectar()
    llegar()
    await pasar()
    expect(f.mount).not.toHaveBeenCalled()
    expect(v.leer().modo).toBe('idle')
  })
})
