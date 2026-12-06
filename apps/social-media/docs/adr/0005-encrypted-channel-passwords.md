# Encrypted Channel passwords

Status: accepted (2026-11-12)

The portal generates the Instagram password of each Channel and keeps it encrypted in the `channels` table. The
browser script needs the plain password later, so we encrypt it. We do not hash it.

## How it works

1. `create` (and `update`, for a Channel with no password) schedules `channelSecrets.issuePassword`.
2. That action makes a 20-character password and encrypts it with AES-256-GCM. It runs in an action because queries
   and mutations have a seeded random generator.
3. The key is `CHANNEL_SECRET_KEY`: 32 random bytes in base64, set only in the Convex env of each deployment. Each
   deployment has its own key.
4. Each value has a new random 12-byte IV. The Channel ID is the additional data, so a value copied to another Channel
   does not decrypt. Each value has a key version, for a later key rotation.
5. Only admins can see a password, with the action `channelSecrets.revealPassword`.

## Considered options

- **A hash with a salt.** Rejected: a hash cannot give back the password that the script must type.
- **The birthday in the key or the salt.** Rejected: it is in the same database and has few possible values.

## Consequences

- Change `CHANNEL_SECRET_KEY` only with the rotation procedure in [ADR 0006](0006-meta-token-storage-and-key-rotation.md). A key change without it makes the stored passwords unreadable.
- Keep a copy of the production key in a password manager. If the variable is lost, all Channel passwords are lost.
- A Persona has a birthday (age 18 to 80), because Instagram asks for it at sign-up.
