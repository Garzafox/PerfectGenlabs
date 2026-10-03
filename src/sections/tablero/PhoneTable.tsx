import { useState } from 'react'
import { MiniTub } from '#/components/MiniTub'
import { DATOS } from '#/data/tablero'
import { saborCorto } from '#/data/productos'
import { cx } from '#/lib/cx'
import { useOrden } from '#/state/orden'
import { useUi } from '#/state/ui'
import { ValorCelda } from './Valor'
import s from './PhoneTable.module.css'

/** Below 1180 px: the same facts as a real table — products as columns (page order), facts as rows. */
export function PhoneTable() {
  const orden = useOrden()
  const { abrirEtiqueta } = useUi()
  const [fila, setFila] = useState(0)
  return (
    <div className={s.ptw}>
      <div className={s.box}>
        <table className={s.pt} aria-label="Datos de la etiqueta: productos por columna, datos por fila">
          <colgroup>
            <col className={s.cf} />
            {orden.map((p) => (
              <col key={p.id} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className={s.corner}>
                Dato ↓<span>Bote →</span>
              </th>
              {orden.map((p) => (
                <th scope="col" key={p.id}>
                  <button
                    type="button"
                    className={s.prod}
                    aria-label={`${p.completo}: ver etiqueta completa`}
                    onClick={(e) => abrirEtiqueta(p.id, e.currentTarget)}
                  >
                    <MiniTub id={p.id} className={s.mt} />
                    <b>{p.nombre.replace('Electrolitos', 'Electro­litos')}</b>
                    <i className={cx(p.saborRojo && s.red)}>{saborCorto(p)}</i>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DATOS.map((d, ci) => (
              <tr key={d.titulo} className={cx(ci === fila && s.on)}>
                <th scope="row">
                  <button type="button" className={s.f} aria-describedby="tablero-def" onClick={() => setFila(ci)}>
                    {d.titulo}
                    <small>{d.sub}</small>
                  </button>
                </th>
                {orden.map((p) => {
                  const x = d.valor(p)
                  return (
                    <td key={p.id} className={cx(x.tipo === 'si' && s.lit)}>
                      <ValorCelda x={x} s={s} corto />
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={s.def} id="tablero-def" aria-live="polite">
        <b>{DATOS[fila].titulo}</b>
        <p>{DATOS[fila].definicion}</p>
      </div>
      <p className={s.hint}>Toca un dato para ver qué significa · toca un bote para ver su etiqueta</p>
    </div>
  )
}
