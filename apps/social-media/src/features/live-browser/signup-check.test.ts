import { describe, expect, it } from 'vitest'

import type { SignUpForm } from './protocol'
import { changedHandle, checkSignUp } from './signup-check'

const persona = {
  name: 'Valeria Cantú Garza',
  handle: 'valeria.cantu',
  mailAddress: 'valeria.cantu@creators.perfect-genlabs.com',
  birthday: '2006-09-06',
}

const full: SignUpForm = {
  email: 'valeria.cantu@creators.perfect-genlabs.com',
  name: 'Valeria Cantú Garza',
  username: 'valeria.cantu',
  hasPassword: true,
  birthday: { month: 'September', day: '6', year: '2006' },
}

describe('checkSignUp', () => {
  it('is ready when every field has the Persona value', () => {
    expect(checkSignUp(full, persona)).toEqual({ mail: 'ok', name: 'ok', username: 'ok', password: 'ok', birthday: 'ok', isReady: true })
  })

  it('is not ready while a field is empty', () => {
    const result = checkSignUp({ ...full, hasPassword: false, birthday: { month: 'September', day: '', year: '2006' } }, persona)
    expect(result.password).toBe('empty')
    expect(result.birthday).toBe('empty')
    expect(result.isReady).toBe(false)
  })

  it('marks other values but stays ready', () => {
    const result = checkSignUp({ ...full, username: 'valeria.cantu2026', birthday: { month: 'Sept', day: '7', year: '2006' } }, persona)
    expect(result.username).toBe('different')
    expect(result.birthday).toBe('different')
    expect(result.isReady).toBe(true)
  })

  it('ignores case and spaces in the email', () => {
    expect(checkSignUp({ ...full, email: ' Valeria.Cantu@creators.perfect-genlabs.com ' }, persona).mail).toBe('ok')
  })
})

describe('changedHandle', () => {
  it('gives the sent user name when Instagram changed it', () => {
    expect(changedHandle({ ...full, username: 'Valeria.Cantu2026' }, 'valeria.cantu')).toBe('valeria.cantu2026')
  })

  it('gives null for the same or an empty user name', () => {
    expect(changedHandle(full, 'valeria.cantu')).toBeNull()
    expect(changedHandle({ ...full, username: '' }, 'valeria.cantu')).toBeNull()
  })
})
