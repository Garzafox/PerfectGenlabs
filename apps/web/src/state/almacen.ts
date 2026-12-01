/* The carrito as a plain store, outside React: its lines, the one place they change, and where they are kept. It lives in
   sessionStorage so it survives a reload, and the phone discarding the tab while the visitor is in WhatsApp. Nothing is
   read or written until `restaurar()`, which the provider calls after the first render, so the server-rendered page
   (always an empty carrito) and hydration agree, and that first empty carrito never overwrites the stored one. Every
   change is synchronous, so two presses in one frame both count. carrito.tsx hands it to React. */
import type { Agregado, Linea } from '#/data/pedido'
import { agregarProducto, cantidadDe, lineasValidas, sumarLinea } from '#/data/pedido'
import type { ProductoId } from '#/data/productos'

export const CLAVE = 'pgl-carrito'

/** The part of sessionStorage the store uses. */
export type Almacenamiento = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface OpcionesAlmacen {
  /** The known products: anything else read back from storage is dropped. */
  ids: readonly ProductoId[]
  /** Where the lines are kept; null or throwing when storage is blocked, and the carrito lasts as long as the page. */
  almacenamiento: () => Almacenamiento | null
  /** One product's quantity changed by `delta` units (never 0): the medición event. */
  alCambiar?: (id: ProductoId, delta: number) => void
}

export type Almacen = ReturnType<typeof crearAlmacen>

export function crearAlmacen(o: OpcionesAlmacen) {
  let lineas: readonly Linea[] = []
  let restaurado = false
  const oyentes = new Set<() => void>()

  function guardar() {
    try {
      const s = o.almacenamiento()
      if (!s) return
      if (lineas.length) s.setItem(CLAVE, JSON.stringify(lineas.map(({ id, cantidad }) => ({ id, cantidad }))))
      else s.removeItem(CLAVE)
    } catch {
      /* storage blocked: the carrito lasts as long as the page */
    }
  }

  const avisar = () => oyentes.forEach((f) => f())

  function poner(nuevas: readonly Linea[]) {
    lineas = nuevas
    if (restaurado) guardar()
    avisar()
  }

  /** Puts in the new lines if they change `id`'s quantity, and says so. */
  function cambiar(id: ProductoId, nuevas: readonly Linea[]) {
    const delta = cantidadDe(nuevas, id) - cantidadDe(lineas, id)
    if (!delta) return
    o.alCambiar?.(id, delta)
    poner(nuevas)
  }

  const sumar = (id: ProductoId, delta: number) => cambiar(id, sumarLinea(lineas, id, delta))

  return {
    lineas: () => lineas,
    suscribir: (f: () => void) => {
      oyentes.add(f)
      return () => {
        oyentes.delete(f)
      }
    },
    /** Reads the stored lines back, once; from then on every change is saved. */
    restaurar: () => {
      if (restaurado) return
      let guardadas: readonly Linea[] = []
      try {
        guardadas = lineasValidas(JSON.parse(o.almacenamiento()?.getItem(CLAVE) ?? '[]'), o.ids)
      } catch {
        /* blocked or not JSON: start empty */
      }
      restaurado = true
      if (guardadas.length) {
        lineas = guardadas
        avisar()
      }
    },
    /** Changes one product's quantity by `delta` (the carrito's "−"). */
    sumar,
    quitar: (id: ProductoId) => sumar(id, -cantidadDe(lineas, id)),
    /** Adds one unit (pedido.ts agregarProducto) and returns what happened, for the aviso. At MAXIMO_POR_PRODUCTO nothing
        changes and no event goes out. */
    agregar: (id: ProductoId): Agregado => {
      const r = agregarProducto(lineas, id)
      cambiar(id, r.lineas)
      return r
    },
  }
}
