import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'

import { meQuery } from '#/lib/me'
import { m } from '#/paraglide/messages'
import { Page } from '#/shell/PageHeader'
import { buttonClass } from '#/ui/Button'
import { Icon } from '#/ui/Icon'
import { Panel } from '#/ui/Panel'

import styles from './index.module.css'

export const Route = createFileRoute('/_app/')({
  head: () => ({ meta: [{ title: `${m.home_title()} · Genlabs Studio` }] }),
  component: Home,
})

function Home() {
  const { data: me } = useSuspenseQuery(meQuery)
  const isAdmin = me.role === 'admin'
  return (
    <Page title={m.home_title()} sub={m.home_greeting({ name: me.name })}>
      <div className={styles.grid}>
        <Panel title={m.home_needs_you()}>
          <div className={styles.empty}>
            <Icon name="bell" size={22} />
            <p>{m.home_needs_you_empty()}</p>
          </div>
        </Panel>
        <Panel title={m.home_next()} edge="blue">
          <div className={styles.next}>
            <p>{isAdmin ? m.home_next_admin() : m.home_next_user()}</p>
            {isAdmin && (
              <Link to="/settings/users" className={buttonClass({ variant: 'primary' })}>
                {m.home_add_users()}
                <Icon name="arrow" />
              </Link>
            )}
          </div>
        </Panel>
      </div>
    </Page>
  )
}
