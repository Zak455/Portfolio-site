"""Ribandar and Panjim: old Goan houses, a church, the tower of St Augustine, quays, lamp posts and power poles."""
from math import pi

import numpy as np

from build import *


def bays(w, n, edge=1.5):
    return np.linspace(edge, w - edge, n)


def shut(r):
    """How a pair of shutters stands after a storm: open flat, half open, closed, or gone."""
    return tuple((None if r.random() < 0.12 else 2.75 + 0.2 * r.random() if r.random() < 0.55 else 0.02 if r.random() < 0.5 else 0.4 + 1.6 * r.random()) for _ in range(2))


def mansion(seed=1, w=15.0, d=11.0, n=5, wood=GREEN, floors=2, balcony="long", lit=0.35, top=None):
    """Two floors, a long balcony on brackets, arched windows, tiled roof. The ground floor is under water in the game."""
    b = Build(seed)
    r = b.r
    x0, F = -w / 2, [0.0, 4.2, 8.0, 11.6][: floors + 1]
    for i in range(floors):
        y, h = F[i], F[i + 1] - F[i]
        last = i == floors - 1
        tall = 2.55 if last else 2.4
        fill = lambda: "lit" if r.random() < lit * (1 if last else 0.3) else "dark"
        front = []
        for k, s in enumerate(bays(w, n)):
            door = i > 0 and balcony or (i == 0 and k == n // 2)
            front.append(hole(s, 0.0 if door else 0.85, 1.25, tall + (0.35 if door else -0.35), 0.62 if last else 0.2, fill=fill(), wood=wood if i else WHITE, leaf=shut(r) if i else (None, None), sill=not door))
        sides = lambda L, m: [hole(s, 0.9, 1.1, tall - 0.4, 0.55 if last else 0.2, fill=fill(), wood=WHITE, leaf=shut(r), sill=True) for s in bays(L, m, 1.7)]
        b.wall((x0, y, 0), (0, 0, 1), w, h, PLASTER, holes=front)
        b.wall((-x0, y, 0), (1, 0, 0), d, h, PLASTER, holes=sides(d, 3))
        b.wall((x0, y, -d), (-1, 0, 0), d, h, PLASTER, holes=sides(d, 3))
        b.wall((-x0, y, -d), (0, 0, -1), w, h, PLASTER, holes=[hole(s, 0.9, 1.1, 1.8, 0.2, fill="dark") for s in bays(w, 3, 2.5)])
        if i:
            b.ledge(x0, -x0, -d, 0, y - 0.24, y + 0.02, 0.14, steps=2)
        for cx, cz, nx, nz in ((x0, 0, -1, 1), (-x0, 0, 1, 1), (-x0, -d, 1, -1), (x0, -d, -1, -1)):  # white corners
            b.box(min(cx + nx * 0.06, cx - nx * 0.42), max(cx + nx * 0.06, cx - nx * 0.42), y, y + h, min(cz + nz * 0.06, cz - nz * 0.42), max(cz + nz * 0.06, cz - nz * 0.42), PLASTER, WHITE, skip="yY", cell=1.4)
    H = F[-1]
    b.ledge(x0, -x0, -d, 0, H - 0.42, H, 0.34, steps=3)
    b.roof(x0, -x0, -d, 0, H + 0.24, d * 0.27, over=0.66)
    if balcony:
        y = F[-2]
        spans = [(0.35, w - 0.35)] if balcony == "long" else [(s - 1.05, s + 1.05) for s in bays(w, n)]
        for s0, s1 in spans:
            a, c, z = x0 + s0, x0 + s1, 1.15
            b.box(a, c, y - 0.16, y, 0, z, PLASTER, WHITE, skip="z", cell=1.3)
            b.box(a - 0.05, c + 0.05, y - 0.24, y - 0.16, 0, z + 0.05, PLASTER, WHITE, skip="z", cell=1.3)
            for s in np.linspace(a + 0.25, c - 0.25, max(2, int((c - a) / 1.7) + 1)):  # stone brackets
                b.quad((s - 0.09, y - 0.24, z - 0.1), (s - 0.09, y - 0.24, 0), (s - 0.09, y - 0.95, 0), (s - 0.09, y - 0.5, 0.55), PLASTER, WHITE)
                b.quad((s + 0.09, y - 0.24, 0), (s + 0.09, y - 0.24, z - 0.1), (s + 0.09, y - 0.5, 0.55), (s + 0.09, y - 0.95, 0), PLASTER, WHITE)
                b.quad((s - 0.09, y - 0.95, 0.01), (s + 0.09, y - 0.95, 0.01), (s + 0.09, y - 0.5, 0.55), (s - 0.09, y - 0.5, 0.55), PLASTER, WHITE)
                b.quad((s - 0.09, y - 0.5, 0.55), (s + 0.09, y - 0.5, 0.55), (s + 0.09, y - 0.24, z - 0.1), (s - 0.09, y - 0.24, z - 0.1), PLASTER, WHITE)
            b.rail((a, y, z - 0.05), (c, y, z - 0.05), 0.95, 0.15)
            b.rail((a, y, 0), (a, y, z - 0.05), 0.95, 0.16)
            b.rail((c, y, z - 0.05), (c, y, 0), 0.95, 0.16)
            for s in np.linspace(a + 0.05, c - 0.05, max(2, int((c - a) / 3.4) + 1)):
                b.box(s - 0.05, s + 0.05, y, y + 1.08, z - 0.1, z, PAINT, BLACK, skip="y", cell=9)
    b.settle(0.018, 4.0, seed)
    return b.done()


def cottage(seed=2, wood=BLUE):
    """One floor with a deep porch on round columns, seats on both sides of the steps, a steep tiled roof."""
    b = Build(seed)
    r, w, d, h = b.r, 13.0, 9.0, 4.0
    b.box(-w / 2 - 0.25, w / 2 + 0.25, -1.1, 0, -d, 2.7, STONE, 0, skip="y", cell=1.2)
    front = [hole(s, 0.9, 1.15, 1.75, 0.5, fill="lit" if r.random() < 0.3 else "dark", wood=WHITE, leaf=shut(r), sill=True) for s in (1.6, 4.0, 9.0, 11.4)] + [hole(6.5, 0, 1.4, 2.75, 0.6, fill="door")]
    b.wall((-w / 2, 0, 0), (0, 0, 1), w, h, PLASTER, holes=front)
    for x, nx in ((w / 2, 1), (-w / 2, -1)):
        b.wall((x, 0, 0 if nx > 0 else -d), (nx, 0, 0), d, h, PLASTER, holes=[hole(s, 0.9, 1.1, 1.7, 0.45, fill="dark", wood=WHITE, leaf=shut(r), sill=True) for s in (2.2, 6.6)])
    b.wall((w / 2, 0, -d), (0, 0, -1), w, h, PLASTER)
    b.ledge(-w / 2, w / 2, -d, 0, h - 0.3, h, 0.22, steps=2)
    b.roof(-w / 2, w / 2, -d, 0, h + 0.2, 3.1, over=0.6)
    # the porch
    for x in (-6.1, -3.7, -1.25, 1.25, 3.7, 6.1):
        b.column(x, 2.35, 0, 2.66, 0.17)
    b.box(-6.4, 6.4, 2.66, 2.88, 2.17, 2.53, PLASTER, WHITE, cell=1.5)
    b.quad((-7.0, 2.72, 3.15), (7.0, 2.72, 3.15), (6.6, 3.95, 0.05), (-6.6, 3.95, 0.05), TILE, 0, cell=0.8)
    b.quad((7.0, 2.62, 3.15), (-7.0, 2.62, 3.15), (-6.6, 3.8, 0.05), (6.6, 3.8, 0.05), PLANK, 0, cell=1.6)
    b.quad((-7.0, 2.62, 3.15), (7.0, 2.62, 3.15), (7.0, 2.72, 3.15), (-7.0, 2.72, 3.15), PLANK, 0, cell=3)
    for a, c in ((-6.1, -1.25), (1.25, 6.1)):
        b.box(a, c, 0, 0.5, 1.95, 2.5, PLASTER, MAIN, skip="y", cell=1.2)
        for s in np.arange(a + 0.3, c - 0.2, 0.27):
            b.lathe([(0.05, 0.5), (0.05, 0.56), (0.075, 0.66), (0.04, 0.82), (0.055, 0.9)], s, 2.4, 6, PLASTER, WHITE)
        b.box(a, c, 0.9, 1.0, 2.3, 2.5, PLASTER, WHITE, cell=2)
    b.settle(0.022, 3.5, seed)
    return b.done()


def wrecked(seed=3):
    """What the river has already taken: no roof but the rafters, a corner fallen in, nothing behind the windows."""
    b = Build(seed)
    w, d, h, r = 11.0, 8.5, 7.4, b.r
    k = r.random(12) * 6.28
    tooth = lambda u, y, m: 0.16 * np.sin(u * 2.9 + k[m] + 0.7 * np.sin(y * 2.3)) + 0.11 * np.sin(u * 7.3 + k[m + 1] + y) + 0.06 * np.sin(u * 17 + k[m + 2] - 3 * y)

    def wall(o, n, L, top, m):
        gaps = [(s, y, 1.25, 1.9 if y < 3 else 2.3) for y in (0.9, 4.4) for s in np.linspace(1.9, L - 1.9, 3 if L > 9 else 2)]

        def left(s, y):
            f = top(s) + tooth(s, y, m) - y
            for i, (s0, y0, ww, hh) in enumerate(gaps):
                worn = 0.022 * np.sin(s * 8 + k[i]) + 0.030 * np.sin(y * 6.3 + k[i + 1]) + 0.02 * np.sin(y * 15 + k[i + 2])
                f = np.minimum(f, np.maximum(np.abs(s - s0) - ww / 2, np.abs(y - y0 - hh / 2) - hh / 2) + worn)
            return f

        b.ruin(o, n, L, h + 0.8, left)

    step = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    wall((-w / 2, 0, 0), (0, 0, 1), w, lambda s: h - 0.5 - 5.6 * step((s - 5.8) / 4.6), 0)  # front: its right end has gone into the river
    wall((w / 2, 0, 0), (1, 0, 0), d, lambda s: 1.5 + 5.2 * step((s - 0.6) / 5.4), 3)
    wall((-w / 2, 0, -d), (-1, 0, 0), d, lambda s: h - 0.4 - 2.4 * step((2.6 - s) / 3), 5)
    wall((w / 2, 0, -d), (0, 0, -1), w, lambda s: h - 0.4 - 2.6 * step((s - 7) / 3.6), 7)
    for i in range(46):  # what fell lies at the foot of the wall
        a, q = r.random(), r.random()
        x, z, e = w / 2 - 3.6 * a + 1.7 * q, 1.7 * q - 0.6 - 3.2 * a * r.random(), 0.16 + 0.30 * r.random()
        with b.at(x, -0.2 + 1.5 * r.random() * (1 - q) + e / 2, z, r.random() * 6, r.normal(0, 0.5), r.normal(0, 0.5)):
            b.box(-e, e, -e * 0.6, e * 0.6, -e * 0.8, e * 0.8, STONE)
    for i, z in enumerate(np.linspace(-0.6, -d + 0.6, 8)):  # rafters
        e = 0.35 + 0.65 * r.random() if i < 4 else 1
        b.bar((-w / 2 - 0.5, h - 0.75, z), (0, h + 2.0 + 0.1 * r.normal(), z), 0.10, 0.16, PLANK, 0, cell=2)
        b.bar((w / 2 + 0.5 - 5.5 * (1 - e), h - 0.75 + 2.75 * (1 - e) * 1.0, z), (0, h + 2.0, z), 0.10, 0.16, PLANK, 0, cell=2)
    b.bar((0, h + 2.02, 0), (0, h + 2.02, -d), 0.12, 0.2, PLANK, 0, cell=2)
    for z in (-0.2, -d + 0.2):  # a post at each end keeps the ridge up
        b.bar((0, 3.4, z), (0, h + 2.0, z), 0.16, 0.16, PLANK, 0, cell=2)
    for j, u in enumerate((0.2, 0.45, 0.7, 0.92)):
        b.bar((-(w / 2 + 0.5) * (1 - u), h - 0.72 + 2.75 * u, 0), (-(w / 2 + 0.5) * (1 - u), h - 0.72 + 2.75 * u, -d), 0.07, 0.07, PLANK, 0, cell=2)
    # a last patch of tiles that has not slid off yet
    b.quad((-w / 2 - 0.5, h - 0.60, -5.2), (-w / 2 - 0.5, h - 0.60, -d - 0.2), (-0.2, h + 2.1, -d - 0.2), (-0.2, h + 2.1, -6.0), TILE, 0, cell=0.6)
    b.quad((-w / 2 - 0.5, h - 0.66, -d - 0.2), (-w / 2 - 0.5, h - 0.66, -5.2), (-0.2, h + 2.04, -6.0), (-0.2, h + 2.04, -d - 0.2), PLANK, 0, cell=1.6)
    b.quad((-w / 2 + 0.3, 3.7, -0.4), (w / 2 - 2.5, 3.4, -0.4), (w / 2 - 1.5, 3.5, -d + 0.4), (-w / 2 + 0.3, 3.7, -d + 0.4), PLANK, 0, cell=1.6)
    return b.done()


def church(seed=4):
    """White, with two square towers and a curved gable between them, as on the hill at Ribandar."""
    b = Build(seed, 1.0)
    r = b.r
    P0 = dict(mat=PLASTER, paint=WHITE)
    door = [hole(4.0, 0, 2.3, 4.3, 1.15, fill="door", band=0.32), hole(4.0, 7.1, 1.5, 2.9, 0.75, fill="lit", band=0.24, ph=30, wood=NIGHT), hole(1.45, 7.4, 0.95, 2.1, 0.47, fill="dark"), hole(6.55, 7.4, 0.95, 2.1, 0.47, fill="dark")]
    b.wall((-4, 0, 0), (0, 0, 1), 8, 12.2, holes=door, **P0)
    for sx in (-1, 1):
        cx = sx * 6.2
        x0, x1 = cx - 2.2, cx + 2.2
        b.wall((x0, 0, 0.5), (0, 0, 1), 4.4, 12.2, holes=[hole(2.2, 1.2, 1.1, 2.6, 0.55, fill="dark"), hole(2.2, 7.4, 1.1, 2.4, 0.55, fill="dark", wood=NIGHT)], **P0)
        b.wall((x1, 0, 0.5), (1, 0, 0), 4.6, 12.2, holes=[hole(2.3, 7.4, 1.0, 2.4, 0.5, fill="dark")] if sx > 0 else [], **P0)
        b.wall((x0, 0, -4.1), (-1, 0, 0), 4.6, 12.2, holes=[hole(2.3, 7.4, 1.0, 2.4, 0.5, fill="dark")] if sx < 0 else [], **P0)
        b.wall((x1, 9, -4.1), (0, 0, -1), 4.4, 3.2, **P0)
        # the belfry: open arches on four sides
        y = 12.6
        for n, o in (((0, 0, 1), (x0 + 0.2, y, 0.3)), ((1, 0, 0), (x1 - 0.2, y, 0.3)), ((0, 0, -1), (x1 - 0.2, y, -3.7)), ((-1, 0, 0), (x0 + 0.2, y, -3.7))):
            b.wall(o, n, 4.0, 4.3, holes=[hole(2.0, 0.5, 1.5, 3.1, 0.75, fill="arch", band=0.2)], depth=0.5, **P0)
        b.lathe([(0.02, 15.0), (0.16, 14.95), (0.28, 14.7), (0.34, 14.35), (0.52, 14.05), (0.5, 14.0)], cx, -1.7, 12, PAINT, BLACK)
        b.box(x0 + 0.2, x1 - 0.2, 12.5, 12.62, -3.7, 0.3, PLASTER, WHITE)
        for y, e in ((6.1, 0.22), (12.2, 0.34), (16.9, 0.32)):
            b.ledge(x0 + (0.2 if y > 16 else 0), x1 - (0.2 if y > 16 else 0), -4.1 + (0.4 if y > 16 else 0), 0.5 - (0.2 if y > 16 else 0), y, y + 0.42, e, steps=3)
        b.lathe([(2.35, 17.3), (2.2, 17.7), (1.9, 18.3), (1.35, 18.95), (0.75, 19.4), (0.42, 19.55), (0.42, 20.0), (0.55, 20.05), (0.3, 20.5), (0.06, 20.8)], cx, -1.7, 4, PLASTER, WHITE, turn=pi / 4)
        for px in (x0 + 0.35, x1 - 0.35):
            b.box(px - 0.32, px + 0.32, 0, 12.2, 0.5, 0.62, PLASTER, WHITE, skip="zyY", cell=1.4)
        for px in (x0 + 0.35, x1 - 0.35):
            for pz in (0.15, -3.55):
                b.lathe([(0.26, 17.3), (0.26, 17.6), (0.12, 17.75), (0.24, 18.0), (0.02, 18.7)], px, pz, 8, PLASTER, WHITE)
    b.ledge(-4, 4, -0.5, 0, 6.1, 6.5, 0.2, steps=2)
    b.ledge(-4, 4, -0.5, 0, 12.2, 12.65, 0.3, steps=3)
    # the curved gable, a shield and a cross
    t = np.linspace(-1, 1, 41)
    a = np.abs(t)
    hgt = 0.9 + 4.6 * np.where(a < 0.42, 0.72 + 0.28 * np.sqrt(np.clip(1 - (a / 0.42) ** 2, 0, 1)), 0.62 * np.exp(-((a - 0.42) / 0.27) ** 2 * 1.4) + 0.10)
    for z, s in ((0.02, 1), (-0.75, -1)):
        Q = np.stack([np.stack([t * 4, 12.6 + hgt * v, 0 * t + z], -1) for v in (0, 0.33, 0.66, 1)])
        b.grid(Q[:, ::s] if s > 0 else Q[:, ::-1], PLASTER, WHITE, uv=np.stack([Q[..., 0], Q[..., 1]], -1), n=np.broadcast_to((0, 0, s), Q.shape))
    top = np.stack([np.stack([t * 4.06, 12.62 + hgt, 0 * t + z], -1) for z in (0.16, -0.85)])
    b.grid(top, PLASTER, WHITE)
    b.grid(np.stack([top[0] - (0, 0.24, 0), top[0]]), PLASTER, WHITE)
    y = 12.62 + hgt.max()
    b.box(-0.28, 0.28, y, y + 0.5, -0.6, -0.05, PLASTER, WHITE)
    b.box(-0.08, 0.08, y + 0.5, y + 2.1, -0.4, -0.25, PLASTER, WHITE)
    b.box(-0.5, 0.5, y + 1.35, y + 1.52, -0.4, -0.25, PLASTER, WHITE)
    for px in (-3.7, 3.7, -2.35, 2.35):
        b.box(px - 0.26, px + 0.26, 0, 12.2, 0, 0.12, PLASTER, WHITE, skip="zyY", cell=1.4)
    # the nave
    L = 26.0
    win = lambda: [hole(s, 5.0, 1.2, 2.5, 0.6, fill="lit" if r.random() < 0.3 else "dark", ph=30 + int(8 * r.random()), wood=NIGHT) for s in np.linspace(4, L - 3.5, 5)]
    b.wall((5.6, 0, -4), (1, 0, 0), L, 9.4, holes=win(), **P0)
    b.wall((-5.6, 0, -4 - L), (-1, 0, 0), L, 9.4, holes=win(), **P0)
    b.wall((5.6, 0, -4 - L), (0, 0, -1), 11.2, 9.4, **P0)
    b.ledge(-5.6, 5.6, -4 - L, -4, 9.0, 9.42, 0.3, steps=2)
    for s in np.linspace(1.4, L - 1, 6):
        for sx in (-1, 1):
            x = sx * 5.6
            b.box(min(x, x + sx * 0.8), max(x, x + sx * 0.8), 0, 7.2, -4 - s - 0.4, -4 - s + 0.4, PLASTER, WHITE, skip="y", cell=1.6)
    with b.at(0, 0, -4 - L / 2, yaw=pi / 2):
        b.roof(-L / 2, L / 2, -5.6, 5.6, 9.62, 4.0, over=0.5, hips=(0, 1))
    b.settle(0.012, 6.0, seed)
    return b.done()


def tower(seed=5):
    """St Augustine at Old Goa: half a laterite bell tower, four floors of arches, torn open from top to bottom."""
    b = Build(seed)
    w, d, F = 9.0, 7.0, 10.2
    k = b.r.random(9) * 6.28

    def here(x, y, z):
        T = 1.55
        sh = ~((np.abs(x) < w / 2 - T) & (np.abs(z) < d / 2 - T))
        f = (y % F)
        arch = lambda u, hw: (np.abs(u) < hw) & (f > 1.4) & (f < 1.4 + 5.2 + np.sqrt(np.clip(hw**2 - u**2, 0, None)))
        sh &= ~(arch(x, 1.6) & (np.abs(z) > d / 2 - T)) & ~(arch(z, 1.15) & (np.abs(x) > w / 2 - T))
        tear = 1.0 - 0.0 * y + 1.1 * np.sin(y * 0.23 + k[0]) + 0.8 * np.sin(y * 0.61 + k[1]) + 0.5 * np.sin(y * 1.7 + z * 0.9 + k[2]) - 2.2 * np.clip((y - 26) / 16, 0, 1)
        gone = (x > tear) & (y > 7 + 1.6 * np.sin(z * 1.1 + k[3]) + 1.4 * np.sin(x * 1.9))
        topp = 42.5 + 1.2 * np.sin(x * 1.3 + k[4]) + 0.9 * np.sin(z * 2.2 + k[5]) - 0.8 * np.clip(x + 3, 0, 9)
        belt = (f < 0.7) & (y > 5)  # a ledge at every floor
        full = (np.abs(x) < w / 2 + 0.45 * belt) & (np.abs(z) < d / 2 + 0.45 * belt)
        return full & sh & ~gone & (y < topp)

    b.masonry(here, (-5.2, 0, -4.2), (5.2, 44.4, 4.2), 0.62, STONE, 0, 0.075, seed)
    return b.done()


def terrace(seed, widths, wood):
    """The front at Panjim: town houses shoulder to shoulder, with shop arches below and lights behind the glass."""
    b = Build(seed, 1.1)
    r = b.r
    x = -sum(widths) / 2
    for i, w in enumerate(widths):
        fl = [2, 3, 2, 3, 2][(i + seed) % 5]
        F = [0, 4.4, 8.2, 11.8][: fl + 1]
        c = [MAIN, OCHRE, CREAM, PINK, BLUE, WHITE, GREEN][(i * 2 + seed) % 7]
        z, D = 0.25 * ((i * 7) % 3), 10.0
        n = max(2, int(w / 2.5))
        for j in range(fl):
            y, h = F[j], F[j + 1] - F[j]
            if j == 0:
                hs = [hole(s, 0, min(1.9, w / n - 0.5), 3.4, 0.8, fill="lit" if r.random() < 0.55 else "dark", band=0.2, wood=[GREEN, NIGHT, RED][i % 3]) for s in bays(w, n, w / n / 2)]
            else:
                hs = [hole(s, 0.0, 1.15, 2.75, [0.55, 0.12][j % 2], fill="lit" if r.random() < 0.6 else "dark", wood=wood, leaf=shut(r) if r.random() < 0.8 else (None, None)) for s in bays(w, n, w / n / 2)]
            b.wall((x, y, z), (0, 0, 1), w, h, PLASTER, c, holes=hs)
            if j:
                b.box(x, x + w, y - 0.2, y + 0.02, z, z + 0.12, PLASTER, WHITE, skip="z", cell=2)
                for q in hs:
                    a, e = x + q["s0"] - 0.35, x + q["s1"] + 0.35
                    b.box(a, e, y - 0.12, y, z, z + 0.8, PLASTER, WHITE, skip="z", cell=2)
                    b.rail((a, y, z + 0.76), (e, y, z + 0.76), 0.92, 0.17)
                    b.rail((a, y, z), (a, y, z + 0.76), 0.92, 0.25)
                    b.rail((e, y, z + 0.76), (e, y, z), 0.92, 0.25)
        H = F[-1]
        for sx, xx in ((-1, x), (1, x + w)):
            b.wall((xx, 0, z - D if sx < 0 else z), (sx, 0, 0), D, H, PLASTER, c, cell=1.8)
        if (i + seed) % 3 == 1:  # a parapet with urns
            b.ledge(x, x + w, z - D, z, H - 0.35, H, 0.28, steps=2)
            b.box(x, x + w, H, H + 0.95, z - 0.25, z, PLASTER, c, cell=1.6)
            b.box(x - 0.05, x + w + 0.05, H + 0.95, H + 1.08, z - 0.32, z + 0.07, PLASTER, WHITE, cell=2)
            for s in np.linspace(x + 0.3, x + w - 0.3, n + 1):
                b.lathe([(0.2, H + 1.08), (0.2, H + 1.2), (0.09, H + 1.3), (0.24, H + 1.55), (0.24, H + 1.62), (0.05, H + 1.9)], s, z - 0.12, 8, PLASTER, WHITE)
            b.quad((x, H + 0.05, z - 0.25), (x + w, H + 0.05, z - 0.25), (x + w, H + 0.05, z - D), (x, H + 0.05, z - D), CONCRETE, 0, cell=3)
        else:
            b.ledge(x, x + w, z - D, z, H - 0.3, H, 0.2, steps=2)
            b.roof(x + 0.35, x + w - 0.35, z - D, z, H, 2.6, over=0.35, hips=(0, 0), ends=False)
            b.quad((x + w, H, z + 0.1), (x + w, H, z - D), (x + w, H + 2.6, z - D / 2), (x + w, H + 2.6, z - D / 2), PLASTER, c)
            b.quad((x, H, z - D), (x, H, z + 0.1), (x, H + 2.6, z - D / 2), (x, H + 2.6, z - D / 2), PLASTER, c)
            s = np.arange(x + 0.2, x + w - 0.1, 2 / 9)
            for q in s:
                g = np.linspace(0, pi, 5)
                arc = np.stack([np.cos(g) * -0.08, np.sin(g) * 0.08, 0 * g], -1)
                o = np.array([q, H - 0.18, z + 0.42])
                b.grid(np.stack([o + arc, o + arc + (0, 0.16, -0.3)]), TILE, 0)
        x += w
    b.settle(0.014, 6.0, seed)
    return b.done()


def lamp(seed=6):
    """A cast iron street lamp from the old causeway, its arm and glass still up."""
    b = Build(seed)
    b.lathe([(0.24, -3.5), (0.24, 0.5), (0.15, 0.62), (0.13, 1.1), (0.17, 1.14), (0.17, 1.24), (0.075, 1.34), (0.055, 4.6), (0.09, 4.64), (0.09, 4.72), (0.035, 4.8), (0.03, 5.3)], 0, 0, 10, PAINT, BLACK)
    g = np.linspace(0, 1, 12)
    b.tube(np.stack([0 * g, 4.75 + 0.55 * np.sin(g * pi * 0.62), 1.05 * g], -1), 0.028, 7)
    with b.at(0, 5.07, 1.05):
        b.lathe([(0.02, 0.12), (0.10, 0.08), (0.25, -0.10), (0.27, -0.16)], 0, 0, 10, PAINT, BLACK)
        b.lathe([(0.20, -0.15), (0.17, -0.40), (0.10, -0.52), (0.01, -0.56)], 0, 0, 10, LAMP, 0, ph=0)
    return b.done()


def pole(seed=7):
    """A concrete power pole with three arms and a dead transformer."""
    b = Build(seed)
    b.bar((0, -4, 0), (0, 9.6, 0), 0.34, 0.26, CONCRETE, 0, ends=True, cell=1.5)
    for y in (8.4, 9.1):
        b.bar((-1.15, y, 0.18), (1.15, y, 0.18), 0.09, 0.09, PAINT, BLACK, ends=True)
        b.bar((-0.8, y, 0.18), (0, y - 0.6, 0.16), 0.045, 0.045, PAINT, BLACK)
        b.bar((0.8, y, 0.18), (0, y - 0.6, 0.16), 0.045, 0.045, PAINT, BLACK)
        for x in (-1.05, -0.45, 0.45, 1.05):
            b.lathe([(0.03, y + 0.04), (0.075, y + 0.08), (0.05, y + 0.12), (0.075, y + 0.16), (0.05, y + 0.2), (0.03, y + 0.26)], x, 0.18, 8, PLASTER, RED)
    b.box(-0.45, 0.45, 5.6, 6.7, 0.2, 0.85, PAINT, NIGHT, cell=2)
    for x in np.linspace(-0.4, 0.4, 7):
        b.box(x - 0.02, x + 0.02, 5.7, 6.6, 0.85, 0.98, PAINT, NIGHT, skip="z", cell=2)
    return b.done()


def pylon(seed=8, h=34.0):
    """A steel mast that carries the power line over the river to Chorao."""
    b = Build(seed)
    wid = lambda y: 3.1 - 2.55 * min(y / 22, 1) if y < 22 else 0.55
    ys = np.r_[np.linspace(-3, 22, 8), np.linspace(24, h, 6)]
    c = lambda y, i: np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]][i % 4]) @ np.eye(2) * wid(y)
    P = lambda y, i: (c(y, i)[0], y, c(y, i)[1])
    for i in range(4):
        for y0, y1 in zip(ys[:-1], ys[1:]):
            b.bar(P(y0, i), P(y1, i), 0.13, 0.13, PAINT, CREAM)
            b.bar(P(y0, i), P(y1, i + 1), 0.06, 0.06, PAINT, CREAM)
            b.bar(P(y0, i + 1), P(y1, i), 0.06, 0.06, PAINT, CREAM)
            b.bar(P(y1, i), P(y1, i + 1), 0.07, 0.07, PAINT, CREAM)
    for y, L in ((25, 5.2), (29, 4.4), (32.6, 3.4)):
        for s in (-1, 1):
            for z in (-0.5, 0.5):
                b.bar((0, y, z), (s * L, y + 0.15, 0), 0.08, 0.08, PAINT, CREAM)
                b.bar((0, y + 1.3, z), (s * L, y + 0.15, 0), 0.06, 0.06, PAINT, CREAM)
            b.lathe([(0.02, y + 0.1), (0.13, y), (0.13, y - 0.06), (0.05, y - 0.1), (0.13, y - 0.35), (0.05, y - 0.4), (0.13, y - 0.65), (0.05, y - 0.7), (0.13, y - 0.95), (0.03, y - 1.2)], s * L, 0, 8, PLASTER, RED)
    b.box(-0.3, 0.3, h, h + 0.35, -0.3, 0.3, BEACON, 0, ph=0)
    return b.done()


def jetty(seed=9, L=16.0):
    """Planks on leaning posts, with a gap where boards have gone."""
    b = Build(seed)
    r = b.r
    for z in np.arange(0, L, 0.27):
        if 9.2 < z < 11 or r.random() < 0.10:
            continue
        y, t = 1.25 + r.normal(0, 0.02), r.normal(0, 0.03)
        a = 1.0 + 0.06 * r.normal()
        b.box(-a, a, y, y + 0.06, z, z + 0.24, PLANK, 0, cell=9)
    for z in np.arange(0.4, L, 2.6):
        for x in (-0.95, 0.95):
            k = r.normal(0, 0.12, 2)
            b.tube([(x + k[0], -3.4, z + k[1]), (x + k[0] * 0.4, -0.5, z + k[1] * 0.4), (x, 1.9 + 0.5 * r.random(), z)], [0.12, 0.11, 0.095], 8, PLANK, 0, caps=True)
        b.bar((-1.1, 1.12, z), (1.1, 1.12, z), 0.12, 0.16, PLANK, 0, ends=True)
    for x in (-0.8, 0.8):
        b.bar((x, 1.2, 0), (x, 1.2, L), 0.10, 0.14, PLANK, 0, cell=2)
    b.lathe([(0.10, 1.31), (0.12, 1.33), (0.12, 1.40), (0.10, 1.42), (0.10, 1.66), (0.12, 1.68), (0.05, 1.76), (0.03, 1.86)], 0.6, L - 0.6, 10, PAINT, BLACK)
    return b.done()


PARTS = {
    "house1": lambda: mansion(11), "house2": lambda: mansion(12, 11.5, 9.5, 4, RED, 2, "each", 0.3), "house3": lambda: mansion(13, 9.0, 9.0, 3, BLUE, 3, "each", 0.35),
    "cottage": cottage, "wrecked": wrecked, "church": church, "tower": tower,
    "terrace1": lambda: terrace(1, [9.5, 7.0, 11.0], GREEN), "terrace2": lambda: terrace(2, [8.0, 12.0, 7.5], WHITE), "terrace3": lambda: terrace(3, [12.5, 6.5, 9.0], NIGHT),
    "lamp": lamp, "pole": pole, "pylon": pylon, "jetty": jetty,
}

if __name__ == "__main__":
    import sys

    for k in sys.argv[2:] or PARTS:
        save(f"{sys.argv[1]}/{k}.npz", PARTS[k]())
