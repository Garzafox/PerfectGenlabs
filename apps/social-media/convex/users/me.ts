import { usersQuery } from './builders'

/* The signed-in user: name, email, main role and language. `api.users.me.get` */
export const get = usersQuery({
  args: {},
  allowTemporaryPassword: true,
  handler: async (ctx) => ctx.user,
})
