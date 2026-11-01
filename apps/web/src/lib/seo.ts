/* Head tags for search engines and link previews: the canonical URL, Open Graph (WhatsApp, Facebook, X) and the schema.org
   structured data. Every URL points at the production origin, whichever host served the page, so staging previews and
   tracking parameters (?gclid, ?utm_…, ?orden=fijo) all fold into the one production URL. */
import { CORREO, DIRECCION, FACEBOOK, MARCA, RAZON_SOCIAL, TEL_HREF } from '#/data/negocio'
import { pedido, precioDe } from '#/data/pedido'
import type { Producto } from '#/data/productos'
import { imagenes } from '#/data/productos'
import { migasProducto, ORIGEN, rutaProducto } from '#/lib/sitio'

interface Imagen {
  ruta: string
  alt: string
}

/** The link-preview images, built by scripts/imagen-compartir.py (1200 × 630 JPEG): the four tubs, and one per product. */
const COMPARTIR: Imagen = { ruta: '/brand/compartir.jpg', alt: 'Los cuatro botes de Perfect Genlabs' }
const compartirDe = (p: Producto): Imagen => ({ ruta: `/brand/compartir-${p.id}.jpg`, alt: `Bote de ${p.completo}` })

interface Pagina {
  /** The page's path, as it appears in the sitemap. */
  ruta: string
  titulo: string
  descripcion: string
  imagen?: Imagen
}

/** A page's `head()`: title, description, canonical and Open Graph. X reads the og: tags too, so it only needs the card type. */
export function cabeza({ ruta, titulo, descripcion, imagen = COMPARTIR }: Pagina) {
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
      { property: 'og:image', content: ORIGEN + imagen.ruta },
      { property: 'og:image:type', content: 'image/jpeg' },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { property: 'og:image:alt', content: imagen.alt },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [{ rel: 'canonical', href: url }],
  }
}

/** A graph as a `head()` script. `<` is escaped so no string in it can close the tag. */
const script = (grafo: object[]) => ({
  type: 'application/ld+json',
  children: JSON.stringify({ '@context': 'https://schema.org', '@graph': grafo }).replace(/</g, '\\u003c'),
})

const ORGANIZACION = `${ORIGEN}/#organizacion`

const organizacion = {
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
}

/** The homepage's graph: the seller and the site. The products are marked up on their own pages, as Google asks (a
    Product on a page that lists several is a listing, not a product). */
export const jsonLd = script([
  organizacion,
  {
    '@type': 'WebSite',
    '@id': `${ORIGEN}/#sitio`,
    name: MARCA,
    url: `${ORIGEN}/`,
    inLanguage: 'es-MX',
    publisher: { '@id': ORGANIZACION },
  },
])

/** Shipping for one tub, the quantity an Offer describes: the envío of a pedido of that one tub, anywhere in Mexico (the
    free shipping from ENVIO_GRATIS_DESDE products is per order, which schema.org can't attach to a single product's
    offer). No delivery time or return policy until the owner confirms them. */
const envioUnBote = (p: Producto) => ({
  '@type': 'OfferShippingDetails',
  shippingRate: { '@type': 'MonetaryAmount', value: pedido([{ id: p.id, cantidad: 1 }]).envio.toFixed(2), currency: 'MXN' },
  shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'MX' },
})


/** A product page's `head()`: its own title, description and preview image, and a graph with the Product (Google requires
    it to match what the page shows, so it comes from the same data) and the breadcrumb the page shows. */
export function cabezaProducto(p: Producto) {
  const ruta = rutaProducto(p.id)
  const url = ORIGEN + ruta
  const cabecera = cabeza({
    ruta,
    titulo: `${p.completo} ${p.contenidoNetoG} g · ${MARCA}`,
    descripcion: `${p.denominacion}. ${p.dato} ${p.porciones} porciones de ${p.porcionG} g. Precio total con IVA; envío a todo México.`,
    imagen: compartirDe(p),
  })
  return {
    ...cabecera,
    scripts: [
      script([
        organizacion,
        {
          '@type': 'Product',
          '@id': `${url}#producto`,
          url,
          name: `${p.completo} ${p.contenidoNetoG} g`,
          description: `${p.denominacion}. ${p.dato}`,
          sku: p.id,
          image: ORIGEN + imagenes.tarjeta(p.id, 'webp', true),
          brand: { '@type': 'Brand', name: MARCA },
          weight: { '@type': 'QuantitativeValue', value: p.contenidoNetoG, unitCode: 'GRM' },
          offers: {
            '@type': 'Offer',
            url,
            price: precioDe(p.id).toFixed(2),
            priceCurrency: 'MXN',
            availability: 'https://schema.org/InStock',
            itemCondition: 'https://schema.org/NewCondition',
            seller: { '@id': ORGANIZACION },
            shippingDetails: envioUnBote(p),
          },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: migasProducto(p).map((m, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: m.nombre,
            item: ORIGEN + m.ruta,
          })),
        },
      ]),
    ],
  }
}
