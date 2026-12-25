"""Generates the overworld of Animal Land as seen from a plane: a 24 x 24 km tileable
"satellite photo" of a snowy winter landscape at night.

Writes (all tileable, so the world wraps around seamlessly):
  public/textures/world_c.jpg   4096 px colour (albedo) map, ~5.9 m per pixel
  public/textures/world_l.jpg   4096 px night lights (city streets, windows, roads, lava)
  public/textures/world_n.jpg   2048 px terrain normals (R = x, G = z) and B = water mask
  public/textures/world_h.png   1024 px heights, 16 bit split over R (high) and G (low); B = water
  src/worlddata.js              shared layout (destinations, city grid, campus buildings, towns)

Run: python tools/gen_world.py   (numpy, scipy, pillow)
"""
import os
import json
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, zoom, map_coordinates
from scipy.spatial import cKDTree

OUT = os.environ.get('OUT', 'public/textures')
SRC = os.environ.get('SRC', 'src/worlddata.js')
W = 24000.0           # metres per world tile
N = 4096              # colour / lights resolution
NH = 2048             # height working resolution
HMIN, HMAX = -300.0, 2900.0

CITY = (7200.0, 7400.0)
UNI = (17200.0, 6400.0)
VOLC = (17600.0, 17400.0)
OBS = (VOLC[0] - 150.0, VOLC[1] - 1250.0)    # observatory on the north flank
MTN = (6400.0, 17200.0)                      # Frostpaw summit + lodge
SEAS = [(12200.0, 12000.0, 4300.0, 'Great Meow Sea'), (0.0, 0.0, 3700.0, 'Frozen Purrth Sea')]
CITY_BLOCK, CITY_STREET, CITY_R = 150.0, 22.0, 2700.0

rng = np.random.default_rng(2024)


def norm(x):
    x = x - x.min()
    return (x / (x.max() + 1e-9)).astype(np.float32)


def noise(n, beta, seed, lo=0.0, hi=None):
    r = np.random.default_rng(seed)
    F = np.fft.fft2(r.standard_normal((n, n)).astype(np.float32))
    f = np.fft.fftfreq(n) * n
    fr = np.sqrt(f[:, None] ** 2 + f[None, :] ** 2)
    fr[0, 0] = 1
    F = F / fr ** beta
    if lo:
        F[fr < lo] = 0
    if hi:
        F = F * np.exp(-(fr / hi) ** 2)
    F[0, 0] = 0
    return norm(np.real(np.fft.ifft2(F)))


def grid(n):
    c = (np.arange(n, dtype=np.float32) + 0.5) / n * W
    return np.meshgrid(c, c)     # X (columns), Z (rows)


def wd(X, Z, p):
    dx = (X - p[0] + W / 2) % W - W / 2
    dz = (Z - p[1] + W / 2) % W - W / 2
    return np.sqrt(dx * dx + dz * dz)


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def up(a, n=N):
    """Upsample a tileable NH field to n with wrap-around bilinear filtering."""
    k = n // a.shape[0]
    if k == 1:
        return a
    yy = (np.arange(n, dtype=np.float32) + 0.5) / k - 0.5
    Y, X = np.meshgrid(yy, yy, indexing='ij')
    return map_coordinates(a, [Y, X], order=1, mode='grid-wrap').astype(np.float32)


print('heights…')
X, Z = grid(NH)
n1 = noise(NH, 2.3, 1)
n2 = noise(NH, 1.7, 2, lo=6)
coastn = noise(NH, 1.9, 3, lo=2)
seaness = np.full((NH, NH), -1e9, np.float32)
for sx, sz, sr, _ in SEAS:
    seaness = np.maximum(seaness, sr - wd(X, Z, (sx, sz)))
seaness = seaness + (coastn - 0.5) * 2600 + (n2 - 0.5) * 900
# a few lakes
lakes = []
for i in range(9):
    for _ in range(50):
        p = (rng.random() * W, rng.random() * W)
        far = all(np.hypot(*(((np.array(p) - np.array(q)) + W / 2) % W - W / 2)) > 3500 for q in (CITY, UNI, VOLC, MTN, OBS))
        if far:
            break
    r = 250 + rng.random() * 550
    lakes.append((p[0], p[1], r))
    seaness = np.maximum(seaness, r - wd(X, Z, p) * (0.6 + 0.9 * n2) + (coastn - 0.5) * r * 2.0)

dc, du, dv, dm = (wd(X, Z, p) for p in (CITY, UNI, VOLC, MTN))
land = 10 + 110 * n1 ** 1.6 + 45 * n2
land = 1.5 + land * sstep(0, 1800, -seaness)   # shores slope gently down to sea level
# Frostpaw Peaks: ridged mountains with the lodge summit
ridge = 1 - np.abs(noise(NH, 1.75, 5, lo=3, hi=45) * 2 - 1)
mm = np.exp(-(dm / 6200) ** 2)
land += mm * (250 + 1450 * ridge ** 2.4) + 1150 * np.exp(-(dm / 1700) ** 2)
# Big Lion's Volcano: a volcanic cone with a crater and gullies
ang = np.arctan2((Z - VOLC[1] + W / 2) % W - W / 2, (X - VOLC[0] + W / 2) % W - W / 2)
gully = 1 + 0.07 * np.sin(ang * 23 + n2 * 6) * sstep(300, 1500, dv)
cone = 1450 * np.exp(-(dv / 2500) ** 1.55) * gully
cone -= 230 * np.clip(1 - (dv / 420) ** 2, 0, 1)
land = np.maximum(land, cone + 40 * n2)
# flat ground for the city and the campus
land = land + (22 - land) * sstep(CITY_R + 900, CITY_R - 300, dc)
land = land + (70 - land) * sstep(1500, 800, du)
# mountains come down to the shore as slopes: without this they end in cliffs hundreds of metres high that are a
# single height sample wide, which no mesh or texture can draw well
rough = land    # (the towns were laid out on this)
land = 1.5 + (land - 1.5) * sstep(-150, 2400, -seaness)
water = seaness > 0
depth = -6 - 170 * sstep(0, 2600, seaness)
H = np.where(water, depth, np.maximum(land, 2)).astype(np.float32)
H = gaussian_filter(H, 0.8, mode='wrap')


# ------------------------------------------------------------ paths (rivers, roads, lava)
def hs(p, Hs):
    i = (p[1] / W * NH - 0.5) % NH
    j = (p[0] / W * NH - 0.5) % NH
    return map_coordinates(Hs, [[i], [j]], order=1, mode='grid-wrap')[0]


Hs = gaussian_filter(H, 6, mode='wrap')
gz, gx = np.gradient(Hs, W / NH)
Htown = gaussian_filter(np.where(water, depth, np.maximum(rough, 2)).astype(np.float32), 6.05, mode='wrap')


def downhill(start, steps=900, step=45, meander=0.6, seed=0, goal=None):
    """A winding path: heads for `goal` (or the nearest sea), bending a little downhill."""
    r = np.random.default_rng(seed)
    p = np.array(start, np.float64)
    pts = [p.copy()]
    ph = r.random() * 10
    f1, f2 = 0.05 + r.random() * 0.04, 0.17 + r.random() * 0.08
    for k in range(steps):
        if goal is not None:
            t = wrapvec(p, goal(p) if callable(goal) else goal)
        else:
            t = min((wrapvec(p, (sx, sz)) for sx, sz, _, _ in SEAS), key=np.linalg.norm)
        d = t / (np.linalg.norm(t) + 1e-9)
        i = int(p[1] / W * NH) % NH
        j = int(p[0] / W * NH) % NH
        g = -np.array([gx[i, j], gz[i, j]])
        gl = np.linalg.norm(g)
        if gl > 1e-3:
            d = d * 0.65 + 0.35 * g / gl
        d = d / np.linalg.norm(d)
        a = (np.sin(k * f1 + ph) * 0.7 + np.sin(k * f2 + ph * 2) * 0.3) * meander
        dd = np.array([d[0] * np.cos(a) - d[1] * np.sin(a), d[0] * np.sin(a) + d[1] * np.cos(a)])
        p = p + dd * step
        pts.append(p.copy())
        if hs(p, H) < -2:
            break
    return pts


def wrapvec(a, b):
    return ((np.array(b) - np.array(a)) + W / 2) % W - W / 2


rivers = []
for k in range(7):
    a = k / 7 * np.pi * 2 + 0.3
    s = (MTN[0] + np.cos(a) * 2500, MTN[1] + np.sin(a) * 2500)
    rivers.append(downhill(s, seed=k))
for k, s in enumerate([(UNI[0] + 3200, UNI[1] - 2600), (CITY[0] - 3600, CITY[1] - 1500), (21000.0, 11000.0)]):
    rivers.append(downhill(s, seed=20 + k, meander=0.8))

lavas = []
for k in range(7):
    a = k / 7 * np.pi * 2 + 0.6
    if abs(((a - (-np.pi / 2)) + np.pi) % (2 * np.pi) - np.pi) < 0.5:
        continue   # keep lava away from the observatory side
    s = (VOLC[0] + np.cos(a) * 380, VOLC[1] + np.sin(a) * 380)
    tgt = (VOLC[0] + np.cos(a) * 9000, VOLC[1] + np.sin(a) * 9000)
    lavas.append(downhill(s, steps=35 + int(rng.random() * 45), step=40, meander=0.45, seed=40 + k, goal=tgt))

# towns and the roads between them
NAMES = ['Pawston', 'Mittenford', 'Whiskerton', 'Tabby Falls', 'Purrington', 'Kittering', 'Meowbury', 'Clawdale',
         'Snowpaw', 'Tuxedo Bay', 'Calico Creek', 'Furbank', 'Nipton', 'Hollyhock', 'Mistletown']
towns = []
tries = 0
while len(towns) < len(NAMES) and tries < 5000:
    tries += 1
    p = (rng.random() * W, rng.random() * W)
    h = hs(p, Htown)
    if h < 6 or h > 380:
        continue
    if any(np.hypot(*(((np.array(p) - np.array(q)) + W / 2) % W - W / 2)) < 3200 for q in (CITY, UNI, VOLC, MTN)):
        continue
    if any(np.hypot(*(((np.array(p) - np.array(t['p'])) + W / 2) % W - W / 2)) < 2600 for t in towns):
        continue
    towns.append({'name': NAMES[len(towns)], 'p': p, 'r': 350 + rng.random() * 450})

nodes = [CITY, UNI, (OBS[0], OBS[1] - 2600), (MTN[0] + 3800, MTN[1] + 1200)] + [t['p'] for t in towns]


edges = set()
for i, a in enumerate(nodes):
    ds = sorted(((np.linalg.norm(wrapvec(a, b)), j) for j, b in enumerate(nodes) if j != i))
    for d, j in ds[:3]:
        if d < 9000:
            edges.add(tuple(sorted((i, j))))
roads = []
for i, j in edges:
    a = np.array(nodes[i])
    v = wrapvec(a, nodes[j])
    L = np.linalg.norm(v)
    n = int(L / 60) + 2
    t = np.linspace(0, 1, n)
    perp = np.array([-v[1], v[0]]) / L
    r = np.random.default_rng(i * 100 + j)
    wig = np.sin(t * np.pi) * (np.sin(t * (3 + r.random() * 4) + r.random() * 6) * L * 0.05)
    pts = a[None] + t[:, None] * v[None] + wig[:, None] * perp[None]
    wet = sum(hs(p, H) < 0 for p in pts[::4])
    if wet > 2:
        continue
    roads.append(pts)
# ski runs from the lodge down the mountain
skiruns = []
for k in range(5):
    a = np.pi * 0.15 + k * 0.32
    s = (MTN[0] + np.cos(a) * 200, MTN[1] + np.sin(a) * 200)
    skiruns.append(downhill(s, steps=90, step=45, meander=0.5, seed=70 + k, goal=(MTN[0] + 3800, MTN[1] + 1200)))

# Duke University campus: chapel + quads of gothic buildings (shared with the 3D model)
campus = []
cx, cz = UNI
campus.append({'x': cx, 'z': cz - 120, 'w': 30, 'd': 80, 'h': 26, 'kind': 'chapel'})
campus.append({'x': cx, 'z': cz - 70, 'w': 16, 'd': 16, 'h': 64, 'kind': 'tower'})
for q, (qx, qz) in enumerate([(cx, cz + 40), (cx + 190, cz - 20), (cx - 180, cz + 10)]):
    for side in range(4):
        L = 140 if side % 2 == 0 else 110
        for k in range(3):
            o = (k - 1) * (L / 3)
            if side == 0:
                b = (qx + o, qz - 70, L / 3 - 6, 16)
            elif side == 1:
                b = (qx + 75, qz + o * 0.8, 16, L / 3 - 6)
            elif side == 2:
                b = (qx + o, qz + 70, L / 3 - 6, 16)
            else:
                b = (qx - 75, qz + o * 0.8, 16, L / 3 - 6)
            if q == 0 and side == 0 and k == 1:
                continue    # opening toward the chapel
            campus.append({'x': b[0], 'z': b[1], 'w': b[2], 'd': b[3], 'h': 14 + (k == 1) * 4, 'kind': 'hall'})


# ------------------------------------------------------------ drawing helpers (N px, wrap)
def draw_paths(paths, width_m, n=N, value=255, img=None, dash=None):
    img = img or Image.new('L', (n, n), 0)
    g = ImageDraw.Draw(img)
    s = n / W
    wpx = max(1, int(round(width_m * s)))
    for pts in paths:
        pts = np.asarray(pts)
        # unwrap so lines don't jump across the tile
        un = [pts[0]]
        for p in pts[1:]:
            un.append(un[-1] + wrapvec(un[-1], p))
        un = np.array(un) * s
        for ox in (-n, 0, n):
            for oz in (-n, 0, n):
                q = [(x + ox, z + oz) for x, z in un]
                if dash:
                    for k in range(0, len(q) - 1, dash):
                        g.line(q[k:k + max(2, dash // 2)], fill=value, width=wpx)
                else:
                    g.line(q, fill=value, width=wpx, joint='curve')
    return img


def arr(img, sigma=0.6):
    a = np.asarray(img, np.float32) / 255
    return gaussian_filter(a, sigma, mode='wrap') if sigma else a


print('colour…')
XN, ZN = grid(N)
Hn = up(H)
waterN = up(water.astype(np.float32)) > 0.5
slope = up(np.hypot(*np.gradient(gaussian_filter(H, 1.0, mode='wrap'), W / NH)))
dcN, duN, dvN, dmN = (wd(XN, ZN, p) for p in (CITY, UNI, VOLC, MTN))

detail = noise(N, 0.9, 10, lo=40)
fine = noise(N, 0.5, 12, lo=300)
mid = up(noise(NH, 1.4, 13, lo=8))
col = np.zeros((N, N, 3), np.float32)
lights = np.zeros((N, N, 3), np.float32)

# snowfields
snow = np.array([0.80, 0.84, 0.90], np.float32)
col[:] = snow * (0.86 + 0.14 * detail[..., None]) * (0.94 + 0.08 * mid[..., None])

# farmland: snow-covered fields with hedgerows and darker ploughed patches
print('fields…')
fx, fz = 300.0, 190.0
gxp = np.arange(0, W, fx)
gzp = np.arange(0, W, fz)
P = np.array([(x, z) for x in gxp for z in gzp], np.float64)
P += (rng.random(P.shape) - 0.5) * np.array([fx, fz]) * 0.6
tree = cKDTree((P % W) / W, boxsize=1.0)
Xh, Zh = grid(NH)
warpx = (noise(NH, 2, 14) - 0.5) * 260
warpz = (noise(NH, 2, 15) - 0.5) * 260
q = np.stack([((Xh + warpx) % W).ravel() / W, ((Zh + warpz) % W).ravel() / W], 1)
d, idx = tree.query(q, k=2)
edge = ((d[:, 1] - d[:, 0]) * W).reshape(NH, NH)
fid = idx[:, 0].reshape(NH, NH)
fr = np.random.default_rng(5).random((len(P), 3)).astype(np.float32)
fieldv = fr[fid]
hedge = up(np.clip(1 - edge / 14, 0, 1))
fieldv = np.stack([up(fieldv[..., k]) for k in range(3)], -1)
farm = (1 - sstep(220, 380, Hn)) * (1 - waterN) * sstep(0.40, 0.5, up(noise(NH, 2.0, 17, lo=2)))
fcol = snow * (0.86 + 0.12 * fieldv[..., :1])
bare = (fieldv[..., 1:2] < 0.035).astype(np.float32)
fcol = fcol * (1 - bare) + bare * np.array([0.46, 0.43, 0.40]) * (0.85 + 0.3 * fieldv[..., 2:3]) * (0.7 + 0.5 * detail[..., None])
hedge *= (np.random.default_rng(6).random(len(P))[np.repeat(np.repeat(fid, N // NH, 0), N // NH, 1)] < 0.6)
fcol *= (1 - 0.35 * hedge[..., None])
col = col * (1 - farm[..., None] * 0.85) + fcol * farm[..., None] * 0.85

# forests: dark conifer canopies dusted with snow
print('forests…')
fn = up(noise(NH, 1.9, 11, lo=3))
fmask = fn + 0.22 * np.exp(-(duN / 4200) ** 2) + 0.15 * np.exp(-((dmN - 4500) / 2500) ** 2) - 0.25 * np.exp(-(dcN / 3600) ** 2)
forest = sstep(0.55, 0.62, fmask) * (1 - sstep(950, 1150, Hn)) * (1 - waterN) * sstep(2600, 4200, dvN)
forest *= 1 - sstep(0.62, 0.38, np.clip((duN - 780) / 800, 0, 1) + (mid - 0.5) * 1.1 + (detail - 0.5) * 0.7)  # a clearing with a ragged edge
crowns = norm(gaussian_filter(np.random.default_rng(16).random((N, N)).astype(np.float32), 0.9, mode='wrap'))
canopy = np.array([0.035, 0.05, 0.045], np.float32) * (0.5 + 1.0 * crowns[..., None])
snowcap = np.clip(crowns * 2.0 - 1.2, 0, 1)[..., None] * 0.35 + 0.08
fcol = canopy * (1 - snowcap) + snow * 0.85 * snowcap
edgef = sstep(0.0, 0.25, forest)    # thinner, patchier forest at the edges
forest = forest * edgef + (1 - edgef) * forest * (crowns > 0.55)
col = col * (1 - forest[..., None]) + fcol * forest[..., None]
# ski runs cut through the trees
ski = arr(draw_paths(skiruns, 45), 1.2)
col = col * (1 - ski[..., None]) + snow * 0.97 * ski[..., None]

# rock on steep slopes, wind-scoured ridges
rockc = np.array([0.30, 0.29, 0.28], np.float32) * (0.6 + 0.7 * detail[..., None])
rock = sstep(0.95, 1.5, slope + (fine - 0.5) * 0.5) * 0.9
col = col * (1 - rock[..., None]) + rockc * rock[..., None]

# Big Lion's Volcano: black basalt, ash, no snow near the top
basalt = np.array([0.07, 0.062, 0.06], np.float32) * (0.75 + 0.5 * detail[..., None])
vb = sstep(5200, 2200, dvN + (mid - 0.5) * 1800)
col = col * (1 - vb[..., None]) + basalt * vb[..., None]
lava = arr(draw_paths(lavas, 45), 1.0)
crust = np.array([0.18, 0.05, 0.03], np.float32)
col = col * (1 - lava[..., None]) + crust * lava[..., None]
crater = sstep(330, 200, dvN)
col = col * (1 - crater[..., None]) + crust * crater[..., None]
hot = np.clip(lava * (0.5 + fine * 1.2), 0, 1.2) + crater * (0.7 + 0.6 * fine)
lights += hot[..., None] * np.array([1.0, 0.36, 0.06], np.float32)

# water: dark, deeper offshore; sea ice in the frozen sea
print('water…')
deep = sstep(-10, -150, Hn)
wcol = np.array([0.035, 0.07, 0.09], np.float32) * (1 - deep[..., None]) + np.array([0.01, 0.022, 0.035], np.float32) * deep[..., None]
icy = np.exp(-(wd(XN, ZN, (0, 0)) / 3800) ** 2)
pts = rng.random((9000, 2))
it = cKDTree(pts, boxsize=1.0)
dd, ii = it.query(np.stack([XN.ravel() / W, ZN.ravel() / W], 1), k=2)
floe = (((dd[:, 1] - dd[:, 0]) * W).reshape(N, N) > 14 + 30 * np.random.default_rng(12).random(9000)[ii[:, 0]].reshape(N, N)).astype(np.float32)
floes = floe * (np.random.default_rng(8).random(9000)[ii[:, 0]].reshape(N, N) < icy * 1.3)
icec = snow * (0.75 + 0.2 * detail[..., None])
wcol = wcol * (1 - floes[..., None]) + icec * floes[..., None]
# lake ice
for lx, lz, lr in lakes:
    li = (wd(XN, ZN, (lx, lz)) < lr * 2.2)[..., None] * 0.9
    ice = np.array([0.50, 0.58, 0.66]) * (0.85 + 0.2 * mid[..., None]) * (1 - 0.3 * (fine[..., None] > 0.8))
    wcol = wcol * (1 - li) + ice * li
wm = waterN[..., None].astype(np.float32)
col = col * (1 - wm) + wcol * wm
# rivers (open dark water winding through the snow)
riv = arr(draw_paths(rivers, 26), 0.8) * (1 - waterN)
col = col * (1 - riv[..., None]) + np.array([0.02, 0.04, 0.05]) * riv[..., None]

# roads with streetlights near towns and the odd pair of headlights
print('roads & towns…')
rd = arr(draw_paths(roads, 14), 0.5) * (1 - waterN)
col = col * (1 - rd[..., None] * 0.85) + np.array([0.20, 0.20, 0.21]) * rd[..., None] * 0.85
rdots = arr(draw_paths(roads, 8, dash=3), 0)
near = np.zeros((N, N), np.float32)
for t in towns:
    near = np.maximum(near, np.exp(-(wd(XN, ZN, t['p']) / (t['r'] * 2.5)) ** 2))
near = np.maximum(near, np.exp(-(dcN / 5500) ** 2))
spark = (np.random.default_rng(9).random((N, N)) < 0.08).astype(np.float32)
lights += (rdots * spark * (0.25 + near * 0.9) * (1 - waterN))[..., None] * np.array([1.0, 0.66, 0.32])
cars = (np.random.default_rng(10).random((N, N)) < 0.004).astype(np.float32) * rd
lights += cars[..., None] * np.array([1.0, 0.95, 0.85]) * 0.8


def town_fabric(cxz, radius, block, street, rough, seed, core=1.0, angle=0.0):
    r = np.random.default_rng(seed)
    dx = (XN - cxz[0] + W / 2) % W - W / 2
    dz = (ZN - cxz[1] + W / 2) % W - W / 2
    d = np.sqrt(dx * dx + dz * dz)
    # ragged outline: suburbs straggle out along noise "fingers"
    edge_n = (mid - 0.5) * radius * 0.9 + (detail - 0.5) * radius * 0.7
    m = sstep(radius * 1.15, radius * 0.8, d + edge_n) * (1 - waterN)
    ca, sa = np.cos(angle), np.sin(angle)
    rx, rz = dx * ca - dz * sa, dx * sa + dz * ca
    lx = rx % block
    lz = rz % block
    bi = np.floor(rx / block).astype(np.int64)
    bj = np.floor(rz / block).astype(np.int64)
    h = (np.sin(bi * 12.9898 + bj * 78.233 + seed) * 43758.5453) % 1.0
    st = ((lx < street) | (lz < street)).astype(np.float32)
    avenue = (((bi % 4 == 0) & (lx < street * 1.8)) | ((bj % 4 == 0) & (lz < street * 1.8))).astype(np.float32)
    st = np.maximum(st, avenue)
    # buildings inside a block: subdivided roofs with gaps
    sub = block / 3
    sx = (lx % sub) / sub
    sz = (lz % sub) / sub
    gap = ((sx < 0.08) | (sz < 0.08)).astype(np.float32)
    hh = (np.sin(np.floor(rx / sub) * 7.1 + np.floor(rz / sub) * 3.7 + seed) * 9137.31) % 1.0
    roof = np.where(hh[..., None] < 0.55, snow * (0.62 + 0.25 * hh[..., None]), np.array([0.17, 0.17, 0.19]) * (0.7 + hh[..., None]))
    park = (h < 0.05)[..., None]
    roof = np.where(park, snow * 0.92 - crowns[..., None] * 0.35 * (crowns[..., None] > 0.55), roof)
    roof = roof * (1 - gap[..., None] * 0.5)
    streetc = np.array([0.15, 0.15, 0.17]) * (0.8 + 0.4 * fine[..., None])
    c = np.where(st[..., None] > 0, streetc, roof)
    a = m[..., None]
    lit = st * (0.55 + 0.45 * avenue) * (0.6 + 0.4 * core * np.exp(-(d / radius) ** 2) * 1.5)
    edge_st = st * ((lx < 3) | (lz < 3) | ((lx > street - 3) & (lx < street)) | ((lz > street - 3) & (lz < street)))
    win = (r.random((N, N)) < 0.05 + 0.08 * core * np.exp(-(d / radius) ** 2)) * (1 - st) * (~park[..., 0])
    xmas = (r.random((N, N)) < 0.03) * park[..., 0]
    # street lamps are points, not continuous lines
    lamps = (r.random((N, N)) < 0.22).astype(np.float32)
    lit = lit * (0.12 + 0.88 * lamps)
    edge_st = edge_st * (r.random((N, N)) < 0.15)
    L = (lit * 0.5 + edge_st * 0.35)[..., None] * np.array([1.0, 0.6, 0.26]) \
        + win[..., None] * np.array([1.0, 0.85, 0.6]) * 0.55 \
        + xmas[..., None] * np.where((r.random((N, N)) < 0.5)[..., None], np.array([1.0, 0.15, 0.1]), np.array([0.2, 1.0, 0.3]))
    return m, c, L * m[..., None]


print('city…')
m, c, L = town_fabric(CITY, CITY_R, CITY_BLOCK, CITY_STREET, 1.0, 1, core=1.6)
col = col * (1 - m[..., None]) + c * m[..., None]
lights += L * 0.9
for k, t in enumerate(towns):
    m, c, L = town_fabric(t['p'], t['r'], 60 + 30 * rng.random(), 9, 1.0, 50 + k, core=0.5, angle=rng.random() * np.pi)
    col = col * (1 - m[..., None]) + c * m[..., None]
    lights += L * 0.5

# campus: lawns, paths and stone halls with slate roofs
print('campus…')
cm = sstep(1000, 700, duN + (detail - 0.5) * 500 + (mid - 0.5) * 600) * (1 - waterN)
lawn = snow * (0.88 + 0.1 * detail[..., None])
col = col * (1 - cm[..., None] * 0.7) + lawn * cm[..., None] * 0.7
img = Image.new('L', (N, N), 0)
g = ImageDraw.Draw(img)
s = N / W
for b in campus:
    x0, z0 = (b['x'] - b['w'] / 2) * s, (b['z'] - b['d'] / 2) * s
    g.rectangle([x0, z0, x0 + b['w'] * s, z0 + b['d'] * s], fill=255)
bld = arr(img, 0.5)
paths = [[(UNI[0], UNI[1] + 600), (UNI[0], UNI[1] - 170)], [(UNI[0] - 300, UNI[1] + 30), (UNI[0] + 300, UNI[1] - 10)],
         [(UNI[0] + 190, UNI[1] - 20), (UNI[0] + 190, UNI[1] + 500)]]
pth = arr(draw_paths(paths, 10), 0.5)
col = col * (1 - pth[..., None]) + np.array([0.30, 0.28, 0.26]) * pth[..., None]
slate = np.array([0.20, 0.21, 0.24]) * (0.8 + 0.4 * detail[..., None])
col = col * (1 - bld[..., None]) + (slate * 0.6 + snow * 0.55 * fine[..., None] * 0.6) * bld[..., None]
glow = gaussian_filter(bld, 2.5, mode='wrap') - bld
lights += np.clip(glow, 0, 1)[..., None] * np.array([1.0, 0.75, 0.42]) * 1.2
lights += (pth * spark * 3)[..., None] * np.array([1.0, 0.8, 0.5])

# Observatory and lodge lights
for p, rad, amt in ((OBS, 40, 1.4), (MTN, 45, 1.6), ((MTN[0] + 3800, MTN[1] + 1200), 180, 0.8)):
    d = wd(XN, ZN, p)
    blob = np.exp(-(d / rad) ** 2) * (np.random.default_rng(11).random((N, N)) < 0.45)
    lights += blob[..., None] * np.array([1.0, 0.8, 0.5]) * amt
    col = col * (1 - (d < rad * 0.6)[..., None] * 0.6) + (d < rad * 0.6)[..., None] * 0.6 * np.array([0.3, 0.26, 0.22])

# a little large-scale variation (wind-blown snow, haze patches)
col *= (0.94 + 0.1 * mid)[..., None]


def save_jpg(a, path, q=88):
    a = np.clip(a, 0, 1) ** (1 / 2.2)
    Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(path, quality=q, optimize=True)


print('saving…')
os.makedirs(OUT, exist_ok=True)
save_jpg(col, f'{OUT}/world_c.jpg', 86)
save_jpg(np.clip(lights, 0, 1), f'{OUT}/world_l.jpg', 85)
# normals + water mask (2048)
Hn2 = gaussian_filter(H, 0.6, mode='wrap')
dz_, dx_ = np.gradient(Hn2, W / NH)
nrm = np.stack([-dx_, np.ones_like(dx_), -dz_], -1)
nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
wmask = gaussian_filter(water.astype(np.float32), 0.7, mode='wrap')
nimg = np.stack([nrm[..., 0] * 0.5 + 0.5, nrm[..., 2] * 0.5 + 0.5, wmask], -1)
Image.fromarray((np.clip(nimg, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/world_n.jpg', quality=92)
# heights (1024, 16 bit split)
Hd = H.reshape(1024, 2, 1024, 2).mean((1, 3))
wd_ = water.reshape(1024, 2, 1024, 2).mean((1, 3)) > 0.5
assert Hd.max() < HMAX, 'the summits would be cut off flat: raise HMAX'
u = np.clip((Hd - HMIN) / (HMAX - HMIN), 0, 1) * 65535
u = u.astype(np.uint16)
himg = np.stack([(u >> 8).astype(np.uint8), (u & 255).astype(np.uint8), (wd_ * 255).astype(np.uint8)], -1)
Image.fromarray(himg).save(f'{OUT}/world_h.png', optimize=True)

data = {
    'size': W, 'hmin': HMIN, 'hmax': HMAX,
    'city': {'x': CITY[0], 'z': CITY[1], 'block': CITY_BLOCK, 'street': CITY_STREET, 'radius': CITY_R},
    'uni': {'x': UNI[0], 'z': UNI[1], 'buildings': campus},
    'volcano': {'x': VOLC[0], 'z': VOLC[1]},
    'observatory': {'x': OBS[0], 'z': OBS[1]},
    'lodge': {'x': MTN[0], 'z': MTN[1]},
    'seas': [{'x': x, 'z': z, 'r': r, 'name': n} for x, z, r, n in SEAS],
    'towns': [{'name': t['name'], 'x': round(t['p'][0]), 'z': round(t['p'][1]), 'r': round(t['r'])} for t in towns],
}
with open(SRC, 'w') as f:
    f.write('// Generated by tools/gen_world.py: the layout of the overworld map. Do not edit by hand.\n')
    f.write('export const WORLD = ' + json.dumps(data, indent=1) + ';\n')
print('done', len(towns), 'towns', len(roads), 'roads')
