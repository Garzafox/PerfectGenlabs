import type { ReactNode } from 'react'
import {
  Button,
  Dialog,
  DialogTrigger,
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  MenuTrigger,
  Popover,
  type Placement,
} from 'react-aria-components'

import { buttonClass } from './Button'
import { Icon } from './Icon'
import styles from './Menu.module.css'

export type MenuAction = { id: string; label: string; tone?: 'danger' }

/* A "more" button that opens a list of actions. */
export function ActionMenu({ label, actions, onAction }: { label: string; actions: MenuAction[]; onAction: (id: string) => void }) {
  return (
    <MenuTrigger>
      <Button aria-label={label} className={buttonClass({ variant: 'ghost', size: 'sm', iconOnly: true })}>
        <Icon name="more" />
      </Button>
      <Popover className={styles.popover} placement="bottom end" offset={6}>
        <AriaMenu className={styles.menu} items={actions} onAction={(key) => onAction(String(key))}>
          {(action) => (
            <AriaMenuItem id={action.id} className={`${styles.item} ${action.tone === 'danger' ? styles.danger : ''}`}>
              {action.label}
            </AriaMenuItem>
          )}
        </AriaMenu>
      </Popover>
    </MenuTrigger>
  )
}

export type PopoverPanelProps = {
  label: string
  trigger: ReactNode
  triggerClassName: string | undefined
  placement?: Placement
  children: ReactNode
}

/* A button that opens a small panel next to it, for example the account panel. */
export function PopoverPanel({ label, trigger, triggerClassName, placement = 'top start', children }: PopoverPanelProps) {
  return (
    <DialogTrigger>
      <Button aria-label={label} className={triggerClassName}>
        {trigger}
      </Button>
      <Popover className={styles.popover} placement={placement} offset={8}>
        <Dialog aria-label={label} className={styles.dialog}>
          {children}
        </Dialog>
      </Popover>
    </DialogTrigger>
  )
}
