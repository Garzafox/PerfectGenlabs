import type { ReactNode } from 'react'

import styles from './PageHeader.module.css'

export function Page({ title, sub, actions, children }: { title: string; sub?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <>
      <header className={styles.top}>
        <div>
          <h1 className={styles.title}>{title}</h1>
          {sub && <p className={styles.sub}>{sub}</p>}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </header>
      <main className={styles.page}>{children}</main>
    </>
  )
}
