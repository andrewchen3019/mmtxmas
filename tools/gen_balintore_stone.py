"""Generates four texture sets for Pika's Castle, matched by eye to photographs of Balintore Castle.

  balintore_*  squared, coursed rubble: brown-grey sandstone with pale raised lime pointing and ochre lichen
  sandstone_*  finely droved dressed sandstone without joints (quoins, window margins, string courses)
  oakgrain_*   plain-sawn timber without joints, neutral so it can be stained any colour (doors, panelling, furniture)
  oakfloor_*   long worn oak floorboards

Everything is procedural. Run from the repo root: python tools/gen_balintore_stone.py  (numpy, scipy, pillow)
Name one or more sets to generate only those.
"""
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

OUT = 'public/textures/'


def fbm(n, seed, sig):
    g = gaussian_filter(np.random.default_rng(seed).normal(size=(n, n)), sig, mode='wrap')
    return g / g.std()


def save(name, col, h, ao, rough, k, q=86):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    L = np.sqrt(gx ** 2 + gy ** 2 + 1)
    nm = np.stack([-gx / L, gy / L, 1 / L], -1) * .5 + .5
    im = lambda a: Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    n = h.shape[0]
    im(col).save(f'{OUT}{name}_c.jpg', quality=q, optimize=True)
    im(nm * 255).save(f'{OUT}{name}_n.jpg', quality=88, optimize=True)
    orm = np.stack([ao, np.clip(rough, 0, 1), np.clip(h, 0, 1)], -1) * 255
    im(orm).resize((n // 2, n // 2), Image.LANCZOS).save(f'{OUT}{name}_orm.jpg', quality=84, optimize=True)
    print(name, col.reshape(-1, 3).mean(0).round())


def rubble(N=1536, metres=4.0):
    R = np.random.default_rng(11)
    px = N / metres
    n1, n2, n3 = fbm(N, 1, 1.6), fbm(N, 2, 7), fbm(N, 3, 60)
    bed = gaussian_filter(np.random.default_rng(4).normal(size=(N, N)), (1.2, 16), mode='wrap')
    bed /= bed.std()
    yy, xx = np.mgrid[0:N, 0:N].astype(float)
    yy = (yy + n3 * 1.5) % N
    pal = np.array([(142, 119, 97), (128, 108, 90), (151, 126, 100), (118, 101, 87), (141, 116, 96), (134, 117, 101), (158, 136, 111), (112, 97, 86)], float)
    lime = np.array([176, 167, 150.])
    C = lime + (n1 * 6 + n2 * 5)[..., None]
    H = .34 + n1 * .02
    # courses 17 to 27 cm deep, stones 30 to 85 cm long
    ys, y = [], 0
    while y < N - 60:
        hh = int(R.uniform(.17, .27) * px)
        if N - y - hh < 60:
            hh = N - y
        ys.append((y, hh)); y += hh
    for y, hh in ys:
        x0 = int(R.integers(0, N)); x = 0
        while x < N:
            w = int(R.uniform(.3, .85) * px)
            if N - x - w < .28 * px:
                w = N - x
            dx = (xx - x0 - x) % N
            gap = R.uniform(2.6, 4.4)
            e = np.minimum(np.minimum(dx - gap, w - gap - dx), np.minimum(yy - y - gap, y + hh - gap - yy)) + n1 * .9 + n2 * .5
            m = np.clip(e / 2.4, 0, 1) * (dx < w)
            c = pal[R.integers(len(pal))] * R.uniform(.92, 1.07)
            tone = c * (1 + bed[..., None] * .055 + n1[..., None] * .05 + n2[..., None] * .045)
            C = C * (1 - m[..., None]) + tone * m[..., None]
            H = np.where(m > 0, H * (1 - m) + m * (.52 + R.uniform(-.07, .08) + np.clip(e / 14, 0, 1) * .14 + bed * .035 + n1 * .03 + n2 * .035), H)
            x += w
    lich = np.clip((fbm(N, 7, 22) + fbm(N, 8, 5) * .5 - 1.35) * .8, 0, 1)[..., None]
    C = C * (1 - lich * .5) + np.array([176, 138, 70.]) * lich * .5
    soot = np.clip((fbm(N, 9, 40) + fbm(N, 10, 8) * .4 - .7) * .5, 0, 1)[..., None]
    C *= 1 - soot * .3
    ao = np.clip(1 - np.maximum(0, gaussian_filter(H, 6, mode='wrap') - H) * 2.6, .4, 1)
    save('balintore', C, H, ao, .9 + n1 * .03, 7)


def dressed(N=1024):
    n1, n2, n3 = fbm(N, 21, 1.1), fbm(N, 22, 10), fbm(N, 23, 50)
    yy, xx = np.mgrid[0:N, 0:N].astype(float)
    # fine diagonal tool marks (droving)
    d = np.sin((xx * 44 + yy * 28) / N * 2 * np.pi + n2 * .7) * .5 + .5
    H = .5 + d * .05 + n1 * .03 + n2 * .03
    C = np.array([158, 137, 113.]) * (1 + n3[..., None] * .05 + n2[..., None] * .04 + n1[..., None] * .035 + (d[..., None] - .5) * .04)
    lich = np.clip((fbm(N, 27, 16) + fbm(N, 28, 4) * .5 - 1.5) * .8, 0, 1)[..., None]
    C = C * (1 - lich * .4) + np.array([178, 146, 84.]) * lich * .4
    save('sandstone', C, H, np.ones_like(H), .88 + n1 * .03, 5)


def aniso(shape, seed, sig):
    g = gaussian_filter(np.random.default_rng(seed).normal(size=shape), sig, mode='wrap')
    return g / g.std()


def grain(N, seed):
    """long wavy fibres running down the image: (figure, fibres, pores), all tileable"""
    yy, xx = np.mgrid[0:N, 0:N].astype(float)
    warp = aniso((N, N), seed, (110, 26)) * 9 + aniso((N, N), seed + 1, (40, 9)) * 2
    fig = aniso((N, N), seed + 2, (170, 5))
    idx = np.round(xx + warp).astype(int) % N
    fig = np.take_along_axis(fig, idx, 1)
    fib = np.take_along_axis(aniso((N, N), seed + 3, (60, .9)), idx, 1)
    pore = np.clip(np.take_along_axis(aniso((N, N), seed + 4, (14, .7)), idx, 1) - 1.5, 0, 2)
    return fig, fib, pore


def oakgrain(N=1024):
    fig, fib, pore = grain(N, 41)
    t = fig * .075 + fib * .045 - pore * .12
    C = np.array([170, 142, 112.]) * (1 + t[..., None] * np.array([1, 1.12, 1.25]))
    H = .5 + fib * .03 - pore * .07
    save('oakgrain', C, H, np.ones_like(H), .55 + pore * .15 - fig * .03, 3)


def oakfloor(N=1536, metres=3.0):
    R = np.random.default_rng(51)
    fig, fib, pore = grain(N, 61)
    fig, fib, pore = fig.T, fib.T, pore.T
    C, H = np.zeros((N, N, 3)), np.zeros((N, N))
    rows = 17
    e = np.linspace(0, N, rows + 1).round().astype(int)
    ao = np.ones((N, N))
    for a, b in zip(e[:-1], e[1:]):
        cut = np.sort(R.integers(0, N, 2)) if R.random() < .7 else R.integers(0, N, 1)
        x = np.arange(N)
        for k in range(len(cut)):
            m = (x >= cut[k]) & (x < cut[k + 1]) if k + 1 < len(cut) else (x >= cut[k]) | (x < cut[0])
            so, ro = int(R.integers(0, N)), int(R.integers(0, N))
            pick = lambda f: np.roll(np.roll(f, so, 0), ro, 1)[a:b][:, m]
            t = pick(fig) * .09 + pick(fib) * .05 - pick(pore) * .12
            base = np.array([150, 116, 82.]) * R.uniform(.82, 1.14) * np.array([1, R.uniform(.97, 1.03), R.uniform(.92, 1.06)])
            C[a:b, m] = base * (1 + t[..., None] * np.array([1, 1.1, 1.2]))
            H[a:b, m] = .55 + R.uniform(-.05, .05) + pick(fib) * .02 - pick(pore) * .05
        for c in cut:
            C[a:b, c:c + 3] *= .3; H[a:b, c:c + 3] = .2
        C[a:a + 4] *= .28; H[a:a + 4] = .15
    wear = np.clip(fbm(N, 71, 90) * .5, -1, 1)
    C *= 1 + wear[..., None] * .07
    ao = np.clip(1 - np.maximum(0, gaussian_filter(H, 4, mode='wrap') - H) * 2, .4, 1)
    save('oakfloor', C, H, ao, .6 + fig * .03 - wear * .06, 4)


sets = dict(balintore=rubble, sandstone=dressed, oakgrain=oakgrain, oakfloor=oakfloor)
for name in sys.argv[1:] or sets:
    sets[name]()
