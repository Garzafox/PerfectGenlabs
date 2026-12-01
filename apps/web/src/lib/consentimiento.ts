/* Which tags load, under which consent: Google Analytics 4 (gtag.js) and Microsoft Clarity behind the cookie banner, with
   Google Consent Mode v2, and Umami, which needs none.
   Staging and production run the same image, so the gate is the hostname at runtime: only the production domains load the
   tags, and staging/localhost visits never reach the reports. The visitor chooses two purposes separately: medición
   (analytics_storage) and publicidad (ad_storage, ad_user_data, ad_personalization: the property is linked to Google Ads,
   which imports begin_checkout as a conversion and builds remarketing audiences). Each stays denied until accepted: GA sets
   no cookies and only sends cookieless pings. Clarity (heatmaps and session recordings) is part of medición, but unlike GA it
   is not loaded at all until medición is accepted: its no-consent mode still records whole sessions, which is more than the
   banner's "avisos de visita". The choice is kept in localStorage and the banner reads it client-side.
   Umami, self-hosted on our Dokploy server, counts every visit whatever the visitor chose: it sets no cookies and stores
   nothing in the browser, so it needs no consent. It fills the gap GA leaves: GA keeps the cookieless pings out of its
   reports until the site sends ~1,000 of them a day.
   What a choice allows is decided in one place, `permisos`, and Clarity is switched by one function, `ponerClarity`: the
   inline <head> script (snippetHead) embeds both, so the first page load and a later change in the banner can't disagree. */
import { useSyncExternalStore } from 'react'
import { esHostProduccion, HOSTS_PRODUCCION } from '#/lib/sitio'

export const GA_ID = 'G-EZWT7H1DXN'
export const CLARITY_ID = 'ys7ahjwlkg'
/** Self-hosted Umami (Dokploy, project "Perfect Genlabs"), website "perfect-genlabs". An empty ID leaves it out of the page. */
export const UMAMI_URL = 'https://datos.perfect-genlabs.com'
export const UMAMI_ID = 'b248a2bf-f297-4682-aa3e-3953d630e084'

/** localStorage key holding the visitor's choice: 'medicion', 'publicidad', 'medicion publicidad' or 'ninguna'.
    'si' / 'no' are from before the advertising choice: 'si' still grants analytics, but the banner asks again. */
const CLAVE = 'pgl-cookies'

export type Consentimiento = { medicion: boolean; publicidad: boolean }

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[] }
    umami?: { track: (nombre: string, datos?: Record<string, unknown>) => void }
    umamiCola?: Array<[nombre: string, datos: Record<string, unknown>]>
  }
}

/* The next three functions also run inline in <head>, where their source is embedded: they must not use anything outside
   their own parameters and the browser's globals. */

/** The stored value as a choice. */
export function leerEleccion(v: string): Consentimiento {
  return { medicion: v === 'si' || v.includes('medicion'), publicidad: v.includes('publicidad') }
}

/** What a choice allows: its Google Consent Mode v2 fields, whether Clarity may record (it is part of medición), and the
    first-party cookies that must go (_ga* for GA and _cl* for Clarity without medición, _gcl* for Ads without publicidad). */
export function permisos(c: Consentimiento) {
  const m = c.medicion ? 'granted' : 'denied'
  const p = c.publicidad ? 'granted' : 'denied'
  const borrar: string[] = []
  if (!c.medicion) borrar.push('_ga', '_cl')
  if (!c.publicidad) borrar.push('_gcl')
  return {
    google: { analytics_storage: m, ad_storage: p, ad_user_data: p, ad_personalization: p },
    clarity: c.medicion,
    borrar,
  }
}

/** Starts or stops Clarity. Started, it loads once, or, if it was stopped earlier on this page, gets consent back and starts
    again. Stopped, it deletes its cookies and would go on recording without them until the next page load, so it is told to
    stop too. We don't use Microsoft Ads, so Clarity never gets ad consent (its MUID cookie). */
export function ponerClarity(id: string, graba: boolean) {
  if (!graba) {
    window.clarity?.('consent', false)
    window.clarity?.('stop')
    return
  }
  if (window.clarity) {
    window.clarity('consentv2', { analytics_Storage: 'granted', ad_Storage: 'denied' })
    window.clarity('start')
    return
  }
  const cola: NonNullable<Window['clarity']> = function () {
    ;(cola.q = cola.q || []).push(arguments)
  }
  window.clarity = cola
  window.clarity('consentv2', { analytics_Storage: 'granted', ad_Storage: 'denied' })
  const s = document.createElement('script')
  s.async = true
  s.src = 'https://www.clarity.ms/tag/' + id
  document.head.appendChild(s)
}

interface Arranque {
  produccion: string[]
  clave: string
  ga: string
  clarity: string
  umami: { url: string; id: string } | null
}

/** The <head> script: Google's snippet with the consent default set before `config`, wrapped in the hostname check. Only the
    first page view is sent from here; moving between the homepage and the product pages inside the app is counted by GA4's
    enhanced measurement ("page changes based on browser history events", on in the stream's settings), and Clarity and
    Umami follow history changes on their own. Embedded by source, like the functions it is passed. */
function arrancar(a: Arranque, leer: typeof leerEleccion, permitir: typeof permisos, clarity: typeof ponerClarity) {
  if (!a.produccion.includes(location.hostname)) return
  const guardado = function () {
    try {
      return localStorage.getItem(a.clave) || ''
    } catch {
      return ''
    }
  }
  const permite = permitir(leer(guardado()))
  const capa = (window.dataLayer = window.dataLayer || [])
  window.gtag = function () {
    capa.push(arguments)
  }
  window.gtag('consent', 'default', permite.google)
  /* without ad consent, strip ad click IDs (gclid) from the pings too */
  window.gtag('set', 'ads_data_redaction', true)
  window.gtag('js', new Date())
  window.gtag('config', a.ga)
  /* Umami's tracker (~3 KB) loads with gtag.js, on the same deferred trigger, so it costs Lighthouse nothing either. It
     sends its own pageview once loaded; events fired before that wait in umamiCola. */
  if (a.umami) window.umamiCola = []
  /* gtag.js (~190 KB) waits for the visitor's first scroll, tap or key, or 4 s after the load event, whichever comes first;
     dataLayer queues the page_view and any events until then. Loading it at the load event put it inside the window
     Lighthouse's simulated LCP counts (its unthrottled headless pass paints late), costing ~10 points on mobile. A visitor
     who leaves within 4 s without touching the page is not counted. */
  const eventos = ['scroll', 'pointerdown', 'keydown', 'touchstart']
  let cargado = false
  const cargar = function () {
    if (cargado) return
    cargado = true
    for (const e of eventos) removeEventListener(e, cargar, true)
    const s = document.createElement('script')
    s.async = true
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + a.ga
    document.head.appendChild(s)
    /* read again: the visitor may have changed their choice in the banner since the page loaded */
    if (permitir(leer(guardado())).clarity) clarity(a.clarity, true)
    if (a.umami) {
      const u = document.createElement('script')
      u.async = true
      u.src = a.umami.url + '/script.js'
      u.dataset.websiteId = a.umami.id
      u.onload = function () {
        const umami = window.umami
        if (umami) for (const [n, d] of window.umamiCola || []) umami.track(n, d)
        window.umamiCola = undefined
      }
      /* blocked or down: stop queueing */
      u.onerror = function () {
        window.umamiCola = undefined
      }
      document.head.appendChild(u)
    }
  }
  for (const e of eventos) addEventListener(e, cargar, { capture: true, passive: true, once: true })
  const despues = function () {
    setTimeout(cargar, 4000)
  }
  if (document.readyState === 'complete') despues()
  else addEventListener('load', despues, { once: true })
}

const ARRANQUE: Arranque = {
  produccion: [...HOSTS_PRODUCCION],
  clave: CLAVE,
  ga: GA_ID,
  clarity: CLARITY_ID,
  umami: UMAMI_ID ? { url: UMAMI_URL, id: UMAMI_ID } : null,
}

/** Inline <head> script (src/routes/__root.tsx). */
export const snippetHead = `(${arrancar.toString()})(${JSON.stringify(ARRANQUE)}, ${leerEleccion.toString()}, ${permisos.toString()}, ${ponerClarity.toString()})`

function leer() {
  try {
    return localStorage.getItem(CLAVE) ?? ''
  } catch {
    return ''
  }
}

/** Nothing stored, or a choice made before the advertising option existed. */
const pendiente = (v: string) => v === '' || v === 'si' || v === 'no'

/** First-party cookies by prefix (see `permisos`). They live on the widest domain gtag could set, so try every
    suffix of the hostname. */
function borrarCookies(prefijo: string) {
  const partes = location.hostname.split('.')
  const dominios = partes.map((_, i) => partes.slice(i).join('.'))
  for (const c of document.cookie.split(';')) {
    const nombre = (c.split('=')[0] ?? '').trim()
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
  return leerEleccion(guardado)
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
  const permite = permisos(c)
  window.gtag?.('consent', 'update', permite.google)
  /* off production nothing was loaded, so there is nothing to start (stopping is a no-op anyway) */
  if (!permite.clarity || esHostProduccion(location.hostname)) ponerClarity(CLARITY_ID, permite.clarity)
  for (const prefijo of permite.borrar) borrarCookies(prefijo)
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
