"""The boats: laid up ore barges, the casino ship off Panjim, a river ferry, a trawler, a canoe, and the beacons.

All of them point their bow at +z and float with the water at y = 0.
"""
from math import cos, pi, sin

import numpy as np

from build import *


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def hull(b, zs, half, keel, deck, mat, paint=0, bulw=None, low=0.86, rows=7, bilge=0.9, band=None):
    """half, keel, deck: functions of z. low: how much narrower it is at the bilge. Both sides and the bottom."""
    zs = np.asarray(zs, float)
    hb, k, d = half(zs), keel(zs), deck(zs)
    lw = low(zs) if callable(low) else np.full(len(zs), low)
    top = d if bulw is None else d + bulw(zs)
    for s in (1, -1):
        v = np.linspace(0, 1, rows)[:, None]
        y = (k + bilge) * (1 - v) + top * v
        x = hb * (lw + (1 - lw) * np.sin(np.clip(v, 0, 1) * pi / 2) ** 0.9)
        P = np.stack([s * x, y, np.broadcast_to(zs, y.shape)], -1)
        uv = np.stack([P[..., 2] * s * -1.0, P[..., 1]], -1)
        for a in range(0, len(zs) - 1, 12):
            c = min(a + 13, len(zs))
            b.grid(P[:, a:c], mat, paint, uv=uv[:, a:c], flip=s > 0)
        g = np.linspace(0, pi / 2, 5)[:, None]
        B = np.stack([s * (hb * lw - 0.0) * np.concatenate([np.cos(g) * 0.12 + 0.88, np.zeros((1, 1))]) * np.ones((1, len(zs))), np.concatenate([k + bilge * (1 - np.sin(g)), k[None]]), np.broadcast_to(zs, (6, len(zs)))], -1)
        b.grid(B, mat, paint, flip=s < 0)
        if bulw is not None:  # the inside of the bulwark
            In = np.stack([np.stack([s * (hb - 0.12), q, zs], -1) for q in (d, top)])
            b.grid(In, mat, paint, flip=s < 0)
            b.tube(np.stack([s * (hb - 0.05), top, zs], -1), 0.07, 6, mat, paint)
    b.grid(np.stack([np.stack([s * (hb - 0.02), d, zs], -1) for s in (1, 0.33, -0.33, -1)]), mat, paint)  # deck
    e = np.array([[-hb[0], top[0]], [hb[0], top[0]], [hb[0] * lw[0], k[0]], [-hb[0] * lw[0], k[0]]])  # transom
    b.quad(*[(x, y, zs[0]) for x, y in (e[1], e[0], e[3], e[2])][::-1], mat, paint, cell=1.2) if abs(top[0] - k[0]) > 0.05 else None


def ring(b, c, n, R, r, mat, paint, sides=8, m=20):
    """A lifebelt or a tyre."""
    n = unit(np.asarray(n, float))
    a = unit(np.cross(n, UP) if abs(n[1]) < 0.9 else np.cross(n, (1, 0, 0)))
    c, d = np.asarray(c, float), np.cross(n, a)
    g, h = np.linspace(0, 2 * pi, m + 1), np.linspace(0, 2 * pi, sides + 1)
    o = a * np.cos(g)[:, None] + d * np.sin(g)[:, None]
    N = o[None] * np.cos(h)[:, None, None] + n * np.sin(h)[:, None, None]
    b.grid(c + o[None] * R + N * r, mat, paint, n=N, uv=np.stack(np.broadcast_arrays(g[None] * R, h[:, None] * r), -1))


def chain(b, p, q, link=0.42, w=0.085, sag=0.0):
    p, q = np.asarray(p, float), np.asarray(q, float)
    m = max(2, int(np.linalg.norm(q - p) / link))
    t = np.linspace(0, 1, m + 1)[:, None]
    P = p * (1 - t) + q * t - UP * sag * np.sin(t * pi)
    for i in range(m):
        if i % 2:
            b.bar(P[i] - (P[i + 1] - P[i]) * 0.12, P[i + 1] + (P[i + 1] - P[i]) * 0.12, w * 2.4, w * 0.8, RUST, 0)
        else:
            b.bar(P[i] - (P[i + 1] - P[i]) * 0.12, P[i + 1] + (P[i + 1] - P[i]) * 0.12, w * 0.8, w * 2.4, RUST, 0)


def cabin(b, x0, x1, z0, z1, y, h, paint=WHITE, n=(3, 3), wh=(0.9, 0.8), y0=1.15, lit=0.0, mat=PAINT, band=0.07, door=False, over=0.18):
    """One floor of a deckhouse, with a row of windows on every side."""
    r = b.r
    for nn, o, L, m in (((0, 0, 1), (x0, y, z1), x1 - x0, n[0]), ((0, 0, -1), (x1, y, z0), x1 - x0, n[0]), ((1, 0, 0), (x1, y, z1), z1 - z0, n[1]), ((-1, 0, 0), (x0, y, z0), z1 - z0, n[1])):
        hs = [hole(s, y0, min(wh[0], L / m - 0.3), wh[1], fill="lit" if r.random() < lit else "dark", band=band, wood=WHITE) for s in (np.arange(m) + 0.5) * L / m] if m else []
        if door and nn[0] and m:
            hs[0] = hole(hs[0]["s"], 0.12, 0.8, 1.95, 0.0, fill="void", band=0.06)
        b.wall(o, nn, L, h, mat, paint, holes=hs, depth=0.1, trim=paint, cell=1.3)
    b.box(x0 - over, x1 + over, y + h, y + h + 0.12, z0 - over, z1 + over, mat, paint, cell=1.8)


def barge(seed=31):
    """An ore barge: a long black box that carried iron down the river. Laid up for years."""
    b = Build(seed, 1.5)
    r = b.r
    zs = np.r_[np.linspace(-31, -23, 5), np.linspace(-20, 19, 14), np.linspace(20.5, 31, 9)]
    half = lambda z: 6.2 * (1 - 0.80 * smooth(18, 33.5, z) ** 1.6) * (1 - 0.06 * smooth(-26, -31, z))
    keel = lambda z: -2.2 + 4.6 * smooth(19, 33, z) ** 1.3 + 2.2 * smooth(-24, -32, z)
    deck = lambda z: 3.5 + 1.5 * smooth(18, 31, z) + 0.7 * smooth(-22, -31, z)
    hull(b, zs, half, keel, deck, RUST, 0, bulw=lambda z: 0.10 + 0.95 * smooth(22, 24, z) + 0.9 * smooth(-19, -21, z), low=lambda z: 0.97 - 0.32 * smooth(16, 31, z), rows=8)
    for y in (0.9, 2.9):  # rubbing strakes
        for s in (1, -1):
            z = zs[1:-3]
            v = np.clip((y - keel(z) - 0.9) / (deck(z) - keel(z) - 0.9), 0, 1)
            lw = 0.97 - 0.32 * smooth(16, 31, z)
            b.tube(np.stack([s * half(z) * (lw + (1 - lw) * np.sin(v * pi / 2) ** 0.9) * 1.004, 0 * z + y, z], -1), 0.13, 7, RUST, 0)
    for z in np.arange(-15, 20, 5.0):  # tyres
        for s in (1, -1):
            if r.random() < 0.75:
                y = 1.9 + 0.3 * r.random()
                ring(b, (s * 6.42, y, z + r.random()), (1, 0, 0), 0.42, 0.17, PLAIN, BLACK)
                b.bar((s * 6.38, y + 0.4, z + 0.5), (s * 6.24, 3.6, z + 0.5), 0.05, 0.05, RUST, 0)
    # the hold and its ribs
    for s in (1, -1):
        b.box(min(s * 4.7, s * 4.86), max(s * 4.7, s * 4.86), 3.5, 5.0, -14, 19, RUST, 0, skip="y", cell=1.5)
        b.box(min(s * 4.6, s * 5.05), max(s * 4.6, s * 5.05), 4.94, 5.08, -14.2, 19.2, RUST, 0, cell=2.5)
        for z in np.arange(-13.4, 19, 1.5):
            b.quad((s * 4.86, 3.5, z), (s * 5.35, 3.5, z), (s * 4.95, 4.95, z), (s * 4.86, 4.95, z), RUST, 0, cell=9)
    for z in (-14, 19):
        b.box(-4.86, 4.86, 3.5, 5.0, z - 0.08, z + 0.08, RUST, 0, skip="y", cell=1.5)
    b.quad((-4.7, 4.1, 19), (4.7, 4.1, 19), (4.7, 4.1, -14), (-4.7, 4.1, -14), PLAIN, BLACK, cell=8)
    t = np.linspace(-1, 1, 9)
    U, Z = np.meshgrid(t, np.linspace(-13, 18, 24))
    H = 4.1 + 1.3 * (1 - np.abs(U) ** 1.6) * (0.55 + 0.45 * np.sin(Z * 0.7) * np.sin(Z * 0.31 + 2)) + r.normal(0, 0.05, U.shape)
    b.grid(np.stack([U * 4.65, H, Z], -1), ROCK, 0, flip=True)
    # house aft
    y = 4.0
    cabin(b, -4.2, 4.2, -28.5, -18.5, y, 2.5, WHITE, (3, 4), (0.62, 0.62), 1.2, door=True)
    cabin(b, -3.4, 3.4, -28.0, -20.0, y + 2.62, 2.4, WHITE, (3, 3), (0.75, 0.75), 1.05, door=True)
    cabin(b, -2.9, 2.9, -25.5, -20.6, y + 5.14, 2.4, WHITE, (5, 4), (0.95, 0.95), 1.05, over=0.55)
    for (x0, x1, z0, z1, yy) in ((-4.3, 4.3, -28.6, -18.4, y + 2.62), (-3.8, 3.8, -28.4, -19.8, y + 5.14)):
        for p, q in (((x0, yy, z1), (x1, yy, z1)), ((x1, yy, z1), (x1, yy, z0)), ((x1, yy, z0), (x0, yy, z0)), ((x0, yy, z0), (x0, yy, z1))):
            b.rail(p, q, 1.0, 1.25, PAINT, WHITE, 0.045, knees=2)
    b.lathe([(0.75, y + 5.1), (0.7, y + 8.4), (0.78, y + 8.45), (0.78, y + 8.6), (0.6, y + 8.62)], 0, -27.0, 14, PAINT, BLACK)
    b.tube([(0, y + 7.6, -22.6), (0, y + 13.0, -22.9)], [0.14, 0.07], 8, PAINT, CREAM)
    b.bar((-1.6, y + 11.2, -22.8), (1.6, y + 11.2, -22.8), 0.07, 0.07, PAINT, CREAM)
    b.lathe([(0.02, y + 13.0), (0.13, y + 13.05), (0.13, y + 13.25), (0.02, y + 13.3)], 0, -22.9, 8, LAMP, 0, ph=235)
    for x in (-1.3, 1.3):
        b.tube([(x, y + 7.6, -21.4), (x, y + 9.0 + x, -21.4)], 0.03, 5, PAINT, WHITE)
    for s in (1, -1):
        ring(b, (s * 4.32, y + 1.5, -21.6), (1, 0, 0), 0.33, 0.075, PAINT, ORANGE)
    # bow: winch, bitts, anchor and its chain going down
    for z in (21.5, 27.5):
        for x in (-1.2, 1.2):
            b.lathe([(0.24, deck(z)), (0.22, deck(z) + 0.75), (0.34, deck(z) + 0.78), (0.34, deck(z) + 0.86), (0.02, deck(z) + 0.88)], x, z, 10, RUST, 0)
    with b.at(0, float(deck(24.5)) + 0.7, 24.5, roll=pi / 2):
        b.lathe([(0.02, -1.6), (0.55, -1.6), (0.55, -1.45), (0.3, -1.42), (0.3, 1.42), (0.55, 1.45), (0.55, 1.6), (0.02, 1.6)], 0, 0, 14, RUST, 0)
    for s in (1, -1):
        b.box(s * 1.0 - 0.1, s * 1.0 + 0.1, float(deck(24.5)), float(deck(24.5)) + 0.9, 24.1, 24.9, RUST, 0)
        b.lathe([(0.3, 2.6), (0.44, 2.7), (0.44, 2.95), (0.3, 3.05)], s * (half(np.array(29.0)) + 0.12), 29.0, 10, RUST, 0)
        x = s * float(half(np.array(29.0)) + 0.2)
        chain(b, (x, 2.8, 29.1), (x + s * 1.2, -12, 40), 0.5, 0.10, 1.2)
    return b.done()


def letters(b, text, x, y, z, h, r=0.07, ph=0, mat=NEON):
    """Letters bent out of neon tube, read from the +x side."""
    A = {"C": [[(0.9, 0.85), (0.7, 1), (0.3, 1), (0.05, 0.75), (0.05, 0.25), (0.3, 0), (0.7, 0), (0.9, 0.15)]], "A": [[(0, 0), (0.5, 1), (1, 0)], [(0.2, 0.36), (0.8, 0.36)]],
         "S": [[(0.92, 0.84), (0.7, 1), (0.28, 1), (0.08, 0.8), (0.14, 0.6), (0.85, 0.42), (0.94, 0.2), (0.7, 0), (0.28, 0), (0.05, 0.17)]], "I": [[(0.5, 0), (0.5, 1)]],
         "N": [[(0.05, 0), (0.05, 1), (0.95, 0), (0.95, 1)]], "O": [[(0.5, 1), (0.2, 0.93), (0.04, 0.65), (0.04, 0.35), (0.2, 0.07), (0.5, 0), (0.8, 0.07), (0.96, 0.35), (0.96, 0.65), (0.8, 0.93), (0.5, 1)]]}
    w = h * 0.72
    for i, c in enumerate(text):
        u0 = z - i * w * 1.28
        for s in A[c]:
            q = np.array(s, float)
            P = np.stack([0 * q[:, 0] + x, y + q[:, 1] * h, u0 - q[:, 0] * w * (0.6 if c == "I" else 1)], -1)
            for a, d in zip(P[:-1], P[1:]):
                b.tube([a - (d - a) * 0.02, d + (d - a) * 0.02], r, 6, mat, 0, ph=ph + i * 5)


def casino(seed=32):
    """A white river ship of four floors, all glass and neon."""
    b = Build(seed, 1.6)
    r = b.r
    zs = np.r_[np.linspace(-29, -20, 5), np.linspace(-16, 14, 9), np.linspace(16, 31, 12)]
    half = lambda z: 6.4 * (1 - smooth(12, 32.5, z) ** 1.9) * (1 - 0.08 * smooth(-24, -29, z)) + 0.05
    keel = lambda z: -2.4 + 2.6 * smooth(24, 31.5, z) ** 2 + 1.7 * smooth(-22, -30, z)
    deck = lambda z: 2.6 + 1.7 * smooth(8, 31, z)
    hull(b, zs, half, keel, deck, PAINT, WHITE, bulw=lambda z: 0.12 + 0.9 * smooth(14, 17, z), low=lambda z: 0.98 - 0.45 * smooth(10, 30, z), rows=8)
    for s in (1, -1):
        z = zs[:-3]
        b.tube(np.stack([s * half(z) * 1.006, 0 * z + 2.2, z], -1), 0.16, 7, PAINT, NIGHT)
        b.tube(np.stack([s * half(z) * 1.01, 0 * z + 2.55, z], -1), 0.045, 5, NEON, 0, ph=60)
    F = [2.6, 5.6, 8.5, 11.4]
    X, Z1, Z0 = [5.0, 5.0, 4.6, 3.4], [17.0, 14.5, 11.5, 6.0], [-27.0, -26.5, -25, -16]
    for i in range(4):
        x, z0, z1, y = X[i], Z0[i], Z1[i], F[i]
        cabin(b, -x, x, z0, z1, y, 2.78 if i < 3 else 2.5, WHITE, (4 if i < 3 else 3, 15 - 2 * i), (9, 1.55), 0.75, lit=0.86, band=0.0, over=0)
        w = 6.3 if i < 3 else 4.8
        b.box(-w, w, y + 2.78, y + 2.92, z0 - 0.8, z1 + 1.8, PAINT, WHITE, cell=2.2)
        for s in (1, -1):  # neon under the edge of every deck
            b.bar((s * (w + 0.05), y + 2.80, z0 - 0.8), (s * (w + 0.05), y + 2.80, z1 + 1.8), 0.09, 0.09, NEON, 0, ph=[70, 20, 190, 110][i], cell=6)
            if i < 3:
                for z in np.arange(z0, z1 + 1.7, 3.4):
                    b.bar((s * (w - 0.2), y, z), (s * (w - 0.2), y + 2.8, z), 0.13, 0.13, PAINT, WHITE)
                b.rail((s * (w - 0.2), y, z0 - 0.6), (s * (w - 0.2), y, z1 + 1.6), 1.05, 0.55, PAINT, WHITE, 0.035, knees=1)
            for z in np.arange(z0 + 1, z1, 4.5):
                b.quad((s * (x + 0.25) - 0.12, y + 2.77, z - 0.35), (s * (x + 0.25) + 0.12, y + 2.77, z - 0.35), (s * (x + 0.25) + 0.12, y + 2.77, z + 0.35), (s * (x + 0.25) - 0.12, y + 2.77, z + 0.35), LAMP, 0, int(r.integers(10, 240)))
        b.bar((-w, y + 2.80, z1 + 1.86), (w, y + 2.80, z1 + 1.86), 0.09, 0.09, NEON, 0, ph=[70, 20, 190, 110][i], cell=6)
        for g in (z1 + 1.6,):
            b.rail((-(w - 0.2), y + (0 if i else 0.0), g), (w - 0.2, y, g), 1.05, 0.55, PAINT, WHITE, 0.035, knees=1)
    y = 14.3
    for s in (1, -1):  # the sign on both sides of the roof
        for z in np.arange(-13.5, 3.5, 2.2):
            b.bar((s * 3.2, y - 0.4, z), (s * 3.2, y + 2.6, z), 0.08, 0.08, PAINT, BLACK)
            b.bar((s * 3.2, y + 2.5, z), (s * 1.2, y - 0.4, z), 0.06, 0.06, PAINT, BLACK)
        for q in (y + 0.1, y + 2.35):
            b.bar((s * 3.2, q, -13.6), (s * 3.2, q, 3.2), 0.07, 0.07, PAINT, BLACK, cell=4)
    letters(b, "CASINO", 3.34, y + 0.15, 2.6, 2.1, 0.085, 130)
    with b.at(0, 0, -10.2, yaw=pi):
        letters(b, "CASINO", 3.34, y + 0.15, 2.6, 2.1, 0.085, 130)
    b.lathe([(1.0, 11.4), (0.9, 16.4), (1.0, 16.5), (1.0, 16.9), (0.8, 16.95)], 0, -20.5, 16, PAINT, NIGHT)
    b.tube([(0, 14.2, 4.8), (0, 20.5, 4.2)], [0.16, 0.07], 8, PAINT, WHITE)
    b.lathe([(0.02, 20.5), (0.16, 20.55), (0.16, 20.8), (0.02, 20.85)], 0, 4.2, 8, NEON, 0, ph=251)
    for k, z in enumerate(np.linspace(6.5, 27, 9)):  # strings of bulbs to the bow
        t = (z - 6.5) / 20.5
        yy = 20.0 - 14.2 * t - 1.4 * sin(t * pi)
        b.lathe([(0.02, yy - 0.09), (0.085, yy), (0.02, yy + 0.09)], 0, z, 6, LAMP, 0, ph=int(28 * k) % 200 + 20)
    b.tube([(0, 20.0 - 14.2 * t - 1.4 * sin(t * pi) + 0.1, 4.6 + 22.6 * t) for t in np.linspace(0, 1, 9)], 0.025, 5, PAINT, BLACK)
    for s in (1, -1):
        for z in (-18, -8, 2, 10):
            ring(b, (s * 6.18, 6.25, z), (1, 0, 0), 0.34, 0.075, PAINT, ORANGE)
    x = float(half(np.array(27.0))) + 0.15
    for s in (1, -1):
        chain(b, (s * x, 2.4, 27.2), (s * (x + 2), -12, 38), 0.5, 0.09, 0.8)
    return b.done()


def ferry(seed=33):
    """The flat ferry that runs between Ribandar and Chorao, adrift with its lamps on and nobody aboard."""
    b = Build(seed, 1.2)
    y, hw, L = 0.95, 3.9, 9.5
    for s in (1, -1):
        b.quad(*[(s * hw, a, c) for a, c in ((-1.0, s * 8.0), (-1.0, -s * 8.0), (y, -s * L), (y, s * L))], RUST, 0, cell=1.0)
        b.box(s * hw - 0.06, s * hw + 0.06, y, y + 1.15, -L, L, PAINT, GREEN, skip="y", cell=1.0)
        b.tube([(s * hw, y + 1.18, -L), (s * hw, y + 1.18, L)], 0.06, 7, PAINT, WHITE)
        b.tube([(s * (hw + 0.06), y - 0.12, -L), (s * (hw + 0.06), y - 0.12, L)], 0.13, 7, RUST, 0)
        for z in np.arange(-L + 0.6, L, 1.55):
            b.quad((s * (hw - 0.06), y, z), (s * (hw - 0.5), y, z), (s * (hw - 0.06), y + 1.0, z), (s * (hw - 0.06), y + 1.0, z), PAINT, GREEN, cell=9)
        for z in (-6.5, -2.0, 3.0, 7.0):
            ring(b, (s * (hw + 0.17), 0.62, z), (1, 0, 0), 0.38, 0.15, PLAIN, BLACK)
    for s in (1, -1):  # raked ends and the ramps, half up
        b.quad((s * hw, -1.0, s * 8.0), (-s * hw, -1.0, s * 8.0), (-s * hw, y, s * L), (s * hw, y, s * L), RUST, 0, cell=1.0) if s < 0 else b.quad((-hw, -1.0, 8.0), (hw, -1.0, 8.0), (hw, y, L), (-hw, y, L), RUST, 0, cell=1.0)
        a = 0.62 if s > 0 else 0.95
        with b.at(0, y, s * L, yaw=0 if s > 0 else pi, pitch=-a):
            b.box(-3.3, 3.3, -0.09, 0, 0, 3.6, RUST, 0, cell=1.0)
            for x in np.linspace(-3.1, 3.1, 5):
                b.box(x - 0.06, x + 0.06, -0.26, -0.09, 0, 3.5, RUST, 0, skip="Y", cell=2)
            for z in np.arange(0.3, 3.5, 0.4):
                b.box(-3.2, 3.2, 0, 0.035, z, z + 0.05, RUST, 0, skip="y", cell=3)
        for x in (-3.55, 3.55):
            b.bar((x, y, s * (L - 0.1)), (x, y + 3.0, s * (L - 0.1)), 0.16, 0.16, PAINT, GREEN)
            b.bar((x, y + 2.95, s * (L - 0.1)), (x * 0.93, y + 3.3 * sin(a), s * (L + 3.3 * cos(a))), 0.035, 0.035, PLAIN, BLACK)
    b.quad((-hw, y, L), (hw, y, L), (hw, y, -L), (-hw, y, -L), RUST, 0, cell=1.2)
    for z in (-3.2, 0, 3.2):  # painted lanes, worn
        b.box(-0.06, 0.06, y, y + 0.012, z - 1, z + 1, PAINT, WHITE, skip="y", cell=9)
    for s in (1, -1):  # covered benches down both sides
        x0, x1 = (2.55, 3.78) if s > 0 else (-3.78, -2.55)
        b.box(x0 - 0.25, x1 + 0.25, y + 2.42, y + 2.50, -6.4, 6.4, PAINT, WHITE, cell=1.4)
        for z in np.linspace(-6.1, 6.1, 6):
            b.bar((s * 2.6, y, z), (s * 2.6, y + 2.42, z), 0.07, 0.07, PAINT, GREEN)
            b.bar((s * 3.75, y + 1.1, z), (s * 3.75, y + 2.42, z), 0.07, 0.07, PAINT, GREEN)
        b.box(min(s * 3.3, s * 3.75), max(s * 3.3, s * 3.75), y + 0.42, y + 0.47, -6, 6, PLANK, 0, cell=2)
        for z in (-4.6, -1.5, 1.5, 4.6):
            b.quad((s * 3.1 - 0.05, y + 2.41, z - 0.5), (s * 3.1 + 0.05, y + 2.41, z - 0.5), (s * 3.1 + 0.05, y + 2.41, z + 0.5), (s * 3.1 - 0.05, y + 2.41, z + 0.5), LAMP, 0, 252)
    # the wheelhouse stands on a bridge across the deck
    for x in (-3.4, 3.4):
        for z in (-1.2, 1.2):
            b.bar((x, y, z), (x, y + 4.2, z), 0.17, 0.17, PAINT, GREEN)
    b.box(-3.7, 3.7, y + 4.2, y + 4.34, -1.6, 1.6, PAINT, GREEN, cell=1.4)
    cabin(b, -1.5, 1.5, -1.3, 1.3, y + 4.34, 2.15, WHITE, (3, 2), (0.78, 0.8), 0.95, lit=1.0, over=0.35)
    for p, q in (((-3.65, 1.55), (3.65, 1.55)), ((3.65, 1.55), (3.65, -1.55)), ((3.65, -1.55), (-3.65, -1.55)), ((-3.65, -1.55), (-3.65, 1.55))):
        b.rail((p[0], y + 4.34, p[1]), (q[0], y + 4.34, q[1]), 0.95, 0.9, PAINT, WHITE, 0.04, knees=2)
    for i in range(9):
        b.bar((3.0 - 0.0 * i, y + 0.45 * i + 0.3, -1.7 - 0.28 * (9 - i)), (2.3, y + 0.45 * i + 0.3, -1.7 - 0.28 * (9 - i)), 0.24, 0.04, RUST, 0)
    b.tube([(0, y + 6.6, 0), (0, y + 9.0, 0)], [0.05, 0.035], 6, PAINT, WHITE)
    b.lathe([(0.02, y + 9.0), (0.11, y + 9.04), (0.11, y + 9.24), (0.02, y + 9.28)], 0, 0, 8, LAMP, 0, ph=253)
    b.quad((0.75, y + 6.45, 1.75), (-0.75, y + 6.45, 1.75), (-0.75, y + 6.62, 1.80), (0.75, y + 6.62, 1.80), LAMP, 0, 254)
    for x in (-2.4, 2.4):
        ring(b, (x, y + 4.85, 1.68), (0, 0, 1), 0.33, 0.075, PAINT, ORANGE)
    # one scooter, still on its stand
    with b.at(1.2, y, 2.2, yaw=0.5, roll=0.13):
        for z in (-0.6, 0.6):
            ring(b, (0, 0.25, z), (1, 0, 0), 0.19, 0.06, PLAIN, BLACK, 6, 14)
        b.box(-0.14, 0.14, 0.28, 0.72, -0.72, -0.02, PAINT, RED, cell=9)
        b.box(-0.16, 0.16, 0.72, 0.82, -0.78, -0.02, PLAIN, BLACK, cell=9)
        b.box(-0.15, 0.15, 0.18, 0.26, -0.1, 0.45, PAINT, RED, cell=9)
        b.quad((-0.2, 0.25, 0.42), (0.2, 0.25, 0.42), (0.16, 0.95, 0.30), (-0.16, 0.95, 0.30), PAINT, RED, cell=9)
        b.bar((0, 0.25, 0.6), (0, 1.02, 0.34), 0.07, 0.07, PAINT, RED)
        b.bar((-0.32, 1.05, 0.30), (0.32, 1.05, 0.30), 0.04, 0.04, PLAIN, BLACK)
    return b.done()


def trawler(seed=34):
    """A wooden fishing trawler, high in the bow, her nets still hanging from the booms."""
    b = Build(seed, 1.0)
    zs = np.linspace(-6.5, 7.6, 20)
    half = lambda z: 2.35 * (1 - smooth(0.5, 7.9, z) ** 1.5) * (1 - 0.16 * smooth(-3, -6.5, z)) + 0.04
    keel = lambda z: -1.2 + 1.9 * smooth(4.5, 8, z) ** 1.6
    deck = lambda z: 0.75 + 1.25 * smooth(0, 7.6, z) ** 1.3 + 0.25 * smooth(-2, -6.5, z)
    hull(b, zs, half, keel, deck, PLANK, 0, bulw=lambda z: 0 * z + 0.55, low=lambda z: 0.80 - 0.45 * smooth(0, 7, z), rows=8, bilge=0.6)
    for y, c in ((0.42, RED), (0.62, WHITE)):
        for s in (1, -1):
            b.tube(np.stack([s * half(zs) * 1.012, deck(zs) - 0.2 + (y - 0.42), zs], -1)[:-1], 0.075, 6, PAINT, c)
    cabin(b, -1.15, 1.15, -4.6, -1.9, 0.9, 2.15, MAIN, (2, 2), (0.6, 0.6), 1.15, over=0.22)
    b.tube([(0, 1.0, -1.3), (0, 7.2, -1.5)], [0.10, 0.06], 8, PLANK, 0)
    for s in (1, -1):
        e = np.array((s * 3.9, 5.6, -2.4))
        b.tube([(s * 0.2, 1.6, -1.5), e], [0.07, 0.05], 7, PLANK, 0)
        b.bar(e, (0, 7.0, -1.5), 0.025, 0.025, PLAIN, BLACK)
        u, v = np.meshgrid(np.linspace(0, 1, 7), np.linspace(0, 1, 8))  # nets
        P = np.stack([s * (0.9 + 2.8 * u), 1.9 + 3.4 * u - v * (1.4 + 2.2 * u) * (0.8 + 0.3 * np.sin(u * 5)), -1.7 - 0.6 * u + 0.18 * np.sin(v * 5 + u * 4)], -1)
        for k in range(7):
            b.tube(P[:, k], 0.018, 4, PAINT, BLUE)
        for k in range(1, 8):
            b.tube(P[k], 0.014, 4, PAINT, BLUE)
    b.bar((0, 7.0, -1.5), (0, float(deck(np.array(7.3))) + 0.5, 7.3), 0.025, 0.025, PLAIN, BLACK)
    b.lathe([(0.02, 7.2), (0.09, 7.24), (0.09, 7.42), (0.02, 7.46)], 0, -1.5, 8, LAMP, 0, ph=90)
    for i in range(5):
        ring(b, (s * 0.0 + 0.5 * cos(i), 1.35 + 0.1 * i, 1.4 + 0.3 * sin(i * 2)), (0.2 * sin(i), 1, 0.2 * cos(i)), 0.42 - 0.03 * i, 0.055, PAINT, OCHRE, 6, 16)
    return b.done()


def canoe(seed=35):
    """A dugout with an outrigger, the kind that fishes the river at night."""
    b = Build(seed, 0.8)
    zs = np.linspace(-3.6, 3.6, 19)
    half = lambda z: 0.48 * (1 - np.abs(z / 3.75) ** 3.2) + 0.02
    keel = lambda z: -0.30 + 0.62 * np.abs(z / 3.6) ** 4
    deck = lambda z: 0.30 + 0.42 * np.abs(z / 3.6) ** 3
    for s in (1, -1):
        v = np.linspace(0, 1, 7)[:, None]
        for o, f in ((0.0, 1), (0.05, -1)):
            g = v * pi / 2
            P = np.stack([s * (half(zs) - o) * np.sin(g) ** 0.7, keel(zs) + o * 2 + (deck(zs) - keel(zs) - o * 2) * (1 - np.cos(g)), np.broadcast_to(zs, (7, 19))], -1)
            b.grid(P, PLANK, 0, flip=(s * f) > 0)
        b.tube(np.stack([s * half(zs), deck(zs), zs], -1), 0.035, 5, PLANK, 0)
    for z in (-2.0, 0.1, 1.9):
        b.box(-0.44, 0.44, 0.2, 0.25, z - 0.1, z + 0.1, PLANK, 0, cell=9)
    t = np.linspace(-1.9, 1.9, 9)
    b.tube(np.stack([0 * t - 1.7, 0.02 + 0.10 * (t / 1.9) ** 4, t], -1), 0.10, 8, PLANK, 0, caps=True)
    for z in (-1.2, 1.2):
        b.tube([(0.5, 0.42, z), (-0.6, 0.55, z), (-1.7, 0.10, z)], 0.04, 6, PLANK, 0)
    b.bar((0.15, 0.30, -1.8), (-0.1, 0.42, 1.2), 0.05, 0.035, PLANK, 0)
    return b.done()


def beacon(seed=36):
    """One of the seven: a steel float, a small lattice tower, a lamp in a cage."""
    b = Build(seed, 0.8)
    b.lathe([(0.55, -1.6), (0.6, -1.3), (1.05, -0.55), (1.22, -0.35), (1.22, 0.34), (1.12, 0.46), (0.02, 0.56)], 0, 0, 24, PAINT, RED, cell=0.5)
    b.lathe([(1.25, 0.02), (1.30, 0.06), (1.30, 0.20), (1.25, 0.24)], 0, 0, 24, PLAIN, BLACK)
    for k in range(4):
        a = k * pi / 2 + pi / 4
        lo, hi = np.array((0.66 * cos(a), 0.5, 0.66 * sin(a))), np.array((0.27 * cos(a), 2.95, 0.27 * sin(a)))
        a2 = a + pi / 2
        lo2, hi2 = np.array((0.66 * cos(a2), 0.5, 0.66 * sin(a2))), np.array((0.27 * cos(a2), 2.95, 0.27 * sin(a2)))
        b.bar(lo, hi, 0.07, 0.07, PAINT, RED)
        for t in (0.02, 0.36, 0.70):
            p, q = lo + (hi - lo) * t, lo2 + (hi2 - lo2) * t
            b.bar(p, q, 0.05, 0.05, PAINT, RED)
            b.bar(p, lo2 + (hi2 - lo2) * min(1, t + 0.32), 0.032, 0.032, PAINT, RED)
        b.lathe([(0.02, 0.56), (0.05, 0.6), (0.05, 0.82), (0.02, 0.84)], 0.95 * cos(a2 - pi / 4), 0.95 * sin(a2 - pi / 4), 6, PAINT, BLACK)
        b.bar((0.95 * cos(a - pi / 4), 0.5, 0.95 * sin(a - pi / 4)), (0.95 * cos(a - pi / 4), 0.78, 0.95 * sin(a - pi / 4)), 0.05, 0.05, RUST, 0)
    b.box(-0.36, 0.36, 1.35, 1.95, 0.50, 0.53, PAINT, WHITE, cell=9)
    b.box(-0.36, 0.36, 1.35, 1.95, -0.53, -0.50, PAINT, WHITE, cell=9)
    b.lathe([(0.02, 2.95), (0.36, 2.95), (0.36, 3.03), (0.17, 3.05), (0.17, 3.12)], 0, 0, 16, PAINT, BLACK)
    b.lathe([(0.155, 3.12), (0.175, 3.24), (0.155, 3.50), (0.08, 3.54)], 0, 0, 14, BEACON, 0)
    b.lathe([(0.21, 3.53), (0.21, 3.58), (0.09, 3.72), (0.02, 3.74)], 0, 0, 14, PAINT, BLACK)
    for k in range(6):
        a = k * pi / 3
        b.tube([(0.25 * cos(a), 3.02, 0.25 * sin(a)), (0.27 * cos(a), 3.3, 0.27 * sin(a)), (0.18 * cos(a), 3.66, 0.18 * sin(a))], 0.012, 5, PAINT, BLACK)
    chain(b, (0, -1.5, 0), (0.5, -11, 0.4), 0.4, 0.075)
    return b.done()


def mooring(seed=37):
    b = Build(seed, 0.8)
    b.lathe([(1.1, -1.4), (1.6, -0.6), (1.72, -0.4), (1.72, 0.62), (1.6, 0.78), (0.02, 0.86)], 0, 0, 26, RUST, 0, cell=0.6)
    ring(b, (0, 1.15, 0), (1, 0, 0), 0.3, 0.075, RUST, 0)
    b.box(-0.14, 0.14, 0.8, 0.98, -0.3, 0.3, RUST, 0, cell=9)
    chain(b, (0, -1.3, 0), (0.3, -12, 0.6), 0.55, 0.12)
    return b.done()


PARTS = {"barge": barge, "casino": casino, "ferry": ferry, "trawler": trawler, "canoe": canoe, "beacon": beacon, "mooring": mooring}

if __name__ == "__main__":
    import sys

    for k in sys.argv[2:] or PARTS:
        save(f"{sys.argv[1]}/{k}.npz", PARTS[k]())
