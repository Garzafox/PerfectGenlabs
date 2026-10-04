/* What follows an add: the toast, the screen-reader announcement and the cart-count "pop". Also the one place that adds to
   the cart from a buy button (agregar), so every add button behaves alike. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { MAXIMO_POR_PRODUCTO, productos } from '#/data/negocio'
import { fraseEnvio } from '#/data/pedido'
import type { ProductoId } from '#/data/productos'
import { PRODUCTO } from '#/data/productos'
import { useCajon } from './cajon'
import { useCarrito } from './carrito'

export interface Aviso {
  id: ProductoId
  /** Products in the cart after the add. */
  n: number
  /** The product was already at MAXIMO_POR_PRODUCTO, so nothing was added. */
  tope: boolean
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
  /** Adds one product; `boton` positions the toast. Inside the open cart there is no toast, the new line shows the add. */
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

  const nRef = useRef(carrito.n)
  nRef.current = carrito.n
  const { sumar, cabeOtro } = carrito
  const agregar = useCallback(
    (id: ProductoId, boton?: HTMLElement | null) => {
      const tope = !cabeOtro(id)
      const n = tope ? nRef.current : (nRef.current += 1)
      if (tope) setAnuncio(`Ya tienes ${MAXIMO_POR_PRODUCTO} de ${PRODUCTO[id].completo}, el máximo por pedido.`)
      else {
        sumar(id, 1)
        setPop((x) => x + 1)
        setAnuncio(`${PRODUCTO[id].completo} agregado al carrito. ${productos(n)}. ${fraseEnvio(n, 'carrito')}`)
      }
      if (cajonRef.current === 'carrito') return
      const r = boton?.getBoundingClientRect()
      setAviso({ id, n, tope, boton: r ? { top: r.top, bottom: r.bottom, left: r.left, right: r.right } : null, key: Date.now() })
      window.clearTimeout(avisoTimer.current)
      avisoTimer.current = window.setTimeout(ocultarAviso, TOAST_MS)
    },
    [sumar, cabeOtro, ocultarAviso],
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
