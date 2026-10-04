import { useState } from 'react'
import { AVISO_PRIVACIDAD } from '#/data/negocio'
import type { Consentimiento } from '#/lib/consentimiento'
import { cookiesElegidas, elegirCookies, useBannerCookies } from '#/lib/consentimiento'
import s from './CookieBanner.module.css'

const TODO: Consentimiento = { medicion: true, publicidad: true }
const NADA: Consentimiento = { medicion: false, publicidad: false }

const OPCIONES: Array<{ clave: keyof Consentimiento; titulo: string; texto: string }> = [
  {
    clave: 'medicion',
    titulo: 'Medición',
    texto:
      'Google Analytics: cuántas personas visitan el sitio y qué secciones consultan. Microsoft Clarity: mapas de calor y grabaciones de cómo se navega el sitio.',
  },
  {
    clave: 'publicidad',
    titulo: 'Publicidad',
    texto: 'Google Ads: saber si nuestros anuncios traen pedidos y mostrarte anuncios de Perfect Genlabs en Google.',
  },
]

/** Cookie consent, per purpose. Not modal: the page stays usable, and nothing is stored in cookies until accepted.
    A first visit sees the short version (Rechazar / Aceptar, or "elegir cuáles"); the footer link opens the checkboxes. */
export function CookieBanner() {
  const estado = useBannerCookies()
  if (estado === 'oculto') return null
  return <Banner reabierto={estado === 'reabierto'} />
}

/* Mounted on every opening, so the checkboxes start from the stored choice. */
function Banner({ reabierto }: { reabierto: boolean }) {
  const [detalle, setDetalle] = useState(reabierto)
  const [eleccion, setEleccion] = useState(cookiesElegidas)
  const aviso = (
    <a href={AVISO_PRIVACIDAD} target="_blank" rel="noopener">
      Aviso de privacidad
    </a>
  )
  return (
    <section className={s.banner} aria-label="Cookies">
      <p className={s.txt}>
        <b>Cookies</b>
        {detalle ? (
          <>Elige qué cookies aceptas; puedes cambiarlo cuando quieras. Más detalles en el {aviso}.</>
        ) : (
          <>
            Usamos cookies de Google para medir las visitas al sitio y nuestros anuncios, y de Microsoft Clarity para ver cómo se
            navega (mapas de calor y grabaciones de la sesión). No guardamos ninguna hasta que aceptes; mientras tanto, solo
            enviamos a Google avisos de visita sin cookies ni identificadores, y contamos las visitas en nuestro propio
            servidor, también sin cookies. Puedes{' '}
            <button type="button" className={s.enlace} onClick={() => setDetalle(true)}>
              elegir cuáles
            </button>
            . Más detalles en el {aviso}.
          </>
        )}
      </p>
      {detalle && (
        <div className={s.opciones}>
          {OPCIONES.map((o) => (
            <label key={o.clave} className={s.opcion}>
              <input
                type="checkbox"
                checked={eleccion[o.clave]}
                onChange={(e) => setEleccion({ ...eleccion, [o.clave]: e.target.checked })}
              />
              <span>
                <b>{o.titulo}</b>
                {o.texto}
              </span>
            </label>
          ))}
        </div>
      )}
      <div className={s.btns}>
        <button type="button" className={s.no} onClick={() => elegirCookies(NADA)}>
          Rechazar
        </button>
        <button type="button" className={s.si} onClick={() => elegirCookies(detalle ? eleccion : TODO)}>
          {detalle ? 'Guardar' : 'Aceptar'}
        </button>
      </div>
    </section>
  )
}
