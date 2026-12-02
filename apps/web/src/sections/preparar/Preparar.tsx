import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import { ProductName } from '#/components/ProductName'
import type { Producto, ProductoId } from '#/data/productos'
import { notaPreparar, PRODUCTO } from '#/data/productos'
import { requerir } from '#/lib/requerir'
import { SECCION } from '#/lib/secciones'
import { cx } from '#/lib/cx'
import { menosMovimiento } from '#/lib/movimiento'
import { useOrden } from '#/state/orden'
import ui from '#/components/ui.module.css'
import { Anillo, Scoop, Vaso } from './Ilustraciones'
import s from './Preparar.module.css'

const FLECHAS: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

type Reloj = { estado: 'listo' } | { estado: 'corriendo'; inicio: number } | { estado: 'fin' }

function useTemporizador() {
  const [reloj, setReloj] = useState<Reloj>({ estado: 'listo' })
  const [restante, setRestante] = useState(30)

  useEffect(() => {
    if (reloj.estado !== 'corriendo') return
    const t = window.setInterval(() => {
      const r = Math.max(0, 30 - Math.floor((Date.now() - reloj.inicio) / 1000))
      setRestante(r)
      if (r === 0) setReloj({ estado: 'fin' })
    }, 250)
    return () => window.clearInterval(t)
  }, [reloj])

  const reiniciar = () => {
    setReloj({ estado: 'listo' })
    setRestante(30)
  }
  const alternar = () => {
    if (reloj.estado === 'corriendo') return reiniciar()
    setRestante(30)
    setReloj({ estado: 'corriendo', inicio: Date.now() })
  }
  return { reloj, restante, alternar, reiniciar }
}

interface SelectorProps {
  orden: readonly Producto[]
  id: ProductoId
  k: number
  elegir: (id: ProductoId) => void
}

function Selector({ orden, id, k, elegir }: SelectorProps) {
  const botones = useRef<Partial<Record<ProductoId, HTMLButtonElement | null>>>({})
  const pos: CSSProperties = { '--c4': k, '--c2': k % 2, '--r2': Math.floor(k / 2) }
  const tecla = (e: KeyboardEvent) => {
    const d = FLECHAS[e.key]
    if (!d) return
    e.preventDefault()
    e.stopPropagation()
    const q = requerir(orden[(k + d + orden.length) % orden.length]).id
    elegir(q)
    botones.current[q]?.focus()
  }
  return (
    <div className={s.sx} role="radiogroup" aria-label="Elige el producto" onKeyDown={tecla}>
      <span className={s.ind} style={pos} aria-hidden="true" />
      {orden.map((q) => (
        <button
          key={q.id}
          ref={(el) => {
            botones.current[q.id] = el
          }}
          type="button"
          className={s.opt}
          role="radio"
          aria-checked={q.id === id}
          tabIndex={q.id === id ? 0 : -1}
          onClick={() => elegir(q.id)}
        >
          <ProductName p={q} className={s.name} />
          <span className={s.meta}>
            {q.sabor} · {q.contenidoNetoG} g
          </span>
        </button>
      ))}
    </div>
  )
}

interface PasosProps {
  p: Producto
  cambio: number
  restante: number
  reloj: Reloj
  alternar: () => void
}

function Pasos({ p, cambio, restante, reloj, alternar }: PasosProps) {
  const anim = cambio > 0
  return (
    <ol className={s.steps}>
      <li className={cx(s.step, anim && s.swap)} key={`1${cambio}`}>
        <span className={s.n}>
          Paso <b>1</b> · mide
        </span>
        <span className={s.big}>
          {p.porcionG}
          <small>g</small>
        </span>
        <span className={s.ill}>
          <Scoop g={p.porcionG} />
        </span>
        <p>
          <b>Un scoop</b> de {p.completo}: {p.porcionG} g de polvo.
        </p>
      </li>
      <li className={cx(s.step, anim && s.swap)} key={`2${cambio}`}>
        <span className={s.n}>
          Paso <b>2</b> · agrega
        </span>
        <span className={s.big}>
          {p.aguaMl}
          <small>ml</small>
        </span>
        <span className={s.ill}>
          <Vaso ml={p.aguaMl} />
        </span>
        <p>
          <b>
            {p.aguaMl} ml ({p.aguaOz})
          </b>{' '}
          de agua fría o la bebida de tu preferencia.
        </p>
      </li>
      <li className={cx(s.step, anim && s.swap)} key={`3${cambio}`}>
        <span className={s.n}>
          Paso <b>3</b> · agita
        </span>
        <span className={s.big}>
          30<small>s</small>
        </span>
        <span className={s.ill}>
          <Anillo restante={restante} animar={reloj.estado === 'corriendo' && !menosMovimientoSeguro()} />
        </span>
        <p>
          <b>Agita 30 segundos</b> con el shaker bien cerrado.
        </p>
        <span className={s.timer}>
          <button type="button" className={s.go} onClick={alternar}>
            {reloj.estado === 'corriendo' ? 'Detener' : reloj.estado === 'fin' ? 'Listo · otra vez' : 'Contar 30 s'}
          </button>
        </span>
      </li>
    </ol>
  )
}

/** Cómo prepararlo: the sliding segmented control picks a product; three steps (scoop, water, shake) with a 30 s timer. */
export function Preparar() {
  const orden = useOrden()
  const [id, setId] = useState<ProductoId>(requerir(orden[0]).id)
  const [cambio, setCambio] = useState(0)
  const { reloj, restante, alternar, reiniciar } = useTemporizador()
  const p = PRODUCTO[id]
  const nota = notaPreparar(p)
  const k = orden.findIndex((q) => q.id === id)

  const elegir = (nuevo: ProductoId) => {
    setId(nuevo)
    setCambio((c) => c + 1)
    reiniciar()
  }

  return (
    <section className={cx(ui.sec, ui.paper, s.prep)} id={SECCION.preparar} aria-labelledby="h-prep">
      <div className={cx('wrap', ui.secIn)}>
        <p className={ui.eyebrow}>Cómo prepararlo</p>
        <h2 className={cx(ui.hd, s.title)} id="h-prep">
          Un scoop, agua fría, 30 segundos.
        </h2>
        <Selector orden={orden} id={id} k={k} elegir={elegir} />
        <Pasos p={p} cambio={cambio} restante={restante} reloj={reloj} alternar={alternar} />
        <div className={s.notes}>
          <div className={cx(s.note, nota.aviso && s.warn)}>
            <b>{nota.titulo}</b>
            {nota.texto}
          </div>
          <div className={s.note}>
            <b>Guárdalo</b>Manténgase en un lugar fresco y seco, con la tapa bien cerrada. No se deje al alcance de los niños.
          </div>
        </div>
        <p className={s.modo}>
          <b>Modo de empleo ({p.completo}):</b> {p.modoEmpleo}
          {/* the note the advertencia displaced above */}
          {nota.aviso ? ' ' + p.nota : ''}
        </p>
      </div>
    </section>
  )
}

/** Reduced motion is only known in the browser; the ring transition only runs after a click, so this is never read on the server. */
const menosMovimientoSeguro = () => typeof window !== 'undefined' && menosMovimiento()
