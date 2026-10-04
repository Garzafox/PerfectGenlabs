import { ENVIO_GRATIS_DESDE } from '#/data/negocio'
import { fraseEnvio } from '#/data/pedido'
import { cx } from '#/lib/cx'
import { useCarrito } from '#/state/carrito'
import s from './EnvioBlock.module.css'

/** "Envío gratis al comprar N productos": one slot per product fills with leopard as the cart fills. */
export function EnvioBlock() {
  const { n } = useCarrito()
  return (
    <div className={s.ship}>
      <span className={s.k}>Envío gratis</span>
      <span className={s.slots} aria-hidden="true">
        {Array.from({ length: ENVIO_GRATIS_DESDE }, (_, k) => (
          <i key={k} className={cx(k < n && s.on)} />
        ))}
      </span>
      <span className={s.t}>al comprar {ENVIO_GRATIS_DESDE} productos</span>
      <span className={s.msg}>{fraseEnvio(n, 'tienda')}</span>
    </div>
  )
}
