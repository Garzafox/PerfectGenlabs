import { describe, expect, it } from 'vitest'

import { authorizationUrl, hashState, newState, stateProblem, STATE_BYTES, tokenAdditionalData } from './metaOAuth'

const login = { appId: '123', configId: '456', redirectUri: 'https://studio.example.com/instagram/callback' }
const owner = { userId: 'user-1', sessionId: 'session-1' }

describe('newState', () => {
  it('has 256 random bits in base64url', () => {
    const state = newState()
    expect(state).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(Math.floor((state.length * 6) / 8)).toBe(STATE_BYTES)
    expect(STATE_BYTES * 8).toBeGreaterThanOrEqual(128)
  })

  it('gives a different value each time', () => {
    expect(new Set(Array.from({ length: 50 }, newState)).size).toBe(50)
  })
})

describe('hashState', () => {
  it('gives the SHA-256 hex digest, so the database never holds the state', async () => {
    await expect(hashState('abc')).resolves.toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
})

describe('authorizationUrl', () => {
  it('asks Meta for a code with the configuration and the state', () => {
    const url = new URL(authorizationUrl(login, 'the-state'))
    expect(url.origin + url.pathname).toBe('https://www.facebook.com/v27.0/dialog/oauth')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: '123',
      config_id: '456',
      redirect_uri: login.redirectUri,
      response_type: 'code',
      override_default_response_type: 'true',
      state: 'the-state',
    })
  })
})

describe('stateProblem', () => {
  const stored = { ...owner, expiresAt: 2000 }

  it('accepts the state of this session before it expires', () => {
    expect(stateProblem(stored, owner, 1999)).toBeNull()
  })

  it('rejects a state that the portal did not make, or that was used', () => {
    expect(stateProblem(null, owner, 1000)).toBe('unknown')
  })

  it('rejects a state of another user or another session', () => {
    expect(stateProblem(stored, { ...owner, userId: 'user-2' }, 1000)).toBe('other_session')
    expect(stateProblem(stored, { ...owner, sessionId: 'session-2' }, 1000)).toBe('other_session')
  })

  it('rejects an expired state', () => {
    expect(stateProblem(stored, owner, 2000)).toBe('expired')
  })
})

describe('tokenAdditionalData', () => {
  it('differs from the additional data of a Channel password', () => {
    expect(tokenAdditionalData('channel-1')).not.toBe('channel-1')
  })
})
