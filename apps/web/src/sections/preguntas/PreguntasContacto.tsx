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
import { PREGUNTAS, respuestaDe } from '#/data/preguntas'
import { SECCION } from '#/lib/secciones'
import { cx } from '#/lib/cx'
import { useOrden } from '#/state/orden'
import ui from '#/components/ui.module.css'
import s from './PreguntasContacto.module.css'

const LISTA = PREGUNTAS.filter((q) => q.solo !== 'movil')

/** Preguntas frecuentes + Escríbenos (desktop only): every answer as a card, and the leopard-framed contact card. */
export function PreguntasContacto() {
  const orden = useOrden()
  return (
    <section className={cx(ui.sec, ui.desk, s.qx)} id={SECCION.preguntasContacto} aria-labelledby="h-qx">
      <div className={cx('wrap', s.grid)}>
        <div>
          <p className={s.kick}>Antes de pedir</p>
          <h2 className={cx(s.disp, s.faqh)} id="h-qx">
            Preguntas <span className={s.yel}>frecuentes.</span>
          </h2>
          <div className={s.faq}>
            {LISTA.map((q) => (
              <article className={s.c} key={q.id}>
                <h3>{q.pregunta}</h3>
                <p>{respuestaDe(q, orden)}</p>
              </article>
            ))}
          </div>
        </div>
        <div className={s.frame}>
          <div className={s.in}>
            <p className={s.kick}>Contacto</p>
            <h2 className={cx(s.disp, s.title)}>
              Escríbenos<span className={s.yel}>.</span>
            </h2>
            <p className={s.lead}>Pedidos, envíos y dudas sobre la etiqueta: por WhatsApp, teléfono o correo.</p>
            <dl className={s.dl}>
              <dt>Tienda</dt>
              <dd>{DOMICILIO}</dd>
              <dt>Teléfono</dt>
              <dd>
                <a href={TEL_HREF}>{TELEFONO}</a> · también{' '}
                <a href={WHATSAPP} target="_blank" rel="noopener">
                  WhatsApp
                </a>
              </dd>
              <dt>Correo</dt>
              <dd>
                <a href={`mailto:${CORREO}`}>{CORREO}</a>
              </dd>
              <dt>Redes</dt>
              <dd>
                <a href={FACEBOOK.href} target="_blank" rel="noopener">
                  {FACEBOOK.texto}
                </a>
              </dd>
              <dt>Privacidad</dt>
              <dd>
                <a href={AVISO_PRIVACIDAD} target="_blank" rel="noopener">
                  Aviso de privacidad
                </a>
              </dd>
            </dl>
            <div className={s.cta}>
              <a className={ui.btn} href={waLink(MENSAJE_PREGUNTA)} target="_blank" rel="noopener">
                <span>Escribir por WhatsApp</span>
              </a>
              <a className={s.tel} href={TEL_HREF}>
                o llama al {TELEFONO}
              </a>
            </div>
            <p className={s.team}>
              <b>{EQUIPO.marca}</b> · {EQUIPO.texto}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
