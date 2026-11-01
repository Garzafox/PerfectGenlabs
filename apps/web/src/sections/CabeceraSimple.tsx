import { Link } from '@tanstack/react-router'
import s from './CabeceraSimple.module.css'

/** The header of the pages outside the store (privacy notice, 404): the logo and a way back. */
export function CabeceraSimple() {
  return (
    <header className={s.top}>
      <div className="wrap">
        <Link to="/" className={s.inicio}>
          <img src="/brand/logo.png" alt="Perfect Genlabs" width={153} height={42} />
          <span>Volver a la tienda</span>
        </Link>
      </div>
    </header>
  )
}
