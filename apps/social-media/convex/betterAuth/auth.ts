import { createAuth } from '../auth'
import { emptyAuthContext } from '../shared/auth'

/* Only for schema generation (`npx auth@1.7 generate` in this folder). Do not import this file at runtime. */
export const auth = createAuth(emptyAuthContext)
