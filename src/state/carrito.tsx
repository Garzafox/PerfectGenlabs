/* In-memory cart (no storage): product → quantity, in the order they were added. */
import { createContext, useContext, useMemo, useReducer } from 'react'
import type { ReactNode } from 'react'
import { costoEnvio, PRECIO } from '#/data/negocio'
import type { ProductoId } from '#/data/productos'
import { eventoCarrito } from '#/lib/analytics'

export interface Linea {
  id: ProductoId
  cantidad: number
}

type Accion = { tipo: 'agregar'; id: ProductoId } | { tipo: 'cantidad'; id: ProductoId; cantidad: number }

function reducir(lineas: readonly Linea[], a: Accion): readonly Linea[] {
  const actual = lineas.find((l) => l.id === a.id)
  const cantidad = a.tipo === 'agregar' ? (actual?.cantidad ?? 0) + 1 : a.cantidad
  if (cantidad <= 0) return lineas.filter((l) => l.id !== a.id)
  if (!actual) return [...lineas, { id: a.id, cantidad }]
  return lineas.map((l) => (l.id === a.id ? { ...l, cantidad } : l))
}

export interface Carrito {
  lineas: readonly Linea[]
  /** Total number of products (sum of quantities). */
  n: number
  subtotal: number
  envio: number
  total: number
  cantidadDe: (id: ProductoId) => number
  agregar: (id: ProductoId) => void
  cambiar: (id: ProductoId, cantidad: number) => void
  quitar: (id: ProductoId) => void
}

const CarritoContext = createContext<Carrito | null>(null)

export function CarritoProvider({ children }: { children: ReactNode }) {
  const [lineas, dispatch] = useReducer(reducir, [])
  const value = useMemo<Carrito>(() => {
    const n = lineas.reduce((a, l) => a + l.cantidad, 0)
    const subtotal = n * PRECIO
    const envio = costoEnvio(n)
    const cantidadDe = (id: ProductoId) => lineas.find((l) => l.id === id)?.cantidad ?? 0
    const cambiar = (id: ProductoId, cantidad: number) => {
      eventoCarrito(id, Math.max(0, cantidad) - cantidadDe(id))
      dispatch({ tipo: 'cantidad', id, cantidad })
    }
    return {
      lineas,
      n,
      subtotal,
      envio,
      total: subtotal + envio,
      cantidadDe,
      agregar: (id) => {
        eventoCarrito(id, 1)
        dispatch({ tipo: 'agregar', id })
      },
      cambiar,
      quitar: (id) => cambiar(id, 0),
    }
  }, [lineas])
  return <CarritoContext.Provider value={value}>{children}</CarritoContext.Provider>
}

export function useCarrito() {
  const c = useContext(CarritoContext)
  if (!c) throw new Error('useCarrito fuera de <CarritoProvider>')
  return c
}
