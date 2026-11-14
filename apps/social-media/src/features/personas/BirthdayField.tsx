import { useState } from 'react'

import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { Button } from '#/ui/Button'
import { Icon } from '#/ui/Icon'
import { Select } from '#/ui/Select'

import {
  birthdayYears,
  daysIn,
  joinBirthday,
  monthNames,
  randomBirthday,
  splitBirthday,
  withPart,
  type BirthdayParts,
} from './birthday-parts'
import styles from './Personas.module.css'

/* The birthday as day, month and year lists. The year list has only the allowed ages, so no scroll through future years.
   `value` and `onChange` use an ISO date, or '' while a part is missing. */
export function BirthdayField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [parts, setParts] = useState<BirthdayParts>(() => splitBirthday(value))
  const now = new Date()

  const change = (next: BirthdayParts) => {
    setParts(next)
    onChange(joinBirthday(next))
  }

  const days = Array.from({ length: daysIn(parts.month, parts.year) }, (_, i) => ({ id: String(i + 1), label: String(i + 1) }))
  const months = monthNames(getLocale()).map((label, i) => ({ id: String(i + 1), label }))
  const years = birthdayYears(now).map((year) => ({ id: year, label: year }))

  return (
    <div className={styles.birthday} role="group" aria-labelledby="birthday-label" aria-describedby="birthday-help">
      <div className={styles.birthdayHead}>
        <span id="birthday-label" className={styles.groupLabel}>
          {m.personas_field_birthday()}
        </span>
        <Button variant="ghost" size="sm" onPress={() => change(randomBirthday(now))}>
          <Icon name="refresh" />
          {m.personas_birthday_random()}
        </Button>
      </div>
      <div className={styles.birthdayParts}>
        <Select
          label={m.personas_birthday_day()}
          placeholder="—"
          options={days}
          value={parts.day}
          onChange={(day) => change(withPart(parts, { day }))}
          isRequired
        />
        <Select
          label={m.personas_birthday_month()}
          placeholder="—"
          options={months}
          value={parts.month}
          onChange={(month) => change(withPart(parts, { month }))}
          isRequired
        />
        <Select
          label={m.personas_birthday_year()}
          placeholder="—"
          options={years}
          value={parts.year}
          onChange={(year) => change(withPart(parts, { year }))}
          isRequired
        />
      </div>
      <p id="birthday-help" className={styles.help}>
        {m.personas_field_birthday_help()}
      </p>
    </div>
  )
}
