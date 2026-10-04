/* Google Analytics 4 (gtag.js) and Microsoft Clarity behind a cookie banner, with Google Consent Mode v2.
   Staging and production run the same image, so the gate is the hostname at runtime: only the production domains load the
   tag, and staging/localhost visits never reach the reports. The visitor chooses two purposes separately: medición
   (analytics_storage) and publicidad (ad_storage, ad_user_data, ad_personalization: the property is linked to Google Ads,
   which imports begin_checkout as a conversion and builds remarketing audiences). Each stays denied until accepted: GA sets
   no cookies and only sends cookieless pings. Clarity (heatmaps and session recordings) is part of medición, but unlike GA it
   is not loaded at all until medición is accepted: its no-consent mode still records whole sessions, which is more than the
   banner's "avisos de visita". The choice is kept in localStorage and the banner reads it client-side.
   Umami, self-hosted on our Dokploy server, counts every visit whatever the visitor chose: it sets no cookies and stores
   nothing in the browser, so it needs no consent. It fills the gap GA leaves: GA keeps the cookieless pings out of its
   reports until the site sends ~1,000 of them a day. */
import { useEffect, useSyncExternalStore } from 'react'
import { PRECIO } from '#/data/negocio'
import type { ProductoId } from '#/data/productos'
import { PRODUCTO } from '#/data/productos'

export const GA_ID = 'G-EZWT7H1DXN'
export const CLARITY_ID = 'ys7ahjwlkg'
/** Self-hosted Umami (Dokploy, project "Perfect Genlabs"), website "perfect-genlabs". An empty ID leaves it out of the page. */
export const UMAMI_URL = 'https://datos.perfect-genlabs.com'
export const UMAMI_ID = 'b248a2bf-f297-4682-aa3e-3953d630e084'

/** Hostnames that count as real traffic. */
const PRODUCCION = ['perfect-genlabs.com', 'www.perfect-genlabs.com', 'perfectgenlabs.com.mx', 'www.perfectgenlabs.com.mx']

/** localStorage key holding the visitor's choice: 'medicion', 'publicidad', 'medicion publicidad' or 'ninguna'.
    'si' / 'no' are from before the advertising choice: 'si' still grants analytics, but the banner asks again. */
const CLAVE = 'pgl-cookies'

export type Consentimiento = { medicion: boolean; publicidad: boolean }

/* Umami's tracker (~3 KB) loads with gtag.js, on the same deferred trigger, so it costs Lighthouse nothing either. It
   sends its own pageview once loaded; events fired before that wait in umamiCola. */
const umamiSnippet = `
  window.umamiCola = [];
  const cargarUmami = () => {
    const s = document.createElement('script');
    s.async = true;
    s.src = '${UMAMI_URL}/script.js';
    s.dataset.websiteId = '${UMAMI_ID}';
    s.onload = () => {
      for (const [n, d] of window.umamiCola || []) umami.track(n, d);
      window.umamiCola = undefined;
    };
    /* blocked or down: stop queueing */
    s.onerror = () => { window.umamiCola = undefined; };
    document.head.appendChild(s);
  };`

/** Inline <head> script: Google's snippet with the consent default set before `config`, wrapped in the hostname check.
    The site is one route, so the default page_view is enough. It also defines `cargarClarity`, so only production can load
    Clarity; elegirCookies calls it when medición is accepted later. */
export const gaSnippet = `
if (${JSON.stringify(PRODUCCION)}.includes(location.hostname)) {
  let v = '';
  try { v = localStorage.getItem('${CLAVE}') || ''; } catch (e) {}
  const m = v === 'si' || v.includes('medicion') ? 'granted' : 'denied';
  const p = v.includes('publicidad') ? 'granted' : 'denied';
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { dataLayer.push(arguments); };
  gtag('consent', 'default', { analytics_storage: m, ad_storage: p, ad_user_data: p, ad_personalization: p });
  /* without ad consent, strip ad click IDs (gclid) from the pings too */
  gtag('set', 'ads_data_redaction', true);
  gtag('js', new Date());
  gtag('config', '${GA_ID}');
  window.cargarClarity = () => {
    if (window.clarity) return;
    window.clarity = function () { (clarity.q = clarity.q || []).push(arguments); };
    /* we don't use Microsoft Ads, so Clarity never gets ad consent (its MUID cookie) */
    clarity('consentv2', { analytics_Storage: 'granted', ad_Storage: 'denied' });
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.clarity.ms/tag/${CLARITY_ID}';
    document.head.appendChild(s);
  };${UMAMI_ID ? umamiSnippet : ''}
  /* gtag.js (~190 KB) waits for the visitor's first scroll, tap or key, or 4 s after the load event, whichever comes first;
     dataLayer queues the page_view and any events until then. Loading it at the load event put it inside the window
     Lighthouse's simulated LCP counts (its unthrottled headless pass paints late), costing ~10 points on mobile. A visitor
     who leaves within 4 s without touching the page is not counted. */
  const EVENTOS = ['scroll', 'pointerdown', 'keydown', 'touchstart'];
  let cargado = false;
  const cargar = () => {
    if (cargado) return;
    cargado = true;
    for (const e of EVENTOS) removeEventListener(e, cargar, true);
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=${GA_ID}';
    document.head.appendChild(s);
    if (m === 'granted') cargarClarity();${UMAMI_ID ? '\n    cargarUmami();' : ''}
  };
  for (const e of EVENTOS) addEventListener(e, cargar, { capture: true, passive: true, once: true });
  const despues = () => setTimeout(cargar, 4000);
  if (document.readyState === 'complete') despues();
  else addEventListener('load', despues, { once: true });
}
`

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
    clarity?: (...args: unknown[]) => void
    cargarClarity?: () => void
    umami?: { track: (nombre: string, datos?: Record<string, unknown>) => void }
    umamiCola?: Array<[nombre: string, datos: Record<string, unknown>]>
  }
}

function leer() {
  try {
    return localStorage.getItem(CLAVE) ?? ''
  } catch {
    return ''
  }
}

/** Nothing stored, or a choice made before the advertising option existed. */
const pendiente = (v: string) => v === '' || v === 'si' || v === 'no'

/** First-party cookies by prefix (_ga* for GA, _gcl* for Ads, _cl* for Clarity). They live on the widest domain gtag could set, so try every
    suffix of the hostname. */
function borrarCookies(prefijo: string) {
  const partes = location.hostname.split('.')
  const dominios = partes.map((_, i) => partes.slice(i).join('.'))
  for (const c of document.cookie.split(';')) {
    const nombre = c.split('=')[0].trim()
    if (!nombre.startsWith(prefijo)) continue
    for (const d of ['', ...dominios.map((x) => `; domain=.${x}`)]) {
      document.cookie = `${nombre}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d}`
    }
  }
}

/* A tiny store: the banner shows while there is no choice, or after the footer link reopens it. */
let abierto = false
let cargado = false
let guardado = ''
const oyentes = new Set<() => void>()
const avisar = () => oyentes.forEach((f) => f())

/** 'nuevo' = no choice yet, 'reabierto' = opened from a link, 'oculto' = hidden. */
export type EstadoBanner = 'nuevo' | 'reabierto' | 'oculto'

function estado(): EstadoBanner {
  if (!cargado) {
    guardado = leer()
    cargado = true
  }
  return abierto ? 'reabierto' : pendiente(guardado) ? 'nuevo' : 'oculto'
}

/** The current choice, to prefill the checkboxes. */
export function cookiesElegidas(): Consentimiento {
  estado()
  return { medicion: guardado === 'si' || guardado.includes('medicion'), publicidad: guardado.includes('publicidad') }
}

export function elegirCookies(c: Consentimiento) {
  const v = [c.medicion && 'medicion', c.publicidad && 'publicidad'].filter(Boolean).join(' ') || 'ninguna'
  try {
    localStorage.setItem(CLAVE, v)
  } catch {
    /* private mode: the choice lasts until the tab closes */
  }
  guardado = v
  cargado = true
  abierto = false
  const m = c.medicion ? 'granted' : 'denied'
  const p = c.publicidad ? 'granted' : 'denied'
  window.gtag?.('consent', 'update', { analytics_storage: m, ad_storage: p, ad_user_data: p, ad_personalization: p })
  if (c.medicion) window.cargarClarity?.()
  else {
    /* Clarity deletes its cookies and would go on recording without them until the next page load, so stop it too */
    window.clarity?.('consent', false)
    window.clarity?.('stop')
    borrarCookies('_ga')
    borrarCookies('_cl')
  }
  if (!c.publicidad) borrarCookies('_gcl')
  avisar()
}

/** Footer link: show the banner again, with the checkboxes, so the visitor can change their choice. */
export function reabrirCookies() {
  abierto = true
  avisar()
}

/** Hidden on the server and during hydration, so the SSR markup never includes the banner. */
export function useBannerCookies() {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    estado,
    (): EstadoBanner => 'oculto',
  )
}

/* Events. GA4's recommended ecommerce names, so its ecommerce reports fill in. No-ops off production (no gtag). The same
   names go to Clarity as custom events, to filter recordings (say, sessions with begin_checkout or remove_from_cart), and
   to Umami with the GA params flattened. */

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
  window.clarity?.('event', nombre)
  const datos = datosUmami(params)
  if (window.umami) window.umami.track(nombre, datos)
  else window.umamiCola?.push([nombre, datos])
}

/** Umami event data is flat, so the GA items become one string, say "colageno x2, electrolitos x1". All prices are MXN. */
function datosUmami({ items, currency: _, ...resto }: Record<string, unknown>) {
  if (!Array.isArray(items)) return resto
  return { ...resto, productos: items.map((i: ReturnType<typeof itemGa>) => `${i.item_id} x${i.quantity}`).join(', ') }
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
