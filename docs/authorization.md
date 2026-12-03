# Authorization and input validation

Status: accepted. Issue: #125. ASVS 5.0.0 rows: V8.1.1, V8.2.1, V2.1.1.
This file covers the Studio portal (`apps/social-media`). The store (`apps/web`) has no sign-in and no stored input.

## Roles

| Role        | Who has it                                       | How a user gets it                                    |
| ----------- | ------------------------------------------------ | ----------------------------------------------------- |
| `signed-in` | Each Studio user with a session.                 | An admin adds the user. Sign-up is off.               |
| `admin`     | Studio users that manage users and secrets.      | `createFirstAdmin` once, then an admin sets the role. |
| Signed out  | Any other caller. No public function permits it. | Not applicable.                                       |

All signed-in users share the Persona data. A Persona has no owner check by design (see V8.2.2 in `docs/asvs.md`).

## How the checks work

1. Each public function uses a builder from `makeBuilders` in `apps/social-media/convex/shared/builders.ts`.
2. The builder calls `requireUser` before the handler. `requireUser` reads the Better Auth session again on each call.
3. Without a session, the call fails with `UNAUTHENTICATED`.
4. A disabled user (`banned: true`) gets `UNAUTHENTICATED`.
5. A user with a temporary password gets `PASSWORD_CHANGE_REQUIRED`. Only `users/me:get` (option `allowTemporaryPassword`) answers. See `docs/auth.md`.
6. With the `role` option, a user without that role gets `FORBIDDEN`.
7. With the `flag` option (actions only), a kill switch that is off gives `DISABLED`.
8. Internal builders do no check. A client cannot call an internal function.
9. Only `shared/builders.ts` imports `_generated/server`. `scripts/wide-event-coverage.test.ts` and `pnpm boundaries` check this.

## Public Convex functions

The coverage test `apps/social-media/convex/shared/authorization.test.ts` reads this table.
It lists each public function, calls it as signed out, as `signed-in` and as `admin`, and compares the result with each row.
It fails when a public function has no row, when a row names no public function, or when a row has a different role or kill switch.
Add a row in the same pull request as a new public function.

| Function                                    | Kind     | Who may call | Kill switch           | What it reads or changes                                           | Check                                     |
| ------------------------------------------- | -------- | ------------ | --------------------- | ------------------------------------------------------------------ | ----------------------------------------- |
| `personas/channelSecrets:revealPassword`    | action   | `admin`      | `none`                | Reads and decrypts the Instagram password of one Channel.          | `personasAction({ role: 'admin' })`       |
| `personas/inboxActions:latestInstagramCode` | action   | `admin`      | `instagram-code-read` | Reads the newest mails of the Persona mailbox (JMAP).              | `personasAction({ role: 'admin', flag })` |
| `personas/nameActions:suggest`              | action   | `signed-in`  | `name-suggestions`    | Sends gender, home city and origin to OpenRouter. Stores nothing.  | `personasAction({ flag })`                |
| `personas/personas:create`                  | mutation | `signed-in`  | `none`                | Writes one Persona and one Channel. Schedules `issuePassword`.     | `personasMutation`                        |
| `personas/personas:list`                    | query    | `signed-in`  | `none`                | Reads the newest 100 Personas and their Channels. No password.     | `personasQuery`                           |
| `personas/personas:markAccountCreated`      | mutation | `signed-in`  | `none`                | Changes the Channel status from `setup` to `account_created`.      | `personasMutation`                        |
| `personas/personas:remove`                  | mutation | `signed-in`  | `none`                | Deletes one Persona and its Channels, with the encrypted password. | `personasMutation`                        |
| `personas/personas:setSentHandle`           | mutation | `signed-in`  | `none`                | Changes the handle of one Channel.                                 | `personasMutation`                        |
| `personas/personas:update`                  | mutation | `signed-in`  | `none`                | Changes one Persona and its Channel handle and mail address.       | `personasMutation`                        |
| `users/me:get`                              | query    | `signed-in`  | `none`                | Reads the caller's own name, email, main role and language.        | `usersQuery({ allowTemporaryPassword })`  |

## Internal Convex functions

A client cannot call these functions. Other functions, the scheduler or `npx convex run` call them.

| Function                                | Called by                                                                         |
| --------------------------------------- | --------------------------------------------------------------------------------- |
| `personas/channelSecrets:issuePassword` | The scheduler, after `create` and `update`.                                       |
| `personas/channelSecrets:passwordOf`    | `issuePassword`.                                                                  |
| `personas/channelSecrets:savePassword`  | `issuePassword`.                                                                  |
| `personas/channelSecrets:channelOf`     | `revealPassword`, `latestInstagramCode`.                                          |
| `users/bootstrap:createFirstAdmin`      | The owner, one time, with `npx convex run`. It refuses to run when a user exists. |

## Better Auth HTTP routes

`apps/social-media/convex/http.ts` serves the Better Auth routes under `/api/auth`. Better Auth does these checks (library default).

| Routes the portal uses                                                                                                     | Who may call | Check                                |
| -------------------------------------------------------------------------------------------------------------------------- | ------------ | ------------------------------------ |
| `sign-in/email`                                                                                                            | Signed out   | Email and password. Sign-up is off.  |
| `sign-out`, `update-user` (name and language), `get-session`, `convex/token`                                               | `signed-in`  | Session cookie.                      |
| `admin/list-users`, `admin/create-user`, `admin/set-role`, `admin/set-user-password`, `admin/ban-user`, `admin/unban-user` | `admin`      | Better Auth admin plugin role check. |

Better Auth serves more routes than the portal uses. This repo has no allow list of routes yet.

## Input validation rules

Each public function has a Convex argument validator. Convex refuses a call with a wrong type before the handler runs.
The domain rules run in the handler, after the authorization check. A failed rule gives `INVALID`.

| Field                             | Functions                                                                                          | Validator          | Domain rule                                                                                                                                                        |
| --------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `name`                            | `create`, `update`                                                                                 | `v.string()`       | Trimmed. Must not be empty.                                                                                                                                        |
| `homeCity`, `origin`              | `create`, `update`, `suggest`                                                                      | `v.string()`       | Trimmed. Must not be empty.                                                                                                                                        |
| `gender`                          | `create`, `update`, `suggest`                                                                      | `genderValidator`  | `female` or `male` only.                                                                                                                                           |
| `birthday`                        | `create`, `update`                                                                                 | `v.string()`       | `isValidBirthday` in `personas/domain/birthday.ts`: a real `YYYY-MM-DD` date, age 18 to 80.                                                                        |
| `handle`                          | `create`, `update`, `setSentHandle`                                                                | `v.string()`       | `toHandle`, then `isValidHandle` in `personas/domain/handle.ts`: 1 to 30 of `a-z`, `0-9`, `.`, `_`. No `.` at the start or end, no `..`. Unique for each platform. |
| `personaId`                       | `update`, `remove`, `markAccountCreated`, `setSentHandle`, `revealPassword`, `latestInstagramCode` | `v.id('personas')` | The Persona must exist, or the function gives `INVALID` (`remove` gives `null`).                                                                                   |
| `locale` (Better Auth user field) | `update-user`                                                                                      | `localeSchema`     | `es-MX` or `en` only.                                                                                                                                              |
| Model output of `suggest`         | `suggest`                                                                                          | JSON schema        | `cleanSuggestions` in `personas/domain/suggestions.ts` keeps only valid names and handles.                                                                         |

Known gaps: the text fields have no maximum length, and any signed-in user can call `remove`. See #135.
