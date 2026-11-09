import { makeBuilders } from '../shared/builders'

/* The users context has no tables, so ctx.db knows no tables here. Read users through the Better Auth component. */
export const {
  query: usersQuery,
  mutation: usersMutation,
  action: usersAction,
  internalQuery: usersInternalQuery,
  internalMutation: usersInternalMutation,
  internalAction: usersInternalAction,
} = makeBuilders<never>()
