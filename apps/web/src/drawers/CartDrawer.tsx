import { useEffect, useRef, useState } from 'react'
import { Leyenda } from '#/components/Leyenda'
import { MiniTub } from '#/components/MiniTub'
import { ProductName } from '#/components/ProductName'
import { AVISO_PRIVACIDAD, CORREO, DOMICILIO, dinero, RAZON_SOCIAL, TELEFONO, waLink } from '#/data/negocio'
import type { Pedido } from '#/data/pedido'
import { avanceEnvio, faltanEnvio, fraseEnvio, precioDe, ranurasEnvio, textoPedido } from '#/data/pedido'
import type { ProductoId } from '#/data/productos'
import { PRODUCTO, sublinea } from '#/data/productos'
import { alPedir, alVerCarrito } from '#/lib/medicion'
import { cx } from '#/lib/cx'
import { useCarrito } from '#/state/carrito'
import { useOrden } from '#/state/orden'
import { useAviso } from '#/state/aviso'
import { useCajon } from '#/state/cajon'
import ui from '#/components/ui.module.css'
import { Drawer } from './Drawer'
import s from './CartDrawer.module.css'

interface LineaCarritoProps {
  l: Pedido['lineas'][number]
  nuevo: { id: ProductoId; k: number } | null
  carrito: ReturnType<typeof useCarrito>
  agregar: (id: ProductoId, boton: HTMLElement) => void
}

function LineaCarrito({ l, nuevo, carrito, agregar }: LineaCarritoProps) {
  const p = PRODUCTO[l.id]
  return (
    <div className={cx(s.cl, nuevo?.id === l.id && s.new)}>
      <MiniTub id={l.id} className={s.mt} />
      <div>
        <ProductName p={p} className={s.name} />
        <span className={s.ps}>
          {sublinea(p)} · {dinero(l.precio)} c/u
        </span>
        <button type="button" className={s.rm} aria-label={`Quitar ${p.completo}`} onClick={() => carrito.quitar(l.id)}>
          Quitar
        </button>
      </div>
      <div className={s.rt}>
        <span className={s.lp}>{dinero(l.importe)}</span>
        <span className={s.qty}>
          <button type="button" aria-label={`Quitar uno de ${p.completo}`} data-foco onClick={() => carrito.sumar(l.id, -1)}>
            −
          </button>
          <output aria-label={`Cantidad de ${p.completo}`}>{l.cantidad}</output>
          <button
            type="button"
            aria-label={`Agregar uno de ${p.completo}`}
            /* aria-disabled rather than disabled, so focus stays on it; at the limit the press only announces it */
            aria-disabled={carrito.cabeOtro(l.id) ? undefined : 'true'}
            onClick={(e) => agregar(l.id, e.currentTarget)}
          >
            +
          </button>
        </span>
      </div>
    </div>
  )
}

/** Cart: progress → lines → "Agrega otro producto" → leyenda; pinned below: totals → WhatsApp button → seller line. */
export function CartDrawer() {
  const carrito = useCarrito()
  const { agregar } = useAviso()
  const abierto = useCajon().cajon === 'carrito'
  const orden = useOrden()
  const { lineas, n, subtotal, envio, total } = carrito
  const [nuevo, setNuevo] = useState<{ id: ProductoId; k: number } | null>(null)
  const resto = orden.filter((p) => !carrito.cantidadDe(p.id))
  const ranuras = ranurasEnvio(n)

  /* view_cart once per opening, with the cart as it was opened */
  const carritoRef = useRef(carrito)
  carritoRef.current = carrito
  useEffect(() => {
    if (abierto) alVerCarrito(carritoRef.current)
  }, [abierto])

  const desdeCarrito = (id: ProductoId, boton: HTMLElement) => {
    agregar(id, boton)
    setNuevo({ id, k: Date.now() })
  }

  return (
    <Drawer id="carrito" cajon="carrito" titulo="Tu carrito" tituloId="cart-title" cerrarLabel="Cerrar carrito" className={s.cart}>
      <div className={s.body}>
        <div className={s.prog}>
          <p className={cx(!faltanEnvio(n) && s.free)}>{fraseEnvio(n, 'carrito')}</p>
          <div className={s.bar} aria-hidden="true">
            <i style={{ width: `${avanceEnvio(n) * 100}%` }} />
            {ranuras.slice(1).map((_, k) => (
              <b key={k} style={{ left: `${((k + 1) / ranuras.length) * 100}%` }} />
            ))}
          </div>
        </div>
        <div className={s.lines}>
          {n ? (
            lineas.map((l) => (
              <LineaCarrito
                key={nuevo?.id === l.id ? `${l.id}-${nuevo.k}` : l.id}
                l={l}
                nuevo={nuevo}
                carrito={carrito}
                agregar={agregar}
              />
            ))
          ) : (
            <div className={s.empty}>
              <b>Tu carrito está vacío</b>
              {fraseEnvio(0, 'vacio')}
            </div>
          )}
        </div>
        {resto.length > 0 && (
          <div className={s.xs}>
            <p className={s.xsH} id="xs-h">
              {fraseEnvio(n, 'sugerencia')}
            </p>
            <ul aria-labelledby="xs-h">
              {resto.map((p) => (
                <li key={p.id}>
                  <MiniTub id={p.id} className={s.xsMt} />
                  <div>
                    <ProductName p={p} className={s.xsName} />
                    <span className={s.ps}>
                      {p.sabor} · {p.contenidoNetoG} g · IVA incluido
                    </span>
                  </div>
                  <button
                    type="button"
                    className={s.xsAdd}
                    data-foco
                    aria-label={`Agregar ${p.completo} al carrito, ${dinero(precioDe(p.id))}`}
                    onClick={(e) => desdeCarrito(p.id, e.currentTarget)}
                  >
                    + Agregar <b>{dinero(precioDe(p.id))}</b>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Leyenda />
      </div>
      <div className={s.foot}>
        {n > 0 && (
          <dl className={s.sum}>
            <dt>Subtotal</dt>
            <dd>{dinero(subtotal)}</dd>
            <dt>Envío</dt>
            <dd>{envio ? dinero(envio) : 'Gratis'}</dd>
            <dt className={s.tot}>Total</dt>
            <dd className={s.tot}>{dinero(total)} MXN</dd>
            <dd className={s.iva}>IVA incluido</dd>
          </dl>
        )}
        <a
          className={cx(ui.btn, s.wa)}
          href={n ? waLink(textoPedido(carrito)) : '#'}
          target="_blank"
          rel="noopener"
          aria-disabled={n ? undefined : 'true'}
          tabIndex={n ? undefined : -1}
          data-pedido
          onClick={(e) => {
            if (!n) return e.preventDefault()
            alPedir(carrito)
          }}
        >
          <span>Finalizar pedido por WhatsApp</span>
        </a>
        <p className={s.seller}>
          Vende {RAZON_SOCIAL} · {DOMICILIO} · Tel./WhatsApp {TELEFONO} · {CORREO} ·{' '}
          <a href={AVISO_PRIVACIDAD} target="_blank" rel="noopener">
            Aviso de privacidad
          </a>
          .
        </p>
      </div>
    </Drawer>
  )
}
