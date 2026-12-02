import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { cx } from '#/lib/cx'
import type { Cajon } from '#/state/cajon'
import { useCajon } from '#/state/cajon'
import { atraparFoco } from './foco'
import s from './Drawer.module.css'

/** Side drawer (modal dialog): slides in from the right and closes on Esc / scrim / ×. While it is open, focus starts on
    the × and stays inside (foco.ts); the cajón returns it to the opener on close. */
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
  className?: string | undefined
  children: ReactNode
}) {
  const { cajon: abiertoAhora, cerrar } = useCajon()
  const abierto = abiertoAhora === cajon
  const el = useRef<HTMLDivElement>(null)
  const cerrarBtn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!abierto || !el.current) return
    return atraparFoco(el.current, () => cerrarBtn.current, cerrar)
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
  return <div className={cx(s.scrim, cajon && s.on)} onClick={cerrar} aria-hidden="true" />
}
