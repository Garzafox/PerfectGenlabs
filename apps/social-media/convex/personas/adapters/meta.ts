import { GRAPH_VERSION, type MetaLoginConfig } from '../domain/metaOAuth'

export type MetaApp = MetaLoginConfig & { appSecret: string }

export class MetaError extends Error {}

const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`
const TIMEOUT_MS = 10_000

function fieldsOf(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? Object.fromEntries(Object.entries(value)) : {}
}

async function send(ask: typeof fetch, url: string, init: RequestInit, what: string): Promise<Response> {
  try {
    return await ask(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch (error) {
    throw new MetaError(`Meta ${what} failed: ${error instanceof Error ? error.name : 'network error'}.`)
  }
}

async function readJson(response: Response, what: string): Promise<Record<string, unknown>> {
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const code = fieldsOf(fieldsOf(body).error).code
    throw new MetaError(`Meta ${what} failed: HTTP ${response.status}${typeof code === 'number' ? `, error code ${code}` : ''}.`)
  }
  return fieldsOf(body)
}

export async function exchangeCode(app: MetaApp, code: string, ask: typeof fetch = fetch): Promise<string> {
  const response = await send(
    ask,
    `${GRAPH}/oauth/access_token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: app.appId, client_secret: app.appSecret, redirect_uri: app.redirectUri, code }),
    },
    'code exchange',
  )
  const token = (await readJson(response, 'code exchange')).access_token
  if (typeof token !== 'string' || token === '') throw new MetaError('Meta code exchange gave no access token.')
  return token
}

export async function graphGet(path: string, token: string, ask: typeof fetch = fetch): Promise<Record<string, unknown>> {
  const what = `GET ${path.split('?')[0]}`
  const response = await send(ask, `${GRAPH}${path}`, { headers: { Authorization: `Bearer ${token}` } }, what)
  return readJson(response, what)
}

export async function assignedInstagramAccounts(token: string, ask: typeof fetch = fetch): Promise<string[]> {
  const body = await graphGet('/me/assigned_instagram_accounts', token, ask)
  const data = Array.isArray(body.data) ? body.data : []
  return data.flatMap((item: unknown) => {
    const id = fieldsOf(item).id
    return typeof id === 'string' ? [id] : []
  })
}
