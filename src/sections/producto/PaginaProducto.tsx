import { useEffect } from 'react'
import { Link } from '@tanstack/react-router'
import { BuyRow } from '#/components/BuyRow'
import { LineaGmp, TablaNutrimental, TextoEtiqueta } from '#/components/DatosEtiqueta'
import { Mu } from '#/components/Mu'
import { ProductFlavor, ProductName } from '#/components/ProductName'
import { CORREO, DOMICILIO, MENSAJE_PREGUNTA, TEL_HREF, TELEFONO, waLink } from '#/data/negocio'
import { ENVIO_GRATIS } from '#/data/pedido'
import { PREGUNTAS, respuestaDe } from '#/data/preguntas'
import type { Producto, ProductoId } from '#/data/productos'
import { altBote, imagenes, PRODUCTO, PRODUCTOS } from '#/data/productos'
import { cx } from '#/lib/cx'
import { alVerProducto } from '#/lib/medicion'
import { migasProducto } from '#/lib/sitio'
import { CabeceraProductos } from '#/sections/Header'
import { Anillo, Scoop, Vaso } from '#/sections/preparar/Ilustraciones'
import { ICONO_ETIQUETA } from '#/sections/tienda/ProductCard'
import { useCajon } from '#/state/cajon'
import ui from '#/components/ui.module.css'
import s from './PaginaProducto.module.css'

/** The FAQ answers that apply to any one product. */
const PREGUNTAS_PRODUCTO = PREGUNTAS.filter((q) => ['alergenos', 'lleno', 'envios', 'para-que'].includes(q.id))

/** A product's page: the tub and how to buy it, its whole label as text, how to prepare it, the questions people ask
    before ordering, and the other three products. Every fact comes from productos.ts, the same data the label drawer reads.
    The store's Marco (cart, drawers, footer) comes from the _tienda layout route. */
export function PaginaProducto({ id }: { id: ProductoId }) {
  const p = PRODUCTO[id]
  const otros = PRODUCTOS.filter((q) => q.id !== id)
  useEffect(() => alVerProducto(id, 'pagina'), [id])
  return (
    <>
      <a className={ui.skip} href="#producto">
        Saltar al producto
      </a>
      <CabeceraProductos actual={id} />
      <main id="producto" tabIndex={-1} className={s.pagina}>
        <div className="wrap">
          <nav aria-label="Ruta" className={s.migas}>
            <ol>
              {migasProducto(p).map((m, i, todas) =>
                i < todas.length - 1 ? (
                  <li key={m.ruta}>
                    <Link to={m.ruta}>{m.nombre}</Link>
                  </li>
                ) : (
                  <li key={m.ruta} aria-current="page">
                    {m.nombre}
                  </li>
                ),
              )}
            </ol>
          </nav>
          <Compra p={p} />
          <section className={s.seccion} aria-labelledby="h-etiqueta">
            <p className={ui.eyebrow}>La etiqueta, completa</p>
            <h2 className={ui.hd} id="h-etiqueta">
              Lo que dice el bote.
            </h2>
            <div className={s.etiqueta}>
              <div className={s.tabla}>
                <TablaNutrimental p={p} />
                <LineaGmp />
              </div>
              <div className={s.texto}>
                <p className={s.den}>
                  {p.denominacion} · Contenido neto {p.contenidoNeto}
                </p>
                <TextoEtiqueta p={p} />
              </div>
            </div>
          </section>
          <Preparacion p={p} />
          <section className={s.seccion} aria-labelledby="h-preguntas">
            <p className={ui.eyebrow}>Antes de pedir</p>
            <h2 className={ui.hd} id="h-preguntas">
              Preguntas frecuentes.
            </h2>
            <dl className={s.preguntas}>
              {PREGUNTAS_PRODUCTO.map((q) => (
                <div key={q.id}>
                  <dt>{q.pregunta}</dt>
                  <dd>{respuestaDe(q, PRODUCTOS)}</dd>
                </div>
              ))}
            </dl>
            <p className={s.contacto}>
              ¿Otra pregunta? Escríbenos por{' '}
              <a href={waLink(MENSAJE_PREGUNTA)} target="_blank" rel="noopener">
                WhatsApp
              </a>
              , llama al <a href={TEL_HREF}>{TELEFONO}</a> o escribe a <a href={`mailto:${CORREO}`}>{CORREO}</a>. Estamos en{' '}
              {DOMICILIO}.
            </p>
          </section>
          <section className={s.seccion} aria-labelledby="h-otros">
            <p className={ui.eyebrow}>{ENVIO_GRATIS}</p>
            <h2 className={ui.hd} id="h-otros">
              Los otros tres.
            </h2>
            <ul className={s.otros}>
              {otros.map((q) => (
                <Otro key={q.id} p={q} />
              ))}
            </ul>
          </section>
        </div>
      </main>
    </>
  )
}

/** The tub, its name and facts, the price with the buy button and the leyenda, and the 3D label reader. */
function Compra({ p }: { p: Producto }) {
  const { abrirEtiqueta } = useCajon()
  const fuente = (f: 'avif' | 'webp') => `${imagenes.tarjeta(p.id, f)} 300w, ${imagenes.tarjeta(p.id, f, true)} 600w`
  const tamanos = '(max-width: 760px) 70vw, 420px'
  return (
    <section className={s.compra} aria-labelledby="h-producto">
      <div className={s.escenario}>
        <div className={s.papel}>
          <picture>
            <source type="image/avif" srcSet={fuente('avif')} sizes={tamanos} />
            <img
              src={imagenes.tarjeta(p.id, 'webp', true)}
              srcSet={fuente('webp')}
              sizes={tamanos}
              width={600}
              height={640}
              alt={altBote(p)}
              fetchPriority="high"
            />
          </picture>
        </div>
      </div>
      <div className={s.info}>
        <p className={ui.eyebrow}>{p.denominacion}</p>
        <h1 id="h-producto" className={s.nombre}>
          <ProductName p={p} className={s.tina} /> <ProductFlavor p={p} className={s.sabor} />
        </h1>
        <p className={s.spec}>
          <b>{p.porciones} porciones</b> · {p.contenidoNeto} · porción {p.porcionG} g
        </p>
        <p className={s.dato}>
          <Mu>{p.dato}</Mu>
        </p>
        <BuyRow p={p} envio className={s.buy} />
        <button type="button" className={cx(ui.lnk, s.ver)} onClick={(e) => abrirEtiqueta(p.id, e.currentTarget)}>
          {ICONO_ETIQUETA}Ver la etiqueta en 3D
        </button>
      </div>
    </section>
  )
}

/** The three steps from the label, with the homepage's illustrations. */
function Preparacion({ p }: { p: Producto }) {
  return (
    <section className={s.seccion} aria-labelledby="h-preparar">
      <p className={ui.eyebrow}>Cómo prepararlo</p>
      <h2 className={ui.hd} id="h-preparar">
        Un scoop, agua fría, 30 segundos.
      </h2>
      <ol className={s.pasos}>
        <li>
          <Scoop g={p.porcionG} />
          <p>
            <b>Un scoop</b> de {p.completo}: {p.porcionG} g de polvo.
          </p>
        </li>
        <li>
          <Vaso ml={p.aguaMl} />
          <p>
            <b>
              {p.aguaMl} ml ({p.aguaOz})
            </b>{' '}
            de agua fría o la bebida de tu preferencia.
          </p>
        </li>
        <li>
          <Anillo restante={30} animar={false} />
          <p>
            <b>Agita 30 segundos</b> con el shaker bien cerrado.
          </p>
        </li>
      </ol>
      <p className={cx(s.nota, p.advertencia && s.aviso)}>
        <b>{p.advertencia ? 'Contiene sodio' : 'Ten en cuenta'}</b> {p.advertencia ?? p.nota}
      </p>
    </section>
  )
}

/** One of the other products: tub, name linking to its page, the shop card's fact, price and buy button, leyenda. */
function Otro({ p }: { p: Producto }) {
  return (
    <li className={s.otro}>
      <Link to="/$producto" params={{ producto: p.id }} className={s.otroEnlace}>
        <picture>
          <source type="image/avif" srcSet={imagenes.tarjeta(p.id, 'avif')} />
          <img src={imagenes.tarjeta(p.id, 'webp')} width={300} height={320} alt="" loading="lazy" decoding="async" />
        </picture>
        <span className={s.otroNombre}>
          <ProductName p={p} className={s.otroTina} />
          <span className={s.otroSabor}>{p.sabor}</span>
        </span>
      </Link>
      <p className={s.otroDato}>
        <Mu>{p.dato}</Mu>
      </p>
      {/* the product's own precaution goes wherever it is sold (Electrolitos: sodium, RLGSMP 7-III) */}
      {p.advertencia && <p className={s.otroAviso}>{p.advertencia}</p>}
      <BuyRow p={p} />
    </li>
  )
}
