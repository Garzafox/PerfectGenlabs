/* Head tags for search engines and link previews: the canonical URL, Open Graph (WhatsApp, Facebook, X) and the schema.org
   structured data. Every URL points at the production origin, whichever host served the page, so staging previews and
   tracking parameters (?gclid, ?utm_…, ?orden=fijo) all fold into the one production URL. */
import { CORREO, DIRECCION, ENVIO, FACEBOOK, MARCA, PRECIO, RAZON_SOCIAL, TEL_HREF } from '#/data/negocio'
import { PRODUCTOS, imagenes } from '#/data/productos'
import type { FileRoutesByFullPath } from '#/routeTree.gen'
import { ORIGEN } from '#/lib/sitio'

/** The link-preview image, built by scripts/imagen-compartir.py. */
const COMPARTIR = { ruta: '/brand/compartir.jpg', ancho: 1200, alto: 630, alt: 'Los cuatro botes de Perfect Genlabs' }

interface Pagina {
  ruta: keyof FileRoutesByFullPath
  titulo: string
  descripcion: string
}

/** A page's `head()`: title, description, canonical and Open Graph. X reads the og: tags too, so it only needs the card type. */
export function cabeza({ ruta, titulo, descripcion }: Pagina) {
  const url = ORIGEN + ruta
  return {
    meta: [
      { title: titulo },
      { name: 'description', content: descripcion },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: MARCA },
      { property: 'og:locale', content: 'es_MX' },
      { property: 'og:url', content: url },
      { property: 'og:title', content: titulo },
      { property: 'og:description', content: descripcion },
      { property: 'og:image', content: ORIGEN + COMPARTIR.ruta },
      { property: 'og:image:type', content: 'image/jpeg' },
      { property: 'og:image:width', content: String(COMPARTIR.ancho) },
      { property: 'og:image:height', content: String(COMPARTIR.alto) },
      { property: 'og:image:alt', content: COMPARTIR.alt },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [{ rel: 'canonical', href: url }],
  }
}

const ORGANIZACION = `${ORIGEN}/#organizacion`

/** Shipping for one tub, the quantity an Offer describes: ENVIO anywhere in Mexico (the free shipping from
    ENVIO_GRATIS_DESDE products is per order, which schema.org can't attach to a single product's offer). No delivery
    time or return policy until the owner confirms them. */
const ENVIO_UN_BOTE = {
  '@type': 'OfferShippingDetails',
  shippingRate: { '@type': 'MonetaryAmount', value: ENVIO.toFixed(2), currency: 'MXN' },
  shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'MX' },
}

/** schema.org graph for the homepage: the seller, the site and one Product per tub. Google requires it to match what the
    page shows, so everything comes from the same data the sections render. */
const datosEstructurados = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': ORGANIZACION,
      name: MARCA,
      legalName: RAZON_SOCIAL,
      url: `${ORIGEN}/`,
      /* Google wants a logo of at least 112×112 px; the wordmark in /brand is 153×42 */
      logo: `${ORIGEN}/favicon/android-icon-192x192.png`,
      telephone: TEL_HREF.replace('tel:', ''),
      email: CORREO,
      address: {
        '@type': 'PostalAddress',
        streetAddress: `${DIRECCION.calle}, ${DIRECCION.colonia}`,
        addressLocality: DIRECCION.municipio,
        addressRegion: DIRECCION.estado,
        postalCode: DIRECCION.cp,
        addressCountry: 'MX',
      },
      sameAs: [FACEBOOK.href],
    },
    {
      '@type': 'WebSite',
      '@id': `${ORIGEN}/#sitio`,
      name: MARCA,
      url: `${ORIGEN}/`,
      inLanguage: 'es-MX',
      publisher: { '@id': ORGANIZACION },
    },
    ...PRODUCTOS.map((p) => ({
      '@type': 'Product',
      '@id': `${ORIGEN}/#${p.id}`,
      name: `${p.completo} ${p.contenidoNetoG} g`,
      description: `${p.denominacion}. ${p.dato}`,
      sku: p.id,
      image: ORIGEN + imagenes.tarjeta(p.id, 'webp', true),
      brand: { '@type': 'Brand', name: MARCA },
      weight: { '@type': 'QuantitativeValue', value: p.contenidoNetoG, unitCode: 'GRM' },
      offers: {
        '@type': 'Offer',
        url: `${ORIGEN}/`,
        price: PRECIO.toFixed(2),
        priceCurrency: 'MXN',
        availability: 'https://schema.org/InStock',
        itemCondition: 'https://schema.org/NewCondition',
        seller: { '@id': ORGANIZACION },
        shippingDetails: ENVIO_UN_BOTE,
      },
    })),
  ],
}

/** The graph as a `head()` script. `<` is escaped so no string in it can close the tag. */
export const jsonLd = {
  type: 'application/ld+json',
  children: JSON.stringify(datosEstructurados).replace(/</g, '\\u003c'),
}
