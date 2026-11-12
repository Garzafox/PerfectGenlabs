# Connect Instagram Channels with Unified login

Status: accepted (2026-11-10, spike [#62](https://github.com/Garzafox/PerfectGenlabs/issues/62))

The portal connects a Channel through **Instagram API with Unified login** (Facebook Login for Business). It does not
use "Instagram API with Instagram Login" (Instagram business login). The Meta dashboard does not let new apps use
Instagram Login, so we had no choice. This replaces the plan in the earlier #62 comments to run `graph:connect` with
Instagram business login.

## Facts we found

- **Meta app:** "Social Managment", app ID `29226026910364485`, in Development mode.
- **Business portfolio:** the app is in its own portfolio (business ID `1665495805014144`). Do not use the
  "Perfect Genlabs" portfolio. Unified login requires a portfolio, and each Channel must be in it.
- **Configuration:** "API de Instagram (inicio de sesión unificado)", config ID `1071361442612416`. The configuration
  sets the permissions, not the sign-in URL.
- **Permissions:** `instagram_basic`, `instagram_content_publish` and `instagram_manage_insights` are necessary. The
  configuration also has `instagram_manage_comments`, `instagram_manage_messages`, `ads_management` and `ads_read`.
- **Sign-in URL:** `https://www.facebook.com/v27.0/dialog/oauth` with `client_id`, `config_id`, `redirect_uri`,
  `response_type=code`, `override_default_response_type=true` and `state`.
- **Code exchange:** `GET https://graph.facebook.com/v27.0/oauth/access_token` with the Meta app ID and app secret.
- **API host:** `graph.facebook.com`, not `graph.instagram.com`. `/me/assigned_instagram_accounts` gives the Instagram
  account IDs that a token covers.
- **Token:** a system-user token does not expire.
- **Redirect URI:** Meta rejects `localhost` (HTTP and HTTPS). It accepts only HTTPS on a real domain. The registered
  URI is `https://staging.perfect-genlabs.com/instagram/callback`.
- **Development mode:** only people with a role on the app can sign in.

## Consequences

- The connect step needs a callback route on a deployed portal. Local tests must paste the redirect address by hand.
- Before the connect step, each new Channel must be added to the business portfolio.
- `scripts/graph-connect.mjs` and `scripts/graph-api-spike.mjs` on branch `spike/instagram-graph-api` use this flow.
  They are a reference for the portal connect step. They are not merged and not tested.
