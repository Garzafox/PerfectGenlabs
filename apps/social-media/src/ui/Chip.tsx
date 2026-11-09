import type { ReactNode } from 'react'

import styles from './Chip.module.css'

export type ChipTone = 'neutral' | 'accent' | 'ok' | 'bad' | 'info'

export function Chip({ tone = 'neutral', dot = false, children }: { tone?: ChipTone; dot?: boolean; children: ReactNode }) {
  return (
    <span className={`${styles.chip} ${tone === 'neutral' ? '' : styles[tone]}`}>
      <span>
        {dot && <i className={styles.dot} />}
        {children}
      </span>
    </span>
  )
}
