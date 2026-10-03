#!/usr/bin/env python3
"""Realism check: your render next to the real tub, at the same scale.

  python comparar.py <captura.png> <id> [--caja x0,y0,x1,y1] [--fondo auto|#rrggbb] [--salida ruta.png]
      Finds the tub in your screenshot (everything that differs from the background colour; or pass --caja), scales
      it to the reference tub (same tub height; Electrolitos: same diameter, the photographed tub is the older,
      taller one), and writes
        <salida>.png   4 panels: render | foto | mezcla 50 % | diferencia (heat map of |render - foto|)
        <salida>.html  the same two images with a toggle: lado a lado / superpuesto (opacity slider) / diferencia
  python comparar.py --plano <etiqueta.png> <id> [--salida ruta.png]
      Flat label artwork against the cylinder-unwrapped photo strip (referencias/<id>-tira.jpg): both strips, the
      overlay, the difference, and 1:1 zooms of the front, nutrition table and instructions.

ids: creatina, electrolitos, colageno, colageno-berry. Needs Python 3 with pillow + numpy (scipy optional).
LOOK at the sheet. The owner judges by eye; the numbers printed at the bottom are only a hint."""
import sys, os, json, argparse, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageChops, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
REF = os.path.join(HERE, 'referencias')
IDS = ['creatina', 'electrolitos', 'colageno', 'colageno-berry']


def font(sz):
    for f in ('/System/Library/Fonts/Supplemental/Arial Bold.ttf', '/System/Library/Fonts/Helvetica.ttc',
              '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'):
        if os.path.exists(f): return ImageFont.truetype(f, sz)
    return ImageFont.load_default()


def find_tub(im, bg=None):
    a = np.asarray(im.convert('RGB')).astype(np.int16)
    if bg is None:
        border = np.concatenate([a[:4].reshape(-1, 3), a[-4:].reshape(-1, 3), a[:, :4].reshape(-1, 3), a[:, -4:].reshape(-1, 3)])
        bg = np.median(border, 0)
    d = np.abs(a - np.asarray(bg)).sum(-1) > 36
    try:
        from scipy import ndimage as ndi
        d = ndi.binary_opening(d, np.ones((3, 3)))
        lab, n = ndi.label(d)
        if n:
            k = np.argmax(np.bincount(lab.ravel())[1:]) + 1; d = lab == k
    except ImportError:
        pass
    ys, xs = np.where(d)
    if not len(xs): raise SystemExit('no tub found: pass --caja x0,y0,x1,y1')
    # ignore a soft ground shadow: the tub's width is constant, the shadow row-widths are not
    x0, x1 = np.percentile(xs, .2), np.percentile(xs, 99.8)
    rows = np.where(d[:, int(x0):int(x1) + 1].mean(1) > .55)[0]
    return int(x0), int(rows.min()), int(x1) + 1, int(rows.max()) + 1


def heat(diff):
    """|difference| (0..1) -> dark-blue..yellow..white heat map"""
    v = np.clip(diff * 2.2, 0, 1)
    r = np.clip(v * 3, 0, 1); g = np.clip(v * 3 - 1, 0, 1); b = np.clip(v * 3 - 2, 0, 1) + (1 - v) * .25
    return Image.fromarray((np.stack([r, g, b], -1) * 255).astype(np.uint8))


def label(im, text):
    im = im.copy(); d = ImageDraw.Draw(im)
    f = font(max(18, im.width // 28))
    d.rectangle([0, 0, im.width, f.size + 14], fill=(0, 0, 0))
    d.text((10, 6), text, font=f, fill=(255, 255, 255))
    return im


def tub_mode(args):
    meta = json.load(open(os.path.join(REF, 'frentes.json')))[args.id]
    ref = Image.open(os.path.join(REF, f'{args.id}-frente.jpg')).convert('RGB')
    rx0, ry0, rx1, ry1 = meta['tub_box']
    shot = Image.open(args.captura).convert('RGB')
    bg = None
    if args.fondo and args.fondo != 'auto':
        h = args.fondo.lstrip('#'); bg = [int(h[i:i + 2], 16) for i in (0, 2, 4)]
    box = tuple(int(v) for v in args.caja.split(',')) if args.caja else find_tub(shot, bg)
    x0, y0, x1, y1 = box
    by_width = args.id == 'electrolitos'
    s = (rx1 - rx0) / (x1 - x0) if by_width else (ry1 - ry0) / (y1 - y0)
    # place the scaled screenshot on a canvas of the reference size, tub boxes aligned (centre x, bottom y)
    sm = shot.resize((max(1, int(shot.width * s)), max(1, int(shot.height * s))), Image.LANCZOS)
    cx_r = (rx0 + rx1) / 2; cx_s = (x0 + x1) / 2 * s
    if by_width:                                                    # electrolitos: align the label band centres
        ly0, ly1 = meta['label_y']                                  # (label centre in the render: medidas.json)
        oy = (ly0 + ly1) / 2 - (y1 - (y1 - y0) * (0.6 + 8.5) / 2 / 10.5) * s
    else: oy = ry1 - y1 * s
    canvas = Image.new('RGB', ref.size, tuple(int(v) for v in (bg if bg is not None else np.asarray(shot)[2, 2])))
    canvas.paste(sm, (int(round(cx_r - cx_s)), int(round(oy))))
    mix = Image.blend(canvas, ref, .5)
    a = np.asarray(canvas, np.float32) / 255; b = np.asarray(ref, np.float32) / 255
    diff = np.abs(a - b).mean(-1)
    hm = heat(np.asarray(Image.fromarray((diff * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255)
    w, h = ref.size
    sheet = Image.new('RGB', (w * 4 + 30, h + 70), (20, 20, 20))
    for i, (im, t) in enumerate([(canvas, 'render'), (ref, 'foto · ' + meta['photo']), (mix, 'mezcla 50 %'), (hm, 'diferencia')]):
        sheet.paste(label(im, t), (i * (w + 10), 0))
    tb = np.zeros(diff.shape, bool); tb[ry0:ry1, rx0:rx1] = True
    d = ImageDraw.Draw(sheet)
    d.text((10, h + 18), f'{args.id} · {meta["note"]} · scale {s:.3f} · tub box in capture {box} · '
           f'mean |diff| inside tub {diff[tb].mean():.3f} (hint only, judge by eye)', font=font(22), fill=(230, 230, 230))
    out = args.salida or os.path.splitext(args.captura)[0] + f'-vs-{args.id}.png'
    sheet.save(out)
    # HTML toggle
    base = os.path.splitext(out)[0]
    canvas.save(base + '-render.png'); ref.save(base + '-foto.jpg', quality=90)
    rn, fn = os.path.basename(base + '-render.png'), os.path.basename(base + '-foto.jpg')
    open(base + '.html', 'w').write(f'''<!doctype html><meta charset="utf-8"><title>Comparar {args.id}</title>
<style>body{{margin:0;background:#141414;color:#eee;font:14px system-ui}}nav{{padding:10px;display:flex;gap:8px;align-items:center}}
button{{background:#333;color:#eee;border:1px solid #555;padding:6px 12px;border-radius:6px;cursor:pointer}}button.on{{background:#FCEF00;color:#000}}
.st{{position:relative;display:inline-block}}.st img{{display:block;max-height:86vh}}.st img+img{{position:absolute;inset:0}}
.side{{display:flex;gap:10px}}.side img{{max-height:86vh}}</style>
<nav><b>{args.id}</b><button data-m="lado" class="on">Lado a lado</button><button data-m="sobre">Superpuesto</button>
<button data-m="dif">Diferencia</button><input type="range" min="0" max="100" value="50" id="op"> <span>opacidad del render</span></nav>
<div id="v"></div><script>
const R="{rn}",F="{fn}",v=document.getElementById("v"),op=document.getElementById("op");
function show(m){{document.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.m==m));
 if(m=="lado")v.innerHTML=`<div class=side><img src="${{R}}"><img src="${{F}}"></div>`;
 else v.innerHTML=`<div class=st><img src="${{F}}"><img id=top src="${{R}}" style="opacity:${{m=="dif"?1:op.value/100}};mix-blend-mode:${{m=="dif"?"difference":"normal"}}"></div>`;}}
document.querySelectorAll("button").forEach(b=>b.onclick=()=>show(b.dataset.m));
op.oninput=()=>{{const t=document.getElementById("top");if(t&&t.style.mixBlendMode!="difference")t.style.opacity=op.value/100}};show("lado");
</script>''')
    print(out); print(base + '.html')


def flat_mode(args):
    strip = Image.open(os.path.join(REF, f'{args.id}-tira.jpg')).convert('RGB')
    lab = Image.open(args.captura).convert('RGB').resize(strip.size, Image.LANCZOS)
    W, H = strip.size
    a = np.asarray(lab, np.float32) / 255; b = np.asarray(strip, np.float32) / 255
    # compare after normalising the photo's exposure per column block (the photo is lit unevenly)
    diff = np.abs(a.mean(-1) - b.mean(-1) * (a.mean() / max(b.mean(), 1e-3)))
    mix = Image.blend(lab, strip, .5)
    half = lambda im: im.resize((W // 2, H // 2), Image.LANCZOS)
    zooms = [('frente', (1300, 0, 2800, H)), ('tabla', (250, 60, 1320, H)), ('instrucciones', (3100, 60, 4096, H))]
    zw = W // 2
    rows = [(half(lab), 'etiqueta (arte)'), (half(strip), 'foto desenrollada'), (half(mix), 'mezcla 50 %'),
            (half(heat(diff)), 'diferencia (luminancia)')]
    zh = 0; zimgs = []
    for name, (x0, y0, x1, y1) in zooms:
        za = lab.crop((x0, y0, x1, y1)); zb = strip.crop((x0, y0, x1, y1))
        k = (zw // 2) / za.width
        za = za.resize((int(za.width * k), int(za.height * k)), Image.LANCZOS); zb = zb.resize(za.size, Image.LANCZOS)
        zimgs.append((name, za, zb)); zh = max(zh, za.height)
    sheet = Image.new('RGB', (zw * 2 + 10, sum(r[0].height + 6 for r in rows) // 2 * 0 + (H // 2 + 6) * 2 + (zh + 6) * 3 + 60), (20, 20, 20))
    y = 0
    for i, (im, t) in enumerate(rows):
        sheet.paste(label(im, t), ((i % 2) * (zw + 10), y))
        if i % 2: y += im.height + 6
    for name, za, zb in zimgs:
        sheet.paste(label(za, name + ' · arte'), (0, y)); sheet.paste(label(zb, name + ' · foto'), (za.width + 6, y)); y += zh + 6
    d = ImageDraw.Draw(sheet)
    d.text((10, y + 14), f'{args.id} · plano · mean |diff| {diff.mean():.3f} (hint only, judge by eye)', font=font(22), fill=(230, 230, 230))
    sheet = sheet.crop((0, 0, sheet.width, y + 50))
    out = args.salida or os.path.splitext(args.captura)[0] + f'-plano-vs-{args.id}.png'
    sheet.save(out); print(out)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('captura'); ap.add_argument('id', choices=IDS)
    ap.add_argument('--plano', action='store_true'); ap.add_argument('--caja'); ap.add_argument('--fondo', default='auto')
    ap.add_argument('--salida')
    args = ap.parse_args()
    (flat_mode if args.plano else tub_mode)(args)
