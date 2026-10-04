"""The link-preview image (og:image, src/lib/seo.ts): the four tubs side by side on the site's board colour, 1200x630 JPEG.

WhatsApp, Facebook and X crop or reject WebP and AVIF unevenly, so this one image is a JPEG. Rebuild it when a card render
in public/botes/tarjeta/ changes:

    python3 scripts/imagen-compartir.py
"""

from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
TARJETAS = RAIZ / "public/botes/tarjeta"
SALIDA = RAIZ / "public/brand/compartir.jpg"

ANCHO, ALTO = 1200, 630
FONDO = (10, 10, 9)  # --board in src/styles/tokens.css
ORDEN = ["creatina", "electrolitos", "colageno", "colageno-berry"]  # catalogue order, src/data/productos.ts
MARGEN = 48  # px of board around the row
TRASLAPE = 0.06  # share of a tub's width that tucks behind the next


def main() -> None:
    lienzo = Image.new("RGB", (ANCHO, ALTO), FONDO)
    # the renders carry transparent margins: crop to the tub so the row is evenly spaced
    botes = [im.crop(im.getbbox()) for im in (Image.open(TARJETAS / f"{id_}.webp").convert("RGBA") for id_ in ORDEN)]

    # the largest scale at which the overlapped row fits inside the margins
    fila = sum(b.width for b in botes) - TRASLAPE * sum(b.width for b in botes[:-1])
    escala = min((ANCHO - 2 * MARGEN) / fila, (ALTO - 2 * MARGEN) / max(b.height for b in botes))
    botes = [b.resize((round(b.width * escala), round(b.height * escala)), Image.LANCZOS) for b in botes]

    x = (ANCHO - round(fila * escala)) // 2
    for b in botes:
        lienzo.paste(b, (x, (ALTO - b.height) // 2), b)
        x += round(b.width * (1 - TRASLAPE))

    lienzo.save(SALIDA, "JPEG", quality=85, optimize=True, progressive=True)
    print(f"{SALIDA.relative_to(RAIZ)}: {SALIDA.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
