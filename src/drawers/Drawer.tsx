import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { cx } from '#/lib/cx'
import type { Cajon } from '#/state/cajon'
import { useCajon } from '#/state/cajon'
import s from './Drawer.module.css'

const FOCUSABLE = 'a[href],button:not([disabled]),[tabindex="0"]'

/** Side drawer (modal dialog): slides in from the right, traps Tab, closes on Esc / scrim / ×, and returns focus.
    If the focused control disappears while it is open (the last unit of a line removed, say), focus moves to the first
    `[data-foco]` control, or the first button, so keyboard users don't fall to <body>. */
export function Drawer({
  id,
  cajon,
  titulo,
  tituloId,
  cerrarLabel,
  antesDelTitulo,
  className,
  children,
}: {
  id: string
  cajon: Cajon
  titulo: ReactNode
  tituloId: string
  cerrarLabel: string
  antesDelTitulo?: ReactNode
  className?: string
  children: ReactNode
}) {
  const { cajon: abiertoAhora, cerrar } = useCajon()
  const abierto = abiertoAhora === cajon
  const el = useRef<HTMLDivElement>(null)
  const cerrarBtn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!abierto) return
    const t = window.setTimeout(() => cerrarBtn.current?.focus(), 30)
    const onKey = (e: KeyboardEvent) => {
      const d = el.current
      if (!d) return
      if (e.key === 'Escape') {
        e.preventDefault()
        cerrar()
        return
      }
      if (e.key !== 'Tab') return
      const f = [...d.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (x) => x.offsetParent !== null && x.getAttribute('aria-disabled') !== 'true',
      )
      if (!f.length) return
      const first = f[0]
      const last = f[f.length - 1]
      const active = document.activeElement
      if (!d.contains(active)) {
        e.preventDefault()
        ;(e.shiftKey ? last : first).focus()
      } else if (e.shiftKey && active === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const d = el.current
    let enfocado: Element | null = null
    const onFocus = (e: FocusEvent) => (enfocado = e.target as Element)
    const reparar = new MutationObserver(() => {
      if (!d || !enfocado || enfocado.isConnected || (document.activeElement && document.activeElement !== document.body)) return
      enfocado = null
      ;(d.querySelector<HTMLElement>('[data-foco]') ?? d.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true })
    })
    d?.addEventListener('focusin', onFocus)
    if (d) reparar.observe(d, { childList: true, subtree: true })
    return () => {
      window.clearTimeout(t)
      document.removeEventListener('keydown', onKey)
      d?.removeEventListener('focusin', onFocus)
      reparar.disconnect()
    }
  }, [abierto, cerrar])

  return (
    <div
      ref={el}
      className={cx(s.drawer, abierto && s.on, className)}
      id={id}
      role="dialog"
      aria-modal="true"
      aria-labelledby={tituloId}
      aria-hidden={!abierto}
      data-cajon
    >
      <div className={s.head}>
        {antesDelTitulo}
        <h2 id={tituloId}>{titulo}</h2>
        <button type="button" ref={cerrarBtn} className={s.x} aria-label={cerrarLabel} onClick={cerrar}>
          ×
        </button>
      </div>
      {children}
    </div>
  )
}

/** The dimmed page behind an open drawer; a click closes it. */
export function Scrim() {
  const { cajon, cerrar } = useCajon()
  return <div className={cx(s.scrim, cajon && s.on)} onClick={cerrar} aria-hidden="true" data-cajon />
}
