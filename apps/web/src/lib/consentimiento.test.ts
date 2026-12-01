import { runInNewContext } from 'node:vm'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { requerir } from '#/lib/requerir'
import { CLARITY_ID, elegirCookies, GA_ID, leerEleccion, permisos, snippetHead } from './consentimiento'

describe('leerEleccion', () => {
  it('reads every stored value, including the ones from before the advertising choice', () => {
    expect(leerEleccion('')).toEqual({ medicion: false, publicidad: false })
    expect(leerEleccion('ninguna')).toEqual({ medicion: false, publicidad: false })
    expect(leerEleccion('medicion')).toEqual({ medicion: true, publicidad: false })
    expect(leerEleccion('publicidad')).toEqual({ medicion: false, publicidad: true })
    expect(leerEleccion('medicion publicidad')).toEqual({ medicion: true, publicidad: true })
    expect(leerEleccion('si')).toEqual({ medicion: true, publicidad: false })
    expect(leerEleccion('no')).toEqual({ medicion: false, publicidad: false })
  })
})

describe('permisos', () => {
  it('maps medición to analytics_storage and Clarity, and publicidad to the three ad fields', () => {
    expect(permisos({ medicion: true, publicidad: false })).toEqual({
      google: {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      },
      clarity: true,
      borrar: ['_gcl'],
    })
  })

  it('deletes the cookies of every purpose that is not accepted', () => {
    expect(permisos({ medicion: false, publicidad: false }).borrar).toEqual(['_ga', '_cl', '_gcl'])
    expect(permisos({ medicion: false, publicidad: true }).borrar).toEqual(['_ga', '_cl'])
    expect(permisos({ medicion: true, publicidad: true }).borrar).toEqual([])
  })
})

interface VentanaFalsa {
  gtag?: unknown
  clarity?: { q?: IArguments[] }
  dataLayer?: IArguments[]
}

/** Runs the <head> snippet with nothing but fake browser globals in scope, as the page would before any bundle loads. */
function correr(hostname: string, inicial: string) {
  let guardado = inicial
  const scripts: Array<{ src: string }> = []
  const oyentes: Array<() => void> = []
  const window: VentanaFalsa = {}
  const document = {
    readyState: 'complete',
    head: { appendChild: (s: { src: string }) => scripts.push(s) },
    createElement: () => ({ dataset: {} }),
  }
  const localStorage = { getItem: () => guardado }
  const cambiar = (v: string) => (guardado = v)
  const addEventListener = (_: string, f: () => void) => oyentes.push(f)
  const setTimeout = (f: () => void) => oyentes.push(f)
  runInNewContext(snippetHead, {
    window,
    location: { hostname },
    localStorage,
    document,
    addEventListener,
    removeEventListener: () => {},
    setTimeout,
  })
  const llamadas = () => (window.dataLayer ?? []).map((a: IArguments) => Array.from(a))
  const cargar = () => oyentes[0]?.()
  return { window, scripts, llamadas, cargar, cambiar }
}

describe('snippetHead', () => {
  it('does nothing off the production hosts', () => {
    const r = correr('staging.perfect-genlabs.com', 'medicion')
    expect(r.window.gtag).toBeUndefined()
    expect(r.scripts).toEqual([])
  })

  it('sets the consent default from the stored choice before config', () => {
    const r = correr('perfect-genlabs.com', 'si')
    expect(r.llamadas().slice(0, 2)).toEqual([
      ['consent', 'default', permisos({ medicion: true, publicidad: false }).google],
      ['set', 'ads_data_redaction', true],
    ])
    expect(r.llamadas()[3]).toEqual(['config', GA_ID])
  })

  it('loads gtag.js and Umami on the deferred trigger, and Clarity only with medición', () => {
    const sin = correr('www.perfect-genlabs.com', '')
    expect(sin.scripts).toEqual([])
    sin.cargar()
    expect(sin.scripts.map((s) => s.src)).toEqual([
      `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`,
      'https://datos.perfect-genlabs.com/script.js',
    ])
    const con = correr('perfectgenlabs.com.mx', 'medicion')
    con.cargar()
    expect(con.scripts.map((s) => s.src)).toContain(`https://www.clarity.ms/tag/${CLARITY_ID}`)
    expect(Array.from(requerir(con.window.clarity?.q?.[0]))).toEqual(['consentv2', { analytics_Storage: 'granted', ad_Storage: 'denied' }])
  })

  it('leaves Clarity out when medición was withdrawn before the deferred load', () => {
    const r = correr('perfect-genlabs.com', 'medicion')
    r.cambiar('ninguna')
    r.cargar()
    expect(r.scripts.map((s) => s.src)).not.toContain(`https://www.clarity.ms/tag/${CLARITY_ID}`)
    expect(r.window.clarity).toBeUndefined()
  })
})

/** A browser for the banner's side: the globals elegirCookies touches, with the calls Clarity and gtag receive. */
function navegador(hostname: string) {
  const scripts: Array<{ src: string }> = []
  const cookies = new Map<string, string>()
  const gtag = vi.fn()
  const window: VentanaFalsa = { gtag }
  vi.stubGlobal('window', window)
  vi.stubGlobal('location', { hostname })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
  vi.stubGlobal('document', {
    head: { appendChild: (s: { src: string }) => scripts.push(s) },
    createElement: () => ({}),
    get cookie() {
      return [...cookies].map(([k, v]) => `${k}=${v}`).join('; ')
    },
    set cookie(c: string) {
      const [par = '', ...resto] = c.split(';')
      const [k = '', v = ''] = par.split('=')
      if (resto.some((r) => r.trim().startsWith('expires=Thu, 01 Jan 1970'))) cookies.delete(k)
      else cookies.set(k, v)
    },
  })
  const clarity = () => (window.clarity?.q ?? []).map((a: IArguments) => Array.from(a))
  return { window, scripts, cookies, gtag, clarity }
}

describe('elegirCookies', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('updates Consent Mode with the same fields the head script sets as default', () => {
    const n = navegador('perfect-genlabs.com')
    elegirCookies({ medicion: false, publicidad: true })
    expect(n.gtag).toHaveBeenCalledWith('consent', 'update', permisos({ medicion: false, publicidad: true }).google)
  })

  it('loads Clarity on production when medición is accepted, and never off it', () => {
    const n = navegador('perfect-genlabs.com')
    elegirCookies({ medicion: true, publicidad: false })
    expect(n.scripts.map((s) => s.src)).toEqual([`https://www.clarity.ms/tag/${CLARITY_ID}`])
    const staging = navegador('staging.perfect-genlabs.com')
    elegirCookies({ medicion: true, publicidad: false })
    expect(staging.scripts).toEqual([])
    expect(staging.window.clarity).toBeUndefined()
  })

  it('starts Clarity again when medición is withdrawn and then accepted on the same page', () => {
    const n = navegador('perfect-genlabs.com')
    elegirCookies({ medicion: true, publicidad: false })
    elegirCookies({ medicion: false, publicidad: false })
    elegirCookies({ medicion: true, publicidad: false })
    expect(n.scripts).toHaveLength(1)
    expect(n.clarity().slice(1)).toEqual([
      ['consent', false],
      ['stop'],
      ['consentv2', { analytics_Storage: 'granted', ad_Storage: 'denied' }],
      ['start'],
    ])
  })

  it('deletes the cookies of the purposes withdrawn and keeps the others', () => {
    const n = navegador('perfect-genlabs.com')
    for (const c of ['_ga', '_ga_EZWT7H1DXN', '_clck', '_gcl_au', 'pgl-otra']) n.cookies.set(c, '1')
    elegirCookies({ medicion: false, publicidad: true })
    expect([...n.cookies.keys()]).toEqual(['_gcl_au', 'pgl-otra'])
    elegirCookies({ medicion: true, publicidad: false })
    expect([...n.cookies.keys()]).toEqual(['pgl-otra'])
  })
})
