import { useState } from 'react'
import type { ReactNode } from 'react'
import { EJEMPLO, TERMINOS } from '#/data/etiqueta'
import type { Termino, TerminoId } from '#/data/etiqueta'
import { LEYENDA } from '#/data/negocio'
import { kjKcal, PRECAUCION } from '#/data/productos'
import { SECCION } from '#/lib/secciones'
import { cx } from '#/lib/cx'
import { requerir } from '#/lib/requerir'
import ui from '#/components/ui.module.css'
import s from './Etiqueta.module.css'

const p = EJEMPLO
const [kj, kcal] = kjKcal(p.contenidoEnergetico.porcion)
const [kj100, kcal100] = kjKcal(p.contenidoEnergetico.cien)
/* The guide's sample label keeps the prototype's compact block: the weight note is covered by "Contenido neto",
   and the carbohydrate row carries the label's full wording. */
const PRECAUCIONES_GUIA = [PRECAUCION.ninos, PRECAUCION.susceptible, PRECAUCION.guardar, PRECAUCION.alergenos].join(' ')
const NOMBRE_EN_ETIQUETA: Record<string, string> = { Carbohidratos: 'Carbohidratos (hidratos de carbono)' }

/** "Potasio (cloruro de potasio)" → name + the source compound in italics */
function nombreFila(nombre: string) {
  const m = nombre.match(/^(.*?) (\((?:cloruro|citrato) .*\))$/)
  return m ? (
    <>
      {m[1]} <i>{m[2]}</i>
    </>
  ) : (
    nombre
  )
}

/** A label line that explains itself on hover, focus, click, Enter or Space. Its accessible name is the line's own text
    (an aria-label would hide it from screen readers); what it does is the shared description under the label. */
function Ann({
  id,
  actual,
  elegir,
  className,
  children,
}: {
  id: TerminoId
  actual: TerminoId
  elegir: (id: TerminoId, conMouse?: boolean) => void
  className: string | undefined
  children: ReactNode
}) {
  const term = requerir(TERMINOS.find((x) => x.id === id))
  return (
    <div
      className={cx(className, s.ann, actual === id && s.on)}
      data-tag={term.etiqueta}
      tabIndex={0}
      role="button"
      aria-pressed={actual === id}
      aria-describedby="lx-ayuda"
      onMouseEnter={() => elegir(id, true)}
      onFocus={() => elegir(id)}
      onClick={() => elegir(id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          elegir(id)
        }
      }}
    >
      {children}
    </div>
  )
}

function Explicacion({ t, giro }: { t: Termino; giro: number }) {
  return (
    <div className={s.ex}>
      <p className={s.exK}>En la etiqueta</p>
      {/* keyed so the slide-in replays on every change (not on the first render) */}
      <h3 key={`t${giro}`} className={cx(giro > 0 && s.flip)}>
        {t.titulo}
      </h3>
      <p key={`h${giro}`} className={cx(s.here, giro > 0 && s.flip)}>
        <span>Aquí dice</span>
        <b>{t.dice}</b>
      </p>
      <p key={`p${giro}`} className={cx(s.p, giro > 0 && s.flip)}>
        {t.explicacion}
      </p>
    </div>
  )
}

/** Cómo leer la etiqueta (desktop only): the Electrolitos label with callouts, the term chips and the explanation card. */
export function Etiqueta() {
  const [actual, setActual] = useState<TerminoId>('porcion')
  const [giro, setGiro] = useState(0)
  /** What screen readers hear: set by focus, click and keys, never by the mouse passing over a line. */
  const [anuncio, setAnuncio] = useState('')
  const t = TERMINOS.find((x) => x.id === actual) ?? requerir(TERMINOS[0])
  const elegir = (id: TerminoId, conMouse = false) => {
    if (!conMouse) {
      const x = requerir(TERMINOS.find((y) => y.id === id))
      setAnuncio(`${x.titulo}. ${x.explicacion}`)
    }
    if (id === actual) return
    setActual(id)
    setGiro((g) => g + 1)
  }

  const filas = p.tabla.filas.slice(1)
  return (
    <section className={cx(ui.sec, ui.desk, s.lx)} id={SECCION.etiqueta} aria-labelledby="h-lx">
      <div className={cx('wrap', s.inner)}>
        <div className={s.lab}>
          <div className={s.xl} role="group" aria-label={`Etiqueta de ${p.nombre} sabor ${p.sabor}, con explicación por línea`}>
            <Ann actual={actual} elegir={elegir} id="den" className={s.den}>
              <span>{p.denominacion}</span>
              <span>{p.sabor}</span>
            </Ann>
            <Ann actual={actual} elegir={elegir} id="neto" className={s.den}>
              <span>Cont. net {p.contenidoNeto}</span>
              <span>{p.porciones} porciones</span>
            </Ann>
            <div className={s.h}>
              <h3>Información nutrimental</h3>
              <span className={s.of}>{p.nombre}</span>
            </div>
            <Ann actual={actual} elegir={elegir} id="porcion" className={s.serv}>
              <b>Tamaño de porción</b>
              <span>{p.porcionG} g (1 scoop)</span>
            </Ann>
            <Ann actual={actual} elegir={elegir} id="porciones" className={s.serv}>
              <b>Porciones por envase</b>
              <span>{p.porciones}</span>
            </Ann>
            <div>
              <Ann actual={actual} elegir={elegir} id="cols" className={cx(s.row, s.rh)}>
                <span>Contenido</span>
                <span>Por porción</span>
                <span>Por 100 g</span>
              </Ann>
              <Ann actual={actual} elegir={elegir} id="kcal" className={s.row}>
                <span className={s.kc}>Contenido energético</span>
                <span className={s.pp}>
                  {kj}
                  <br />
                  {kcal}
                </span>
                <span>
                  {kj100}
                  <br />
                  {kcal100}
                </span>
              </Ann>
              {filas.map(([nombre, porcion, cien], i) => (
                <div key={nombre} className={cx(s.row, i === filas.length - 1 && s.end)}>
                  <span>{nombreFila(NOMBRE_EN_ETIQUETA[nombre] ?? nombre)}</span>
                  <span className={s.pp}>{porcion}</span>
                  <span className={cx(cien === '—' && s.na)}>{cien}</span>
                </div>
              ))}
            </div>
            <Ann actual={actual} elegir={elegir} id="ingr" className={s.blk}>
              <b>INGREDIENTES:</b> {p.ingredientes}
            </Ann>
            <Ann actual={actual} elegir={elegir} id="prec" className={s.blk}>
              {PRECAUCIONES_GUIA}
            </Ann>
            <Ann actual={actual} elegir={elegir} id="ley" className={s.ley}>
              {LEYENDA}
            </Ann>
            <Ann actual={actual} elegir={elegir} id="lote" className={s.lote}>
              <span>Lote: impreso en el envase</span>
              <span>Caducidad: impresa en el envase</span>
            </Ann>
          </div>
          <p id="lx-ayuda" className="sr-only">
            Explica esta línea de la etiqueta
          </p>
        </div>
        <div className={s.side}>
          <div>
            <p className={s.kick}>Guía de etiqueta</p>
            <h2 id="h-lx">Cómo leer la etiqueta</h2>
          </div>
          <p className={s.intro}>
            Esta es la etiqueta de {p.nombre}. Pasa el cursor o toca cada línea: lo que significa aplica a la etiqueta de cualquier
            suplemento alimenticio.
          </p>
          <div className={s.terms} role="group" aria-label="Partes de la etiqueta">
            {TERMINOS.map((x) => (
              <button key={x.id} type="button" aria-pressed={x.id === actual} onClick={() => elegir(x.id)}>
                {x.titulo}
              </button>
            ))}
          </div>
          <p className="sr-only" aria-live="polite">
            {anuncio}
          </p>
          <Explicacion t={t} giro={giro} />
        </div>
      </div>
    </section>
  )
}
