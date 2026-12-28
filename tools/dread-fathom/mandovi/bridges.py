"""The crossings at Panjim: the old low bridge, and Atal Setu above it. Both run along x; the river passes under along z.

Atal Setu as built: 21 m wide, masts 150 m apart in the middle of the road, 70 m high, 88 stays in one plane (harp).
"""
from math import pi

import numpy as np

from build import *


def pointed(b, hx, hz, y0, y1, mat=CONCRETE):
    """A pile cap with a cutwater at both ends."""
    n = 1.35
    ring = [(-hx, -hz), (0, -hz - hx * n), (hx, -hz), (hx, hz), (0, hz + hx * n), (-hx, hz)]
    for (xa, za), (xb, zb) in zip(ring, ring[1:] + ring[:1]):
        b.quad((xb, y0, zb), (xa, y0, za), (xa, y1, za), (xb, y1, zb), mat, 0, cell=0.9)
    b.fan([(x, y1, z) for x, z in ring[::-1]], mat, 0)


def streetlight(b, x, y, z, side, h=8.5, ph=0):
    b.tube([(x, y, z), (x, y + h * 0.7, z), (x, y + h, z)], [0.10, 0.075, 0.055], 8, PAINT, CREAM)
    b.tube([(x, y + h, z), (x, y + h + 0.42, z + side * 0.7), (x, y + h + 0.5, z + side * 1.9)], 0.045, 6, PAINT, CREAM)
    b.box(x - 0.17, x + 0.17, y + h + 0.44, y + h + 0.60, z + side * 1.9 - 0.42, z + side * 1.9 + 0.42, PAINT, CREAM, skip="y", cell=9)
    b.quad((x - 0.15, y + h + 0.43, z + side * 1.9 - 0.4), (x + 0.15, y + h + 0.43, z + side * 1.9 - 0.4), (x + 0.15, y + h + 0.43, z + side * 1.9 + 0.4), (x - 0.15, y + h + 0.43, z + side * 1.9 + 0.4), LAMP, 0, ph)


def span(seed=21, L=45.0):
    """One length of the old bridge, with the pier at its low end."""
    b = Build(seed, 1.6)
    hz, top = 5.25, 15.0
    b.box(0.04, L - 0.04, top - 0.32, top, -hz, hz, CONCRETE, 0, cell=1.8)
    for z in (-3.9, -1.3, 1.3, 3.9):  # girders with a wide foot
        b.box(0.5, L - 0.5, top - 2.3, top - 0.32, z - 0.16, z + 0.16, CONCRETE, 0, skip="yY", cell=1.8)
        b.box(0.5, L - 0.5, top - 2.62, top - 2.3, z - 0.38, z + 0.38, CONCRETE, 0, cell=1.8)
        b.box(0.5, L - 0.5, top - 0.55, top - 0.32, z - 0.45, z + 0.45, CONCRETE, 0, skip="Y", cell=1.8)
    for x in np.linspace(0.7, L - 0.7, 6):
        b.box(x - 0.15, x + 0.15, top - 2.1, top - 0.32, -3.9, 3.9, CONCRETE, 0, skip="Yz", cell=1.6)
    for sz in (-1, 1):
        z = sz * (hz - 0.14)
        for x in np.arange(0.4, L, 2.0):
            b.box(x - 0.11, x + 0.11, top, top + 1.12, z - 0.12, z + 0.12, CONCRETE, 0, skip="y", cell=2)
        for y in (0.3, 0.62, 0.94):
            b.box(0.1, L - 0.1, top + y, top + y + 0.14, z - 0.06, z + 0.06, CONCRETE, 0, cell=3)
        b.box(0.04, L - 0.04, top - 0.1, top + 0.18, sz * hz - 0.25, sz * hz + 0.05, CONCRETE, 0, cell=2.4)
        for x in np.arange(4, L, 9.0):  # drains that have painted the girders black for fifty years
            b.tube([(x, top - 0.2, sz * (hz - 0.5)), (x, top - 1.1, sz * (hz - 0.5))], 0.08, 6, PAINT, BLACK)
    for i, x in enumerate((9.0, 31.5)):
        streetlight(b, x, top, -hz + 0.35, 1, ph=(40, 170)[i])
    b.tube([(0, top - 0.75, hz + 0.18), (L, top - 0.75, hz + 0.18)], 0.16, 8, PAINT, BLACK)  # water main
    # the pier
    for z in (-2.9, 2.9):
        b.lathe([(1.15, 1.4), (1.15, 10.4)], 0, z, 20, CONCRETE, 0, cell=1.1)
    for sz in (-1, 1):
        b.quad((-1.15, 10.4, sz * 3.9), (1.15, 10.4, sz * 3.9), (1.15, 11.5, sz * 5.4), (-1.15, 11.5, sz * 5.4), CONCRETE, 0, cell=1.1)
        b.quad((-1.15, 11.5, sz * 5.4), (1.15, 11.5, sz * 5.4), (1.15, 12.38, sz * 5.4), (-1.15, 12.38, sz * 5.4), CONCRETE, 0, cell=1.1)
        b.quad((sz * 1.15, 10.4, 3.9), (sz * 1.15, 10.4, -3.9), (sz * 1.15, 12.38, -3.9), (sz * 1.15, 12.38, 3.9), CONCRETE, 0, cell=1.0)
        for s2 in (-1, 1):
            b.quad((sz * 1.15, 10.4, s2 * 3.9), (sz * 1.15, 11.5, s2 * 5.4), (sz * 1.15, 12.38, s2 * 5.4), (sz * 1.15, 12.38, s2 * 3.9), CONCRETE, 0, cell=1.0)
    b.quad((-1.15, 10.4, -3.9), (1.15, 10.4, -3.9), (1.15, 10.4, 3.9), (-1.15, 10.4, 3.9), CONCRETE, 0, cell=1.0)
    b.quad((-1.15, 12.38, 5.4), (1.15, 12.38, 5.4), (1.15, 12.38, -5.4), (-1.15, 12.38, -5.4), CONCRETE, 0, cell=1.6)
    for z in (-3.9, -1.3, 1.3, 3.9):
        for x in (-0.6, 0.6):
            b.box(x - 0.3, x + 0.3, 12.38, 12.42, z - 0.35, z + 0.35, PAINT, BLACK, cell=9)
    pointed(b, 2.5, 5.0, -0.9, 1.45)
    for x in (-1.5, 1.5):
        for z in (-4.6, -1.6, 1.6, 4.6):
            b.lathe([(0.62, -11), (0.62, -0.9)], x, z, 12, CONCRETE, 0, cell=1.6)
    for sx in (-1, 1):  # old timber fenders, hanging loose
        for z in np.linspace(-4.4, 4.4, 6):
            b.bar((sx * 2.72, -2.6, z + 0.1), (sx * (2.62 + 0.10 * b.r.random()), 2.3 + 0.4 * b.r.random(), z), 0.26, 0.22, PLANK, 0, ends=True, cell=2)
        b.bar((sx * 2.9, 0.95, -5.0), (sx * 2.9, 0.95, 5.0), 0.22, 0.26, PLANK, 0, ends=True, cell=2)
    return b.done()


def setu(seed=22):
    """One mast of Atal Setu with half a span of road to each side."""
    b = Build(seed, 2.2)
    H, half = 30.0, 75.0
    # road: a box with leaning sides, wings carried by struts
    prof = [(10.5, H), (10.5, H - 0.32), (6.1, H - 0.75), (3.6, H - 3.5), (-3.6, H - 3.5), (-6.1, H - 0.75), (-10.5, H - 0.32), (-10.5, H), ]
    for x0 in np.arange(-half, half, 50.0):
        x1 = x0 + 50
        for (za, ya), (zb, yb) in zip(prof[:-1], prof[1:]):
            b.quad((x0, yb, zb), (x1, yb, zb), (x1, ya, za), (x0, ya, za), CONCRETE, 0, cell=3.0)
        b.quad((x0, H, 10.5), (x1, H, 10.5), (x1, H, -10.5), (x0, H, -10.5), CONCRETE, 0, cell=5)
        for sz in (-1, 1):
            b.box(x0, x1, H, H + 1.05, sz * 10.35 - 0.16, sz * 10.35 + 0.16, CONCRETE, 0, skip="y", cell=3)
            b.box(x0, x1, H, H + 0.8, sz * 1.5 - 0.12, sz * 1.5 + 0.12, CONCRETE, 0, skip="y", cell=5)
    for x in np.arange(-half + 2.5, half, 5.0):
        for sz in (-1, 1):
            b.bar((x, H - 3.35, sz * 3.7), (x, H - 0.55, sz * 9.2), 0.34, 0.34, CONCRETE, 0, cell=3)
    # mast
    for y0, y1 in ((H, 44), (44, 57), (57, 70)):
        k = lambda y: 1 - 0.34 * (y - H) / 40
        a, c = (2.35 * k(y0), 1.05 * k(y0)), (2.35 * k(y1), 1.05 * k(y1))
        for (sx, sz), (tx, tz) in zip(((-1, 1), (1, 1), (1, -1), (-1, -1)), ((1, 1), (1, -1), (-1, -1), (-1, 1))):
            b.quad((sx * a[0], y0, sz * a[1]), (tx * a[0], y0, tz * a[1]), (tx * c[0], y1, tz * c[1]), (sx * c[0], y1, sz * c[1]), CONCRETE, 0, cell=2.2)
        for sx in (-1, 1):  # strips of light up the edges
            for sz in (-1, 1):
                b.bar((sx * a[0] * 1.01, y0, sz * a[1] * 1.03), (sx * c[0] * 1.01, y1, sz * c[1] * 1.03), 0.10, 0.10, NEON, 0, ph=int(100 + 4 * (y0 - H) / 13))
    b.quad((-1.55, 70, 0.7), (1.55, 70, 0.7), (1.55, 70, -0.7), (-1.55, 70, -0.7), CONCRETE, 0)
    b.box(-0.2, 0.2, 70, 71.6, -0.2, 0.2, PAINT, RED)
    b.lathe([(0.02, 71.6), (0.2, 71.7), (0.2, 72.0), (0.02, 72.1)], 0, 0, 8, NEON, 0, ph=250)
    for i in range(11):  # stays
        xd, ym = 13 + 5.6 * i, 38.5 + 2.75 * i
        for sx in (-1, 1):
            for dz in (-0.28, 0.28):
                p = np.linspace(0, 1, 9)[:, None]
                q = np.array([sx * 1.6, ym, dz]) * (1 - p) + np.array([sx * xd, H + 0.5, dz]) * p
                q[:, 1] -= 0.012 * xd * np.sin(p[:, 0] * pi)
                b.tube(q, 0.115, 6, PAINT, OCHRE)
            b.lathe([(0.3, H), (0.3, H + 0.9), (0.16, H + 1.5)], sx * xd, 0, 8, PAINT, CREAM)
    for x in np.arange(-half + 6, half, 23.0):
        for s in (-1, 1):
            streetlight(b, x, H, s * 1.2, s, 9.0, ph=int((x + 75) * 1.3 + (s > 0) * 60) % 200 + 20)
    # pier: a flat sided column that opens under the road
    ys = np.array([1.8, 6, 12, 18, 21.5, 24, 26.5])
    wz, wx = np.array([3.4, 3.2, 3.1, 3.1, 3.3, 4.0, 5.2]), np.array([2.2, 2.05, 2.0, 2.0, 2.05, 2.3, 2.7])
    g = np.linspace(0, 2 * pi, 33)
    se = lambda t: np.sign(t) * np.abs(t) ** 0.55
    P = np.stack([np.stack([se(np.sin(g)) * wx[i], 0 * g + ys[i], se(np.cos(g)) * wz[i]], -1) for i in range(len(ys))])
    Q = np.concatenate([P[i : i + 1] * (1 - t) + P[i + 1 : i + 2] * t for i in range(len(ys) - 1) for t in np.linspace(0, 1, 5)[: 4 if i < len(ys) - 2 else 5]])
    b.grid(Q, CONCRETE, 0)
    pointed(b, 6.2, 7.2, -1.2, 1.9)
    b.box(-3.4, 3.4, 1.9, 2.5, -4.8, 4.8, CONCRETE, 0, skip="y", cell=1.2)
    for x in (-4.2, 0, 4.2):
        for z in (-6.5, -2.2, 2.2, 6.5):
            b.lathe([(0.95, -13), (0.95, -1.2)], x, z, 14, CONCRETE, 0, cell=1.6)
    return b.done()


def old_piers(seed=23):
    """What is left of the bridge that fell in 1986: two stumps with iron showing."""
    b = Build(seed)
    r = b.r

    def here(x, y, z):
        return (np.abs(x) < 1.7) & (np.abs(z) < 4.2) & (y < 2.6 + 0.9 * np.sin(z * 1.1) + 0.7 * np.sin(x * 2.3 + 1) - 0.25 * z)

    b.masonry(here, (-2.1, -9, -4.5), (2.1, 5, 4.5), 0.6, CONCRETE, 0, 0.12, seed)
    for _ in range(26):
        x, z = r.uniform(-1.3, 1.3), r.uniform(-3.8, 3.8)
        y = 2.2 + 0.9 * np.sin(z * 1.1) + 0.7 * np.sin(x * 2.3 + 1) - 0.25 * z
        d = r.normal(0, 0.5, 3)
        b.tube([(x, y - 0.4, z), (x + 0.1 * d[0], y + 0.5, z + 0.1 * d[1]), (x + d[0], y + 1.0 + 0.4 * d[2], z + d[1])], 0.028, 5, RUST, 0)
    return b.done()


PARTS = {"span": span, "setu": setu, "stump": old_piers}

if __name__ == "__main__":
    import sys

    for k in sys.argv[2:] or PARTS:
        save(f"{sys.argv[1]}/{k}.npz", PARTS[k]())
