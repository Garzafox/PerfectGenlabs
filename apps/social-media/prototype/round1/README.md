# Style prototype for the portal

This prototype is throwaway. Its only purpose is to help you choose a style direction for the portal. Do not copy its code
into the portal.

The prototype shows one dashboard in three styles. All three styles show the same content:

- The pipeline board, with Posts in six stages.
- Today's schedule for each Channel.
- A trend panel.
- One Persona card.

## Variants

| File | Style | Look |
|---|---|---|
| [`a.html`](a.html) | Website | Label yellow `#FCEF00` on near-black boards, condensed uppercase type, leopard spots on blue foil as frames. The tokens and fonts come from `apps/web`. |
| [`b.html`](b.html) | Apple | System font, grouped backgrounds, translucent sidebar and tab bar, iOS system colours. The page follows the light or dark setting of the device. |
| [`c.html`](c.html) | Omnira | Pure black, Orbitron and Chakra Petch fonts, uppercase HUD labels, numbered sections, orange accent with glow, cut corners and hatched surfaces. |

Each variant has three layouts:

- **Desktop** (1200px and wider): a sidebar, and a board with six columns.
- **Tablet** (768px to 1199px): an icon rail. The board scrolls horizontally. The panels are in two columns.
- **Phone** (narrower than 768px): a bottom tab bar. A stage selector shows one board column at a time. The panels are in one column.

## Run it

1. Run `pnpm --filter @perfect-genlabs/social-media prototype` from the repo root.
2. Open http://localhost:4322/round1/a.html.
3. Change the window width to see the tablet and phone layouts.

## Change it

The three pages use the same markup.

1. Edit [`dashboard.template.html`](dashboard.template.html).
2. Run `./build.sh`. It writes `a.html`, `b.html` and `c.html` again.

[`base.css`](base.css) holds the shared layout and the breakpoints. `a.css`, `b.css` and `c.css` hold the tokens and the skin of each variant.

## Sources

- Variant A: `apps/web/src/styles/tokens.css`. The fonts and leopard images in `assets/` are copies from `apps/web/public/`.
- Variant C: the computed styles of https://omnira.framer.website/, read on 2026-11-07. The prototype uses the style direction only. It does not use text, images or logos from that site. The fonts load from Google Fonts.
- All names, numbers and trends are fake.
