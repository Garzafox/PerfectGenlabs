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
}

/* The options of a public builder. `role` permits only users that have this role. */
export type AccessOptions = { role?: Role; flag?: FlagName }

/* Reads the user from the Better Auth session. This read is fresh, so a changed role or a ban has an effect at once. */
export async function requireUser(
  ctx: GenericQueryCtx<DataModel> | GenericActionCtx<DataModel>,
  options: AccessOptions,
): Promise<CurrentUser> {
  const authUser = await authComponent.safeGetAuthUser(ctx)
  if (!authUser) {
    throw appError('UNAUTHENTICATED', 'Sign in first.')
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
  }
}

type Definition = { handler: (ctx: object, args: unknown) => unknown }

function instrument<B>(base: B, kind: Kind, visibility: Visibility): B {
  const build = base as unknown as (definition: Definition) => unknown
  const instrumented = (definition: Definition) =>
    build({
      ...definition,
      handler: (ctx: object, args: unknown) => runWithEvent({ kind, visibility, ctx, work: async () => definition.handler(ctx, args) }),
    })
  return instrumented as unknown as B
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
  type Reader = ContextReader<DataModel, Tables>
  type Writer = ContextWriter<DataModel, Tables>

  return {
    query: customQuery(query, {
      args: {},
      input: async (ctx, _args, options: AccessOptions) => ({
        ctx: { db: ctx.db as unknown as Reader, user: await requireUser(ctx, options) },
        args: {},
      }),
    }),
    mutation: customMutation(instrumentedMutation, {
      args: {},
      input: async (ctx, _args, options: AccessOptions) => ({
        ctx: { db: ctx.db as unknown as Writer, user: await signedIn(ctx, options), event: eventOf(ctx) },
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
      input: async (ctx) => ({ ctx: { db: ctx.db as unknown as Reader }, args: {} }),
    }),
    internalMutation: customMutation(instrumentedInternalMutation, {
      args: {},
      input: async (ctx) => ({ ctx: { db: ctx.db as unknown as Writer, event: eventOf(ctx) }, args: {} }),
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
  /* 32 random bytes in base64. Never change it: the Channel passwords are encrypted with it. */
  /* The JMAP key of the Persona mailbox. The same key is in secrets.sops.env for `pnpm inbox`. */
  get mailApiKey(): string {
    return required('STALWART_API_KEY', env.STALWART_API_KEY)
  },
  get posthogProjectToken(): string | undefined {
    return env.POSTHOG_PROJECT_TOKEN
  },
  get channelSecretKey(): string {
    return required('CHANNEL_SECRET_KEY', env.CHANNEL_SECRET_KEY)
  },
}

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw appError('NOT_CONFIGURED', `The env variable ${name} is not set on this deployment.`)
  }
  return value
}
