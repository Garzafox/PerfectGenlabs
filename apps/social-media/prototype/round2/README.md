# Round 2: five screens in three styles

This prototype is throwaway. Do not copy its code into the portal.

## Pages

Each screen exists in styles A, B and C. The file name is `<screen>-<style>.html`.

| Screen | Files | Content |
|---|---|---|
| Inicio | `inicio-a.html`, `inicio-b.html`, `inicio-c.html` | Queue "Te necesita ahora", Step funnel with the bottleneck, today's schedule, trends, cost, Persona cards. |
| Contenido | `contenido-a.html` and `-b`, `-c` | Filters, and three views: board, table, week. |
| Estudio | `estudio-a.html` and `-b`, `-c` | Image editor: canvas, tools, prompt, references, Version history, generation queue. |
| Revisión | `revision-a.html` and `-b`, `-c` | One Post: carousel, caption with AI diffs, Checks, Brand, Approval, Run history. |
| Componentes | `componentes-a.html` and `-b`, `-c` | Component sheet with buttons, forms, navigation, tables, overlays, states, media and charts. |

Use the bar at the top of each page to change the screen or the style.

## Styles

| Style | Look |
|---|---|
| A, Sitio | Label yellow `#FCEF00` on near-black. Big Shoulders Display, Sofia Sans and PGL Tina. Foil and leopard frames, hard offset shadows, hazard stripes on the bottleneck and on running jobs. |
| B, Apple | System font. Glass bars over a soft wallpaper, layered shadows, large radii, iOS colours. Light and dark follow the device. |
| C, HUD | Pure black. Orbitron and Chakra Petch. Numbered sections, cut corners, hatched surfaces, orange glow, scan sweep on running jobs. |

## Layouts

- Desktop (wider than 1100 px): sidebar.
- Tablet (761 to 1100 px): icon rail.
- Phone (760 px and narrower): bottom tab bar and a "Más" sheet. In Estudio the canvas is on top and the panels are tabs. In Contenido the board shows one Step at a time, and tables become stacked cards.

## Run it

1. Run `pnpm --filter @perfect-genlabs/social-media prototype` from the repo root.
2. Open http://localhost:4322/round2/inicio-a.html.

## Change it

1. Edit the page modules in `src/` (markup and content, shared by all styles).
2. Edit `base.css` for structure and layout, or `a.css`, `b.css`, `c.css` for the style.
3. Run `./build.sh` to write the 15 pages again. It needs Node.

## Photo credits

The photos are from Unsplash (free licence). They are in `assets/photos/`. The URL pattern is `https://images.unsplash.com/photo-<id>?w=800&q=72&fm=jpg`.
I could not read the photographer names. Unsplash blocks automated access to its pages and API. Find each name on unsplash.com before you share the prototype outside the team.

| File | Photo id |
|---|---|
| `ana-1.jpg` | 1494790108377-be9c29b29330 |
| `ana-2.jpg` | 1524504388940-b1c1722653e1 |
| `ana-3.jpg` | 1544005313-94ddf0286df2 |
| `ana-4.jpg` | 1488426862026-3ee34a7d66df |
| `val-1.jpg` | 1529626455594-4ff0802cfb7e |
| `val-2.jpg` | 1438761681033-6461ffad8d80 |
| `val-3.jpg` | 1517841905240-472988babdf9 |
| `leo-1.jpg` | 1507003211169-0a1dd7228f2d |
| `leo-2.jpg` | 1500648767791-00dcc994a43e |
| `leo-3.jpg` | 1506794778202-cad84cf45f1d |
| `fit.jpg` | 1517836357463-d25dfeac3438 |
| `yoga.jpg` | 1518611012118-696072aa579a |
| `food-1.jpg` | 1546069901-ba9599a7e63c |
| `food-2.jpg` | 1490645935967-10de6ba17061 |
| `skin.jpg` | 1556228720-195a672e8a03 |
| `shoe.jpg` | 1542291026-7eec264c27ff |

The photos show real people. The prototype uses them as stand-ins for AI Personas. "Ana Robles" uses four photos of similar look, but they are not the same person.
Fonts for style A are copies from `apps/web`. Style C loads fonts from Google Fonts. All names, numbers and trends are fake.
