import { useEffect, useRef } from 'react'
import { Link } from '@tanstack/react-router'
import type { CSSProperties } from 'react'
import { BuyRow } from '#/components/BuyRow'
import { Leyenda } from '#/components/Leyenda'
import { Mu } from '#/components/Mu'
import { ProductFlavor, ProductName } from '#/components/ProductName'
import type { Producto } from '#/data/productos'
import { altBote, imagenes } from '#/data/productos'
import { menosMovimiento, punteroFino } from '#/lib/movimiento'
import { useCajon } from '#/state/cajon'
import { girar, nuevoGiro, regresar, soltar } from './giro'
import s from './ProductCard.module.css'

export const ICONO_ETIQUETA = (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <rect x="2" y="1.5" width="12" height="13" />
    <path d="M4.5 5h7M4.5 8h7M4.5 11h4" />
  </svg>
)

/** Shop card: the whole card opens the label drawer; the name links to the product's page and the buy button works on its own. */
export function ProductCard({ p, k }: { p: Producto; k: number }) {
  const { abrirEtiqueta } = useCajon()
  const card = useRef<HTMLElement>(null)
  const caja = useRef<HTMLDivElement>(null)
  const cuadro = useRef<HTMLImageElement>(null)
  const ver = useRef<HTMLButtonElement>(null)

  /* hover / focus on a fine pointer, motion allowed: quarter-turn from the turntable frames */
  useEffect(() => {
    const el = card.current
    if (!el || !caja.current || !cuadro.current || !punteroFino() || menosMovimiento()) return
    const g = nuevoGiro(p.id, caja.current, cuadro.current)
    const go = () => girar(g)
    const back = () => regresar(g)
    const enter = (e: PointerEvent) => e.pointerType !== 'touch' && go()
    const out = (e: FocusEvent) => {
      if (!el.contains(e.relatedTarget as Node | null) && !el.matches(':hover')) back()
    }
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointerleave', back)
    el.addEventListener('focusin', go)
    el.addEventListener('focusout', out)
    return () => {
      el.removeEventListener('pointerenter', enter)
      el.removeEventListener('pointerleave', back)
      el.removeEventListener('focusin', go)
      el.removeEventListener('focusout', out)
      soltar(g)
    }
  }, [p.id])

  /* width descriptors, not 1x/2x: the tub shows at ~125 css px on phones and ~190 on desktop, so a 1.75× phone still gets
     the 300 px still (x-descriptors sent it the 600 px one) */
  const t = (f: 'avif' | 'webp') => `${imagenes.tarjeta(p.id, f)} 300w, ${imagenes.tarjeta(p.id, f, true)} 600w`
  const tamanos = '(max-width: 760px) 130px, 200px'
  return (
    <article
      ref={card}
      className={s.tile}
      style={{ '--i': k } as CSSProperties}
      aria-labelledby={`tn-${p.id}`}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('a, button')) return
        if (String(window.getSelection() ?? '').length) return // let people select text
        abrirEtiqueta(p.id, ver.current)
      }}
    >
      <div className={s.stage}>
        <div className={s.stageIn}>
          {/* transparent still (600 × 640, tub box y 43–599) sized so the tub sits at --tubh of the stage, 6 % from the bottom */}
          <div className={s.tb} ref={caja} data-bote>
            <picture>
              <source type="image/avif" srcSet={t('avif')} sizes={tamanos} />
              <img
                src={imagenes.tarjeta(p.id, 'webp')}
                srcSet={t('webp')}
                sizes={tamanos}
                width={300}
                height={320}
                alt={altBote(p)}
                decoding="async"
                loading={k > 1 ? 'lazy' : undefined}
                fetchPriority={k === 0 ? 'high' : undefined}
              />
            </picture>
            <img ref={cuadro} className={s.tt} alt="" aria-hidden="true" decoding="async" />
          </div>
        </div>
        <button
          type="button"
          ref={ver}
          className={s.see}
          aria-label={`Ver etiqueta completa de ${p.completo}`}
          onClick={(e) => abrirEtiqueta(p.id, e.currentTarget)}
        >
          {ICONO_ETIQUETA}Ver etiqueta
        </button>
      </div>
      <div className={s.slab}>
        <h2 id={`tn-${p.id}`}>
          <Link to="/$producto" params={{ producto: p.id }} className={s.enlace}>
            <ProductName p={p} className={s.name} />
            <span className="sr-only"> {p.sabor}</span>
          </Link>
        </h2>
        <ProductFlavor p={p} />
      </div>
      <p className={s.spec}>
        <b>{p.porciones} porciones</b> · {p.contenidoNetoG} g · porción {p.porcionG} g
      </p>
      <p className={s.fact}>
        <Mu>{p.dato}</Mu>
      </p>
      <BuyRow p={p} />
      <Leyenda />
    </article>
  )
}
