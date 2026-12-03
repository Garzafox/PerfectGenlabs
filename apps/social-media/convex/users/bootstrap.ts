import { v } from 'convex/values'

import { components } from '../_generated/api'
import { authApi } from '../shared/auth'
import { appError } from '../shared/errors'
import { usersInternalMutation } from './builders'

/* Creates the first admin, one time (issue #64). Run it with `npx convex run users/bootstrap:createFirstAdmin`.
   It is internal, so no client can call it. Without request headers, Better Auth skips the permission check of
   createUser, so this function must refuse to run when any user exists. */
export const createFirstAdmin = usersInternalMutation({
  args: { email: v.string(), name: v.string(), password: v.string() },
  handler: async (ctx, args) => {
    const anyUser = await ctx.runQuery(components.betterAuth.adapter.findOne, { model: 'user' })
    if (anyUser) {
      throw appError('ALREADY_DONE', 'A user exists. An admin adds the other users on /settings/users.')
    }
    const { user } = await authApi(ctx).createUser({ body: { ...args, role: 'admin' } })
    await ctx.runMutation(components.betterAuth.adapter.updateOne, {
      input: { model: 'user', where: [{ field: '_id', value: user.id }], update: { temporaryPasswordExpiresAt: null } },
    })
    return { id: user.id, email: user.email }
  },
})
