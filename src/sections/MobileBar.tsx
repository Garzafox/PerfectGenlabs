import { dinero, mensajeEnvio, productos } from '#/data/negocio'
import { cx } from '#/lib/cx'
import { useCarrito } from '#/state/carrito'
import { useUi } from '#/state/ui'
import ui from '#/components/ui.module.css'
import s from './MobileBar.module.css'

/** Phone sticky cart bar (≤ 760 px). */
export function MobileBar() {
  const { n, total } = useCarrito()
  const { abrirCarrito, pop } = useUi()
  return (
    <div className={s.bar}>
      <div className={s.txt}>
        <b>
          <span key={pop} className={cx(s.n, pop > 0 && s.pop)}>
            {n ? `${productos(n)} · ${dinero(total)}` : 'Carrito vacío'}
          </span>
        </b>
        <span className={s.ship}>{mensajeEnvio(n)}</span>
      </div>
      <button type="button" className={cx(ui.btn, ui.btnOutlineY, s.btn)} onClick={(e) => abrirCarrito(e.currentTarget)}>
        <span>Ver carrito</span>
      </button>
    </div>
  )
}
