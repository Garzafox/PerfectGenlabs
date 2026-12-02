import { Button as AriaButton, type ButtonProps as AriaButtonProps } from 'react-aria-components'

import styles from './Button.module.css'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

export type ButtonProps = Omit<AriaButtonProps, 'className' | 'style'> & {
  variant?: ButtonVariant | undefined
  size?: 'md' | 'sm' | undefined
  iconOnly?: boolean | undefined
}

export function buttonClass({ variant = 'secondary', size = 'md', iconOnly = false }: Pick<ButtonProps, 'variant' | 'size' | 'iconOnly'>) {
  return [styles.button, styles[variant], size === 'sm' && styles.sm, iconOnly && styles.iconOnly].filter(Boolean).join(' ')
}

export function Button({ variant, size, iconOnly, ...props }: ButtonProps) {
  return <AriaButton {...props} className={buttonClass({ variant, size, iconOnly })} />
}
