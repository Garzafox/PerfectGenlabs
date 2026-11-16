/* The birthday of a Persona, as an ISO date (YYYY-MM-DD). Instagram asks for it at sign-up. A Persona is an adult. */

export const MIN_AGE = 18
export const MAX_AGE = 80

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

/* The age in full years on the day `now`, in UTC. Null for a date that does not exist, for example 2001-02-30. */
export function ageOn(birthday: string, now: Date): number | null {
  const match = ISO_DATE.exec(birthday)
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null
  const hadBirthday = now.getUTCMonth() > month - 1 || (now.getUTCMonth() === month - 1 && now.getUTCDate() >= day)
  return now.getUTCFullYear() - year - (hadBirthday ? 0 : 1)
}

/* True when the birthday is a real date and gives an age from MIN_AGE to MAX_AGE. */
export function isValidBirthday(birthday: string, now: Date): boolean {
  const age = ageOn(birthday, now)
  return age !== null && age >= MIN_AGE && age <= MAX_AGE
}
