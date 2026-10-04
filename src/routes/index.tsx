import { useMemo } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { CartDrawer } from '#/drawers/CartDrawer'
import { CookieBanner } from '#/drawers/CookieBanner'
import { Scrim } from '#/drawers/Drawer'
import { LabelDrawer } from '#/drawers/LabelDrawer'
import { Toast } from '#/drawers/Toast'
import { ENVIO_GRATIS } from '#/data/pedido'
import { PRODUCTO } from '#/data/productos'
import { useEventosContacto } from '#/lib/medicion'
import { ordenProductos, validarBusqueda } from '#/lib/orden'
import { SECCION } from '#/lib/secciones'
import { cabeza, jsonLd } from '#/lib/seo'
import { Etiqueta } from '#/sections/etiqueta/Etiqueta'
import { Footer } from '#/sections/Footer'
import { Header } from '#/sections/Header'
import { Ingredientes } from '#/sections/ingredientes/Ingredientes'
import { MobileBar } from '#/sections/MobileBar'
import { Preparar } from '#/sections/preparar/Preparar'
import { ContactoMovil } from '#/sections/preguntas/ContactoMovil'
import { PreguntasContacto } from '#/sections/preguntas/PreguntasContacto'
import { PreguntasMovil } from '#/sections/preguntas/PreguntasMovil'
import { Tablero } from '#/sections/tablero/Tablero'
import { Tienda } from '#/sections/tienda/Tienda'
import { CarritoProvider } from '#/state/carrito'
import { AvisoProvider, useAviso } from '#/state/aviso'
import { CajonProvider } from '#/state/cajon'
import { OrdenProvider } from '#/state/orden'
import s from './index.module.css'

export const Route = createFileRoute('/')({
  validateSearch: validarBusqueda,
  loaderDeps: ({ search }) => ({ fijo: search.orden === 'fijo' }),
  /* shuffled on the server for each page load; the client hydrates with the same order (dehydrated loader data) */
  loader: ({ deps }) => ({ orden: ordenProductos(deps.fijo) }),
  staleTime: Infinity,
  head: () => ({
    ...cabeza({
      ruta: '/',
      titulo: 'Perfect Genlabs · Suplementos alimenticios en polvo',
      descripcion: `Creatina, Electrolitos Citrus Punch, Colágeno sin sabor y Colágeno Berry: suplementos alimenticios en polvo hechos en México. Precio total con IVA en cada producto. ${ENVIO_GRATIS}`,
    }),
    scripts: [jsonLd],
  }),
  component: Inicio,
})

function Inicio() {
  const { orden } = Route.useLoaderData()
  const productos = useMemo(() => orden.map((id) => PRODUCTO[id]), [orden])
  useEventosContacto()
  return (
    <OrdenProvider value={productos}>
      <CarritoProvider>
        <CajonProvider>
          <AvisoProvider>
            <a className={s.skip} href={`#${SECCION.tienda}`}>
              Saltar a la tienda
            </a>
            <Header />
            <main>
              <Tienda />
              <Tablero />
              <Etiqueta />
              <Ingredientes />
              <Preparar />
              <PreguntasMovil />
              <PreguntasContacto />
              <ContactoMovil />
            </main>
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
