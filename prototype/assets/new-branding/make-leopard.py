# PROTOTYPE helper: regenerates the leopard tiles (seamless 480x480).
#   leopard-spots.svg  black spots only, transparent
#   leopard-wrap.svg   brand yellow with the foil rims cut out as holes; pages put an animated
#                      CSS gradient (--foil) underneath so the rims shimmer (SVG-internal animation
#                      does not run when an SVG is used as an image)
#   leopard-tile.svg   static all-in-one (rims in a fixed blue, transparent bg) for inline <pattern>s
# Run: python3 make-leopard.py
import math, random

W = H = 480
SPOT = "#111"
GAP = 7            # minimum clear space between spots (tile units)
COUNT = 86


def base_polygon(R, rnd):
    """Blunt, slightly angular spot: 5-8 corners, edges bowed a little, corners softened later."""
    k = rnd.randint(5, 8)
    sx = rnd.uniform(.68, 1.42)
    rot = rnd.uniform(0, 6.28)
    a0 = rnd.uniform(0, 6.28)
    angs = sorted(a0 + (i + rnd.uniform(-.28, .28)) * 2 * math.pi / k for i in range(k))
    corners = []
    for a in angs:
        r = R * rnd.uniform(.68, 1.12)
        corners.append((math.cos(a) * r, math.sin(a) * r))
    pts = []
    for i in range(k):                       # corner, then a bowed edge midpoint
        p, q = corners[i], corners[(i + 1) % k]
        pts.append(p)
        mx, my = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
        L = math.hypot(mx, my) or 1
        bow = rnd.uniform(-.05, .12) * R
        pts.append((mx + mx / L * bow, my + my / L * bow))
    out = []
    for x, y in pts:
        x, y = x * sx, y / sx
        out.append((x * math.cos(rot) - y * math.sin(rot), x * math.sin(rot) + y * math.cos(rot)))
    return out


def rounded_path(pts, dx=0.0, dy=0.0, k=1.0, cut=.36):
    """Closed path with quadratic-rounded corners: straight-ish edges, soft (not sharp) corners."""
    cx = sum(p[0] for p in pts) / len(pts)
    cy = sum(p[1] for p in pts) / len(pts)
    P = [(cx + (x - cx) * k + dx, cy + (y - cy) * k + dy) for x, y in pts]
    n = len(P)
    lerp = lambda a, b, t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    seg = []
    for i in range(n):
        prev, cur, nxt = P[i - 1], P[i], P[(i + 1) % n]
        seg.append((lerp(cur, prev, cut), cur, lerp(cur, nxt, cut)))
    d = f"M{seg[0][2][0]:.1f},{seg[0][2][1]:.1f}"
    for i in range(1, n + 1):
        a, c, b = seg[i % n]
        d += f"L{a[0]:.1f},{a[1]:.1f}Q{c[0]:.1f},{c[1]:.1f} {b[0]:.1f},{b[1]:.1f}"
    return d + "Z"


def outline(shapes, step=3.0):
    """Densified outline points of a (possibly multi-lobe) spot, for collision checks."""
    out = []
    for pts in shapes:
        n = len(pts)
        for i in range(n):
            p, q = pts[i], pts[(i + 1) % n]
            m = max(1, int(math.hypot(q[0] - p[0], q[1] - p[1]) / step))
            out += [(p[0] + (q[0] - p[0]) * t / m, p[1] + (q[1] - p[1]) * t / m) for t in range(m)]
    return out


def inside(pt, pts):
    x, y = pt
    c = False
    for i in range(len(pts)):
        (x1, y1), (x2, y2) = pts[i - 1], pts[i]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


rnd = random.Random(29)
placed = []   # (x, y, shapes, outline, bound)
OFFS = [(ox, oy) for ox in (-W, 0, W) for oy in (-H, 0, H)]
for attempt in range(60000):
    if len(placed) >= COUNT:
        break
    R = rnd.uniform(10, 34)
    shapes = [base_polygon(R, rnd)]
    if R > 19 and rnd.random() < .33:                      # two-lobed spot
        a = rnd.uniform(0, 6.28)
        lob = base_polygon(R * rnd.uniform(.42, .6), rnd)
        shapes.append([(x + math.cos(a) * R * .72, y + math.sin(a) * R * .72) for x, y in lob])
    ol = outline(shapes)
    bound = max(math.hypot(x, y) for x, y in ol)
    x, y = rnd.uniform(0, W), rnd.uniform(0, H)
    ok = True
    for px, py, pshapes, pol, pb in placed:
        for ox, oy in OFFS:
            qx, qy = px + ox, py + oy
            dist = math.hypot(x - qx, y - qy)
            if dist > bound + pb + GAP:
                continue
            # precise check: outline distance + containment
            near = min((ax + x - bx - qx) ** 2 + (ay + y - by - qy) ** 2 for ax, ay in ol[::2] for bx, by in pol[::2])
            if near < GAP ** 2 or any(inside((x - qx, y - qy), s) for s in pshapes) or any(inside((qx - x, qy - y), s) for s in shapes):
                ok = False
                break
        if not ok:
            break
    if ok:
        placed.append((x, y, shapes, ol, bound))

spots, rims = [], []
for i, (x, y, shapes, _, _) in enumerate(placed):
    has_rim = random.Random(i * 31).random() < .6           # only some spots catch the foil
    for ox, oy in OFFS:
        X, Y = x + ox, y + oy
        if -70 < X < W + 70 and -70 < Y < H + 70:
            for s in shapes:
                p = [(X + a, Y + b) for a, b in s]
                spots.append(rounded_path(p))
                if has_rim:
                    rims.append(rounded_path(p, dx=-2.1, dy=-1.8, k=1.04))   # foil peeks out up-left


RIM_D = "".join(rims)
SPOT_D = "".join(spots)
YELLOW = "#FCEF00"
head = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
open("leopard-spots.svg", "w").write(f'{head}<path fill="{SPOT}" d="{SPOT_D}"/></svg>')
open("leopard-wrap.svg", "w").write(
    f'{head}<defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="{W}" height="{H}">'
    f'<rect width="{W}" height="{H}" fill="#fff"/><path fill="#000" d="{RIM_D}"/></mask></defs>'
    f'<rect width="{W}" height="{H}" fill="{YELLOW}" mask="url(#m)"/></svg>')
open("leopard-tile.svg", "w").write(
    f'{head}<defs><linearGradient id="f" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="240" y2="240" spreadMethod="repeat">'
    f'<stop offset="0" stop-color="#1B2F8F"/><stop offset=".3" stop-color="#2F6BFF"/><stop offset=".45" stop-color="#8FE6FF"/>'
    f'<stop offset=".65" stop-color="#7A5CFF"/><stop offset="1" stop-color="#1B2F8F"/></linearGradient></defs>'
    f'<path fill="url(#f)" d="{RIM_D}"/><path fill="{SPOT}" d="{SPOT_D}"/></svg>')
print(len(placed), "spots")
