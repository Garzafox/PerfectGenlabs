import { describe, expect, it } from 'vitest'
import { ENVIO, ENVIO_GRATIS_DESDE, MAXIMO_POR_PRODUCTO, PRECIO } from './negocio'
import { avanceEnvio, cabeOtro, fraseEnvio, lineasValidas, pedido, sumarLinea, textoPedido } from './pedido'
import type { Linea } from './pedido'

const lineas = (...l: Array<[Linea['id'], number]>): Linea[] => l.map(([id, cantidad]) => ({ id, cantidad }))

describe('sumarLinea', () => {
  it('appends a new product, bumps an existing one in place and drops it at 0', () => {
    let l = sumarLinea([], 'creatina', 1)
    l = sumarLinea(l, 'electrolitos', 1)
    l = sumarLinea(l, 'creatina', 1)
    expect(l).toEqual(lineas(['creatina', 2], ['electrolitos', 1]))
    expect(sumarLinea(l, 'creatina', -2)).toEqual(lineas(['electrolitos', 1]))
    expect(sumarLinea(l, 'creatina', -5)).toEqual(lineas(['electrolitos', 1]))
  })

  it('stops at MAXIMO_POR_PRODUCTO', () => {
    const l = sumarLinea([], 'creatina', MAXIMO_POR_PRODUCTO + 3)
    expect(l).toEqual(lineas(['creatina', MAXIMO_POR_PRODUCTO]))
    expect(sumarLinea(l, 'creatina', 1)).toEqual(l)
    expect(cabeOtro(l, 'creatina')).toBe(false)
    expect(cabeOtro(l, 'colageno')).toBe(true)
  })
})

describe('lineasValidas', () => {
  const ids = ['creatina', 'electrolitos', 'colageno', 'colageno-berry'] as const

  it('keeps valid lines in order', () => {
    expect(lineasValidas(lineas(['colageno', 2], ['creatina', 1]), ids)).toEqual(lineas(['colageno', 2], ['creatina', 1]))
  })

  it('drops unknown products, bad quantities and anything that is not a list', () => {
    expect(lineasValidas('basura', ids)).toEqual([])
    expect(lineasValidas(null, ids)).toEqual([])
    const datos = [{ id: 'proteina', cantidad: 1 }, { id: 'creatina', cantidad: 0 }, { id: 'creatina', cantidad: 1.5 }, null, { id: 'colageno', cantidad: '2' }]
    expect(lineasValidas(datos, ids)).toEqual([])
  })

  it('merges repeats and caps quantities', () => {
    const datos = [{ id: 'creatina', cantidad: 2 }, { id: 'creatina', cantidad: 99 }]
    expect(lineasValidas(datos, ids)).toEqual(lineas(['creatina', MAXIMO_POR_PRODUCTO]))
  })
})

describe('pedido', () => {
  it('is empty and free with no lines', () => {
    expect(pedido([])).toEqual({ lineas: [], n: 0, subtotal: 0, envio: 0, total: 0 })
  })

  it('charges shipping below the threshold and not from it', () => {
    const debajo = pedido(lineas(['creatina', ENVIO_GRATIS_DESDE - 1]))
    expect(debajo.envio).toBe(ENVIO)
    expect(debajo.total).toBe((ENVIO_GRATIS_DESDE - 1) * PRECIO + ENVIO)
    const justo = pedido(lineas(['creatina', 1], ['colageno', ENVIO_GRATIS_DESDE - 1]))
    expect(justo.n).toBe(ENVIO_GRATIS_DESDE)
    expect(justo.envio).toBe(0)
    expect(justo.total).toBe(justo.subtotal)
  })

  it('prices every line', () => {
    const p = pedido(lineas(['electrolitos', 2]))
    expect(p.lineas).toEqual([{ id: 'electrolitos', cantidad: 2, precio: PRECIO, importe: 2 * PRECIO }])
  })
})

describe('textoPedido', () => {
  it('lists the lines and the totals for WhatsApp', () => {
    expect(textoPedido(pedido(lineas(['creatina', 1])))).toMatchInlineSnapshot(`
      "Hola, quiero hacer este pedido:
      - 1 × Creatina sin sabor ($1,000)
      Subtotal: $1,000
      Envío: $500
      Total: $1,500 MXN (IVA incluido)"
    `)
    expect(textoPedido(pedido(lineas(['creatina', 3])))).toContain('Envío: gratis')
  })
})

describe('fraseEnvio', () => {
  it('words each surface from the same rule', () => {
    expect([0, 1, 2, 3].map((n) => fraseEnvio(n, 'carrito'))).toEqual([
      'Envío gratis al comprar 3 productos.',
      'Te faltan 2 productos para el envío gratis.',
      'Te falta 1 producto para el envío gratis.',
      '¡Tu envío es gratis!',
    ])
    expect(fraseEnvio(0, 'tienda')).toBe('Con menos de 3 productos, el envío cuesta $500 MXN.')
    expect(fraseEnvio(2, 'tienda')).toBe(fraseEnvio(2, 'carrito'))
    expect([1, 2, 3].map((n) => fraseEnvio(n, 'aviso'))).toEqual([
      'te faltan 2 para el envío gratis',
      'te falta 1 para el envío gratis',
      'envío gratis',
    ])
    expect([0, 1, 3].map((n) => fraseEnvio(n, 'sugerencia'))).toEqual([
      'Elige tus productos · envío gratis al comprar 3',
      'Agrega 2 más y tu envío es gratis',
      'Agrega otro producto',
    ])
    expect(fraseEnvio(0, 'vacio')).toBe('Elige abajo o desde la tienda. Con 3 productos, el envío es gratis.')
    expect(fraseEnvio(0, 'etiqueta')).toBe('envío gratis al comprar 3')
  })

  it('fills the progress bar up to the threshold', () => {
    expect([0, 3, 5].map(avanceEnvio)).toEqual([0, 1, 1])
  })
})
