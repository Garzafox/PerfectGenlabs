# Meta access tokens and key rotation

Status: accepted (2026-12-05, issue [#127](https://github.com/Garzafox/PerfectGenlabs/issues/127))

The portal connects a Channel with Meta Unified login ([ADR 0001](0001-instagram-unified-login.md)). It stores one access token for each Channel.
This ADR records how the portal gets the token, where it keeps the token, and how an owner changes the encryption key.

## Connect flow

```mermaid
sequenceDiagram
  Admin->>Portal: Connect Instagram (Personas menu)
  Portal->>Convex: connectActions.start(personaId)
  Convex->>Convex: state = 32 random bytes. Store SHA-256(state), user ID, session ID, Channel ID, expiry (10 min)
  Convex-->>Portal: Meta sign-in URL with state
  Portal->>Meta: /v27.0/dialog/oauth?state=...
  Meta->>Portal: /instagram/callback?code=...&state=...
  Portal->>Convex: connectActions.complete(state, code)
  Convex->>Convex: Delete the state row. Check user, session and expiry
  Convex->>Meta: POST /oauth/access_token (app secret in the body)
  Convex->>Meta: GET /me/assigned_instagram_accounts (Authorization header)
  Convex->>Convex: Encrypt token (secretBox, keyVersion). Store in channelTokens
  Convex-->>Portal: personaId only
```

1. `start` and `complete` are admin actions behind the kill switch `instagram-connect`.
2. The `state` has 256 bits from `crypto.getRandomValues`. The database keeps only its SHA-256 hash.
3. The `state` row holds the Better Auth user ID and session ID. `complete` deletes the row on the first read. A second use, another session, another user or an expired row gives `INVALID`, and no call goes to Meta.
4. The portal does not use PKCE. The Meta docs for Unified login do not show it. The `state` check covers CSRF for this confidential client (ASVS V10.2.1 accepts `state` or PKCE). The live test [#117](https://github.com/Garzafox/PerfectGenlabs/issues/117) can check PKCE later.
5. The code exchange sends the app secret and the code in a form body (POST), not in the URL. The live test #117 must confirm that Meta accepts the POST.
6. Each Graph call sends the token in the `Authorization: Bearer` header (`adapters/meta.ts`). No URL holds a token.
7. The callback page removes `code` and `state` from the address bar and sets `referrer` to `no-referrer`.

## Token storage

1. The table `channelTokens` holds one row for each connected Channel: the encrypted token, the Instagram account IDs, who connected it and when.
2. The token uses AES-256-GCM from `domain/secretBox.ts`, with the Channel key ring. The additional data is `meta-token:<channelId>`, so a token copied to another Channel, or into a password field, does not decrypt.
3. Only internal functions read `channelTokens`. Public functions return only `isConnected`. The test `personas/connect.test.ts` calls each public function and fails when an answer holds the token or its ciphertext.
4. Wide events hold `meta_connect.step`, `meta_connect.state_problem` and `meta_connect.instagram_accounts`. They never hold the token, the code or the state.

## Revocation

1. `channelTokens.disconnect` (admin) deletes the token row. `personas.remove` deletes the token rows and open `state` rows of the Channel.
2. To stop the token at Meta too, remove the app in the Meta Business settings of the portfolio. Meta then refuses the token (error 190).

## Key ring and rotation

The key ring comes from the Convex env:

| Variable                      | Meaning                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------ |
| `CHANNEL_SECRET_KEY`          | The current key: 32 random bytes in base64. New values use it.                 |
| `CHANNEL_SECRET_KEY_VERSION`  | The version of the current key. Default `1`.                                   |
| `CHANNEL_SECRET_PREVIOUS_KEY` | Optional. The key of version `CHANNEL_SECRET_KEY_VERSION - 1`, for reads only. |

Each stored value has `keyVersion`. A read uses the key of that version.

Rotation procedure for one deployment (owner, on the owner's computer, in `apps/social-media`):

1. Copy the current key into `CHANNEL_SECRET_PREVIOUS_KEY`.
2. Make a new key with `openssl rand -base64 32` and set it as `CHANNEL_SECRET_KEY`.
3. Set `CHANNEL_SECRET_KEY_VERSION` to the old version plus 1.
4. Run `npx convex run personas/keyRotation:rotateKeys`. It re-encrypts up to 50 values in each run and schedules itself until no value is stale.
5. Run it again. It must report `{"reencrypted":0,"more":false}`.
6. Remove `CHANNEL_SECRET_PREVIOUS_KEY`.
7. Keep the new key in the password manager. Remove the old key there.

## Considered options

- **Token on the `channels` row.** Rejected: each query that reads a Channel then also reads the token. A separate table keeps the token away from Channel reads.
- **A key ring in one JSON variable.** Rejected: a typo in JSON breaks all reads. Two plain variables and a version number are easier to set.
- **Store the plain `state`.** Rejected: a database read would then give a usable `state`. The hash is enough to check it.

## Owner steps before the first live Channel

1. Set `META_APP_ID`, `META_CONFIG_ID`, `META_APP_SECRET` and `META_REDIRECT_URI` in the Convex env of the deployment.
2. `META_REDIRECT_URI` must be the exact URI that the Meta app registers, for example `https://<portal host>/instagram/callback`.
