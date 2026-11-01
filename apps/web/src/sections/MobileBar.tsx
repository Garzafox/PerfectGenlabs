import { dinero, productos } from '#/data/negocio'
import { fraseEnvio } from '#/data/pedido'
import { cx } from '#/lib/cx'
import { useCarrito } from '#/state/carrito'
import { useAviso } from '#/state/aviso'
import { useCajon } from '#/state/cajon'
import ui from '#/components/ui.module.css'
import s from './MobileBar.module.css'

/** Phone sticky cart bar (≤ 760 px). */
export function MobileBar() {
  const { n, total } = useCarrito()
  const { abrirCarrito, botonCarrito } = useCajon()
  const { pop } = useAviso()
  return (
    <div className={s.bar}>
      <div className={s.txt}>
        <b>
          <span key={pop} className={cx(s.n, pop > 0 && s.pop)}>
            {n ? `${productos(n)} · ${dinero(total)}` : 'Carrito vacío'}
          </span>
        </b>
        <span className={s.ship}>{fraseEnvio(n, 'carrito')}</span>
      </div>
      <button type="button" className={cx(ui.btn, ui.btnOutlineY, s.btn)} ref={botonCarrito} onClick={(e) => abrirCarrito(e.currentTarget)}>
        <span>Ver carrito</span>
      </button>
    </div>
  )
}
