import { convexQuery } from '@convex-dev/react-query'
import type { FunctionReturnType } from 'convex/server'

import { api } from '#convex/_generated/api'

/* The signed-in user, as a live Convex query. The signed-in layout loads it, so every page under it has it. */
export const meQuery = convexQuery(api.users.me.get, {})

export type Me = FunctionReturnType<typeof api.users.me.get>
