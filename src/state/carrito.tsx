/* In-memory cart (no storage): product → quantity, in the order they were added. The figures come from the Pedido. */
import { createContext, useContext, useMemo, useReducer } from 'react'
import type { ReactNode } from 'react'
import type { Linea, Pedido } from '#/data/pedido'
import { cantidadDe, pedido, sumarLinea } from '#/data/pedido'
import type { ProductoId } from '#/data/productos'
import { alCambiarCarrito } from '#/lib/medicion'

export interface Carrito extends Pedido {
  cantidadDe: (id: ProductoId) => number
  /** Changes one product's quantity by `delta` (±1 from the cart's buttons). Adding from a buy button goes through
      useAviso().agregar instead, which also confirms it. */
  sumar: (id: ProductoId, delta: number) => void
  quitar: (id: ProductoId) => void
}

const CarritoContext = createContext<Carrito | null>(null)

const reducir = (lineas: readonly Linea[], a: { id: ProductoId; delta: number }) => sumarLinea(lineas, a.id, a.delta)

export function CarritoProvider({ children }: { children: ReactNode }) {
  const [lineas, dispatch] = useReducer(reducir, [])
  const value = useMemo<Carrito>(() => {
    const sumar = (id: ProductoId, delta: number) => {
      alCambiarCarrito(id, Math.max(-cantidadDe(lineas, id), delta))
      dispatch({ id, delta })
    }
    return {
      ...pedido(lineas),
      cantidadDe: (id) => cantidadDe(lineas, id),
      sumar,
      quitar: (id) => sumar(id, -cantidadDe(lineas, id)),
    }
  }, [lineas])
  return <CarritoContext.Provider value={value}>{children}</CarritoContext.Provider>
}

export function useCarrito() {
  const c = useContext(CarritoContext)
  if (!c) throw new Error('useCarrito fuera de <CarritoProvider>')
  return c
}
