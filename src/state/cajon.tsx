/* Which drawer is open (cart or label) and the page around it: the opener gets focus back on close, and the page behind
   neither scrolls nor can be reached (inert, so screen-reader swipes and the virtual cursor stay in the drawer). The page
   is whatever is rendered inside <TrasCajon>; everything outside it (the drawers, their scrim, the toast, the add
   announcement) stays live. The drawer itself (focus in, trap, Esc, focus repair) is drawers/Drawer.tsx. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode, RefCallback } from 'react'
import type { ProductoId } from '#/data/productos'

export type Cajon = 'carrito' | 'etiqueta'

interface CajonCtx {
  cajon: Cajon | null
  /** Product shown in the label drawer (stays set after closing so the drawer can slide out with its content). */
  detalle: ProductoId | null
  abrirCarrito: (desde?: HTMLElement | null) => void
  abrirEtiqueta: (id: ProductoId, desde?: HTMLElement | null) => void
  cerrar: () => void
  /** Ref for each button that opens the cart: focus falls back to the visible one when the opener is gone on close. */
  botonCarrito: RefCallback<HTMLElement>
}

const CajonContext = createContext<CajonCtx | null>(null)

const visible = (el: HTMLElement | null): el is HTMLElement =>
  !!el && el.isConnected && el.checkVisibility({ visibilityProperty: true })

export function CajonProvider({ children }: { children: ReactNode }) {
  const [cajon, setCajon] = useState<Cajon | null>(null)
  const [detalle, setDetalle] = useState<ProductoId | null>(null)
  const ultimoFoco = useRef<HTMLElement | null>(null)
  const botonesCarrito = useRef(new Set<HTMLElement>())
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
  const botonCarrito = useCallback<RefCallback<HTMLElement>>((el) => {
    if (!el) return
    botonesCarrito.current.add(el)
    return () => void botonesCarrito.current.delete(el)
  }, [])

  /* the page behind an open drawer does not scroll (TrasCajon makes it inert) */
  useEffect(() => {
    if (!cajon) return
    document.documentElement.style.overflow = 'hidden'
    return () => void (document.documentElement.style.overflow = '')
  }, [cajon])
  /* on close, once the page is no longer inert, focus goes back to the opener; it may be gone or hidden by now (the
     toast's "Ver carrito" hides as the drawer opens), and then to a visible cart button */
  useEffect(() => {
    if (cajon || !ultimoFoco.current) return
    const f = ultimoFoco.current
    ultimoFoco.current = null
    ;[f, ...botonesCarrito.current].find(visible)?.focus({ preventScroll: true })
  }, [cajon])

  const value = useMemo<CajonCtx>(
    () => ({ cajon, detalle, abrirCarrito, abrirEtiqueta, cerrar, botonCarrito }),
    [cajon, detalle, abrirCarrito, abrirEtiqueta, cerrar, botonCarrito],
  )
  return <CajonContext.Provider value={value}>{children}</CajonContext.Provider>
}

/** The page behind the drawers: inert while one is open. `display: contents`, so it adds no box to the layout. */
export function TrasCajon({ children }: { children: ReactNode }) {
  const { cajon } = useCajon()
  return (
    <div style={{ display: 'contents' }} inert={cajon != null}>
      {children}
    </div>
  )
}

export function useCajon() {
  const c = useContext(CajonContext)
  if (!c) throw new Error('useCajon fuera de <CajonProvider>')
  return c
}
