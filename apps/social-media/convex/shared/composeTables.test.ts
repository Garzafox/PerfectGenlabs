import { defineTable } from 'convex/server'
import { v } from 'convex/values'
import { describe, expect, it } from 'vitest'

import { composeTables } from './composeTables'

const table = () => defineTable({ name: v.string() })

describe('composeTables', () => {
  it('puts the tables of all contexts into one object', () => {
    expect(Object.keys(composeTables({ personas: table() }, { posts: table(), runs: table() }))).toEqual(['personas', 'posts', 'runs'])
  })

  it('throws when two contexts define the same table', () => {
    expect(() => composeTables({ posts: table() }, { posts: table() })).toThrow('Two contexts define the table "posts"')
  })
})
