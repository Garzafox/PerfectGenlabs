import { defineSchema } from 'convex/server'

import { composeTables } from './shared/composeTables'
import { personasTables } from './personas/tables'
import { usersTables } from './users/tables'

/* Each context owns its tables in <context>/tables.ts. Add a context's tables here (issue #66). */
export default defineSchema(composeTables(usersTables, personasTables))
