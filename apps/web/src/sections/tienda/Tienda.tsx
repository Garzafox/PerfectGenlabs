import { useEffect, useRef, useState } from 'react'
import { SECCION } from '#/lib/secciones'
import { cx } from '#/lib/cx'
import { menosMovimiento } from '#/lib/movimiento'
import { useOrden } from '#/state/orden'
import ui from '#/components/ui.module.css'
import { EnvioBlock } from './EnvioBlock'
import { ProductCard } from './ProductCard'
import s from './Tienda.module.css'

const izquierdaDe = (el: HTMLElement, k: number): number => {
  const hijo = el.children[k]
  return hijo instanceof HTMLElement ? hijo.offsetLeft : 0
}

export function Tienda() {
  const orden = useOrden()
  const tiles = useRef<HTMLDivElement>(null)
  const [activo, setActivo] = useState(0)
  const bloqueo = useRef<{ k: number | null; t: number }>({ k: null, t: 0 })

  /* phone carousel: the yellow dot follows the card in view (scroll-based) */
  useEffect(() => {
    const el = tiles.current
    if (!el) return
    let raf = 0
    const izq = (k: number) => izquierdaDe(el, k) - izquierdaDe(el, 0)
    const desdeScroll = () => {
      raf = 0
      const x = el.scrollLeft
      const max = el.scrollWidth - el.clientWidth
      const n = el.children.length
      let k = 0
      if (max > 0 && x >= max - 2) k = n - 1 // at the end: the last card is the one in view
      else {
        let mejor = Infinity
        for (let i = 0; i < n; i++) {
          const d = Math.abs(izq(i) - x)
          if (d < mejor) {
            mejor = d
            k = i
          }
        }
      }
      const b = bloqueo.current
      if (b.k !== null) {
        if (k !== b.k) return // while a tapped dot scrolls there, keep it lit
        b.k = null
      }
      setActivo(k)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(desdeScroll)
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [])

  const irA = (k: number) => {
    const el = tiles.current
    if (!el) return
    setActivo(k)
    const b = bloqueo.current
    b.k = k
    window.clearTimeout(b.t)
    b.t = window.setTimeout(() => (b.k = null), 900)
    const left = izquierdaDe(el, k) - izquierdaDe(el, 0)
    el.scrollTo({ left: Math.min(left, el.scrollWidth - el.clientWidth), behavior: menosMovimiento() ? 'auto' : 'smooth' })
  }

  return (
    <section className={cx(ui.sec, s.shop)} id={SECCION.tienda} aria-labelledby="h-tienda">
      <div className={cx('wrap', ui.secIn)}>
        <div className={s.head}>
          <div>
            <p className={cx(ui.eyebrow, s.eyebrow)}>Suplementos alimenticios en polvo · Hecho en México</p>
            <h1 className={cx(ui.hd, s.title)} id="h-tienda">
              Cuatro botes.{' '}
              <em>
                <span className={s.long}>Todo a la vista.</span>
                <span className={s.short}>A la vista.</span>
              </em>
            </h1>
          </div>
          <EnvioBlock />
        </div>
        <div className={s.tiles} ref={tiles}>
          {orden.map((p, k) => (
            <ProductCard key={p.id} p={p} k={k} />
          ))}
        </div>
        <div className={s.dots} aria-label="Productos" role="group">
          {orden.map((p, k) => (
            <button
              key={p.id}
              type="button"
              aria-label={`Ver ${p.completo}`}
              aria-current={k === activo ? 'true' : 'false'}
              onClick={() => irA(k)}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
