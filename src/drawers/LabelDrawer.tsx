import { useEffect, useRef } from 'react'
import { BuyRow } from '#/components/BuyRow'
import { Leyenda } from '#/components/Leyenda'
import { MiniTub } from '#/components/MiniTub'
import { Mu } from '#/components/Mu'
import { ProductFlavor, ProductName } from '#/components/ProductName'
import { RAZON_SOCIAL } from '#/data/negocio'
import { fraseEnvio } from '#/data/pedido'
import { GMP, PRECAUCIONES, PRODUCTO } from '#/data/productos'
import { alVerProducto } from '#/lib/medicion'
import { useCajon } from '#/state/cajon'
import { Drawer } from './Drawer'
import { LabelReader } from './lector/LabelReader'
import s from './LabelDrawer.module.css'

/** "2 000 µg" style values: non-breaking spaces inside numbers and before units; "kJ / kcal" on two lines. */
function Valor({ v }: { v: string }) {
  const t = v.replace(/(\d) (\d)/g, '$1 $2').replace(/ (?=(kJ|kcal|g|mg|µg)\b)/g, ' ')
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

/** "Ver etiqueta": the 3D label reader, the nutrition table as HTML, price + buy button, leyenda, preparation,
    ingredients and precautions. One column below 1180 px. */
export function LabelDrawer() {
  const { cajon, detalle } = useCajon()
  const abierto = cajon === 'etiqueta'
  const det = useRef<HTMLDivElement>(null)
  const p = detalle ? PRODUCTO[detalle] : null

  useEffect(() => {
    if (!abierto) return
    det.current?.scrollTo(0, 0)
    if (detalle) alVerProducto(detalle)
  }, [abierto, detalle])

  return (
    <Drawer
      id="detalle"
      cajon="etiqueta"
      titulo={p ? `Etiqueta completa · ${p.completo}` : 'Etiqueta completa'}
      tituloId="det-title"
      cerrarLabel="Cerrar etiqueta"
      antesDelTitulo={p && <MiniTub id={p.id} className={s.thumb} />}
      className={s.detail}
    >
      <div className={s.det} ref={det}>
        {p && (
          <>
            <div className={s.l}>
              <div className={s.rd}>
                <LabelReader id={p.id} abierto={abierto} />
              </div>
              <div className={s.nl} role="region" aria-label={`Información nutrimental de ${p.completo}`}>
                <h3>Información nutrimental</h3>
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
              <p className={s.gmp}>
                <i>GMP</i>
                {GMP} · Hecho en México para {RAZON_SOCIAL}
              </p>
            </div>
            <div className={s.r}>
              <div className={s.h}>
                <ProductName p={p} className={s.name} /> <ProductFlavor p={p} />
                <p className={s.den}>
                  {p.denominacion} · {p.contenidoNeto} · {p.porciones} porciones
                </p>
              </div>
              <BuyRow p={p} nota={`MXN · IVA incluido · ${fraseEnvio(0, 'etiqueta')}`} className={s.buy} />
              <Leyenda className={s.ley} />
              <div className={s.blk}>
                <h3>Modo de empleo</h3>
                <p>
                  {p.preparacion}
                  {p.frecuencia ? ' ' + p.frecuencia : ''}
                </p>
              </div>
              <div className={s.blk}>
                <h3>Ingredientes</h3>
                <p>{p.ingredientes}</p>
              </div>
              <div className={s.blk}>
                <h3>Precauciones</h3>
                {p.advertencia && <p className={s.warn}>{p.advertencia}</p>}
                {PRECAUCIONES.map((t) => (
                  <p key={t}>{t}</p>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </Drawer>
  )
}
