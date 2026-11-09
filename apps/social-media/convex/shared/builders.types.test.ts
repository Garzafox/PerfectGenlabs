import { defineSchema, defineTable, type DataModelFromSchemaDefinition } from 'convex/server'
import { v } from 'convex/values'
import { describe, expect, it } from 'vitest'

import type { ContextReader, ContextWriter } from './builders'

/* A data model with tables of two contexts. `pnpm typecheck` checks the @ts-expect-error lines (issue #66). */
const schema = defineSchema({
  channels: defineTable({ handle: v.string() }),
  posts: defineTable({ caption: v.string() }),
})
type TwoContexts = DataModelFromSchemaDefinition<typeof schema>

async function personasCode(db: ContextReader<TwoContexts, 'channels'>, writer: ContextWriter<TwoContexts, 'channels'>) {
  await db.query('channels').collect()
  // @ts-expect-error posts belongs to the content context, so the personas db does not know it.
  await db.query('posts').collect()
  // @ts-expect-error a write to a table of another context fails too.
  await writer.insert('posts', { caption: 'x' })
}

describe('context builders', () => {
  it('give each context a db that knows only its own tables', () => {
    expect(personasCode).toBeTypeOf('function')
  })
})
