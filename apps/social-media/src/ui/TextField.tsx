import {
  FieldError,
  Input,
  Label,
  Text,
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
} from 'react-aria-components'

import { omitUndefined } from '#/lib/guards'

import { cx } from './cx'
import styles from './Field.module.css'

export type TextFieldProps = Omit<AriaTextFieldProps, 'className' | 'style'> & {
  label: string
  description?: string
  placeholder?: string | undefined
}

export function TextField({ label, description, placeholder, ...props }: TextFieldProps) {
  return (
    <AriaTextField {...props} className={cx(styles.field)}>
      <Label className={cx(styles.label)}>{label}</Label>
      <Input className={cx(styles.control)} {...omitUndefined({ placeholder })} />
      {description && (
        <Text slot="description" className={cx(styles.description)}>
          {description}
        </Text>
      )}
      <FieldError className={cx(styles.error)} />
    </AriaTextField>
  )
}
