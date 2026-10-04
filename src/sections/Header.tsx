import { useCallback, useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { NAV, SECCION } from '#/lib/secciones'
import { cx } from '#/lib/cx'
import { menosMovimiento } from '#/lib/movimiento'
import { useCarrito } from '#/state/carrito'
import { useAviso } from '#/state/aviso'
import { useCajon } from '#/state/cajon'
import ui from '#/components/ui.module.css'
import s from './Header.module.css'

/** Smooth jump to a section from anywhere, clear of the sticky header; focus moves to the section for keyboard users. */
export function saltarA(id: string) {
  const el = document.getElementById(id)
  const header = document.querySelector('header')
  if (!el) return
  const rm = menosMovimiento()
  const y = el.getBoundingClientRect().top + window.scrollY - (header?.getBoundingClientRect().height ?? 0) + 1
  window.scrollTo({ top: Math.max(0, y), behavior: rm ? 'auto' : 'smooth' })
  if (id !== SECCION.tienda) el.setAttribute('tabindex', '-1')
  window.setTimeout(() => el.focus({ preventScroll: true }), rm ? 0 : 450)
}

export function Header() {
  const { n } = useCarrito()
  const { abrirCarrito } = useCajon()
  const { pop } = useAviso()
  const header = useRef<HTMLElement>(null)
  const nav = useRef<HTMLElement>(null)
  const [activo, setActivo] = useState<string>(SECCION.tienda)

  /* the header is taller on phones (two rows): publish its real height for scroll offsets and section heights */
  useEffect(() => {
    const el = header.current
    if (!el) return
    const set = () => document.documentElement.style.setProperty('--header-h', Math.round(el.getBoundingClientRect().height) + 'px')
    const ro = new ResizeObserver(set)
    ro.observe(el)
    set()
    return () => ro.disconnect()
  }, [])

  /* scroll-spy: only the links shown at this width count (desktop-only / phone-only sections are hidden) */
  const spy = useCallback(() => {
    const navEl = nav.current
    if (!navEl || !header.current) return
    const links = [...navEl.querySelectorAll<HTMLAnchorElement>('a')].filter((a) => a.getClientRects().length)
    const line = header.current.getBoundingClientRect().height + 40
    let k = 0
    links.forEach((a, i) => {
      const t = document.getElementById(a.hash.slice(1))
      if (t && t.getBoundingClientRect().top <= line) k = i
    })
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) k = links.length - 1
    const on = links[k]
    if (!on) return
    setActivo(on.hash.slice(1))
    /* phone: keep the active link visible in the scrolling nav row */
    if (navEl.scrollWidth > navEl.clientWidth + 2) {
      const l = on.offsetLeft - navEl.offsetLeft
      const r = l + on.offsetWidth
      if (l < navEl.scrollLeft + 8 || r > navEl.scrollLeft + navEl.clientWidth - 8) navEl.scrollTo({ left: Math.max(0, l - 24), behavior: 'auto' })
    }
  }, [])
  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(() => ((raf = 0), spy()))
    }
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    document.fonts?.ready.then(spy)
    spy()
    return () => {
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [spy])

  const jump = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    saltarA(e.currentTarget.hash.slice(1))
  }

  return (
    <header className={s.top} ref={header}>
      <div className={cx('wrap', s.in)}>
        <a className={s.logo} href={`#${SECCION.tienda}`} onClick={jump} aria-label="Perfect Genlabs, ir a la tienda">
          <img src="/brand/logo.png" alt="Perfect Genlabs" width={153} height={42} />
        </a>
        <nav className={s.nav} aria-label="Secciones" ref={nav}>
          {NAV.map((l) => (
            <a
              key={l.id}
              href={`#${l.id}`}
              onClick={jump}
              aria-current={activo === l.id ? 'true' : 'false'}
              className={cx(l.solo === 'escritorio' && ui.desk, l.solo === 'movil' && ui.mob)}
            >
              {l.corto ? (
                <>
                  <span className={s.long}>{l.texto}</span>
                  <span className={s.short}>{l.corto}</span>
                </>
              ) : (
                l.texto
              )}
            </a>
          ))}
        </nav>
        <button
          type="button"
          className={s.cart}
          aria-haspopup="dialog"
          aria-controls="carrito"
          data-abre-carrito
          onClick={(e) => abrirCarrito(e.currentTarget)}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
            <path d="M3 4h2.6l2.2 11h10.6L21 7H7" />
            <circle cx="9.5" cy="19.5" r="1.5" />
            <circle cx="17" cy="19.5" r="1.5" />
          </svg>
          <span className={s.label}>Carrito</span>
          <span key={pop} className={cx(s.count, pop > 0 && s.pop)}>
            {n}
          </span>
          <span className="sr-only">productos en el carrito</span>
        </button>
      </div>
    </header>
  )
}
