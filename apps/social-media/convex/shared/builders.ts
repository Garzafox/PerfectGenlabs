import { customAction, customMutation, customQuery } from 'convex-helpers/server/customFunctions'
import type {
  GenericActionCtx,
  GenericDataModel,
  GenericDatabaseReader,
  GenericDatabaseWriter,
  GenericQueryCtx,
  TableNamesInDataModel,
} from 'convex/server'

import type { DataModel } from '../_generated/dataModel'
import { action, env, internalAction, internalMutation, internalQuery, mutation, query } from '../_generated/server'
import { authComponent } from '../auth'
import { appError } from './errors'
import { requireFlagOn, type FlagName } from './flags'
import { DEFAULT_LOCALE, isLocale, type Locale } from './locales'
import { mustChangePassword } from './passwords'
import { hasRole, mainRole, type Role } from './roles'
import { eventOf, runWithEvent, type Kind, type Visibility } from './wideEvent'

/* The only file that imports _generated/server (issue #66). Each context calls makeBuilders once, in
   <context>/builders.ts, with the names of its own tables. */

export type TableName = TableNamesInDataModel<DataModel>

/* The db of one context: it knows only the tables of that context. */
export type ContextReader<DM extends GenericDataModel, Tables extends TableNamesInDataModel<DM>> = GenericDatabaseReader<Pick<DM, Tables>>
export type ContextWriter<DM extends GenericDataModel, Tables extends TableNamesInDataModel<DM>> = GenericDatabaseWriter<Pick<DM, Tables>>

/* The signed-in user that a public builder puts on ctx.user. */
export type CurrentUser = {
  id: string
  name: string
  email: string
  role: Role
  locale: Locale
  mustChangePassword: boolean
}

/* The options of a public builder. `role` permits only users that have this role. */
export type RoleOption = { role?: Role; allowTemporaryPassword?: boolean }
export type AccessOptions = RoleOption & { flag?: FlagName }

/* Reads the user from the Better Auth session. This read is fresh, so a changed role or a ban has an effect at once. */
export async function requireUser(
  ctx: GenericQueryCtx<DataModel> | GenericActionCtx<DataModel>,
  options: AccessOptions,
): Promise<CurrentUser> {
  const authUser = await authComponent.safeGetAuthUser(ctx)
  if (!authUser) {
    throw appError('UNAUTHENTICATED', 'Sign in first.')
  }
  if (authUser.banned === true) {
    throw appError('UNAUTHENTICATED', 'This user is disabled.')
  }
  const temporaryPassword = mustChangePassword(authUser.temporaryPasswordExpiresAt)
  if (temporaryPassword && !options.allowTemporaryPassword) {
    throw appError('PASSWORD_CHANGE_REQUIRED', 'Change the temporary password first.')
  }
  if (options.role && !hasRole(authUser.role, options.role)) {
    throw appError('FORBIDDEN', `This function needs the role "${options.role}".`)
  }
  return {
    id: authUser._id,
    name: authUser.name,
    email: authUser.email,
    role: mainRole(authUser.role),
    locale: isLocale(authUser.locale) ? authUser.locale : DEFAULT_LOCALE,
    mustChangePassword: temporaryPassword,
  }
}

type Definition = { handler: (ctx: object, ...args: unknown[]) => unknown }

function instrument<B extends (definition: Definition) => unknown>(base: B, kind: Kind, visibility: Visibility): B {
  const instrumented = (definition: Definition) =>
    base({
      ...definition,
      handler: (ctx: object, ...args: unknown[]) =>
        runWithEvent({ kind, visibility, ctx, work: async () => definition.handler(ctx, ...args) }),
    })
  return Object.assign(instrumented, base)
}

async function signedIn(ctx: GenericQueryCtx<DataModel> | GenericActionCtx<DataModel>, options: AccessOptions) {
  const user = await requireUser(ctx, options)
  eventOf(ctx).enrich({ user: { id: user.id, role: user.role } })
  return user
}

async function requireFlag(ctx: object, options: AccessOptions): Promise<void> {
  if (options.flag) await requireFlagOn(ctx, options.flag, config.posthogProjectToken)
}

const instrumentedMutation = instrument(mutation, 'mutation', 'public')
const instrumentedInternalMutation = instrument(internalMutation, 'mutation', 'internal')
const instrumentedAction = instrument(action, 'action', 'public')
const instrumentedInternalAction = instrument(internalAction, 'action', 'internal')

/* The builders of one context. ctx.db knows only the tables in `Tables`, so a query on the table of another context
   fails the typecheck. Public builders always need a signed-in user. Internal builders do no auth check. There is no
   builder for signed-out users. */
export function makeBuilders<Tables extends TableName>() {
  const readerOf = (db: GenericDatabaseReader<DataModel>): ContextReader<DataModel, Tables> => ({ ...db })
  const writerOf = (db: GenericDatabaseWriter<DataModel>): ContextWriter<DataModel, Tables> => db

  return {
    query: customQuery(query, {
      args: {},
      input: async (ctx, _args, options: RoleOption) => ({
        ctx: { db: readerOf(ctx.db), user: await requireUser(ctx, options) },
        args: {},
      }),
    }),
    mutation: customMutation(instrumentedMutation, {
      args: {},
      input: async (ctx, _args, options: RoleOption) => ({
        ctx: { db: writerOf(ctx.db), user: await signedIn(ctx, options), event: eventOf(ctx) },
        args: {},
      }),
    }),
    action: customAction(instrumentedAction, {
      args: {},
      input: async (ctx, _args, options: AccessOptions) => {
        const user = await signedIn(ctx, options)
        await requireFlag(ctx, options)
        return { ctx: { user, event: eventOf(ctx) }, args: {} }
      },
    }),
    internalQuery: customQuery(internalQuery, {
      args: {},
      input: async (ctx) => ({ ctx: { db: readerOf(ctx.db) }, args: {} }),
    }),
    internalMutation: customMutation(instrumentedInternalMutation, {
      args: {},
      input: async (ctx) => ({ ctx: { db: writerOf(ctx.db), event: eventOf(ctx) }, args: {} }),
    }),
    internalAction: customAction(instrumentedInternalAction, {
      args: {},
      input: async (ctx) => ({ ctx: { event: eventOf(ctx) }, args: {} }),
    }),
  }
}

/* The settings of the deployment, from the env variables in convex.config.ts. Each getter fails with a clear message
   when its variable is missing, so a missing key shows where it is used. Set a key with `npx convex env set <NAME>`. */
export const config = {
  get openRouterApiKey(): string {
    return required('OPENROUTER_API_KEY', env.OPENROUTER_API_KEY)
  },
  /* The JMAP key of the Persona mailbox. The same key is in secrets.sops.env for `pnpm inbox`. */
  get mailApiKey(): string {
    return required('STALWART_API_KEY', env.STALWART_API_KEY)
  },
  get posthogProjectToken(): string | undefined {
    return env.POSTHOG_PROJECT_TOKEN
  },
  get channelSecretKeys(): { key: string; version: string | undefined; previousKey: string | undefined } {
    return {
      key: required('CHANNEL_SECRET_KEY', env.CHANNEL_SECRET_KEY),
      version: env.CHANNEL_SECRET_KEY_VERSION,
      previousKey: env.CHANNEL_SECRET_PREVIOUS_KEY,
    }
  },
  get metaApp(): MetaAppConfig {
    return {
      appId: required('META_APP_ID', env.META_APP_ID),
      configId: required('META_CONFIG_ID', env.META_CONFIG_ID),
      appSecret: required('META_APP_SECRET', env.META_APP_SECRET),
      redirectUri: required('META_REDIRECT_URI', env.META_REDIRECT_URI),
    }
  },
}

export type MetaAppConfig = { appId: string; configId: string; appSecret: string; redirectUri: string }

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw appError('NOT_CONFIGURED', `The env variable ${name} is not set on this deployment.`)
  }
  return value
}
