import { useEffect, useRef, useState } from 'react'
import { Leyenda } from '#/components/Leyenda'
import { MiniTub } from '#/components/MiniTub'
import { ProductName } from '#/components/ProductName'
import {
  AVISO_PRIVACIDAD,
  CORREO,
  DOMICILIO,
  dinero,
  ENVIO_GRATIS_DESDE,
  mensajeEnvio,
  PRECIO,
  RAZON_SOCIAL,
  TELEFONO,
  waLink,
} from '#/data/negocio'
import type { ProductoId } from '#/data/productos'
import { PRODUCTO, sublinea } from '#/data/productos'
import { evento, itemGa } from '#/lib/analytics'
import { cx } from '#/lib/cx'
import type { Linea } from '#/state/carrito'
import { useCarrito } from '#/state/carrito'
import { useOrden } from '#/state/orden'
import { useUi } from '#/state/ui'
import ui from '#/components/ui.module.css'
import { Drawer } from './Drawer'
import s from './CartDrawer.module.css'

/** The WhatsApp order message: lines, subtotal, shipping, total. */
export function textoPedido(lineas: readonly Linea[], subtotal: number, envio: number, total: number) {
  return [
    'Hola, quiero hacer este pedido:',
    ...lineas.map((l) => `- ${l.cantidad} × ${PRODUCTO[l.id].completo} (${dinero(l.cantidad * PRECIO)})`),
    `Subtotal: ${dinero(subtotal)}`,
    `Envío: ${envio ? dinero(envio) : 'gratis'}`,
    `Total: ${dinero(total)} MXN (IVA incluido)`,
  ].join('\n')
}

/** Cart: progress → lines → "Agrega otro producto" → leyenda; pinned below: totals → WhatsApp button → seller line. */
export function CartDrawer() {
  const carrito = useCarrito()
  const { agregar, cajon } = useUi()
  const orden = useOrden()
  const { lineas, n, subtotal, envio, total } = carrito
  const cuerpo = useRef<HTMLDivElement>(null)
  const [nuevo, setNuevo] = useState<{ id: ProductoId; k: number } | null>(null)
  const resto = orden.filter((p) => !carrito.cantidadDe(p.id))

  /* lines re-render as the cart changes: if the focused control disappeared (last unit removed, product moved from the
     cross-sell into the lines), put focus on the next sensible control so keyboard users don't fall to <body> */
  const prevN = useRef(lineas.length)
  useEffect(() => {
    const cambio = prevN.current !== lineas.length
    prevN.current = lineas.length
    if (!cambio || cajon !== 'carrito') return
    const a = document.activeElement
    if (a && a !== document.body && cuerpo.current?.contains(a)) return
    const d = cuerpo.current?.closest('[data-cajon]')
    const destino = d?.querySelector<HTMLElement>(`.${s.qty} button`) ?? d?.querySelector<HTMLElement>(`.${s.xsAdd}`) ?? d?.querySelector<HTMLElement>('button')
    destino?.focus({ preventScroll: true })
  }, [lineas.length, cajon])

  const desdeCarrito = (id: ProductoId, boton: HTMLElement) => {
    agregar(id, boton)
    setNuevo({ id, k: Date.now() })
  }

  return (
    <Drawer id="carrito" cajon="carrito" titulo="Tu carrito" tituloId="cart-title" cerrarLabel="Cerrar carrito" className={s.cart}>
      <div className={s.body} ref={cuerpo}>
        <div className={s.prog}>
          <p className={cx(n >= ENVIO_GRATIS_DESDE && s.free)}>{mensajeEnvio(n)}</p>
          <div className={s.bar} aria-hidden="true">
            <i style={{ width: `${Math.min(100, (n / ENVIO_GRATIS_DESDE) * 100)}%` }} />
          </div>
        </div>
        <div className={s.lines}>
          {n ? (
            lineas.map((l) => {
              const p = PRODUCTO[l.id]
              return (
                <div className={cx(s.cl, nuevo?.id === l.id && s.new)} key={nuevo?.id === l.id ? `${l.id}-${nuevo.k}` : l.id}>
                  <MiniTub id={l.id} className={s.mt} />
                  <div>
                    <ProductName p={p} className={s.name} />
                    <span className={s.ps}>
                      {sublinea(p)} · {dinero(PRECIO)} c/u
                    </span>
                    <button type="button" className={s.rm} aria-label={`Quitar ${p.completo}`} onClick={() => carrito.quitar(l.id)}>
                      Quitar
                    </button>
                  </div>
                  <div className={s.rt}>
                    <span className={s.lp}>{dinero(l.cantidad * PRECIO)}</span>
                    <span className={s.qty}>
                      <button type="button" aria-label={`Quitar uno de ${p.completo}`} onClick={() => carrito.cambiar(l.id, l.cantidad - 1)}>
                        −
                      </button>
                      <output aria-label={`Cantidad de ${p.completo}`}>{l.cantidad}</output>
                      <button type="button" aria-label={`Agregar uno de ${p.completo}`} onClick={() => carrito.cambiar(l.id, l.cantidad + 1)}>
                        +
                      </button>
                    </span>
                  </div>
                </div>
              )
            })
          ) : (
            <div className={s.empty}>
              <b>Tu carrito está vacío</b>Elige abajo o desde la tienda. Con {ENVIO_GRATIS_DESDE} productos, el envío es gratis.
            </div>
          )}
        </div>
        {resto.length > 0 && (
          <div className={s.xs}>
            <p className={s.xsH} id="xs-h">
              {n === 0
                ? `Elige tus productos · envío gratis al comprar ${ENVIO_GRATIS_DESDE}`
                : n < ENVIO_GRATIS_DESDE
                  ? `Agrega ${ENVIO_GRATIS_DESDE - n} más y tu envío es gratis`
                  : 'Agrega otro producto'}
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
                    aria-label={`Agregar ${p.completo} al carrito, ${dinero(PRECIO)}`}
                    onClick={(e) => desdeCarrito(p.id, e.currentTarget)}
                  >
                    + Agregar <b>{dinero(PRECIO)}</b>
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
            <dt className={s.iva}>IVA incluido</dt>
          </dl>
        )}
        <a
          className={cx(ui.btn, s.wa)}
          href={n ? waLink(textoPedido(lineas, subtotal, envio, total)) : '#'}
          target="_blank"
          rel="noopener"
          aria-disabled={n ? undefined : 'true'}
          tabIndex={n ? undefined : -1}
          data-pedido
          onClick={(e) => {
            if (!n) return e.preventDefault()
            evento('begin_checkout', { currency: 'MXN', value: subtotal, items: lineas.map((l) => itemGa(l.id, l.cantidad)) })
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
