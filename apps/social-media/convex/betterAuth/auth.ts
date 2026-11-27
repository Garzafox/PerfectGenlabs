import type { GenericCtx } from '@convex-dev/better-auth'

import type { DataModel } from '../_generated/dataModel'
import { createAuth } from '../auth'

/* Only for schema generation (`npx auth@1.7 generate` in this folder). Do not import this file at runtime. */
export const auth = createAuth({} as GenericCtx<DataModel>)
