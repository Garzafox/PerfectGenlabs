import { useRef, useState } from 'react'
import type { KeyboardEvent, MutableRefObject } from 'react'
import { MiniTub } from '#/components/MiniTub'
import { Mu } from '#/components/Mu'
import { ProductName } from '#/components/ProductName'
import { DATOS, unidad, valorCorto } from '#/data/tablero'
import type { Dato, Valor } from '#/data/tablero'
import type { Producto, ProductoId } from '#/data/productos'
import { sublinea } from '#/data/productos'
import { cx } from '#/lib/cx'
import { requerir } from '#/lib/requerir'
import { useOrden } from '#/state/orden'
import { useCajon } from '#/state/cajon'
import ui from '#/components/ui.module.css'
import { ValorCelda } from './Valor'
import s from './Board.module.css'

const MOVIMIENTO: Readonly<Record<string, readonly [number, number]>> = {
  ArrowRight: [0, 1],
  ArrowLeft: [0, -1],
  ArrowDown: [1, 0],
  ArrowUp: [-1, 0],
}

interface Pos {
  r: number
  c: number
}

function Lectura({ x }: { x: Valor }) {
  if (x.tipo === 'si')
    return (
      <>
        Sí<small>{x.d}</small>
      </>
    )
  if (x.tipo === 'txt')
    return (
      <>
        {x.t}
        {x.u && (
          <small>
            <Mu>{x.u}</Mu>
          </small>
        )}
      </>
    )
  return (
    <>
      {x.v}
      <small>{unidad(x)}</small>
    </>
  )
}

interface Acciones {
  setVista: (v: Pos) => void
  enfocar: (r: number, c: number) => void
  tecla: (e: KeyboardEvent<HTMLElement>, r: number, c: number) => void
}

interface CeldaProps {
  q: Producto
  d: Dato
  r: number
  ci: number
  vista: Pos
  pin: Pos
  celdas: MutableRefObject<Array<HTMLDivElement | null>>
  acciones: Acciones
}

function Celda({ q, d, r, ci, vista, pin, celdas, acciones }: CeldaProps) {
  const { setVista, enfocar, tecla } = acciones
  const v = d.valor(q)
  const sel = r === pin.r && ci === pin.c
  return (
    <div
      ref={(el) => {
        celdas.current[r * DATOS.length + ci] = el
      }}
      className={cx(
        s.cell,
        v.tipo === 'si' && s.lit,
        (r === vista.r || ci === vista.c) && s.x,
        r === vista.r && ci === vista.c && s.hot,
        sel && s.sel,
      )}
      role="gridcell"
      tabIndex={sel ? 0 : -1}
      style={{ '--bx': `${-ci * 41}px`, '--by': `${-r * 37}px` }}
      onMouseOver={() => setVista({ r, c: ci })}
      onClick={() => enfocar(r, ci)}
      onFocus={() => (r !== pin.r || ci !== pin.c) && enfocar(r, ci)}
      onKeyDown={(e) => tecla(e, r, ci)}
    >
      <ValorCelda x={v} s={s} />
      {/* named by its visible value; the product and fact follow for screen readers */}
      <span className="sr-only">
        , {q.completo}, {d.titulo}
      </span>
    </div>
  )
}

interface PanelLecturaProps {
  orden: readonly Producto[]
  vista: Pos
  p: Producto
  col: Dato
  x: Valor
  abrirEtiqueta: (id: ProductoId, el: HTMLElement) => void
}

function PanelLectura({ orden, vista, p, col, x, abrirEtiqueta }: PanelLecturaProps) {
  return (
    <aside className={s.ro} id="tablero-lectura">
      <div className={s.roTag}>
        <span>Lectura</span>
        <span>
          {vista.r + 1}·{vista.c + 1}
        </span>
      </div>
      <div>
        <p className={s.roCol}>{col.titulo}</p>
        <p className={s.roDef}>{col.definicion}</p>
      </div>
      <div className={s.roCard} key={`${vista.r}-${vista.c}`}>
        <ProductName p={p} className={s.roName} />
        <p className={s.roVal}>
          <Lectura x={x} />
        </p>
        <p className={s.roSrc}>
          <b>En la etiqueta</b>
          <Mu>{x.fuente}</Mu>
        </p>
      </div>
      <ul className={s.roAll} aria-label={`${col.titulo} en los cuatro productos`}>
        {orden.map((q) => (
          <li key={q.id} className={cx(q.id === p.id && s.on)}>
            <span>{q.completo}</span>
            <b>
              <Mu>{valorCorto(col.valor(q))}</Mu>
            </b>
          </li>
        ))}
      </ul>
      <div className={s.roFoot}>
        <button type="button" className={ui.lnk} onClick={(e) => abrirEtiqueta(p.id, e.currentTarget)}>
          Ver etiqueta completa →
        </button>
        <p className={s.hint}>
          <kbd>Flechas</kbd> para moverte · <kbd>Enter</kbd> abre la etiqueta
        </p>
      </div>
    </aside>
  )
}

/** Desktop board (≥ 1180 px): products as rows (page order), facts as columns; hover or arrow keys drive the read-out panel. */
export function Board() {
  const orden = useOrden()
  const { abrirEtiqueta } = useCajon()
  const [vista, setVista] = useState<Pos>({ r: 0, c: 0 })
  const [pin, setPin] = useState<Pos>({ r: 0, c: 0 })
  /** Moving to another column announces what that fact means; the cell itself is named by its value, product and fact. */
  const [anuncio, setAnuncio] = useState('')
  const celdas = useRef<Array<HTMLDivElement | null>>([])
  const C = DATOS.length

  const enfocar = (r: number, c: number) => {
    r = Math.max(0, Math.min(orden.length - 1, r))
    c = Math.max(0, Math.min(C - 1, c))
    const dato = DATOS[c]
    if (dato && c !== pin.c) setAnuncio(`${dato.titulo}: ${dato.definicion}`)
    setPin({ r, c })
    setVista({ r, c })
    celdas.current[r * C + c]?.focus({ preventScroll: true })
  }
  const tecla = (e: KeyboardEvent<HTMLElement>, r: number, c: number) => {
    const mv = MOVIMIENTO[e.key]
    const stop = () => {
      e.preventDefault()
      e.stopPropagation()
    }
    const fila = orden[r]
    if (mv) {
      stop()
      enfocar(r + mv[0], c + mv[1])
    } else if (e.key === 'Home') {
      stop()
      enfocar(e.ctrlKey ? 0 : r, 0)
    } else if (e.key === 'End') {
      stop()
      enfocar(e.ctrlKey ? orden.length - 1 : r, C - 1)
    } else if ((e.key === 'Enter' || e.key === ' ') && fila) {
      stop()
      abrirEtiqueta(fila.id, e.currentTarget)
    }
  }

  const acciones = { setVista, enfocar, tecla }
  const p = requerir(orden[vista.r])
  const col = requerir(DATOS[vista.c])
  const x = col.valor(p)

  return (
    <div className={s.sb}>
      <div className={s.bar}>
        <span>
          <span className={s.dot} aria-hidden="true" />
          {orden.length} productos × {C} datos
        </span>
        <span>
          Fila: <b>{p.completo}</b> · Columna: <b>{col.titulo}</b>
        </span>
      </div>
      <div className={s.body}>
        <div
          className={s.grid}
          role="grid"
          aria-label="Tablero de datos de etiqueta: productos por fila, datos por columna"
          aria-describedby="tablero-lectura"
          onMouseLeave={() => setVista(pin)}
        >
          <div role="row">
            <div className={s.corner} role="columnheader">
              <span>Dato →</span>
              <span>Producto ↓</span>
            </div>
            {DATOS.map((d, ci) => (
              <div key={d.titulo} className={s.hc} role="columnheader">
                <button
                  type="button"
                  className={cx(s.ch, ci === vista.c && s.x)}
                  tabIndex={-1}
                  onMouseOver={() => setVista({ r: pin.r, c: ci })}
                  onClick={() => enfocar(pin.r, ci)}
                >
                  {d.titulo}
                  <small>{d.sub}</small>
                </button>
              </div>
            ))}
          </div>
          {orden.map((q, r) => (
            <div role="row" key={q.id}>
              <div className={s.hc} role="rowheader">
                <button
                  type="button"
                  className={cx(s.rh, r === vista.r && s.x)}
                  tabIndex={-1}
                  aria-describedby="tablero-abre"
                  onMouseOver={() => setVista({ r, c: pin.c })}
                  onClick={(e) => abrirEtiqueta(q.id, e.currentTarget)}
                >
                  <MiniTub id={q.id} className={s.mt} />
                  <span>
                    <ProductName p={q} className={s.name} />
                    <span className={s.ps}>{sublinea(q)}</span>
                  </span>
                </button>
              </div>
              {DATOS.map((d, ci) => (
                <Celda key={d.titulo} q={q} d={d} r={r} ci={ci} vista={vista} pin={pin} celdas={celdas} acciones={acciones} />
              ))}
            </div>
          ))}
        </div>
        <span id="tablero-abre" hidden>
          Abre la etiqueta completa
        </span>
        {/* the read-out below follows the mouse too, so it is not a live region */}
        <p className="sr-only" aria-live="polite">
          {anuncio}
        </p>
        <PanelLectura orden={orden} vista={vista} p={p} col={col} x={x} abrirEtiqueta={abrirEtiqueta} />
      </div>
    </div>
  )
}
