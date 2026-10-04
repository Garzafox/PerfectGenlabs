import { productos } from '#/data/negocio'
import { fraseEnvio, ranurasEnvio } from '#/data/pedido'
import { cx } from '#/lib/cx'
import { useCarrito } from '#/state/carrito'
import s from './EnvioBlock.module.css'

/** "Envío gratis al comprar N productos": one slot per product fills with leopard as the cart fills. */
export function EnvioBlock() {
  const { n } = useCarrito()
  const ranuras = ranurasEnvio(n)
  return (
    <div className={s.ship}>
      <span className={s.k}>Envío gratis</span>
      <span className={s.slots} aria-hidden="true">
        {ranuras.map((llena, k) => (
          <i key={k} className={cx(llena && s.on)} />
        ))}
      </span>
      <span className={s.t}>al comprar {productos(ranuras.length)}</span>
      <span className={s.msg}>{fraseEnvio(n, 'tienda')}</span>
    </div>
  )
}
