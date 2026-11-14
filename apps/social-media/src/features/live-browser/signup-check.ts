import type { SignUpForm } from './protocol'

/* ok: the form has the Persona value. different: the form has another value. empty: the field is empty. */
export type FieldCheck = 'ok' | 'different' | 'empty'

export type SignUpCheck = {
  mail: FieldCheck
  name: FieldCheck
  username: FieldCheck
  password: 'ok' | 'empty'
  birthday: FieldCheck
  /* Every field has a value, so Instagram can take the form. A different value does not block: the person chose it. */
  isReady: boolean
}

export type PersonaFacts = { name: string; handle: string; mailAddress: string; birthday: string | null }

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

function check(value: string, expected: string): FieldCheck {
  if (!value.trim()) return 'empty'
  return same(value, expected) ? 'ok' : 'different'
}

/* The month is a word in the page language, so only the day and the year are compared. */
function checkBirthday(parts: SignUpForm['birthday'], birthday: string | null): FieldCheck {
  if (!parts.month || !parts.day || !parts.year) return 'empty'
  if (!birthday) return 'different'
  const [year, , day] = birthday.split('-').map(Number)
  return Number(parts.year) === year && Number(parts.day) === day ? 'ok' : 'different'
}

export function checkSignUp(form: SignUpForm, persona: PersonaFacts): SignUpCheck {
  const result = {
    mail: check(form.email, persona.mailAddress),
    name: check(form.name, persona.name),
    username: check(form.username, persona.handle),
    password: form.hasPassword ? ('ok' as const) : ('empty' as const),
    birthday: checkBirthday(form.birthday, persona.birthday),
  }
  return { ...result, isReady: Object.values(result).every((value) => value !== 'empty') }
}

/* The handle that the form sent, when it is not the handle of the Channel. Instagram can change a taken user name. */
export function changedHandle(form: SignUpForm, handle: string): string | null {
  const sent = form.username.trim().toLowerCase()
  return sent && sent !== handle ? sent : null
}
