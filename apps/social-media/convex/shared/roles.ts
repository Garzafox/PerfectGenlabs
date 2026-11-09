/* The roles of the Better Auth admin plugin (issue #64). Better Auth keeps several roles as one comma-separated string. */
export const ROLES = ['admin', 'user'] as const

export type Role = (typeof ROLES)[number]

export function hasRole(roles: string | null | undefined, role: Role): boolean {
  return (roles ?? '')
    .split(',')
    .map((value) => value.trim())
    .includes(role)
}

/* The highest role in the stored value, for display and for role checks. */
export function mainRole(roles: string | null | undefined): Role {
  return hasRole(roles, 'admin') ? 'admin' : 'user'
}
