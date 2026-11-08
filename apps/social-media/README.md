# Social media

AI-generated virtual creators that Perfect Genlabs creates and runs on Instagram. It shares nothing with the website.

**Status: viability test.** No code yet. One persona, posted by hand, to find out whether this is worth building before
any Meta app, API integration or deploy.

## The test

4–6 weeks, one persona, 3–4 posts a week from a phone. It has to answer:

1. **Consistency:** can we produce the same face and style across 20–30 images, at a quality worth posting?
2. **Cost:** how much time and money does one post take?
3. **Interest:** follower growth, saves, shares and comments, next to similar real accounts.
4. **Platform:** do AI labels, reach suppression or account restrictions get in the way?

## Setup

- A new Instagram account switched to **Creator** (free): insights in the Instagram app, no API.
- The bio says the creator is AI-generated.
- A persona sheet: face references, style, settings, voice.
- A log per post: time spent, cost, reach, saves, shares, new followers.

## Mail

Each persona uses its own address at `creators.perfect-genlabs.com`, for example `ana@creators.perfect-genlabs.com`.
You do not create these addresses. A catch-all sends all of them to one mailbox, `inbox@creators.perfect-genlabs.com`.
The server only receives mail. It does not send mail.

| Part            | Where                                                                                                                      |
| --------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Server          | [Stalwart](https://stalw.art) 1.0.1, Dokploy project **Perfect Genlabs** → `production` → compose service `mail`           |
| Admin panel     | https://mail.perfect-genlabs.com/admin/ (account `admin@creators.perfect-genlabs.com`)                                     |
| DNS (Hostinger) | A `mail` → `2.24.208.169`; MX `creators` → `mail.perfect-genlabs.com`, priority 10                                         |
| Port 25         | Open only because of the "Accept TCP 25" rule in the Hostinger VPS firewall `available-ports`                              |
| Secrets         | [`secrets.sops.env`](secrets.sops.env): `STALWART_API_KEY` (for scripts) and `STALWART_PASSWORD` (for the `inbox` mailbox) |

Scripts read the inbox through the JMAP API with the API key. [`scripts/inbox.mjs`](scripts/inbox.mjs) shows the inbox:

```bash
pnpm --filter @perfect-genlabs/social-media inbox      # the 20 newest emails, numbered
pnpm --filter @perfect-genlabs/social-media inbox 3    # the text of email number 3
```

Things to know about the server:

- Traefik ends HTTPS, so the compose file sets `STALWART_PUBLIC_URL` and `STALWART_HOSTNAME`. Without them, the admin sign-in fails.
- After you change a domain setting, such as the catch-all, restart the service. Stalwart keeps domains in a cache.
- A Dokploy deploy with an unchanged compose file does not restart the container. Use stop and start.
- An account makes its own API keys: sign in as that account and open **Account**. The admin cannot set them.

## Rules either way

- Meta labels photorealistic AI content ("AI info"); disclose rather than hide it.
- Personas never like, comment on or follow each other to inflate numbers (coordinated inauthentic behaviour).
- A post that promotes Perfect Genlabs follows the website's supplement copy rules
  ([`apps/web/docs/mexico-suplementos-publicidad.md`](../web/docs/mexico-suplementos-publicidad.md)) and is marked as advertising.

## If the numbers are good

Automate the step that took longest in the log first. Then: a Meta app under the **Perfect Genlabs** business portfolio
(Facebook Login version, so publishing, insights, Business Discovery and Hashtag Search come from one app), and a web app
plus scheduled worker on Dokploy, following "Adding an app" in the [root README](../../README.md).
