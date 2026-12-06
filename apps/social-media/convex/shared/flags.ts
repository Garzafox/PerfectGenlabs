import { appError } from './errors'
import { eventOf } from './wideEvent'

export const FLAGS = {
  'name-suggestions': { default: true, purpose: 'The OpenRouter call that suggests Persona names. It spends money.' },
  'instagram-code-read': { default: true, purpose: 'The read of the Persona inbox for an Instagram confirmation code.' },
  'instagram-connect': { default: true, purpose: 'The Meta sign-in that connects a Channel and stores its access token.' },
} as const satisfies Record<string, { default: boolean; purpose: string }>

export type FlagName = keyof typeof FLAGS

export type FlagSource = 'posthog' | 'unset' | 'missing' | 'error'

export type FlagAnswer = { value: boolean; source: FlagSource }

export const POSTHOG_FLAGS_URL = 'https://us.i.posthog.com/flags/?v=2'

const FLAGS_TIMEOUT_MS = 3000

function fieldsOf(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? Object.fromEntries(Object.entries(value)) : null
}

export function flagValueOf(name: FlagName, body: unknown): boolean | null {
  const answer = fieldsOf(body)
  if (!answer || answer.errorsWhileComputingFlags === true) return null
  const flag = fieldsOf(fieldsOf(answer.flags)?.[name])
  return typeof flag?.enabled === 'boolean' ? flag.enabled : null
}

export async function flagAnswer(name: FlagName, token: string | undefined, ask: typeof fetch = fetch): Promise<FlagAnswer> {
  const fallback = FLAGS[name].default
  if (!token) return { value: fallback, source: 'unset' }
  try {
    const response = await ask(POSTHOG_FLAGS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: token, distinct_id: 'server', disable_geoip: true }),
      signal: AbortSignal.timeout(FLAGS_TIMEOUT_MS),
    })
    if (!response.ok) return { value: fallback, source: 'error' }
    const value = flagValueOf(name, await response.json())
    return value === null ? { value: fallback, source: 'missing' } : { value, source: 'posthog' }
  } catch {
    return { value: fallback, source: 'error' }
  }
}

export async function requireFlagOn(ctx: object, name: FlagName, token: string | undefined, ask: typeof fetch = fetch): Promise<void> {
  const answer = await flagAnswer(name, token, ask)
  eventOf(ctx).enrich({ flag: { name, ...answer } })
  if (!answer.value) {
    throw appError('DISABLED', 'The owner switched this action off.')
  }
}
