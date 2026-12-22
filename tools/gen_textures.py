"""Generates the tileable PBR textures in public/textures/.

Every texture is procedural (made from filtered noise and Voronoi cells), so
no third-party image licences apply.

Each surface is written as three files:
  <name>_c.jpg   colour (albedo)
  <name>_n.jpg   tangent-space normal map (OpenGL: +Y up)
  <name>_orm.jpg R = ambient occlusion, G = roughness, B = height

Run: OUT=public/textures python tools/gen_textures.py   (numpy, scipy, pillow)
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates

OUT = os.environ.get('OUT', 'public/textures')
os.makedirs(OUT, exist_ok=True)


def norm(x):
    x = x - x.min()
    return x / (x.max() + 1e-9)


def noise(n, beta=1.0, seed=0, lo=0.0, hi=None, aniso=(1.0, 1.0)):
    """Periodic noise with a 1/f^beta spectrum. lo/hi are cutoff frequencies in cycles per tile."""
    r = np.random.default_rng(seed)
    F = np.fft.fft2(r.standard_normal((n, n)))
    f = np.fft.fftfreq(n) * n
    fy, fx = f[:, None] * aniso[1], f[None, :] * aniso[0]
    fr = np.sqrt(fx ** 2 + fy ** 2)
    fr[0, 0] = 1
    F = F / fr ** beta
    if lo:
        F[fr < lo] = 0
    if hi:
        F = F * np.exp(-(fr / hi) ** 2)
    F[0, 0] = 0
    return norm(np.real(np.fft.ifft2(F)))


def voronoi(n, count, seed=0, pts=None):
    r = np.random.default_rng(seed)
    if pts is None:
        pts = r.random((count, 2))
    tree = cKDTree(pts, boxsize=1.0)
    yy, xx = np.mgrid[0:n, 0:n] / n
    d, i = tree.query(np.stack([xx.ravel(), yy.ravel()], 1), k=2)
    return d[:, 0].reshape(n, n), d[:, 1].reshape(n, n), i[:, 0].reshape(n, n)


def warp(img, dx, dy, amount):
    n = img.shape[0]
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float64)
    return map_coordinates(img, [yy + dy * amount, xx + dx * amount], order=1, mode='grid-wrap')


def blur(x, s):
    return gaussian_filter(x, s, mode='wrap')


def normal_map(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * strength
    nrm = np.stack([-dx, dy, np.ones_like(h)], -1)
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    return nrm * 0.5 + 0.5


def cavity_ao(h, s=6, k=2.5):
    return np.clip(1 - np.maximum(0, blur(h, s) - h) * k, 0, 1)


def save(name, color, h, rough, nstrength, ao=None, size=None):
    if ao is None:
        ao = cavity_ao(h)
    nm = normal_map(h, nstrength)

    def out(arr, suffix, q, sz):
        img = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8))
        if sz and sz != img.size[0]:
            img = img.resize((sz, sz), Image.LANCZOS)
        img.save(f'{OUT}/{name}_{suffix}.jpg', quality=q, optimize=True)

    color = color * (0.55 + 0.45 * ao[..., None])
    out(color, 'c', 86, size)
    out(nm, 'n', 90, size)
    orm = np.stack([ao, rough, norm(h)], -1)
    out(orm, 'orm', 85, (size or h.shape[0]) // 2)
    print('wrote', name)


def lerp(a, b, t):
    t = np.asarray(t)[..., None]
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


def courses(n, rows, seed, minw, maxw, stagger=True):
    """Ashlar / brick layout: returns (row index, block id, local u, local v, row height) per pixel."""
    r = np.random.default_rng(seed)
    if isinstance(rows, int):
        hs = np.full(rows, 1 / rows)
    else:
        hs = np.array(rows) / np.sum(rows)
    edges = np.concatenate([[0], np.cumsum(hs)])
    rowid = np.zeros((n, n), int)
    block = np.zeros((n, n), int)
    lu = np.zeros((n, n))
    lv = np.zeros((n, n))
    bw = np.zeros((n, n))
    bh = np.zeros((n, n))
    ys = (np.arange(n) + 0.5) / n
    xs = (np.arange(n) + 0.5) / n
    bid = 0
    for ri in range(len(hs)):
        y0, y1 = edges[ri], edges[ri + 1]
        rmask = (ys >= y0) & (ys < y1)
        # cut the row into blocks of random widths that tile seamlessly
        cuts = []
        x = r.random() if stagger else 0
        start = x
        while True:
            w = r.uniform(minw, maxw)
            if x + w >= start + 1 - minw * 0.5:
                break
            cuts.append(x % 1)
            x += w
        cuts.append(x % 1)
        cuts = np.sort(np.array(cuts))
        # block index for each x
        k = np.searchsorted(cuts, xs, side='right') - 1  # -1 = wraps to the last block
        left = np.where(k >= 0, cuts[np.clip(k, 0, None)], cuts[-1] - 1)
        right = np.where(k + 1 < len(cuts), cuts[np.clip(k + 1, 0, len(cuts) - 1)], cuts[0] + 1)
        k = np.where(k < 0, len(cuts) - 1, k)
        rows_idx = np.where(rmask)[0]
        rowid[rows_idx, :] = ri
        block[rows_idx, :] = (bid + k)[None, :]
        lu[rows_idx, :] = ((xs - left) / (right - left))[None, :]
        bw[rows_idx, :] = (right - left)[None, :]
        lv[rows_idx, :] = ((ys[rows_idx] - y0) / (y1 - y0))[:, None]
        bh[rows_idx, :] = (y1 - y0)
        bid += len(cuts)
    # image rows go top->bottom; flip so v=0 is the bottom of the texture
    return rowid[::-1], block[::-1], lu[::-1], 1 - lv[::-1], bw[::-1], bh[::-1], bid


def edge_dist(lu, lv, bw, bh):
    """Distance (in tile units) from each pixel to its block's border."""
    return np.minimum(np.minimum(lu, 1 - lu) * bw, np.minimum(lv, 1 - lv) * bh)


N = 1024

# ------------------------------------------------------------------ snow
def snow():
    drift = noise(N, 1.9, 1, hi=24)
    grain = noise(N, 0.6, 2, hi=380)
    crust = noise(N, 1.2, 3, lo=6, hi=90)
    h = drift * 0.75 + crust * 0.18 + grain * 0.07
    shade = 0.9 + 0.1 * norm(blur(h, 4))
    color = lerp([0.80, 0.85, 0.95], [0.97, 0.98, 1.0], shade - 0.6)
    color = color * (0.97 + 0.03 * grain[..., None])
    rough = 0.62 + 0.25 * crust + 0.1 * grain
    save('snow', color, h, rough, 18)


# ------------------------------------------------------------------ rock (granite cliffs)
def rock():
    big = noise(N, 2.0, 10, hi=16)
    mid = noise(N, 1.4, 11, hi=80)
    fine = noise(N, 0.8, 12, hi=400)
    f1, f2, idx = voronoi(N, 40, 13)
    cracks = np.clip((f2 - f1) * 40, 0, 1) ** 0.6
    strata = norm(np.sin((np.mgrid[0:N, 0:N][0] / N * 9 + warp(big, big - .5, mid - .5, 50) * 3) * 2 * np.pi))
    h = big * 0.45 + mid * 0.3 + fine * 0.1 + strata * 0.08
    h = h * (0.35 + 0.65 * cracks)
    speck = (noise(N, 0.2, 14) > 0.72).astype(float)
    col_var = np.random.default_rng(15).random(idx.max() + 1)[idx]
    base = lerp([0.36, 0.35, 0.33], [0.55, 0.53, 0.50], norm(mid * 0.6 + col_var * 0.4))
    base = base * (0.85 + 0.15 * fine[..., None])
    base = lerp(base, [0.2, 0.2, 0.2], speck * 0.35)
    lichen = np.clip((noise(N, 1.5, 16, hi=60) - 0.62) * 5, 0, 1) * (1 - cracks * 0)  # sparse
    base = lerp(base, [0.45, 0.47, 0.36], lichen * 0.45)
    rough = 0.75 + 0.2 * fine - 0.1 * speck
    save('rock', base, h, rough, 26)


# ------------------------------------------------------------------ basalt (volcanic rock)
def basalt():
    big = noise(N, 2.1, 20, hi=14)
    mid = noise(N, 1.3, 21, hi=90)
    f1, f2, idx = voronoi(N, 1400, 22)
    pores = np.clip(1 - f1 * 120, 0, 1) * (np.random.default_rng(23).random(idx.max() + 1)[idx] > 0.55)
    g1, g2, gi = voronoi(N, 26, 24)
    fract = np.clip((g2 - g1) * 30, 0, 1) ** 0.5
    h = (big * 0.5 + mid * 0.35) * (0.4 + 0.6 * fract) - pores * 0.25
    base = lerp([0.07, 0.065, 0.06], [0.19, 0.17, 0.155], norm(mid * 0.7 + big * 0.3))
    ox = np.clip((noise(N, 1.6, 25, hi=40) - 0.6) * 4, 0, 1)
    base = lerp(base, [0.30, 0.13, 0.07], ox * 0.5)  # oxidised patches
    rough = 0.82 + 0.15 * mid
    save('basalt', base, h, rough, 30)


# ------------------------------------------------------------------ lava crust (pahoehoe rafts)
def lavacrust():
    """Two data maps for the lava shader, not a colour texture:
    lava_crust.jpg   R = distance from the nearest crack (0 in the crack), G = fine heat mottling, B = slow noise
    lava_crust_n.jpg RG = normal, B = height
    """
    wx, wy = noise(N, 1.7, 50, hi=24) - 0.5, noise(N, 1.7, 51, hi=24) - 0.5
    fx, fy = noise(N, 1.2, 52, lo=10, hi=120) - 0.5, noise(N, 1.2, 53, lo=10, hi=120) - 0.5

    def plates(count, seed, big, fine):
        f1, f2, idx = voronoi(N, count, seed)
        d = (f2 - f1) * np.sqrt(count)
        return warp(warp(d, wx, wy, big), fx, fy, fine), np.random.default_rng(seed).random(count)[idx]
    a, ida = plates(38, 54, 190, 34)
    b, _ = plates(420, 55, 120, 26)
    crack = np.clip(np.minimum(a * 1.25, 0.16 + b * 1.1), 0, 1)
    # ropes: the skin wrinkles into curved folds, stronger in some places than others
    fold = noise(N, 2.3, 56, hi=9)
    ropes = 0.5 + 0.5 * np.sin(fold * 150 + noise(N, 1.6, 57, hi=40) * 16)
    ropes = ropes ** 0.7 * np.clip((noise(N, 2.0, 58, hi=10) - 0.35) * 3, 0.15, 1)
    fine = noise(N, 1.1, 59, lo=6)
    ida = blur(warp(ida, wx, wy, 190), 3)
    h = norm(np.clip(crack * 3.2, 0, 1) ** 0.6 * (0.55 + 0.2 * ida + 0.2 * ropes) + 0.22 * fine)
    nm = normal_map(blur(h, 0.8), 16)
    mott = norm(noise(N, 1.5, 60, lo=3, hi=160))
    slow = norm(noise(N, 2.4, 61, hi=6))

    def put(ch, name):
        Image.fromarray((np.clip(np.stack(ch, -1), 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/{name}.jpg', quality=90, subsampling=0)
    put([crack, mott, slow], 'lava_crust')
    put([nm[..., 0], nm[..., 1], h], 'lava_crust_n')
    print('wrote lava_crust')


# ------------------------------------------------------------------ scoria / volcanic gravel ground
def scoria():
    f1, f2, idx = voronoi(N, 2600, 30)
    rr = np.random.default_rng(31)
    vals = rr.random(idx.max() + 1)
    pebble = np.clip((f2 - f1) * 160, 0, 1) ** 0.5 * (0.6 + 0.4 * vals[idx])
    big = noise(N, 1.9, 32, hi=12)
    fine = noise(N, 0.7, 33, hi=300)
    h = pebble * 0.6 + big * 0.3 + fine * 0.1
    tint = rr.random((idx.max() + 1, 1))
    pal_a, pal_b = np.array([0.08, 0.06, 0.055]), np.array([0.32, 0.15, 0.09])
    color = (pal_a * (1 - tint) + pal_b * tint)[idx] * (0.6 + 0.6 * pebble[..., None])
    color = color * (0.8 + 0.3 * fine[..., None])
    rough = 0.9 - 0.1 * pebble
    save('scoria', color, h, rough, 22)


# ------------------------------------------------------------------ asphalt
def asphalt():
    fine = noise(N, 0.3, 40, hi=500)
    mid = noise(N, 1.2, 41, hi=60)
    big = noise(N, 2.0, 42, hi=8)
    f1, f2, idx = voronoi(N, 9000, 43)
    agg = np.clip(1 - f1 * 520, 0, 1) * (np.random.default_rng(44).random(idx.max() + 1)[idx] > 0.5)
    h = fine * 0.35 + agg * 0.5 + mid * 0.15
    color = lerp([0.055, 0.055, 0.06], [0.13, 0.13, 0.135], norm(fine * 0.6 + mid * 0.4))
    color = lerp(color, [0.32, 0.31, 0.30], agg * 0.6)
    wet = np.clip((big - 0.55) * 4, 0, 1)
    color = color * (1 - 0.35 * wet[..., None])
    cracks = np.clip(1 - (lambda a, b: (b - a) * 300)(*voronoi(N, 14, 45)[:2]), 0, 1) * (noise(N, 1.5, 46, hi=20) > 0.6)
    color = color * (1 - 0.5 * cracks[..., None])
    h = h - cracks * 0.4
    rough = np.clip(0.82 - 0.55 * wet + 0.08 * fine, 0.12, 1)
    save('asphalt', color, h, rough, 10)


# ------------------------------------------------------------------ concrete sidewalk slabs (4 x 4 per tile)
def pavers():
    yy, xx = np.mgrid[0:N, 0:N] / N
    cell = 1 / 4
    gx, gy = (xx % cell) / cell, (yy % cell) / cell
    seam = np.minimum(np.minimum(gx, 1 - gx), np.minimum(gy, 1 - gy)) * cell
    groove = np.clip(seam * 300, 0, 1)
    slab = (np.floor(xx / cell) + 4 * np.floor(yy / cell)).astype(int)
    tone = np.random.default_rng(50).random(16)[slab]
    fine = noise(N, 0.5, 51, hi=450)
    mid = noise(N, 1.4, 52, hi=40)
    stains = np.clip((noise(N, 1.8, 53, hi=18) - 0.55) * 3, 0, 1)
    h = groove * 0.6 + fine * 0.25 + mid * 0.15
    color = lerp([0.38, 0.38, 0.37], [0.56, 0.55, 0.53], norm(tone * 0.5 + mid * 0.35 + fine * 0.15))
    color = color * (1 - 0.25 * stains[..., None]) * (0.55 + 0.45 * groove[..., None])
    rough = 0.85 - 0.2 * stains
    save('pavers', color, h, rough, 9)


# ------------------------------------------------------------------ Duke-style ashlar stone (multi-coloured blocks)
def ashlar():
    rows = [5, 7, 4, 6, 5, 8, 5, 6, 4, 7, 5, 6]
    rowid, block, lu, lv, bw, bh, nb = courses(N, rows, 60, 0.09, 0.3)
    ed = edge_dist(lu, lv, bw, bh)
    mortar = np.clip(ed * 260 - 0.4, 0, 1)
    rr = np.random.default_rng(61)
    palette = np.array([
        [0.55, 0.50, 0.43], [0.50, 0.48, 0.44], [0.57, 0.48, 0.38], [0.61, 0.55, 0.46],
        [0.45, 0.42, 0.38], [0.53, 0.51, 0.48], [0.62, 0.58, 0.51], [0.52, 0.44, 0.36],
    ])
    pick = rr.integers(0, len(palette), nb)
    jitter = rr.uniform(0.9, 1.08, nb)
    fine = noise(N, 0.7, 62, hi=350)
    mid = noise(N, 1.5, 63, hi=50)
    hewn = noise(N, 1.1, 64, hi=120)
    bulge = np.clip(ed * 60, 0, 1) ** 0.5
    h = mortar * (0.5 + 0.3 * bulge + 0.25 * hewn) + fine * 0.05
    col = palette[pick][block] * jitter[block][..., None]
    rust = np.clip((noise(N, 1.4, 65, hi=70) - 0.58) * 4, 0, 1)
    col = lerp(col, col * np.array([1.06, 0.88, 0.72]), rust * 0.45)
    col = col * (0.82 + 0.25 * mid[..., None]) * (0.9 + 0.15 * fine[..., None])
    col = lerp(np.array([0.50, 0.49, 0.46]) * (0.9 + 0.2 * fine[..., None]), col, mortar)
    rough = 0.88 - 0.05 * mortar
    save('ashlar', col, h, rough, 22)


# ------------------------------------------------------------------ red brick (running bond)
def brick():
    rows = 24
    rowid, block, lu, lv, bw, bh, nb = courses(N, rows, 70, 0.11, 0.11001, stagger=True)
    ed = edge_dist(lu, lv, bw, bh)
    mortar = np.clip(ed * 520 - 0.5, 0, 1)
    rr = np.random.default_rng(71)
    tone = rr.random(nb)
    fine = noise(N, 0.6, 72, hi=400)
    mid = noise(N, 1.3, 73, hi=60)
    base = lerp([0.36, 0.13, 0.08], [0.56, 0.24, 0.15], tone)[block]
    burnt = (rr.random(nb) > 0.85)[block]
    base = np.where(burnt[..., None], base * 0.6, base)
    base = base * (0.8 + 0.3 * mid[..., None]) * (0.88 + 0.2 * fine[..., None])
    col = lerp(np.array([0.55, 0.53, 0.5]) * (0.85 + 0.2 * fine[..., None]), base, mortar)
    h = mortar * (0.6 + 0.2 * np.clip(ed * 120, 0, 1)) + fine * 0.15 + mid * 0.05
    rough = 0.86 - 0.04 * mortar
    save('brick', col, h, rough, 16)


# ------------------------------------------------------------------ painted plaster
def plaster():
    fine = noise(N // 2, 0.9, 80, hi=200)
    mid = noise(N // 2, 1.8, 81, hi=20)
    h = fine * 0.6 + mid * 0.4
    col = np.ones((N // 2, N // 2, 3)) * (0.86 + 0.08 * mid[..., None] + 0.04 * fine[..., None])
    save('plaster', col, h, 0.8 + 0.1 * fine, 3)


# ------------------------------------------------------------------ wooden floor planks
def planks():
    boards = 8
    yy, xx = np.mgrid[0:N, 0:N] / N
    bi = np.floor(yy * boards).astype(int)
    rr = np.random.default_rng(90)
    offs = rr.random(boards)
    seg = ((xx + offs[bi]) % 1.0)
    joint_pos = rr.uniform(0.35, 0.65, boards)
    piece = (seg > joint_pos[bi]).astype(int) + bi * 2
    lu = np.where(seg > joint_pos[bi], (seg - joint_pos[bi]) / (1 - joint_pos[bi]), seg / joint_pos[bi])
    vloc = (yy * boards) % 1
    tone = rr.random(boards * 2)[piece]
    grainn = noise(N, 1.0, 91, aniso=(0.06, 1.0))
    ring = norm(np.sin((vloc * 3 + grainn * 6 + rr.random(boards * 2)[piece] * 9) * 2 * np.pi * 1.3))
    fine = noise(N, 0.6, 92, aniso=(0.15, 1.0), hi=500)
    gap = np.clip(np.minimum(vloc, 1 - vloc) * boards * N / boards * 0.0 + np.minimum(vloc, 1 - vloc) * 90, 0, 1)
    jgap = np.clip(np.minimum(lu, 1 - lu) * 260, 0, 1)
    gaps = gap * jgap
    col = lerp([0.30, 0.17, 0.08], [0.55, 0.36, 0.19], norm(tone * 0.5 + ring * 0.3 + fine * 0.2))
    col = col * (0.35 + 0.65 * gaps[..., None])
    h = gaps * 0.7 + ring * 0.1 + fine * 0.2
    rough = 0.42 + 0.2 * fine
    save('planks', col, h, rough, 10)


# ------------------------------------------------------------------ log cabin wall (horizontal logs)
def logs():
    nlogs = 8
    yy, xx = np.mgrid[0:N, 0:N] / N
    v = (yy * nlogs) % 1
    li = np.floor(yy * nlogs).astype(int)
    profile = np.sqrt(np.clip(1 - (2 * v - 1) ** 2, 0, 1))
    grainn = noise(N, 1.2, 101, aniso=(0.05, 1.0))
    fine = noise(N, 0.6, 102, aniso=(0.2, 1.0), hi=450)
    cracks = (noise(N, 0.9, 103, aniso=(0.03, 1.0), hi=200) > 0.78).astype(float)
    tone = np.random.default_rng(104).random(nlogs)[li]
    chink = np.clip(profile * 5, 0, 1)
    col = lerp([0.24, 0.14, 0.07], [0.45, 0.29, 0.15], norm(tone * 0.4 + grainn * 0.4 + fine * 0.2))
    col = col * (1 - 0.45 * cracks[..., None])
    col = lerp(np.array([0.55, 0.52, 0.46]), col, chink)
    h = profile * 0.8 + grainn * 0.1 + fine * 0.1 - cracks * 0.08
    rough = 0.8 + 0.1 * fine
    save('logs', col, h, rough, 14)


# ------------------------------------------------------------------ tree bark
def bark():
    n = N // 2
    a = noise(n, 1.3, 110, aniso=(1.0, 0.12))
    b = noise(n, 0.9, 111, aniso=(1.0, 0.25), hi=200)
    ridges = np.clip(a * 1.6 - 0.35, 0, 1) ** 0.7
    h = ridges * 0.75 + b * 0.25
    col = lerp([0.12, 0.08, 0.06], [0.36, 0.27, 0.20], h)
    lich = np.clip((noise(n, 1.6, 112, hi=40) - 0.65) * 4, 0, 1)
    col = lerp(col, [0.38, 0.42, 0.33], lich * 0.4)
    save('bark', col, h, 0.88 + 0.1 * b, 20)


# ------------------------------------------------------------------ woven fabric (upholstery, tinted in-game)
def fabric():
    n = N // 2
    yy, xx = np.mgrid[0:n, 0:n] / n
    k = 96
    warpv = (np.sin(xx * k * 2 * np.pi) * 0.5 + 0.5)
    weft = (np.sin(yy * k * 2 * np.pi) * 0.5 + 0.5)
    checker = ((np.floor(xx * k) + np.floor(yy * k)) % 2)
    weave = np.where(checker > 0, warpv, weft)
    fuzz = noise(n, 0.4, 120, hi=250)
    mott = noise(n, 1.6, 121, hi=16)
    h = weave * 0.7 + fuzz * 0.3
    col = np.ones((n, n, 3)) * (0.72 + 0.12 * weave[..., None] + 0.1 * mott[..., None] + 0.06 * fuzz[..., None])
    save('fabric', col, h, 0.95 * np.ones((n, n)), 6)


# ------------------------------------------------------------------ brushed / painted metal
def metal():
    n = N // 2
    brushed = noise(n, 0.8, 130, aniso=(0.02, 1.0))
    mott = noise(n, 1.7, 131, hi=20)
    yy, xx = np.mgrid[0:n, 0:n] / n
    scratches = np.zeros((n, n))
    rr = np.random.default_rng(132)
    img = Image.new('L', (n, n), 0)
    d = ImageDraw.Draw(img)
    for _ in range(160):
        x0, y0 = rr.random(2) * n
        ang = rr.uniform(0, np.pi)
        ln = rr.uniform(10, 90)
        d.line([x0, y0, x0 + np.cos(ang) * ln, y0 + np.sin(ang) * ln], fill=int(rr.uniform(60, 200)), width=1)
    scratches = np.asarray(img) / 255.0
    h = brushed * 0.3 + mott * 0.1 - scratches * 0.3
    col = np.ones((n, n, 3)) * (0.8 + 0.1 * brushed[..., None] + 0.08 * mott[..., None] + 0.12 * scratches[..., None])
    rough = 0.32 + 0.18 * mott + 0.1 * brushed - 0.15 * scratches
    save('metal', col, h, rough, 2)


# ------------------------------------------------------------------ slate roof shingles
def slate():
    rows = 10
    rowid, block, lu, lv, bw, bh, nb = courses(N, rows, 140, 0.08, 0.14)
    rr = np.random.default_rng(141)
    fine = noise(N, 0.7, 142, hi=400)
    ramp = lv  # each row overlaps the one below: thick at the bottom edge
    side = np.clip(np.minimum(lu, 1 - lu) * bw * 500, 0, 1)
    h = (1 - ramp) * 0.5 + side * 0.3 + fine * 0.1
    tone = rr.random(nb)[block]
    col = lerp([0.13, 0.14, 0.16], [0.26, 0.27, 0.30], norm(tone * 0.6 + fine * 0.4))
    col = col * (0.55 + 0.45 * side[..., None]) * (0.6 + 0.4 * np.clip(lv * 6, 0, 1)[..., None])
    save('slate', col, h, 0.55 + 0.3 * fine, 14)


# ------------------------------------------------------------------ frosty winter lawn
def lawn():
    n = N
    rr = np.random.default_rng(150)
    img = Image.new('L', (n, n), 0)
    d = ImageDraw.Draw(img)
    for _ in range(45000):
        x0, y0 = rr.random(2) * n
        ang = rr.uniform(0, 2 * np.pi)
        ln = rr.uniform(4, 14)
        x1, y1 = x0 + np.cos(ang) * ln, y0 + np.sin(ang) * ln
        v = int(rr.uniform(70, 255))
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                d.line([x0 + ox, y0 + oy, x1 + ox, y1 + oy], fill=v, width=2)
    blades = np.asarray(img) / 255.0
    mott = noise(n, 1.8, 151, hi=12)
    frost = np.clip((noise(n, 1.0, 152, hi=120) - 0.45) * 2.5, 0, 1) * blades
    h = blades * 0.8 + mott * 0.2
    col = lerp([0.05, 0.08, 0.035], [0.20, 0.27, 0.11], norm(blades * 0.7 + mott * 0.3))
    col = lerp(col, [0.30, 0.25, 0.14], np.clip((mott - 0.6) * 3, 0, 1) * 0.6)
    col = lerp(col, [0.85, 0.88, 0.92], frost * 0.7)
    save('lawn', col, h, 0.85 - 0.25 * frost, 14)


# ------------------------------------------------------------------ marble floor tiles (2 x 2 per tile)
def marble():
    yy, xx = np.mgrid[0:N, 0:N] / N
    a = noise(N, 1.6, 160, hi=30)
    b = noise(N, 1.6, 161, hi=30)
    base = (xx + yy) * 3 + warp(a, a - .5, b - .5, 120) * 4
    veins = np.abs(np.sin(base * np.pi * 2))
    veins = 1 - np.clip(veins * 6, 0, 1) ** 0.3
    fine = noise(N, 0.8, 162, hi=300)
    cell = 0.5
    gx, gy = (xx % cell) / cell, (yy % cell) / cell
    seam = np.clip(np.minimum(np.minimum(gx, 1 - gx), np.minimum(gy, 1 - gy)) * cell * 700, 0, 1)
    col = np.ones((N, N, 3)) * np.array([0.90, 0.88, 0.85]) * (0.9 + 0.1 * fine[..., None])
    col = lerp(col, [0.45, 0.45, 0.47], veins * 0.7)
    col = col * (0.5 + 0.5 * seam[..., None])
    h = seam * 0.8 + fine * 0.05
    save('marble', col, h, 0.12 + 0.08 * fine + 0.5 * (1 - seam), 6)


# ------------------------------------------------------------------ generic micro detail (applied to plain painted materials)
def detail():
    n = N // 2
    fine = noise(n, 0.8, 170, hi=220)
    mid = noise(n, 1.7, 171, hi=18)
    h = fine * 0.7 + mid * 0.3
    col = np.ones((n, n, 3)) * (0.9 + 0.1 * mid[..., None])
    save('detail', col, h, 0.85 + 0.15 * fine, 3)


# ------------------------------------------------------------------ evergreen branch cards (RGBA PNGs)
def needles(name, snow_amount, seed, size=512):
    """Fan-shaped fir branch spray seen from above, attached at the left edge."""
    rr = np.random.default_rng(seed)
    S = size * 2  # supersample
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    twigs = []

    def needle_line(x0, y0, x1, y1, nl0, width):
        L = np.hypot(x1 - x0, y1 - y0)
        ang = np.arctan2(y1 - y0, x1 - x0)
        steps = int(L / 3.2)
        for i in range(steps):
            t = i / max(1, steps)
            px, py = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            for s in (-1, 1):
                na = ang + s * rr.uniform(0.75, 1.25)
                nl = nl0 * rr.uniform(0.75, 1.1) * (1 - 0.45 * t)
                g = rr.uniform(0.55, 1.0)
                col = (int(22 * g + 6), int(62 * g + 14), int(30 * g + 6), 255)
                d.line([px, py, px + np.cos(na) * nl, py + np.sin(na) * nl], fill=col, width=4)
        twigs.append((x0, y0, x1, y1, width))

    x0, y0, x1, y1 = S * 0.01, S * 0.5, S * 0.98, S * 0.5
    L = x1 - x0
    k = 0
    for t in np.arange(0.08, 0.9, 0.065):
        px = x0 + L * t
        for s in (-1, 1):
            ang = s * rr.uniform(0.55, 0.8)
            ln = L * (1 - t) * rr.uniform(0.42, 0.52) * (0.6 + 0.4 * min(1, t * 4))
            ex, ey = px + np.cos(ang) * ln, y0 + np.sin(ang) * ln
            needle_line(px, y0, ex, ey, 26, 3)
            for u in np.arange(0.25, 0.85, 0.22):
                qx, qy = px + (ex - px) * u, y0 + (ey - y0) * u
                a2 = ang + s * rr.uniform(0.5, 0.8)
                l2 = ln * (1 - u) * 0.55
                needle_line(qx, qy, qx + np.cos(a2) * l2, qy + np.sin(a2) * l2, 18, 2)
        k += 1
    needle_line(x0, y0, x1, y1, 32, 7)
    for (a, b, c, e, w) in twigs:
        d.line([a, b, c, e], fill=(68, 46, 30, 255), width=int(w))
    arr = np.asarray(img).astype(np.float64) / 255
    if snow_amount > 0:
        a = arr[..., 3]
        above = np.roll(a, 10, axis=0)
        top = np.clip(a - above, 0, 1)
        clump = noise(S, 1.6, seed + 1, hi=30)
        sn = np.clip(blur(top, 2) * 2.5, 0, 1) * np.clip((clump - (1 - snow_amount)) * 4, 0, 1)
        sn = np.maximum(sn, (a > 0) * np.clip((clump - (1.02 - snow_amount * 0.5)) * 5, 0, 1) * 0.9)
        arr[..., :3] = arr[..., :3] * (1 - sn[..., None]) + np.array([0.92, 0.94, 0.98]) * sn[..., None]
    out = Image.fromarray((arr * 255).astype(np.uint8), 'RGBA').resize((size, size), Image.LANCZOS)
    out.save(f'{OUT}/{name}.png', optimize=True)
    print('wrote', name)


def leaves(name, seed, size=512):
    """Dense small-leaf shrub card (boxwood / holly-ish)."""
    rr = np.random.default_rng(seed)
    S = size * 2
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for _ in range(2600):
        x, y = rr.random(2) * S
        if np.hypot(x - S / 2, y - S / 2) > S * 0.48:
            continue
        r = rr.uniform(10, 20)
        ang = rr.uniform(0, np.pi)
        g = rr.uniform(0.7, 1.25)
        pts = [(x + np.cos(ang) * np.cos(q) * r - np.sin(ang) * np.sin(q) * r * 0.45,
                y + np.sin(ang) * np.cos(q) * r + np.cos(ang) * np.sin(q) * r * 0.45)
               for q in np.linspace(0, 2 * np.pi, 14, endpoint=False)]
        d.polygon(pts, fill=(int(34 * g), int(84 * g + 10), int(38 * g), 255))
        d.line([pts[0], pts[6]], fill=(int(40 * g), int(90 * g), int(40 * g), 255), width=1)
    img = img.resize((size, size), Image.LANCZOS)
    img.save(f'{OUT}/{name}.png', optimize=True)
    print('wrote', name)


if __name__ == '__main__':
    import sys
    only = sys.argv[1:]
    jobs = dict(snow=snow, rock=rock, basalt=basalt, lavacrust=lavacrust, scoria=scoria, asphalt=asphalt, pavers=pavers,
                ashlar=ashlar, brick=brick, plaster=plaster, planks=planks, logs=logs, bark=bark,
                fabric=fabric, metal=metal, slate=slate, lawn=lawn, marble=marble, detail=detail,
                needles=lambda: (needles('needles', 0, 200), needles('needles_snow', 0.45, 201)),
                leaves=lambda: leaves('leaves', 210))
    for k, f in jobs.items():
        if not only or k in only:
            f()
