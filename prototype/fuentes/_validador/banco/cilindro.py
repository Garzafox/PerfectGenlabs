# Variant "Logotipos" -- the tub-perspective model (round 5, owner feedback: "remove the cylinder distortion").
#
# The tubs are cylinders photographed from ~4 radii away. Lettering that wraps towards the sides of the tub comes
# out (a) horizontally foreshortened and (b) smaller (it is further from the lens). Both are undone here, per
# photo, from two numbers measured on the photo: the tub axis x (cx) and the silhouette half-width (R), read
# from the left/right edges of the yellow label at the word's rows.
#
#   (a) foreshortening. For a pinhole camera at distance D from the axis of a cylinder of radius r, a point at
#       normalised image position u = (x - cx) / R has a horizontal/vertical local-scale ratio of exactly
#       sqrt(1 - u^2) (whatever D is), so the horizontal unwrap is x' = R * asin(u): d x'/dx = 1/sqrt(1 - u^2).
#   (b) distance. The same point is (D - r cos t) away instead of (D - r): it is drawn smaller by
#       depth(u) = (D - r) / (D - r cos t). D/r follows from the lens (24 mm-equivalent, iPhone 14 Pro: ~2795 px
#       focal length at 4032 px) and the silhouette: R = f r / sqrt(D^2 - r^2).
# (a) applies to every word. (b) only where the word's guide lines do not already contain the shrinking: CREATINA
# was de-curved with flat lines, so it takes the physical depth(u); SIN SABOR, ELECTROLITOS and COLAGENO had their
# guide lines fitted on the letters' own tops/bottoms, so they get nothing or a small measured residual (SCALE).
# Checked on same-letter pairs (trazos/medir.py, README): after the unwrap A2~A1, O3~O2, O9~O4, C~C2 overlap best
# at 1.00-1.05x horizontal scale (before: 1.30-1.75x).
import numpy as np

F_PX = 2795.0
U_MAX = .965                     # beyond this the label turns away from the lens: clamp (k <= ~3.8)
# photo -> (axis x, silhouette half-width), full-resolution exif-upright coordinates
TUBS = {2674: (1668.0, 662.0), 2686: (1455.0, 540.0), 2680: (1575.0, 950.0)}


def u_of(x, photo):
    cx, R = TUBS[photo]
    return np.clip((np.asarray(x, float) - cx) / R, -U_MAX, U_MAX)


def k(x, photo):
    """horizontal stretch that undoes the foreshortening at photo column x (1 at the axis)"""
    return 1 / np.sqrt(1 - u_of(x, photo) ** 2)


def unwrap(x, photo):
    """x' = R asin(u): arc length round the tub, in photo px at the axis' scale"""
    cx, R = TUBS[photo]
    return cx + R * np.arcsin(u_of(x, photo))


def depth(x, photo):
    """apparent size at column x relative to the column facing the lens (<= 1)"""
    cx, R = TUBS[photo]
    d = np.sqrt((F_PX / R) ** 2 + 1)                       # D / r
    t = np.linspace(-np.arccos(1 / d) + 1e-6, np.arccos(1 / d) - 1e-6, 4001)
    uu = np.sin(t) * np.sqrt(d * d - 1) / (d - np.cos(t))
    th = np.interp(u_of(x, photo), uu, t)
    return (d - 1) / (d - np.cos(th))


def physical(photo):
    return lambda x: 1 / depth(x, photo)


def flat(photo):
    return lambda x: np.ones_like(np.asarray(x, float))


def linear(photo, x0, s0, x1, s1):
    """measured residual: isotropic scale s0 at photo column x0 -> s1 at x1 (linear, clamped)"""
    return lambda x: np.interp(np.asarray(x, float), [x0, x1], [s0, s1])


# word -> (photo, extra isotropic scale as a function of photo x), from trazos/medir.py (README, "Perspective"):
#   creatina   flat hand lines (cap 179 / base 459) -> the physical depth: A2 (u ~ .8) was drawn 7.7% too small
#   sinsabor   its hand lines already shrink to the right as much as the letters do -> no extra
#   electrolitos / colageno: guide lines fitted on the letters' own tops/bottoms -> no extra, except COLAGENO's
#              last O, which the arc fit leaves 8% shorter than the first O: ramp from N (x 2214) to O (x 2417)
SCALE = {
    "creatina": (2674, physical(2674)),
    "sinsabor": (2674, flat(2674)),
    "electrolitos": (2686, flat(2686)),
    "colageno": (2680, linear(2680, 2214, 1.0, 2417, 1.09)),
}
# single-letter source masks (segmentar.py) -> (word whose model they share, offset of the mask in the photo)
SOURCES = {"creatina": ("creatina", (1115, 1687)), "electrolitos": ("electrolitos", (1109, 1240)),
           "colageno": ("colageno", (605, 1612))}
