import type { TableDefinition } from 'convex/server'

type Tables = Record<string, TableDefinition>

/* Puts the tables of all contexts into one object for defineSchema (issue #66). An object spread keeps the last of two
   tables with the same name and gives no error, so this function throws instead. */
export function composeTables<A extends Tables>(a: A): A
export function composeTables<A extends Tables, B extends Tables>(a: A, b: B): A & B
export function composeTables<A extends Tables, B extends Tables, C extends Tables>(a: A, b: B, c: C): A & B & C
export function composeTables<A extends Tables, B extends Tables, C extends Tables, D extends Tables>(a: A, b: B, c: C, d: D): A & B & C & D
export function composeTables(...parts: Tables[]): Tables {
  const all: Tables = {}
  for (const part of parts) {
    for (const [name, table] of Object.entries(part)) {
      if (name in all) {
        throw new Error(`Two contexts define the table "${name}". Table names must be unique.`)
      }
      all[name] = table
    }
  }
  return all
}
