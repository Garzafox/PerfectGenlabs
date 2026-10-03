# Variant C "Calco" -- step 4: which bitmap each glyph is made of.
#   traced:      straight from the tub (segmentar.py + lienzo.py)
#   constructed: letters that are on no tub, assembled from traced stems / bowls / bars / claws (piezas.py)
# All coordinates are font units in the frame of the source letter (baseline 0, cap 700, ink starts x~40).
import numpy as np
import segmentar, lienzo
from lienzo import G
from piezas import crop, cut, xf, union, smooth, keep_main

# per-letter nudges after normalisation (letters that sat high/low on the tub word)
M_DX = 960
NUDGE = {"O2": 70, "S2": -45, "E2": -70, "C1": -15, "O3": -5, "O4": 0}


def load_traced(perspectiva=True):
    """perspectiva=False: the letters as normalised before round 5's cylinder correction (comparison build only).
    Also fills FRAME: for each letter, the map from its old (uncorrected) frame to the corrected one, so the
    recipes below keep their round-4/5 cut lines (written in the old frame) on the corrected parts."""
    seg = segmentar.segment()
    out = {}
    lienzo.PERSPECTIVA = perspectiva
    FRAME.clear()
    for k, (s, lm, o) in seg.items():
        g = lienzo.normalize(s, lm, o)
        if k in NUDGE:
            g = xf(g, dy=NUDGE[k], slanted=False)
        out[k] = g
        FRAME[k] = _frame(k, s, lm, o) if perspectiva else (lambda x, y: (x, y))
    lienzo.PERSPECTIVA = True
    return out


FRAME = {}


def _frame(k, src, lm, off, pad=40):
    """(x, y) in the letter's round-5 frame (lienzo._normalize_resize: uniform resize by the local cap height)
    -> the same point of the source mask in the perspective-corrected frame (lienzo.normalize: cylinder
    unwrap + the word's perspective scale). Exact up to half a canvas pixel."""
    import cilindro
    capf, basef = lienzo.LINES[src]
    x0s, _ = off
    xc = x0s + lm.shape[1] / 2
    s0 = (lienzo.CAP / lienzo.U) / (basef(xc) - capf(xc))
    word, (px, _) = cilindro.SOURCES[src]
    photo, extra = cilindro.SCALE[word]
    e = float(extra(xc + px))
    X, padc, ny = x0s + px, pad // lienzo.U, NUDGE.get(k, 0)

    def f(x, y):
        xs = (x / lienzo.U - padc) / s0
        xn = (padc + s0 * e * float(cilindro.unwrap(X + xs, photo) - cilindro.unwrap(X, photo))) * lienzo.U
        return xn, (y - ny) * e + ny
    return f


def rp(k, poly):
    """a cut line / pivot written in letter k's round-5 frame, moved onto the corrected letter"""
    return [FRAME[k](x, y) for x, y in poly]


def rx(k, x, y=350):
    return FRAME[k](x, y)[0]


def place(g, x, y, anchor="bl"):
    bx0, by0, bx1, by1 = g.bbox(.3)
    ax = {"l": bx0, "r": bx1, "c": (bx0 + bx1) / 2}[anchor[1] if len(anchor) > 1 else "c"]
    ay = {"b": by0, "t": by1, "m": (by0 + by1) / 2}[anchor[0]]
    return xf(g, dx=x - ax, dy=y - ay, slanted=False)


def span(g, y):
    """(left, right) ink x at height y"""
    r = int((lienzo.TOP - y) // lienzo.U)
    xs = np.flatnonzero(g.a[r] > .5)
    return (g.x0 + xs.min() * lienzo.U, g.x0 + xs.max() * lienzo.U) if len(xs) else (None, None)


def build(T, P=None):
    """T: traced letters -> dict glyphname -> G (traced + constructed).
    P: the letters the constructed glyphs are cut from (default T). Round 5b: these are the perspective-corrected
    letters too, so B D F G H J K M P Q U V W X Y Z, digits and punctuation get the corrected proportions, stroke
    widths and claws. The cut lines are the round-4/5 ones, written in each letter's old frame and moved onto the
    corrected letter by rp() (same anatomy); offsets and scales were re-set by eye for the wider parts."""
    P = T if P is None else P
    R1, I1, N1, A1, E1, T1 = P["R1"], P["I1"], P["N1"], P["A1"], P["E1"], P["T1"]
    O2, O3, C1, S2, I2 = P["O2"], P["O3"], P["C1"], P["S2"], P["I2"]
    acute = P["acute"]
    cr = lambda k, poly: crop(P[k], rp(k, poly))

    # ---- reusable traced parts ----
    R_stem = cr("R1", [(-60, 780), (190, 780), (165, 300), (125, 0), (100, -300), (-60, -300)])
    R_bowl = cr("R1", [(150, 780), (660, 780), (660, 250), (330, 262), (205, 290), (168, 450), (155, 600)])
    R_noleg = cr("R1", [(-60, 780), (660, 780), (660, 290), (185, 290), (150, 150), (125, 0), (100, -300), (-60, -300)])
    R_leg = cr("R1", [(165, 330), (330, 330), (680, -40), (680, -300), (400, -300), (140, 180)])
    N_left = cr("N1", [(-60, 820), (300, 820), (330, 380), (255, -340), (-60, -340)])
    V_shape = cr("N1", [(300, 820), (780, 820), (780, -340), (262, -340), (332, 380)])
    T_stem = cr("T1", [(380, 735), (650, 735), (420, 200), (200, -360), (-60, -360), (140, 300)])
    T_bar = cr("T1", [(40, 735), (930, 735), (930, 990), (40, 990)])
    E_mid = cr("E1", [(285, 235), (560, 235), (560, 465), (305, 465)])
    E_bot = cr("E1", [(215, -60), (720, -60), (720, 175), (240, 175)])
    A_nobar = cut(cut(cut(A1, rp("A1", [(228, 20), (348, 20), (358, 162), (262, 162)])),
                      rp("A1", [(60, 15), (168, 15), (208, 162), (100, 162)])),
                  rp("A1", [(468, 15), (580, 15), (580, 168), (468, 168)]))
    bowl3 = cr("R1", [(250, 780), (660, 780), (660, 240), (330, 240), (330, 600), (250, 640)])
    arc2 = cr("R1", [(250, 780), (660, 780), (660, 400), (330, 400), (330, 600), (250, 640)])
    # dots = the round head of the traced Á accent
    dot = xf(cr("acute", [(118, 850), (230, 850), (230, 960), (118, 960)]), sx=1.5, sy=1.5, slanted=False)
    # the traced C mirrored (in un-slanted space, so it keeps the tub's lean): a brush ")" for D, J, 3, 5.
    # The corrected C is ~1.55x wider than the squeezed one, so the old 1.0-1.3x stretches become ~0.65-0.85x.
    cb = C1.bbox(.5)
    Cm = xf(C1, flip=True, about=((cb[0] + cb[2]) / 2, 0))
    g = {}
    # ---- traced (defaults) ----
    g["C"], g["R"], g["E"], g["A"], g["T"], g["I"], g["N"] = (T[k] for k in ("C1", "R1", "E1", "A1", "T1", "I1", "N1"))
    g["O"], g["L"], g["S"] = T["O2"], T["L2"], xf(T["S2"], sx=1.08, sy=1.08, dy=-40)
    # ---- traced alternates (ss01 / calt) ----
    for k, n in [("A2", "A.alt"), ("C2", "C.alt"), ("E4", "E.alt"), ("R2", "R.alt"), ("T3", "T.alt"),
                 ("I2", "I.alt"), ("N4", "N.alt"), ("O3", "O.alt"), ("L4", "L.alt")]:
        g[n] = T[k]

    # ---- constructed letters ----
    g["P"] = R_noleg
    g["B"] = union(cut(R_stem, rp("R1", [(-60, 520), (75, 520), (75, 800), (-60, 800)])),
                   xf(R_bowl, sy=.6, about=FRAME["R1"](150, 722)),
                   xf(R_bowl, sx=1.1, sy=.95, about=FRAME["R1"](150, 262), dx=-99, dy=-278))
    # D: traced I stem + the mirrored C as its bowl
    g["D"] = union(I1, place(xf(Cm, sx=.95, sy=.94), 158, -6, "bl"))
    g["F"] = cr("E1", [(-60, 820), (800, 820), (800, 175), (300, 150), (240, -320), (-60, -320)])
    spur = place(xf(E_mid, sx=.75, sy=.8), rx("C1", 210, 300), 300, "ml")
    tail = place(xf(I2, sx=.8, sy=.62), rx("C1", 395, 335), 335, "tr")
    g["G"] = union(cut(C1, rp("C1", [(170, -50), (420, -50), (420, 250), (170, 250)])), spur, tail,
                   cr("C1", [(-60, -50), (240, -50), (240, 250), (-60, 250)]))
    H_r = xf(I2, sx=1.05, sy=1.04)
    g["H"] = union(I1, place(H_r, 815, 712, "tr"), place(xf(E_mid, sx=1.5), 220, 330, "ml"))
    # J: upper I stem + the bottom arc of the mirrored C
    J_hook = xf(crop(Cm, [(-300, 318), (900, 318), (900, -300), (-300, -300)]), sx=.74)
    g["J"] = union(cr("I1", [(150, 760), (460, 760), (300, 200), (100, 200)]), place(J_hook, 50, -8, "bl"))
    # K: the R leg (without the star-shaped tip, which made a wide K read as all hairs) as both arms
    K_leg = cr("R1", [(165, 330), (330, 330), (680, -40), (680, -95), (400, -95), (140, 180)])
    K_arm = xf(K_leg, sy=-1, slanted=False)
    g["K"] = keep_main(union(I1, place(xf(K_arm, sx=1.25), 222, 290, "bl"), place(xf(K_leg, sx=1.25, sy=1.15), 205, 335, "tl")))
    # M = N's left stem + diagonal, plus the same pair mirrored (mirrored in un-slanted space: lean is kept)
    N_nr = cr("N1", [(-60, 820), (530, 820), (495, 200), (470, -340), (-60, -340)])
    mc = rx("N1", 480, 0)                                # the mirror axis (round 5: x 480 of the old N)
    kn = (rx("N1", 600, 0) - rx("N1", 360, 0)) / 240
    M_r = cut(xf(N_nr, flip=True, dx=2 * mc, dy=-20, about=(0, 0)),
              [(mc + 80 * kn, -60), (mc + 220 * kn, -60), (mc + 160 * kn, -300), (mc + 80 * kn, -300)])
    # the doubled N parts stack up hair-thin splinters; heal them (the claws stay)
    g["M"] = keep_main(smooth(xf(union(N_nr, M_r), sx=.85, about=(0, 0)), 1.6))
    Q_tail = xf(R_leg, sx=.75, sy=.62)
    g["Q"] = union(O2, place(Q_tail, 213, 120, "tl"))
    # U: only the bottom third of the O, long straight stems, N's spike on the right -> open top
    U_bot = xf(crop(O2, rp("O2", [(-60, 240), (600, 240), (600, -200), (-60, -200)])), sx=1.2)
    ul, ur = span(U_bot, 200)
    U_l = cr("I1", [(150, 760), (460, 760), (390, 240), (110, 240)])
    U_r = cr("N1", [(560, 820), (760, 820), (640, 240), (480, 240)])
    g["U"] = union(place(xf(U_l, sx=.8), ul - 6, 190, "bl"), U_bot, place(xf(U_r, sx=.85), ur + 8, 196, "br"))
    g["V"] = V_shape
    g["W"] = keep_main(smooth(union(cut(V_shape, rp("N1", [(500, 120), (900, 120), (900, -400), (500, -400)])),
                                    xf(V_shape, dx=320, slanted=False)), 1.6))
    # X: the R leg without its bowl junction, stretched to the full height, across the T stem
    X_leg = cr("R1", [(200, 250), (330, 250), (680, -40), (680, -300), (400, -300), (160, 150)])
    # round 5b: X and Y stand on the traced I stem (the T stem alone was a hair next to the corrected letters)
    il, ir = span(I1, 640)
    g["X"] = union(I1, place(xf(X_leg, sx=1.4, sy=1.75), il - 350, 700, "tl"))
    g["Y"] = union(I1, place(xf(K_leg, sx=1.0, sy=.72), il - 340, 715, "tl"))
    I_body = cr("I1", [(-60, 620), (460, 620), (460, -400), (-60, -400)])   # the I stem without its slashed top
    Z_diag = xf(I_body, sy=.95, rot=-17, slanted=False)
    g["Z"] = union(place(xf(T_bar, sx=.6, sy=.8), 140, 610, "bl"), place(Z_diag, 320, 20, "b"),
                   place(xf(E_bot, sx=1.05), 30, -20, "bl"))

    # ---- digits ----
    g["zero"] = xf(O3, sx=.74, sy=.97)
    g["one"] = union(I1, place(xf(E_mid, sx=.6, sy=.6, rot=28, slanted=False), il + 40, 700, "tr"))
    top2 = xf(arc2, sx=1.05, sy=.9, about=(rx("R1", 250), 722))
    t0, t1 = span(top2, 460)
    diag2 = xf(cr("T1", [(250, 700), (650, 700), (300, 0), (60, 0)]), sy=.7, rot=-14, slanted=False)
    g["two"] = union(top2, place(diag2, t1 + 20, 480, "tr"), place(xf(E_bot, sx=.9), 30, -20, "bl"))
    g["three"] = union(place(xf(Cm, sx=.62, sy=.47), 60, 330, "bl"), place(xf(Cm, sx=.73, sy=.57), 20, -6, "bl"))
    four_diag = place(xf(cr("T1", [(250, 700), (650, 700), (380, 190), (100, 190)]), rot=-24, slanted=False), 30, 195, "bl")
    _, d_top = span(four_diag, four_diag.bbox(.5)[3] - 10)
    four_stem = place(xf(I1, sx=.8, sy=.98), d_top - 175, 705, "tl")
    g["four"] = union(four_diag, place(xf(E_mid, sx=1.6, sy=.9), 20, 230, "ml"), four_stem)
    g["five"] = union(place(xf(T_bar, sx=.42, sy=.75), 160, 640, "bl"),
                      place(xf(cr("I1", [(150, 760), (460, 760), (370, 380), (150, 380)]), sy=.85), 150, 390, "bl"),
                      place(xf(Cm, sx=.73, sy=.58), 20, -6, "bl"))
    g["six"] = union(xf(C1, sx=.75, sy=.94), place(xf(O3, sx=.45, sy=.5), 150, 10, "bl"))
    g["seven"] = union(place(xf(T_bar, sx=.66, sy=.9), 130, 650, "bl"), place(I_body, 75, -200, "bl"))
    g["eight"] = union(place(xf(O3, sx=.66, sy=.5), 200, 360, "bl"), place(xf(O2, sx=.95, sy=.55), 50, -50, "bl"))
    g["nine"] = union(place(xf(O3, sx=.7, sy=.55), 160, 330, "bl"),
                      place(cr("I1", [(-60, 450), (330, 450), (330, -300), (-60, -300)]), 410, 450, "tr"))

    # ---- punctuation ----
    def at(p, x, y, a="bl"):
        return place(p, x, y, a)
    g["period"] = at(dot, 60, 0)
    comma = xf(acute, sx=.7, sy=.85, slanted=False)
    g["comma"] = at(comma, 30, -130)
    g["colon"] = union(at(dot, 60, 0), at(dot, 130, 330))
    g["semicolon"] = union(at(comma, 30, -130), at(dot, 130, 330))
    bang = cr("I1", [(150, 760), (460, 760), (330, 200), (110, 200)])
    g["exclam"] = union(bang, at(dot, 60, 0))
    g["exclamdown"] = xf(g["exclam"], rot=180, slanted=False, dy=560)
    q_arc = xf(arc2, sx=.85, sy=.85, about=FRAME["R1"](250, 760))
    qa0, qa1 = span(q_arc, 470)
    q_stem = cr("I1", [(60, 470), (420, 470), (330, 170), (40, 170)])
    sx0, sx1 = span(q_stem, 450)
    q = union(q_arc, xf(q_stem, dx=qa1 - 40 - sx1, dy=10, slanted=False))
    qd0, _ = span(q, 200)
    g["question"] = union(q, at(dot, qd0 - 40, 0))
    g["questiondown"] = xf(g["question"], rot=180, slanted=False, dy=560)
    g["hyphen"] = at(xf(E_mid, sx=.85, sy=.8), 40, 250)
    g["plus"] = union(at(xf(E_mid, sx=.8, sy=.75), 40, 260),
                      place(xf(I2, sx=.8, sy=.82), 165, -10, "b"))
    small_o = xf(O3, sx=.3, sy=.36)
    g["percent"] = union(at(small_o, 110, 430), xf(T_stem, sx=.9, sy=.95), at(small_o, 330, -20))
    g["ampersand"] = union(place(xf(O3, sx=.38, sy=.45), 210, 390, "bl"),
                           place(xf(C1, sx=.52, sy=.56), 40, -10, "bl"),
                           place(xf(R_leg, sx=.85, sy=1.0), 200, 430, "tl"))
    g["slash"] = T_stem
    cx = O2.bbox(.5)
    mid = (cx[0] + cx[2]) / 2
    g["parenleft"] = xf(crop(O2, [(-60, 900), (mid + 40, 900), (mid - 60, -200), (-60, -200)]), sy=1.12, about=(0, 0))
    g["parenright"] = xf(crop(O2, [(mid + 40, 900), (600, 900), (600, -200), (mid - 60, -200)]), sy=1.12, about=(0, 0))
    tick = xf(acute, sx=1.1, sy=1.25, rot=10, slanted=False)
    g["quotesingle"] = place(tick, 60, 470, "bl")
    g["quotedbl"] = union(place(tick, 40, 470, "bl"), place(xf(tick, sx=.92, sy=.95, slanted=False), 190, 485, "bl"))
    sl = xf(T_stem, sx=.6, sy=.62)
    g["numbersign"] = union(at(sl, 40, -30), at(sl, 260, -20), at(xf(E_mid, sx=1.35, sy=.7), 30, 340), at(xf(E_mid, sx=1.3, sy=.7), 0, 140))
    mu_body = xf(g["U"], sx=.92, sy=.8, about=(0, 0))
    mu_l, _ = span(mu_body, 260)
    mu_tail = crop(T_stem, [(-80, 420), (480, 420), (480, -380), (-80, -380)])
    tx, _ = span(mu_tail, 380)
    g["mu"] = union(mu_body, xf(mu_tail, dx=mu_l + 15 - tx, dy=-80, slanted=False))
    g["periodcentered"] = at(dot, 110, 300)

    # ---- marks ----
    g["_acute"] = acute
    g["_tilde"] = xf(E_mid, sx=.85, sy=.55)
    bigdot = xf(dot, sx=1.1, sy=1.1, slanted=False)
    g["_dieresis"] = union(at(bigdot, 0, 0), at(bigdot, 170, 10))
    return g, dict(R_stem=R_stem, R_bowl=R_bowl, R_noleg=R_noleg, R_leg=R_leg, N_left=N_left, V_shape=V_shape,
                   T_stem=T_stem, T_bar=T_bar, E_mid=E_mid, E_bot=E_bot, A_nobar=A_nobar, dot=dot)
