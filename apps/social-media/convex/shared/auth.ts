import type { GenericActionCtx, GenericMutationCtx } from 'convex/server'

import type { DataModel } from '../_generated/dataModel'
import { createAuth } from '../auth'

const unavailable = (): never => {
  throw new Error('Better Auth cannot use this part of the context here.')
}

/* An action context in which no function works. Better Auth reads and writes only the component tables through
   ctx.runQuery and ctx.runMutation, never ctx.db, so these stubs are never called. */
export const emptyAuthContext: GenericActionCtx<DataModel> = {
  runQuery: unavailable,
  runMutation: unavailable,
  runAction: unavailable,
  vectorSearch: unavailable,
  auth: { getUserIdentity: unavailable },
  scheduler: { runAfter: unavailable, runAt: unavailable, cancel: unavailable },
  storage: {
    getUrl: unavailable,
    getMetadata: unavailable,
    generateUploadUrl: unavailable,
    delete: unavailable,
    get: unavailable,
    store: unavailable,
  },
  meta: { getFunctionMetadata: unavailable, getDeploymentMetadata: unavailable, getRequestMetadata: unavailable },
}

export function authApi(ctx: Omit<GenericMutationCtx<DataModel>, 'db'>) {
  const { runQuery, runMutation, auth, scheduler } = ctx
  return createAuth({ ...emptyAuthContext, runQuery, runMutation, auth, scheduler }).api
}
