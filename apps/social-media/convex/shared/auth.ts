import type { GenericMutationCtx } from 'convex/server'

import type { DataModel } from '../_generated/dataModel'
import { createAuth } from '../auth'

/* The Better Auth server API for a mutation of any context. Better Auth reads and writes only the component tables
   through ctx.runQuery and ctx.runMutation, never ctx.db, so the db type of a context does not matter here. */
export function authApi(ctx: Omit<GenericMutationCtx<DataModel>, 'db'>) {
  return createAuth(ctx as GenericMutationCtx<DataModel>).api
}
