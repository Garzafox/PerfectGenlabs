"""High-res unwrapped patch: patch.py photo th0 th1 v0 v1 res out   (theta deg in photo frame, v = fraction of label height 0=bottom)"""
import sys, json, numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from camfit import Cam
cams = json.load(open('cams.json'))
def patch(k, th0, th1, v0, v1, res, r=4.5):
    q = cams[k]; p = [q['Cy'], q['Cz'], q['yaw'], q['pitch'], q['roll'], q['h']]
    img = np.asarray(Image.open(f'up_{k}.jpg').convert('RGB'), np.float32)
    cam = Cam(p, img.shape[1], img.shape[0])
    L = q['h']
    nx = int(np.radians(th1 - th0) * r * res); ny = int((v1 - v0) * L * res)
    T = np.radians(np.linspace(th0, th1, nx)); V = np.linspace(v1, v0, ny)
    T, V = np.meshgrid(T, V)
    P = np.stack([r * np.sin(T), V * L, r * np.cos(T)], -1)
    xy, _ = cam.project(P)
    o = np.stack([map_coordinates(img[..., c], [xy[..., 1], xy[..., 0]], order=3) for c in range(3)], -1)
    return np.clip(o, 0, 255).astype(np.uint8)
if __name__ == '__main__':
    k = sys.argv[1]; a = list(map(float, sys.argv[2:7])); out = sys.argv[7]
    Image.fromarray(patch(k, *a)).save(out)
