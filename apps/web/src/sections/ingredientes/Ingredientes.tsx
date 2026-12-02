import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, RefObject } from 'react'
import { MiniTub } from '#/components/MiniTub'
import { Mu } from '#/components/Mu'
import { ProductName } from '#/components/ProductName'
import { GRUPOS, INGREDIENTES } from '#/data/glosario'
import type { Ingrediente, IngredienteId } from '#/data/glosario'
import type { Producto, ProductoId } from '#/data/productos'
import { requerir } from '#/lib/requerir'
import { SECCION } from '#/lib/secciones'
import { cx } from '#/lib/cx'
import { useOrden } from '#/state/orden'
import ui from '#/components/ui.module.css'
import s from './Ingredientes.module.css'

interface Cable {
  d: string
  x: number
  y: number
  /** Draw delay (ms): the chip → card wire first, then card → product wires one after another. */
  retraso: number
}

const PRIMERO = Object.keys(INGREDIENTES)[0] as IngredienteId
const ingredienteDe = (pid: ProductoId) => requerir((Object.keys(INGREDIENTES) as IngredienteId[]).find((k) => INGREDIENTES[k].en[pid]))

interface Trazo {
  x1: number
  y1: number
  xm: number
  x2: number
  y2: number
  retraso: number
}

function cable(box: DOMRect, t: Trazo): Cable {
  const [x1, x2, xm] = [t.x1 - box.left, t.x2 - box.left, t.xm - box.left]
  const [y1, y2] = [t.y1 - box.top, t.y2 - box.top]
  return { d: `M${x1.toFixed(1)} ${y1.toFixed(1)}H${xm.toFixed(1)}V${y2.toFixed(1)}H${x2.toFixed(1)}`, x: x2, y: y2, retraso: t.retraso }
}

function medirCables(m: HTMLElement, card: HTMLElement) {
  const box = m.getBoundingClientRect()
  if (!box.width) return null
  const col = (sel: string) => requerir(m.querySelector(sel), sel).getBoundingClientRect()
  const ci = col(`.${s.ci}`)
  const cc = col(`.${s.cc}`)
  const cp = col(`.${s.cp}`)
  const chip = m.querySelector(`.${s.chip}[aria-pressed="true"]`)?.getBoundingClientRect()
  const tiles = [...m.querySelectorAll(`.${s.pt}.${s.on}`)].map((t) => t.getBoundingClientRect())
  const rc = card.getBoundingClientRect()
  const lista: Cable[] = []
  if (chip) {
    const trazo = {
      x1: chip.right,
      y1: chip.top + chip.height / 2,
      xm: ci.right + (cc.left - ci.right) * 0.5,
      x2: rc.left,
      y2: rc.top + 44,
    }
    lista.push(cable(box, { ...trazo, retraso: 0 }))
  }
  tiles.forEach((rb, n) => {
    const off = n - (tiles.length - 1) / 2
    const trazo = {
      x1: rc.right,
      y1: rc.top + 44 + n * 16,
      xm: cc.right + (cp.left - cc.right) * 0.5 + off * 14,
      x2: rb.left,
      y2: rb.top + rb.height / 2,
    }
    lista.push(cable(box, { ...trazo, retraso: 260 + n * 90 }))
  })
  return { box: `0 0 ${box.width.toFixed(1)} ${box.height.toFixed(1)}`, lista }
}

function useCables(mapa: RefObject<HTMLDivElement | null>, tarjeta: RefObject<HTMLElement | null>, deps: readonly unknown[]) {
  const [cables, setCables] = useState<{ box: string; lista: Cable[] }>({ box: '0 0 0 0', lista: [] })

  const trazar = useCallback(() => {
    const m = mapa.current
    const card = tarjeta.current
    if (!m || !card) return
    const medido = medirCables(m, card)
    if (medido) setCables(medido)
  }, [mapa, tarjeta])

  useLayoutEffect(trazar, [trazar, ...deps])
  /* chips can re-flow when the card's text changes height (and fonts load late): keep the wires attached */
  useLayoutEffect(() => {
    const m = mapa.current
    if (!m) return
    const ro = new ResizeObserver(() => trazar())
    ro.observe(m)
    void document.fonts?.ready.then(trazar)
    return () => ro.disconnect()
  }, [mapa, trazar])

  return cables
}

function Cables({ giro, cables }: { giro: number; cables: { box: string; lista: Cable[] } }) {
  return (
    <svg className={cx(s.wires, giro > 0 && s.anim)} viewBox={cables.box} aria-hidden="true" key={giro}>
      {cables.lista.map((c, i) => (
        <g key={i}>
          <path className={s.line} d={c.d} pathLength={1} style={{ '--ld': `${c.retraso}ms` } as CSSProperties} />
          <rect
            className={s.cap}
            x={(c.x - 7).toFixed(1)}
            y={(c.y - 6).toFixed(1)}
            width={12}
            height={12}
            style={{ '--cd': `${c.retraso + 450}ms` } as CSSProperties}
          />
        </g>
      ))}
    </svg>
  )
}

interface ColumnaIngredientesProps {
  actual: IngredienteId
  filtro: ProductoId | null
  elegir: (id: IngredienteId) => void
}

function ColumnaIngredientes({ actual, filtro, elegir }: ColumnaIngredientesProps) {
  return (
    <div className={cx(s.col, s.ci)}>
      <p className={s.ch}>
        Ingrediente <small>toca uno</small>
      </p>
      <div>
        {GRUPOS.map((g) => (
          <div className={s.grp} key={g.titulo}>
            <p className={s.grpH}>{g.titulo}</p>
            <ul>
              {g.ids.map((id) => (
                <li key={id}>
                  <button
                    type="button"
                    className={cx(s.chip, filtro && INGREDIENTES[id].en[filtro] && s.in)}
                    aria-pressed={id === actual}
                    onClick={() => elegir(id)}
                  >
                    {INGREDIENTES[id].nombre}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}

interface ColumnaTarjetaProps {
  it: Ingrediente
  giro: number
  tarjeta: RefObject<HTMLElement | null>
  filas: ReadonlyArray<{ p: Producto; en: readonly [cantidad: string, lugar: string] }>
}

function ColumnaTarjeta({ it, giro, tarjeta, filas }: ColumnaTarjetaProps) {
  return (
    <div className={cx(s.col, s.cc)}>
      <p className={s.ch}>
        Qué es <small>y cuánto trae</small>
      </p>
      {/* the card is keyed to replay its wipe, so the announcement lives outside it */}
      <p className="sr-only" aria-live="polite">
        {giro > 0 ? `${it.nombre}. ${it.definicion}` : ''}
      </p>
      <article className={cx(s.card, giro > 0 && s.enter)} ref={tarjeta} key={`c${giro}`}>
        <div className={s.cardIn}>
          <p className={s.k}>{it.clase}</p>
          <h3 className={s.n}>{it.nombre}</h3>
          <p className={s.f}>{it.forma}</p>
          <p className={s.q}>{it.definicion}</p>
          <table className={s.t}>
            <thead>
              <tr>
                <th scope="col">Producto</th>
                <th scope="col">Cantidad</th>
                <th scope="col">Lugar en la lista</th>
              </tr>
            </thead>
            <tbody>
              {filas.map(({ p, en }) => (
                <tr key={p.id}>
                  <td>{p.completo}</td>
                  <td>
                    <Mu>{en[0]}</Mu>
                  </td>
                  <td>{en[1]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  )
}

interface ColumnaProductosProps {
  orden: readonly Producto[]
  it: Ingrediente
  filtro: ProductoId | null
  filtrar: (pid: ProductoId) => void
}

function ColumnaProductos({ orden, it, filtro, filtrar }: ColumnaProductosProps) {
  return (
    <div className={cx(s.col, s.cp)}>
      <p className={s.ch}>
        Dónde está <small>producto</small>
      </p>
      <ul className={s.tiles} aria-label="Filtrar ingredientes por producto">
        {orden.map((p) => (
          <li key={p.id}>
            <button type="button" className={cx(s.pt, it.en[p.id] && s.on)} aria-pressed={filtro === p.id} onClick={() => filtrar(p.id)}>
              {/* named by its visible text (name and flavour, spaced so they read as two words), so voice
                  control can say what it sees */}
              <MiniTub id={p.id} className={s.img} />
              <ProductName p={p} className={s.name} /> <small>{p.sabor}</small>
              <span className="sr-only">: ver solo sus ingredientes</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Lo que hay dentro (desktop only): ingredient chips → leopard-framed definition card → the products that contain it. */
export function Ingredientes() {
  const orden = useOrden()
  const [actual, setActual] = useState<IngredienteId>(PRIMERO)
  const [filtro, setFiltro] = useState<ProductoId | null>(null)
  /** Increments on every user change: replays the card wipe and the wire drawing. 0 = first render (no animation). */
  const [giro, setGiro] = useState(0)
  const mapa = useRef<HTMLDivElement>(null)
  const tarjeta = useRef<HTMLElement>(null)
  const it = INGREDIENTES[actual]
  const cables = useCables(mapa, tarjeta, [actual, filtro, orden])

  const elegir = (id: IngredienteId) => {
    setActual(id)
    setGiro((g) => g + 1)
  }
  const filtrar = (pid: ProductoId) => {
    const f = filtro === pid ? null : pid
    setFiltro(f)
    if (f && !INGREDIENTES[actual].en[f]) elegir(ingredienteDe(f))
  }

  const filas = orden.flatMap((p) => {
    const en = it.en[p.id]
    return en ? [{ p, en }] : []
  })
  return (
    <section className={cx(ui.sec, ui.desk, s.gx)} id={SECCION.ingredientes} aria-labelledby="h-gx">
      <div className={cx('wrap', ui.secIn, s.inner)}>
        <div className={s.head}>
          <div>
            <p className={s.kick}>Glosario de ingredientes</p>
            <h2 className={s.disp} id="h-gx">
              Lo que hay dentro<span className={s.yel}>.</span>
            </h2>
          </div>
          <p>
            Toca un ingrediente: te decimos qué es, de qué fuente viene y cuánto trae cada bote. El orden en la lista de ingredientes va de
            mayor a menor cantidad.
          </p>
        </div>
        <div className={cx(s.map, s.sel, filtro && s.pf)} ref={mapa}>
          <Cables giro={giro} cables={cables} />
          <ColumnaIngredientes actual={actual} filtro={filtro} elegir={elegir} />
          <ColumnaTarjeta it={it} giro={giro} tarjeta={tarjeta} filas={filas} />
          <ColumnaProductos orden={orden} it={it} filtro={filtro} filtrar={filtrar} />
        </div>
      </div>
    </section>
  )
}
