import { dinero } from '#/data/negocio'
import { precioDe } from '#/data/pedido'
import type { Producto } from '#/data/productos'
import { cx } from '#/lib/cx'
import { AddButton } from './AddButton'
import s from './BuyRow.module.css'

/** Price (total, IVA incluido) + the buy button. The leyenda always follows it (rendered by the caller). */
export function BuyRow({ p, nota = 'MXN · IVA incluido', className }: { p: Producto; nota?: string; className?: string }) {
  return (
    <div className={cx(s.buy, className)}>
      <p className={s.price}>
        <b>{dinero(precioDe(p.id))}</b>
        <span>{nota}</span>
      </p>
      <AddButton p={p} className={s.cta} />
    </div>
  )
}
