/* A product's etiqueta as HTML: the nutrition table, the text blocks (modo de empleo, ingredientes, precauciones) and the
   GMP line. Shared by the label drawer and the product pages; each caller places them in its own layout. */
import { Mu } from '#/components/Mu'
import { RAZON_SOCIAL } from '#/data/negocio'
import type { Producto } from '#/data/productos'
import { GMP, PRECAUCIONES } from '#/data/productos'
import { cx } from '#/lib/cx'
import s from './DatosEtiqueta.module.css'

type Titulo = 'h2' | 'h3'

/** "2 000 µg" style values: non-breaking spaces inside numbers and before units; "kJ / kcal" on two lines. */
function Valor({ v }: { v: string }) {
  const t = v.replace(/(\d) (\d)/g, '$1 $2').replace(/ (?=(kJ|kcal|g|mg|µg)\b)/g, ' ')
  const [a, b] = t.split(' / ')
  return b ? (
    <>
      <Mu>{a}</Mu>
      <br />
      <Mu>{b}</Mu>
    </>
  ) : (
    <Mu>{a}</Mu>
  )
}

/** The white nutrition-facts card, as printed: porción, porciones, the table and its footnote. */
export function TablaNutrimental({ p, titulo: T = 'h3', className }: { p: Producto; titulo?: Titulo; className?: string }) {
  return (
    <div className={cx(s.nl, className)} role="region" aria-label={`Información nutrimental de ${p.completo}`}>
      <T>Información nutrimental</T>
      <p className={s.pr}>
        <span>Tamaño de la porción</span>
        <span>{p.porcionG} g (1 scoop)</span>
      </p>
      <p className={s.pr}>
        <span>Porciones por envase</span>
        <span>{p.porciones}</span>
      </p>
      <table>
        <colgroup>
          <col className={s.c1} />
          <col />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">&nbsp;</th>
            <th scope="col">Por porción</th>
            <th scope="col">Por 100 g</th>
          </tr>
        </thead>
        <tbody>
          {p.tabla.filas.map(([nombre, porcion, cien], k) => (
            <tr key={nombre} className={k === p.tabla.separador ? s.sep : undefined}>
              <td>{nombre}</td>
              <td>
                <Valor v={porcion} />
              </td>
              <td>
                <Valor v={cien} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {p.tabla.pie && <p className={s.nf}>{p.tabla.pie}</p>}
    </div>
  )
}

/** Modo de empleo, ingredientes and precauciones, as on the label. */
export function TextoEtiqueta({ p, titulo: T = 'h3', className }: { p: Producto; titulo?: Titulo; className?: string }) {
  return (
    <>
      <div className={cx(s.blk, className)}>
        <T>Modo de empleo</T>
        <p>
          {p.preparacion}
          {p.frecuencia ? ' ' + p.frecuencia : ''}
        </p>
      </div>
      <div className={cx(s.blk, className)}>
        <T>Ingredientes</T>
        <p>{p.ingredientes}</p>
      </div>
      <div className={cx(s.blk, className)}>
        <T>Precauciones</T>
        {p.advertencia && <p className={s.warn}>{p.advertencia}</p>}
        {PRECAUCIONES.map((t) => (
          <p key={t}>{t}</p>
        ))}
      </div>
    </>
  )
}

/** The GMP stamp and who it's made for. */
export function LineaGmp({ className }: { className?: string }) {
  return (
    <p className={cx(s.gmp, className)}>
      <i>GMP</i>
      {GMP} · Hecho en México para {RAZON_SOCIAL}
    </p>
  )
}
