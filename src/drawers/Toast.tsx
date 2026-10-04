import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { MAXIMO_POR_PRODUCTO, productos } from '#/data/negocio'
import { fraseEnvio } from '#/data/pedido'
import { PRODUCTO } from '#/data/productos'
import { cx } from '#/lib/cx'
import { useAviso } from '#/state/aviso'
import { useCajon } from '#/state/cajon'
import s from './Toast.module.css'

/** Add confirmation. Tablet/desktop: bottom-right corner, lifted above the pressed button if they'd overlap. Phone: above the cart bar. */
export function Toast() {
  const { aviso, pausarAviso } = useAviso()
  const { abrirCarrito } = useCajon()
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
      onFocus={() => pausarAviso(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && pausarAviso(false)}
      aria-hidden={!aviso}
      data-cajon
    >
      <span className={s.tk} aria-hidden="true">
        ✓
      </span>
      <div>
        <b>{!a ? 'Agregado' : a.tope ? `Ya tienes ${MAXIMO_POR_PRODUCTO} de ${PRODUCTO[a.id].completo}` : `Agregaste ${PRODUCTO[a.id].completo}`}</b>
        <span className={s.ts}>
          {!a ? '' : a.tope ? 'Es el máximo por pedido. Para más, escríbenos por WhatsApp.' : `${productos(a.n)} en tu carrito · ${fraseEnvio(a.n, 'aviso')}`}
        </span>
      </div>
      <button type="button" className={s.go} tabIndex={aviso ? 0 : -1} onClick={() => abrirCarrito(null)}>
        Ver carrito
      </button>
    </div>
  )
}
