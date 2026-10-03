import { useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { MENSAJE_PREGUNTA, waLink } from '#/data/negocio'
import { PREGUNTAS, respuestaDe } from '#/data/preguntas'
import { SECCION } from '#/lib/secciones'
import { cx } from '#/lib/cx'
import { useOrden } from '#/state/orden'
import ui from '#/components/ui.module.css'
import s from './PreguntasMovil.module.css'

const LISTA = PREGUNTAS.filter((q) => q.solo !== 'escritorio')

/** Preguntas (tablet/phone): question list + answer panel, nothing opens or closes. Tablets show every answer as a card. */
export function PreguntasMovil() {
  const orden = useOrden()
  const [sel, setSel] = useState(0)
  const tabs = useRef<Array<HTMLButtonElement | null>>([])
  const elegir = (k: number, foco = false) => {
    setSel(k)
    if (foco) tabs.current[k]?.focus()
  }
  const tecla = (e: KeyboardEvent) => {
    const d = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[e.key]
    const k = tabs.current.indexOf(document.activeElement as HTMLButtonElement)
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
          <ul className={s.qa} role="tablist" aria-labelledby="h-faq" aria-orientation="vertical" onKeyDown={tecla}>
            {LISTA.map((q, k) => {
              const sig = LISTA[(k + 1) % LISTA.length]
              return (
                <li className={cx(s.item, k === sel && s.on)} role="presentation" key={q.id}>
                  <button
                    ref={(el) => {
                      tabs.current[k] = el
                    }}
                    type="button"
                    className={s.q}
                    role="tab"
                    id={`q-${q.id}`}
                    aria-controls={`a-${q.id}`}
                    aria-selected={k === sel}
                    tabIndex={k === sel ? 0 : -1}
                    onClick={() => elegir(k)}
                  >
                    {q.pregunta}
                  </button>
                  <div className={s.a} id={`a-${q.id}`} role="tabpanel" aria-labelledby={`q-${q.id}`}>
                    <span className={s.qn}>{q.tema}</span>
                    {respuestaDe(q, orden)}
                    <span className={s.nx}>
                      <button type="button" className={ui.lnk} onClick={() => elegir((k + 1) % LISTA.length, true)}>
                        Siguiente: {sig.pregunta} →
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
