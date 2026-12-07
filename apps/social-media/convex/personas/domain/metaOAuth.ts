export const GRAPH_VERSION = 'v27.0'
export const STATE_BYTES = 32
export const STATE_TTL_MS = 10 * 60 * 1000

export type MetaLoginConfig = { appId: string; configId: string; redirectUri: string }

export type StateOwner = { userId: string; sessionId: string }

export type StoredState = StateOwner & { expiresAt: number }

export type StateProblem = 'unknown' | 'expired' | 'other_session'

function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
}

export function newState(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(STATE_BYTES)))
}

export async function hashState(state: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(state))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function authorizationUrl(login: MetaLoginConfig, state: string): string {
  const url = new URL(`https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth`)
  url.search = new URLSearchParams({
    client_id: login.appId,
    config_id: login.configId,
    redirect_uri: login.redirectUri,
    response_type: 'code',
    override_default_response_type: 'true',
    state,
  }).toString()
  return url.toString()
}

export function stateProblem(stored: StoredState | null, owner: StateOwner, now: number): StateProblem | null {
  if (!stored) return 'unknown'
  if (stored.userId !== owner.userId || stored.sessionId !== owner.sessionId) return 'other_session'
  if (stored.expiresAt <= now) return 'expired'
  return null
}

export function tokenAdditionalData(channelId: string): string {
  return `meta-token:${channelId}`
}
