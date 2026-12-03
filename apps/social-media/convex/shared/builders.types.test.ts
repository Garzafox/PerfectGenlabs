import { defineSchema, defineTable, type DataModelFromSchemaDefinition } from 'convex/server'
import { v } from 'convex/values'
import { describe, expect, it } from 'vitest'

import type { ContextReader, ContextWriter, makeBuilders } from './builders'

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

type ChannelBuilders = ReturnType<typeof makeBuilders<'channels'>>

function channelFunctions(builders: ChannelBuilders) {
  builders.query({
    args: {},
    handler: async (ctx) => {
      await ctx.db.query('channels').collect()
      // @ts-expect-error personas belongs to another context, so the channels db does not know it.
      await ctx.db.query('personas').collect()
    },
  })
  builders.mutation({
    // @ts-expect-error
    flag: 'name-suggestions',
    args: {},
    handler: async () => null,
  })
  builders.internalMutation({
    args: {},
    handler: async (ctx) => {
      // @ts-expect-error the db of a mutation knows only its own tables too.
      await ctx.db.query('personas').collect()
    },
  })
}

describe('context builders', () => {
  it('give each context a db that knows only its own tables', () => {
    expect(personasCode).toBeTypeOf('function')
    expect(channelFunctions).toBeTypeOf('function')
  })
})
