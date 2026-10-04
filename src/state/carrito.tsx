/* The cart: product → quantity, in the order they were added. The figures come from the Pedido. It is kept in sessionStorage
   so it survives a reload, and the phone discarding the tab while the visitor is in WhatsApp; it is read back after the
   first render, so the server-rendered page (always an empty cart) and hydration agree. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Agregado, Linea, Pedido } from '#/data/pedido'
import { agregarProducto, cabeOtro, cantidadDe, lineasValidas, pedido, sumarLinea } from '#/data/pedido'
import type { ProductoId } from '#/data/productos'
import { PRODUCTOS } from '#/data/productos'
import { alCambiarCarrito } from '#/lib/medicion'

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

const CLAVE = 'pgl-carrito'
const IDS = PRODUCTOS.map((p) => p.id)

function leer(): readonly Linea[] {
  try {
    return lineasValidas(JSON.parse(sessionStorage.getItem(CLAVE) ?? '[]'), IDS)
  } catch {
    return []
  }
}

function guardar(lineas: readonly Linea[]) {
  try {
    if (lineas.length) sessionStorage.setItem(CLAVE, JSON.stringify(lineas.map(({ id, cantidad }) => ({ id, cantidad }))))
    else sessionStorage.removeItem(CLAVE)
  } catch {
    /* storage blocked: the cart lasts as long as the page */
  }
}

export function CarritoProvider({ children }: { children: ReactNode }) {
  const [lineas, setLineas] = useState<readonly Linea[]>([])
  /* the latest lines, ahead of the render when two presses land in one frame */
  const actuales = useRef(lineas)
  const poner = useCallback((nuevas: readonly Linea[]) => {
    actuales.current = nuevas
    setLineas(nuevas)
  }, [])
  const restaurado = useRef(false)

  /* the first run restores instead of saving, so the first render's empty cart never overwrites the stored one */
  useEffect(() => {
    if (restaurado.current) return guardar(lineas)
    restaurado.current = true
    const guardadas = leer()
    if (guardadas.length) poner(guardadas)
  }, [lineas, poner])

  const cambiar = useCallback(
    (id: ProductoId, nuevas: readonly Linea[]) => {
      const cambio = cantidadDe(nuevas, id) - cantidadDe(actuales.current, id)
      if (!cambio) return
      alCambiarCarrito(id, cambio)
      poner(nuevas)
    },
    [poner],
  )

  const value = useMemo<Carrito>(() => {
    const sumar = (id: ProductoId, delta: number) => cambiar(id, sumarLinea(actuales.current, id, delta))
    return {
      ...pedido(lineas),
      cantidadDe: (id) => cantidadDe(lineas, id),
      cabeOtro: (id) => cabeOtro(lineas, id),
      sumar,
      quitar: (id) => sumar(id, -cantidadDe(actuales.current, id)),
      agregar: (id) => {
        const r = agregarProducto(actuales.current, id)
        cambiar(id, r.lineas)
        return r
      },
    }
  }, [lineas, cambiar])
  return <CarritoContext.Provider value={value}>{children}</CarritoContext.Provider>
}

export function useCarrito() {
  const c = useContext(CarritoContext)
  if (!c) throw new Error('useCarrito fuera de <CarritoProvider>')
  return c
}
