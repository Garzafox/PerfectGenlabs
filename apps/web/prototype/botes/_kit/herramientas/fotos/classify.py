import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, maximum_filter, median_filter
def classify(a, t_yel=.84, t_ink=.78):
    a = a.astype(np.float32) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lum = .3 * r + .59 * g + .11 * b
    mx = a.max(-1); mn = a.min(-1); sat = (mx - mn) / (mx + 1e-4)
    hue = (np.degrees(np.arctan2(np.sqrt(3) * (g - b), 2 * r - g - b)) + 360) % 360
    cand = (hue > 36) & (hue < 82) & (sat > .3)
    m = np.where(cand, lum, 0)
    ly = maximum_filter(median_filter(m[::4, ::4], 5), 31)     # brightest yellow nearby (downsampled)
    ly = gaussian_filter(ly, 8)
    ly = np.kron(ly, np.ones((4, 4)))[:lum.shape[0], :lum.shape[1]]
    ly = np.maximum(ly, .15)
    rel = lum / ly
    # blueness relative to yellow: yellow has b/lum ~ .35, rim ~ 1.0, ink ~ .7
    bb = b / np.maximum(lum, .03)
    cls = np.full(lum.shape, 4, np.uint8)
    yel = cand & (rel > t_yel) & (bb < .6)
    white = ~yel & (rel > .9) & (sat < .22)
    rim = ~yel & ~white & (bb > .72) & (rel > .4)
    ink = ~yel & ~white & ~rim
    cls[yel] = 0; cls[ink] = 1; cls[rim] = 2; cls[white] = 3
    return cls, rel, bb
PAL = np.array([[252, 239, 0], [25, 25, 25], [110, 135, 170], [255, 255, 255], [255, 0, 255]], np.uint8)
if __name__ == '__main__':
    a = np.asarray(Image.open(sys.argv[1]).convert('RGB'))
    cls, _, _ = classify(a)
    Image.fromarray(PAL[cls]).save(sys.argv[2])
