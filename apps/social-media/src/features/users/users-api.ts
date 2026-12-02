import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'

import { authClient } from '#/lib/auth-client'
import { oneOf } from '#/lib/guards'

export const ROLES = ['admin', 'user'] as const
export type Role = (typeof ROLES)[number]
export const isRole = oneOf(ROLES)

export type TeamUser = {
  id: string
  name: string
  email: string
  role: Role
  banned: boolean
  createdAt: Date
}

type AuthResult<T> = { data: T | null; error: { code?: string | undefined; message?: string | undefined } | null }

/* Better Auth returns errors as values. This turns them into thrown errors for TanStack Query. */
export class AuthError extends Error {
  readonly code: string | undefined
  constructor(error: { code?: string | undefined; message?: string | undefined }) {
    super(error.message ?? error.code ?? 'Auth error')
    this.code = error.code
  }
}

function unwrap<T>(result: AuthResult<T>): T {
  if (result.error || result.data === null) {
    throw new AuthError(result.error ?? {})
  }
  return result.data
}

export const usersQuery = queryOptions({
  queryKey: ['admin', 'users'],
  queryFn: async (): Promise<TeamUser[]> => {
    const { users } = unwrap(await authClient.admin.listUsers({ query: { limit: 500 } }))
    return users
      .map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        role: (user.role ?? '').split(',').includes('admin') ? ('admin' as const) : ('user' as const),
        banned: user.banned === true,
        createdAt: new Date(user.createdAt),
      }))
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
  },
})

export type UserChange =
  | { kind: 'create'; name: string; email: string; role: Role; password: string }
  | { kind: 'role'; userId: string; role: Role }
  | { kind: 'password'; userId: string; password: string }
  | { kind: 'disable'; userId: string }
  | { kind: 'enable'; userId: string }

async function apply(change: UserChange): Promise<unknown> {
  switch (change.kind) {
    case 'create':
      return unwrap(
        await authClient.admin.createUser({ name: change.name, email: change.email, role: change.role, password: change.password }),
      )
    case 'role':
      return unwrap(await authClient.admin.setRole({ userId: change.userId, role: change.role }))
    case 'password':
      return unwrap(await authClient.admin.setUserPassword({ userId: change.userId, newPassword: change.password }))
    case 'disable':
      return unwrap(await authClient.admin.banUser({ userId: change.userId }))
    case 'enable':
      return unwrap(await authClient.admin.unbanUser({ userId: change.userId }))
  }
}

/* One mutation for all admin changes. The list loads again after each change. */
export function useUserChange() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: apply,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: usersQuery.queryKey }),
  })
}
