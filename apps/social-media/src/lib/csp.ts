export const CSP_REPORT_PATH = '/api/csp-report'
const REPORT_GROUP = 'csp'
const MAX_REPORT_BYTES = 16 * 1024
const MAX_REPORT_ITEMS = 10

export type CspInput = Readonly<{ convexUrl: string; convexSiteUrl: string; nonce: string }>

function parseHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null
  } catch {
    return null
  }
}

export function originOf(value: string): string | null {
  return parseHttpUrl(value)?.origin ?? null
}

export function websocketOriginOf(value: string): string | null {
  const url = parseHttpUrl(value)
  return url ? `${url.protocol === 'https:' ? 'wss:' : 'ws:'}//${url.host}` : null
}

const present = (values: ReadonlyArray<string | null>): string[] => values.filter((value) => value !== null)

export function buildCsp(input: CspInput): string {
  const convex = present([originOf(input.convexUrl), originOf(input.convexSiteUrl)])
  const directives: Array<[string, readonly string[]]> = [
    ['default-src', ["'self'"]],
    ['script-src', ["'self'", `'nonce-${input.nonce}'`, "'strict-dynamic'"]],
    ['style-src', ["'self'", "'unsafe-inline'"]],
    ['img-src', ["'self'", 'data:', 'blob:', ...convex]],
    ['font-src', ["'self'"]],
    ['connect-src', ["'self'", ...convex, ...present([websocketOriginOf(input.convexUrl)])]],
    ['frame-src', ["'none'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'self'"]],
    ['frame-ancestors', ["'none'"]],
    ['report-uri', [CSP_REPORT_PATH]],
    ['report-to', [REPORT_GROUP]],
  ]
  return directives.map(([name, sources]) => [name, ...sources].join(' ')).join('; ')
}

export function cspHeaders(input: CspInput): Record<string, string> {
  return {
    'content-security-policy-report-only': buildCsp(input),
    'reporting-endpoints': `${REPORT_GROUP}="${CSP_REPORT_PATH}"`,
  }
}

export function generateNonce(): string {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))
}

export type CspViolation = Readonly<{ directive: string; blocked: string; page: string }>

function withoutQuery(value: unknown): string {
  if (typeof value !== 'string') return ''
  const url = parseHttpUrl(value)
  return url ? url.origin + url.pathname : value.slice(0, 64)
}

const text = (value: unknown): string => (typeof value === 'string' ? value.slice(0, 64) : '')

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

function toViolation(body: Record<string, unknown>): CspViolation {
  return {
    directive: text(body['effective-directive'] ?? body['effectiveDirective'] ?? body['violated-directive']),
    blocked: withoutQuery(body['blocked-uri'] ?? body['blockedURL']),
    page: withoutQuery(body['document-uri'] ?? body['documentURL']),
  }
}

export function parseCspReport(text: string): CspViolation[] {
  if (text.length > MAX_REPORT_BYTES) return []
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return []
  }
  return (Array.isArray(data) ? data : [data]).slice(0, MAX_REPORT_ITEMS).flatMap((item: unknown) => {
    if (!isRecord(item)) return []
    const body = item['csp-report'] ?? item['body']
    return isRecord(body) ? [toViolation(body)] : []
  })
}

export async function readCapped(request: Request, max: number): Promise<string> {
  if (!request.body) return ''
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let text = ''
  let size = 0
  for (let read = await reader.read(); !read.done; read = await reader.read()) {
    size += read.value.byteLength
    if (size > max) {
      await reader.cancel()
      return ''
    }
    text += decoder.decode(read.value, { stream: true })
  }
  return text + decoder.decode()
}

export async function receiveCspReport(request: Request): Promise<Response> {
  const text = await readCapped(request, MAX_REPORT_BYTES)
  for (const violation of parseCspReport(text)) console.warn(JSON.stringify({ event: 'csp_violation', ...violation }))
  return new Response(null, { status: 204 })
}
