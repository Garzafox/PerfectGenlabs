import { Fragment } from 'react'
import { Link } from '@tanstack/react-router'
import { Leyenda } from '#/components/Leyenda'
import { AVISO_PRIVACIDAD, PERMISO_COFEPRIS, RAZON_SOCIAL } from '#/data/negocio'
import { GMP, nombreCorto, PRODUCTOS } from '#/data/productos'
import { reabrirCookies } from '#/lib/consentimiento'
import { cx } from '#/lib/cx'
import s from './Footer.module.css'

/** Compact footer: leyenda, legal line, the product pages, privacy link. */
export function Footer() {
  return (
    <footer className={s.foot}>
      <div className={cx('wrap', s.in)}>
        <img className={s.logo} src="/brand/logo.png" alt="Perfect Genlabs" width={153} height={42} loading="lazy" />
        <div>
          <Leyenda />
          <small className={s.note}>
            Aliméntate sanamente y haz ejercicio. · {GMP} · Hecho en México · Permiso de publicidad COFEPRIS No. {PERMISO_COFEPRIS}
          </small>
        </div>
        <small className={s.meta}>
          © 2026 {RAZON_SOCIAL}
          <br />
          {PRODUCTOS.map((p) => (
            <Fragment key={p.id}>
              <Link to="/$producto" params={{ producto: p.id }}>
                {nombreCorto(p)}
              </Link>
              {' · '}
            </Fragment>
          ))}
          Precios en MXN con IVA incluido ·{' '}
          <a href={AVISO_PRIVACIDAD} target="_blank" rel="noopener">
            Aviso de privacidad
          </a>{' '}
          ·{' '}
          <button type="button" className={s.enlace} onClick={reabrirCookies}>
            Cookies
          </button>
          <br />
          Sitio por{' '}
          <a href="https://gggfox.com" target="_blank" rel="noopener">
            gggfox.com
          </a>
        </small>
      </div>
    </footer>
  )
}
