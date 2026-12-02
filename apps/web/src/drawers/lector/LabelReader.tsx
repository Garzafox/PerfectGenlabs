/* The drawer's label reader: a thin view over ./visor, which picks the mode (live 3D tub, fetched with import() on the
   first open, or stills + flat 3× panels), holds the view state and places the still for the cross-fade. */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'
import type { Formato, ProductoId } from '#/data/productos'
import { imagenes, PRODUCTO } from '#/data/productos'
import { cx } from '#/lib/cx'
import { formatoBote } from '#/lib/formato'
import { tactil } from '#/lib/movimiento'
import { requerir } from '#/lib/requerir'
import type { Vista } from './lector'
import type { EstadoVisor, Visor } from './visor'
import { crearVisor } from './visor'
import s from './LabelReader.module.css'

const ORDEN_VISTAS: readonly Vista[] = ['frente', 'tabla', 'instr']

const VISTAS: Record<Vista, string> = { frente: 'Frente', tabla: 'Información nutrimental', instr: 'Instrucciones' }

/** Still for a view: the turntable's front frame, or the frames that face the nutrition table / instructions. */
const fija = (id: ProductoId, v: Vista, f: Formato) => (v === 'frente' ? imagenes.giro(id, 0, f, true) : imagenes.fija(id, v, f))

interface DatosChip {
  nogl: boolean
  zoomed: boolean
  hires: boolean
  vista: Vista | null
}

function textoChip({ nogl, zoomed, hires, vista }: DatosChip) {
  if (nogl) return zoomed ? 'Panel a 3× · desplaza para leer' : 'Imagen fija'
  if (hires) return 'Lectura en alta resolución'
  return vista ? VISTAS[vista] : 'Gira el bote'
}

function descripcionEscena(nogl: boolean, completo: string, v: Vista) {
  if (nogl) return `Bote de ${completo}: ${VISTAS[v].toLowerCase()}, imagen fija.`
  return `Bote de ${completo} en 3D. Arrastra para girarlo; flechas para girar, + y − para acercar.`
}

function PanelPlano({ id, vista, completo }: { id: ProductoId; vista: Vista; completo: string }) {
  const panel = vista === 'instr' ? 'instr' : 'tabla'
  return (
    <img
      src={imagenes.zoom(id, panel)}
      alt={`${completo}: panel de ${panel === 'tabla' ? 'información nutrimental' : 'instrucciones'} a 3×`}
      decoding="async"
    />
  )
}

function Pista({ nogl, touch }: { nogl: boolean; touch: boolean }) {
  if (nogl)
    return (
      <>
        Imágenes fijas del bote. <b>Acercar</b> abre el panel de la etiqueta a 3×; desplázalo para leerlo.
      </>
    )
  if (touch)
    return (
      <>
        <b>Desliza</b> para girar. <b>Doble toque</b> acerca justo ahí; pellizca para cambiar el aumento.
      </>
    )
  return (
    <>
      <b>Arrastra</b> para girar. <b>Doble clic</b> acerca justo ahí; con el bote acercado, la rueda cambia el aumento.
    </>
  )
}

function Controles({ visor, vista, zoomed }: { visor: Visor; vista: Vista | null; zoomed: boolean }) {
  return (
    <>
      <div className={s.views} role="group" aria-label="Panel de la etiqueta">
        {ORDEN_VISTAS.map((k) => (
          <button type="button" key={k} aria-pressed={k === vista} onClick={() => visor.snap(k)}>
            {VISTAS[k]}
          </button>
        ))}
      </div>
      <div className={s.zrow}>
        <button type="button" className={s.pm} aria-label="Alejar" onClick={() => visor.zoom('out')}>
          −
        </button>
        <button type="button" className={s.zt} aria-pressed={zoomed} onClick={() => visor.zoom('toggle')}>
          {zoomed ? 'Alejar' : 'Acercar'}
        </button>
        <button type="button" className={s.pm} aria-label="Acercar más" onClick={() => visor.zoom('in')}>
          +
        </button>
      </div>
    </>
  )
}

const vistaDelPoster = (nogl: boolean, vivo: boolean, v: Vista): Vista => (nogl || !vivo ? v : 'frente')

interface EscenarioProps {
  id: ProductoId
  estado: EstadoVisor
  refs: {
    stage: RefObject<HTMLDivElement | null>
    host: RefObject<HTMLDivElement | null>
    poster: RefObject<HTMLImageElement | null>
    flat: RefObject<HTMLDivElement | null>
  }
  formato: Formato
}

function Escenario({ id, estado, refs, formato }: EscenarioProps) {
  const { modo, vista, zoomed, hires, zoom, vivo } = estado
  const nogl = modo === 'nogl'
  const v = vista ?? 'frente'
  const p = PRODUCTO[id]
  return (
    <div className={s.frame}>
      <div
        ref={refs.stage}
        className={cx(s.stage, vivo && s.on, zoomed && s.zoomed)}
        tabIndex={0}
        role="img"
        aria-roledescription="bote 3D"
        aria-label={descripcionEscena(nogl, p.completo, v)}
      >
        <img ref={refs.poster} className={s.poster} src={fija(id, vistaDelPoster(nogl, vivo, v), formato)} alt="" decoding="async" />
        <div ref={refs.host} className={s.gl} />
        <div ref={refs.flat} className={s.flat}>
          {nogl && zoomed && <PanelPlano id={id} vista={v} completo={p.completo} />}
        </div>
        <p className={cx(s.chip, !nogl && hires && s.hi)} aria-hidden="true">
          {textoChip({ nogl, zoomed, hires, vista })}
        </p>
        <p className={s.zl} aria-hidden="true">
          {zoom.toFixed(1)}×
        </p>
        <p className={s.load}>Cargando 3D…</p>
      </div>
    </div>
  )
}

export function LabelReader({ id, abierto }: { id: ProductoId; abierto: boolean }) {
  const stage = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const poster = useRef<HTMLImageElement>(null)
  const flat = useRef<HTMLDivElement>(null)
  const [visor] = useState(() => crearVisor(id))
  const estado = useSyncExternalStore(visor.suscribir, visor.leer, visor.leer)
  /* this component only renders in the browser (the drawer content mounts on the first open) */
  const [formato] = useState<Formato>(formatoBote)
  const [touch] = useState(() => typeof window !== 'undefined' && tactil())

  /* first open: pick the mode, fetch and mount the 3D tub; unmount releases it */
  useEffect(() => {
    return visor.conectar({
      stage: requerir(stage.current),
      host: requerir(host.current),
      flat: requerir(flat.current),
      poster: requerir(poster.current),
    })
  }, [visor])

  /* every open (and every product change): front view, no zoom; pause the render loop while the drawer is closed */
  useEffect(() => {
    if (abierto) visor.abrir(id)
    else visor.cerrar()
  }, [visor, id, abierto])

  const nogl = estado.modo === 'nogl'
  return (
    <div className={cx(s.rd, nogl && s.nogl)}>
      <Escenario id={id} estado={estado} refs={{ stage, host, poster, flat }} formato={formato} />
      <Controles visor={visor} vista={estado.vista} zoomed={estado.zoomed} />
      <p className={s.hint}>
        <Pista nogl={nogl} touch={touch} />
      </p>
    </div>
  )
}
