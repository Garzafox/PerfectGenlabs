import { createClient, type GenericCtx } from '@convex-dev/better-auth'
import { convex } from '@convex-dev/better-auth/plugins'
import type { BetterAuthOptions } from 'better-auth'
import { betterAuth } from 'better-auth/minimal'
import { admin } from 'better-auth/plugins/admin'

import { components } from './_generated/api'
import type { DataModel } from './_generated/dataModel'
import authConfig from './auth.config'
import { authHooks, RATE_LIMIT, sessionHooks } from './authPolicy'
import authSchema from './betterAuth/schema'
import { convexEnv } from './env'
import { DEFAULT_LOCALE, isLocale } from './shared/locales'

/* A Standard Schema check, so that Better Auth accepts only the portal languages. The schema generator cannot write an
   enum field, so the field type is a plain string. */
const localeSchema = {
  '~standard': {
    version: 1,
    vendor: 'perfect-genlabs',
    validate: (value: unknown) => (isLocale(value) ? { value } : { issues: [{ message: 'Use es-MX or en.' }] }),
  },
} as const

/* Better Auth on Convex with Local Install (issue #64). Users come only from an admin: sign-up is off, and the portal
   sends no email, so email verification and password-reset emails are off too. */
export const authComponent = createClient<DataModel, typeof authSchema>(components.betterAuth, {
  local: { schema: authSchema },
})

export const createAuthOptions = (ctx: GenericCtx<DataModel>) => {
  const { siteUrl } = convexEnv()
  return {
    ...(siteUrl ? { baseURL: siteUrl } : {}),
    database: authComponent.adapter(ctx),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      requireEmailVerification: false,
    },
    user: {
      additionalFields: {
        /* The language of the portal for this user (issue #69). The browser keeps a copy in a cookie. */
        locale: { type: 'string', required: false, defaultValue: DEFAULT_LOCALE, input: true, validator: { input: localeSchema } },
        temporaryPasswordExpiresAt: { type: 'number', required: false, input: false },
      },
    },
    rateLimit: RATE_LIMIT,
    hooks: authHooks(ctx),
    databaseHooks: { session: sessionHooks },
    plugins: [admin(), convex({ authConfig })],
  } satisfies BetterAuthOptions
}

export const createAuth = (ctx: GenericCtx<DataModel>) => betterAuth(createAuthOptions(ctx))
