import type { BetterAuthOptions } from 'better-auth'
import { APIError, createAuthMiddleware, getSessionFromCtx, isAPIError } from 'better-auth/api'

import { isCommonPassword, isTemporaryPasswordExpired, mustChangePassword, TEMPORARY_PASSWORD_LIFETIME_MS } from './shared/passwords'

export const AUTH_ERRORS = {
  PASSWORD_TOO_COMMON: {
    code: 'PASSWORD_TOO_COMMON',
    message: 'This password is on the list of common passwords. Choose another password.',
  },
  TEMPORARY_PASSWORD_EXPIRED: {
    code: 'TEMPORARY_PASSWORD_EXPIRED',
    message: 'The temporary password expired. Ask an admin for a new one.',
  },
  PASSWORD_CHANGE_REQUIRED: { code: 'PASSWORD_CHANGE_REQUIRED', message: 'Change the temporary password first.' },
  TOO_MANY_ATTEMPTS: { code: 'TOO_MANY_ATTEMPTS', message: 'Too many sign-in attempts for this email. Wait one minute.' },
} as const

const NEW_PASSWORD_FIELD: Readonly<Record<string, string>> = {
  '/sign-up/email': 'password',
  '/admin/create-user': 'password',
  '/admin/set-user-password': 'newPassword',
  '/change-password': 'newPassword',
  '/set-password': 'newPassword',
  '/reset-password': 'newPassword',
}

export const EMAIL_SIGN_IN_LIMIT = { window: 60, max: 5 }
export const ADDRESS_SIGN_IN_LIMIT = { window: 60, max: 30 }

export const RATE_LIMIT = {
  enabled: true,
  storage: 'database',
  window: 60,
  max: 100,
  customRules: {
    '/sign-in/email': ADDRESS_SIGN_IN_LIMIT,
    '/change-password': { window: 60, max: 10 },
    '/get-session': false,
    '/convex/token': false,
    '/convex/jwks': false,
    '/convex/.well-known/openid-configuration': false,
  },
} as const satisfies BetterAuthOptions['rateLimit']

type HookContext = Parameters<Parameters<typeof createAuthMiddleware>[0]>[0]

export function temporaryPasswordExpiry(user: object | null | undefined): number | null {
  const value: unknown = user ? Reflect.get(user, 'temporaryPasswordExpiresAt') : null
  return typeof value === 'number' ? value : null
}

function newPasswordIn(path: string, body: unknown): string | undefined {
  const field = NEW_PASSWORD_FIELD[path]
  if (!field || typeof body !== 'object' || body === null) return undefined
  const value: unknown = Reflect.get(body, field)
  return typeof value === 'string' ? value : undefined
}

async function emailLimitKey(email: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email.trim().toLowerCase()))
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `email:${hex}|/sign-in/email`
}

async function consumeEmailSignIn(adapter: HookContext['context']['adapter'], email: string, now: number): Promise<boolean> {
  const key = await emailLimitKey(email)
  const where = [{ field: 'key', value: key }]
  const row = await adapter.findOne<{ count: number; lastRequest: number }>({ model: 'rateLimit', where })
  if (!row) {
    await adapter.create({ model: 'rateLimit', data: { key, count: 1, lastRequest: now } })
    return true
  }
  if (now - Number(row.lastRequest) >= EMAIL_SIGN_IN_LIMIT.window * 1000) {
    await adapter.update({ model: 'rateLimit', where, update: { count: 1, lastRequest: now } })
    return true
  }
  if (row.count >= EMAIL_SIGN_IN_LIMIT.max) return false
  await adapter.update({ model: 'rateLimit', where, update: { count: row.count + 1, lastRequest: now } })
  return true
}

function bodyEmail(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null) return undefined
  const email: unknown = Reflect.get(body, 'email')
  return typeof email === 'string' ? email : undefined
}

function returnedUserId(returned: unknown): string | undefined {
  if (typeof returned !== 'object' || returned === null) return undefined
  const user: unknown = Reflect.get(returned, 'user')
  if (typeof user !== 'object' || user === null) return undefined
  const id: unknown = Reflect.get(user, 'id')
  return typeof id === 'string' ? id : undefined
}

function bodyUserId(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null) return undefined
  const id: unknown = Reflect.get(body, 'userId')
  return typeof id === 'string' ? id : undefined
}

async function limitEmailSignIn(ctx: HookContext): Promise<void> {
  const email = ctx.path === '/sign-in/email' ? bodyEmail(ctx.body) : undefined
  if (email !== undefined && !(await consumeEmailSignIn(ctx.context.adapter, email, Date.now()))) {
    throw APIError.from('TOO_MANY_REQUESTS', AUTH_ERRORS.TOO_MANY_ATTEMPTS)
  }
}

function refuseCommonPassword(ctx: HookContext): void {
  const newPassword = newPasswordIn(ctx.path, ctx.body)
  if (newPassword !== undefined && isCommonPassword(newPassword)) {
    throw APIError.from('BAD_REQUEST', AUTH_ERRORS.PASSWORD_TOO_COMMON)
  }
}

async function prepareChangePassword(ctx: HookContext) {
  const session = await getSessionFromCtx(ctx)
  if (session && isTemporaryPasswordExpired(temporaryPasswordExpiry(session.user), Date.now())) {
    throw APIError.from('FORBIDDEN', AUTH_ERRORS.TEMPORARY_PASSWORD_EXPIRED)
  }
  return { context: { body: { ...ctx.body, revokeOtherSessions: true } } }
}

async function refuseAdminWithTemporaryPassword(ctx: HookContext): Promise<void> {
  const session = await getSessionFromCtx(ctx)
  if (session && mustChangePassword(temporaryPasswordExpiry(session.user))) {
    throw APIError.from('FORBIDDEN', AUTH_ERRORS.PASSWORD_CHANGE_REQUIRED)
  }
}

export const authHooks = {
  before: createAuthMiddleware(async (ctx) => {
    await limitEmailSignIn(ctx)
    refuseCommonPassword(ctx)
    if (ctx.path === '/change-password') return prepareChangePassword(ctx)
    if (ctx.path.startsWith('/admin/')) await refuseAdminWithTemporaryPassword(ctx)
    return undefined
  }),
  after: createAuthMiddleware(async (ctx) => {
    const returned = ctx.context.returned
    if (isAPIError(returned)) return
    const { internalAdapter } = ctx.context
    const expiresAt = Date.now() + TEMPORARY_PASSWORD_LIFETIME_MS
    if (ctx.path === '/admin/create-user') {
      const userId = returnedUserId(returned)
      if (userId) await internalAdapter.updateUser(userId, { temporaryPasswordExpiresAt: expiresAt })
    }
    if (ctx.path === '/admin/set-user-password') {
      const userId = bodyUserId(ctx.body)
      if (userId) {
        await internalAdapter.updateUser(userId, { temporaryPasswordExpiresAt: expiresAt })
        await internalAdapter.deleteUserSessions(userId)
      }
    }
    if (ctx.path === '/change-password') {
      const userId = returnedUserId(returned)
      if (userId) await internalAdapter.updateUser(userId, { temporaryPasswordExpiresAt: null })
    }
  }),
} satisfies BetterAuthOptions['hooks']

export const sessionHooks = {
  create: {
    before: async (session, ctx) => {
      if (!ctx) return
      const user = await ctx.context.internalAdapter.findUserById(session.userId)
      if (isTemporaryPasswordExpired(temporaryPasswordExpiry(user), Date.now())) {
        throw APIError.from('FORBIDDEN', AUTH_ERRORS.TEMPORARY_PASSWORD_EXPIRED)
      }
    },
  },
} satisfies NonNullable<BetterAuthOptions['databaseHooks']>['session']
