import { UMAMI_URL } from '#/lib/consentimiento'

export const RUTA_REPORTE_CSP = '/api/csp-report'
const GRUPO_REPORTE = 'csp'

const GOOGLE = [
  'https://*.google-analytics.com',
  'https://*.analytics.google.com',
  'https://*.googletagmanager.com',
  'https://*.g.doubleclick.net',
  'https://www.google.com',
  'https://www.google.com.mx',
]
const CLARITY = ['https://*.clarity.ms', 'https://c.bing.com']
const SCRIPTS_TERCEROS = ['https://www.googletagmanager.com', 'https://www.clarity.ms', 'https://scripts.clarity.ms', UMAMI_URL]

export function politicaCsp(nonce: string): string {
  const directivas: Array<[string, readonly string[]]> = [
    ['default-src', ["'self'"]],
    ['script-src', ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...SCRIPTS_TERCEROS]],
    ['style-src', ["'self'", "'unsafe-inline'"]],
    ['img-src', ["'self'", 'data:', 'blob:', ...GOOGLE, ...CLARITY]],
    ['font-src', ["'self'"]],
    ['connect-src', ["'self'", ...GOOGLE, ...CLARITY, UMAMI_URL]],
    ['frame-src', ['https://td.doubleclick.net', 'https://www.googletagmanager.com']],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'self'"]],
    ['frame-ancestors', ["'self'"]],
    ['report-uri', [RUTA_REPORTE_CSP]],
    ['report-to', [GRUPO_REPORTE]],
  ]
  return directivas.map(([nombre, fuentes]) => [nombre, ...fuentes].join(' ')).join('; ')
}

export function cabecerasCsp(nonce: string): Record<string, string> {
  return {
    'content-security-policy-report-only': politicaCsp(nonce),
    'reporting-endpoints': `${GRUPO_REPORTE}="${RUTA_REPORTE_CSP}"`,
  }
}

export function nuevoNonce(): string {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))
}

const MAX_REPORTE = 16 * 1024
const MAX_VIOLACIONES = 10

export type Violacion = Readonly<{ directiva: string; bloqueado: string; pagina: string }>

function sinConsulta(valor: unknown): string {
  if (typeof valor !== 'string') return ''
  try {
    const url = new URL(valor)
    return url.origin + url.pathname
  } catch {
    return valor.slice(0, 64)
  }
}

const texto = (valor: unknown): string => (typeof valor === 'string' ? valor.slice(0, 64) : '')

const esRegistro = (valor: unknown): valor is Record<string, unknown> => typeof valor === 'object' && valor !== null

function violacion(cuerpo: Record<string, unknown>): Violacion {
  return {
    directiva: texto(cuerpo['effective-directive'] ?? cuerpo['effectiveDirective'] ?? cuerpo['violated-directive']),
    bloqueado: sinConsulta(cuerpo['blocked-uri'] ?? cuerpo['blockedURL']),
    pagina: sinConsulta(cuerpo['document-uri'] ?? cuerpo['documentURL']),
  }
}

export function leerReporteCsp(texto: string): Violacion[] {
  if (texto.length > MAX_REPORTE) return []
  let datos: unknown
  try {
    datos = JSON.parse(texto)
  } catch {
    return []
  }
  return (Array.isArray(datos) ? datos : [datos]).slice(0, MAX_VIOLACIONES).flatMap((item: unknown) => {
    if (!esRegistro(item)) return []
    const cuerpo = item['csp-report'] ?? item['body']
    return esRegistro(cuerpo) ? [violacion(cuerpo)] : []
  })
}

export async function leerConTope(request: Request, tope: number): Promise<string> {
  if (!request.body) return ''
  const lector = request.body.getReader()
  const decodificador = new TextDecoder()
  let texto = ''
  let tamano = 0
  for (let leido = await lector.read(); !leido.done; leido = await lector.read()) {
    tamano += leido.value.byteLength
    if (tamano > tope) {
      await lector.cancel()
      return ''
    }
    texto += decodificador.decode(leido.value, { stream: true })
  }
  return texto + decodificador.decode()
}

export async function recibirReporteCsp(request: Request): Promise<Response> {
  const texto = await leerConTope(request, MAX_REPORTE)
  for (const v of leerReporteCsp(texto)) console.warn(JSON.stringify({ evento: 'csp_violation', ...v }))
  return new Response(null, { status: 204 })
}
