/* Page UI state shared across sections: which drawer is open (cart or label), the add-to-cart toast, the screen-reader
   announcement and the cart-count "pop". Also the one place that adds to the cart (agregar), so every add button behaves alike. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { mensajeEnvio, PRECIO, productos } from '#/data/negocio'
import type { ProductoId } from '#/data/productos'
import { PRODUCTO } from '#/data/productos'
import { evento, itemGa } from '#/lib/analytics'
import { useCarrito } from './carrito'

export type Cajon = 'carrito' | 'etiqueta'

export interface Aviso {
  id: ProductoId
  /** Products in the cart after the add. */
  n: number
  /** Where the pressed button was, so the toast can rise above it if they would overlap. */
  boton: { top: number; bottom: number; left: number; right: number } | null
  key: number
}

interface Ui {
  cajon: Cajon | null
  /** Product shown in the label drawer (stays set after closing so the drawer can slide out with its content). */
  detalle: ProductoId | null
  abrirCarrito: (desde?: HTMLElement | null) => void
  abrirEtiqueta: (id: ProductoId, desde?: HTMLElement | null) => void
  cerrar: () => void
  aviso: Aviso | null
  ocultarAviso: () => void
  pausarAviso: (pausa: boolean) => void
  anuncio: string
  /** Increments on every add; the cart counters replay their pop animation. */
  pop: number
  /** Adds one product from any button; `boton` positions the toast and tells whether the add came from inside the cart. */
  agregar: (id: ProductoId, boton?: HTMLElement | null) => void
}

const UiContext = createContext<Ui | null>(null)

const TOAST_MS = 3600

export function UiProvider({ children }: { children: ReactNode }) {
  const carrito = useCarrito()
  const [cajon, setCajon] = useState<Cajon | null>(null)
  const [detalle, setDetalle] = useState<ProductoId | null>(null)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const [anuncio, setAnuncio] = useState('')
  const [pop, setPop] = useState(0)
  const ultimoFoco = useRef<HTMLElement | null>(null)
  const cajonRef = useRef<Cajon | null>(null)
  const avisoTimer = useRef(0)
  cajonRef.current = cajon

  const ocultarAviso = useCallback(() => {
    window.clearTimeout(avisoTimer.current)
    setAviso(null)
  }, [])
  const pausarAviso = useCallback(
    (pausa: boolean) => {
      window.clearTimeout(avisoTimer.current)
      if (!pausa) avisoTimer.current = window.setTimeout(ocultarAviso, 1600)
    },
    [ocultarAviso],
  )

  const abrir = useCallback(
    (c: Cajon, desde?: HTMLElement | null) => {
      ocultarAviso()
      if (!cajonRef.current) ultimoFoco.current = desde ?? (document.activeElement as HTMLElement | null)
      setCajon(c)
    },
    [ocultarAviso],
  )
  const lineasRef = useRef(carrito.lineas)
  lineasRef.current = carrito.lineas
  const abrirCarrito = useCallback(
    (desde?: HTMLElement | null) => {
      const lineas = lineasRef.current
      const value = lineas.reduce((a, l) => a + l.cantidad * PRECIO, 0)
      evento('view_cart', { currency: 'MXN', value, items: lineas.map((l) => itemGa(l.id, l.cantidad)) })
      abrir('carrito', desde)
    },
    [abrir],
  )
  const abrirEtiqueta = useCallback(
    (id: ProductoId, desde?: HTMLElement | null) => {
      evento('view_item', { currency: 'MXN', value: PRECIO, items: [itemGa(id, 1)] })
      setDetalle(id)
      abrir('etiqueta', desde)
    },
    [abrir],
  )
  const cerrar = useCallback(() => {
    if (!cajonRef.current) return
    setCajon(null)
    const f = ultimoFoco.current
    ultimoFoco.current = null
    if (f && f.isConnected) f.focus({ preventScroll: true })
  }, [])

  /* the page behind an open drawer does not scroll */
  useEffect(() => {
    document.documentElement.style.overflow = cajon ? 'hidden' : ''
  }, [cajon])

  const nRef = useRef(carrito.n)
  nRef.current = carrito.n
  const agregar = useCallback(
    (id: ProductoId, boton?: HTMLElement | null) => {
      carrito.agregar(id)
      const n = (nRef.current += 1)
      setPop((x) => x + 1)
      setAnuncio(`${PRODUCTO[id].completo} agregado al carrito. ${productos(n)}. ${mensajeEnvio(n)}`)
      if (boton?.closest('[data-cajon="carrito"]')) return
      const r = boton?.getBoundingClientRect()
      setAviso({ id, n, boton: r ? { top: r.top, bottom: r.bottom, left: r.left, right: r.right } : null, key: Date.now() })
      window.clearTimeout(avisoTimer.current)
      avisoTimer.current = window.setTimeout(ocultarAviso, TOAST_MS)
    },
    [carrito, ocultarAviso],
  )

  useEffect(() => () => window.clearTimeout(avisoTimer.current), [])

  const value = useMemo<Ui>(
    () => ({ cajon, detalle, abrirCarrito, abrirEtiqueta, cerrar, aviso, ocultarAviso, pausarAviso, anuncio, pop, agregar }),
    [cajon, detalle, abrirCarrito, abrirEtiqueta, cerrar, aviso, ocultarAviso, pausarAviso, anuncio, pop, agregar],
  )
  return <UiContext.Provider value={value}>{children}</UiContext.Provider>
}

export function useUi() {
  const u = useContext(UiContext)
  if (!u) throw new Error('useUi fuera de <UiProvider>')
  return u
}
