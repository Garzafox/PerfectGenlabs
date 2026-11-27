import type { ReactNode } from 'react'

import styles from './Panel.module.css'

export type PanelProps = {
  title: string
  aside?: ReactNode
  edge?: 'accent' | 'blue'
  flush?: boolean
  children: ReactNode
}

export function Panel({ title, aside, edge = 'accent', flush = false, children }: PanelProps) {
  return (
    <section className={`${styles.panel} ${edge === 'blue' ? styles.blue : ''}`}>
      <header className={styles.head}>
        <h2 className={styles.title}>{title}</h2>
        {aside}
      </header>
      <div className={`${styles.body} ${flush ? styles.flush : ''}`}>{children}</div>
    </section>
  )
}
