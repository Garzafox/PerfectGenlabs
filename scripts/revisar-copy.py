#!/usr/bin/env python3
# Copy-compliance checker for the site (ported from the prototype's round3/_cumplimiento/revisar.py).
# Based on docs/mexico-suplementos-publicidad.md (LGS, RLGSMP, RCSPS 173-174, LFPC). NOT legal advice: it catches the
# wording that research marks as prohibited / high-risk and checks that the required elements exist. The rules live in
# src/data/reglas-copy.json, which src/data/reglas-copy.test.ts also runs over the data in `pnpm test`; prices, shipping
# and contact come from src/data/negocio.ts (imported with Node). CI runs this on every page of the sitemap that sells.
#
#   python3 scripts/revisar-copy.py [URL]          default URL: http://localhost:3000/
#   pnpm check:copy http://localhost:3200/          (any running dev or preview server)
#   CHROME=google-chrome pnpm check:copy …          (Chrome elsewhere than macOS's default path)
#
# How: renders the URL in headless Chrome (JS executed, --dump-dom) and scans every piece of text in the DOM (visible text,
# alt, aria-label, title, placeholder, meta description) for forbidden claims; checks the legal notices, precautions,
# price/IVA, free-shipping copy and contact data are present, and that every price has the leyenda nearby.
# Copy that only appears after an interaction (drawers, toast, cart lines) lives in the JavaScript, so the script also
# fetches the page's same-origin scripts (and the chunks they import) and scans their string literals for forbidden claims.
# Exit 0 = no errors, 1 = errors, 2 = the page could not be rendered. Warnings are gray-zone wording you must be able to justify.
import argparse, html.parser, json, os, pathlib, re, subprocess, sys, unicodedata, urllib.parse, urllib.request

CHROME = os.environ.get("CHROME", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))


def negocio():
    """Price, shipping and contact constants, imported from src/data/negocio.ts itself (Node strips its types), so the checker
    can't drift from the source of truth (values are owner placeholders)."""
    nombres = ("PRECIO", "ENVIO_GRATIS_DESDE", "TELEFONO", "TEL_HREF", "WHATSAPP")
    archivo = pathlib.Path(ROOT, "src", "data", "negocio.ts").as_uri()
    js = (f"const m = await import({json.dumps(archivo)});"
          f"console.log(JSON.stringify(Object.fromEntries({json.dumps(nombres)}.map((k) => [k, m[k]]))))")
    try:
        out = subprocess.run(["node", "--input-type=module", "-e", js], capture_output=True, text=True, timeout=60, check=True)
        datos = json.loads(out.stdout)
    except (OSError, subprocess.SubprocessError, ValueError) as e:
        sys.exit(f"✗ no pude leer src/data/negocio.ts con node (se necesita Node ≥ 22.18): {e}")
    falta = [k for k in nombres if datos.get(k) is None]
    if falta:
        sys.exit(f"✗ no encontré {', '.join(falta)} en src/data/negocio.ts")
    return datos


NEGOCIO = negocio()
PRECIO, GRATIS_DESDE = NEGOCIO["PRECIO"], NEGOCIO["ENVIO_GRATIS_DESDE"]
TEL_DIGITS = re.sub(r"\D", "", NEGOCIO["TELEFONO"])            # 8180124362
TEL_HREF = NEGOCIO["TEL_HREF"]                                 # tel:+528180124362
WA_DIGITS = re.sub(r"\D", "", NEGOCIO["WHATSAPP"])             # 528180124362
PRECIO_TXT = f"${PRECIO:,}"                                     # $1,000


def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if unicodedata.category(c) != "Mn")


# The rules, shared with src/data/reglas-copy.test.ts: (regex on accent-stripped lowercase text, why) — research §2.2 and
# "Qué SÍ / qué NO". The required elements that depend on negocio.ts are added here.
REGLAS = json.load(open(os.path.join(ROOT, "src", "data", "reglas-copy.json"), encoding="utf-8"))
par = lambda xs: [(r["rx"], r["por"]) for r in xs]
ERRORS, WARNINGS, RECOMMENDED = par(REGLAS["errores"]), par(REGLAS["avisos"]), par(REGLAS["recomendados"])
RAW_ERRORS = par(REGLAS["errores_sin_normalizar"])
REQUIRED = par(REGLAS["requeridos"]) + [
    (rf"envio gratis al comprar {GRATIS_DESDE} productos", f"copy 'Envío gratis al comprar {GRATIS_DESDE} productos'"),
    (r"[\s-]?".join((TEL_DIGITS[:2], TEL_DIGITS[2:6], TEL_DIGITS[6:])), f"teléfono {NEGOCIO['TELEFONO']} (LFPC 76 Bis-III)"),
]
# "$1,000", "$ 1000", "$1 000.00": the price with any thousands separator
PRICE = re.compile(r"\$\s?" + r"[,\s]?".join(re.escape(g) for g in f"{PRECIO:,}".split(",")) + r"(\.00)?\b")
LEYENDA = REGLAS["leyenda"]


class Text(html.parser.HTMLParser):
    SKIP = {"style", "noscript", "template", "svg-defs"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.chunks, self.scripts, self.details = [], [], [], 0
        self.hrefs, self.n_details, self.srcs = [], 0, []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.stack.append(tag)
        if tag == "details":
            self.n_details += 1
            if "open" not in a:
                self.details += 1
        if a.get("href"):
            self.hrefs.append(a["href"])
        if tag == "script" and a.get("src"):
            self.srcs.append(a["src"])
        if tag == "link" and a.get("rel") == "modulepreload" and a.get("href"):
            self.srcs.append(a["href"])
        for k in ("alt", "aria-label", "title", "placeholder", "content"):
            if a.get(k) and tag != "meta" or (tag == "meta" and k == "content" and a.get("name") in ("description",)):
                if a.get(k):
                    self.chunks.append((a[k], self.details > 0))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)

    def handle_endtag(self, tag):
        if tag == "details" and self.details:
            self.details -= 1
        while self.stack:
            if self.stack.pop() == tag:
                break

    def handle_data(self, data):
        cur = self.stack[-1] if self.stack else ""
        if cur == "script":
            self.scripts.append(data)
        elif cur not in self.SKIP and data.strip():
            self.chunks.append((data, self.details > 0))


def render(url, width):
    # Chrome refuses to run as root with its sandbox on (containers)
    sandbox = ["--no-sandbox"] if hasattr(os, "geteuid") and os.geteuid() == 0 else []
    out = subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars", *sandbox,
                          f"--window-size={width},900", "--virtual-time-budget=8000", "--dump-dom", url],
                         capture_output=True, text=True, timeout=90)
    return out.stdout


# string literals (single, double, template) holding at least two words: where JS keeps its user-facing copy
LITERAL = re.compile(r'"((?:[^"\\\n]|\\.){3,})"|\'((?:[^\'\\\n]|\\.){3,})\'|`((?:[^`\\]|\\.){3,})`')
# static / dynamic imports, plus the chunk lists Vite keeps as plain strings ("assets/x-123.js")
IMPORT = re.compile(r"""(?:(?:import|from)\s*\(?\s*)?["']((?:\.{0,2}/)?[^"'\s()]+\.(?:m?js|tsx?|jsx)(?:\?[^"']*)?)["']""")
DEV_SKIP = re.compile(r"/@vite/|/@react-refresh|\.vite/deps|/@id/__x00__")


def script_copy(url, srcs, limit=400):
    """Fetch same-origin scripts (and the chunks they import), return their multi-word string literals."""
    origin = urllib.parse.urlsplit(url)[:2]
    seen, queue, texts = set(), [urllib.parse.urljoin(url, s) for s in srcs], []
    while queue and len(seen) < limit:
        u = queue.pop()
        if u in seen or urllib.parse.urlsplit(u)[:2] != origin or DEV_SKIP.search(u):
            continue
        seen.add(u)
        try:
            body = urllib.request.urlopen(u, timeout=20).read().decode("utf-8", "replace")
        except Exception:
            continue
        for m in LITERAL.finditer(body):
            s = next(g for g in m.groups() if g is not None)
            if re.search(r"[A-Za-zÁÉÍÓÚÑáéíóúñ]{2,}\s+[A-Za-zÁÉÍÓÚÑáéíóúñ]{2,}", s):
                texts.append(re.sub(r"\\u([0-9a-fA-F]{4})", lambda e: chr(int(e.group(1), 16)), s))
        queue += [urllib.parse.urljoin(u, m.group(1)) for m in IMPORT.finditer(body)]
    return "\n".join(texts), len(seen)


def ctx(text, i, j, r=55):
    return ("…" + text[max(0, i - r):j + r].replace("\n", " ") + "…").strip()


def main():
    ap = argparse.ArgumentParser(description="Revisa el copy de una página contra las reglas de publicidad de suplementos.")
    ap.add_argument("url", nargs="?", default="http://localhost:3000/")
    ap.add_argument("--ancho", type=int, default=1440, help="ancho de la ventana (px)")
    ap.add_argument("--reportes", default=os.path.join(ROOT, ".cumplimiento"), help="carpeta para el texto y el JSON")
    ap.add_argument("--sin-js", action="store_true", help="no revisar el texto dentro de los scripts")
    a = ap.parse_args()

    dom = render(a.url, a.ancho)
    if "<body" not in dom:
        print(f"✗ no se pudo renderizar {a.url} (¿está corriendo el servidor?)")
        sys.exit(2)
    p = Text()
    p.feed(dom)
    visible = "\n".join(c for c, _ in p.chunks)
    hidden_only = "\n".join(c for c, h in p.chunks if h)
    js, n_js = ("", 0) if a.sin_js else script_copy(a.url, p.srcs)
    scripts = "\n".join(p.scripts) + "\n" + js
    nv, ns = norm(visible), norm(scripts)
    errs, warns = [], []

    def grouped(rx, why, pairs, out, tag=True):
        for src, t, label in pairs:
            hits = list(re.finditer(rx, src))
            if not hits:
                continue
            words = sorted({src[m.start():m.end()] for m in hits})
            ex = []
            for m in hits:
                c = ctx(t, m.start(), m.end(), 40)
                if c not in ex:
                    ex.append(c)
                if len(ex) == 3:
                    break
            head = (f"[{label}] " if tag else "") + f"{why} — {len(hits)}× ({', '.join(words)})"
            out.append(head + "".join(f"\n        {e}" for e in ex))

    for rx, why in ERRORS:
        grouped(rx, why, ((nv, visible, "texto"), (ns, scripts, "script")), errs)
    for rx, why in RAW_ERRORS:
        if re.search(rx, visible + scripts, re.I):
            errs.append(f"[texto] {why}")
    for rx, why in WARNINGS:
        grouped(rx, why, ((nv, visible, "texto"),), warns, tag=False)
    for rx, why in REQUIRED:
        if not re.search(rx, nv):
            errs.append(f"[falta] {why}")
    hrefs = " ".join(p.hrefs) + " " + scripts
    if TEL_HREF not in hrefs:
        errs.append(f"[falta] enlace de teléfono en formato {TEL_HREF} (pedido del dueño)")
    if re.search(r"tel:(?=[\s\d(+])(?!\+52)", hrefs):  # a tel: link with a number that isn't +52 (bare "tel:" is library code)
        errs.append(f"[teléfono] hay enlaces tel: sin +52 — usa {TEL_HREF}")
    if "521" + TEL_DIGITS in hrefs:
        errs.append(f"[whatsapp] usa el número +52 {TEL_DIGITS} (wa.me/{WA_DIGITS}), no 521…")
    if p.n_details or re.search(r"accordion|acordeon", norm(scripts)):
        warns.append(f"[acordeón] el dueño no quiere acordeones ({p.n_details} <details>): muestra el contenido de otra forma")
    for rx, why in RECOMMENDED:
        if not re.search(rx, nv):
            warns.append(f"[recomendado, falta] {why}")
    # every price must have the leyenda close by, and the leyenda must not live only inside closed <details>
    prices = [m.start() for m in PRICE.finditer(visible)]
    leys = [m.start() for m in re.finditer(LEYENDA, nv)]
    if len(prices) < 4:
        errs.append(f"[falta] precio MXN {PRECIO_TXT} en los 4 productos (encontrados: {len(prices)})")
    far = [i for i in prices if not any(abs(i - l) <= 700 for l in leys)]
    for i in far:
        errs.append(f"[leyenda lejos] precio sin 'ESTE PRODUCTO NO ES UN MEDICAMENTO' a ≤700 caracteres: {ctx(visible, i, i + 8)}")
    if leys and norm(hidden_only).count(LEYENDA) == len(leys):
        errs.append("[leyenda oculta] la leyenda solo aparece dentro de <details> cerrados (research §3, 'no esconder')")
    print(f"\n=== {'OK' if not errs else 'ERRORES'} · {a.url} · {len(errs)} errores · {len(warns)} avisos · "
          f"{len(prices)} precios · {len(leys)} leyendas · {n_js} scripts revisados ===")
    if errs:
        print("\nErrores (corregir):")
        for e in errs:
            print("  ✗", e)
    if warns:
        print("\nAvisos (justificar o cambiar):")
        for w in warns:
            print("  ·", w)
    os.makedirs(a.reportes, exist_ok=True)
    slug = re.sub(r"[^a-z0-9]+", "_", urllib.parse.urlsplit(a.url).netloc + urllib.parse.urlsplit(a.url).path).strip("_") or "pagina"
    base = os.path.join(a.reportes, slug)
    with open(base + "-texto.txt", "w") as f:
        f.write(visible)
    with open(base + "-cumplimiento.json", "w") as f:
        json.dump({"url": a.url, "errores": errs, "avisos": warns, "precios": len(prices), "leyendas": len(leys)}, f, ensure_ascii=False, indent=1)
    print(f"\nTexto renderizado: {os.path.relpath(base, ROOT)}-texto.txt")
    sys.exit(1 if errs else 0)


if __name__ == "__main__":
    main()
