import { Button, Label, ListBox, ListBoxItem, Popover, Select as AriaSelect, SelectValue, type Key } from 'react-aria-components'

import styles from './Field.module.css'
import { Icon } from './Icon'

export type SelectOption = { id: string; label: string }

export type SelectProps = {
  label: string
  options: SelectOption[]
  value: string
  onChange: (value: string) => void
  name?: string
  isDisabled?: boolean
}

/* A single choice from a short list, for example a role or a language. */
export function Select({ label, options, value, onChange, name, isDisabled }: SelectProps) {
  return (
    <AriaSelect
      className={styles.field}
      name={name}
      value={value}
      onChange={(key: Key | null) => key !== null && onChange(String(key))}
      isDisabled={isDisabled}
    >
      <Label className={styles.label}>{label}</Label>
      <Button className={`${styles.control} ${styles.select}`}>
        <SelectValue />
        <Icon name="down" />
      </Button>
      <Popover className={styles.popover} offset={6}>
        <ListBox className={styles.listBox} items={options}>
          {(option) => (
            <ListBoxItem className={styles.option} id={option.id} textValue={option.label}>
              {option.label}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </AriaSelect>
  )
}
