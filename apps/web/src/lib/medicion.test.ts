import { afterEach, describe, expect, it, vi } from 'vitest'
import { PRECIO } from '#/data/negocio'
import { pedido } from '#/data/pedido'
import { alCambiarCarrito, alPedir, alVerProducto, datosUmami, paramsGa } from './medicion'

afterEach(() => vi.unstubAllGlobals())

function sinks() {
  const gtag = vi.fn()
  const clarity = vi.fn()
  const umamiCola: unknown[] = []
  vi.stubGlobal('window', { gtag, clarity, umamiCola })
  return { gtag, clarity, umamiCola }
}

describe('paramsGa', () => {
  it('values an order at its subtotal, one item per line', () => {
    const p = pedido([
      { id: 'creatina', cantidad: 2 },
      { id: 'colageno', cantidad: 1 },
    ])
    expect(paramsGa(p)).toEqual({
      currency: 'MXN',
      value: 3 * PRECIO,
      items: [
        { item_id: 'creatina', item_name: 'Creatina sin sabor', price: PRECIO, quantity: 2 },
        { item_id: 'colageno', item_name: 'Colágeno sin sabor', price: PRECIO, quantity: 1 },
      ],
    })
  })
})

describe('datosUmami', () => {
  it('flattens the items and drops the currency', () => {
    expect(datosUmami(paramsGa(pedido([{ id: 'electrolitos', cantidad: 2 }])))).toEqual({
      value: 2 * PRECIO,
      productos: 'electrolitos x2',
    })
  })
})

describe('events', () => {
  it('sends a cart change to GA, Clarity and the Umami queue', () => {
    const s = sinks()
    alCambiarCarrito('creatina', -2)
    expect(s.gtag).toHaveBeenCalledWith('event', 'remove_from_cart', expect.objectContaining({ value: 2 * PRECIO }))
    expect(s.clarity).toHaveBeenCalledWith('event', 'remove_from_cart')
    expect(s.umamiCola).toEqual([['remove_from_cart', { value: 2 * PRECIO, productos: 'creatina x2' }]])
  })

  it('says whether a product was seen on its page or in its label drawer', () => {
    const s = sinks()
    alVerProducto('colageno', 'pagina')
    alVerProducto('colageno', 'etiqueta')
    expect(s.gtag).toHaveBeenNthCalledWith(1, 'event', 'view_item', expect.objectContaining({ origen: 'pagina', value: PRECIO }))
    expect(s.gtag).toHaveBeenNthCalledWith(2, 'event', 'view_item', expect.objectContaining({ origen: 'etiqueta' }))
    expect(s.umamiCola).toEqual([
      ['view_item', { value: PRECIO, productos: 'colageno x1', origen: 'pagina' }],
      ['view_item', { value: PRECIO, productos: 'colageno x1', origen: 'etiqueta' }],
    ])
  })

  it('ignores a change of nothing', () => {
    const s = sinks()
    alCambiarCarrito('creatina', 0)
    expect(s.gtag).not.toHaveBeenCalled()
  })

  it('values begin_checkout without shipping', () => {
    const s = sinks()
    alPedir(pedido([{ id: 'creatina', cantidad: 1 }]))
    expect(s.gtag).toHaveBeenCalledWith('event', 'begin_checkout', expect.objectContaining({ value: PRECIO }))
  })
})
