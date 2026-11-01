/* Business data: price, shipping, seller and contact. Placeholders are marked; the owner confirms the final values. */

/** Placeholder price per product, MXN, IVA incluido (LFPC 7 Bis: show the total price). */
export const PRECIO = 1000
/** Placeholder shipping below ENVIO_GRATIS_DESDE products, MXN; free from there on (the rule is in pedido.ts). */
export const ENVIO = 500
export const ENVIO_GRATIS_DESDE = 3
/** Placeholder: most units of one product a cart takes. Larger orders go through WhatsApp directly. */
export const MAXIMO_POR_PRODUCTO = 10

/** Required legal notice (leyenda): under every price/CTA, in the cart and in the footer. Rendered with `.leyenda`. */
export const LEYENDA =
  'Este producto no es un medicamento. El consumo de este producto es responsabilidad de quien lo recomienda y de quien lo usa.'

export const MARCA = 'Perfect Genlabs'
export const RAZON_SOCIAL = 'Perfect Genlabs de México S.A. de C.V.'
/** In parts for the structured data (src/lib/seo.ts); DOMICILIO joins them as printed on the labels. */
export const DIRECCION = {
  calle: 'Porfirio Díaz No. 1000, Local 2',
  colonia: 'Centro',
  municipio: 'San Pedro Garza García',
  estado: 'Nuevo León',
  cp: '66230',
}
export const DOMICILIO = `${DIRECCION.calle}, ${DIRECCION.colonia}, ${DIRECCION.municipio}, ${DIRECCION.estado}, C.P. ${DIRECCION.cp}`
export const CIUDAD = 'San Pedro Garza García, N. L.'
export const TELEFONO = '81-8012-4362'
export const TEL_HREF = 'tel:+528180124362'
export const WHATSAPP = 'https://wa.me/528180124362'
export const CORREO = 'ventas@perfectgenlabs.com.mx'
export const FACEBOOK = { href: 'https://www.facebook.com/PerfectGenlabs', texto: 'Facebook /PerfectGenlabs' }
/** Hosted in this app (src/routes/aviso-privacidad.tsx); the old site's page tracked visitors without consent. */
export const AVISO_PRIVACIDAD = '/aviso-privacidad'
export const PERMISO_COFEPRIS = '[en trámite]'

/** Brand line with the founder placeholder (a fact about the team, never an endorsement). */
export const EQUIPO = {
  marca: MARCA,
  texto: `Marca mexicana de suplementos alimenticios · ${CIUDAD} Fundada por [Nombre], Lic. en Nutrición ([Institución]), Céd. Prof. [número].`,
}

export const MENSAJE_PREGUNTA = 'Hola, tengo una pregunta sobre sus productos.'
export const waLink = (texto: string) => `${WHATSAPP}?text=${encodeURIComponent(texto)}`

/** "$1,000": formatted by hand so server and browser always agree (no Intl/ICU differences during hydration). */
export const dinero = (n: number) => '$' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

export const productos = (n: number) => `${n} ${n === 1 ? 'producto' : 'productos'}`
