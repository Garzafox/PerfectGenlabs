/* How long an Instagram code stays usable. Instagram does not publish a number, so 5 minutes is our own limit. */
export const CODE_LIFETIME_MS = 5 * 60 * 1000

/* A time without a zone ("2026-11-14T05:31:32") is read as local time by Date.parse, so it is taken as UTC here. JMAP
   sends UTC, so the countdown is the same in every time zone. */
function toEpochMs(receivedAt: string): number {
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(receivedAt)
  return Date.parse(hasZone ? receivedAt : `${receivedAt}Z`)
}

/* The milliseconds until the code expires, never less than 0. `now` is epoch milliseconds, like Date.now(). */
export function msLeft(receivedAt: string, now: number): number {
  const received = toEpochMs(receivedAt)
  if (Number.isNaN(received)) return 0
  return Math.max(0, received + CODE_LIFETIME_MS - now)
}

/* "4:07" for 247 seconds. Partial seconds round up, so "0:00" shows only when the code expired. */
export function formatCountdown(ms: number): string {
  const seconds = Math.ceil(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
