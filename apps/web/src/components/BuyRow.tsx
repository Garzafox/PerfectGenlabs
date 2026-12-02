import { dinero } from '#/data/negocio'
import { fraseEnvio, precioDe } from '#/data/pedido'
import type { Producto } from '#/data/productos'
import { cx } from '#/lib/cx'
import { AddButton } from './AddButton'
import { Leyenda } from './Leyenda'
import s from './BuyRow.module.css'

/** Price (total, IVA incluido) + the buy button and the product's own advertencia, then the leyenda, which must follow every
    price and buy button: both rendered here so no page can leave them out (the advertencia goes wherever the product is
    sold: Electrolitos, sodium, RLGSMP 7-III). Two siblings, so the caller's layout places each. `envio` adds the
    free-shipping rule after the price. */
export function BuyRow({ p, envio = false, className }: { p: Producto; envio?: boolean; className?: string | undefined }) {
  return (
    <>
      <div className={cx(s.buy, className)}>
        <p className={s.price}>
          <b>{dinero(precioDe(p.id))}</b>
          <span>MXN · IVA incluido{envio && ` · ${fraseEnvio(0, 'etiqueta')}`}</span>
        </p>
        <AddButton p={p} className={s.cta} />
        {p.advertencia && <p className={s.aviso}>{p.advertencia.texto}</p>}
      </div>
      <Leyenda />
    </>
  )
}
