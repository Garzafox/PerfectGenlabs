import { SECCION } from '#/lib/secciones'
import { cx } from '#/lib/cx'
import ui from '#/components/ui.module.css'
import { Board } from './Board'
import { PhoneTable } from './PhoneTable'
import s from './Tablero.module.css'

/** Tablero: the eight label facts of the four tubs. Desktop board with a read-out panel; a real <table> below 1180 px. */
export function Tablero() {
  return (
    <section className={cx(ui.sec, s.tab)} id={SECCION.tablero} aria-labelledby="h-tab">
      <div className={cx('wrap', ui.secIn)}>
        <div className={s.head}>
          <div>
            <p className={ui.eyebrow}>Tablero · datos de la etiqueta</p>
            <h2 className={cx(ui.hd, s.title)} id="h-tab">
              Cuatro botes. <em>Ocho datos.</em>
            </h2>
          </div>
          <p>
            Lo que dice cada etiqueta, en una sola tabla. Pasa el cursor o usa las flechas: el panel explica qué significa cada dato
            y cómo aparece impreso en el bote.
          </p>
        </div>
        <Board />
        <PhoneTable />
      </div>
    </section>
  )
}
