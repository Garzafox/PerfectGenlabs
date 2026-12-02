/* The drawer's label reader: a thin view over ./visor, which picks the mode (live 3D tub, fetched with import() on the
   first open, or stills + flat 3× panels), holds the view state and places the still for the cross-fade. */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Formato, ProductoId } from '#/data/productos'
import { imagenes, PRODUCTO } from '#/data/productos'
import { cx } from '#/lib/cx'
import { formatoBote } from '#/lib/formato'
import { tactil } from '#/lib/movimiento'
import { requerir } from '#/lib/requerir'
import type { Vista } from './lector'
import { crearVisor } from './visor'
import s from './LabelReader.module.css'

const VISTAS: Record<Vista, string> = { frente: 'Frente', tabla: 'Información nutrimental', instr: 'Instrucciones' }
const ORDEN_VISTAS: readonly Vista[] = ['frente', 'tabla', 'instr']

/** Still for a view: the turntable's front frame, or the frames that face the nutrition table / instructions. */
const fija = (id: ProductoId, v: Vista, f: Formato) => (v === 'frente' ? imagenes.giro(id, 0, f, true) : imagenes.fija(id, v, f))

export function LabelReader({ id, abierto }: { id: ProductoId; abierto: boolean }) {
  const stage = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const poster = useRef<HTMLImageElement>(null)
  const flat = useRef<HTMLDivElement>(null)
  const [visor] = useState(() => crearVisor(id))
  const { modo, vista, zoomed, hires, zoom, vivo } = useSyncExternalStore(visor.suscribir, visor.leer, visor.leer)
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

  const nogl = modo === 'nogl'
  const v = vista ?? 'frente'
  const panel = v === 'instr' ? 'instr' : 'tabla'

  const p = PRODUCTO[id]
  const chip = nogl
    ? zoomed
      ? 'Panel a 3× · desplaza para leer'
      : 'Imagen fija'
    : hires
      ? 'Lectura en alta resolución'
      : vista
        ? VISTAS[vista]
        : 'Gira el bote'
  return (
    <div className={cx(s.rd, nogl && s.nogl)}>
      <div className={s.frame}>
        <div
          ref={stage}
          className={cx(s.stage, vivo && s.on, zoomed && s.zoomed)}
          tabIndex={0}
          role="img"
          aria-roledescription="bote 3D"
          aria-label={
            nogl
              ? `Bote de ${p.completo}: ${VISTAS[v].toLowerCase()}, imagen fija.`
              : `Bote de ${p.completo} en 3D. Arrastra para girarlo; flechas para girar, + y − para acercar.`
          }
        >
          <img ref={poster} className={s.poster} src={fija(id, nogl || !vivo ? v : 'frente', formato)} alt="" decoding="async" />
          <div ref={host} className={s.gl} />
          <div ref={flat} className={s.flat}>
            {nogl && zoomed && (
              <img
                src={imagenes.zoom(id, panel)}
                alt={`${p.completo}: panel de ${panel === 'tabla' ? 'información nutrimental' : 'instrucciones'} a 3×`}
                decoding="async"
              />
            )}
          </div>
          <p className={cx(s.chip, !nogl && hires && s.hi)} aria-hidden="true">
            {chip}
          </p>
          <p className={s.zl} aria-hidden="true">
            {zoom.toFixed(1)}×
          </p>
          <p className={s.load}>Cargando 3D…</p>
        </div>
      </div>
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
      <p className={s.hint}>
        {nogl ? (
          <>
            Imágenes fijas del bote. <b>Acercar</b> abre el panel de la etiqueta a 3×; desplázalo para leerlo.
          </>
        ) : touch ? (
          <>
            <b>Desliza</b> para girar. <b>Doble toque</b> acerca justo ahí; pellizca para cambiar el aumento.
          </>
        ) : (
          <>
            <b>Arrastra</b> para girar. <b>Doble clic</b> acerca justo ahí; con el bote acercado, la rueda cambia el aumento.
          </>
        )}
      </p>
    </div>
  )
}
