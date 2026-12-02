import { describe, expect, it } from 'vitest'
import { PRODUCTOS } from '#/data/productos'
import { barajar, ordenProductos, validarBusqueda } from './orden'

describe('validarBusqueda', () => {
  it('keeps only the fixed order', () => {
    expect(validarBusqueda({ orden: 'fijo' })).toEqual({ orden: 'fijo' })
    expect(validarBusqueda({ orden: 'otro' })).toEqual({})
    expect(validarBusqueda({})).toEqual({})
  })
})

describe('barajar', () => {
  it('returns a new array with the same items', () => {
    const items = [1, 2, 3, 4, 5]
    const result = barajar(items)
    expect(result).not.toBe(items)
    expect([...result].sort((a, b) => a - b)).toEqual(items)
  })

  it('is reproducible with a given random source', () => {
    const fija = () => 0
    expect(barajar([1, 2, 3, 4], fija)).toEqual(barajar([1, 2, 3, 4], fija))
    expect(barajar([1, 2, 3, 4], fija)).toEqual([2, 3, 4, 1])
  })

  it('does not change the input', () => {
    const items = [1, 2, 3]
    barajar(items, () => 0.5)
    expect(items).toEqual([1, 2, 3])
  })
})

describe('ordenProductos', () => {
  it('keeps the catalogue order when fixed', () => {
    expect(ordenProductos(true)).toEqual(PRODUCTOS.map((p) => p.id))
  })

  it('shuffles every product once when not fixed', () => {
    expect([...ordenProductos(false)].sort((a, b) => a.localeCompare(b))).toEqual(
      PRODUCTOS.map((p) => p.id).sort((a, b) => a.localeCompare(b)),
    )
  })
})
