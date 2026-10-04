/* The cart: product → quantity, in the order they were added. The figures come from the Pedido. It is kept in sessionStorage
   so it survives a reload, and the phone discarding the tab while the visitor is in WhatsApp; it is read back after the
   first render, so the server-rendered page (always an empty cart) and hydration agree. */
import { createContext, useContext, useEffect, useMemo, useReducer, useRef } from 'react'
import type { ReactNode } from 'react'
import type { Linea, Pedido } from '#/data/pedido'
import { cabeOtro, cantidadDe, lineasValidas, pedido, sumarLinea } from '#/data/pedido'
import type { ProductoId } from '#/data/productos'
import { PRODUCTOS } from '#/data/productos'
import { alCambiarCarrito } from '#/lib/medicion'

export interface Carrito extends Pedido {
  cantidadDe: (id: ProductoId) => number
  /** Whether one more unit fits (MAXIMO_POR_PRODUCTO). */
  cabeOtro: (id: ProductoId) => boolean
  /** Changes one product's quantity by `delta` (±1 from the cart's buttons). Adding from a buy button goes through
      useAviso().agregar instead, which also confirms it. */
  sumar: (id: ProductoId, delta: number) => void
  quitar: (id: ProductoId) => void
}

const CarritoContext = createContext<Carrito | null>(null)

const CLAVE = 'pgl-carrito'
const IDS = PRODUCTOS.map((p) => p.id)

type Accion = { tipo: 'sumar'; id: ProductoId; delta: number } | { tipo: 'restaurar'; lineas: readonly Linea[] }

const reducir = (lineas: readonly Linea[], a: Accion) => (a.tipo === 'sumar' ? sumarLinea(lineas, a.id, a.delta) : a.lineas)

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
  const [lineas, dispatch] = useReducer(reducir, [])
  const restaurado = useRef(false)

  /* the first run restores instead of saving, so the first render's empty cart never overwrites the stored one */
  useEffect(() => {
    if (restaurado.current) return guardar(lineas)
    restaurado.current = true
    const guardadas = leer()
    if (guardadas.length) dispatch({ tipo: 'restaurar', lineas: guardadas })
  }, [lineas])

  const value = useMemo<Carrito>(() => {
    const sumar = (id: ProductoId, delta: number) => {
      const cambio = cantidadDe(sumarLinea(lineas, id, delta), id) - cantidadDe(lineas, id)
      if (!cambio) return
      alCambiarCarrito(id, cambio)
      dispatch({ tipo: 'sumar', id, delta: cambio })
    }
    return {
      ...pedido(lineas),
      cantidadDe: (id) => cantidadDe(lineas, id),
      cabeOtro: (id) => cabeOtro(lineas, id),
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
