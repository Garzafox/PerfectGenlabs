# Stripe payments for Perfect Genlabs: what it takes

**Date researched:** 2026-10-03
**Scope:** Replacing (or sitting next to) the cart's "Finalizar pedido por WhatsApp" button with a real online payment through Stripe,
for the TanStack Start app in `src/` (MXN, IVA incluido, shipping in Mexico). Covers the integration choice, Mexican payment
methods, server pieces, fulfillment, tax/CFDI, compliance and go-live.

> **Disclaimer:** This is engineering research, not legal or tax advice. Every claim links to the primary source it came from,
> as published on the date above. Stripe's docs change often (the `stripe` npm package shipped a breaking major two days before
> this was written). Re-check the linked pages before building, and have the accountant confirm the IVA/CFDI parts.

---

## TL;DR

**Recommendation: Stripe Checkout, Stripe-hosted page (`ui_mode: 'hosted_page'`, the default), created from a TanStack Start
server function, fulfilled by a webhook server route.**

- It is the integration Stripe labels "Recomendado" ([online payments](https://docs.stripe.com/payments/online-payments)).
  It needs only the server-side `stripe` package, with no Stripe.js and no publishable key in the browser
  ([Checkout quickstart](https://docs.stripe.com/checkout/quickstart)).
- It keeps PCI scope at SAQ A ([Stripe PCI guide](https://stripe.com/guides/pci-compliance)).
- It supports every Mexican method we want: cards, **OXXO**, **meses sin intereses**, and SPEI bank transfers. OXXO's support
  table marks the full page "Recommended" ([OXXO](https://docs.stripe.com/payments/oxxo);
  [MSI](https://docs.stripe.com/payments/mx-installments); [bank transfers](https://docs.stripe.com/payments/bank-transfers)).
- **Prices stay in the repo.** The server builds `line_items` with `price_data` from `pedido()` in `src/data/pedido.ts`, the
  same function the cart renders from. The browser sends only product ids and quantities. The server also picks the shipping
  option from the same `pedido()` result.
- **A webhook is mandatory, not optional.** OXXO and transfers are paid hours or days after checkout. Stripe says webhooks are
  required for delayed-notification methods ([fulfillment](https://docs.stripe.com/checkout/fulfillment?payment-ui=stripe-hosted)).
  Nitro already builds a `node-server` (`.output/nitro.json`), so the site can receive webhooks once it is deployed somewhere
  public. There is no Perfect Genlabs project in Dokploy yet (see §4.6).
- **Stripe does not issue CFDI for your sales.** It issues CFDI only for its own fees. Perfect Genlabs needs a PAC or invoicing
  app for customer facturas and the CFDI global (§5.6).
- **Supplements are allowed on Stripe, with conditions.** Stripe prohibits only nutraceuticals "that are not safe or make harmful
  claims". It also prohibits "outrageous claims" businesses, and in Mexico specifically ephedrine and HCG weight-loss products
  ([restricted businesses](https://stripe.com/mx/legal/restricted-businesses)). The site's copy rules
  (`docs/mexico-suplementos-publicidad.md`) are now a payments-account requirement too (§6.2).

## Red flags (read before building)

1. **Supplements policy.** Supplements are not on Stripe's _restricted_ (pre-approval) list. They are on the _prohibited_ list
   only when "not safe or make harmful claims". The exact wording is quoted in §6.2. Stripe's onboarding has a "Supplements Or
   Nutraceuticals" industry under "Regulated And Age-Restricted Products"
   ([industry groups](https://support.stripe.com/questions/setting-an-industry-group-when-creating-a-stripe-account)), so expect
   a closer review. Any effect claim on the site, Instagram or WhatsApp that breaks the COFEPRIS rules can also put the Stripe
   account at risk. `PERMISO_COFEPRIS` is still `'[en trámite]'` in `src/data/negocio.ts`.
2. **OXXO cannot be refunded or disputed through Stripe.** "OXXO payments can't be refunded. If you want to allow refunds of OXXO
   payments, create a separate process to credit your customers"
   ([OXXO](https://docs.stripe.com/payments/oxxo)). The returns policy needs a manual path, for example SPEI to the customer's
   CLABE.
3. **OXXO limit is MXN 10,000 per payment** ([OXXO](https://docs.stripe.com/payments/oxxo)). At the $1,000 placeholder price,
   10 products already reach the limit.
4. **The cart is lost on "back".** The cart lives in React state inside the `/` route and is not stored anywhere
   (`src/state/carrito.tsx`). When a buyer leaves for Stripe and returns through `cancel_url`, the cart is empty. This needs an
   owner decision (Open question 6).
5. **`stripe` 23.0.0 (2026-09-30) is a breaking major.** It removes `payment_method_types` from
   `Checkout.SessionCreateParams` (use Dashboard-managed methods plus `allowed_payment_method_types` / `excluded_payment_method_types`).
   It drops Node 18 and pins API version `2026-09-30.endive`
   ([stripe-node CHANGELOG](https://github.com/stripe/stripe-node/blob/master/CHANGELOG.md)). Many older examples online
   will not type-check against it.

---

## 0. What exists today (from the codebase)

- **Cart:** `src/state/carrito.tsx` is an in-memory `useReducer` holding `{ id: ProductoId, cantidad }[]`. Its figures come
  from `pedido(lineas)` in `src/data/pedido.ts` (pure, no React): each line's `precio` and `importe`, `subtotal`, `envio` and
  `total`, where shipping is free from `ENVIO_GRATIS_DESDE = 3` products and `ENVIO = 500` below that.
  `src/drawers/CartDrawer.tsx` ends in a `wa.me` link built by `textoPedido()` from the same module.
- **Prices:** `src/data/negocio.ts` has `PRECIO = 1000` ("Placeholder price per product, MXN, IVA incluido") and the same
  `RAZON_SOCIAL`, `DOMICILIO`, `CORREO`, `AVISO_PRIVACIDAD` that PROFECO requires before a sale (§6.3).
- **No server code yet:** `src/routes/` has only `__root.tsx` and `index.tsx`. There are no server functions, server routes,
  `.env` or `src/start.ts`.
- **Runtime:** TanStack Start 1.168.60 on Nitro `3.0.260610-beta`. The last build's `.output/nitro.json` says
  `"preset": "node-server"` with entry `server/index.mjs`, a long-running Node server that can receive webhooks. Local Node is
  v26.4.0, and `stripe` 23 needs Node ≥ 20 ([npm registry](https://registry.npmjs.org/stripe/latest)).
- **Deploy:** the repo has no Dockerfile, Dokploy or Nitro preset config. The Dokploy instance has projects Portfolio,
  xuntas-xuntos, Plane, Infisical and Tavli, but **no Perfect Genlabs project** (Dokploy `project.all`, read on the date above).
  It also runs a self-hosted **Infisical** that could hold the Stripe secrets.

---

## 1. Integration choice

Stripe's Checkout Sessions API has four `ui_mode`s: `hosted_page` (default: "displayed on a hosted page that customers get
redirected to"), `embedded_page` ("an embedded form on your website"), `form` ("the Checkout form on your website") and `elements`
("Checkout elements on your website") ([Create a Checkout Session](https://docs.stripe.com/api/checkout/sessions/create)).
Stripe "recommend[s] the Checkout Sessions API for most integrations" over Payment Intents. It calls the full page "Recomendado"
and the embedded form "Vista previa pública" ([online payments](https://docs.stripe.com/payments/online-payments)).

|                                               | Hosted page (recommended)                                                                                                         | Embedded page                                                                                                                                  | Elements with Checkout Sessions                                                            |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Buyer leaves the site                         | Yes, to `checkout.stripe.com` (or a custom domain) ([session object `url`](https://docs.stripe.com/api/checkout/sessions/object)) | No                                                                                                                                             | No                                                                                         |
| Client packages                               | None. The server redirects to `session.url` ([quickstart](https://docs.stripe.com/checkout/quickstart))                           | `@stripe/stripe-js` + `@stripe/react-stripe-js` and a `client_secret` ([session object](https://docs.stripe.com/api/checkout/sessions/object)) | Same, plus building the form                                                               |
| `success_url` / `cancel_url`                  | Yes                                                                                                                               | Not allowed. Uses `return_url` ([create](https://docs.stripe.com/api/checkout/sessions/create))                                                | Not allowed. Uses `return_url`                                                             |
| `custom_text`, `custom_fields`, `submit_type` | Yes                                                                                                                               | Yes                                                                                                                                            | Not allowed in `elements` ([create](https://docs.stripe.com/api/checkout/sessions/create)) |
| OXXO                                          | ✓ "Full page (Recommended)"                                                                                                       | ✓ "Embedded form"                                                                                                                              | ✓ "Payment Element" ([OXXO](https://docs.stripe.com/payments/oxxo))                        |
| CSP to maintain                               | Only if we add a CSP; Checkout needs `checkout.stripe.com` ([security guide](https://docs.stripe.com/security/guide))             | Stripe.js directives (`js.stripe.com`, `*.js.stripe.com`, `hooks.stripe.com`…)                                                                 | Same as embedded                                                                           |
| Look                                          | Logo/colours from Dashboard branding ([quickstart](https://docs.stripe.com/checkout/quickstart))                                  | Same                                                                                                                                           | Fully ours                                                                                 |

**Why hosted for this store.** There are 4 products and one price, and the site is in Spanish with a fixed visual identity. The
work that matters here is payments that settle later (OXXO, SPEI), so what we need is the least code and the smallest compliance
surface, not a custom form. Hosted Checkout:

- needs one server call and a redirect;
- keeps card data off our pages (SAQ A, §6.1);
- shows OXXO vouchers and MSI plans without any extra UI. The installment option "solo aparece después de que el usuario
  introduzca un número de tarjeta admitido" ([MSI](https://docs.stripe.com/payments/mx-installments)).

The cost is that the buyer leaves perfectgenlabs.com.mx for a Stripe page. Branding settings and a custom domain soften this. We
can move to `embedded_page` later without changing the server-side session, webhook or fulfillment code. Only the client mount
and `return_url` would change.

---

## 2. Mexico specifics

### 2.1 Availability and currency

- Stripe lists **México** as a supported country with no "preview" tag ([stripe.com/global](https://stripe.com/global)).
- MXN is a two-decimal currency, so `unit_amount` is in centavos: $1,000.00 → `100000`
  ([currencies](https://docs.stripe.com/currencies)). The minimum charge is **MXN 10** (same page).
- Mexican accounts can accept "Visa, Mastercard, American Express, tarjetas de débito"
  ([currencies](https://docs.stripe.com/currencies)).
- Checkout's `locale` accepts `es-419` (Latin-American Spanish) ([create](https://docs.stripe.com/api/checkout/sessions/create)).
- Once a live account is activated, its country can't be changed ([account setup](https://docs.stripe.com/get-started/account/activate)).

### 2.2 Payment methods for an MX account

| Method                                       | Confirmation                                                                                         | Limits / notes                                                                                                                                                                                                         | Fee (excl. IVA)                                                                                          |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Cards (+ Apple Pay / Google Pay / Link)      | Immediate                                                                                            | Standard                                                                                                                                                                                                               | 3.6% + MXN 3.00 domestic cards ([MX pricing](https://stripe.com/mx/pricing))                             |
| **Meses sin intereses**                      | Immediate (bank carries the installments)                                                            | MX-issued consumer credit cards only. Default minimums: 3 m ≥ MXN 300, 6 m ≥ 600, 9 m ≥ 900, 12 m ≥ 1,200, 18 m ≥ 1,800, 24 m ≥ 2,400 ([MSI](https://docs.stripe.com/payments/mx-installments))                        | +5% (3 m) … +22.5% (24 m) on top of the card fee (same page)                                             |
| **OXXO**                                     | **Delayed**: "confirmation by the next business day" ([OXXO](https://docs.stripe.com/payments/oxxo)) | MXN 10 – 10,000. Voucher valid 1–7 days (default 5). **No refunds, no disputes**                                                                                                                                       | 4% + MXN 3.00 ([MX local methods](https://stripe.com/mx/pricing/local-payment-methods))                  |
| **Bank transfer (SPEI)**, `customer_balance` | **Delayed**                                                                                          | Checkout needs a `customer` on the session to offer it. Over/under-payments sit in the customer's cash balance and are auto-returned after 75 days ([bank transfers](https://docs.stripe.com/payments/bank-transfers)) | MXN 7.00 + IVA per transaction ([MX local methods](https://stripe.com/mx/pricing/local-payment-methods)) |

Disputes on cards cost MXN 150.00 each ([MX pricing](https://stripe.com/mx/pricing)). All Stripe fees are quoted "excluyen el
IVA" (same page).

**Enabling them:** turn methods on in the Dashboard. Checkout then shows eligible ones automatically ("métodos de pago
dinámicos") ([OXXO Checkout guide](https://docs.stripe.com/payments/oxxo/accept-a-payment?payment-ui=checkout)). With dynamic
payment methods, "las cuotas sin intereses aparecen automáticamente". Otherwise pass
`payment_method_options[card][installments][enabled]=true` and set the plans and min/max amounts in the Dashboard
([MSI in Checkout](https://docs.stripe.com/payments/meses-sin-intereses/accept-a-payment?payment-ui=checkout)). `stripe` 23
removed `payment_method_types` from session-create params
([CHANGELOG](https://github.com/stripe/stripe-node/blob/master/CHANGELOG.md)). If we must narrow methods per session, use
`allowed_payment_method_types` ("acts as a filter on the dynamically computed set") or `excluded_payment_method_types`
([create](https://docs.stripe.com/api/checkout/sessions/create)).

### 2.3 How OXXO and transfers change the order flow

From the OXXO Checkout guide ([source](https://docs.stripe.com/payments/oxxo/accept-a-payment?payment-ui=checkout)):

1. The buyer picks OXXO and pays. Checkout redirects them to the Stripe-hosted voucher page (`hosted_voucher_url`, also on
   `payment_intent.next_action.oxxo_display_details`).
2. **`checkout.session.completed`** fires: "Stripe ha generado el vale OXXO". The session's `payment_status` is `unpaid`
   ("The payment funds are not yet available") ([session object](https://docs.stripe.com/api/checkout/sessions/object)).
   **Don't ship.** Optionally email the voucher link.
3. **`checkout.session.async_payment_succeeded`**: "El cliente ha pagado correctamente el vale OXXO". **Ship now.**
4. **`checkout.session.async_payment_failed`**: "El vale OXXO ha caducado o el pago ha fallado". Contact the buyer to re-order.

The voucher expires at 11:59 p.m. America/Mexico_City on its last day. `payment_method_options[oxxo][expires_after_days]` sets
1–7 days (default 5). Stripe can also send OXXO payment-instruction emails (Dashboard → customer emails). Settlement is T+4
business days ([OXXO](https://docs.stripe.com/payments/oxxo)).

So an order has a **pending** state: voucher issued, stock not yet committed, waiting up to the voucher lifetime. The
success page has to read `payment_status` and show "tu pedido se envía cuando pagues tu ficha OXXO", not "¡gracias por tu
compra!". SPEI transfers follow the same pattern, since fulfillment covers "métodos de pago diferidos" in general
([fulfillment](https://docs.stripe.com/checkout/fulfillment?payment-ui=stripe-hosted)).

---

## 3. Products and prices

Stripe's guidance: "Mantén siempre en tu servidor los datos confidenciales de tu inventario de productos, como el precio y la
disponibilidad, para evitar que el cliente los manipule". Define the line items "ya sea mediante ID de precios predefinidos o de
forma dinámica con `price_data`" ([Checkout quickstart](https://docs.stripe.com/checkout/quickstart)).

|                                         | `price_data` inline (recommended now)                                                                                                                                                  | Stripe Products + Prices                                                               |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Source of truth                         | `src/data/negocio.ts` + `productos.ts`, the same data the page renders                                                                                                                 | Stripe Dashboard, so the repo must be kept in sync (or look prices up by `lookup_key`) |
| Price change                            | Edit `PRECIO`, deploy                                                                                                                                                                  | Change it in Stripe and in the repo (the site still renders prices from the repo)      |
| Dashboard reporting by product          | Weaker (ad-hoc prices). Can pass `price_data.product` to attach to a pre-made Product ([tax behavior doc example](https://docs.stripe.com/tax/products-prices-tax-codes-tax-behavior)) | Native                                                                                 |
| Fits "single source of truth" in README | Yes                                                                                                                                                                                    | No                                                                                     |

**Recommendation:** use `price_data` with `product_data.name` = `PRODUCTO[id].completo`, `currency: 'mxn'` and
`unit_amount: PRECIO * 100`. The browser sends `[{ id, cantidad }]` only. The server:

- rejects unknown `ProductoId`s and non-integer or out-of-range quantities (set a sane cap, and keep the total ≤ MXN 10,000 if
  OXXO must stay available);
- recomputes everything from repo data;
- never accepts a client amount.

Product names and any image or description sent to Stripe show on the Checkout page and receipts. They must follow the same copy
rules as the site (§6.2).

Later, if reporting by product matters, create the four Products in Stripe once and pass `price_data.product: 'prod_…'`. That
keeps the price in the repo and the product in Stripe.

---

## 4. Server pieces in TanStack Start

### 4.1 Creating the session: a server function

TanStack Start server functions are `createServerFn({ method: 'POST' })` with a validator and a handler. They "run on the server but
can be invoked from client code". Server-only helpers go in `*.server.ts` files, which are imported only by server-function
handlers ([server functions guide](https://tanstack.com/start/latest/docs/framework/react/guide/server-functions);
[raw doc](https://github.com/TanStack/router/blob/main/docs/start/framework/react/guide/server-functions.md)). In the installed
version (`@tanstack/start-client-core` 1.170.34) the method is **`.validator()`**. `inputValidator` is marked
`@deprecated Use 'validator' instead` (`node_modules/.../start-client-core/dist/esm/createServerFn.d.ts`).

Sketch (not run; names follow the repo's Spanish naming):

```ts
// src/server/stripe.server.ts — server-only
import Stripe from 'stripe'
export const stripe = () => new Stripe(process.env.STRIPE_SECRET_KEY!) // read env per request (see 4.4)

// src/server/checkout.functions.ts
import { createServerFn } from '@tanstack/react-start'
import { pedido } from '#/data/pedido'
import { PRODUCTO } from '#/data/productos'
import { stripe } from './stripe.server'

export const crearCheckout = createServerFn({ method: 'POST' })
  .validator((d: unknown) => validarLineas(d)) // ids ∈ ProductoId, cantidad entero 1..N
  .handler(async ({ data: lineas }) => {
    const { lineas: conPrecio, envio } = pedido(lineas)
    const sesion = await stripe().checkout.sessions.create({
      mode: 'payment',
      locale: 'es-419',
      line_items: conPrecio.map((l) => ({
        quantity: l.cantidad,
        price_data: { currency: 'mxn', unit_amount: l.precio * 100, product_data: { name: PRODUCTO[l.id].completo } },
      })),
      shipping_address_collection: { allowed_countries: ['MX'] },
      shipping_options: [
        {
          shipping_rate_data: {
            type: 'fixed_amount',
            display_name: envio ? 'Envío' : 'Envío gratis',
            fixed_amount: { amount: envio * 100, currency: 'mxn' },
          },
        },
      ],
      phone_number_collection: { enabled: true },
      payment_method_options: { oxxo: { expires_after_days: 3 } },
      metadata: { lineas: JSON.stringify(lineas) }, // for the webhook; Stripe line_items are also retrievable
      success_url: `${process.env.SITE_URL}/pedido?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.SITE_URL}/?carrito=1`,
    })
    return { url: sesion.url! }
  })
```

The cart button calls `crearCheckout({ data: lineas })`, then `window.location.assign(url)`. For the redirect, Stripe's samples
answer with `303` to `session.url` ([quickstart](https://docs.stripe.com/checkout/quickstart)). Returning the URL from a server
function and navigating on the client does the same thing.

Notes:

- **CSRF:** with no `src/start.ts`, TanStack Start applies a default CSRF middleware to server-function requests only
  (`filter: (ctx) => ctx.handlerType === 'serverFn'`) (`@tanstack/start-server-core` `createStartHandler.js`). That protects
  `crearCheckout`. If someone later adds a global `createCsrfMiddleware` without that filter, it **will 403 Stripe's webhook**:
  requests without Origin/Sec-Fetch-Site/Referer are rejected by default (`allowRequestsWithoutOriginCheck` defaults to `false`,
  `createCsrfMiddleware.d.ts`). Stripe also tells frameworks to exempt the webhook route from CSRF
  ([webhooks](https://docs.stripe.com/webhooks)).
- **Idempotency:** POST requests accept an `Idempotency-Key`, and Stripe returns the saved result for retries with the same key.
  Keys may be pruned after 24 h ([idempotent requests](https://docs.stripe.com/api/idempotent_requests)). This is useful if
  the server function retries `sessions.create`, but not required for a user clicking twice: two sessions are harmless and an
  unpaid one expires.
- **Session lifetime:** 24 h by default, configurable from 30 min to 24 h with `expires_at`
  ([create](https://docs.stripe.com/api/checkout/sessions/create)).

### 4.2 The webhook: a server route, raw body

Server routes are `createFileRoute(path)({ server: { handlers: { POST: async ({ request }) => … } } })`. `request` is a standard
Web `Request`, and the docs name `request.text()` as a way to read the body. There is no body-parsing middleware involved
([server routes guide](https://tanstack.com/start/latest/docs/framework/react/guide/server-routes);
[raw doc](https://github.com/TanStack/router/blob/main/docs/start/framework/react/guide/server-routes.md)).

Stripe requires the unmodified body: "Stripe requiere que el cuerpo sin formato de la solicitud realice la verificación de la
firma… Cualquier manipulación… hará que la verificación falle" ([webhooks](https://docs.stripe.com/webhooks)). It must be
"the body string that Stripe sends in UTF-8 encoding without any changes"
([signature errors](https://docs.stripe.com/webhooks/signature)). Stripe's own Web-`Request` example (Next.js App Router)
passes `await req.text()` straight to `stripe.webhooks.constructEvent(body, signature, secret)`
([stripe-node example](https://github.com/stripe/stripe-node/blob/master/examples/webhook-signing/nextjs/app/api/webhooks/route.ts)).
The TanStack handler has the same shape:

```ts
// src/routes/api/stripe/webhook.ts
import { createFileRoute } from '@tanstack/react-router'
export const Route = createFileRoute('/api/stripe/webhook')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { stripe } = await import('#/server/stripe.server')
        let event
        try {
          event = stripe().webhooks.constructEvent(
            await request.text(),
            request.headers.get('stripe-signature') ?? '',
            process.env.STRIPE_WEBHOOK_SECRET!,
          )
        } catch {
          return new Response('Bad signature', { status: 400 })
        }
        switch (event.type) {
          case 'checkout.session.completed':
          case 'checkout.session.async_payment_succeeded':
            await cumplirPedido(event.data.object.id)
            break
          case 'checkout.session.async_payment_failed':
            await avisarPagoFallido(event.data.object.id)
            break
        }
        return new Response(null, { status: 200 })
      },
    },
  },
})
```

**Not verified end-to-end in this repo:** that Nitro 3 beta's node-server passes the body through byte-for-byte to `request.text()`.
It should, since it hands handlers a standard `Request`. The first task's acceptance test is a signed event from `stripe listen`
passing verification.

Webhook behaviour to design for ([webhooks](https://docs.stripe.com/webhooks)):

- **Retries:** "durante un máximo de tres días con un retroceso exponencial en modo activo". Test mode retries three times over
  a few hours.
- **Duplicates:** "Los puntos de conexión de webhooks ocasionalmente pueden recibir el mismo evento más de una vez". Record
  processed event IDs.
- **No ordering:** "Stripe no garantiza la entrega de eventos en el orden en que se generaron".
- **Answer 2xx fast**, before slow work.
- **Replay protection:** the libraries reject signatures older than 5 minutes by default. In `stripe` 23, passing `0` to
  `constructEvent` now really disables that check ([CHANGELOG](https://github.com/stripe/stripe-node/blob/master/CHANGELOG.md)),
  so never pass 0.
- **Redirect waits on the webhook:** with a `success_url` and a `checkout.session.completed` endpoint, "Checkout waits up to 10
  seconds for your server to respond to the webhook event delivery before redirecting your customer"
  ([fulfillment](https://docs.stripe.com/checkout/fulfillment?payment-ui=stripe-hosted)).

### 4.3 Success and cancel pages

- **`/pedido?session_id=…`**: a new route whose loader calls a server function. That function retrieves the session
  (`expand: ['line_items', 'payment_intent']`) and renders by `status` / `payment_status`:
  - `complete` + `paid` → confirmation;
  - `complete` + `unpaid` → "pendiente de pago" with the OXXO voucher link (`payment_intent.next_action.oxxo_display_details.hosted_voucher_url`);
  - `open` → back to the cart.

  Stripe recommends calling the same fulfillment function from this page, because "webhooks can sometimes be delayed"
  ([fulfillment](https://docs.stripe.com/checkout/fulfillment?payment-ui=stripe-hosted)). The page shows prices, so it needs the
  `.leyenda` and has to pass `pnpm check:copy`.

- **Cancel:** `cancel_url` back to `/`. See red flag 4 about the lost cart.

### 4.4 Environment variables and secrets

- `STRIPE_SECRET_KEY` (`sk_test_…` / `sk_live_…`). Stripe recommends **restricted keys** wherever possible and a secrets vault
  rather than source code ([account setup](https://docs.stripe.com/get-started/account/activate)).
- `STRIPE_WEBHOOK_SECRET` (`whsec_…`). It is different for the CLI and for the Dashboard endpoint: "Don't verify signatures on
  events forwarded by the CLI using the secret from a Dashboard-managed endpoint, or the other way around"
  ([signature errors](https://docs.stripe.com/webhooks/signature)).
- `SITE_URL` for `success_url` / `cancel_url`.
- **No publishable key** is needed for the hosted redirect. It would be needed only for `embedded_page` / `elements`.
- TanStack Start: server code reads unprefixed `process.env`, and only `VITE_`-prefixed variables reach the client. Read env
  "per-request, not at module scope", which also "risks inlining secrets into the client bundle" at module scope
  ([env vars guide](https://github.com/TanStack/router/blob/main/docs/start/framework/react/guide/environment-variables.md)).
  `.gitignore` already ignores `.env` and `.env.*` except `.env.example`.

### 4.5 Packages

`stripe@23.0.0` (latest, 2026-10-01, Node ≥ 20) is the only package hosted Checkout needs. `@stripe/stripe-js@10.0.0` and
`@stripe/react-stripe-js@7.0.0` are only for embedded/elements ([npm registry](https://registry.npmjs.org/)). The 23.0.0 release
pins API version `2026-09-30.endive`
([stripe-node `apiVersion.ts`](https://github.com/stripe/stripe-node/blob/master/src/apiVersion.ts)). Read the 23.0.0 breaking
list before copying older snippets ([CHANGELOG](https://github.com/stripe/stripe-node/blob/master/CHANGELOG.md)).

### 4.6 Deployment (webhooks need a public HTTPS server)

- Registered webhook endpoints "deben ser URL HTTPS de acceso público" ([webhooks](https://docs.stripe.com/webhooks)). Payment
  pages need TLS 1.2+ ([security guide](https://docs.stripe.com/security/guide)).
- The build is already a Node server (`node .output/server/index.mjs`, `.output/nitro.json`), so a Dokploy _application_
  (Node/Nixpacks or a small Dockerfile) behind Dokploy's HTTPS fits. Create the project and wire env vars; Infisical is
  available if wanted.
- Static or prerendered hosting would **not** work, because the session-creation function and the webhook need a server.

---

## 5. Fulfillment and data

### 5.1 Where orders live without a database

Stripe's fulfillment function must "Gestionar correctamente las llamadas múltiples con la mismo ID de la Checkout Session" and
"Registrar el estado de la gestión logística". It "might be called multiple times, possibly concurrently, for the same Checkout
Session" ([fulfillment](https://docs.stripe.com/checkout/fulfillment?payment-ui=stripe-hosted)). A fully stateless webhook can't
guarantee "once". Options:

| Option                                                | What it gives                                                                                                                                                                                                                                                                                                                          | Cost                                                                                              |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **A. Stripe as the order book + manual shipping**     | The owner ships from the Dashboard (payments list shows items, address, phone). Stripe calls manual fulfillment fine "for low volume or experimental ventures" (same page)                                                                                                                                                             | No code beyond the webhook, but no automatic owner alert or own confirmation email, and no dedupe |
| **B. A + a tiny store for idempotency** (recommended) | One table `pedidos(session_id PK, estado, evento_ids, notificado_at)` in SQLite on a Dokploy volume, or a Dokploy Postgres (Dokploy offers postgres/mariadb/mysql/redis resources per its project schema). The webhook inserts on `session_id`, and a conflict means already handled. The owner gets one email/WhatsApp per paid order | Small; first persistent state in the app                                                          |
| C. Full order DB                                      | Order history, stock, CFDI linkage                                                                                                                                                                                                                                                                                                     | Not needed for 4 SKUs yet                                                                         |

Customer data collected by Checkout (email, name, phone, shipping address) stays in Stripe under `customer_details` /
`collected_information` ([session object](https://docs.stripe.com/api/checkout/sessions/object)). Option B only needs to store
IDs and status. Storing addresses ourselves extends the _aviso de privacidad_ and LFPC 76 Bis-I/II duties (§6.3).

### 5.2 Order confirmation emails

- **Stripe receipts:** turn on "Pagos correctos" in Dashboard → Correos electrónicos de clientes. Receipts are sent only when the
  payment succeeds ([receipts](https://docs.stripe.com/receipts)), so an OXXO buyer gets one after paying at the store.
  - Receipts must show legal name, support address, support email and privacy-policy URL (same page). These are the same data as
    `negocio.ts`.
  - **Test-mode payments don't get automatic receipts.** Send them manually (same page).
- **OXXO instructions email:** a separate Dashboard switch. In test environments it is sent only to emails tied to the Stripe
  account ([OXXO Checkout guide](https://docs.stripe.com/payments/oxxo/accept-a-payment?payment-ui=checkout)).
- **Post-purchase invoice PDF** (`invoice_creation[enabled]`) exists but "tiene un precio independiente"
  ([receipts](https://docs.stripe.com/receipts)), and it is **not** a CFDI.
- **Own email** ("recibimos tu pedido / tu pedido va en camino") requires an email provider. Not researched here (Open question 3).

### 5.3 Shipping

- `shipping_address_collection.allowed_countries: ['MX']`. Up to 5 `shipping_options`, created inline with `shipping_rate_data`
  ([create](https://docs.stripe.com/api/checkout/sessions/create); [shipping](https://docs.stripe.com/payments/during-payment/charge-shipping?payment-ui=stripe-hosted)).
- "Las tarifas de envío solo admiten valores de monto fijo para todo el pedido. No puedes ajustar la tarifa de envío en función
  de la cantidad de artículos del pedido" (same page). So the **server** picks the rate per session from `pedido(lineas).envio`: free
  from 3 products, MXN 500 below that (placeholders).
- **Don't enable `adjustable_quantity`** in Checkout. If the buyer changed quantity there, the shipping rule would go stale.
- Dynamic shipping updates exist only as a preview (same page).
- The selected rate and amount come back on `shipping_cost` (same page).
- Collect a phone for the courier with `phone_number_collection`. Stripe suggests reviewing the privacy policy first
  ([create](https://docs.stripe.com/api/checkout/sessions/create)).

### 5.4 IVA

- IVA is 16% (LIVA Art. 1o, [LIVA](https://www.diputados.gob.mx/LeyesBiblio/pdf/LIVA.pdf), última reforma DOF 12-11-2021).
  Supplements **do not** get the 0% food rate. SAT criterion **11/IVA/N**: "para efectos de los artículos 2o.-A, fracción I,
  inciso b) y 25, fracción III de la Ley del IVA, los suplementos alimenticios no se consideran como productos destinados a la
  alimentación" ([Anexo 7 RMF 2025, DOF 03-01-2025](https://www.sat.gob.mx/minisitio/NormatividadRMFyRGCE/documentos2025/rmf/anexos/Anexo7_RMF2025_03012025.pdf)).
  So "$1,000 IVA incluido" means MXN 862.07 + 137.93 IVA.
- PROFECO requires the shown amount to be the **total**, "incluir impuestos, comisiones… y cualquier otro costo" (LFPC Art. 7 Bis,
  [LFPC](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf)). That already matches the site. Checkout will show item totals +
  shipping = total.
- **Stripe Tax** supports Mexico for businesses based there, "All PTCs", IVA, since 2/9/2025
  ([supported countries](https://docs.stripe.com/tax/supported-countries)). "Stripe can collect tax if your business is based in
  Mexico". But "You're responsible for filing and remitting your taxes. Stripe doesn't file taxes on your behalf"
  ([LATAM tax](https://docs.stripe.com/tax/supported-countries/latin-america-and-caribbean?tax-jurisdiction-latin-america=mexico)).
  With one domestic rate and IVA-inclusive prices it adds a moving part (and its own pricing, not checked here) without changing
  the amount charged. **Recommendation: don't enable it now.** If enabled later, prices must be `tax_behavior: 'inclusive'` ("the amount your customer pays remains constant"). That
  setting "can't change … after it's been set" ([tax behavior](https://docs.stripe.com/tax/products-prices-tax-codes-tax-behavior)).

### 5.5 Refunds and returns

- Cards and MSI: full and partial refunds are supported ([MSI](https://docs.stripe.com/payments/mx-installments)).
- SPEI: refunds go to the customer's bank account. Stripe emails them for bank details if needed
  ([bank transfers](https://docs.stripe.com/payments/bank-transfers)).
- **OXXO:** no refunds through Stripe ([OXXO](https://docs.stripe.com/payments/oxxo)).

### 5.6 CFDI / factura

- Anyone whose tax law requires a comprobante must issue it as a CFDI through SAT's system. Buyers "deberán solicitar el
  comprobante fiscal digital por Internet respectivo" (CFF Art. 29, [CFF](https://www.diputados.gob.mx/LeyesBiblio/pdf/CFF.pdf),
  última reforma DOF 09-04-2026).
- When the buyer gives no RFC, the CFDI uses SAT's generic RFC, "considerándose la operación como celebrada con el público en
  general", under SAT rules for those operations (CFF Art. 29-A fr. IV, same PDF).
- **Stripe issues CFDI only for its own fees** to Mexican accounts. "Stripe won't issue tax invoices if you have failed to upload
  your Constancia de Situación Fiscal" ([Stripe fee invoices MX](https://support.stripe.com/questions/accessing-tax-invoices-on-stripe-fees-for-accounts-based-in-mexico)).
  None of the Stripe receipt, invoice or tax pages describe issuing CFDI to your customers.
- **So Perfect Genlabs needs a PAC / invoicing service:**
  - a CFDI 4.0 for each buyer who asks for a factura;
  - a periodic _factura global_ for the rest.

  A Stripe App Marketplace listing for **Facturapi** exists ([marketplace](https://marketplace.stripe.com/apps/facturapi)). I
  could not read its contents (the page didn't render), so treat it as a lead, not a recommendation.

- **Collecting factura data:**
  - Checkout's `tax_id_collection` supports `mx_rfc`, but it collects "business tax IDs only", checks only the format
    ([tax IDs](https://docs.stripe.com/tax/checkout/tax-ids)), and gathers no _régimen fiscal_, _uso CFDI_ or fiscal _C.P._
  - `custom_fields` allows only 3 fields ([create](https://docs.stripe.com/api/checkout/sessions/create)).
  - Most practical: a "¿Necesitas factura?" link on the success page and in the confirmation email, leading to the PAC's
    self-invoicing portal or a short form.

---

## 6. Compliance

### 6.1 PCI

With Checkout or Elements the merchant fills **SAQ A**, because card fields live "dentro de un iframe cargado desde el dominio de
Stripe (no el tuyo)" ([Stripe PCI guide](https://stripe.com/guides/pci-compliance)). Merchants must still "dar fe de ello
anualmente". Requirements are listed in Dashboard → compliance documents
([security guide](https://docs.stripe.com/security/guide)).

### 6.2 Selling supplements on Stripe: exact policy text

The definitive Mexican version of the list is the Spanish one ("the definitive version of this page is the one in Spanish") at
[stripe.com/mx/legal/restricted-businesses](https://stripe.com/mx/legal/restricted-businesses). stripe.com/legal/restricted-businesses
redirects there from Mexico. Read 2026-10-03:

- **Prohibited businesses → "Nutraceuticals and pseudo-pharmaceuticals":**
  - EN: "Pseudo-pharmaceuticals or nutraceuticals that are not safe or make harmful claims"
  - ES (definitive): "Pseudofármacos o nutracéuticos que no son seguros o presentan afirmaciones perjudiciales"
- **Prohibited → "Unfair, deceptive, or abusive acts or practices":** "Businesses that make outrageous claims, use deceptive
  testimonials, use high-pressure upselling, or use fake testimonials"; and "Any other products or services that are in
  violation of law in the jurisdictions where your business is located or to which your business is targeted" (under "Any illegal
  products and services").
- **Jurisdiction-specific prohibited, Mexico:** includes "Ephedrine" and "HCG weight loss" (also adoption agencies, telemedicine,
  e-cigarettes CNP, etc.).
- **Restricted (needs extra due diligence):** supplements are **not** listed. The nearby restricted entries are "Pharmaceuticals,
  medical devices, and telemedicine" (online pharmacies, prescription-only products) and CBD. Thailand alone lists "Vitamins" as
  prohibited, which doesn't apply here.
- Stripe's onboarding has a sub-industry **"Supplements Or Nutraceuticals"** under "Regulated And Age-Restricted Products"
  ([industry groups](https://support.stripe.com/questions/setting-an-industry-group-when-creating-a-stripe-account)).
- OXXO's MCC table prohibits 5122 "Drugs, Drug Proprietaries, and Druggist Sundries" and 5912 "Drug Stores and Pharmacies"
  ([OXXO](https://docs.stripe.com/payments/oxxo)). **Pick the supplements industry, not a pharmacy/drug category**, or OXXO may be
  unavailable.

**What this means here:**

- Creatina, electrolitos + taurina and colágeno are a supported category as long as the products are lawful and the marketing
  makes no unsafe or misleading health claims. The bar is the same as `docs/mexico-suplementos-publicidad.md`: no effect, cure,
  performance or body-change claims; leyendas; COFEPRIS _aviso de funcionamiento_ and advertising permit.
- Expect review at activation. Have the COFEPRIS paperwork, the label PDFs and the live site ready.
- Product names sent to Checkout must be the plain names (`PRODUCTO[id].completo`), with no claims.
- Checkout's `custom_text` can put the leyenda near the pay button ([create](https://docs.stripe.com/api/checkout/sessions/create)).
  That keeps the "leyenda under every price/CTA" rule from `docs/decisions.md`. The character limit was not checked.

### 6.3 PROFECO / LFPC for online sales

All quotes from [LFPC](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf), última reforma DOF 12-12-2025. Several are also in
`docs/mexico-suplementos-publicidad.md` §10.

- **Before the sale**, give "domicilio físico, números telefónicos y demás medios" for complaints (Art. 76 Bis-III), plus "toda la
  información sobre los términos, condiciones, costos, cargos adicionales… formas de pago" (76 Bis-V).
  - The cart already prints the seller line.
  - Add terms of sale, shipping times and a returns/refunds page, linked from the cart and the Checkout page (Dashboard public
    details / `custom_text`).
- **Data:** keep buyer data confidential and secure, and explain the security measures beforehand (76 Bis-I, II). Mention Stripe as
  the payment processor in the _aviso de privacidad_.
- **Respect quantity/quality chosen** (76 Bis-VI). This is another reason not to upsell inside Checkout.
- **Total price incl. taxes** shown "de forma notoria y visible" (Art. 7 Bis). Prices "in pesos", info in Spanish (Art. 34, per the
  legal doc).
- **Distance sales (Arts. 51–56):** online sales are arguably _ventas "mediatas o indirectas"_ (Art. 51). _That reading is mine,
  not PROFECO's text._ If they are:
  - the provider must inform "el precio, fecha aproximada de entrega, costos de seguro y flete" beforehand;
  - the provider must allow "reclamaciones y devoluciones por medios similares a los utilizados para la venta" (Art. 53);
  - the buyer may revoke within **5 business days** of delivery "sin responsabilidad alguna", with the price refunded and
    "los costos de flete y seguro correrán a cargo del consumidor" (Art. 56).
    The returns policy should cover this, including the OXXO manual-refund path.
- The e-commerce NMX (NMX-COE-001-SCFI-2018, referenced by Art. 76 Bis 1) was **not read**, as in the legal doc.

### 6.4 Stripe's website requirements for activation

The site must show the business name and goods, and be reachable without a password. "Before selling" it must also show:

- customer-service contact;
- "Return policy and process (if physical goods are sold)";
- "Refund and dispute policy";
- cancellation policy if applicable;
- terms of any promotions ([website FAQ](https://support.stripe.com/questions/business-website-for-account-activation-faq)).

The returns/refund page is therefore a go-live blocker on two counts: Stripe and PROFECO.

---

## 7. Testing and go-live

**Test mode**

- **Local webhooks:** `stripe listen --forward-to localhost:3000/api/stripe/webhook` prints a `whsec_` for that session.
  `STRIPE_WEBHOOK_SECRET=$(stripe listen --print-secret)` wires it in ([fulfillment](https://docs.stripe.com/checkout/fulfillment?payment-ui=stripe-hosted);
  [quickstart](https://docs.stripe.com/checkout/quickstart)). With the CLI, Checkout redirects to `success_url` immediately (no 10 s
  wait) ([fulfillment](https://docs.stripe.com/checkout/fulfillment?payment-ui=stripe-hosted)).
- **Resending events:** `stripe events resend <event_id>`, up to 30 days ([webhooks](https://docs.stripe.com/webhooks)).
- **Cards** ([quickstart](https://docs.stripe.com/checkout/quickstart)):
  - `4242 4242 4242 4242`: succeeds;
  - `4000 0025 0000 3155`: needs 3DS;
  - `4000 0000 0000 9995`: declined.
- **MSI** ([MSI testing](https://docs.stripe.com/payments/meses-sin-intereses/accept-a-payment?payment-ui=checkout)):
  - `4000004840000008`, `374000484000003`, `5013336482828938`: plans of 3–24 months;
  - `4242…`: no plans.
- **OXXO** (by email on the Checkout form) ([OXXO Checkout guide](https://docs.stripe.com/payments/oxxo/accept-a-payment?payment-ui=checkout)):

  | Email                   | Simulates                                    |
  | ----------------------- | -------------------------------------------- |
  | `any@test.com`          | Voucher paid after 3 min                     |
  | `succeed_immediately@…` | Voucher paid immediately                     |
  | `expire_immediately@…`  | Voucher expires immediately                  |
  | `expire_with_delay@…`   | Voucher expires after 3 min                  |
  | `fill_never@…`          | Fails after 1 business day + 2 calendar days |

  These test the pending → paid / failed paths, including `async_payment_succeeded` / `async_payment_failed`.

- **Not checked:** the SPEI bank-transfer test simulation for MX.

**Go-live checklist**

1. Activate the account. Do KYC in Dashboard → onboarding ([account setup](https://docs.stripe.com/get-started/account/activate)).
   - Choose the business country carefully; it is permanent.
   - Pick industry "Supplements Or Nutraceuticals".
   - The exact Mexican KYC list (RFC, representative, CLABE…) is shown in the Dashboard and was not enumerated here.
2. Upload the _Constancia de Situación Fiscal_ so Stripe can issue CFDI for its fees
   ([Stripe fee invoices MX](https://support.stripe.com/questions/accessing-tax-invoices-on-stripe-fees-for-accounts-based-in-mexico)).
3. Publish the returns/refund, terms and contact pages (§6.3–6.4).
4. Enable cards, OXXO, MSI (choose plans/minimums) and, optionally, bank transfers in Dashboard → payment methods.
5. Set branding (logo, colours), public details, statement descriptor, customer emails (successful payments, OXXO instructions).
6. Create the live webhook endpoint (HTTPS) for `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `checkout.session.async_payment_failed`, and optionally `checkout.session.expired`. Store its `whsec_`.
7. Swap to live keys (restricted key) in the deploy env. Do one real low-value purchase with card and one with OXXO, then refund
   the card one.
8. Complete the PCI SAQ A in Dashboard → compliance.

---

## Implementation tasks

Ordered. Sizes: S ≈ ≤ ½ day, M ≈ 1–2 days, L ≈ 3+ days. Sizes are for the code only, not Stripe review or legal.

1. **[S] Stripe account (test) and Dashboard setup.** Create the account, enable cards, OXXO and MSI in test mode, set branding and
   `es-419`. Pick the "Supplements Or Nutraceuticals" industry. _Owner + dev._
2. **[S] Server scaffolding.**
   - Add `stripe@^23`.
   - Create `src/server/stripe.server.ts` (client factory reading env per request).
   - Add `.env.example` with `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SITE_URL`.
   - Document the setup in README.
3. **[M] Webhook server route `src/routes/api/stripe/webhook.ts`.**
   - Verify the signature against `request.text()` and handle the three `checkout.session.*` events.
   - Return 2xx fast.
   - _Acceptance:_ `stripe listen` events verify, and a tampered body gets 400.
4. **[M] `crearCheckout` server function.**
   - Validate `[{id, cantidad}]` against `ProductoId`, with a quantity cap.
   - Build `price_data` line items from `negocio.ts` / `productos.ts`, plus the shipping option, all from `pedido()` in `src/data/pedido.ts`.
   - Use MX shipping address, phone, OXXO expiry, `locale: 'es-419'`, success/cancel URLs.
   - Return `session.url`.
   - Unit-test the line-item builder (price can't be overridden from the client).
5. **[M] Cart drawer checkout button.**
   - Replace or complement "Finalizar pedido por WhatsApp" with "Pagar", calling `crearCheckout`: loading and error states, then
     redirect.
   - Keep the leyenda and seller line.
   - Decide the WhatsApp fallback (Open question 1).
   - Run `pnpm check:copy`.
6. **[S–M] Keep the cart across the Stripe round-trip** (if the owner agrees). Persist cart lines in `sessionStorage` and clear them
   on success. This touches the "no storage" decision in `docs/decisions.md`.
7. **[M] `/pedido` success route.**
   - Retrieve the session server-side.
   - Show three states: paid; pending OXXO (voucher link + expiry); open/expired.
   - Include the leyenda, the "¿Necesitas factura?" link, and a call to the fulfillment function as a fallback.
8. **[M] Fulfillment + idempotency store** (option B, §5.1).
   - Add SQLite or Postgres with a `pedidos` table keyed by `session_id`.
   - `cumplirPedido(sessionId)`: retrieve with `line_items`; if `payment_status === 'paid'` and not yet recorded, record it and
     notify the owner.
   - `avisarPagoFallido` for expired OXXO.
9. **[S–M] Owner notification / customer email.** Turn on Stripe receipts. Add an owner alert (email or WhatsApp Business API;
   choose the provider) and, optionally, our own customer email.
10. **[M] Legal pages.** Términos de venta, envíos and devoluciones/reembolsos, including the OXXO manual refund and the LFPC Art. 56
    5-day revocation. Update the aviso de privacidad to name Stripe. Link them from the cart, footer and Checkout `custom_text`.
    _Owner/lawyer for content, dev for pages._
11. **[M] Deploy to Dokploy.**
    - Create a project/app from this repo (Node server, `node .output/server/index.mjs`) with HTTPS on the domain.
    - Add env vars (via Infisical if wanted) and a volume if using SQLite.
    - Register the live webhook endpoint.
12. **[L, outside the app] CFDI.** Choose a PAC or invoicing app. Set up the self-invoicing portal or form and the periodic factura
    global. Optionally automate it from the webhook later. _Owner + accountant._
13. **[S] Test plan run.** Cards (success, 3DS, decline), MSI, the five OXXO scenarios, duplicate webhook delivery, the cancel
    path, mobile. Then the go-live checklist (§7).
14. **[Later, optional]** Bank transfers (needs `customer` on the session), Stripe Products for reporting, embedded Checkout,
    Stripe Tax.

---

## Open questions for the owner

1. **WhatsApp checkout:** keep "Finalizar pedido por WhatsApp" next to "Pagar en línea", or replace it?
2. **Which methods at launch:**
   - cards + OXXO + MSI? MSI adds 5–22.5% in fees, so which plans and minimums?
   - SPEI transfers too? They need a Stripe Customer per order.
3. **Order notifications:** where should new paid orders reach you (email, WhatsApp, both)? Do you want our own "pedido recibido /
   enviado" emails, or are Stripe receipts enough?
4. **Shipping:** carrier, delivery estimate to show in Checkout, whether shipping covers all of Mexico (`allowed_countries: ['MX']`
   only), and the final `ENVIO` / `PRECIO` (both still placeholders).
5. **OXXO voucher lifetime:** 1–7 days (default 5). Shorter frees reserved stock sooner.
6. **Cart persistence:** OK to keep the cart in `sessionStorage` so it survives the trip to Stripe and back? This changes the
   "in-memory, no storage" decision.
7. **Facturas:** who is the PAC/accountant? Do buyers self-invoice through a portal, or do you issue on request? How often is the
   factura global issued?
8. **Returns policy:** terms for unopened/opened tubs, who pays return shipping, and how OXXO buyers get refunds (SPEI to their
   CLABE?).
9. **COFEPRIS status:** is the _aviso de funcionamiento_ filed, and the advertising permit? Stripe's review and the "harmful
   claims" clause make this relevant to the payments account, not just ads.
10. **Legal entity on Stripe:** confirm the account is opened by **Perfect Genlabs de México S.A. de C.V.** (matching the RFC and
    CLABE), since the country can't change later.
11. **Hosting:** OK to create a Perfect Genlabs project on the existing Dokploy server, and to add a small database (SQLite volume or
    Postgres)?

---

## Could not verify / flagged

- **Raw body in Nitro 3 beta:** that `request.text()` in a TanStack Start server route returns the exact bytes Stripe signed. The
  pattern matches Stripe's Web-`Request` example, but it was not run here. It is the acceptance test of task 3.
- **Mexican KYC field list** for a S.A. de C.V. (RFC, CURP of representative, documents). Stripe's verification-requirements page
  is an interactive tool; check in the Dashboard.
- **Facturapi Stripe app:** listing exists, contents not readable. No CFDI app was evaluated.
- **SAT rules for factura global** (periodicity, fields): only CFF 29 / 29-A IV were read, not the RMF rules. The SAT criterion
  11/IVA/N was read in **Anexo 7 of RMF 2025**. The 2026 Anexo 7 was not checked.
- **Whether online sales count as "mediatas o indirectas"** (LFPC Art. 51) for the 5-day revocation (Art. 56): my reading, not a
  PROFECO statement.
- **NMX-COE-001-SCFI-2018** contents (not read).
- **`custom_text` character limit**, and whether Checkout hides OXXO automatically above MXN 10,000 under dynamic payment methods.
- **SPEI bank-transfer test flow** for MX in test mode.
- **Stripe's "Prohibited and Restricted Businesses — FAQs"** support page has no text on nutraceuticals. The assessment above rests
  on the list itself.

---

## Sources

**Stripe (docs, API reference, legal, pricing, support)**

- Online payments / integration choice: https://docs.stripe.com/payments/online-payments
- Checkout quickstart (hosted): https://docs.stripe.com/checkout/quickstart
- Create a Checkout Session (API): https://docs.stripe.com/api/checkout/sessions/create
- Checkout Session object (API): https://docs.stripe.com/api/checkout/sessions/object
- Fulfillment (hosted page): https://docs.stripe.com/checkout/fulfillment?payment-ui=stripe-hosted
- Webhooks: https://docs.stripe.com/webhooks
- Webhook signature errors / raw body: https://docs.stripe.com/webhooks/signature
- Idempotent requests: https://docs.stripe.com/api/idempotent_requests
- OXXO overview: https://docs.stripe.com/payments/oxxo
- OXXO with Checkout: https://docs.stripe.com/payments/oxxo/accept-a-payment?payment-ui=checkout
- Meses sin intereses: https://docs.stripe.com/payments/mx-installments
- MSI with Checkout + test cards: https://docs.stripe.com/payments/meses-sin-intereses/accept-a-payment?payment-ui=checkout
- Bank transfers: https://docs.stripe.com/payments/bank-transfers
- Payment method support matrix: https://docs.stripe.com/payments/payment-methods/payment-method-support
- Currencies and minimums: https://docs.stripe.com/currencies
- Shipping rates (hosted): https://docs.stripe.com/payments/during-payment/charge-shipping?payment-ui=stripe-hosted
- Stripe Tax supported countries: https://docs.stripe.com/tax/supported-countries
- Stripe Tax, Mexico/LATAM: https://docs.stripe.com/tax/supported-countries/latin-america-and-caribbean?tax-jurisdiction-latin-america=mexico
- Tax codes and tax behavior: https://docs.stripe.com/tax/products-prices-tax-codes-tax-behavior
- Tax ID collection in Checkout: https://docs.stripe.com/tax/checkout/tax-ids
- Receipts: https://docs.stripe.com/receipts
- Integration security guide (PCI, CSP, TLS): https://docs.stripe.com/security/guide
- PCI guide (SAQ A): https://stripe.com/guides/pci-compliance
- Account setup / activation: https://docs.stripe.com/get-started/account/activate
- Website requirements for activation: https://support.stripe.com/questions/business-website-for-account-activation-faq
- Industry groups at signup: https://support.stripe.com/questions/setting-an-industry-group-when-creating-a-stripe-account
- Prohibited and restricted businesses (Mexico, definitive Spanish + English translation): https://stripe.com/mx/legal/restricted-businesses
- Prohibited and restricted businesses FAQ: https://support.stripe.com/questions/prohibited-and-restricted-businesses-list-faqs
- Stripe fee CFDIs for Mexican accounts: https://support.stripe.com/questions/accessing-tax-invoices-on-stripe-fees-for-accounts-based-in-mexico
- Facturapi listing: https://marketplace.stripe.com/apps/facturapi
- Pricing, Mexico: https://stripe.com/mx/pricing and https://stripe.com/mx/pricing/local-payment-methods
- Global availability: https://stripe.com/global

**Stripe packages**

- stripe-node CHANGELOG (23.0.0, 2026-09-30): https://github.com/stripe/stripe-node/blob/master/CHANGELOG.md
- stripe-node README (webhook signing, raw body): https://github.com/stripe/stripe-node/blob/master/README.md
- stripe-node pinned API version: https://github.com/stripe/stripe-node/blob/master/src/apiVersion.ts
- stripe-node Web `Request` webhook example: https://github.com/stripe/stripe-node/blob/master/examples/webhook-signing/nextjs/app/api/webhooks/route.ts
- npm: https://registry.npmjs.org/stripe/latest, https://registry.npmjs.org/@stripe/stripe-js/latest, https://registry.npmjs.org/@stripe/react-stripe-js/latest

**TanStack Start**

- Server routes: https://tanstack.com/start/latest/docs/framework/react/guide/server-routes (source: https://github.com/TanStack/router/blob/main/docs/start/framework/react/guide/server-routes.md)
- Server functions: https://tanstack.com/start/latest/docs/framework/react/guide/server-functions (source: https://github.com/TanStack/router/blob/main/docs/start/framework/react/guide/server-functions.md)
- Environment variables: https://github.com/TanStack/router/blob/main/docs/start/framework/react/guide/environment-variables.md
- Installed package types (local): `node_modules/.pnpm/@tanstack+start-client-core@1.170.34/.../createServerFn.d.ts`, `createCsrfMiddleware.d.ts`;
  `@tanstack+start-server-core@1.169.39/.../createStartHandler.js`

**Mexican law**

- Ley Federal de Protección al Consumidor (última reforma DOF 12-12-2025), Arts. 7 Bis, 51–56, 76 Bis: https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf
- Código Fiscal de la Federación (última reforma DOF 09-04-2026), Arts. 29, 29-A: https://www.diputados.gob.mx/LeyesBiblio/pdf/CFF.pdf
- Ley del IVA (última reforma DOF 12-11-2021), Arts. 1o, 2o-A: https://www.diputados.gob.mx/LeyesBiblio/pdf/LIVA.pdf
- SAT, Anexo 7 RMF 2025 (DOF 03-01-2025), criterio 11/IVA/N: https://www.sat.gob.mx/minisitio/NormatividadRMFyRGCE/documentos2025/rmf/anexos/Anexo7_RMF2025_03012025.pdf
- COFEPRIS / advertising rules: see `docs/mexico-suplementos-publicidad.md` and its sources.
