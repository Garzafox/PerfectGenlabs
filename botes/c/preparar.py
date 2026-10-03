"""Variant C texture prep (run from prototype/botes/c):  python preparar.py
Label colour -> WebP (2048 for the counter, 4096 loaded only for the tub brought forward).
Rim mask -> one packed lossless WebP used by MeshPhysicalMaterial:
  R = rim (iridescenceMap), G = roughness (roughnessMap: satin paper 0.55, rims 0.24), B = metalness (metalnessMap: rims 0.7)."""
import os, numpy as np
from PIL import Image, ImageFilter
K = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '_kit', 'etiquetas')
OUT = os.path.dirname(os.path.abspath(__file__))
for id in ['creatina', 'electrolitos', 'colageno', 'colageno-berry']:
    big = Image.open(os.path.join(K, f'{id}.png')).convert('RGB')
    big.save(os.path.join(OUT, f'{id}-4096.webp'), quality=90, method=6)
    big.resize((2048, 572), Image.LANCZOS).save(os.path.join(OUT, f'{id}-2048.webp'), quality=90, method=6)
    rim = Image.open(os.path.join(K, f'{id}-rim.png')).convert('L').resize((2048, 572), Image.LANCZOS)
    r = np.asarray(rim.filter(ImageFilter.GaussianBlur(0.6))).astype(np.float32) / 255
    g = 0.55 + (0.24 - 0.55) * r
    b = 0.7 * r
    rgb = np.stack([r, g, b], -1)
    Image.fromarray((rgb * 255 + .5).astype(np.uint8)).save(os.path.join(OUT, f'{id}-mask.webp'), lossless=True, method=6)
for f in sorted(os.listdir(OUT)):
    if f.endswith('.webp'): print(f, os.path.getsize(os.path.join(OUT, f)))
