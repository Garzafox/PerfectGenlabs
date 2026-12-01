/* The three parts of the birthday field (day, month, year) and the ISO date (YYYY-MM-DD) that the server checks.
   The ages match convex/personas/domain/birthday.ts. */

export const MIN_AGE = 18
export const MAX_AGE = 80
const RANDOM_MIN_AGE = 21
const RANDOM_MAX_AGE = 32

export type BirthdayParts = { day: string; month: string; year: string }

export const EMPTY_PARTS: BirthdayParts = { day: '', month: '', year: '' }

export function splitBirthday(iso: string): BirthdayParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return EMPTY_PARTS
  const [, year = '', month = '', day = ''] = match
  return { year, month: String(Number(month)), day: String(Number(day)) }
}

/* The ISO date, or '' while a part is missing. */
export function joinBirthday({ day, month, year }: BirthdayParts): string {
  if (!day || !month || !year) return ''
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
}

/* The number of days in a month. Without a year it allows 29 days in February. */
export function daysIn(month: string, year: string): number {
  if (!month) return 31
  return new Date(Date.UTC(year ? Number(year) : 2000, Number(month), 0)).getUTCDate()
}

/* A day that is too large for the new month becomes the last day of that month. */
export function withPart(parts: BirthdayParts, change: Partial<BirthdayParts>): BirthdayParts {
  const next = { ...parts, ...change }
  if (next.day && Number(next.day) > daysIn(next.month, next.year)) {
    next.day = String(daysIn(next.month, next.year))
  }
  return next
}

/* The years that can give an age from MIN_AGE to MAX_AGE, newest first. */
export function birthdayYears(now: Date): string[] {
  const newest = now.getFullYear() - MIN_AGE
  return Array.from({ length: MAX_AGE - MIN_AGE + 1 }, (_, i) => String(newest - i))
}

/* A birthday for an age from 21 to 32. `random` gives a number in [0, 1). */
export function randomBirthday(now: Date, random: () => number = Math.random): BirthdayParts {
  const age = RANDOM_MIN_AGE + Math.floor(random() * (RANDOM_MAX_AGE - RANDOM_MIN_AGE + 1))
  const year = String(now.getFullYear() - age - 1)
  const month = String(1 + Math.floor(random() * 12))
  const day = String(1 + Math.floor(random() * daysIn(month, year)))
  return { day, month, year }
}

/* The month names in the user's language, for example "enero". */
export function monthNames(locale: string): string[] {
  const format = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' })
  return Array.from({ length: 12 }, (_, i) => format.format(new Date(Date.UTC(2000, i, 1))))
}
