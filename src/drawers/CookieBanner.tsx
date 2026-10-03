import { AVISO_PRIVACIDAD } from '#/data/negocio'
import { elegirCookies, useBannerCookies } from '#/lib/analytics'
import s from './CookieBanner.module.css'

/** Analytics consent. Not modal: the page stays usable, and nothing is tracked with cookies until "Aceptar". */
export function CookieBanner() {
  if (!useBannerCookies()) return null
  return (
    <section className={s.banner} aria-label="Cookies">
      <p className={s.txt}>
        <b>Cookies</b>
        Usamos cookies de Google Analytics para saber cuántas personas visitan el sitio y qué secciones consultan. Solo se activan si
        aceptas. Más detalles en el{' '}
        <a href={AVISO_PRIVACIDAD} target="_blank" rel="noopener">
          Aviso de privacidad
        </a>
        .
      </p>
      <div className={s.btns}>
        <button type="button" className={s.no} onClick={() => elegirCookies('no')}>
          Rechazar
        </button>
        <button type="button" className={s.si} onClick={() => elegirCookies('si')}>
          Aceptar
        </button>
      </div>
    </section>
  )
}
