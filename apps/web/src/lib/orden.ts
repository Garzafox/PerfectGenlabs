/* Product order: shuffled once per page load (Fisher–Yates) so no product gets a position bias; `?orden=fijo` keeps the
   catalogue order (testing, screenshots). The shuffle runs in the route loader, so the server-rendered order travels to the
   client with the dehydrated loader data and hydration never sees a different order. */
import type { ProductoId } from '#/data/productos'
import { PRODUCTOS } from '#/data/productos'

export interface BusquedaInicio {
  orden?: 'fijo'
}

export function validarBusqueda(search: Record<string, unknown>): BusquedaInicio {
  return search.orden === 'fijo' ? { orden: 'fijo' } : {}
}

export function barajar<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const a = [...items]
  for (let k = a.length - 1; k > 0; k--) {
    const j = Math.floor(random() * (k + 1))
    const x = a[k]
    const y = a[j]
    if (x === undefined || y === undefined) continue
    a[k] = y
    a[j] = x
  }
  return a
}

export function ordenProductos(fijo: boolean): ProductoId[] {
  const ids = PRODUCTOS.map((p) => p.id)
  return fijo ? ids : barajar(ids)
}
