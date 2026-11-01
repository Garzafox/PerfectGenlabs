"""Build the unwrapped label artwork: etiquetas/<id>.svg (font embedded) + a rim-only SVG for the mask.
   python etiquetas.py [ids...]          (then: node rasterizar.cjs  -> the PNGs)
Inputs (all in this folder): trazos/<id>.json (trazar.py), ajuste.json + ajuste_logo.json (ajustar.py), logo.json
(logo.py), diseno.py (panels), the photo strips in ../referencias (accent letter positions) and the text of
prototype/_content/productos-2026.md (typed in below, with the legal exceptions of BRIEF-BOTES §0).
Coordinates: 4096 x 1144 label px, front centre at x = 2048 (u = .5)."""
import os, sys, json, base64, re, numpy as np
from PIL import Image
from scipy import ndimage as ndi
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import uharfbuzz as hb
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from diseno import W, H, YELLOW, INK, RIM, PANELS, IDS

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
TINA_WOFF2 = os.path.join(ROOT, 'assets', 'fonts', 'tina.woff2')
TINA_TTF = os.path.join(ROOT, 'assets', 'fonts', 'tina.ttf')
ARIAL_B = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'
ARIAL = '/System/Library/Fonts/Supplemental/Arial.ttf'
OUT = os.path.join(HERE, '..', 'etiquetas')
WHITE = '#FFFFFF'
PANEL_FILL = 'rgba(66,68,74,0.72)'      # translucent grey panel (photo: ~0.53 x yellow luminance over yellow)
RED = '#D3303F'


# ---------------------------------------------------------------- outline fonts (sans text is drawn as paths)
class Font:
    def __init__(self, path):
        self.tt = TTFont(path); self.gs = self.tt.getGlyphSet(); self.upm = self.tt['head'].unitsPerEm
        self.order = self.tt.getGlyphOrder()
        self.hb = hb.Font(hb.Face(hb.Blob.from_file_path(path)))
        self.cache = {}

    def shape(self, text):
        if not text: return []
        buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
        hb.shape(self.hb, buf, {'kern': True, 'liga': False})
        return [(self.order[i.codepoint], p.x_advance, p.x_offset) for i, p in zip(buf.glyph_infos, buf.glyph_positions)]

    def width(self, text, size, track=0.0):
        g = self.shape(text)
        return sum(a for _, a, _ in g) * size / self.upm + track * size * max(len(g) - 1, 0)

    def path(self, text, size, x, y, sx=1.0, anchor='start', track=0.0):
        k = size / self.upm
        w = self.width(text, size, track) * sx
        if anchor == 'middle': x -= w / 2
        elif anchor == 'end': x -= w
        if not text: return ''
        pen = SVGPathPen(self.gs, ntos=lambda v: f'{v:.1f}')
        cx = 0.0
        for name, adv, xo in self.shape(text):
            tp = TransformPen(pen, (k * sx, 0, 0, -k, x + (cx + xo) * k * sx, y))
            self.gs[name].draw(tp)
            cx += adv + track * self.upm
        return pen.getCommands()


AB, AR = Font(ARIAL_B), Font(ARIAL)


def P(d, fill=WHITE, extra=''):
    return f'<path fill="{fill}" d="{d}"{extra}/>' if d else ''


def PT(d, fill):
    """traced (potrace) layers: contours alternate outer/hole, so even-odd is the safe fill rule"""
    return f'<path fill="{fill}" fill-rule="evenodd" d="{d}"/>' if d else ''


def justify(font, words, size, x, y, width, sx=1.0):
    """one justified line (word spacing stretched)"""
    ws = [font.width(w, size) * sx for w in words]
    gap = (width - sum(ws)) / max(len(words) - 1, 1)
    out, cx = [], x
    for w, ww in zip(words, ws):
        out.append(font.path(w, size, cx, y, sx)); cx += ww + gap
    return ''.join(out)


def wrap(font, text, size, width, sx=1.0):
    lines, cur = [], []
    for w in text.split():
        t = ' '.join(cur + [w])
        if cur and font.width(t, size) * sx > width:
            lines.append(cur); cur = [w]
        else:
            cur.append(w)
    if cur: lines.append(cur)
    return lines


def para(font, text, size, x, y, width, lead, sx=1.0, just=True):
    """justified paragraph (last line ragged); returns (d, y_after)"""
    out = []
    lines = wrap(font, text, size, width, sx)
    for i, l in enumerate(lines):
        if just and i < len(lines) - 1 and len(l) > 1:
            out.append(justify(font, l, size, x, y, width, sx))
        else:
            out.append(font.path(' '.join(l), size, x, y, sx))
        y += lead
    return ''.join(out), y


# ---------------------------------------------------------------- label text (productos-2026.md)
SERV = {'creatina': ('5 g', '60'), 'electrolitos': ('8 g', '50'), 'colageno': ('6,7 g', '30'), 'colageno-berry': ('10 g', '30')}
MACRO = {   # name, per porción, per 100 g  (decimal comma, as printed)
    'creatina': [('Contenido energético', '83,68 kJ/20,00 Kcal', '1673,60 kJ/400,00 Kcal'), ('Proteínas', '5,00 g', '100,00 g'),
                 ('Grasas (Lípidos)', '0,00 g', '0,00 g'), ('Carbohidratos', '0,00 g', '0,00 g'), ('(Hidratos de carbono)', '', ''),
                 ('Sodio', '0,00 mg', '0,00 mg')],
    'electrolitos': [('Contenido energético', '51,88 kJ/12,40 Kcal', '648,52 kJ/155,00 Kcal'), ('Proteínas', '0,00 g', '0,00 g'),
                     ('Grasas (Lípidos)', '0,00 g', '0,00 g'), ('Carbohidratos', '3,10 g', '38,75 g'), ('(Hidratos de carbono)', '', '')],
    'colageno': [('Contenido energético', '75,31 kJ/18,00 Kcal', '1124,41 kJ/268,74 Kcal'), ('Proteínas', '4,50 g', '67,19 g'),
                 ('Grasas (Lípidos)', '0,00 g', '0,00 g'), ('Carbohidratos (Hidratos de carbono)', '0,00 g', '0,00 g'), ('Sodio', '0,00 mg', '0,00 mg')],
    'colageno-berry': [('Contenido energético', '95,40 kJ/22,80 Kcal', '953,95 kJ/228,00 Kcal'), ('Proteínas', '4,50 g', '45,00 g'),
                       ('Grasas (Lípidos)', '0,00 g', '0,00 g'), ('Carbohidratos (Hidratos de carbono)', '1,20 g', '12,00 g'),
                       ('Sodio', '10,55 mg', '105,50 mg')],
}
_MICRO_COL = [('Colágeno Hidrolizado', '5 g'), ('L-Lisina', '1 g'), ('Vitamina C (Ácido Ascórbico)', '300 mg'), ('Vitamina E (Tocoferol)', '50 mg'),
              ('Magnesio', '15 mg'), ('Zinc', '15 mg'), ('Manganeso', '2 mg'), ('Vitamina A (Retinol)', '1 000 µg'), ('Biotina', '300 µg'),
              ('Vitamina D3 (Colecalciferol)', '10 µg')]
MICRO = {
    'creatina': [('Creatina Monohidratada', '', ''), ('(Micronizada)', '5,00 g', '100 g')],
    # BRIEF-BOTES §0: the printed per-100 g column has a mg/g typo here -> print "—"
    'electrolitos': [('Sodio', '800 mg', '—'), ('Taurina', '500 mg', '—'), ('Potasio (Cloruro de Potasio)', '200 mg', '—'),
                     ('Magnesio (Citrato de Magnesio)', '60 mg', '—')],
    'colageno': [(a, b, c) for (a, b), c in zip(_MICRO_COL, ['77,4 g', '14,9 g', '4,5 g', '746,5 mg', '224 mg', '224 mg', '29,9 mg', '14,9 mg', '4,5 mg', '149,3 µg'])],
    'colageno-berry': [(a, b, c) for (a, b), c in zip(_MICRO_COL, ['50 g', '10 g', '3 g', '500 mg', '150 mg', '150 mg', '20 mg', '10 mg', '3 mg', '100 µg'])],
}
INGRED = {
    'creatina': 'Creatina Monohidratada (Micronizada).',
    'electrolitos': 'Cloruro de Sodio, Taurina, Citrato de Magnesio, Cloruro de Potasio, Maltodextrina, Saborizante Natural y Saborizante '
                    'Artificial, Ácido Cítrico, Ácido Málico, Dióxido de Silicio, Sucralosa 210mg/100g y Stevia 80mg/100g.',
    'colageno': 'Colágeno Hidrolizado Bovino (Tipo 1), L-Lisina, Ácido Ascórbico, Citrato de Magnesio, Acetato de Tocoferol, Citrato de Zinc, '
                'Gluconato de Manganeso, Acetato de Retinol, Biotina, Colecalciferol y Lecitina de Soya.',
    'colageno-berry': 'Colágeno Hidrolizado Bovino (Tipo 1), L-Lisina, Ácido Ascórbico, Citrato de Magnesio, Acetato de Tocoferol, Citrato de Zinc, '
                      'Gluconato de Manganeso, Acetato de Retinol, Biotina, Colecalciferol, Saborizante Natural y Saborizante Artificial, '
                      'Maltodextrina, Ácido Cítrico, Ácido Málico, Goma Xantana, Lecitina de Soya, Dióxido de Silicio, Stevia 180mg/100g, '
                      'Sucralosa 180mg/100g y Colorante (Rojo 6, Rojo 5 y Amarillo 5).',
}
# BRIEF-BOTES §0: on both Colágeno labels the daily-frequency sentence is dropped
INSTR_LINES = {
    'creatina': ['Mezclar un scoop (5 g) en 236ml (8 oz) de agua', 'fría o bebida de su preferencia y agitar durante 30',
                 'segundos. Consumirse de una a dos veces por', 'día.'],
    'electrolitos': ['Mezclar un scoop (8 g) en 296ml (10 oz) de agua', 'fría o bebida de su preferencia y agitar durante 30',
                     'segundos. Consumirse de una a dos veces por', 'día.'],
    'colageno': ['Mezclar 1 Scoop (6.7 g) en 236 ml ( 8 - 10 oz) de', 'agua fría o bebida de preferencia y agitar durante',
                 '30 segundos.'],
    'colageno-berry': ['Mezclar 1 Scoop (10 g) en 236 ml ( 8 - 10 oz) de', 'agua fría o bebida de preferencia y agitar durante',
                       '30 segundos.'],
}
INSTR = {
    'creatina': 'Mezclar un scoop (5 g) en 236ml (8 oz) de agua fría o bebida de su preferencia y agitar durante 30 segundos. '
                'Consumirse de una a dos veces por día.',
    'electrolitos': 'Mezclar un scoop (8 g) en 296ml (10 oz) de agua fría o bebida de su preferencia y agitar durante 30 segundos. '
                    'Consumirse de una a dos veces por día.',
    'colageno': 'Mezclar 1 Scoop (6.7 g) en 236 ml ( 8 - 10 oz) de agua fría o bebida de preferencia y agitar durante 30 segundos.',
    'colageno-berry': 'Mezclar 1 Scoop (10 g) en 236 ml ( 8 - 10 oz) de agua fría o bebida de preferencia y agitar durante 30 segundos.',
}
EAN = {'creatina': '768173896416', 'electrolitos': '768173896423', 'colageno': '749565250504', 'colageno-berry': '749565250511'}
TIPO = {'creatina': 'CREATINA', 'electrolitos': 'ELECTROLITOS', 'colageno': 'COLÁGENO HIDROLIZADO', 'colageno-berry': 'COLAGENO HIDROLIZADO'}
CONT = {'creatina': 'CONT. NET 300 g (0.66 lb)', 'electrolitos': 'CONT. NET 400 g (0.88 lb)', 'colageno': 'CONT. NET 201 g (0.44 lb)',
        'colageno-berry': 'CONT. NET 300 g (0.66 lb)'}


# ---------------------------------------------------------------- back panels
def rrect(x0, y0, x1, y1, r, fill):
    return f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" rx="{r}" fill="{fill}"/>'


def ean13(code12):
    L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
    G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111']
    R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100']
    PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']
    d = [int(c) for c in code12]
    chk = (10 - (sum(d[i] * (3 if i % 2 else 1) for i in range(12)) % 10)) % 10
    d.append(chk)
    bits = '101' + ''.join((L if p == 'L' else G)[x] for p, x in zip(PAR[d[0]], d[1:7])) + '01010' + ''.join(R[x] for x in d[7:]) + '101'
    return bits, ''.join(map(str, d))


def barcode(x0, y0, x1, y1, code12):
    bits, digits = ean13('0' + code12[:11])                 # UPC-A = EAN-13 with a leading 0
    digits = digits[1:]
    assert digits == code12, (digits, code12)
    out = [rrect(x0, y0, x1, y1, 12, WHITE)]
    bw = (x1 - x0 - 70) / len(bits)
    bx = x0 + 42
    guard = {0, 1, 2, 45, 46, 47, 48, 49, 92, 93, 94}
    d = []
    for i, b in enumerate(bits):
        if b == '1':
            yy = y1 - 40 if i in guard else y1 - 58
            d.append(f'M{bx + i * bw:.1f} {y0 + 18}h{bw:.2f}V{yy}h{-bw:.2f}Z')
    out.append(P(''.join(d), '#111'))
    fs = 30
    out.append(P(AR.path(digits[0], fs, x0 + 14, y1 - 14), '#111'))
    out.append(P(AR.path(digits[1:6], fs, bx + 24 * bw, y1 - 14, anchor='middle', track=.12), '#111'))
    out.append(P(AR.path(digits[6:11], fs, bx + 71 * bw, y1 - 14, anchor='middle', track=.12), '#111'))
    out.append(P(AR.path(digits[11], fs, x1 - 14, y1 - 14, anchor='end'), '#111'))
    return ''.join(out)


def gmp_seal(cx, cy, r):
    """'GOOD MANUFACTURING PRACTICE' ring seal with GMP CERTIFIED centre (white line art)"""
    out = [f'<g fill="none" stroke="{WHITE}"><circle cx="{cx}" cy="{cy}" r="{r}" stroke-width="5"/>'
           f'<circle cx="{cx}" cy="{cy}" r="{r * .62}" stroke-width="3"/></g>']
    # text on the ring, glyph by glyph
    def ring(text, a0, a1, rr, size, outward=True):
        d = []
        n = len(text)
        for i, ch in enumerate(text):
            if ch == ' ': continue
            a = a0 + (a1 - a0) * (i + .5) / n
            x, y = cx + rr * np.cos(a), cy + rr * np.sin(a)
            rot = np.degrees(a) + (90 if outward else -90)
            gp = AB.path(ch, size, 0, size * .36, anchor='middle')
            d.append(f'<path fill="{WHITE}" transform="translate({x:.1f} {y:.1f}) rotate({rot:.1f})" d="{gp}"/>')
        return ''.join(d)
    out.append(ring('GOOD MANUFACTURING', np.radians(-200), np.radians(20), r * .81, r * .2))
    out.append(ring('PRACTICE', np.radians(140), np.radians(40), r * .81, r * .2, outward=False))
    out.append(P(AB.path('GMP', r * .5, cx, cy + r * .1, anchor='middle', sx=.95)))
    out.append(f'<rect x="{cx - r * .45:.1f}" y="{cy + r * .17:.1f}" width="{r * .9:.1f}" height="{r * .22:.1f}" rx="3" fill="{WHITE}"/>')
    out.append(P(AB.path('CERTIFIED', r * .17, cx, cy + r * .34, anchor='middle'), '#3a3a3e'))
    return ''.join(out)


def recycle(cx, cy, s):
    """recycling symbol: three folded arrows chasing round a triangle, white"""
    out = [f'<g transform="translate({cx:.1f} {cy:.1f}) scale({s / 100:.4f})" fill="{WHITE}">']
    arm = 'M-30 22L-6 -20L4 -14L-14 18L6 18L6 28L-24 28Z M2 -32L22 -4L-2 -6Z'
    for k in range(3):
        out.append(f'<path transform="rotate({120 * k}) translate(0 -4)" d="{arm}"/>')
    out.append('</g>')
    return ''.join(out)


def trash(cx, cy, s):
    """'tidyman': person dropping litter in a bin, white"""
    return (f'<g transform="translate({cx} {cy}) scale({s / 100})" fill="{WHITE}">'
            f'<circle cx="22" cy="-46" r="9"/>'
            f'<path d="M12 -34h20l6 34h-6l-2 -16h-2v62h-8v-34h-2v34h-8v-62l-12 10l-4 -5z"/>'
            f'<path d="M-46 -8h46l-6 54h-34z" fill="none" stroke="{WHITE}" stroke-width="5"/>'
            f'<path d="M-50 -14h54v6h-54z"/><path d="M-32 6l8 22M-18 2l2 28" stroke="{WHITE}" stroke-width="4"/></g>')


def tabla_panel(pid, pan):
    x0, y0, x1, y1, _ = pan['tabla']
    k = (x1 - x0) / 942.0                                 # creatina panel width is the reference
    lx = x0 + 28 * k; rx = x1 - 25 * k
    c1 = x0 + 512 * k; c2 = x0 + 838 * k                  # number right edges (per porción / per 100 g)
    out = [];  d = []
    y = y0 + 40 * k
    d.append(AB.path('INFORMACIÓN NUTRIMENTAL', 42 * k, (x0 + x1) / 2, y, anchor='middle'))
    y += 33 * k; out.append(f'<rect x="{lx}" y="{y:.1f}" width="{rx - lx}" height="{2.2 * k:.1f}" fill="{WHITE}"/>')
    sz = 26 * k
    y += 35 * k; d.append(AB.path('Tamaño por porción', sz, lx, y)); d.append(AB.path(SERV[pid][0], sz, x0 + 380 * k, y))
    y += 30 * k; d.append(AB.path('Porciones por envase', sz, lx, y)); d.append(AB.path(SERV[pid][1], sz, x0 + 380 * k, y))
    y += 23 * k; out.append(f'<rect x="{lx}" y="{y:.1f}" width="{rx - lx}" height="{2.2 * k:.1f}" fill="{WHITE}"/>')
    y += 32 * k; d.append(AB.path('Por porción', sz, c1 - 10 * k, y, anchor='middle')); d.append(AB.path('Por 100 g', sz, c2 - 30 * k, y, anchor='middle'))
    y += 18 * k; out.append(f'<rect x="{lx}" y="{y:.1f}" width="{rx - lx}" height="{2.2 * k:.1f}" fill="{WHITE}"/>')
    micro = MICRO[pid]
    has_ing = 'ingred' not in pan
    # type sizes / line pitches per product, measured on referencias/<id>-tira.jpg (creatina panel = 942 px wide)
    SPEC = {'creatina': (26, 26, 26, 26), 'electrolitos': (25, 22, 25, 22), 'colageno': (25, 21, 17, 15.5), 'colageno-berry': (25, 21, 17, 15)}
    msz, mp, usz, up = (v * k for v in SPEC[pid])
    ing_sz = 21 * k; ing_lead = 22 * k
    ing_lines = wrap(AB, INGRED[pid], ing_sz, rx - lx) if has_ing else []
    y += 30 * k
    def row(name, a, b, s, yy):
        def num(v, edge):
            if not v: return
            if v == '—': d.append(AB.path('—', s, edge - 10 * k, yy, anchor='end')); return
            if '/' in v:                                       # energy row: whole string, right aligned past the edge
                d.append(AB.path(v, s, edge + 62 * k, yy, anchor='end')); return
            m = re.match(r'^([\d.,\s]+)\s*(.*)$', v)
            n_, u = (m.group(1).strip(), m.group(2)) if m else (v, '')
            d.append(AB.path(n_, s, edge - 22 * k, yy, anchor='end'))
            if u: d.append(AB.path(u, s, edge - 14 * k, yy))
        if name: d.append(AB.path(name, s, lx, yy))
        num(a, c1); num(b, c2)
    for name, a, b in MACRO[pid]:
        if name.startswith('Carbohidratos ('):
            d.append(AB.path('Carbohidratos', msz, lx, y)); d.append(AB.path('(Hidratos de carbono)', msz * .62, lx + AB.width('Carbohidratos ', msz), y))
            row('', a, b, msz, y)
        else:
            row(name, a, b, msz, y)
        y += mp
    y += -mp + 18 * k
    out.append(f'<rect x="{lx}" y="{y:.1f}" width="{rx - lx}" height="{5 * k:.1f}" fill="{WHITE}"/>')
    y += 5 * k + up + 10 * k
    for name, a, b in micro:
        row(name, a, b, usz, y); y += up
    y += -up + 20 * k
    out.append(f'<rect x="{lx}" y="{y:.1f}" width="{rx - lx}" height="{5 * k:.1f}" fill="{WHITE}"/>')
    if has_ing:
        y += 46 * k
        d.append(AB.path('INGREDIENTES:', 28 * k, lx, y))
        y += 27 * k
        dd, y = para(AB, INGRED[pid], ing_sz, lx, y, rx - lx, ing_lead, just=False); d.append(dd)
    out.append(P(''.join(d)))
    if 'ingred' in pan:
        a0, b0, a1, b1, _ = pan['ingred']
        dd = AB.path('INGREDIENTES:', 31 * k, a0 + 26 * k, b0 + 42 * k)
        ing_sz = 25 * k if len(INGRED[pid]) < 60 else 20 * k
        dp, _ = para(AB, INGRED[pid], ing_sz, a0 + 26 * k, b0 + 42 * k + 34 * k, a1 - a0 - 52 * k, ing_sz * 1.18, just=False)
        out.append(P(dd + dp))
    # lote panel
    a0, b0, a1, b1, _ = pan['lote']
    hh = b1 - b0
    out.append(P(AB.path('LOTE Y CADUCIDAD: VER EN EL ENVASE', 26 * k, a0 + 20 * k, b0 + 52 * k)))
    cy = b0 + 52 * k + (hh - 52 * k) * .52
    rr = min(70 * k, (hh - 70 * k) * .46)
    out.append(gmp_seal(a0 + 98 * k, cy, rr))
    out.append(recycle(a0 + 318 * k, cy + 6 * k, rr * 1.15))
    out.append(trash(a0 + 498 * k, cy + 4 * k, rr * 1.3))
    bx0 = a0 + 588 * k; bx1 = a1 - 58 * k
    out.append(barcode(bx0, b0 + 30 * k, bx1, min(b1 - 22 * k, b0 + 30 * k + 215 * k), EAN[pid]))
    return ''.join(out)


def instr_panel(pid, pan):
    x0, y0, x1, y1, _ = pan['instr']
    k = min((x1 - x0) / 805.0, (y1 - y0) / 770.0)        # creatina panel (805 x 761 px) is the reference
    lx = x0 + 78 * k; w = x1 - lx - 22 * k
    d = []; out = []
    y = y0 + 52 * k
    d.append(AB.path('INSTRUCCIONES DE USO:', 40 * k, lx, y))
    y += 28 * k; out.append(f'<rect x="{lx - 6 * k}" y="{y:.1f}" width="{w + 6 * k}" height="{2.2 * k:.1f}" fill="{WHITE}"/>')
    y += 40 * k
    ls = INSTR_LINES[pid]
    for i, l in enumerate(ls):
        d.append(justify(AB, l.split(), 28 * k, lx, y, w) if i < len(ls) - 1 else AB.path(l, 28 * k, lx, y)); y += 28 * k
    y += 44 * k + (28 * k if len(ls) == 3 else 0)
    d.append(justify(AB, 'ESTE PRODUCTO NO ES UN MEDICAMENTO.'.split(), 33 * k, lx, y, w)); y += 44 * k
    cons = (['EL CONSUMO DE ESTE PRODUCTO ES', 'RESPONSABILIDAD DE QUIEN LO RECO-', 'MIENDA Y DE QUIEN LO USA.'] if pid == 'electrolitos'
            else ['EL CONSUMO DE ESTE PRODUCTO ES', 'RESPONSABILIDAD DE QUIEN LO', 'RECOMIENDA Y DE QUIEN LO USA.'])
    for i, l in enumerate(cons):
        d.append(justify(AB, l.split(), 33 * k, lx, y, w) if i < 2 else AB.path(l, 33 * k, lx, y)); y += 30 * k
    y += 24 * k
    d.append(AR.path('NO SE DEJE AL ALCANCE DE LOS NIÑOS.', 29 * k, lx, y)); y += 55 * k
    for t in ['SI ES SUSCEPTIBLE A ALGUNO DE LOS INGREDIENTES', 'EVITAR SU CONSUMO.']:
        d.append(AR.path(t, 25 * k, lx, y)); y += 22 * k
    y += 28 * k
    d.append(AR.path('MANTÉNGASE EN UN LUGAR FRESCO Y SECO.', 25 * k, lx, y)); y += 47 * k
    d.append(AR.path('ÉSTE PRODUCTO SE VENDE POR PESO NO POR VOLUMEN.', 25 * k, lx, y)); y += 50 * k
    for t in ['ELABORADO EN UNA INSTALACIÓN QUE TAMBIÉN PROCESA', 'INGREDIENTES DERIVADOS DE SOYA, LECHE, CACAHUATE,',
              'NUECES, PESCADO, CRUSTÁCEOS, MARISCOS Y TRIGO.']:
        d.append(AR.path(t, 25 * k, lx, y, sx=min(1.0, w / AR.width(t, 25 * k)))); y += 24 * k
    a0, b0, a1, b1, _ = pan['hecho']
    hx = a0 + 72 * k
    ld = min(38 * k, (b1 - b0 - 40 * k) / 4.3)              # four lines must fit the panel height
    yy = b0 + 22 * k + ld
    d.append(AB.path('HECHO EN MÉXICO.', 29 * k, hx, yy)); yy += ld
    d.append(AB.path('Hecho para:', 28 * k, hx, yy))
    t = 'PERFECT GENLABS DE MEXICO S.A. DE C.V.'
    d.append(AR.path(t, 27 * k, hx + 195 * k, yy, sx=min(1, (a1 - hx - 215 * k) / AR.width(t, 27 * k)))); yy += ld
    d.append(AR.path('Porfirio Díaz No. 1000, Local 2, Centro, San Pedro Garza García,', 27 * k, hx, yy, sx=min(1, (a1 - hx - 20 * k) / AR.width('Porfirio Díaz No. 1000, Local 2, Centro, San Pedro Garza García,', 27 * k)))); yy += ld
    d.append(AR.path('Nuevo León, C.P. 66230.', 27 * k, hx, yy))
    out.append(P(''.join(d)))
    return ''.join(out)


# ---------------------------------------------------------------- front
def tina_text(text, size, x, y, sx=1.0, fill=WHITE, extra='', rot=0.0, track=0):
    t = text.replace('&', '&amp;')
    r = f' rotate({rot:.2f})' if rot else ''
    return (f'<text transform="translate({x:.1f} {y:.1f}){r} scale({sx:.4f} 1)" font-family="PGL Tina" font-size="{size:.1f}" '
            f'letter-spacing="{track}" fill="{fill}"{extra}>{t}</text>')


def figure(num, unit, size, x, y, sx=1.0, usize=.62):
    d = AB.path(num, size, x, y, sx=sx)
    d += AB.path(unit, size * usize, x + AB.width(num, size) * sx + size * .08, y, sx=sx)
    return P(d)


def accent_columns(pid, cls, box, min_w=30):
    """x ranges of the accent-coloured letters inside the name, measured on the photo strip"""
    a = np.asarray(Image.open(os.path.join(HERE, '..', 'referencias', f'{pid}-tira.jpg')).convert('RGB')).astype(np.float32) / 255
    x0, y0, x1, y1 = box
    a = a[y0:y1, x0:x1]
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = a.max(-1); mn = a.min(-1); sat = (mx - mn) / (mx + 1e-4)
    hue = (np.degrees(np.arctan2(np.sqrt(3) * (g - b), 2 * r - g - b)) + 360) % 360
    if cls == 'red': m = ((hue < 20) | (hue > 300)) & (sat > .22) & (mx > .2)
    else: m = (hue > 38) & (hue < 80) & (sat > .3) & (mx > .3)
    m = ndi.binary_opening(m, np.ones((3, 3)))
    col = ndi.uniform_filter1d(m.sum(0).astype(np.float32), 9)
    on = col > max(4, .06 * (y1 - y0))
    lab, n = ndi.label(on)
    out = []
    for i in range(1, n + 1):
        xs = np.where(lab == i)[0]
        if xs.max() - xs.min() >= min_w: out.append((x0 + xs.min(), x0 + xs.max()))
    return out


def letter_ranges(word, size, sx, x):
    """x ranges of each letter inside a whole-word logo glyph: start from the plain letters' advances (ligatures off),
    scaled to the logo's width, then snap each boundary to the emptiest column of the logo nearby."""
    from ajustar import render_tina, _hbfont, _ORDER
    buf = hb.Buffer(); buf.add_str(word); buf.guess_segment_properties()
    hb.shape(_hbfont, buf, {'liga': False, 'rlig': False, 'calt': False})
    adv = np.array([p.x_advance for p in buf.glyph_positions], float)
    m, ox, oy = render_tina(word, 300, 1.0)
    band = m[int(oy - 300 * .66):int(oy - 300 * .04)] > .5
    col = ndi.uniform_filter1d(band.sum(0).astype(float), 5)
    W0 = m.shape[1]
    b = np.concatenate([[0], np.cumsum(adv) / adv.sum() * W0])
    for i in range(1, len(b) - 1):
        lo, hi = int(max(b[i] - 45, 0)), int(min(b[i] + 45, W0 - 1))
        b[i] = lo + np.argmin(col[lo:hi])
    k = size / 300 * sx
    return [(x + (b[i] - ox) * k, x + (b[i + 1] - ox) * k) for i in range(len(b) - 1)]


# accent letters per label (keys of letras.json: T1/T2 = the two T's, O2 = the last O). Colágeno sin sabor follows
# the print (colageno-sinsabor-front-reference.jpg): C, G and the last O in leopard, the Á white (BRIEF said Á, G, O)
ACCENTS = {'electrolitos': ['T1', 'T2'], 'colageno': ['C', 'G', 'O2'], 'colageno-berry': ['C', 'G', 'O2']}
LETRAS = json.load(open(os.path.join(HERE, 'letras.json'), encoding='utf-8'))


def letter_path(word, key, size, x, y, sx):
    """one letter of a whole-word logo (letras.json, font units, y up) in label px, placed like
    tina_text(word, size, x, y, sx): pen origin on the baseline at (x, y), width scaled by sx"""
    from fontTools.svgLib.path import parse_path
    k = size / 1000.0
    pen = SVGPathPen(None, ntos=lambda v: f'{v:.1f}')
    parse_path(LETRAS[word][key], TransformPen(pen, (k * sx, 0, 0, -k, x, y)))
    return pen.getCommands()


SPOTS_D = re.search(r' d="([^"]+)"', open(os.path.join(ROOT, 'assets', 'new-branding', 'leopard-spots.svg')).read()).group(1)


def defs(pid):
    woff = base64.b64encode(open(TINA_WOFF2, 'rb').read()).decode()
    rng = np.random.default_rng(3)
    dots = ''.join(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r:.1f}" fill="#F3DCEB" opacity="{o:.2f}"/>'
                   for x, y, r, o in zip(rng.uniform(0, 160, 18), rng.uniform(0, 160, 18), rng.uniform(2.5, 7, 18), rng.uniform(.35, .9, 18)))
    return (f'<defs><style>@font-face{{font-family:"PGL Tina";src:url(data:font/woff2;base64,{woff}) format("woff2");}}</style>'
            f'<pattern id="leo" patternUnits="userSpaceOnUse" width="160" height="160"><rect width="160" height="160" fill="{YELLOW}"/>'
            f'<path transform="scale(.3333)" fill="{INK}" d="{SPOTS_D}"/></pattern>'
            f'<linearGradient id="berryg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#D62B45"/>'
            f'<stop offset=".55" stop-color="#9A2350"/><stop offset="1" stop-color="#4B2063"/></linearGradient>'
            f'<pattern id="berryd" patternUnits="userSpaceOnUse" width="160" height="160">{dots}</pattern></defs>')


def front(pid, aj, lg, logo):
    out = []
    # wordmark letters (plate is part of the traced ink)
    sx = lg['size'] * lg['sx'] / logo['w']; sy = lg['h'] / logo['h']
    out.append(f'<path fill="{YELLOW}" fill-rule="evenodd" transform="translate({lg["x"]:.1f} {lg["y"]:.1f}) scale({sx:.5f} {sy:.5f})" d="{logo["letters"]}"/>')
    n = aj['name']
    name_args = (n['text'], n['size'], n['x'], n['y'], n['sx'])
    c = aj.get('citrus')
    if c and c.get('plate'):        # black backing for the flavour, under the name so it can never cover a name glyph
        out.append(tina_text(c['text'], c['size'], c['x'], c['y'], c['sx'], fill=INK, rot=c.get('rot', 0), track=c.get('track', 0),
                             extra=f' stroke="{INK}" stroke-width="{c["plate"]}" stroke-linejoin="round"'))
    # accent letters: the letters' own outlines, split out of the whole-word logo glyph by letras.py (letras.json),
    # placed exactly where the <text> draws the logo. Nothing else of the word is touched, so no neighbour can carry
    # an accent colour (the old version clipped the whole word with hand-set slanted polygons, which leaked).
    acc = ''.join(letter_path(n['text'], key, n['size'], n['x'], n['y'], n['sx']) for key in ACCENTS.get(pid, []))
    if pid == 'electrolitos':
        # red offset copy of each T behind the white word (the print's red-edged T's)
        out.append(f'<path fill="{RED}" transform="translate({-10 * n["sx"]:.1f} -4)" d="{acc}"/>')
        out.append(tina_text(*name_args))
    elif pid in ('colageno', 'colageno-berry'):
        out.append(tina_text(*name_args))
        fill = 'url(#leo)' if pid == 'colageno' else 'url(#berryg)'
        out.append(f'<path fill="{fill}" stroke="{WHITE}" stroke-width="7" stroke-linejoin="round" paint-order="stroke" d="{acc}"/>')
        if pid == 'colageno-berry':
            out.append(f'<path fill="url(#berryd)" d="{acc}"/>')
    else:
        out.append(tina_text(*name_args))
    for k, e in aj.items():
        if k == 'name': continue
        if e['font'] == 'tina':
            if k == 'berry':
                out.append(tina_text(e['text'], e['size'], e['x'], e['y'], e['sx'], fill='#C8283C',
                                     extra=f' stroke="#F6E4EA" stroke-width="5" paint-order="stroke"'))
            elif k == 'citrus':
                # flavour: solid red brush lettering with a dark outline (so no yellow ever touches it), tilted like the
                # print; placed by hand in diseno.MANUAL to clear the name's descenders (see the comment there)
                tr = e.get('track', 0)  # letter-spacing (no whole-word logo in this string, so tracking is safe)
                out.append(tina_text(e['text'], e['size'], e['x'], e['y'], e['sx'], fill=RED, rot=e.get('rot', 0), track=tr,
                                     extra=f' stroke="{INK}" stroke-width="{e.get("outline", 12)}" stroke-linejoin="round" paint-order="stroke"'))
                if e.get('bold'):      # thicken the thin brush strokes with a same-colour stroke so it survives card size
                    out.append(tina_text(e['text'], e['size'], e['x'], e['y'], e['sx'], fill=RED, rot=e.get('rot', 0), track=tr,
                                         extra=f' stroke="{RED}" stroke-width="{e["bold"]}" stroke-linejoin="round"'))
            else:
                fill = {'white': WHITE, 'yellow': YELLOW, 'red': RED}[e['cls']]
                out.append(tina_text(e['text'], e['size'], e['x'], e['y'], e['sx'], fill=fill))
        elif k in ('fig1', 'fig2', 'fig3'):
            m = re.match(r'^(\d+)(\D+)$', e['text'])
            out.append(figure(m.group(1), m.group(2), e['size'] * 1.08, e['x'], e['y'], e['sx'] * .96))
        elif k == 'badge_t' or k == 'badge_o':
            if e.get('outline'):
                out.append(f'<path fill="none" stroke="{WHITE}" stroke-width="2.2" d="{AB.path(e["text"], e["size"], e["x"], e["y"], e["sx"])}"/>')
            else:
                out.append(P(AB.path(e['text'], e['size'], e['x'], e['y'], e['sx'])))
        else:
            out.append(P(AB.path(e['text'], e['size'], e['x'], e['y'], e['sx'])))
    return ''.join(out)


from diseno import MANUAL


def build(pid):
    tr = json.load(open(os.path.join(HERE, 'trazos', f'{pid}.json')))
    aj = dict(json.load(open(os.path.join(HERE, 'ajuste.json')))[pid])
    for k, v in MANUAL.get(pid, {}).items(): aj[k] = dict(v, dice=None)
    lg = json.load(open(os.path.join(HERE, 'ajuste_logo.json')))[pid]
    logo = json.load(open(os.path.join(HERE, 'logo.json')))
    pan = PANELS[pid]
    head = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">')
    body = [defs(pid), f'<rect width="{W}" height="{H}" fill="{YELLOW}"/>',
            PT(tr['rim'], RIM), PT(tr['ink'], INK), PT(tr['under'], INK)]
    body += [rrect(*v[:4], v[4], PANEL_FILL) for v in pan.values()]
    body.append(tabla_panel(pid, pan)); body.append(instr_panel(pid, pan))
    body.append(front(pid, aj, lg, logo))
    svg = head + ''.join(body) + '</svg>'
    os.makedirs(OUT, exist_ok=True)
    open(os.path.join(OUT, f'{pid}.svg'), 'w').write(svg)
    # rim mask source: rims white, everything else black (ink covers the inner part of each rim, as printed)
    rim = (head + f'<rect width="{W}" height="{H}" fill="#000"/>' + PT(tr['rim'], '#fff') + PT(tr['ink'], '#000') + '</svg>')
    os.makedirs(os.path.join(HERE, 'tmp'), exist_ok=True)
    open(os.path.join(HERE, 'tmp', f'{pid}-rim.svg'), 'w').write(rim)
    return len(svg)


if __name__ == '__main__':
    for pid in sys.argv[1:] or IDS:
        print(pid, build(pid), 'bytes')
