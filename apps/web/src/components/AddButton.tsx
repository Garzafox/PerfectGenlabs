import { useEffect, useRef, useState } from 'react'
import type { Producto } from '#/data/productos'
import { useAviso } from '#/state/aviso'
import { cx } from '#/lib/cx'
import s from './AddButton.module.css'

/** "Agregar al carrito": the spotted buy button (the one moving thing near a product). Flips to "Agregado ✓" for a moment. */
export function AddButton({ p, className }: { p: Producto; className?: string | undefined }) {
  const { agregar } = useAviso()
  const [ok, setOk] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return (
    <button
      type="button"
      className={cx(s.cta, ok && s.ok, className)}
      onClick={(e) => {
        e.stopPropagation()
        agregar(p.id, e.currentTarget)
        setOk(true)
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setOk(false), 1400)
      }}
    >
      {/* both labels share one grid cell so the button keeps its width when it flips */}
      <span className={s.inner}>
        <span className={s.add}>
          Agregar al carrito<span className="sr-only">: {p.completo}</span>
        </span>
        <span className={s.done}>Agregado ✓</span>
      </span>
    </button>
  )
}
