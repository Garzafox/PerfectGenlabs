# Better Auth admin-created users and roles on Convex

Date: 2026-11-07. Scope: one tenant, a few staff users, Convex Cloud, TanStack Start.

## Answer summary

1. Disable public sign-up with `emailAndPassword: { enabled: true, disableSignUp: true }`. The `/sign-up/email` route then returns `EMAIL_PASSWORD_SIGN_UP_DISABLED`.
2. The `admin` plugin `createUser` route creates users with email, password and role. It does not check `disableSignUp`. It needs the `user:create` permission when an admin session calls it.
3. The `admin` plugin adds `role`, `banned` and other fields. The default Convex component schema has no `role` field. Use Local Install to add them.
4. Roles reach Convex through the JWT (default payload holds all user fields) or through `authComponent.getAuthUser(ctx)`. The second way is fresh and checks the session.
5. Email sending is not required for this flow. Keep `requireEmailVerification` off. Bootstrap the first admin with an internal mutation, run once with `npx convex run`.

## 1. Disable public sign-up

1. Set `emailAndPassword.disableSignUp: true` in the `betterAuth({...})` options.
2. The sign-up route checks `emailAndPassword?.enabled` and `emailAndPassword?.disableSignUp`. It throws `EMAIL_PASSWORD_SIGN_UP_DISABLED` with status `BAD_REQUEST`. Source: https://raw.githubusercontent.com/better-auth/better-auth/main/packages/better-auth/src/api/routes/sign-up.ts
3. The Better Auth email and password page does not describe `disableSignUp`. Source for the page: https://www.better-auth.com/docs/authentication/email-password
4. The Convex guide sets `emailAndPassword: { enabled: true, requireEmailVerification: false }`. It does not cover sign-up control. Source: https://labs.convex.dev/better-auth/framework-guides/tanstack-start
5. Convex docs say sign-up and sign-in must run on the client. Convex functions cannot set cookies. Source: https://labs.convex.dev/better-auth/basic-usage
6. Therefore `auth.api.signUpEmail` is not a good tool for admin-created users. Use the `admin` plugin instead.

## 2. Admin creates users with email and password

1. The `admin` plugin exposes `createUser` as `authClient.admin.createUser` and `auth.api.createUser`. Inputs: `email`, `password`, `name`. Optional: `role`, `data`. Source: https://www.better-auth.com/docs/plugins/admin
2. The route code creates the user with `internalAdapter.createUser(..., { method: "admin" })`. It hashes the password and links a `credential` account. It does not read `disableSignUp`. Source: https://raw.githubusercontent.com/better-auth/better-auth/main/packages/better-auth/src/plugins/admin/routes.ts
3. When a session exists, the route requires `user:create`. It also requires `user:set-role` if a role is given. Same source as item 2.
4. When no session, no request and no headers exist, the checks are skipped. This is a server-only call. Same source as item 2. This behavior is the basis for the bootstrap in section 5.
5. In a Convex mutation, get `auth` and `headers` with `authComponent.getAuth(createAuth, ctx)`. Pass `headers` to `auth.api.*`. Source: https://labs.convex.dev/better-auth/basic-usage
6. Admin calls from the browser go through the Better Auth client and the `/api/auth/$` proxy route. Source for the proxy file: https://labs.convex.dev/better-auth/framework-guides/tanstack-start

## 3. Roles that Convex code can check

1. The `admin` plugin has default roles `admin` and `user`. It supports custom roles through `createAccessControl` from `better-auth/plugins/access` and `ac.newRole({...})`. Pass `ac` and `roles` to `admin({...})` and `adminClient({...})`. Source: https://www.better-auth.com/docs/plugins/admin
2. Custom roles such as `editor` and `approver` must exist in `roles`. The `createUser` and `setRole` routes reject unknown roles when `roles` is set. Source: https://raw.githubusercontent.com/better-auth/better-auth/main/packages/better-auth/src/plugins/admin/routes.ts
3. A user can hold many roles. The plugin stores them as one comma-separated string. Source: https://www.better-auth.com/docs/plugins/admin
4. The plugin sets `role` to `defaultRole` (default `"user"`) in a `user.create.before` hook. Source: https://raw.githubusercontent.com/better-auth/better-auth/main/packages/better-auth/src/plugins/admin/admin.ts
5. The plugin adds `role`, `banned`, `banReason`, `banExpires` to `user`, and `impersonatedBy` to `session`. All have `input: false`. Source: https://raw.githubusercontent.com/better-auth/better-auth/main/packages/better-auth/src/plugins/admin/schema.ts
6. The default Convex component `user` table has no `role` or `banned` field. Source: https://raw.githubusercontent.com/get-convex/better-auth/main/src/component/schema.ts
7. Local Install lets you own the component schema and use plugins that change the schema. Generate it with `npx auth@1.7 generate` from `convex/betterAuth`. Source: https://labs.convex.dev/better-auth/features/local-install
8. Two ways to read the role in Convex:
   1. JWT claim. The Convex plugin default payload is the user object without `id` and `image`. A `role` field would be included. `definePayload` can replace this payload. Source: https://raw.githubusercontent.com/get-convex/better-auth/main/src/plugins/convex/index.ts
   2. Live read. `authComponent.getAuthUser(ctx)` returns the user document and throws `Unauthenticated` if none. `safeGetAuthUser` returns `undefined` instead. Source: https://raw.githubusercontent.com/get-convex/better-auth/main/src/client/create-client.ts
9. `ctx.auth.getUserIdentity()` reads the JWT and does not check the session. Use `getAuthUser` for stricter checks. Source: https://raw.githubusercontent.com/get-convex/better-auth/main/docs/content/docs/basic-usage/authorization.mdx
10. The JWT lives 15 minutes by default. A role change is not in a token until it refreshes. Source: https://raw.githubusercontent.com/get-convex/better-auth/main/src/plugins/convex/index.ts
11. Option without the `admin` plugin: keep roles in your own `appUsers` table. Sync it with a `user.onCreate` trigger. Triggers run in the same transaction. Source: https://labs.convex.dev/better-auth/features/triggers
12. The Convex docs do not describe roles or user metadata. Source: https://raw.githubusercontent.com/get-convex/better-auth/main/docs/content/docs/basic-usage/authorization.mdx

## 4. Plugin compatibility

| Plugin | Status | Source |
|---|---|---|
| anonymous, email OTP, generic OAuth, JWT, magic link, one tap, phone number, two factor, username | Listed as supported | https://labs.convex.dev/better-auth/supported-plugins |
| SSO | Incompatible (Node.js dependencies) | same page |
| SCIM | Incompatible (needs adapter transactions) | same page |
| OAuth Provider, MCP | Incompatible (needs compound unique indexes) | same page |
| admin, organization, access | Not listed in either list. Docs say other plugins "can technically be used". Schema changes need Local Install. | same page |

1. `access` is a helper module (`better-auth/plugins/access`) that `admin` uses. It adds no tables. Source: https://www.better-auth.com/docs/plugins/admin
2. I found no Convex statement that `admin` works or fails. I found no incompatible code in its schema or hooks. Verdict: `admin` is likely to work with Local Install. Test it before you rely on it.
3. I did not verify the `organization` plugin. One tenant does not need it.
4. The Convex adapter has `transaction: false`. It throws on `offset`, on `mode: "insensitive"`, and on sorts without an index. It has no general unique-index support. Source: https://raw.githubusercontent.com/get-convex/better-auth/main/src/client/adapter.ts
5. Inference, not verified: `admin` `listUsers` may use offset or sort. It may throw. Add indexes in Local Install, or list users from your own table.

## 5. Bootstrap of the first admin

Better Auth gives no first-admin CLI. This is a proposal built from the facts above. Test it.

1. Do Local Install. Add `admin({ ac, roles, defaultRole: "editor" })` and `disableSignUp: true`. Regenerate the schema.
2. Write an `internalMutation` that builds `auth` with `createAuth(ctx)` and calls `auth.api.createUser({ body: { email, password, name, role: "admin" } })` with no headers. The route skips permission checks without a session. Source: https://raw.githubusercontent.com/better-auth/better-auth/main/packages/better-auth/src/plugins/admin/routes.ts
3. Run it once: `npx convex run auth:bootstrapAdmin '{"email":"...","password":"..."}'`. Internal functions cannot be called from clients. Pass the password at run time. Do not commit it.
4. Block repeat use. Make the mutation fail if any user already exists.
5. Other option: `adminUserIds` lists user ids that can do all admin actions. It needs the id first. Source: https://www.better-auth.com/docs/plugins/admin
6. After the first admin signs in, the admin UI calls `authClient.admin.createUser` for other staff.
7. The Convex page for `getAuth` says many methods need headers. So this "no session" path in a mutation is an inference. Test it.

## 6. Email sending

1. Email and password sign-in does not need email sending. The docs say email is needed for verification (`sendVerificationEmail`) and for password reset (`sendResetPassword`). Source: https://www.better-auth.com/docs/authentication/email-password
2. Keep `requireEmailVerification: false`. Admin-created users then sign in at once. The Convex guide uses this value. Source: https://labs.convex.dev/better-auth/framework-guides/tanstack-start
3. Do not set `sendResetPassword`. A user who forgets a password needs an admin. The `admin` plugin may have a set-user-password route. I did not verify it. Check https://www.better-auth.com/docs/plugins/admin.
4. Network calls such as email need an action context. Use `requireActionCtx` from `@convex-dev/better-auth/utils`. Source: https://labs.convex.dev/better-auth/basic-usage
5. A mail server that only receives mail cannot send. If you later need email, use an outside sender. Do not use the company server.
6. The admin must give each new user a first password by a safe channel.

## Open risks

1. `admin` is not on the supported list. Test `createUser`, `setRole`, `listUsers`, `banUser` against the Convex adapter first.
2. The no-session bootstrap path in a Convex mutation is an inference from source. Test it.
3. Password hashing (scrypt by default) in a Convex mutation may be slow. Check the time limit. Better Auth allows custom `password.hash`. Source: https://www.better-auth.com/docs/authentication/email-password
4. JWT role claims can be stale for up to 15 minutes. A removed admin keeps access until token expiry. Use `getAuthUser` for sensitive checks.
5. Local Install makes you own the schema. Regenerate it on each Better Auth minor upgrade. Source: https://labs.convex.dev/better-auth/features/local-install
6. Pin `better-auth` as the guide says (`~1.7.16`). Old versions have published advisories. Source: https://raw.githubusercontent.com/get-convex/better-auth/main/docs/content/docs/security.mdx
7. The Better Auth page for `admin` does not mention `disableSignUp`. I read the code from the `main` branch, not from the 1.7.16 tag. Compare it with your pinned version.
8. I read the pages through a text-extraction tool. Quotes may be incomplete. Re-read the key pages before you build.
