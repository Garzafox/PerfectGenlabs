import { describe, expect, it, vi } from 'vitest'

import { assignedInstagramAccounts, exchangeCode, graphGet, MetaError } from './meta'

const app = { appId: '123', configId: '456', redirectUri: 'https://studio.example.com/instagram/callback', appSecret: 'app-secret-value' }
const metaToken = `EAAG${'x'.repeat(180)}`

function answer(body: unknown, status = 200) {
  return vi.fn(async (..._args: Parameters<typeof fetch>) => new Response(JSON.stringify(body), { status }))
}

function sent(ask: ReturnType<typeof answer>) {
  const [input, init] = ask.mock.calls[0] ?? []
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : (input?.url ?? '')
  const body = init?.body instanceof URLSearchParams ? init.body : new URLSearchParams()
  return { url, init, body }
}

describe('exchangeCode', () => {
  it('posts the code and the app secret in the body, never in the URL', async () => {
    const ask = answer({ access_token: metaToken, token_type: 'bearer' })
    await expect(exchangeCode(app, 'the-code', ask)).resolves.toBe(metaToken)
    const { url, init, body } = sent(ask)
    expect(url).toBe('https://graph.facebook.com/v27.0/oauth/access_token')
    expect(url).not.toContain('app-secret-value')
    expect(init?.method).toBe('POST')
    expect(Object.fromEntries(body)).toEqual({
      client_id: '123',
      client_secret: 'app-secret-value',
      redirect_uri: app.redirectUri,
      code: 'the-code',
    })
  })

  it('throws a MetaError with the status and the Meta code, not the body', async () => {
    const ask = answer({ error: { code: 100, message: 'Invalid verification code app-secret-value' } }, 400)
    const failing = exchangeCode(app, 'bad', ask)
    await expect(failing).rejects.toThrow(MetaError)
    await expect(exchangeCode(app, 'bad', ask)).rejects.toThrow('Meta code exchange failed: HTTP 400, error code 100.')
  })

  it('throws a MetaError when Meta does not answer in time', async () => {
    const ask = vi.fn(async (..._args: Parameters<typeof fetch>): Promise<Response> => {
      throw new DOMException('The signal has been aborted', 'AbortError')
    })
    await expect(exchangeCode(app, 'the-code', ask)).rejects.toThrow('Meta code exchange failed: AbortError.')
  })

  it('throws when Meta gives no token', async () => {
    await expect(exchangeCode(app, 'the-code', answer({}))).rejects.toThrow('no access token')
  })
})

describe('graphGet', () => {
  it('sends the token in the Authorization header, not as access_token in the URL', async () => {
    const ask = answer({ id: '1' })
    await graphGet('/me?fields=id', metaToken, ask)
    const { url, init } = sent(ask)
    expect(url).toBe('https://graph.facebook.com/v27.0/me?fields=id')
    expect(url).not.toContain(metaToken)
    expect(url).not.toContain('access_token')
    expect(new Headers(init?.headers).get('Authorization')).toBe(`Bearer ${metaToken}`)
  })

  it('never puts the token in an error', async () => {
    const ask = answer({ error: { code: 190, message: `bad token ${metaToken}` } }, 401)
    await expect(graphGet('/me', metaToken, ask)).rejects.toThrow('Meta GET /me failed: HTTP 401, error code 190.')
  })
})

describe('assignedInstagramAccounts', () => {
  it('gives the Instagram account IDs of the token', async () => {
    await expect(assignedInstagramAccounts(metaToken, answer({ data: [{ id: '178' }, { id: 9 }, { id: '179' }] }))).resolves.toEqual([
      '178',
      '179',
    ])
  })

  it('gives an empty list when the answer has no data', async () => {
    await expect(assignedInstagramAccounts(metaToken, answer({}))).resolves.toEqual([])
  })
})
