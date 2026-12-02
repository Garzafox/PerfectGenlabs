import { useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { MENSAJE_PREGUNTA, waLink } from '#/data/negocio'
import { PREGUNTAS, respuestaDe } from '#/data/preguntas'
import { SECCION } from '#/lib/secciones'
import { cx } from '#/lib/cx'
import { useMedia } from '#/lib/movimiento'
import { useOrden } from '#/state/orden'
import ui from '#/components/ui.module.css'
import s from './PreguntasMovil.module.css'

const FLECHAS: Readonly<Record<string, number>> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }

const LISTA = PREGUNTAS.filter((q) => q.solo !== 'escritorio')

/** The tablet range of PreguntasMovil.module.css, where every answer shows as a card. */
const TABLETA = '(min-width: 761px) and (max-width: 1023px)'

/** Preguntas (tablet/phone): question list + answer panel, nothing opens or closes. Tablets show every answer as a card.
    On phones each question is a disclosure button for its answer (a tablist can't hold its panels, and these live inside
    each item). On tablets nothing is hidden, so the questions are plain headings. */
export function PreguntasMovil() {
  const orden = useOrden()
  const tableta = useMedia(TABLETA)
  const [sel, setSel] = useState(0)
  const botones = useRef<Array<HTMLButtonElement | null>>([])
  const elegir = (k: number, foco = false) => {
    setSel(k)
    if (foco) botones.current[k]?.focus()
  }
  const tecla = (e: KeyboardEvent) => {
    const d = FLECHAS[e.key]
    const k = botones.current.findIndex((b) => b === document.activeElement)
    if (!d || k < 0) return
    e.preventDefault()
    elegir((k + d + LISTA.length) % LISTA.length, true)
  }
  return (
    <section className={cx(ui.sec, ui.paper, ui.mob, s.faqs)} id={SECCION.preguntas} aria-labelledby="h-faq">
      <div className={cx('wrap', ui.secIn)}>
        <div className={s.faq}>
          <p className={ui.eyebrow}>Preguntas frecuentes</p>
          <h2 id="h-faq">Antes de pedir</h2>
          <ul className={s.qa} aria-labelledby="h-faq" onKeyDown={tecla}>
            {LISTA.map((q, k) => {
              const sig = LISTA[(k + 1) % LISTA.length]
              return (
                <li className={cx(s.item, k === sel && s.on)} key={q.id}>
                  {tableta ? (
                    <h3 className={s.q} id={`q-${q.id}`}>
                      {q.pregunta}
                    </h3>
                  ) : (
                    <button
                      ref={(el) => {
                        botones.current[k] = el
                      }}
                      type="button"
                      className={s.q}
                      id={`q-${q.id}`}
                      aria-controls={`a-${q.id}`}
                      aria-expanded={k === sel}
                      onClick={() => elegir(k)}
                    >
                      {q.pregunta}
                    </button>
                  )}
                  <div className={s.a} id={`a-${q.id}`}>
                    <span className={s.qn}>{q.tema}</span>
                    {respuestaDe(q, orden)}
                    <span className={s.nx}>
                      <button type="button" className={ui.lnk} onClick={() => elegir((k + 1) % LISTA.length, true)}>
                        Siguiente: {sig?.pregunta} →
                      </button>
                      <a href={waLink(MENSAJE_PREGUNTA)} target="_blank" rel="noopener">
                        ¿Otra duda? WhatsApp
                      </a>
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}
