# Studio sign-in and passwords

Status: accepted. Issue: #128. App: `apps/social-media` (the Studio).

The Studio uses Better Auth on Convex with email and password. An admin adds each user. Sign-up is off. The Studio sends no email, so there is no password-reset email.

## Where the rules are

| Rule                                          | File                                                                                                                  | Test                                                                                              |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Rate limits                                   | [`convex/authPolicy.ts`](../apps/social-media/convex/authPolicy.ts) (`RATE_LIMIT`)                                    | [`authPolicy.test.ts`](../apps/social-media/convex/users/authPolicy.test.ts) "sign-in rate limit" |
| Common-password check                         | [`convex/shared/passwords.ts`](../apps/social-media/convex/shared/passwords.ts), `authHooks.before`                   | "common passwords"                                                                                |
| Password change                               | `/change-password` page, [`ChangePasswordForm.tsx`](../apps/social-media/src/features/account/ChangePasswordForm.tsx) | "change password"                                                                                 |
| Temporary passwords: forced change and expiry | `authHooks`, `sessionHooks`, `requireUser` in [`shared/builders.ts`](../apps/social-media/convex/shared/builders.ts)  | "temporary passwords"                                                                             |
| Sign-out and disable end the Convex session   | `requireUser` and the session check of `@convex-dev/better-auth`                                                      | "session revocation"                                                                              |

## Rate limits (ASVS V6.1.1, V6.3.1)

There are two limits. Both keep their counts in the `rateLimit` table of the Better Auth component (`storage: 'database'`). Memory storage does not work on Convex, because each request can run in a new isolate.

### Limit for each email

`authHooks.before` counts the sign-in attempts for each email, from all addresses. This limit stops a password guess on one account, also when the attacker uses many addresses.

- 5 attempts in 60 s for each email. The 6th attempt gets HTTP 429 with the code `TOO_MANY_ATTEMPTS`.
- A successful sign-in sets the count of that email to zero. So the limit counts failed attempts.
- The internal mutation `users/signInLimit:consume` reads and writes the count in one Convex transaction. Parallel attempts cannot pass the limit.
- The key is a SHA-256 hash of the email in lower case. The table does not keep the email.
- Better Auth deletes the rows of the `rateLimit` table that are older than the longest window (60 s). So the table does not grow with each email.
- An attacker can block the sign-in of one known email for one minute at a time. This is the cost of a limit for each account.

### Limit for each address

Better Auth counts the requests to `/api/auth/*` for each client address and path.

| Path                                                                                        | Limit for each address                                              |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `/sign-in/email`                                                                            | 30 requests in 60 s                                                 |
| `/change-password`                                                                          | 10 requests in 60 s                                                 |
| `/get-session`, `/convex/token`, `/convex/jwks`, `/convex/.well-known/openid-configuration` | No limit. The browser calls them often, and they check no password. |
| All other paths                                                                             | 100 requests in 60 s                                                |

When a client goes above a limit, the server sends HTTP 429. The sign-in form shows "Too many attempts".

### The client address

1. Better Auth reads the address from the `x-forwarded-for` header.
2. The `/api/auth` proxy of the Studio passes this header to Convex.
3. When the header has more than one address, Better Auth does not trust it. Then all such requests share one bucket for each path.
4. When Better Auth finds no address, it also uses one shared bucket for each path. It logs the warning "Rate limiting could not determine a client IP".
5. A shared bucket is a ceiling for the whole Studio. For this reason the address limit for sign-in is 30, not 5. The email limit does not use the address.

To check which case applies on a deployment, look for the warning of step 4 in the Convex logs after a sign-in.

### Change a limit

1. Edit `RATE_LIMIT` in `apps/social-media/convex/authPolicy.ts`.
2. Change the test "sign-in rate limit" in `convex/users/authPolicy.test.ts`.
3. Update the table above.

## Passwords (ASVS V6.2)

- A password has 8 to 128 characters. There is no rule for character classes.
- A new password must not be on the list of common passwords. The check is in `authHooks.before` for each path that sets a password: `/admin/create-user`, `/admin/set-user-password`, `/change-password`, `/set-password`, `/reset-password` and `/sign-up/email`.
- The check ignores letter case. The server sends `PASSWORD_TOO_COMMON` (HTTP 400).
- The check does not run at sign-in, so the sign-in answer does not change for unknown emails.

### The list of common passwords

- File: `apps/social-media/convex/shared/commonPasswords.ts`. It is bundled with the code. No password goes to an external service.
- Contents: the first 3000 passwords of 8 to 128 characters from the frequency-ranked `passwords.txt` of [zxcvbn](https://github.com/dropbox/zxcvbn) (MIT license, Dropbox). All entries are in lower case.

## Password change (ASVS V6.2.2, V6.2.3)

1. A user opens the account panel and selects "Change password".
2. The `/change-password` page asks for the current password and the new password.
3. Better Auth checks the current password. A wrong current password gives `INVALID_PASSWORD`.
4. The server always signs out the other sessions of the user (`revokeOtherSessions: true`). The client cannot turn this off.
5. The page loads again with the new session.

## Temporary passwords (ASVS V6.4.1)

An admin makes a random temporary password of 16 characters for a new user or for a reset.

1. `/admin/create-user` and `/admin/set-user-password` set `temporaryPasswordExpiresAt` on the user to 72 hours from now.
2. `/admin/set-user-password` also ends all the sessions of that user.
3. While `temporaryPasswordExpiresAt` is set, `requireUser` refuses every public Convex function with `PASSWORD_CHANGE_REQUIRED`. Only `users.me.get` answers, so the Studio can open the `/change-password` page.
4. While it is set, the admin endpoints of Better Auth refuse the user with `PASSWORD_CHANGE_REQUIRED`.
5. After the expiry, sign-in and password change fail with `TEMPORARY_PASSWORD_EXPIRED`. An admin must reset the password.
6. A successful password change clears `temporaryPasswordExpiresAt`.
7. Clients cannot write `temporaryPasswordExpiresAt` (`input: false`).

The first admin, from `users/bootstrap:createFirstAdmin`, has no temporary password. The owner types that password on the command line.

## Session end (ASVS V7.4.1, V7.4.2)

- The Convex token holds the id of the Better Auth session. `requireUser` reads the session row for each public function. A deleted or expired session gives `UNAUTHENTICATED`.
- Sign-out deletes the session row, so the old Convex token stops at once.
- When an admin disables a user, Better Auth deletes all the sessions of the user. `requireUser` also refuses a user with `banned: true`, so the token stops even when a session row is left.
