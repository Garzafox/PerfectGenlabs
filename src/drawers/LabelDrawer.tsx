import { useEffect, useRef } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { BuyRow } from '#/components/BuyRow'
import { LineaGmp, TablaNutrimental, TextoEtiqueta } from '#/components/DatosEtiqueta'
import { Leyenda } from '#/components/Leyenda'
import { MiniTub } from '#/components/MiniTub'
import { ProductFlavor, ProductName } from '#/components/ProductName'
import { fraseEnvio } from '#/data/pedido'
import { PRODUCTO } from '#/data/productos'
import { alVerProducto } from '#/lib/medicion'
import { cx } from '#/lib/cx'
import { useCajon } from '#/state/cajon'
import ui from '#/components/ui.module.css'
import { Drawer } from './Drawer'
import { LabelReader } from './lector/LabelReader'
import s from './LabelDrawer.module.css'

/** "Ver etiqueta": the 3D label reader, the nutrition table as HTML, price + buy button, leyenda, preparation,
    ingredients and precautions. One column below 1180 px. */
export function LabelDrawer() {
  const { cajon, detalle, cerrar } = useCajon()
  const ruta = useLocation({ select: (l) => l.pathname })
  const abierto = cajon === 'etiqueta'
  const det = useRef<HTMLDivElement>(null)
  const p = detalle ? PRODUCTO[detalle] : null

  useEffect(() => {
    if (!abierto) return
    det.current?.scrollTo(0, 0)
    if (detalle) alVerProducto(detalle, 'etiqueta')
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
              <TablaNutrimental p={p} className={s.nl} />
              <LineaGmp className={s.gmp} />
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
              <TextoEtiqueta p={p} className={s.blk} />
              {ruta !== `/${p.id}` && (
                <Link to="/$producto" params={{ producto: p.id }} className={cx(ui.lnk, s.pagina)} onClick={cerrar}>
                  Página de {p.completo} →
                </Link>
              )}
            </div>
          </>
        )}
      </div>
    </Drawer>
  )
}
