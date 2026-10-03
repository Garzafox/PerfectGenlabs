#!/usr/bin/env python3
# PROTOTYPE copy-compliance checker for the round-3 homepage variants (throwaway).
# Based on research/mexico-suplementos-publicidad.md (LGS, RLGSMP, RCSPS 173-174, LFPC). NOT legal advice:
# it catches the wording that research marks as prohibited / high-risk and checks the required elements exist.
#
#   python3 revisar.py ../a.html            (path relative to prototype/round3 or absolute)
#
# How: serves prototype/ locally, renders the page in headless Chrome (JS executed, --dump-dom), then scans
# every piece of text in the DOM (visible text, alt, aria-label, title, placeholder, <script> strings too —
# copy injected by JS on interaction counts) for forbidden claims; checks the legal notices, precautions,
# price/IVA, free-shipping copy and contact data are present, and that every price has the notice nearby.
# Exit 0 = no errors. Warnings are gray-zone wording you must be able to justify.
import html.parser, http.server, json, os, re, socket, subprocess, sys, threading, unicodedata

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))       # prototype/
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if unicodedata.category(c) != "Mn")


# (regex on accent-stripped lowercase text, why) — research §2.2 and "Qué SÍ / qué NO"
ERRORS = [
    (r"\bfuerza\b|\bpotencia\b|\brendimiento\b|\bmas repeticiones\b", "fuerza/potencia/rendimiento = modificador del estado físico (RLGSMP 21, 9-IV)"),
    (r"\bmasa muscular\b|\bmuscul|\bmusculo|\bganar (masa|musculo)|\bvolumen celular", "músculo / masa muscular (RLGSMP 21; RCSPS 174 dato anatómico)"),
    (r"\brecupera", "recuperación como efecto (RLGSMP 6-I; RCSPS 173)"),
    (r"\bhidratacion\b|\bhidrata(r|nte|do|da|ndo)?\b|\brehidrat", "hidratación = fenómeno fisiológico (RCSPS 174) — usa 'Electrolitos'"),
    (r"\barticulac|\btendon|\bligamento|\bhueso|\bpiel\b|\bcabello|\bcartilag", "partes del cuerpo / datos anatómicos (RCSPS 174)"),
    (r"\btonific|\bquema|\bgrasa corporal|\bperdida de grasa|\bbajar de peso|\bperder peso|\badelgaz|\bmoldea|\bfigura\b|\bdefinicion muscular|\bdefin(e|ir) tu", "modificar proporciones del cuerpo (COFEPRIS)"),
    (r"\bmetabolism|\bapetito|\bansiedad|\bestres\b|\bfatiga|\bcalambre|\blesion|\bresistencia\b|\bsistema (nervioso|inmune|inmunologico)", "fenómeno fisiológico / síntoma (RCSPS 174; RLGSMP 22-VII)"),
    (r"\benergi(a|zante|zar)\b|\bestimula|\bactiva tu\b|\bte activa", "energía / estimulante (RLGSMP 6-I, 21; GRRUPI)"),
    (r"\bfortalec|\bprevien|\bprevenir|\bprevencion|\bpreventiv|\bcura(r|tivo|tiva)?\b|\balivia|\bregenera|\brejuvenec|\bantiedad|\bterapeut", "preventivo / terapéutico (RLGSMP 22-VII; RCSPS 171, 173)"),
    (r"\bdietetic|\bsustituye (una )?comida|\bnutricion completa|\btodo lo que necesitas", "dietético / sustituye comida (RLGSMP 22-II, 27; RCSPS 174)"),
    (r"clinicamente|\bgarantiz|\bmilagro|\bla mejor\b|\bel mejor\b|#\s?1\b|\bnumero uno\b|\bsin efectos secundarios|\b100 ?% efectiv", "superlativo / no comprobable (RLGSMP 9; LFPC 32)"),
    (r"\btransforma tu|\bantes y despues|\bresultados (reales|garantizados|visibles)|\btu mejor version", "transformación / resultados (RLGSMP 9-IV, 22-V)"),
    (r"\bavalad|\brespaldad[oa]s? por|\brecomendad[oa]s? por (nutriolog|doctor|medic|expert|profesional)|\baprobado por cofepris", "aval profesional / COFEPRIS (LFPC 32 ¶4; LGS 304)"),
    (r"precio por whatsapp|\bpide (tu )?precio", "precio oculto (LFPC 7 Bis): muestra el precio total"),
]
WARNINGS = [
    (r"\bayud(a|ar|an)\b", "'ayuda' — palabra a evitar en relación al producto (guía de etiquetado); OK solo como UI ('¿Necesitas ayuda?')"),
    (r"\bpre-?entreno|\bpost-?entreno|\bpara (tu|el) entreno", "entreno como momento: solo como instrucción de uso, sin efecto"),
    (r"\bnutriolog|\bdoctor(es)?\b|\bmedic(o|a|os|as)\b", "profesionales: solo como dato del equipo con [Nombre] y Céd. Prof. [número], nunca como aval"),
    (r"\bdeportista|\batleta|\bque entrenan\b", "público objetivo: aceptable si no se liga a un resultado"),
    (r"\bobjetivo", "'objetivo' sugiere metas corporales; navega por producto/ingrediente/uso"),
    (r"\bsalud\b", "'salud' cerca del producto suena a beneficio; OK en 'profesional de la salud'"),
    (r"una a dos veces|\b1\s*[-–a]\s*2 veces|\bdos veces", "dosis 1–2×/día: NO para Colágeno (límites diarios, research §7)"),
    (r"\bgmp\b|good manufacturing", "GMP: solo si hay certificado (LGS 306-I)"),
    (r"\bpuro\b|\bpureza|\bpremium|\bnatural\b|\bcalidad\b", "afirmación de calidad/origen: debe ser comprobable (LGS 306-I)"),
    (r"\bcafeina", "cafeína: ningún producto actual la contiene"),
]
REQUIRED = [
    (r"este producto no es un medicamento", "leyenda 'ESTE PRODUCTO NO ES UN MEDICAMENTO' (LGS 216; COFEPRIS)"),
    (r"responsabilidad de quien lo recomienda y de quien lo usa", "leyenda de responsabilidad (RCSPS XVII.3.8)"),
    (r"no se deje al alcance de los ninos", "precaución 'No se deje al alcance de los niños'"),
    (r"contiene sodio", "precaución de sodio para Electrolitos (RLGSMP 7-III)"),
    (r"iva incluido", "precio total con IVA (LFPC 7 Bis)"),
    (r"envio gratis", "copy de envío gratis al comprar 2"),
    (r"porfirio diaz", "domicilio físico antes de la compra (LFPC 76 Bis-III)"),
    (r"81[\s-]?8012[\s-]?4362|8180124362", "teléfono (LFPC 76 Bis-III)"),
    (r"aviso de privacidad", "aviso de privacidad"),
]
RECOMMENDED = [(r"alimentate sanamente y haz ejercicio", "'Aliméntate sanamente y haz ejercicio' (LGS 307, GRRUPI)")]
PRICE = re.compile(r"\$\s?1[,\s]?000(\.00)?")
LEYENDA = "este producto no es un medicamento"


class Text(html.parser.HTMLParser):
    SKIP = {"style", "noscript", "template", "svg-defs"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.chunks, self.scripts, self.details = [], [], [], 0
        self.hrefs, self.n_details = [], 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.stack.append(tag)
        if tag == "details":
            self.n_details += 1
            if "open" not in a:
                self.details += 1
        if a.get("href"):
            self.hrefs.append(a["href"])
        for k in ("alt", "aria-label", "title", "placeholder", "content"):
            if a.get(k) and tag != "meta" or (tag == "meta" and k == "content" and a.get("name") in ("description",)):
                if a.get(k):
                    self.chunks.append((a[k], self.details > 0))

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


def serve():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=ROOT, **k)

        def log_message(self, *a):
            pass
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", port), H)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, port


def render(rel):
    httpd, port = serve()
    try:
        out = subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars",
                              "--window-size=1440,900", "--virtual-time-budget=8000", "--dump-dom",
                              f"http://127.0.0.1:{port}/{rel}"], capture_output=True, text=True, timeout=90)
        return out.stdout
    finally:
        httpd.shutdown()


def ctx(text, i, j, r=55):
    return ("…" + text[max(0, i - r):j + r].replace("\n", " ") + "…").strip()


def main():
    target = os.path.abspath(os.path.join(ROOT, "round3", sys.argv[1]) if not os.path.isabs(sys.argv[1]) else sys.argv[1])
    rel = os.path.relpath(target, ROOT).replace(os.sep, "/")
    dom = render(rel)
    if "<body" not in dom:
        print("✗ no se pudo renderizar la página"); sys.exit(2)
    p = Text(); p.feed(dom)
    visible = "\n".join(c for c, _ in p.chunks)
    hidden_only = "\n".join(c for c, h in p.chunks if h)
    scripts = "\n".join(p.scripts)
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
    if re.search(r"uñas", visible + scripts, re.I):
        errs.append("[texto] partes del cuerpo / datos anatómicos (RCSPS 174): 'uñas'")
    for rx, why in WARNINGS:
        grouped(rx, why, ((nv, visible, "texto"),), warns, tag=False)
    for rx, why in REQUIRED:
        if not re.search(rx, nv):
            errs.append(f"[falta] {why}")
    hrefs = " ".join(p.hrefs) + " " + scripts
    if not re.search(r"tel:\+528180124362", hrefs):
        errs.append("[falta] enlace de teléfono en formato tel:+528180124362 (pedido del dueño)")
    if re.search(r"tel:(?!\+52)", hrefs):
        errs.append("[teléfono] hay enlaces tel: sin +52 — usa tel:+528180124362")
    if re.search(r"5218180124362", hrefs):
        errs.append("[whatsapp] usa el número +52 8180124362 (wa.me/528180124362), no 521…")
    if p.n_details or re.search(r"accordion|acordeon", norm(scripts)):
        warns.append(f"[acordeón] el dueño no quiere acordeones ({p.n_details} <details>): muestra el contenido de otra forma")
    for rx, why in RECOMMENDED:
        if not re.search(rx, nv):
            warns.append(f"[recomendado, falta] {why}")
    # every price must have the leyenda close by, and the leyenda must not live only inside closed <details>
    prices = [m.start() for m in PRICE.finditer(visible)]
    leys = [m.start() for m in re.finditer(LEYENDA, nv)]
    if len(prices) < 4:
        errs.append(f"[falta] precio MXN $1,000 en los 4 productos (encontrados: {len(prices)})")
    far = [i for i in prices if not any(abs(i - l) <= 700 for l in leys)]
    for i in far:
        errs.append(f"[leyenda lejos] precio sin 'ESTE PRODUCTO NO ES UN MEDICAMENTO' a ≤700 caracteres: {ctx(visible, i, i + 8)}")
    if leys and norm(hidden_only).count(LEYENDA) == len(leys):
        errs.append("[leyenda oculta] la leyenda solo aparece dentro de <details> cerrados (research §3, 'no esconder')")
    print(f"\n=== {'OK' if not errs else 'ERRORES'} · {rel} · {len(errs)} errores · {len(warns)} avisos · "
          f"{len(prices)} precios · {len(leys)} leyendas ===")
    if errs:
        print("\nErrores (corregir):")
        for e in errs:
            print("  ✗", e)
    if warns:
        print("\nAvisos (justificar o cambiar):")
        for w in warns:
            print("  ·", w)
    outdir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "_reportes")
    os.makedirs(outdir, exist_ok=True)
    base = os.path.join(outdir, rel.replace("/", "_").rsplit(".", 1)[0])
    open(base + "-texto.txt", "w").write(visible)
    json.dump({"errores": errs, "avisos": warns, "precios": len(prices), "leyendas": len(leys)},
              open(base + "-cumplimiento.json", "w"), ensure_ascii=False, indent=1)
    print(f"\nTexto renderizado: {base}-texto.txt")
    sys.exit(1 if errs else 0)


if __name__ == "__main__":
    main()
