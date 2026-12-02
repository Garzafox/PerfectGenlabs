/* Events, named in shop terms by the modules that see them happen. They go out with GA4's recommended ecommerce names, so its
   ecommerce reports fill in. No-ops off production (no gtag). The same names go to Clarity as custom events, to filter
   recordings (say, sessions with begin_checkout or remove_from_cart), and to Umami with the GA params flattened. Which of
   these tags load is decided in consentimiento.ts. */
import { useEffect } from 'react'
import type { Linea, Pedido } from '#/data/pedido'
import { pedido } from '#/data/pedido'
import type { ProductoId } from '#/data/productos'
import { PRODUCTO } from '#/data/productos'

function evento(nombre: string, params: Record<string, unknown> = {}) {
  window.gtag?.('event', nombre, params)
  window.clarity?.('event', nombre)
  const datos = datosUmami(params)
  if (window.umami) window.umami.track(nombre, datos)
  else window.umamiCola?.push([nombre, datos])
}

/** GA4 ecommerce params for an order: its value and one item per line. */
export const paramsGa = (p: Pedido) => ({
  currency: 'MXN',
  value: p.subtotal,
  items: p.lineas.map((l) => ({ item_id: l.id, item_name: PRODUCTO[l.id].completo, price: l.precio, quantity: l.cantidad })),
})

/** Umami event data is flat, so the GA items become one string, say "colageno x2, electrolitos x1". All prices are MXN. */
export function datosUmami(datos: Record<string, unknown>) {
  const { items, ...conMoneda } = datos
  const resto = Object.fromEntries(Object.entries(conMoneda).filter(([clave]) => clave !== 'currency'))
  if (!Array.isArray(items)) return resto
  return { ...resto, productos: items.map((i: { item_id: string; quantity: number }) => `${i.item_id} x${i.quantity}`).join(', ') }
}

const una = (id: ProductoId, cantidad: number): Linea[] => [{ id, cantidad }]

/** A cart change of `delta` units of one product (positive adds, negative removes). */
export function alCambiarCarrito(id: ProductoId, delta: number) {
  if (!delta) return
  evento(delta > 0 ? 'add_to_cart' : 'remove_from_cart', paramsGa(pedido(una(id, Math.abs(delta)))))
}

/** The cart drawer opened. */
export const alVerCarrito = (p: Pedido) => evento('view_cart', paramsGa(p))

/** Where a product was seen: its page loaded, or its label drawer (the 3D reader) opened, on any page. */
export type OrigenVista = 'pagina' | 'etiqueta'

/** A product seen, with `origen` saying how. A visitor who opens a product's page and then its label sends two, so
    "items viewed" counts both; filter on `origen` (a GA4 custom dimension) to count either one, say how many open the label. */
export const alVerProducto = (id: ProductoId, origen: OrigenVista) => evento('view_item', { ...paramsGa(pedido(una(id, 1))), origen })

/** The WhatsApp order button. */
export const alPedir = (p: Pedido) => evento('begin_checkout', paramsGa(p))

const METODO: Array<[test: (href: string) => boolean, metodo: string]> = [
  [(h) => h.startsWith('tel:'), 'telefono'],
  [(h) => h.startsWith('mailto:'), 'correo'],
  [(h) => h.includes('wa.me/'), 'whatsapp'],
]

/** `contact` for every phone, email and WhatsApp link on the page, wherever it is. The order button (`data-pedido`) is begin_checkout instead. */
export function useEventosContacto() {
  useEffect(() => {
    const clic = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest('a[href]') : null
      if (!a || a.hasAttribute('data-pedido')) return
      const href = a.getAttribute('href') ?? ''
      const m = METODO.find(([t]) => t(href))
      if (m) evento('contact', { method: m[1] })
    }
    document.addEventListener('click', clic, true)
    return () => document.removeEventListener('click', clic, true)
  }, [])
}
