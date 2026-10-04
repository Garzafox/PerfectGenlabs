/* Which drawer is open (cart or label) and the page around it: the opener gets focus back on close, and the page behind
   does not scroll. The drawer itself (focus in, trap, Esc, focus repair) is drawers/Drawer.tsx. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { ProductoId } from '#/data/productos'

export type Cajon = 'carrito' | 'etiqueta'

interface CajonCtx {
  cajon: Cajon | null
  /** Product shown in the label drawer (stays set after closing so the drawer can slide out with its content). */
  detalle: ProductoId | null
  abrirCarrito: (desde?: HTMLElement | null) => void
  abrirEtiqueta: (id: ProductoId, desde?: HTMLElement | null) => void
  cerrar: () => void
}

const CajonContext = createContext<CajonCtx | null>(null)

export function CajonProvider({ children }: { children: ReactNode }) {
  const [cajon, setCajon] = useState<Cajon | null>(null)
  const [detalle, setDetalle] = useState<ProductoId | null>(null)
  const ultimoFoco = useRef<HTMLElement | null>(null)
  const cajonRef = useRef<Cajon | null>(null)
  cajonRef.current = cajon

  const abrir = useCallback((c: Cajon, desde?: HTMLElement | null) => {
    if (!cajonRef.current) ultimoFoco.current = desde ?? (document.activeElement as HTMLElement | null)
    setCajon(c)
  }, [])
  const abrirCarrito = useCallback((desde?: HTMLElement | null) => abrir('carrito', desde), [abrir])
  const abrirEtiqueta = useCallback(
    (id: ProductoId, desde?: HTMLElement | null) => {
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

  const value = useMemo<CajonCtx>(
    () => ({ cajon, detalle, abrirCarrito, abrirEtiqueta, cerrar }),
    [cajon, detalle, abrirCarrito, abrirEtiqueta, cerrar],
  )
  return <CajonContext.Provider value={value}>{children}</CajonContext.Provider>
}

export function useCajon() {
  const c = useContext(CajonContext)
  if (!c) throw new Error('useCajon fuera de <CajonProvider>')
  return c
}
