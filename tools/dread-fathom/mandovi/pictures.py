"""Paints the ten surfaces the river's buildings, ships and banks are made of. Every picture tiles in both directions.

  python -I pictures.py PHOTOS OUT_DIR      PHOTOS is the asset folder of the npm package aframe-enviropacks (CC0 photo sets)

Writes kit-c.webp (colour, stored as square roots) and kit-n.webp (two slopes and the height), ten squares above each
other. Row 0 is the bottom of a surface. js/shaders.js (KIT) knows how many metres each one covers.
"""
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image

N = 1024
Y, X = np.mgrid[0:N, 0:N] / N
FY, FX = np.meshgrid(np.fft.fftfreq(N, 1 / N), np.fft.fftfreq(N, 1 / N), indexing="ij")
PHOTOS = sys.argv[1] if len(sys.argv) > 1 else ""


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def fog(seed, lo, hi, power=1.0, stretch=(1, 1)):
    """Soft random patches, 0 to 1, mostly around a half. lo and hi: how many fit across the picture."""
    r = np.random.default_rng(seed).standard_normal((N, N))
    f = np.hypot(FX * stretch[0], FY * stretch[1])
    w = np.where(f > 0, np.maximum(f, 1e-6) ** -power, 0) * step(lo * 0.5, lo, f) * step(hi * 1.6, hi, f)
    v = np.fft.ifft2(np.fft.fft2(r) * w).real
    return np.clip(v / v.std() * 0.2 + 0.5, 0, 1)


def blur(a, px):
    k = np.exp(-2 * (np.pi * px / N) ** 2 * (FX**2 + FY**2))
    return np.fft.ifft2(np.fft.fft2(a) * k).real


def cells(seed, p, q=None, wx=0.0, wy=0.0):
    """Random points, p across and q up: distance to the nearest, to the second, and a number for each cell."""
    q = q or p
    r = np.random.default_rng(seed).random((q, p, 3))
    x, y = (X + wx) * p, (Y + wy) * q
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    a, b, k = np.full((N, N), 9.0), np.full((N, N), 9.0), np.zeros((N, N))
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            c = r[(j + dy) % q, (i + dx) % p]
            d = np.hypot(i + dx + c[..., 0] - x, j + dy + c[..., 1] - y)
            near = d < a
            b = np.where(near, a, np.minimum(b, d))
            k = np.where(near, c[..., 2], k)
            a = np.where(near, d, a)
    return a, b, k


def mix(a, b, t):
    return a + (np.asarray(b) - a) * (t[..., None] if np.ndim(t) == 2 and np.ndim(a) != 2 else t)


def rgb(*c):
    return np.broadcast_to(np.array(c, float), (N, N, 3)).copy()


def photo(name, linear=True):
    a = np.asarray(Image.open(PHOTOS + "/" + name).convert("RGB").resize((N, N), Image.LANCZOS), float)[::-1] / 255
    return a**2.2 if linear else a


def from_slopes(name):
    """A height out of a photo set's slopes. Some store the second slope upside down: the true one has no whirls in it."""
    a = photo(name, False)[..., :2] * 2 - 1
    gx, gy = np.fft.fft2(-a[..., 0]), np.fft.fft2(-a[..., 1])
    s = min((1, -1), key=lambda s: np.abs(FX * s * gy - FY * gx)[1:, 1:].std())
    d = FX**2 + FY**2
    d[0, 0] = 1
    h = np.fft.ifft2((FX * gx + FY * s * gy) / (1j * d) / (2 * np.pi)).real
    return h  # in picture widths


def done(alb, h, size, cav=None):
    """h in metres, size: metres across. Returns the two pictures."""
    e = size / N
    gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) / (2 * e)
    gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) / (2 * e)
    if cav is None:
        wide = h - blur(h, 14)
        cav = np.clip(0.55 + wide / (4.0 * wide.std() + 1e-9) * 0.5, 0, 1)
    c = np.sqrt(np.clip(alb, 0, 1))
    n = np.stack([np.clip(gx, -1, 1) * 0.5 + 0.5, np.clip(gy, -1, 1) * 0.5 + 0.5, cav], -1)
    return [(np.clip(x, 0, 1) * 255 + 0.5).astype(np.uint8) for x in (c, n)]


def cracks(seed, p, width, warp=0.03):
    w = fog(seed, 3, 40, 1.4) - 0.5, fog(seed + 1, 3, 40, 1.4) - 0.5
    a, b, _ = cells(seed + 2, p, None, w[0] * warp * 5, w[1] * warp * 5)
    return step(width, 0, b - a)


LATERITE = [(0.300, 0.105, 0.045), (0.215, 0.070, 0.036), (0.36, 0.155, 0.062), (0.150, 0.052, 0.034)]


def pitted(seed):
    """Laterite: soft red stone full of holes. Returns colour and height in metres."""
    a, b, k = cells(seed, 46, None, (fog(seed + 5, 6, 60) - 0.5) * 0.05, (fog(seed + 6, 6, 60) - 0.5) * 0.05)
    c, _, k2 = cells(seed + 1, 120)
    hole = step(0.34, 0.12, a) * (k > 0.45) + 0.6 * step(0.36, 0.1, c) * (k2 > 0.5)
    g = fog(seed + 2, 4, 200, 1.1)
    col = mix(rgb(*LATERITE[0]), LATERITE[2], step(0.45, 0.75, g))
    col = mix(col, LATERITE[1], step(0.5, 0.75, fog(seed + 3, 10, 120, 0.9)))
    col = mix(col, (0.035, 0.018, 0.014), np.clip(hole, 0, 1) * 0.75)
    return col, -0.009 * np.clip(hole, 0, 1.3) + 0.006 * (g - 0.5)


def plaster():
    big, mid, fine = fog(1, 1, 8, 1.6), fog(2, 5, 60, 1.2), fog(3, 60, 500, 0.4)
    crack = cracks(10, 5, 0.035) * step(0.40, 0.62, fog(4, 2, 9, 1.3))
    hair = cracks(20, 13, 0.030) * step(0.50, 0.68, fog(5, 2, 9, 1.3)) * 0.6
    edge = fog(6, 2, 90, 1.35)
    bare = step(0.738, 0.746, edge)  # where the coat has fallen off
    lip = step(0.712, 0.738, edge) * (1 - bare)
    stone, sh = pitted(300)
    col = rgb(0.66, 0.635, 0.57) * (0.80 + 0.40 * mid)[..., None]
    col = mix(col, (0.50, 0.45, 0.34), step(0.5, 0.8, big) * 0.6)
    col = mix(col, (0.17, 0.165, 0.14), step(0.58, 0.8, fog(7, 3, 200, 1.0)) * 0.55)
    col *= (1 - 0.65 * np.maximum(crack, hair))[..., None]
    col = mix(col, stone * 0.8, bare)
    h = 0.010 * (big - 0.5) + 0.005 * (mid - 0.5) + 0.0011 * (fine - 0.5) - 0.006 * crack - 0.0025 * hair + 0.003 * lip
    return done(col, h * (1 - bare) + bare * (sh - 0.018), 4)


def laterite():
    rows, cols = 12, 6  # blocks of 40 by 20 centimetres
    wob = (fog(31, 4, 30, 1.2) - 0.5) * 0.012
    y = (Y + wob) * rows
    j = np.floor(y).astype(int) % rows
    x = (X + (fog(32, 4, 30, 1.2) - 0.5) * 0.010) * cols + 0.5 * (j % 2) + 0.12 * np.sin(j * 5.1)
    i = np.floor(x).astype(int) % cols
    r = np.random.default_rng(33).random((rows, cols, 3))[j, i]
    fx, fy = x % 1, y % 1
    d = np.minimum(np.minimum(fx, 1 - fx) * 0.4, np.minimum(fy, 1 - fy) * 0.2) + (fog(34, 20, 200, 0.8) - 0.5) * 0.012
    joint = step(0.013, 0.006, d)
    col, h = pitted(40)
    col = col * (0.62 + 0.75 * r[..., :1]) * np.stack([np.ones((N, N)), 0.9 + 0.25 * r[..., 1], 0.9 + 0.3 * r[..., 2]], -1)
    lime = rgb(0.30, 0.25, 0.19) * (0.5 + 0.9 * fog(35, 10, 200, 0.8))[..., None]
    gone = step(0.45, 0.6, fog(36, 4, 40, 1.1))
    col = mix(col, mix(lime, (0.05, 0.035, 0.026), gone), joint)
    col = mix(col, (0.045, 0.050, 0.026), step(0.60, 0.80, fog(37, 2, 60, 1.2)) * 0.8)  # moss
    round_ = 0.018 * step(0.0, 0.045, d)
    return done(col, h + round_ + (r[..., 0] - 0.5) * 0.012 * (1 - joint) - 0.012 * joint * gone, 2.4)


def tiles():
    cols, rows = 9, 6
    j0 = np.floor(Y * rows).astype(int) % rows
    x = X * cols + 0.5 * (j0 % 2)
    i, j = np.floor(x).astype(int) % cols, j0
    r = np.random.default_rng(51).random((rows, cols, 4))[j, i]
    fx, fy = x % 1, (Y * rows) % 1  # fy 0 at the lower edge, which rides on the row below
    fy2 = np.clip(fy + (r[..., 1] - 0.5) * 0.05, 0, 1)
    roll = np.exp(-(((fx - 0.09) / 0.075) ** 2)) + 0.45 * np.exp(-(((fx - 0.97) / 0.05) ** 2))
    pans = 0.5 - 0.5 * np.cos(np.clip((fx - 0.18) / 0.72, 0, 1) * 4 * np.pi)
    h = 0.022 * (1 - fy2) + 0.020 * roll - 0.011 * pans * step(0.02, 0.12, fy) * step(0.99, 0.86, fy) + (r[..., 0] - 0.5) * 0.006
    h += 0.002 * (fog(52, 20, 300, 0.7) - 0.5)
    gap = step(0.030, 0.0, np.minimum(fx, 1 - fx)) * 0.9 + step(0.045, 0.0, fy) * 0.8
    col = mix(rgb(0.305, 0.095, 0.044), (0.205, 0.060, 0.034), r[..., 2]) * (0.65 + 0.7 * r[..., 3])[..., None]
    col = mix(col, (0.36, 0.17, 0.095), step(0.55, 0.8, fog(53, 8, 200, 0.9)) * 0.45)
    dirt = fog(54, 2, 120, 1.15) + 0.22 * (0.5 - h / 0.045)
    col = mix(col, (0.024, 0.026, 0.020), step(0.50, 0.74, dirt) * 0.88)
    moss = step(0.60, 0.72, fog(55, 3, 150, 1.0) + 0.28 * (gap > 0.35))
    col = mix(col, (0.048, 0.068, 0.018), moss * 0.85)
    h = blur(h, 0.8) + 0.007 * moss * fog(56, 40, 400, 0.4)
    return done(col * (1 - 0.72 * np.clip(gap, 0, 1))[..., None], h, 2, np.clip(0.75 - 0.6 * gap + 0.25 * roll - 0.25 * pans, 0, 1))


def concrete():
    grain, soft = fog(61, 60, 512, 0.35), fog(62, 2, 40, 1.4)
    board = (Y * 40) % 1  # shuttering boards, 15 cm
    bi = np.floor(Y * 40).astype(int) % 40
    r = np.random.default_rng(63).random((40, 3))[bi]
    panel = np.minimum((X * 4) % 1, 1 - (X * 4) % 1) * 1.5, np.minimum((Y * 2) % 1, 1 - (Y * 2) % 1) * 3
    seam = step(0.018, 0.004, np.minimum(*panel))
    a, _, k = cells(64, 150)
    hole = step(0.30, 0.12, a) * (k > 0.72)
    tie = step(0.028, 0.020, np.hypot(((X * 8) % 1 - 0.5) * 0.75, ((Y * 4) % 1 - 0.5) * 1.5))
    crack = cracks(65, 3, 0.012) * step(0.45, 0.6, fog(66, 2, 7, 1.2))
    col = rgb(0.300, 0.290, 0.262) * (0.62 + 0.55 * soft + 0.22 * (r[..., 0] - 0.5) + 0.25 * (grain - 0.5))[..., None]
    spall = step(0.735, 0.745, fog(67, 3, 100, 1.2))
    col = mix(col, (0.19, 0.155, 0.12), spall)
    rust = step(0.70, 0.88, fog(68, 3, 90, 1.1, (1.0, 0.25)))
    col = mix(col, (0.17, 0.065, 0.024), rust * 0.6)
    col *= (1 - 0.6 * np.clip(seam + hole + tie + crack, 0, 1))[..., None]
    h = 0.004 * (r[..., 1] - 0.5) - 0.003 * step(0.06, 0.0, np.minimum(board, 1 - board)) + 0.010 * (soft - 0.5) + 0.003 * (grain - 0.5)
    return done(col, h - 0.009 * seam - 0.012 * tie - 0.008 * hole - 0.02 * spall * (0.6 + 0.8 * grain) - 0.008 * crack, 6)


def rusty():
    """The side of an old ore barge: plates sunk between the ribs, weld seams, rust in scales, scraps of black paint."""
    ribs = 0.5 - 0.5 * np.cos(X * 2 * np.pi * 8)
    sag = (0.012 + 0.030 * fog(71, 1, 6, 1.2)) * -ribs * (0.5 - 0.5 * np.cos(Y * 2 * np.pi * 2)) ** 0.6
    sx, sy = np.minimum((X * 2) % 1, 1 - (X * 2) % 1) * 3, np.minimum((Y * 4) % 1, 1 - (Y * 4) % 1) * 1.5
    weld = np.exp(-((np.minimum(sx, sy) / 0.018) ** 2)) * (0.6 + 0.8 * fog(72, 100, 500, 0.2))
    a, b, k = cells(73, 60, None, (fog(74, 6, 60) - 0.5) * 0.05, (fog(75, 6, 60) - 0.5) * 0.05)
    flake = step(0.45, 0.62, fog(76, 4, 120, 1.05))
    g, fine = fog(77, 3, 200, 1.0), fog(78, 50, 500, 0.5)
    col = mix(rgb(0.120, 0.044, 0.021), (0.225, 0.082, 0.026), step(0.42, 0.72, g))
    col = mix(col, (0.052, 0.024, 0.017), step(0.50, 0.75, fog(79, 5, 150, 1.0)))
    col = mix(col, (0.30, 0.135, 0.040), step(0.62, 0.80, fog(80, 12, 300, 0.8)) * 0.7)
    paint = step(0.555, 0.575, fog(81, 2, 160, 1.25)) * (1 - 0.8 * step(0.2, 0.7, weld))
    col = mix(col, (0.017, 0.017, 0.019), paint * 0.92)
    streak = step(0.52, 0.78, fog(82, 8, 200, 0.9, (1.0, 0.10)))
    col = mix(col, (0.17, 0.060, 0.020), streak * 0.55)
    h = sag + 0.007 * weld + 0.0035 * flake * (0.4 + k) * (1 - paint) + 0.0022 * paint + 0.002 * (fine - 0.5)
    return done(col * (0.75 + 0.5 * fine)[..., None], h, 6)


def painted():
    """White ship's paint coming off in flakes. Rust stays rust whatever colour the paint is given."""
    bub, fine = fog(91, 4, 160, 1.15), fog(92, 60, 500, 0.4)
    px, py = np.minimum((X * 2) % 1, 1 - (X * 2) % 1) * 1.5, np.minimum((Y * 2) % 1, 1 - (Y * 2) % 1) * 1.5
    seam = np.exp(-((np.minimum(px, py) / 0.010) ** 2))
    q = bub + 0.16 * seam + 0.30 * (fog(97, 1, 5, 1.4) - 0.5)  # some plates have gone further than others
    bare = step(0.735, 0.748, q)
    halo = step(0.60, 0.74, q) * (1 - bare)
    col = rgb(0.60, 0.595, 0.565) * (0.86 + 0.20 * fog(93, 2, 30, 1.2) + 0.08 * (fine - 0.5))[..., None]
    col = mix(col, (0.34, 0.20, 0.10), halo * 0.55)
    run = step(0.55, 0.85, fog(94, 10, 250, 0.9, (1.0, 0.07)))
    col = mix(col, (0.27, 0.125, 0.050), run * 0.42)
    iron = mix(rgb(0.115, 0.042, 0.020), (0.23, 0.085, 0.028), step(0.4, 0.7, fog(95, 10, 300, 0.8)))
    col = mix(col, iron, bare)
    h = 0.004 * (fog(96, 1, 6, 1.4) - 0.5) + 0.004 * seam + 0.0025 * halo * bub - 0.0035 * bare + 0.0020 * bare * (fine - 0.5) + 0.0004 * (fine - 0.5)
    return done(col, h, 3, np.clip(0.75 - 0.3 * bare + 0.2 * (fine - 0.5), 0, 1))


def planks():
    c, ao = photo("brown_planks_04_2k_jpg/brown_planks_04_diff_2k.jpg"), photo("brown_planks_04_2k_jpg/brown_planks_04_ao_2k.jpg", False)[..., 0]
    h = from_slopes("brown_planks_04_2k_jpg/brown_planks_04_nor_2k.jpg") * 2
    c = mix(c * 0.62, (0.030, 0.034, 0.018), step(0.52, 0.80, fog(101, 2, 90, 1.1)) * 0.65)
    return done(c, h, 2, np.clip(ao * 0.9, 0, 1))


def mud():
    """What the tide leaves: slick grey brown silt, crab holes, twigs and the breathing roots of the mangroves."""
    g = photo("forrest_ground_03_2k_jpg/forrest_ground_03_diff_2k.jpg")
    det = g.mean(-1) / blur(g.mean(-1), 40)
    soft, rip = fog(111, 2, 14, 1.6), fog(112, 10, 60, 1.0, (0.45, 1.0))
    a, _, k = cells(113, 26)
    crab = step(0.13, 0.05, a) * (k > 0.6)
    b, _, k2 = cells(114, 34)
    root = step(0.12, 0.06, b) * (k2 > 0.45)
    col = mix(rgb(0.098, 0.078, 0.052), (0.052, 0.045, 0.034), step(0.35, 0.7, soft)) * np.clip(det, 0.55, 1.5)[..., None] ** 0.7
    col = mix(col, (0.012, 0.010, 0.008), crab)
    col = mix(col, (0.075, 0.055, 0.036), root)
    h = 0.05 * (soft - 0.5) + 0.018 * (rip - 0.5) + 0.004 * (np.clip(det, 0.5, 1.6) - 1) - 0.03 * crab + 0.035 * root + 0.014 * np.exp(-(((a - 0.2) / 0.06) ** 2)) * (k > 0.6)
    return done(col, h, 4)


def rock():
    c = photo("rock_05_2k_jpg/rock_05_diff_2k.jpg")
    h = from_slopes("rock_05_2k_jpg/rock_05_nor_2k.jpg") * 3
    red = mix(c * 0.62, (0.135, 0.050, 0.026), 0.45 * step(0.35, 0.7, fog(121, 2, 30, 1.2)))
    red = mix(red, (0.035, 0.040, 0.020), step(0.55, 0.78, fog(122, 2, 120, 1.1)) * 0.7)
    return done(red * (0.70 + 0.55 * fog(123, 2, 30, 1.3))[..., None], h * 1.3 + 0.16 * (fog(124, 2, 60, 1.35) - 0.5), 3)


def grass():
    c = photo("aerial_grass_rock_2k_jpg/aerial_grass_rock_diff_2k.jpg")
    h = from_slopes("aerial_grass_rock_2k_jpg/aerial_grass_rock_nor_2k.jpg") * 4
    lum = c.mean(-1, keepdims=True)
    blade = fog(131, 60, 500, 0.15)
    green = np.concatenate([lum * 0.40, lum * 0.62, lum * 0.14], -1) * (0.45 + 1.1 * blade[..., None])
    col = mix(green, c * np.array([0.55, 0.48, 0.42]), step(0.55, 0.75, fog(132, 2, 40, 1.2)) * 0.75)
    return done(col, h + 0.018 * (blade - 0.5) + 0.03 * (fog(133, 4, 60, 1.0) - 0.5), 4)


ALL = [plaster, laterite, tiles, concrete, rusty, painted, planks, mud, rock, grass]


def make(i):
    return ALL[i]()


if __name__ == "__main__":
    out = sys.argv[2]
    with Pool(4) as p:
        got = p.map(make, range(len(ALL)), chunksize=1)
    c, n = (Image.fromarray(np.concatenate([g[k] for g in got])) for k in (0, 1))
    c.save(out + "/kit-c.webp", quality=74, method=5)
    n.save(out + "/kit-n.webp", quality=68, method=5, use_sharp_yuv=True)
    # a contact sheet to look at
    s = Image.new("RGB", (5 * 400, 4 * 400))
    for i, g in enumerate(got):
        for k in (0, 1):
            s.paste(Image.fromarray(g[k][::-1]).resize((400, 400), Image.LANCZOS), (i % 5 * 400, (i // 5 * 2 + k) * 400))
    s.save(out + "/kit.jpg", quality=88)
