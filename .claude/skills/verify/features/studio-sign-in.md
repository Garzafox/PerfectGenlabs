# Sign-in and users (`apps/social-media`)

## Sub-features

- Route guard: a signed-out visit goes to `/sign-in?redirect=<path>`.
- Email and password sign-in with Better Auth.
- Users page (`/settings/users`, admin only).

## How to get to it (user POV)

1. Open `/settings/users` signed out. The portal shows `/sign-in`.
2. Enter the email and the password. Press "Entrar".
3. The portal returns to `/settings/users`. The nav link "Usuarios" opens the same page.

## Driving it with patchright

- Flow: `node .claude/skills/verify/scripts/drive.mjs studio-sign-in`.
- The admin is `verify-admin@example.test`. `app.sh up social-media` creates it with `users/bootstrap:createFirstAdmin` and saves a random password in `.verify/social-media/admin-password`.
- Handles: labels `Correo` and `Contraseña`, button `Entrar`, role `alert`, heading level 1 `Usuarios`.
- End state that proves it: the users table shows the admin email, `Tú` and `Activo`.

## Gotchas

- The first page load makes Vite optimize dependencies and reload. A form filled during the reload is empty. The flow waits for `networkidle` first.
- The Convex local backend downloads its binary from the network on the first run. A network error says `Failed to fetch latest backend version`. `app.sh up` retries 3 times.
- The password is random for each `up`. Never reuse it for a real deployment.
