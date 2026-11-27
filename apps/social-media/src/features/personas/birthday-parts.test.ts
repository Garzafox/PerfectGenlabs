import { describe, expect, it } from 'vitest'

import { birthdayYears, daysIn, joinBirthday, monthNames, randomBirthday, splitBirthday, withPart } from './birthday-parts'

const now = new Date(2026, 10, 12)

describe('splitBirthday and joinBirthday', () => {
  it('go both ways', () => {
    expect(splitBirthday('1999-03-04')).toEqual({ year: '1999', month: '3', day: '4' })
    expect(joinBirthday({ year: '1999', month: '3', day: '4' })).toBe('1999-03-04')
  })

  it('give empty values for a missing date or part', () => {
    expect(splitBirthday('')).toEqual({ day: '', month: '', year: '' })
    expect(joinBirthday({ year: '1999', month: '', day: '4' })).toBe('')
  })
})

describe('daysIn and withPart', () => {
  it('know February in leap years', () => {
    expect(daysIn('2', '2000')).toBe(29)
    expect(daysIn('2', '2001')).toBe(28)
    expect(daysIn('2', '')).toBe(29)
    expect(daysIn('', '')).toBe(31)
  })

  it('move a day that is too large to the last day of the month', () => {
    expect(withPart({ day: '31', month: '1', year: '2001' }, { month: '2' })).toEqual({ day: '28', month: '2', year: '2001' })
    expect(withPart({ day: '29', month: '2', year: '2000' }, { year: '2001' }).day).toBe('28')
  })
})

describe('birthdayYears', () => {
  it('lists the years for ages 18 to 80, newest first', () => {
    const years = birthdayYears(now)
    expect(years[0]).toBe('2008')
    expect(years.at(-1)).toBe('1946')
    expect(years).toHaveLength(63)
  })
})

describe('randomBirthday', () => {
  it('gives an age from 21 to 32', () => {
    expect(randomBirthday(now, () => 0)).toEqual({ day: '1', month: '1', year: '2004' })
    const last = randomBirthday(now, () => 0.999)
    expect(last).toEqual({ day: '31', month: '12', year: '1993' })
  })
})

describe('monthNames', () => {
  it('uses the language of the user', () => {
    expect(monthNames('es-MX')[0]).toBe('enero')
    expect(monthNames('en')[11]).toBe('December')
  })
})
