"""Turn the Craven Quad floor plans (PDF, drawn at 1/8 inch to the foot) into src/levels/duke/craven.json.

    python3 tools/gen_craven.py path/to/craven-floor-plans.pdf

Needs pymupdf, shapely, numpy and opencv-python-headless. Everything is written in campus coordinates
(metres, Chapel at the origin): outline and windows for the whole quad, and the inside walls, doors and
room numbers of houses E and F.
"""
import json, os, re, sys
import numpy as np, cv2, pymupdf
from shapely.geometry import box, Polygon, LineString, Point, MultiPolygon
from shapely.affinity import affine_transform
from shapely.ops import unary_union

S = 0.3048 / 9                     # metres per PDF point at 1/8" = 1'-0"
X0, Y0, Z0, XL = -207.28, 3526.4, 210.4, 490   # plan y=Y0 is the outer face of wing AA; plan x=XL the quad front of house F
PAGES = {1: 2, 2: 3, 3: 4}
SHIFT = {2: (0, 0)}                # each sheet sits a little differently on its page
REGION = box(-235.8, 200, -183.1, 224.6)   # houses E and F
doc = pymupdf.open(sys.argv[1])
geoms = lambda g: list(g.geoms) if hasattr(g, 'geoms') else ([] if g.is_empty else [g])

def read(page):
    grey, ink = [], []
    for g in page.get_drawings():
        f = g['fill']
        if g['type'] == 'f' and f and abs(f[0] - .77) < .03:
            pts = []
            for it in g['items']:
                if it[0] == 're': grey.append(box(it[1].x0, it[1].y0, it[1].x1, it[1].y1))
                elif it[0] == 'qu': q = it[1]; grey.append(Polygon([(p.x, p.y) for p in (q.ul, q.ur, q.lr, q.ll)]).buffer(0))
                elif it[0] == 'l':
                    if not pts: pts.append((it[1].x, it[1].y))
                    pts.append((it[2].x, it[2].y))
            if len(pts) > 3: grey.append(Polygon(pts).buffer(0))
        elif g['type'] == 's' and (g['width'] or 0) > .7:
            ink += [LineString([(it[1].x, it[1].y), (it[2].x, it[2].y)]) for it in g['items'] if it[0] == 'l' and it[1] != it[2]]
    return unary_union(grey), ink

def raster(u, r=2):
    im = np.zeros((4000, 2000), np.uint8)
    for p in geoms(u):
        cv2.fillPoly(im, [np.int32((np.array(p.exterior.coords) - [150, 2500]) * r)], 255)
        for h in p.interiors: cv2.fillPoly(im, [np.int32((np.array(h.coords) - [150, 2500]) * r)], 0)
    return im

raw = {f: read(doc[p]) for f, p in PAGES.items()}
ref = raster(raw[2][0])[800:3400, 250:1700]
for f in (1, 3):
    m = cv2.matchTemplate(cv2.copyMakeBorder(raster(raw[f][0]), 300, 300, 300, 300, cv2.BORDER_CONSTANT), ref, cv2.TM_CCORR_NORMED)
    _, v, _, l = cv2.minMaxLoc(m); SHIFT[f] = ((l[0] - 550) / 2, (l[1] - 1100) / 2)

def world(f):
    ox, oy = SHIFT[f]
    return [0, -S, S, 0, X0 + (oy + Y0) * S, Z0 - (ox + XL) * S]
walls = {f: affine_transform(raw[f][0].buffer(.05).buffer(-.05), world(f)) for f in PAGES}

# ---- outline: walls with windows and doors closed up, filled in, buttress stubs shaved off
# canted bays are nearly all glass, so close them by hand; the last patch is the arch beside house X
BAYS = [Polygon(p) for p in (
    [(-206.03, 211), (-206.03, 210.4), (-206.96, 209.6), (-208.94, 209.6), (-209.84, 210.4), (-209.84, 211)],
    [(-110.9, 215.4), (-110.9, 214.7), (-111.9, 213.9), (-114.7, 213.9), (-115.7, 214.7), (-115.7, 215.4)],
    [(-142.3, 215.4), (-142.3, 214.7), (-143.2, 213.8), (-144.9, 213.8), (-145.85, 214.7), (-145.85, 215.4)],
    [(-182.5, 259.2), (-182.5, 268), (-188.5, 268), (-188.5, 259.2)])] + [box(-116, 214.8, -110.5, 219), box(-146, 214.8, -142, 219), box(-210, 210.5, -205.9, 215)]
def outline(f):
    u = unary_union([walls[f], *BAYS]).buffer(.95, join_style=2).buffer(-.95, join_style=2)
    big = max(geoms(u), key=lambda p: Polygon(p.exterior).area)
    solid = Polygon(big.exterior, [h for h in big.interiors if Polygon(h).area > 600])
    solid = solid.buffer(-.5, join_style=2).buffer(.5, join_style=2)
    return max(geoms(solid), key=lambda p: p.area)
def tidy(ring):                    # snap to the plan's grid, drop jogs under 15 cm
    p = [list(q) for q in LineString(ring).simplify(.12).coords[:-1]]
    for _ in range(3):
        for i in range(len(p)):
            a, b = p[i - 1], p[i]
            if abs(a[0] - b[0]) < .2 and abs(a[1] - b[1]) > .4: a[0] = b[0] = (a[0] + b[0]) / 2
            elif abs(a[1] - b[1]) < .2 and abs(a[0] - b[0]) > .4: a[1] = b[1] = (a[1] + b[1]) / 2
    return [[round(v, 2) for v in q] for q in LineString(p + [p[0]]).simplify(.05).coords[:-1]]
O = outline(2)
rings = [tidy(O.exterior.coords)] + [tidy(h.coords) for h in O.interiors]
ccw = lambda r: sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:] + r[:1])) > 0

# ---- windows: gaps cut through the outer wall, grouped into lights
windows = {}
for f in PAGES:
    out = []; w = walls[f].buffer(.01)
    for r in rings:
        n = len(r)
        for i in range(n):
            a, b = np.array(r[i]), np.array(r[(i + 1) % n]); L = np.hypot(*(b - a))
            if L < .8: continue
            d = (b - a) / L; nrm = np.array([-d[1], d[0]])
            if O.contains(Point(*(a + d * L / 2 + nrm * .2))): nrm = -nrm
            for depth in (.27, .14, .4):
                line = LineString([a - nrm * depth, b - nrm * depth])
                gaps = [g for g in geoms(line.difference(w)) if .3 < g.length < 1.3]
                if gaps: break
            s = sorted((line.project(Point(g.coords[0])), line.project(Point(g.coords[-1]))) for g in gaps)
            grp = []
            for g in s:
                g = (min(g), max(g))
                if grp and g[0] - grp[-1][-1][1] < .42: grp[-1].append(g)
                else: grp.append([g])
            for g in grp:
                u0, u1 = g[0][0], g[-1][1]; c = a + d * (u0 + u1) / 2
                if len(g) == 1 and g[0][1] - g[0][0] > .8: continue      # a doorway
                out.append([round(float(c[0]), 2), round(float(c[1]), 2), round(float(nrm[0]), 2), round(float(nrm[1]), 2), round(u1 - u0, 2), len(g)])
    windows[f] = out

# ---- inside E and F: solid walls as rectangles
def rects(g, area=.004):
    """Cut a rectilinear region into axis-aligned boxes."""
    out = []
    for p in geoms(g):
        if p.area < area: continue
        xs = sorted({round(c[0], 2) for r in [p.exterior, *p.interiors] for c in r.coords}); zs = sorted({round(c[1], 2) for r in [p.exterior, *p.interiors] for c in r.coords})
        q = lambda v: [v[0]] + [b for a, b in zip(v, v[1:]) if b - a > .012]
        xs, zs = q(xs), q(zs); from shapely.prepared import prep; P = prep(p)
        cell = np.array([[P.contains(Point((a + b) / 2, (c + d) / 2)) for c, d in zip(zs, zs[1:])] for a, b in zip(xs, xs[1:])], bool).reshape(len(xs) - 1, len(zs) - 1)
        while cell.any():
            best = None
            for i, j in zip(*np.nonzero(cell)):
                if (i and cell[i - 1, j]) and (j and cell[i, j - 1]): continue
                hi = cell.shape[1]; k = i
                while k < cell.shape[0] and cell[k, j]:
                    e = j
                    while e < hi and cell[k, e]: e += 1
                    hi = e; ar = (xs[k + 1] - xs[i]) * (zs[hi] - zs[j]); k += 1
                    if best is None or ar > best[0]: best = (ar, i, j, k, hi)
            if best is None: break
            _, i, j, k, e = best; cell[i:k, j:e] = False
            if best[0] > area: out.append([round(v, 2) for v in (xs[i], zs[j], xs[k], zs[e])])
    return out
inner = {}; parts = {}; labels = {}
for f in PAGES:
    ink = unary_union([affine_transform(l, world(f)) for l in raw[f][1]]).intersection(REGION)
    thick = ink.buffer(.1, join_style=2).buffer(-.07, join_style=2).buffer(-.04, join_style=2).buffer(.04, join_style=2)   # double lines are new partitions
    solid = unary_union([walls[f].intersection(REGION).intersection(O.buffer(.05)), thick])
    inner[f] = rects(solid.simplify(.01))
    parts[f] = [[round(v, 2) for v in l.bounds] for l in geoms(ink.difference(solid.buffer(.03))) if l.length > .55 and min(l.bounds[2] - l.bounds[0], l.bounds[3] - l.bounds[1]) < .02]
    labels[f] = []
    for w in doc[PAGES[f]].get_text('words'):
        if not re.fullmatch(r'[EF]\d{3}T?', w[4]): continue
        ox, oy = SHIFT[f]; cx, cy = (w[0] + w[2]) / 2, (w[1] + w[3]) / 2
        labels[f].append([w[4], round(X0 - (cy - oy - Y0) * S, 2), round(Z0 + (cx - ox - XL) * S, 2)])

# ---- doors off the corridors (each tagged with the room it serves) and the clear floor of each room
CORR = [('z', 214.97, -1), ('z', 216.33, 1), ('x', -189.72, 1), ('x', -191.2, -1)]
doors = {}; clear = {}
for f in PAGES:
    solid = unary_union([box(*w) for w in inner[f]]); doors[f] = []; clear[f] = []; pairs = []
    for ax, v, side in CORR:
        line = LineString([(-235, v), (-183.3, v)]) if ax == 'z' else LineString([(v, 205.8), (v, 214.8)])
        for g in geoms(line.difference(solid)):
            if not .75 < g.length < 1.25: continue
            m = g.interpolate(.5, normalized=True); k = len(doors[f])
            doors[f].append([round(m.x, 2), round(m.y, 2), ax, side, round(g.length, 2), ''])
            for n, x, z in labels[f]:
                away = (z - v if ax == 'z' else x - v) * side; along = abs(x - m.x) if ax == 'z' else abs(z - m.y)
                if 0 < away < 5 and along < 3.2: pairs.append((along, k, n))
    used = set()
    for along, k, n in sorted(pairs):  # closest door and label first
        if n not in used and not doors[f][k][5]: doors[f][k][5] = n; used.add(n)
    grown = solid.buffer(.48, join_style=2).buffer(-.48, join_style=2)
    space = O.intersection(REGION).buffer(-.55, join_style=2).difference(grown).difference(box(-236, 214.9, -183, 216.4))
    for n, x, z in labels[f]:
        c = [p for p in geoms(space) if p.buffer(.05).contains(Point(x, z))]
        if not c: continue
        rs = [q for q in rects(c[0].simplify(.03), .5) if (q[2] - q[0]) * (q[3] - q[1]) > 3]
        if rs: clear[f].append([n, *max(rs, key=lambda q: (q[2] - q[0]) * (q[3] - q[1]))])

out = dict(doors=doors, clear=clear, rings=[r if ccw(r) else r[::-1] for r in rings], windows=windows, walls=inner, partitions=parts)
path = os.path.join(os.path.dirname(__file__), '../src/levels/duke/craven.json')
json.dump(out, open(path, 'w'), separators=(',', ':'))
for f in PAGES: print(f, 'doors', [d[5] for d in doors[f]], '\n  clear', [(c[0], round(c[3] - c[1], 1), round(c[4] - c[2], 1)) for c in clear[f]])
print('shift', SHIFT, '| ring', [len(r) for r in rings], '| windows', {f: len(w) for f, w in windows.items()}, '| walls', {f: len(w) for f, w in inner.items()}, '| partitions', {f: len(w) for f, w in parts.items()}, '|', os.path.getsize(path), 'bytes')
