/* The carrito for React: the store in almacen.ts (its lines, where they are kept, the one place they change) and the
   Pedido those lines add up to. */
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import type { Agregado, Linea, Pedido } from '#/data/pedido'
import { cabeOtro, cantidadDe, pedido } from '#/data/pedido'
import type { ProductoId } from '#/data/productos'
import { PRODUCTOS } from '#/data/productos'
import { alCambiarCarrito } from '#/lib/medicion'
import { crearAlmacen } from './almacen'

export interface Carrito extends Pedido {
  cantidadDe: (id: ProductoId) => number
  /** Whether one more unit fits (MAXIMO_POR_PRODUCTO). */
  cabeOtro: (id: ProductoId) => boolean
  /** Changes one product's quantity by `delta` (the cart's "−"). Adding goes through useAviso().agregar, which also
      confirms it. */
  sumar: (id: ProductoId, delta: number) => void
  /** Adds one unit (pedido.ts agregarProducto) and returns what happened, for the aviso. */
  agregar: (id: ProductoId) => Agregado
  quitar: (id: ProductoId) => void
}

const CarritoContext = createContext<Carrito | null>(null)

const IDS = PRODUCTOS.map((p) => p.id)
const SIN_LINEAS: readonly Linea[] = []

export function CarritoProvider({ children }: { children: ReactNode }) {
  const [almacen] = useState(() =>
    crearAlmacen({ ids: IDS, almacenamiento: () => sessionStorage, alCambiar: alCambiarCarrito }),
  )
  const lineas = useSyncExternalStore(almacen.suscribir, almacen.lineas, () => SIN_LINEAS)
  useEffect(() => almacen.restaurar(), [almacen])

  const value = useMemo<Carrito>(
    () => ({
      ...pedido(lineas),
      cantidadDe: (id) => cantidadDe(lineas, id),
      cabeOtro: (id) => cabeOtro(lineas, id),
      sumar: almacen.sumar,
      quitar: almacen.quitar,
      agregar: almacen.agregar,
    }),
    [lineas, almacen],
  )
  return <CarritoContext.Provider value={value}>{children}</CarritoContext.Provider>
}

export function useCarrito() {
  const c = useContext(CarritoContext)
  if (!c) throw new Error('useCarrito fuera de <CarritoProvider>')
  return c
}
