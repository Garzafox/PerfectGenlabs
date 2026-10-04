import { describe, expect, it } from 'vitest'
import { CLARITY_ID, GA_ID, leerEleccion, modoGoogle, snippetHead } from './consentimiento'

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

describe('modoGoogle', () => {
  it('maps medición to analytics_storage and publicidad to the three ad fields', () => {
    expect(modoGoogle({ medicion: true, publicidad: false })).toEqual({
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    })
  })
})

/** Runs the <head> snippet with nothing but fake browser globals in scope, as the page would before any bundle loads. */
function correr(hostname: string, guardado: string) {
  const scripts: Array<{ src: string }> = []
  const oyentes: Array<() => void> = []
  const window: Record<string, any> = {}
  const document = {
    readyState: 'complete',
    head: { appendChild: (s: { src: string }) => scripts.push(s) },
    createElement: () => ({ dataset: {} }),
  }
  const localStorage = { getItem: () => guardado }
  const addEventListener = (_: string, f: () => void) => oyentes.push(f)
  const setTimeout = (f: () => void) => oyentes.push(f)
  new Function('window', 'location', 'localStorage', 'document', 'addEventListener', 'removeEventListener', 'setTimeout', snippetHead)(
    window,
    { hostname },
    localStorage,
    document,
    addEventListener,
    () => {},
    setTimeout,
  )
  const llamadas = () => (window.dataLayer ?? []).map((a: IArguments) => Array.from(a))
  const cargar = () => oyentes[0]?.()
  return { window, scripts, llamadas, cargar }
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
      ['consent', 'default', modoGoogle({ medicion: true, publicidad: false })],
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
    expect(Array.from(con.window.clarity.q[0])).toEqual(['consentv2', { analytics_Storage: 'granted', ad_Storage: 'denied' }])
  })
})
