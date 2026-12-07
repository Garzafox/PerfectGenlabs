import { ConvexError } from 'convex/values'

import type { Role } from './roles'

export type Kind = 'mutation' | 'action'
export type Visibility = 'public' | 'internal'
export type Outcome = 'success' | 'client_error' | 'error'

type ErrorFields = { code?: string; type?: string; message?: string }

export type Enrichment = {
  user?: { id: string; role: Role }
  persona?: { id: string }
  channel?: { id: string }
  suggestions?: { count: number }
  instagram_code?: { found: boolean }
  flag?: { name: string; value: boolean; source: string }
  meta_connect?: { step: 'start' | 'complete' | 'disconnect'; state_problem?: string; instagram_accounts?: number }
  key_rotation?: { reencrypted: number; more: boolean }
}

export type WideEvent = Enrichment & {
  wide_event: 1
  service: 'social-media'
  timestamp: string
  kind: Kind
  visibility: Visibility
  outcome: Outcome
  duration_ms?: number
  error?: ErrorFields
}

export type EventHandle = { enrich(fields: Enrichment): void }

export const MESSAGE_LIMIT = 500

const EMAIL = /[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+/g
const TOKEN = /[A-Za-z0-9+/_=-]{24,}/g
const VALUE_MARKERS = /got `|\n\s*Value:/

export function scrubText(text: string): string {
  const head = text.split(VALUE_MARKERS)[0] ?? ''
  return head.replace(EMAIL, '[email]').replace(TOKEN, '[redacted]').slice(0, MESSAGE_LIMIT)
}

function hasCode(data: unknown): data is { code: string } {
  return typeof data === 'object' && data !== null && 'code' in data && typeof data.code === 'string'
}

export function outcomeOf(thrown: unknown): { outcome: Outcome; error: ErrorFields } {
  if (thrown instanceof ConvexError && hasCode(thrown.data)) {
    return { outcome: 'client_error', error: { code: thrown.data.code } }
  }
  const type = thrown instanceof Error ? thrown.name : typeof thrown
  const message = thrown instanceof Error ? thrown.message : String(thrown)
  return { outcome: 'error', error: { type, message: scrubText(message) } }
}

const handles = new WeakMap<object, EventHandle>()

const noopHandle: EventHandle = { enrich: () => undefined }

export function eventOf(ctx: object): EventHandle {
  return handles.get(ctx) ?? noopHandle
}

function emit(event: WideEvent): void {
  try {
    const line = JSON.stringify(event)
    if (event.outcome === 'error') console.error(line)
    else console.info(line)
  } catch {
    return
  }
}

export type Run<T> = { kind: Kind; visibility: Visibility; ctx: object; work: () => Promise<T> }

export async function runWithEvent<T>({ kind, visibility, ctx, work }: Run<T>): Promise<T> {
  const draft: Enrichment & { error?: ErrorFields } = {}
  handles.set(ctx, { enrich: (fields) => Object.assign(draft, fields) })
  const started = Date.now()
  const timestamp = new Date(started).toISOString()
  let outcome: Outcome = 'success'
  try {
    return await work()
  } catch (thrown) {
    ;({ outcome, error: draft.error } = outcomeOf(thrown))
    throw thrown
  } finally {
    const duration = kind === 'action' ? { duration_ms: Date.now() - started } : {}
    emit({ wide_event: 1, service: 'social-media', timestamp, kind, visibility, outcome, ...duration, ...draft })
  }
}
