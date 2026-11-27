import type { TableDefinition } from 'convex/server'

type Tables = Record<string, TableDefinition>

type Merge<Parts extends Tables[]> = Parts extends [infer First extends Tables, ...infer Rest extends Tables[]]
  ? First & Merge<Rest>
  : unknown

/* Puts the tables of all contexts into one object for defineSchema (issue #66). An object spread keeps the last of two
   tables with the same name and gives no error, so this function throws instead. */
export function composeTables<const Parts extends Tables[]>(...parts: Parts): Merge<Parts> {
  const all: Tables = {}
  for (const part of parts) {
    for (const [name, table] of Object.entries(part)) {
      if (name in all) {
        throw new Error(`Two contexts define the table "${name}". Table names must be unique.`)
      }
      all[name] = table
    }
  }
  return all as Merge<Parts>
}
