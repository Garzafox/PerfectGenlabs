# Product label, ingredients, FAQ (`apps/web`)

## Sub-features

- Label drawer for each product ("Ver etiqueta").
- Ingredient tiles with a product filter.
- Preparation guide and FAQ.

## How to get to it (user POV)

Scroll the home page, or use the nav links "Etiqueta", "Ingredientes", "Cómo prepararlo" and "Preguntas y contacto".

## Driving it with patchright

No flow script exists yet. Handles: buttons `Ver etiqueta completa de <product>`, list `Filtrar ingredientes por producto`, radio group `Elige el producto`, region `Información nutrimental de <product>`.

## Gotchas

- `pnpm --filter @perfect-genlabs/web run check:copy` checks the copy rules. It needs `python3`.
