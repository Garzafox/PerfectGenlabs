# Post-mortem: the mail server banned its own proxy

- **Date:** 2026-11-13 to 2026-11-14
- **Service:** Stalwart 1.0.1 mail server, `https://mail.perfect-genlabs.com`
- **Where:** Dokploy project Perfect Genlabs › production › compose `mail`, service `stalwart`
- **Impact:** The web side of the mail server was not available. The Studio could not read the Instagram codes of the Personas.

## Summary

Stalwart banned the internal IP of Traefik, the reverse proxy in front of it. After the ban, Stalwart refused all web requests, and Traefik returned `502 Bad Gateway`. Incoming mail on port 25 continued to work, because it does not go through Traefik.

## Impact

- The admin panel at `/admin/` returned `502 Bad Gateway`.
- JMAP returned `502 Bad Gateway`. JMAP is the API that the Studio and `pnpm --filter @perfect-genlabs/social-media inbox` use to read mail.
- The Studio "Navegador" page could not show the Instagram code during the sign-up of the Persona Valeria. The sign-up stopped at the code step.
- No mail was lost. Instagram's code mail arrived in the inbox during the outage.

## Root cause

1. Traefik ends HTTPS and sends each web request to Stalwart on port 8080, from its internal IP `10.0.1.18`.
2. The HTTP setting "Client IP source" had the default value "TCP peer address". Thus Stalwart saw every web request as a request from `10.0.1.18`, and not from the real visitor.
3. Stalwart has auto-ban. It bans an IP after too many failed sign-ins or bad requests from that IP.
4. All visitors shared one IP, so their failures added together. Internet scanners that try passwords on `/admin` are a usual source of failures.
5. The count got too high, and Stalwart banned `10.0.1.18`. The logs showed this message many times:
   `Blocked IP address … listenerId=http, localPort=8080, remoteIp=10.0.1.18`
6. Stalwart keeps bans in its database. A redeploy or a restart did not remove the ban.

We do not know which requests caused the ban. The logs that we read show the ban, but not the failures before it.

## Why the recovery was slow

- Nobody had the Stalwart admin password, so nobody could remove the ban in the admin panel.
- `stalwart-cli` is not in the container image.
- Recovery mode does not work through Traefik. In recovery mode, Stalwart ignores `STALWART_PUBLIC_URL` and announces `http://` addresses. The admin panel is on `https://`, so the sign-in failed with "Client metadata documents are disabled".
- A Dokploy deploy with an unchanged compose file does not restart the container.

## Resolution

1. Add `STALWART_RECOVERY_MODE=1` and `STALWART_RECOVERY_ADMIN=admin:<temporary password>` to the compose environment.
2. Stop, then start the stack.
3. On the VPS, get the IP of the container on the compose network `perfect-genlabs-mail-sgtjbf_default`:
   ```bash
   docker inspect -f '{{range $n, $c := .NetworkSettings.Networks}}{{$n}} {{$c.IPAddress}}{{"\n"}}{{end}}' perfect-genlabs-mail-sgtjbf-stalwart-1
   ```
   Use the `172.x` IP. The host cannot reach the `10.0.1.x` IP on the overlay network `dokploy-network`.
4. Open an SSH tunnel from your computer, and keep it open:
   ```bash
   ssh -L 8081:<172.x-ip>:8080 root@<vps-ip>
   ```
5. Open `http://localhost:8081/admin`, and sign in with the recovery admin.
6. In **Settings › Security › Blocked IPs**, delete `10.0.1.18`.
7. In **Settings › Security › Allowed IPs**, add `10.0.0.0/8`. Stalwart never bans an allowed IP.
8. In **Settings › HTTP Server › Client IP source**, select **X-Forwarded-For header**. Keep **Trusted proxy hops** at `1`.
9. Reset the password of `admin@creators.perfect-genlabs.com`, and save it in the password manager.
10. Remove the two recovery variables from the environment. While `STALWART_RECOVERY_ADMIN` is set, it is a full-access password.
11. Stop, then start the stack.
12. Make sure that the issuer starts with `https://`:
    ```bash
    curl -s https://mail.perfect-genlabs.com/.well-known/openid-configuration | head -c 60
    ```
13. Run `pnpm --filter @perfect-genlabs/social-media inbox`, and make sure that it shows mail.

## What prevents a new outage

- **Allowed IP `10.0.0.0/8`:** Stalwart cannot ban Traefik again.
- **Client IP source X-Forwarded-For:** Stalwart sees the real IP of each visitor. A ban now stops only the visitor that failed.
- **Admin password in the password manager:** the next fix does not need recovery mode.

The X-Forwarded-For setting is safe only if visitors cannot reach Stalwart's HTTP port directly. The Hostinger firewall allows only ports 22, 25, 80 and 443, and Traefik owns ports 80 and 443. Keep port 8080 closed to the internet.

## Lessons

- A service behind a proxy must read the client IP from the proxy header. If not, rate limits and bans apply to the proxy, and one bad visitor stops all visitors.
- Keep the admin password of each self-hosted service in the password manager on the day of the installation.
- Stalwart recovery mode needs a direct connection to port 8080, for example an SSH tunnel. It does not work through the proxy.

## Follow-up actions

- [ ] Add a short "Recovery" section to the Mail section of `apps/social-media/README.md`, with a link to this file.
- [ ] Add an uptime check for `https://mail.perfect-genlabs.com/jmap/session`, so that a `502` sends an alert.
