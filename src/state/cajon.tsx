/* Which drawer is open (cart or label) and the page around it: the opener gets focus back on close, and the page behind
   neither scrolls nor can be reached (inert, so screen-reader swipes and the virtual cursor stay in the drawer). The drawer
   itself (focus in, trap, Esc, focus repair) is drawers/Drawer.tsx. */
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

const visible = (el: HTMLElement | null): el is HTMLElement =>
  !!el && el.isConnected && el.checkVisibility({ visibilityProperty: true })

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
    if (cajonRef.current) setCajon(null)
  }, [])

  /* the page behind an open drawer does not scroll and is inert. The children of <body> that stay live are marked
     [data-cajon]: the drawers, their scrim, the toast (its "Ver carrito" is pressed from the open label drawer) and the add announcement (the cart's own add buttons still announce) */
  useEffect(() => {
    document.documentElement.style.overflow = cajon ? 'hidden' : ''
    for (const el of document.body.children) {
      if (el instanceof HTMLElement && !el.hasAttribute('data-cajon')) el.inert = cajon != null
    }
    /* on close, once the page is no longer inert, focus goes back to the opener; it may be gone or hidden by now (the
       toast's "Ver carrito" hides as the drawer opens), and then to a visible cart button */
    if (cajon || !ultimoFoco.current) return
    const f = ultimoFoco.current
    ultimoFoco.current = null
    ;[f, ...document.querySelectorAll<HTMLElement>('[data-abre-carrito]')].find(visible)?.focus({ preventScroll: true })
  }, [cajon])
  /* leaving the page with a drawer open (its link to a product page) must not leave the next page locked */
  useEffect(
    () => () => {
      document.documentElement.style.overflow = ''
      for (const el of document.body.children) if (el instanceof HTMLElement) el.inert = false
    },
    [],
  )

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
