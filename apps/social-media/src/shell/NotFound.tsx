import { Link } from '@tanstack/react-router'

import { m } from '#/paraglide/messages'
import { buttonClass } from '#/ui/Button'

import styles from './PageHeader.module.css'

export function NotFound() {
  return (
    <main className={styles.page}>
      <h1 className={styles.title}>{m.not_found_title()}</h1>
      <p>
        <Link to="/" className={buttonClass({ variant: 'primary' })}>
          {m.not_found_back()}
        </Link>
      </p>
    </main>
  )
}
