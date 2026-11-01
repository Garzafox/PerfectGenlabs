import { Mu } from '#/components/Mu'
import { unidad } from '#/data/tablero'
import type { Valor } from '#/data/tablero'

/** A label fact as shown in a board cell or a phone-table cell (class names come from the caller's module). */
export function ValorCelda({ x, s, corto = false }: { x: Valor; s: Record<string, string>; corto?: boolean }) {
  if (x.tipo === 'si')
    return (
      <span className={s.yes}>
        <b>Sí</b>
        <i>{x.d}</i>
      </span>
    )
  if (x.tipo === 'txt')
    return (
      <>
        <span className={x.tenue ? `${s.t} ${s.dim}` : s.t}>{x.t}</span>
        {x.u && (
          <span className={s.u}>
            <Mu>{x.u}</Mu>
          </span>
        )}
      </>
    )
  return (
    <>
      <span className={s.v}>{x.v}</span>
      <span className={s.u}>{unidad(x, corto)}</span>
    </>
  )
}
