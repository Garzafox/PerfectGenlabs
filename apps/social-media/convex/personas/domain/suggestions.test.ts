import { expect, it } from 'vitest'

import { cleanSuggestions } from './suggestions'

it('keeps good suggestions and adds the mail address', () => {
  expect(cleanSuggestions({ suggestions: [{ name: 'Valeria Garza', handle: 'vale.garza' }] }, 5)).toEqual([
    { name: 'Valeria Garza', handle: 'vale.garza', mailAddress: 'vale.garza@creators.perfect-genlabs.com' },
  ])
})

it('repairs a bad handle, and makes one from the name when nothing is left', () => {
  const out = cleanSuggestions(
    {
      suggestions: [
        { name: 'Sofía Cantú', handle: '@Sofía.Cantú' },
        { name: 'Ji-woo Kim', handle: '김지우' },
      ],
    },
    5,
  )
  expect(out.map((s) => s.handle)).toEqual(['sofia.cantu', 'ji.woo.kim'])
})

it('drops items without a name, repeated handles and items after the maximum', () => {
  const out = cleanSuggestions(
    {
      suggestions: [
        { name: '', handle: 'empty' },
        { name: 'Ana Garza', handle: 'ana.garza' },
        { name: 'Ana Garza Treviño', handle: 'ana.garza' },
        { name: 'Dani Elizondo', handle: 'dani.elizondo' },
        { name: 'Renata Villarreal', handle: 'renata.villarreal' },
      ],
    },
    2,
  )
  expect(out.map((s) => s.handle)).toEqual(['ana.garza', 'dani.elizondo'])
})

it('gives an empty list for an answer with the wrong shape', () => {
  expect(cleanSuggestions(null, 5)).toEqual([])
  expect(cleanSuggestions({ suggestions: 'no' }, 5)).toEqual([])
})
