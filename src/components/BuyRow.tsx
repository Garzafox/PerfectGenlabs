import { dinero } from '#/data/negocio'
import { fraseEnvio, precioDe } from '#/data/pedido'
import type { Producto } from '#/data/productos'
import { cx } from '#/lib/cx'
import { AddButton } from './AddButton'
import { Leyenda } from './Leyenda'
import s from './BuyRow.module.css'

/** Price (total, IVA incluido) + the buy button, then the leyenda, which must follow every price and buy button: rendered
    here so no page can leave it out. Two siblings, so the caller's layout places each. `envio` adds the free-shipping
    rule after the price. */
export function BuyRow({ p, envio = false, className }: { p: Producto; envio?: boolean; className?: string }) {
  return (
    <>
      <div className={cx(s.buy, className)}>
        <p className={s.price}>
          <b>{dinero(precioDe(p.id))}</b>
          <span>MXN · IVA incluido{envio && ` · ${fraseEnvio(0, 'etiqueta')}`}</span>
        </p>
        <AddButton p={p} className={s.cta} />
      </div>
      <Leyenda />
    </>
  )
}
