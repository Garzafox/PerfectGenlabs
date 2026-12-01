import { describe, expect, it, vi } from 'vitest'
import { requerir } from '#/lib/requerir'
import { MAXIMO_POR_PRODUCTO } from '#/data/negocio'
import type { ProductoId } from '#/data/productos'
import { CLAVE, crearAlmacen } from './almacen'

const IDS: ProductoId[] = ['creatina', 'electrolitos', 'colageno', 'colageno-berry']

/** sessionStorage as a Map, holding `inicial` under the carrito's key. */
function sesion(inicial?: unknown) {
  const m = new Map<string, string>()
  if (inicial !== undefined) m.set(CLAVE, typeof inicial === 'string' ? inicial : JSON.stringify(inicial))
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: vi.fn((k: string, v: string) => void m.set(k, v)),
    removeItem: vi.fn((k: string) => void m.delete(k)),
  }
}

function almacen(s = sesion()) {
  const alCambiar = vi.fn()
  const a = crearAlmacen({ ids: IDS, almacenamiento: () => s, alCambiar })
  return { a, s, alCambiar }
}

describe('almacen del carrito', () => {
  it('starts empty and touches no storage until restored, so hydration matches the server', () => {
    const { a, s } = almacen(sesion([{ id: 'creatina', cantidad: 2 }]))
    expect(a.lineas()).toEqual([])
    expect(s.setItem).not.toHaveBeenCalled()
    expect(s.removeItem).not.toHaveBeenCalled()
  })

  it('restores the stored lines once, without writing them back', () => {
    const { a, s, alCambiar } = almacen(
      sesion([
        { id: 'colageno', cantidad: 2 },
        { id: 'creatina', cantidad: 1 },
      ]),
    )
    const oyente = vi.fn()
    a.suscribir(oyente)
    a.restaurar()
    expect(a.lineas()).toEqual([
      { id: 'colageno', cantidad: 2 },
      { id: 'creatina', cantidad: 1 },
    ])
    expect(oyente).toHaveBeenCalledTimes(1)
    expect(alCambiar).not.toHaveBeenCalled()
    a.restaurar()
    expect(oyente).toHaveBeenCalledTimes(1)
    expect(s.setItem).not.toHaveBeenCalled()
  })

  it('saves every change after restoring, and clears the key when emptied', () => {
    const { a, s } = almacen()
    a.restaurar()
    a.agregar('electrolitos')
    expect(JSON.parse(requerir(s.m.get(CLAVE)))).toEqual([{ id: 'electrolitos', cantidad: 1 }])
    a.quitar('electrolitos')
    expect(s.m.has(CLAVE)).toBe(false)
  })

  it('counts two presses in one frame', () => {
    const { a, alCambiar } = almacen()
    a.restaurar()
    a.agregar('creatina')
    a.agregar('creatina')
    expect(a.lineas()).toEqual([{ id: 'creatina', cantidad: 2 }])
    expect(alCambiar.mock.calls).toEqual([
      ['creatina', 1],
      ['creatina', 1],
    ])
  })

  it('sends no event and changes nothing at the quantity cap', () => {
    const { a, alCambiar } = almacen(sesion([{ id: 'colageno', cantidad: MAXIMO_POR_PRODUCTO }]))
    a.restaurar()
    const oyente = vi.fn()
    a.suscribir(oyente)
    const antes = a.lineas()
    const r = a.agregar('colageno')
    expect(r.tope).toBe(true)
    expect(a.lineas()).toBe(antes)
    expect(alCambiar).not.toHaveBeenCalled()
    expect(oyente).not.toHaveBeenCalled()
  })

  it('reports removals as negative changes, and nothing for a product not in the carrito', () => {
    const { a, alCambiar } = almacen(sesion([{ id: 'creatina', cantidad: 3 }]))
    a.restaurar()
    a.sumar('creatina', -1)
    a.quitar('creatina')
    a.quitar('electrolitos')
    expect(alCambiar.mock.calls).toEqual([
      ['creatina', -1],
      ['creatina', -2],
    ])
  })

  it('starts empty from broken or blocked storage, and keeps working without it', () => {
    for (const roto of ['no es json', '{"id":"creatina"}', [{ id: 'proteina', cantidad: 1 }]]) {
      const { a } = almacen(sesion(roto))
      a.restaurar()
      expect(a.lineas()).toEqual([])
    }
    const bloqueado = crearAlmacen({
      ids: IDS,
      almacenamiento: () => {
        throw new DOMException('SecurityError')
      },
    })
    bloqueado.restaurar()
    bloqueado.agregar('creatina')
    expect(bloqueado.lineas()).toEqual([{ id: 'creatina', cantidad: 1 }])
  })

  it('stops telling a listener once it unsubscribes', () => {
    const { a } = almacen()
    const oyente = vi.fn()
    const dejar = a.suscribir(oyente)
    a.agregar('creatina')
    dejar()
    a.agregar('creatina')
    expect(oyente).toHaveBeenCalledTimes(1)
  })
})
