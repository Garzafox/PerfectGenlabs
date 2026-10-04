/* The order a cart adds up to: every figure derived from the lines (importes, subtotal, envío, total), the free-shipping copy
   each surface shows, and the WhatsApp order message. Pure, so the Stripe server function can build the same totals the
   browser shows. The rule's numbers live in negocio.ts. */
import { dinero, ENVIO, ENVIO_GRATIS_DESDE, MAXIMO_POR_PRODUCTO, PRECIO, productos } from './negocio'
import type { ProductoId } from './productos'
import { PRODUCTO } from './productos'

/** One product in the cart, in the order it was added. */
export interface Linea {
  id: ProductoId
  cantidad: number
}

export interface Pedido {
  /** Each line with its unit price and its importe (price × quantity), all MXN with IVA. */
  lineas: ReadonlyArray<Linea & { precio: number; importe: number }>
  /** Total number of products (sum of quantities). */
  n: number
  subtotal: number
  envio: number
  total: number
}

/** The lines after changing one product's quantity by `delta`: dropped at 0, appended when new, otherwise kept in place,
    and never above MAXIMO_POR_PRODUCTO. */
export function sumarLinea(lineas: readonly Linea[], id: ProductoId, delta: number): readonly Linea[] {
  const cantidad = Math.min(MAXIMO_POR_PRODUCTO, cantidadDe(lineas, id) + delta)
  if (cantidad <= 0) return lineas.filter((l) => l.id !== id)
  if (!lineas.some((l) => l.id === id)) return [...lineas, { id, cantidad }]
  return lineas.map((l) => (l.id === id ? { ...l, cantidad } : l))
}

export const cantidadDe = (lineas: readonly Linea[], id: ProductoId) => lineas.find((l) => l.id === id)?.cantidad ?? 0

/** Whether one more unit of the product still fits in the cart. */
export const cabeOtro = (lineas: readonly Linea[], id: ProductoId) => cantidadDe(lineas, id) < MAXIMO_POR_PRODUCTO

/** Lines read back from storage: anything that isn't a known product with a whole quantity is dropped, quantities are
    capped, and a product listed twice is merged. */
export function lineasValidas(datos: unknown, ids: readonly ProductoId[]): readonly Linea[] {
  if (!Array.isArray(datos)) return []
  let lineas: readonly Linea[] = []
  for (const d of datos) {
    const { id, cantidad } = (d ?? {}) as Partial<Linea>
    if (typeof id === 'string' && ids.includes(id) && Number.isInteger(cantidad) && cantidad! > 0) lineas = sumarLinea(lineas, id, cantidad!)
  }
  return lineas
}

export function pedido(lineas: readonly Linea[]): Pedido {
  const conImporte = lineas.map((l) => ({ ...l, precio: PRECIO, importe: l.cantidad * PRECIO }))
  const n = lineas.reduce((a, l) => a + l.cantidad, 0)
  const subtotal = conImporte.reduce((a, l) => a + l.importe, 0)
  const envio = n === 0 || n >= ENVIO_GRATIS_DESDE ? 0 : ENVIO
  return { lineas: conImporte, n, subtotal, envio, total: subtotal + envio }
}

/** The WhatsApp order message: lines, subtotal, shipping, total. */
export function textoPedido(p: Pedido) {
  return [
    'Hola, quiero hacer este pedido:',
    ...p.lineas.map((l) => `- ${l.cantidad} × ${PRODUCTO[l.id].completo} (${dinero(l.importe)})`),
    `Subtotal: ${dinero(p.subtotal)}`,
    `Envío: ${p.envio ? dinero(p.envio) : 'gratis'}`,
    `Total: ${dinero(p.total)} MXN (IVA incluido)`,
  ].join('\n')
}

/** Products still missing for free shipping (0 once it's free). */
export const faltanEnvio = (n: number) => Math.max(0, ENVIO_GRATIS_DESDE - n)

/** How full the free-shipping bar is, 0 to 1. */
export const avanceEnvio = (n: number) => Math.min(1, n / ENVIO_GRATIS_DESDE)

export const ENVIO_GRATIS = `Envío gratis al comprar ${ENVIO_GRATIS_DESDE} productos.`
export const ENVIO_UNO = `Con menos de ${ENVIO_GRATIS_DESDE} productos, el envío cuesta ${dinero(ENVIO)} MXN.`

/** Where a free-shipping line is shown; each surface has its own wording, all from the same rule. */
export type LugarEnvio = 'carrito' | 'tienda' | 'aviso' | 'sugerencia' | 'vacio' | 'etiqueta'

/** The free-shipping line for a cart of `n` products:
    - carrito: progress in the cart, the phone bar and the screen-reader announcement
    - tienda: the shop's envío block, which states the cost while the cart is empty
    - aviso: the add-to-cart toast, after "N productos en tu carrito · "
    - sugerencia: the cart's cross-sell heading
    - vacio: the empty cart
    - etiqueta: after the price in the label drawer */
export function fraseEnvio(n: number, lugar: LugarEnvio): string {
  const f = faltanEnvio(n)
  switch (lugar) {
    case 'carrito':
      if (f === 0) return '¡Tu envío es gratis!'
      if (n === 0) return ENVIO_GRATIS
      return `Te ${f === 1 ? 'falta' : 'faltan'} ${productos(f)} para el envío gratis.`
    case 'tienda':
      return n === 0 ? ENVIO_UNO : fraseEnvio(n, 'carrito')
    case 'aviso':
      return f === 0 ? 'envío gratis' : `${f === 1 ? 'te falta' : 'te faltan'} ${f} para el envío gratis`
    case 'sugerencia':
      if (n === 0) return `Elige tus productos · ${fraseEnvio(n, 'etiqueta')}`
      return f > 0 ? `Agrega ${f} más y tu envío es gratis` : 'Agrega otro producto'
    case 'vacio':
      return `Elige abajo o desde la tienda. Con ${ENVIO_GRATIS_DESDE} productos, el envío es gratis.`
    case 'etiqueta':
      return `envío gratis al comprar ${ENVIO_GRATIS_DESDE}`
  }
}
