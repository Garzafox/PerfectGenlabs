import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { cx } from '#/lib/cx'
import type { Cajon } from '#/state/ui'
import { useUi } from '#/state/ui'
import s from './Drawer.module.css'

const FOCUSABLE = 'a[href],button:not([disabled]),[tabindex="0"]'

/** Side drawer (modal dialog): slides in from the right, traps Tab, closes on Esc / scrim / ×, and returns focus. */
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
  const { cajon: abiertoAhora, cerrar } = useUi()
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
    return () => {
      window.clearTimeout(t)
      document.removeEventListener('keydown', onKey)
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
      data-cajon={cajon}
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
  const { cajon, cerrar } = useUi()
  return <div className={cx(s.scrim, cajon && s.on)} onClick={cerrar} aria-hidden="true" />
}
