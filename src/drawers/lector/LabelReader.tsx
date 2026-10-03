/* The drawer's label reader. The tub's still shows at once; on the first open the 3D module (three.js) is fetched with
   import(), and the live tub cross-fades in. No WebGL, reduced motion, ?nogl or a load failure → stills + flat 3× panels. */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Formato, ProductoId } from '#/data/productos'
import { imagenes, PRODUCTO } from '#/data/productos'
import { cx } from '#/lib/cx'
import { menosMovimiento, tactil } from '#/lib/movimiento'
import { formatoBote } from '#/sections/tienda/giro'
import type { EstadoLector, Lector, Vista } from './lector'
import s from './LabelReader.module.css'

type Modo = 'idle' | 'loading' | 'live' | 'nogl'

const VISTAS: Record<Vista, string> = { frente: 'Frente', tabla: 'Información nutrimental', instr: 'Instrucciones' }

function sinWebGL() {
  if (menosMovimiento() || new URLSearchParams(location.search).has('nogl')) return true
  try {
    const c = document.createElement('canvas')
    return !(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return true
  }
}

/** Still for a view: the turntable's front frame, or the frames that face the nutrition table / instructions. */
const fija = (id: ProductoId, v: Vista, f: Formato) => (v === 'frente' ? imagenes.giro(id, 0, f, true) : imagenes.fija(id, v, f))

export function LabelReader({ id, abierto }: { id: ProductoId; abierto: boolean }) {
  const stage = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const poster = useRef<HTMLImageElement>(null)
  const flat = useRef<HTMLDivElement>(null)
  const ctl = useRef<Lector | null>(null)
  const [modo, setModo] = useState<Modo>('idle')
  const [vista, setVista] = useState<Vista | null>('frente')
  const [zoomed, setZoomed] = useState(false)
  const [hires, setHires] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [vivo, setVivo] = useState(false)
  /* this component only renders in the browser (the drawer content mounts on the first open), so these can read the DOM */
  const [formato] = useState<Formato>(() => (typeof document === 'undefined' ? 'webp' : formatoBote()))
  const [touch] = useState(() => typeof window !== 'undefined' && tactil())
  const idRef = useRef(id)
  const modoRef = useRef<Modo>('idle')
  idRef.current = id
  modoRef.current = modo

  const fallar = useCallback((err: unknown) => {
    if (modoRef.current === 'nogl') return
    console.warn('Lector 3D no disponible; se usan imágenes fijas.', err)
    ctl.current?.pause()
    modoRef.current = 'nogl'
    setModo('nogl')
    setVivo(false)
    setZoomed(false)
  }, [])

  /* first open: pick the mode and, with WebGL, fetch and mount the 3D module */
  useEffect(() => {
    if (sinWebGL()) {
      modoRef.current = 'nogl'
      setModo('nogl')
      return
    }
    modoRef.current = 'loading'
    setModo('loading')
    let vigente = true
    const guard = window.setTimeout(() => !ctl.current && fallar(new Error('el módulo 3D no respondió')), 15000)
    import('./lector')
      .then((m) => {
        if (!vigente || modoRef.current !== 'loading' || !stage.current || !host.current) return
        const c = m.mount(stage.current, host.current, {
          base: imagenes.lector,
          rm: menosMovimiento(),
          onError: fallar,
          onState: (st: EstadoLector) => {
            if (st.id !== idRef.current) return
            setVista(st.view)
            setZoomed(st.zoomed)
            setHires(st.hires)
            setZoom(st.zoom)
          },
          onLive: (lid) => lid === idRef.current && modoRef.current === 'live' && setVivo(true),
        })
        window.clearTimeout(guard)
        ctl.current = c
        modoRef.current = 'live'
        setModo('live')
        if (c.show(idRef.current)) setVivo(true)
      })
      .catch(fallar)
    return () => {
      vigente = false
      window.clearTimeout(guard)
    }
  }, [fallar])

  /* every open (and every product change): front view, no zoom; pause the render loop while the drawer is closed */
  useEffect(() => {
    if (!abierto) {
      ctl.current?.pause()
      return
    }
    setVista('frente')
    setZoomed(false)
    setHires(false)
    setZoom(1)
    setVivo(false)
    if (ctl.current && modoRef.current === 'live' && ctl.current.show(id)) setVivo(true)
  }, [id, abierto])

  /* E's still (720 × 900, tub box 121–599 × 166–784) placed where the 3D camera puts the tub at zoom 1 (fov 22°, 7° above,
     tub fitted to 1.27 × its height or 1.36 × its width), so the cross-fade to the live tub barely moves */
  useEffect(() => {
    const st = stage.current
    const im = poster.current
    if (!st || !im) return
    const colocar = () => {
      const W = st.clientWidth
      const H = st.clientHeight
      if (!W || !H) return
      const T = Math.tan((11 * Math.PI) / 180)
      const e = (7 * Math.PI) / 180
      const s0 = Math.max((10.5 * 1.27) / 2 / T, (9 * 1.36) / 2 / ((T * W) / H))
      const dist = 4.5 + s0
      const cy = 5.25 + Math.sin(e) * dist
      const cz = Math.cos(e) * dist
      const yOf = (y: number, z: number) => {
        const dy = y - cy
        const dz = z - cz
        const f = -Math.sin(e) * dy - Math.cos(e) * dz
        const u = Math.cos(e) * dy - Math.sin(e) * dz
        return H / 2 - (u / f / T) * (H / 2)
      }
      /* matched on the base and the width; 1.03 and −0.7 % measured on screenshots */
      const top = yOf(10.5, -4.28)
      const bot = yOf(0, 4.5) - 0.007 * H
      const k = ((bot - top) / 618) * 1.03
      im.style.height = (900 * k).toFixed(1) + 'px'
      im.style.left = (W / 2 - 360 * k).toFixed(1) + 'px'
      im.style.top = (bot - 784 * k).toFixed(1) + 'px'
    }
    const ro = new ResizeObserver(colocar)
    ro.observe(st)
    colocar()
    return () => ro.disconnect()
  }, [])

  const nogl = modo === 'nogl'
  const v = vista ?? 'frente'
  const panel = v === 'instr' ? 'instr' : 'tabla'

  const snap = (nv: Vista) => {
    if (modo === 'live' && ctl.current) return ctl.current.snap(nv)
    setVista(nv)
    if (nogl && zoomed) flat.current?.scrollTo(0, 0)
  }
  const acercar = (k: 'in' | 'out' | 'toggle') => {
    if (modo === 'live' && ctl.current) return ctl.current.zoom(k)
    if (nogl && k === 'toggle') setZoomed((z) => !z)
  }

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
          <img ref={poster} className={s.poster} src={fija(id, (nogl || !vivo) ? v : 'frente', formato)} alt="" decoding="async" />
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
        {(Object.keys(VISTAS) as Vista[]).map((k) => (
          <button type="button" key={k} aria-pressed={k === vista} onClick={() => snap(k)}>
            {VISTAS[k]}
          </button>
        ))}
      </div>
      <div className={s.zrow}>
        <button type="button" className={s.pm} aria-label="Alejar" onClick={() => acercar('out')}>
          −
        </button>
        <button type="button" className={s.zt} aria-pressed={zoomed} onClick={() => acercar('toggle')}>
          {zoomed ? 'Alejar' : 'Acercar'}
        </button>
        <button type="button" className={s.pm} aria-label="Acercar más" onClick={() => acercar('in')}>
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
