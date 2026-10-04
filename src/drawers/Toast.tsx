import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { productos } from '#/data/negocio'
import { ENVIO_GRATIS_DESDE } from '#/data/negocio'
import { PRODUCTO } from '#/data/productos'
import { cx } from '#/lib/cx'
import { useUi } from '#/state/ui'
import s from './Toast.module.css'

/** Add confirmation. Tablet/desktop: bottom-right corner, lifted above the pressed button if they'd overlap. Phone: above the cart bar. */
export function Toast() {
  const { aviso, abrirCarrito, pausarAviso } = useUi()
  const el = useRef<HTMLDivElement>(null)
  const [bottom, setBottom] = useState<number | null>(null)
  const [ultimo, setUltimo] = useState(aviso)
  if (aviso && aviso !== ultimo) setUltimo(aviso) // keep the text while it fades out
  const a = aviso ?? ultimo

  useLayoutEffect(() => {
    const t = el.current
    if (!aviso || !t) return
    const r = aviso.boton
    if (!r || window.innerWidth <= 760) return setBottom(null)
    const tr = t.getBoundingClientRect()
    const base = 24
    const top = window.innerHeight - base - tr.height
    const overlaps = r.bottom > top - 10 && r.top < window.innerHeight - base && r.right > tr.left - 10 && r.left < tr.right + 10
    setBottom(overlaps ? Math.round(window.innerHeight - r.top + 12) : null)
  }, [aviso])

  return (
    <div
      ref={el}
      className={cx(s.toast, aviso && s.on)}
      style={bottom != null ? ({ '--tb': `${bottom}px` } as CSSProperties) : undefined}
      onMouseEnter={() => pausarAviso(true)}
      onMouseLeave={() => pausarAviso(false)}
      aria-hidden={!aviso}
    >
      <span className={s.tk} aria-hidden="true">
        ✓
      </span>
      <div>
        <b>{a ? `Agregaste ${PRODUCTO[a.id].completo}` : 'Agregado'}</b>
        <span className={s.ts}>
          {a ? `${productos(a.n)} en tu carrito · ${a.n >= ENVIO_GRATIS_DESDE ? 'envío gratis' : `${ENVIO_GRATIS_DESDE - a.n === 1 ? 'te falta' : 'te faltan'} ${ENVIO_GRATIS_DESDE - a.n} para el envío gratis`}` : ''}
        </span>
      </div>
      <button type="button" className={s.go} tabIndex={aviso ? 0 : -1} onClick={() => abrirCarrito(null)}>
        Ver carrito
      </button>
    </div>
  )
}
