import {
  AVISO_PRIVACIDAD,
  CORREO,
  DOMICILIO,
  EQUIPO,
  FACEBOOK,
  MENSAJE_PREGUNTA,
  TEL_HREF,
  TELEFONO,
  WHATSAPP,
  waLink,
} from '#/data/negocio'
import { SECCION } from '#/lib/secciones'
import { cx } from '#/lib/cx'
import ui from '#/components/ui.module.css'
import s from './ContactoMovil.module.css'

const [usuario, dominio] = CORREO.split('@')

/** Contacto (tablet/phone): leopard frame around the contact panel. */
export function ContactoMovil() {
  return (
    <section className={cx(ui.sec, ui.mob, s.contact)} id={SECCION.contacto} aria-labelledby="h-contacto">
      <div className={cx('wrap', ui.secIn)}>
        <div className={s.frame}>
          <div className={s.panel}>
            <div>
              <p className={ui.eyebrow}>Contacto</p>
              <h2 className={cx(ui.hd, s.title)} id="h-contacto">
                ¿Dudas antes <em>de pedir?</em>
              </h2>
              <p className={s.lead}>
                Escríbenos o llámanos: te contestamos sobre precios, envíos, ingredientes y lo que dice cada etiqueta.
              </p>
              <div className={s.row}>
                <a className={ui.btn} href={waLink(MENSAJE_PREGUNTA)} target="_blank" rel="noopener">
                  <span>Escribir por WhatsApp</span>
                </a>
                <a className={cx(ui.btn, ui.btnOutline)} href={TEL_HREF}>
                  <span>Llamar {TELEFONO}</span>
                </a>
              </div>
              <p className={s.about}>
                <b>{EQUIPO.marca}</b> · {EQUIPO.texto}
              </p>
            </div>
            <dl className={s.dl}>
              <div>
                <dt>Ventas</dt>
                <dd>{DOMICILIO}</dd>
              </div>
              <div>
                <dt>Teléfono</dt>
                <dd>
                  <a href={TEL_HREF}>{TELEFONO}</a>
                </dd>
              </div>
              <div>
                <dt>WhatsApp</dt>
                <dd>
                  <a href={WHATSAPP} target="_blank" rel="noopener">
                    {TELEFONO}
                  </a>
                </dd>
              </div>
              <div>
                <dt>Correo</dt>
                <dd>
                  <a href={`mailto:${CORREO}`}>
                    {usuario}@
                    <wbr />
                    {dominio}
                  </a>
                </dd>
              </div>
              <div>
                <dt>Redes</dt>
                <dd>
                  <a href={FACEBOOK.href} target="_blank" rel="noopener">
                    {FACEBOOK.texto}
                  </a>
                </dd>
              </div>
              <div>
                <dt>Privacidad</dt>
                <dd>
                  <a href={AVISO_PRIVACIDAD} target="_blank" rel="noopener">
                    Aviso de privacidad
                  </a>
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  )
}
