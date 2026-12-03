import { convexTest } from 'convex-test'
import { describe, expect, it } from 'vitest'

import { api, components, internal } from '../_generated/api'
import { ADDRESS_SIGN_IN_LIMIT } from '../authPolicy'
import authSchema from '../betterAuth/schema'
import schema from '../schema'
import { commonPasswordListSize, EMAIL_SIGN_IN_LIMIT, isCommonPassword, TEMPORARY_PASSWORD_LIFETIME_MS } from '../shared/passwords'
import { authModules, modules } from '../test.setup'

type Test = ReturnType<typeof convexTest>

const ORIGIN = 'http://localhost:3200'
const admin = { email: 'ada@studio.test', name: 'Ada Admin', password: 'a-long-test-password' }
const member = { email: 'bo@studio.test', name: 'Bo Member', password: 'member-first-test-word' }
const CHANGED_PASSWORD = 'changed-test-word-for-studio'
const RESET_PASSWORD = 'reset-test-word-for-studio'

function setup(): Test {
  const t = convexTest(schema, modules)
  t.registerComponent('betterAuth', authSchema, authModules)
  return t
}

let ipCounter = 0
function freshIp() {
  ipCounter += 1
  return `203.0.113.${ipCounter % 250}`
}

type AuthResponse = { status: number; body: Record<string, unknown>; cookie: string | undefined }

async function call(
  t: Test,
  path: string,
  body: unknown,
  options: { cookie?: string | undefined; ip?: string } = {},
): Promise<AuthResponse> {
  const headers: Record<string, string> = { 'content-type': 'application/json', origin: ORIGIN, 'x-forwarded-for': options.ip ?? freshIp() }
  if (options.cookie) headers.cookie = options.cookie
  const response = await t.fetch(`/api/auth${path}`, { method: 'POST', headers, body: JSON.stringify(body) })
  const text = await response.text()
  const token = /better-auth\.session_token=([^;]+)/.exec(response.headers.get('set-cookie') ?? '')?.[1]
  const parsed: unknown = text ? JSON.parse(text) : {}
  return {
    status: response.status,
    body: typeof parsed === 'object' && parsed !== null ? Object.fromEntries(Object.entries(parsed)) : {},
    cookie: token ? `better-auth.session_token=${token}` : undefined,
  }
}

async function signIn(t: Test, who: { email: string; password: string }, ip?: string) {
  const result = await call(t, '/sign-in/email', { email: who.email, password: who.password }, ip ? { ip } : {})
  return result
}

async function signedIn(t: Test, who: { email: string; password: string }) {
  const result = await signIn(t, who)
  expect(result.status).toBe(200)
  return { cookie: result.cookie, token: String(result.body.token) }
}

async function sessionByToken(t: Test, token: string) {
  return t.run(async (ctx) =>
    ctx.runQuery(components.betterAuth.adapter.findOne, { model: 'session', where: [{ field: 'token', value: token }] }),
  )
}

async function asSession(t: Test, token: string) {
  const session = await sessionByToken(t, token)
  if (!session) throw new Error('no session')
  return t.withIdentity({ subject: String(session.userId), sessionId: String(session._id) })
}

async function userByEmail(t: Test, email: string) {
  return t.run(async (ctx) =>
    ctx.runQuery(components.betterAuth.adapter.findOne, { model: 'user', where: [{ field: 'email', value: email }] }),
  )
}

async function setUserField(t: Test, email: string, update: Record<string, unknown>) {
  const user = await userByEmail(t, email)
  await t.run(async (ctx) =>
    ctx.runMutation(components.betterAuth.adapter.updateOne, {
      input: { model: 'user', where: [{ field: '_id', value: String(user?._id) }], update },
    }),
  )
}

async function withAdmin(t: Test) {
  await t.mutation(internal.users.bootstrap.createFirstAdmin, admin)
  return signedIn(t, admin)
}

async function withMember(t: Test, role: 'user' | 'admin' = 'user') {
  const { cookie } = await withAdmin(t)
  const created = await call(t, '/admin/create-user', { ...member, role }, { cookie })
  expect(created.status).toBe(200)
  return { adminCookie: cookie }
}

describe('common passwords (ASVS V6.2.4)', () => {
  it('bundles at least 3000 common passwords that fit the length policy', () => {
    expect(commonPasswordListSize()).toBeGreaterThanOrEqual(3000)
    expect(isCommonPassword('password1')).toBe(true)
    expect(isCommonPassword('PassWord1')).toBe(true)
    expect(isCommonPassword(member.password)).toBe(false)
  })

  it('refuses a common password when an admin creates a user', async () => {
    const t = setup()
    const { cookie } = await withAdmin(t)
    const result = await call(t, '/admin/create-user', { ...member, password: 'password1', role: 'user' }, { cookie })
    expect(result.status).toBe(400)
    expect(result.body.code).toBe('PASSWORD_TOO_COMMON')
  })

  it('refuses a common password as the new password', async () => {
    const t = setup()
    const { cookie } = await withAdmin(t)
    const result = await call(t, '/change-password', { currentPassword: admin.password, newPassword: 'QwertyUiop' }, { cookie })
    expect(result.status).toBe(400)
    expect(result.body.code).toBe('PASSWORD_TOO_COMMON')
  })
})

describe('change password (ASVS V6.2.2, V6.2.3)', () => {
  it('needs the current password', async () => {
    const t = setup()
    const { cookie } = await withAdmin(t)
    const result = await call(t, '/change-password', { currentPassword: 'not-the-password', newPassword: CHANGED_PASSWORD }, { cookie })
    expect(result.status).toBe(400)
    expect(result.body.code).toBe('INVALID_PASSWORD')
  })

  it('changes the password and signs out the other sessions, also when the client asks to keep them', async () => {
    const t = setup()
    const first = await withAdmin(t)
    const second = await signedIn(t, admin)
    const result = await call(
      t,
      '/change-password',
      { currentPassword: admin.password, newPassword: CHANGED_PASSWORD, revokeOtherSessions: false },
      { cookie: first.cookie },
    )
    expect(result.status).toBe(200)
    expect(await sessionByToken(t, second.token)).toBeNull()
    expect(await sessionByToken(t, first.token)).toBeNull()
    expect((await signIn(t, admin)).status).toBe(401)
    expect((await signIn(t, { ...admin, password: CHANGED_PASSWORD })).status).toBe(200)
  })
})

describe('temporary passwords (ASVS V6.4.1)', () => {
  it('lets the first admin keep the password from the command line', async () => {
    const t = setup()
    const { token } = await withAdmin(t)
    const me = await (await asSession(t, token)).query(api.users.me.get, {})
    expect(me.mustChangePassword).toBe(false)
  })

  it('does not force a user from before this change, who has no temporaryPasswordExpiresAt field', async () => {
    const t = setup()
    const now = Date.now()
    const userId = await t.run(async (ctx) => {
      const user = await ctx.runMutation(components.betterAuth.adapter.create, {
        input: {
          model: 'user',
          data: { email: 'old@studio.test', name: 'Old User', emailVerified: true, role: 'user', createdAt: now, updatedAt: now },
        },
      })
      return String(user._id)
    })
    const sessionId = await t.run(async (ctx) => {
      const session = await ctx.runMutation(components.betterAuth.adapter.create, {
        input: { model: 'session', data: { userId, token: 'old-session-token', expiresAt: now + 60_000, createdAt: now, updatedAt: now } },
      })
      return String(session._id)
    })
    expect((await userByEmail(t, 'old@studio.test'))?.temporaryPasswordExpiresAt).toBeUndefined()
    const asOld = t.withIdentity({ subject: userId, sessionId })
    expect((await asOld.query(api.users.me.get, {})).mustChangePassword).toBe(false)
    await expect(asOld.query(api.personas.personas.list, {})).resolves.toEqual([])
  })

  it('makes a new user change the temporary password before any other function', async () => {
    const t = setup()
    await withMember(t)
    const user = await userByEmail(t, member.email)
    expect(user?.temporaryPasswordExpiresAt).toBeGreaterThan(Date.now() + TEMPORARY_PASSWORD_LIFETIME_MS - 60_000)

    const { cookie, token } = await signedIn(t, member)
    const asMember = await asSession(t, token)
    expect((await asMember.query(api.users.me.get, {})).mustChangePassword).toBe(true)
    await expect(asMember.query(api.personas.personas.list, {})).rejects.toThrow(/PASSWORD_CHANGE_REQUIRED/)

    const changed = await call(t, '/change-password', { currentPassword: member.password, newPassword: CHANGED_PASSWORD }, { cookie })
    expect(changed.status).toBe(200)
    const asChanged = await asSession(t, String(changed.body.token))
    expect((await asChanged.query(api.users.me.get, {})).mustChangePassword).toBe(false)
    await expect(asChanged.query(api.personas.personas.list, {})).resolves.toEqual([])
  })

  it('refuses the admin endpoints to an admin who has a temporary password', async () => {
    const t = setup()
    await withMember(t, 'admin')
    const { cookie } = await signedIn(t, member)
    const result = await call(t, '/admin/set-role', { userId: 'any', role: 'user' }, { cookie })
    expect(result.status).toBe(403)
    expect(result.body.code).toBe('PASSWORD_CHANGE_REQUIRED')
  })

  it('refuses sign-in with an expired temporary password', async () => {
    const t = setup()
    await withMember(t)
    await setUserField(t, member.email, { temporaryPasswordExpiresAt: Date.now() - 1 })
    const result = await signIn(t, member)
    expect(result.status).toBe(403)
    expect(result.body.code).toBe('TEMPORARY_PASSWORD_EXPIRED')
  })

  it('refuses a password change with an expired temporary password', async () => {
    const t = setup()
    await withMember(t)
    const { cookie } = await signedIn(t, member)
    await setUserField(t, member.email, { temporaryPasswordExpiresAt: Date.now() - 1 })
    const result = await call(t, '/change-password', { currentPassword: member.password, newPassword: CHANGED_PASSWORD }, { cookie })
    expect(result.status).toBe(403)
    expect(result.body.code).toBe('TEMPORARY_PASSWORD_EXPIRED')
  })

  it('makes a reset password temporary and signs out the user', async () => {
    const t = setup()
    const { adminCookie } = await withMember(t)
    const changed = await call(
      t,
      '/change-password',
      { currentPassword: member.password, newPassword: CHANGED_PASSWORD },
      {
        cookie: (await signedIn(t, member)).cookie,
      },
    )
    expect(changed.status).toBe(200)
    const user = await userByEmail(t, member.email)
    const reset = await call(
      t,
      '/admin/set-user-password',
      { userId: String(user?._id), newPassword: RESET_PASSWORD },
      { cookie: adminCookie },
    )
    expect(reset.status).toBe(200)
    expect(await sessionByToken(t, String(changed.body.token))).toBeNull()
    expect((await userByEmail(t, member.email))?.temporaryPasswordExpiresAt).toEqual(expect.any(Number))
  })
})

describe('sign-in rate limit (ASVS V6.3.1)', () => {
  async function rateLimitRows(t: Test): Promise<Array<Record<string, unknown>>> {
    const rows = await t.run(async (ctx) =>
      ctx.runQuery(components.betterAuth.adapter.findMany, { model: 'rateLimit', paginationOpts: { cursor: null, numItems: 100 } }),
    )
    return rows.page
  }

  it('allows 5 sign-in attempts a minute for one email, from any address, and keeps the count in the database', async () => {
    const t = setup()
    await t.mutation(internal.users.bootstrap.createFirstAdmin, admin)
    for (let attempt = 0; attempt < EMAIL_SIGN_IN_LIMIT.max; attempt++) {
      expect((await signIn(t, { ...admin, password: 'wrong-password-x' })).status).toBe(401)
    }
    const refused = await signIn(t, { ...admin, email: admin.email.toUpperCase() })
    expect(refused.status).toBe(429)
    expect(refused.body.code).toBe('TOO_MANY_ATTEMPTS')
    expect((await signIn(t, { email: 'other@studio.test', password: 'wrong-password-x' })).status).toBe(401)

    const emailRows = (await rateLimitRows(t)).filter((row) => String(row.key).startsWith('email:'))
    expect(emailRows).toHaveLength(2)
    expect(emailRows.some((row) => String(row.key).includes(admin.email))).toBe(false)
    expect(emailRows).toEqual(expect.arrayContaining([expect.objectContaining({ count: EMAIL_SIGN_IN_LIMIT.max })]))
  })

  it('starts the email count again after a successful sign-in', async () => {
    const t = setup()
    await t.mutation(internal.users.bootstrap.createFirstAdmin, admin)
    for (let attempt = 0; attempt < EMAIL_SIGN_IN_LIMIT.max - 1; attempt++) {
      expect((await signIn(t, { ...admin, password: 'wrong-password-x' })).status).toBe(401)
    }
    expect((await signIn(t, admin)).status).toBe(200)
    for (let attempt = 0; attempt < EMAIL_SIGN_IN_LIMIT.max - 1; attempt++) {
      expect((await signIn(t, { ...admin, password: 'wrong-password-x' })).status).toBe(401)
    }
    expect((await signIn(t, admin)).status).toBe(200)
  })

  it('counts parallel attempts for one email in one step each', async () => {
    const t = setup()
    await t.mutation(internal.users.bootstrap.createFirstAdmin, admin)
    const attempts = Array.from({ length: EMAIL_SIGN_IN_LIMIT.max + 3 }, () => signIn(t, { ...admin, password: 'wrong-password-x' }))
    const statuses = (await Promise.all(attempts)).map((result) => result.status)
    expect(statuses.filter((status) => status === 401)).toHaveLength(EMAIL_SIGN_IN_LIMIT.max)
    expect(statuses.filter((status) => status === 429)).toHaveLength(3)
  })

  it('allows 30 sign-in attempts a minute from one address, and does not block other addresses', async () => {
    const t = setup()
    await t.mutation(internal.users.bootstrap.createFirstAdmin, admin)
    const ip = '198.51.100.7'
    for (let attempt = 0; attempt < ADDRESS_SIGN_IN_LIMIT.max; attempt++) {
      expect((await signIn(t, { email: `user${attempt}@studio.test`, password: 'wrong-password-x' }, ip)).status).toBe(401)
    }
    expect((await signIn(t, admin, ip)).status).toBe(429)
    expect((await signIn(t, admin, '198.51.100.8')).status).toBe(200)
    expect(await rateLimitRows(t)).toEqual(
      expect.arrayContaining([expect.objectContaining({ key: `${ip}|/sign-in/email`, count: ADDRESS_SIGN_IN_LIMIT.max })]),
    )
  })
})

describe('session revocation (ASVS V7.4.1, V7.4.2)', () => {
  it('refuses the old Convex token after sign-out', async () => {
    const t = setup()
    const { cookie, token } = await withAdmin(t)
    const asAdmin = await asSession(t, token)
    await expect(asAdmin.query(api.users.me.get, {})).resolves.toMatchObject({ email: admin.email })
    expect((await call(t, '/sign-out', {}, { cookie })).status).toBe(200)
    await expect(asAdmin.query(api.users.me.get, {})).rejects.toThrow(/UNAUTHENTICATED/)
  })

  it('refuses the current Convex token of a user at once when an admin disables the user', async () => {
    const t = setup()
    const { adminCookie } = await withMember(t)
    const { token } = await signedIn(t, member)
    const asMember = await asSession(t, token)
    const user = await userByEmail(t, member.email)
    expect((await call(t, '/admin/ban-user', { userId: String(user?._id) }, { cookie: adminCookie })).status).toBe(200)
    await expect(asMember.query(api.users.me.get, {})).rejects.toThrow(/UNAUTHENTICATED/)
  })

  it('refuses a disabled user even when a session row is left', async () => {
    const t = setup()
    const { token } = await withAdmin(t)
    await setUserField(t, admin.email, { banned: true })
    await expect((await asSession(t, token)).query(api.users.me.get, {})).rejects.toThrow(/UNAUTHENTICATED/)
  })
})
