/* What every store page shares around its own header and <main>: the cart, drawer and add-confirmation state, then the
   footer, the phone cart bar, both drawers, the toast, the cookie banner and the add announcement. Mounted once by the
   _tienda layout route, so it outlives moving between the homepage and the product pages. */
import type { ReactNode } from 'react'
import { CartDrawer } from '#/drawers/CartDrawer'
import { CookieBanner } from '#/drawers/CookieBanner'
import { Scrim } from '#/drawers/Drawer'
import { LabelDrawer } from '#/drawers/LabelDrawer'
import { Toast } from '#/drawers/Toast'
import type { Producto } from '#/data/productos'
import { useEventosContacto } from '#/lib/medicion'
import { AvisoProvider, useAviso } from '#/state/aviso'
import { CajonProvider } from '#/state/cajon'
import { CarritoProvider } from '#/state/carrito'
import { OrdenProvider } from '#/state/orden'
import { Footer } from './Footer'
import { MobileBar } from './MobileBar'

/** `orden` is the product order the page shows (the cart's suggestions follow it); `children` are the header and <main>. */
export function Marco({ orden, children }: { orden: readonly Producto[]; children: ReactNode }) {
  useEventosContacto()
  return (
    <OrdenProvider value={orden}>
      <CarritoProvider>
        <CajonProvider>
          <AvisoProvider>
            {children}
            <Footer />
            <MobileBar />
            <Scrim />
            <Toast />
            <LabelDrawer />
            <CartDrawer />
            <CookieBanner />
            <Anuncio />
          </AvisoProvider>
        </CajonProvider>
      </CarritoProvider>
    </OrdenProvider>
  )
}

/** Screen-reader announcement after each add. */
function Anuncio() {
  const { anuncio } = useAviso()
  return (
    <div className="sr-only" aria-live="polite" data-cajon>
      {anuncio}
    </div>
  )
}
