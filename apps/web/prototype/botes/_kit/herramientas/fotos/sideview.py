"""Reproject the front of a tub photo onto the cylinder r=4.5 cm, theta in [-35,35] deg, Y in [-2, 12] cm -> cm-scaled strip with ticks."""
import sys, json, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import map_coordinates
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from camfit import Cam
cams = json.load(open('cams.json'))
def side(k, res=60, th=35, y0=-2.0, y1=12.0, r=4.5, gamma=1.0):
    q = cams[k]; p = [q['Cy'], q['Cz'], q['yaw'], q['pitch'], q['roll'], q['h']]
    img = np.asarray(Image.open(f'up_{k}.jpg').convert('RGB'), np.float32)
    cam = Cam(p, img.shape[1], img.shape[0])
    nx = int(2 * np.radians(th) * r * res); ny = int((y1 - y0) * res)
    T = np.radians(np.linspace(-th, th, nx)); Y = np.linspace(y1, y0, ny)
    T, Y = np.meshgrid(T, Y)
    P = np.stack([r * np.sin(T), Y, r * np.cos(T)], -1)
    xy, _ = cam.project(P)
    o = np.stack([map_coordinates(img[..., c], [xy[..., 1], xy[..., 0]], order=1) for c in range(3)], -1)
    o = 255 * (np.clip(o, 0, 255) / 255) ** gamma
    im = Image.fromarray(np.clip(o, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    for yc in np.arange(np.ceil(y0*10)/10, y1, .1):
        yy = (y1 - yc) * res
        big = abs(yc*2 - round(yc*2)) < 1e-6
        d.line([(0, yy), (40 if big else 12, yy)], fill=(255, 0, 255), width=1)
        d.line([(nx - (40 if big else 12), yy), (nx, yy)], fill=(255, 0, 255), width=1)
        if big: d.text((44, yy - 6), f'{yc:.1f}', fill=(255, 0, 255))
    return im, q['h']
if __name__ == '__main__':
    import os
    out = sys.argv[1]; ks = sys.argv[2:]
    y0 = float(os.environ.get('Y0', -2)); y1 = float(os.environ.get('Y1', 12)); res = float(os.environ.get('RES', 60)); th = float(os.environ.get('TH', 35))
    ims = [side(k, res=res, th=th, y0=y0, y1=y1, gamma=float(os.environ.get('G', 1)))[0] for k in ks]
    s = Image.new('RGB', (sum(i.width for i in ims) + 10 * len(ims), ims[0].height), 'white')
    x = 0
    for i in ims: s.paste(i, (x, 0)); x += i.width + 10
    s.save(out); print(s.size, [cams[k]['h'] for k in ks])
