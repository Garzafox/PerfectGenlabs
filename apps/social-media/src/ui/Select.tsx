import { Button, Label, ListBox, ListBoxItem, Popover, Select as AriaSelect, SelectValue, type Key } from 'react-aria-components'

import { omitUndefined } from '#/lib/guards'

import { cx } from './cx'
import styles from './Field.module.css'
import { Icon } from './Icon'

export type SelectOption = { id: string; label: string }

export type SelectProps = {
  label: string
  options: SelectOption[]
  value: string
  onChange: (value: string) => void
  name?: string | undefined
  isDisabled?: boolean | undefined
  isRequired?: boolean | undefined
  /* The text before a choice. An empty `value` means no choice. */
  placeholder?: string | undefined
}

/* A single choice from a short list, for example a role or a language. */
export function Select({ label, options, value, onChange, name, isDisabled, isRequired, placeholder }: SelectProps) {
  return (
    <AriaSelect
      className={cx(styles.field)}
      value={value === '' ? null : value}
      onChange={(key: Key | null) => key !== null && onChange(String(key))}
      {...omitUndefined({ name, isDisabled, isRequired, placeholder })}
    >
      <Label className={cx(styles.label)}>{label}</Label>
      <Button className={cx(styles.control, styles.select)}>
        <SelectValue className={cx(styles.value)} />
        <Icon name="down" />
      </Button>
      <Popover className={cx(styles.popover)} offset={6}>
        <ListBox className={cx(styles.listBox)} items={options}>
          {(option) => (
            <ListBoxItem className={cx(styles.option)} id={option.id} textValue={option.label}>
              {option.label}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </AriaSelect>
  )
}
