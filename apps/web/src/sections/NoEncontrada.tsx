import { Link } from '@tanstack/react-router'
import ui from '#/components/ui.module.css'
import { CookieBanner } from '#/drawers/CookieBanner'
import { CabeceraSimple } from '#/sections/CabeceraSimple'
import { Footer } from '#/sections/Footer'
import s from './NoEncontrada.module.css'

/** The 404 page (the root route's notFoundComponent): the server still answers 404, so search engines drop the URL. */
export function NoEncontrada() {
  return (
    <>
      <CabeceraSimple />
      <main className={`wrap ${s.vacia}`}>
        <p className={s.codigo}>Error 404</p>
        <h1>Esta página no existe</h1>
        <p>Puede que la dirección esté mal escrita o que la página se haya movido. Los cuatro productos están en la tienda.</p>
        <Link to="/" className={ui.btn}>
          <span>Ir a la tienda</span>
        </Link>
      </main>
      <Footer />
      <CookieBanner />
    </>
  )
}
