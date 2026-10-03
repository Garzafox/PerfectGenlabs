"""Lighter versions of the rasterised labels: etiquetas/<id>-2048.png, <id>-1024.png and the same for <id>-rim.png.
Lanczos downsample of the 4096 px Chrome raster (rim masks: 8-bit grey). python reducir.py [ids...]"""
import os, sys
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'etiquetas')
for pid in sys.argv[1:] or ['creatina', 'electrolitos', 'colageno', 'colageno-berry']:
    for suf, mode in (('', 'RGB'), ('-rim', 'L')):
        src = os.path.join(OUT, f'{pid}{suf}.png')
        im = Image.open(src).convert(mode)
        im.save(src, optimize=True)
        for w in (2048, 1024):
            h = round(w * im.height / im.width)
            im.resize((w, h), Image.LANCZOS).save(os.path.join(OUT, f'{pid}-{w}{suf}.png'), optimize=True)
    print(pid)
