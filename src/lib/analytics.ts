/* Google Analytics 4 (gtag.js) behind a cookie banner, with Google Consent Mode v2.
   Staging and production run the same image, so the gate is the hostname at runtime: only the production domains load the
   tag, and staging/localhost visits never reach the reports. Until the visitor accepts, analytics_storage stays denied: GA
   sets no cookies and only sends cookieless pings. The choice is kept in localStorage and the banner reads it client-side. */
import { useEffect, useSyncExternalStore } from 'react'
import { PRECIO } from '#/data/negocio'
import type { ProductoId } from '#/data/productos'
import { PRODUCTO } from '#/data/productos'

export const GA_ID = 'G-EZWT7H1DXN'

/** Hostnames that count as real traffic. */
const PRODUCCION = ['perfect-genlabs.com', 'www.perfect-genlabs.com', 'perfectgenlabs.com.mx', 'www.perfectgenlabs.com.mx']

/** localStorage key holding the visitor's choice. */
const CLAVE = 'pgl-cookies'

export type Consentimiento = 'si' | 'no'

/** Inline <head> script: Google's snippet with the consent default set before `config`, wrapped in the hostname check.
    The site is one route, so the default page_view is enough. */
export const gaSnippet = `
if (${JSON.stringify(PRODUCCION)}.includes(location.hostname)) {
  let elegido = null;
  try { elegido = localStorage.getItem('${CLAVE}'); } catch (e) {}
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { dataLayer.push(arguments); };
  gtag('consent', 'default', {
    analytics_storage: elegido === 'si' ? 'granted' : 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  gtag('js', new Date());
  gtag('config', '${GA_ID}');
  /* gtag.js (~180 KB) waits for the load event so it never competes with the first render; dataLayer queues until then */
  const cargar = () => {
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=${GA_ID}';
    document.head.appendChild(s);
  };
  if (document.readyState === 'complete') cargar();
  else addEventListener('load', () => setTimeout(cargar, 0), { once: true });
}
`

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
  }
}

function leer(): Consentimiento | null {
  try {
    const v = localStorage.getItem(CLAVE)
    return v === 'si' || v === 'no' ? v : null
  } catch {
    return null
  }
}

/** GA's own cookies (_ga, _ga_<id>) live on the widest domain it could set, so try every suffix of the hostname. */
function borrarCookiesGa() {
  const partes = location.hostname.split('.')
  const dominios = partes.map((_, i) => partes.slice(i).join('.'))
  for (const c of document.cookie.split(';')) {
    const nombre = c.split('=')[0].trim()
    if (!nombre.startsWith('_ga')) continue
    for (const d of ['', ...dominios.map((x) => `; domain=.${x}`)]) {
      document.cookie = `${nombre}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d}`
    }
  }
}

/* A tiny store: the banner shows while there is no choice, or after the footer link reopens it. */
let abierto = false
let cargado = false
let elegido: Consentimiento | null = null
const oyentes = new Set<() => void>()
const avisar = () => oyentes.forEach((f) => f())

function visible() {
  if (!cargado) {
    elegido = leer()
    cargado = true
  }
  return abierto || elegido === null
}

export function elegirCookies(v: Consentimiento) {
  try {
    localStorage.setItem(CLAVE, v)
  } catch {
    /* private mode: the choice lasts until the tab closes */
  }
  elegido = v
  cargado = true
  abierto = false
  window.gtag?.('consent', 'update', { analytics_storage: v === 'si' ? 'granted' : 'denied' })
  if (v === 'no') borrarCookiesGa()
  avisar()
}

/** Footer link: show the banner again so the visitor can change their choice. */
export function reabrirCookies() {
  abierto = true
  avisar()
}

/** Whether the banner is up. False on the server and during hydration, so the SSR markup never includes it. */
export function useBannerCookies() {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    visible,
    () => false,
  )
}

/* Events. GA4's recommended ecommerce names, so its ecommerce reports fill in. No-ops off production (no gtag). */

/** One cart line as a GA4 item. */
export const itemGa = (id: ProductoId, cantidad: number) => ({
  item_id: id,
  item_name: PRODUCTO[id].completo,
  price: PRECIO,
  quantity: cantidad,
})

/** add_to_cart, remove_from_cart, view_item, view_cart, begin_checkout, contact … */
export function evento(nombre: string, params: Record<string, unknown> = {}) {
  window.gtag?.('event', nombre, params)
}

/** Event for a cart change of `delta` units of one product (positive adds, negative removes). */
export function eventoCarrito(id: ProductoId, delta: number) {
  if (!delta) return
  const n = Math.abs(delta)
  evento(delta > 0 ? 'add_to_cart' : 'remove_from_cart', { currency: 'MXN', value: n * PRECIO, items: [itemGa(id, n)] })
}

const METODO: Array<[test: (href: string) => boolean, metodo: string]> = [
  [(h) => h.startsWith('tel:'), 'telefono'],
  [(h) => h.startsWith('mailto:'), 'correo'],
  [(h) => h.includes('wa.me/'), 'whatsapp'],
]

/** `contact` for every phone, email and WhatsApp link on the page, wherever it is. The order button (`data-pedido`) is begin_checkout instead. */
export function useEventosContacto() {
  useEffect(() => {
    const clic = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]')
      if (!a || a.hasAttribute('data-pedido')) return
      const href = a.getAttribute('href') ?? ''
      const m = METODO.find(([t]) => t(href))
      if (m) evento('contact', { method: m[1] })
    }
    document.addEventListener('click', clic, true)
    return () => document.removeEventListener('click', clic, true)
  }, [])
}
