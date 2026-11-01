/* What follows an add: the toast, the screen-reader announcement and the cart-count "pop". Also the one place that adds to
   the cart (agregar), so every add button behaves alike. What the add does and the words that confirm it come from
   pedido.ts (agregarProducto); this module only times and places them. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { ProductoId } from '#/data/productos'
import { useCajon } from './cajon'
import { useCarrito } from './carrito'

export interface Aviso {
  titulo: string
  detalle: string
  /** Where the pressed button was, so the toast can rise above it if they would overlap. */
  boton: { top: number; bottom: number; left: number; right: number } | null
  key: number
}

interface AvisoCtx {
  aviso: Aviso | null
  ocultarAviso: () => void
  pausarAviso: (pausa: boolean) => void
  anuncio: string
  /** Increments on every add; the cart counters replay their pop animation. */
  pop: number
  /** Adds one product; `boton` positions the toast. Inside the open cart there is no toast, the line shows the add. */
  agregar: (id: ProductoId, boton?: HTMLElement | null) => void
}

const AvisoContext = createContext<AvisoCtx | null>(null)

const TOAST_MS = 3600

export function AvisoProvider({ children }: { children: ReactNode }) {
  const carrito = useCarrito()
  const { cajon } = useCajon()
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const [anuncio, setAnuncio] = useState('')
  const [pop, setPop] = useState(0)
  const avisoTimer = useRef(0)
  const cajonRef = useRef(cajon)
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

  /* opening a drawer hides the toast */
  useEffect(() => {
    if (cajon) ocultarAviso()
  }, [cajon, ocultarAviso])

  const { agregar: agregarAlCarrito } = carrito
  const agregar = useCallback(
    (id: ProductoId, boton?: HTMLElement | null) => {
      const { tope, titulo, detalle, anuncio } = agregarAlCarrito(id)
      setAnuncio(anuncio)
      if (!tope) setPop((x) => x + 1)
      if (cajonRef.current === 'carrito') return
      const r = boton?.getBoundingClientRect()
      setAviso({ titulo, detalle, boton: r ? { top: r.top, bottom: r.bottom, left: r.left, right: r.right } : null, key: Date.now() })
      window.clearTimeout(avisoTimer.current)
      avisoTimer.current = window.setTimeout(ocultarAviso, TOAST_MS)
    },
    [agregarAlCarrito, ocultarAviso],
  )

  useEffect(() => () => window.clearTimeout(avisoTimer.current), [])

  const value = useMemo<AvisoCtx>(
    () => ({ aviso, ocultarAviso, pausarAviso, anuncio, pop, agregar }),
    [aviso, ocultarAviso, pausarAviso, anuncio, pop, agregar],
  )
  return <AvisoContext.Provider value={value}>{children}</AvisoContext.Provider>
}

export function useAviso() {
  const a = useContext(AvisoContext)
  if (!a) throw new Error('useAviso fuera de <AvisoProvider>')
  return a
}
