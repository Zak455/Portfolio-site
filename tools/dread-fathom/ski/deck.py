"""The deck of the rescue ski: one height map, worked out from a handful of curves.

Everything the rider can see from above (hood, lid, vents, rubber rail, foot wells) is a height over the
ground plan, so shape, normals, shade and paint all come from the same numbers.

  python deck.py OUT_DIR            writes deck.npz (mesh) and ski-c, ski-n, ski-m (paint, shape, finish)
"""
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

N = 2048
X0, X1, Z0, Z1 = -0.64, 0.64, -0.25, 1.80  # the part of the deck that gets the fine maps, in metres
FONT = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"


def S(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def smax(a, b, k):
    h = np.clip(0.5 + 0.5 * (a - b) / k, 0, 1)
    return b * (1 - h) + a * h + k * h * (1 - h)


def smin(a, b, k):
    return -smax(-a, -b, k)


def curve(z, pts):
    """A smooth line through a few heights along the ski."""
    zs, ys = np.array(pts).T
    m = np.gradient(ys, zs)
    i = np.clip(np.searchsorted(zs, z) - 1, 0, len(zs) - 2)
    h = zs[i + 1] - zs[i]
    t = np.clip((z - zs[i]) / h, 0, 1)
    return (2 * t**3 - 3 * t**2 + 1) * ys[i] + (t**3 - 2 * t**2 + t) * h * m[i] + (3 * t**2 - 2 * t**3) * ys[i + 1] + (t**3 - t**2) * h * m[i + 1]


def width(z):
    return 0.60 * np.sqrt(np.maximum(0, 1 - np.clip((z - 0.25) / 1.52, 0, 1) ** 2.3))


def edge(z):
    return 0.43 + 0.07 * S(-1.4, 0.4, z) + 0.12 * S(0.5, 1.7, z)


CROWN = [(-1.7, 0.80), (-0.6, 0.80), (-0.12, 0.80), (0.05, 0.775), (0.22, 0.80), (0.42, 0.855), (0.62, 0.862), (0.85, 0.845), (1.10, 0.805), (1.35, 0.752), (1.55, 0.702), (1.70, 0.660), (1.80, 0.63)]


def rail(x, z):
    """Metres in from the outside of the rubber rail, measured square to it."""
    e = 1e-3
    slope = (width(z + e) - width(z - e)) / (2 * e)
    return (width(z) - np.abs(x)) / np.sqrt(1 + np.minimum(slope**2, 60))


def lid(x, z):
    """Distance outside (+) or inside (-) the line around the storage lid."""
    half = 0.315 - 0.125 * S(0.70, 1.52, z) - 0.03 * S(0.9, 0.62, z)
    q = np.stack([np.abs(x) - half, np.maximum(0.70 - z + 0.10 * np.abs(x) * 1.6, z - 1.50 + 0.55 * np.abs(x) ** 1.6)])
    r = 0.045
    q = q + r
    return np.minimum(q.max(0), 0) + np.hypot(np.maximum(q[0], 0), np.maximum(q[1], 0)) - r


def shape(x, z, fine=True):
    """Height of the deck above the keel, and which stuff it is made of there. The mesh leaves out the fine cuts."""
    ax, w, e, c = np.abs(x), width(z), edge(z), curve(z, CROWN)
    d = rail(x, z)
    t = ax / np.maximum(w, 1e-3)
    # the hood: a crowned top, a crisp shoulder that runs forward into the bow, a hollow flank under it
    top = c - 0.045 * (ax / 0.35) ** 2 + 0.016 * np.exp(-((ax / 0.085) ** 4)) * S(0.55, 0.75, z) * S(1.62, 1.3, z)
    shoulder = 0.62 - 0.16 * S(0.6, 1.6, z)
    flank = e + 0.012 + (c - e) * 2.05 * (0.90 - t) / (0.90 - shoulder) * 0.52 + 0.02 * np.sin(np.pi * np.clip((t - shoulder) / (0.9 - shoulder), 0, 1)) * -1
    hood = smin(top, flank, 0.030)
    # a second, softer line pressed into the top from the console to the nose
    line = ax - (0.205 - 0.10 * S(0.5, 1.6, z))
    hood = hood + 0.007 * S(0.012, -0.012, line) * S(0.42, 0.6, z) * S(1.72, 1.5, z)
    # seat and the body under it
    seat = smin(c - 0.03 * (ax / 0.15) ** 2.6, 0.80 - 3.4 * (ax - 0.205), 0.05)
    side = S(0.20, 0.52, z)
    body = seat * (1 - side) + hood * side
    # foot wells, running up into the hood at the front
    floor = 0.315 + 0.012 * S(-0.2, -1.4, z) + 0.30 * S(0.24, 0.62, z) ** 1.4
    y = smax(body, floor, 0.045)
    deck = e - 0.004
    y = smax(y, deck - 2.6 * np.maximum(0, d - 0.105) * (1 - S(0.42, 0.72, z)), 0.028)
    y = np.where(d < 0.105, smax(np.minimum(y, deck + 0.02 + 3 * d), deck, 0.012), y)
    mat = np.zeros_like(y)  # 0 painted, 1 black grained plastic, 2 rubber, 3 foam mat, 4 vinyl
    # air vents in the flanks
    vz, vx = (z - 0.74) / 0.150, (t - (shoulder + 0.135)) / 0.075
    slant = vz + 0.35 * vx
    vent = np.maximum(np.abs(slant), np.abs(vx) + 0.25 * np.abs(slant)) - 1
    inside = S(0.02, -0.10, vent)
    fins = 0.5 + 0.5 * np.cos(slant * np.pi * 5.0)
    if fine:
        y = y - inside * (0.030 - 0.022 * S(0.35, 0.75, fins)) + 0.0035 * np.exp(-((vent / 0.05) ** 2))
    mat = np.where(vent < 0.03, 1, mat)
    # the lid of the front locker, and its black sill
    q = lid(x, z)
    if fine:
        y = y - 0.009 * np.exp(-((q / 0.0026) ** 4)) + 0.0018 * S(0.0, -0.012, q)
    # black panel from the console forward, so the paint does not dazzle
    glare = np.maximum(ax - (0.150 - 0.055 * S(0.75, 1.40, z)), np.maximum(z - 1.40 - 0.3 * ax, 0.28 - z))
    mat = np.where((glare < 0) & (z > 0.28), 1, mat)
    # mats
    well = (d > 0.112) & (y < 0.50) & (ax > 0.24) & (z < 0.50) & (y < floor + 0.02)
    mat = np.where(well, 3, mat)
    mat = np.where((z < 0.07) & (ax < 0.20) & (y > 0.62), 4, mat)
    # the rubber rail: a round bead with a groove on its inner side, then down the hull
    bead = e + 0.016 * np.sqrt(np.maximum(0, 1 - ((d - 0.026) / 0.027) ** 2)) - 0.001
    rib = 0.0016 * np.cos((d - 0.026) / 0.027 * np.pi * 3)
    y = np.where(d < 0.053, np.where(d < 0.004, e - 7.0 * np.maximum(0, 0.010 - d), bead + rib), y - 0.010 * np.exp(-(((d - 0.055) / 0.0028) ** 2)))
    mat = np.where(d < 0.0545, 2, mat)
    return np.maximum(y, 0.06), mat


def blur(a, r):
    k = np.exp(-0.5 * (np.arange(-3 * r, 3 * r + 1) / r) ** 2)
    k /= k.sum()
    pad = lambda v: np.pad(v, 3 * r, mode="edge")
    a = np.apply_along_axis(lambda v: np.convolve(pad(v), k, "valid"), 0, a)
    return np.apply_along_axis(lambda v: np.convolve(pad(v), k, "valid"), 1, a)


def noise(shape, cell, rng, octaves=5):
    """Soft cloudy noise, about -1 to 1."""
    H, W = shape
    out, amp, tot = np.zeros(shape, np.float32), 1.0, 0
    for _ in range(octaves):
        gh, gw = int(H / cell) + 3, int(W / cell) + 3
        g = rng.normal(size=(gh, gw)).astype(np.float32)
        yy, xx = np.arange(H) / cell, np.arange(W) / cell
        i, j = yy.astype(int), xx.astype(int)
        f, h = S(0, 1, yy - i)[:, None], S(0, 1, xx - j)[None]
        a, b, c, d = g[i][:, j], g[i][:, j + 1], g[i + 1][:, j], g[i + 1][:, j + 1]
        out += amp * ((a * (1 - h) + b * h) * (1 - f) + (c * (1 - h) + d * h) * f)
        tot += amp
        amp *= 0.55
        cell = max(1.0, cell / 2)
    return out / tot


def shade(y, dx, dz):
    """How much of the sky each spot sees: look around in 16 directions for the highest thing."""
    H, W = y.shape
    out = np.zeros_like(y)
    for k in range(16):
        a = 2 * np.pi * (k + 0.5) / 16
        best = np.zeros_like(y)
        for r in (0.006, 0.012, 0.022, 0.036, 0.055, 0.08, 0.12, 0.17, 0.24):
            i, j = int(round(np.sin(a) * r / dz)), int(round(np.cos(a) * r / dx))
            yy, xx = np.clip(np.arange(H) + i, 0, H - 1), np.clip(np.arange(W) + j, 0, W - 1)
            best = np.maximum(best, (y[yy][:, xx] - y) / r)
        s = np.sin(np.arctan(best))
        out += 1 - s * s
    return out / 16


def words(text, size, box):
    """Lettering, as a mask on the ground plan. box: centre x, centre z, turn in degrees, height in metres."""
    f = ImageFont.truetype(FONT, size)
    l, t, r, b = f.getbbox(text)
    im = Image.new("L", (r - l + 40, b - t + 40), 0)
    ImageDraw.Draw(im).text((20 - l, 20 - t), text, 255, font=f)
    m = np.asarray(im, np.float32) / 255
    cx, cz, turn, high = box
    x, z = GX - cx, GZ - cz
    a = np.radians(turn)
    u, v = x * np.cos(a) + z * np.sin(a), -x * np.sin(a) + z * np.cos(a)  # u to the reader's right, v up the letters
    k = (b - t) / high
    px, py = m.shape[1] / 2 - u * k, m.shape[0] / 2 - v * k
    i, j = np.clip(py.astype(int), 0, m.shape[0] - 2), np.clip(px.astype(int), 0, m.shape[1] - 2)
    fy, fx = np.clip(py - i, 0, 1), np.clip(px - j, 0, 1)
    out = (m[i, j] * (1 - fx) + m[i, j + 1] * fx) * (1 - fy) + (m[i + 1, j] * (1 - fx) + m[i + 1, j + 1] * fx) * fy
    return np.where((px > 0) & (px < m.shape[1] - 1) & (py > 0) & (py < m.shape[0] - 1), out, 0)


if __name__ == "__main__":
    out = sys.argv[1]
    rng = np.random.default_rng(4)
    xs, zs = X0 + (np.arange(N) + 0.5) / N * (X1 - X0), Z0 + (np.arange(N) + 0.5) / N * (Z1 - Z0)
    GX, GZ = np.meshgrid(xs, zs)
    y, mat = shape(GX, GZ)
    dx, dz = (X1 - X0) / N, (Z1 - Z0) / N
    ax, d, w = np.abs(GX), rail(GX, GZ), width(GZ)
    t = ax / np.maximum(w, 1e-3)

    # fine relief that only the light needs to know about
    grain = noise(y.shape, 5, rng, 2)
    fine = y.copy()
    fine += np.where(mat == 1, 0.00022 * grain, 0)
    fine += np.where(mat == 2, 0.00025 * grain, 0)
    mx, mz = GX / 0.030, GZ / 0.030
    diamond = np.abs(((mx + mz) % 1) - 0.5) + 0.0 * mx
    diamond2 = np.abs(((mx - mz) % 1) - 0.5)
    fine += np.where(mat == 3, 0.0028 * S(0.04, 0.12, np.minimum(diamond, diamond2)) + 0.0003 * grain, 0)
    fine += np.where(mat == 4, 0.0003 * noise(y.shape, 9, rng, 3), 0)
    fine += np.where(mat == 0, 0.00005 * noise(y.shape, 26, rng, 2), 0)  # orange peel in the gelcoat
    screws = []
    for sx in (-1, 1):
        screws += [(sx * 0.245, 0.60), (sx * 0.128, 0.36), (sx * 0.128, 0.50), (sx * 0.128, 0.64)]
    for sx, sz in screws:
        r = np.hypot(GX - sx, GZ - sz)
        a = np.arctan2(GZ - sz, GX - sx)
        fine += -0.0025 * np.exp(-(((r - 0.0062) / 0.0011) ** 2)) + 0.0012 * S(0.006, 0.004, r) - 0.0022 * S(0.0030, 0.0024, r * (1 + 0.12 * np.cos(6 * a)))
    gy, gx = np.gradient(blur(fine, 1), dz, dx)
    n = np.stack([-gx, np.ones_like(gx), -gy], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)

    ao = shade(y, dx, dz)
    ao = np.clip(ao, 0, 1)
    hollow = np.clip((blur(fine, 6) - fine) / 0.004, 0, 1)

    # ---- paint
    red, cream, black = np.array([0.56, 0.068, 0.018]), np.array([0.66, 0.62, 0.53]), np.array([0.017, 0.018, 0.019])
    col = np.broadcast_to(red, (N, N, 3)).copy()
    sweep = t - (0.62 - 0.10 * S(0.5, 1.4, GZ)) + 0.03 * np.sin(GZ * 3)
    band = S(0.004, -0.004, np.abs(sweep - 0.18) - 0.075 * S(1.75, 1.0, GZ)) * S(0.42, 0.46, GZ)
    col += (cream - col) * band[..., None]
    pin = S(0.0015, -0.0015, np.abs(sweep - 0.075) - 0.006) * S(0.42, 0.46, GZ)
    col += (np.array([0.80, 0.42, 0.03]) - col) * pin[..., None]
    paint = (mat == 0) & (d > 0.0545)
    text = np.zeros((N, N), np.float32)
    text = np.maximum(text, words("RESCUE", 150, (0.235, 1.02, 90 - 12.5, 0.046)))
    text = np.maximum(text, words("RESCUE", 150, (-0.235, 1.02, -(90 - 12.5), 0.046)))
    number = np.maximum(words("M 07", 150, (0.0, 1.30, 0, 0.040)), words("MANDOVI RIVER PATROL", 90, (0.0, 1.235, 0, 0.0105)))
    col += (cream * 1.05 - col) * (text * (mat == 0))[..., None]
    stuff = {1: black * 1.15, 2: black * 1.25, 3: np.array([0.040, 0.042, 0.045]), 4: np.array([0.026, 0.027, 0.029])}
    for k, c in stuff.items():
        col = np.where((mat == k)[..., None], c, col)
    col += (np.array([0.42, 0.41, 0.38]) - col) * (number * (mat == 1) * 0.85)[..., None]
    # wear: faded where the sun has been, dirt in the hollows, dried salt, scratches and scuffs
    fade = noise(y.shape, 330, rng, 5)
    col *= (1 + 0.10 * fade * paint)[..., None]
    dirt = np.clip(hollow * 1.1 + 0.6 * S(0.72, 0.35, ao), 0, 1) * S(-0.9, 0.9, noise(y.shape, 60, rng, 5))
    col += (np.array([0.035, 0.030, 0.022]) - col) * (dirt * 0.75)[..., None]
    salt = S(0.55, 1.25, noise(y.shape, 90, rng, 7) + 0.4 * noise(y.shape, 12, rng, 3)) * S(0.05, 0.4, ao)
    col += (np.array([0.40, 0.39, 0.36]) - col) * (salt * np.where(mat == 0, 0.05, 0.16))[..., None]
    scratch = np.zeros((N, N), np.float32)
    im = Image.new("L", (N * 2, N * 2), 0)
    dr = ImageDraw.Draw(im)
    for _ in range(260):
        px, pz = rng.random() * 2 * N, rng.random() * 2 * N
        a, l = rng.normal() * 0.7 + np.pi / 2, rng.lognormal(3.6, 0.8)
        b = a + rng.normal() * 0.25
        q = [(px, pz), (px + np.cos(a) * l, pz + np.sin(a) * l), (px + np.cos(a) * l + np.cos(b) * l, pz + np.sin(a) * l + np.sin(b) * l)]
        dr.line(q, fill=int(rng.uniform(40, 200)), width=1 + int(rng.random() < 0.15))
    scratch = np.asarray(im.resize((N, N), Image.BOX), np.float32) / 255
    col += (np.array([0.50, 0.46, 0.42]) - col) * (scratch * np.where(mat == 0, 0.55, 0.25))[..., None]
    scuff = S(0.35, 1.1, noise(y.shape, 34, rng, 4)) * np.exp(-(((d - 0.026) / 0.018) ** 2))
    col += (np.array([0.10, 0.095, 0.085]) - col) * (scuff * 0.6)[..., None]

    rough = np.select([mat == 0, mat == 1, mat == 2, mat == 3], [0.13, 0.52, 0.62, 0.80], 0.46)
    rough = np.where((mat == 0) & (text > 0.5), 0.22, rough)
    rough = np.clip(rough + 0.30 * dirt + 0.22 * salt + 0.22 * scratch + 0.05 * fade * paint, 0.08, 0.95)

    save = lambda name, a, q: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)[::-1]).save(f"{out}/{name}.webp", quality=q, method=6)
    save("ski-c", np.sqrt(np.clip(col, 0, 1)), 88)
    save("ski-n", np.stack([n[..., 0] * 0.5 + 0.5, n[..., 2] * 0.5 + 0.5, ao], -1), 93)
    save("ski-m", np.stack([rough, mat / 8, S(0.0, 1.0, hollow)], -1), 86)

    # ---- the mesh: columns follow the outline, so the rail stays a clean line
    rows = np.unique(np.concatenate([np.linspace(-1.62, Z0, 22), np.linspace(Z0, 1.60, 200), 1.60 + 0.169 * np.sin(np.linspace(0, np.pi / 2, 44))]))
    s = np.linspace(0, 1, 78)
    half = np.concatenate([s[:-1] * 0.905, np.linspace(0.905, 1.0, 26), [1.02, 1.045]])
    cols = np.concatenate([-half[::-1], half[1:]])
    Z, T = np.meshgrid(rows, cols, indexing="ij")
    W = np.maximum(width(Z), 0.004)
    X = np.sign(T) * np.where(np.abs(T) <= 0.905, np.abs(T) / 0.905 * np.maximum(W - 0.058, 0.62 * W), np.maximum(W - 0.058, 0.62 * W) + (np.abs(T) - 0.905) / 0.095 * np.minimum(0.058, 0.38 * W))
    Y, _ = shape(X, Z, fine=False)
    skirt = np.abs(T) > 1.001
    Y = np.where(skirt, np.where(np.abs(T) > 1.03, 0.06, edge(Z) - 0.09), Y)
    np.savez(f"{out}/deck.npz", X=X, Y=Y, Z=Z)
    print("deck", X.shape, "materials", [int((mat == k).sum()) for k in range(5)], "highest", y.max().round(3))
