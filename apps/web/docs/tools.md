# Tools and accounts

Every outside service the site depends on: where it lives, which account or ID is ours, and what to look at.
**IDs and URLs only.** Passwords, API keys and tokens stay in the password manager or in Dokploy's environment variables,
never in this repo.

## Index

| Tool                   | Open                                                                                                 | Ours                                                                                                                                                                                    | Used for                                                                                                                                                                                                                                                                         | Agent access                                              |
| ---------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Google Analytics 4     | [Reports](https://analytics.google.com/analytics/web/#/a120179970p210760912/reports/intelligenthome) | Account `a120179970`, property `p210760912`, web stream "PerfectGenlabs" `G-EZWT7H1DXN`                                                                                                 | Traffic and the checkout funnel (production hostnames only, see `src/lib/consentimiento.ts`). Key events: `begin_checkout` and `contact`, counted once per session. `view_item` carries `origen` (`pagina` or `etiqueta`, the 3D label drawer), an event-scoped custom dimension | Chrome via Playwriter                                     |
| Google Search Console  | [Property](https://search.google.com/search-console?resource_id=sc-domain%3Aperfect-genlabs.com)     | Domain property `perfect-genlabs.com`, linked to the GA4 stream (#43)                                                                                                                   | Indexing, search queries, Core Web Vitals                                                                                                                                                                                                                                        | Chrome via Playwriter                                     |
| Google Ads             | [Ads](https://ads.google.com/)                                                                       | Account "PerfectGenlabsMX", customer ID `288-917-4268`. Linked to GA4 (#44) and Clarity                                                                                                 | Imports `begin_checkout` as a conversion, remarketing audiences                                                                                                                                                                                                                  | Chrome via Playwriter                                     |
| Microsoft Clarity      | [Dashboard](https://clarity.microsoft.com/projects/view/ys7ahjwlkg/dashboard)                        | Project "PerfectGenlabs" `ys7ahjwlkg`. Loads only after the visitor accepts medición (#45). Linked to GA4 and Google Ads; the "Cookies" setting is off, so it sets none without consent | Heatmaps, session recordings                                                                                                                                                                                                                                                     | Chrome via Playwriter                                     |
| Umami (self-hosted)    | [Dashboard](https://datos.perfect-genlabs.com)                                                       | Compose `umami` in Dokploy project "Analytics" (production), shared with other sites. Website ID in `UMAMI_ID`, `src/lib/consentimiento.ts`                                             | Cookieless visit counts and the same events as GA, for every visitor, including those who reject cookies                                                                                                                                                                         | Chrome via Playwriter                                     |
| Lighthouse / PageSpeed | [PageSpeed Insights](https://pagespeed.web.dev/analysis?url=https%3A%2F%2Fperfect-genlabs.com%2F)    | —                                                                                                                                                                                       | Performance, accessibility, SEO scores                                                                                                                                                                                                                                           | Chrome DevTools or `npx lighthouse`                       |
| GitHub                 | [Garzafox/PerfectGenlabs](https://github.com/Garzafox/PerfectGenlabs) (private)                      | Workflows `ci.yml`, `promote-staging.yml`, `release.yml`                                                                                                                                | Code, PRs, CI, releases                                                                                                                                                                                                                                                          | `gh`                                                      |
| Dokploy                | [Project "Perfect Genlabs"](https://dokploy.gggfox.com/dashboard/project/yXhqGGUS6TXXXinS22i8y)      | Apps `web` in `production` and `staging`                                                                                                                                                | Builds the `Dockerfile` and serves both environments (see README → Deploy)                                                                                                                                                                                                       | `dokploy-mcp`                                             |
| Hostinger              | [DNS zone](https://hpanel.hostinger.com/domain/perfect-genlabs.com/dns)                              | Domain `perfect-genlabs.com` (nameservers `*.dns-parking.com`)                                                                                                                          | Domain registration and DNS                                                                                                                                                                                                                                                      | Chrome via Playwriter                                     |
| GitHub Projects        | [Project "Perfect Genlabs"](https://github.com/orgs/Garzafox/projects/2) (private)                   | Issues in this repo; Status is Backlog / Todo / In Progress / Done. Moved from Linear (GGG team) on 2026-10-08                                                                          | Planning and tracking                                                                                                                                                                                                                                                            | `gh` (needs the `project` scope) or Chrome via Playwriter |

## What to check

### Weekly

- **GA4:** visits, and the funnel from `add_to_cart` to `begin_checkout`. A sudden drop to zero usually means the tag stopped
  loading. Check the production hostname list in `src/lib/consentimiento.ts`.
- **Umami:** visits, referrers and the same funnel, for **all** visitors. Compare its visit count with GA's. The gap is
  the share of visitors who don't accept medición.
- **Search Console:** Pages → "Why pages aren't indexed", Core Web Vitals, and any manual action or security issue.
- **Google Ads (while campaigns run):** spend against conversions, and the disapproved ads list. Supplement ads are restricted
  in Mexico, see `docs/mexico-suplementos-publicidad.md`.
- **Clarity:** rage clicks and dead clicks on the cart and the "Ver etiqueta" drawer. Filter recordings by the custom events
  `begin_checkout` or `remove_from_cart` (the same names `evento()` sends to GA).

### On every release

- **GitHub Actions:** CI is green on `main`, and the **Release staging to production** run summary records the previous commit
  for a rollback.
- **Dokploy:** the production `web` deployment finished with status `done`, and its logs are free of startup errors.
- **Lighthouse:** run against staging before releasing, and against production after. Watch accessibility (#48) and LCP.
  Staging's SEO score always flags "Page is blocked from indexing": that's its `X-Robots-Tag: noindex` (`src/server/rastreo.ts`).

### Yearly, or when something breaks

- **Hostinger:** the domain renewal date and auto-renew. **Never delete the TXT record on `@`:** it verifies Search Console.

## Adding a tool

1. Add a row to the index and a line under **What to check**.
2. If it sets cookies or collects visitor data (Clarity does both), give it its own entry in the privacy notice first
   (`docs/aviso-privacidad-google-analytics.md`) and put it behind the cookie banner.
