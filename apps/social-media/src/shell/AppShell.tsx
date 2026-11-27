import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import type { Me } from '#/lib/me'
import { m } from '#/paraglide/messages'
import { Icon, type IconName } from '#/ui/Icon'
import { PopoverPanel } from '#/ui/Menu'

import { AccountPanel } from './AccountPanel'
import styles from './AppShell.module.css'

type NavItem = { to: '/' | '/personas' | '/browser' | '/settings/users'; label: string; icon: IconName }

/* The nav shows only areas that exist (issue #69). Users is for admins. */
function navItems(user: Me): NavItem[] {
  const items: NavItem[] = [
    { to: '/', label: m.nav_home(), icon: 'home' },
    { to: '/personas', label: m.nav_personas(), icon: 'persona' },
    { to: '/browser', label: m.nav_browser(), icon: 'browser' },
  ]
  if (user.role === 'admin') {
    items.push({ to: '/settings/users', label: m.nav_users(), icon: 'users' })
  }
  return items
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function Me({ user }: { user: Me }) {
  return (
    <>
      <span className={styles.avatar}>{initials(user.name)}</span>
      <span className={styles.meText}>
        <b>{user.name}</b>
        <small>{user.role === 'admin' ? m.role_admin() : m.role_user()}</small>
      </span>
    </>
  )
}

export function AppShell({ user, children }: { user: Me; children: ReactNode }) {
  const items = navItems(user)
  return (
    <div className={styles.app}>
      <aside className={styles.side}>
        <Link to="/" className={styles.brand}>
          <span className={styles.brandMark}>PG</span>
          <span className={styles.brandName}>
            {m.app_name()}
            <small>{m.app_tagline()}</small>
          </span>
        </Link>
        <nav className={styles.nav} aria-label={m.nav_main()}>
          {items.map((item) => (
            <Link key={item.to} to={item.to} className={styles.navLink} title={item.label} activeOptions={{ exact: item.to === '/' }}>
              <Icon name={item.icon} size={19} />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className={styles.sideFoot}>
          <PopoverPanel label={m.nav_account()} trigger={<Me user={user} />} triggerClassName={styles.me}>
            <AccountPanel user={user} />
          </PopoverPanel>
        </div>
      </aside>
      <div className={styles.main}>{children}</div>
      <nav className={styles.tabBar} aria-label={m.nav_main()}>
        {items.map((item) => (
          <Link key={item.to} to={item.to} className={styles.tab} activeOptions={{ exact: item.to === '/' }}>
            <Icon name={item.icon} size={22} />
            <span>{item.label}</span>
          </Link>
        ))}
        <PopoverPanel
          label={m.nav_account()}
          placement="top end"
          triggerClassName={styles.tab}
          trigger={
            <>
              <Icon name="more" size={22} />
              <span>{m.nav_account()}</span>
            </>
          }
        >
          <AccountPanel user={user} />
        </PopoverPanel>
      </nav>
    </div>
  )
}
