import { readField } from '../../shared/fields'
import { isValidHandle, mailAddressFor, toHandle } from './handle'

export type NameSuggestion = { name: string; handle: string; mailAddress: string }

/* One suggestion from the AI answer, or null. A bad handle is made again from the name. */
function toSuggestion(item: unknown): NameSuggestion | null {
  const name = readField(item, 'name')
  const handle = readField(item, 'handle')
  const cleanName = typeof name === 'string' ? name.trim() : ''
  if (!cleanName) return null
  const proposed = typeof handle === 'string' ? toHandle(handle) : ''
  const finalHandle = isValidHandle(proposed) ? proposed : toHandle(cleanName)
  if (!isValidHandle(finalHandle)) return null
  return { name: cleanName, handle: finalHandle, mailAddress: mailAddressFor(finalHandle) }
}

/* Keeps only usable suggestions from the AI answer, without repeated handles, at most `max`. */
export function cleanSuggestions(answer: unknown, max: number): NameSuggestion[] {
  const list = readField(answer, 'suggestions')
  if (!Array.isArray(list)) return []
  const byHandle = new Map<string, NameSuggestion>()
  for (const suggestion of list.map(toSuggestion)) {
    if (suggestion && !byHandle.has(suggestion.handle)) byHandle.set(suggestion.handle, suggestion)
  }
  return [...byHandle.values()].slice(0, max)
}
