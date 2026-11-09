import { m } from '#/paraglide/messages'

import type { Role } from './users-api'

export const roleLabel = (role: Role) => (role === 'admin' ? m.role_admin() : m.role_user())

export const roleOptions = () => [
  { id: 'user', label: m.role_user() },
  { id: 'admin', label: m.role_admin() },
]
