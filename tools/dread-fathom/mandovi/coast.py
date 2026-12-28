"""Walls that follow the river: the quay at Panjim, the retaining wall at Ribandar, the ramparts of Aguada and its lighthouse.

  python coast.py OUT_DIR       needs OUT_DIR/shore.json (node shore.mjs)
"""
import json
import sys
from math import cos, pi, sin

import numpy as np

from build import *


def line(shore, side, z0, z1, off, step=2.0, soft=5):
    """The bank between two marks, smoothed, pushed off metres inland. Returns points and which way is out."""
    z = np.arange(z0, z1 + step / 2, step)
    x = np.array(shore[side])
    if soft:
        k = np.ones(2 * soft + 1) / (2 * soft + 1)
        x = np.convolve(np.pad(x, soft, "edge"), k, "valid")
    p = np.stack([np.interp(z, np.arange(len(x)) + shore["from"], x), z], -1)
    t = unit(np.gradient(p, axis=0))
    out = np.stack([-t[:, 1], t[:, 0]], -1) * (1 if side == "south" else -1)
    return p - out * off, out


def sweep(b, p, out, prof, mat, paint=0, side="south", cell=1.6):
    """Pulls an outline (metres out, height) along a line. Each step of the outline keeps its own edge."""
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    up = 0.0
    for (d0, y0), (d1, y1) in zip(prof[:-1], prof[1:]):
        L = np.hypot(d1 - d0, y1 - y0)
        m = max(1, int(np.ceil(L / cell)))
        k = np.linspace(0, 1, m + 1)[:, None]
        d, y = d0 + (d1 - d0) * k, y0 + (y1 - y0) * k
        P = np.stack([p[None, :, 0] + out[None, :, 0] * d, np.broadcast_to(y, (m + 1, len(p))), p[None, :, 1] + out[None, :, 1] * d], -1)
        n = np.stack([out[:, 0] * (y1 - y0), np.full(len(p), d0 - d1), out[:, 1] * (y1 - y0)], -1)
        v = y if abs(y1 - y0) > 0.3 * L else d
        u = s if side == "south" else -s
        for a in range(0, len(p) - 1, 24):
            c = min(a + 25, len(p))
            uv = np.stack(np.broadcast_arrays(u[None, a:c], v), -1)
            b.grid(P[:, a:c], mat, paint, uv=uv, n=np.broadcast_to(unit(n)[None, a:c], P[:, a:c].shape))
        up += L


def turret(b, x, y, z, r=1.15, h=2.6):
    """The little round sentry box that hangs on every corner of a Portuguese fort."""
    b.lathe([(0.12, y - 2.6), (0.35, y - 2.3), (r * 0.8, y - 1.0), (r * 1.12, y - 0.25), (r * 1.12, y)], x, z, 14, STONE, 0, cell=1)
    b.lathe([(r, y), (r, y + h), (r * 1.16, y + h + 0.06), (r * 1.16, y + h + 0.24)], x, z, 14, PLASTER, WHITE, cell=1)
    b.lathe([(r * 1.16, y + h + 0.24), (r * 1.0, y + h + 0.62), (r * 0.66, y + h + 1.0), (r * 0.2, y + h + 1.2), (0.16, y + h + 1.5), (0.02, y + h + 1.75)], x, z, 14, PLASTER, WHITE)
    for a in (0.2, 1.8, 3.4, 5.0):
        s, c = sin(a), cos(a)
        with b.at(x + s * (r + 0.01), y + 1.2, z + c * (r + 0.01), yaw=a):
            b.quad((-0.12, 0, 0), (0.12, 0, 0), (0.12, 0.95, 0), (-0.12, 0.95, 0), PLAIN, BLACK, cell=9)


def quay(shore, z0, z1, seed=41):
    """Panjim's river front: laterite and concrete, a stone rail, bollards, steps down into water that has come too high."""
    b = Build(seed)
    p, o = line(shore, "south", z0, z1, 0.0)
    sweep(b, p, o, [(0.5, -7), (0.25, 0.55)], STONE)
    sweep(b, p, o, [(0.25, 0.55), (0.42, 0.55), (0.42, 0.95), (-1.0, 0.95)], CONCRETE)
    sweep(b, p, o, [(-1.0, 0.95), (-14, 0.95)], CONCRETE, cell=4)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    at = lambda q, d: (np.interp(q, s, p[:, 0] + o[:, 0] * d), np.interp(q, s, p[:, 1] + o[:, 1] * d))
    for i, q in enumerate(np.arange(1.0, s[-1] - 0.5, 0.34)):
        if (q % 26) > 21.5:  # gaps where the boats come in
            continue
        x, z = at(q, -0.1)
        if (q % 26) % 4.3 < 0.34:
            b.box(x - 0.16, x + 0.16, 0.95, 1.95, z - 0.16, z + 0.16, PLASTER, WHITE, skip="y", cell=2)
        else:
            b.lathe([(0.05, 1.0), (0.085, 1.22), (0.04, 1.5), (0.05, 1.68)], x, z, 5, PLASTER, WHITE)
    for a in np.arange(1.0, s[-1] - 1, 26.0):
        e = min(a + 21.2, s[-1] - 0.5)
        qs = np.linspace(a, e, 8)
        for u, v in zip(qs[:-1], qs[1:]):
            (xa, za), (xb, zb) = at(u, -0.1), at(v, -0.1)
            b.bar((xa, 1.74, za), (xb, 1.74, zb), 0.2, 0.12, PLASTER, WHITE, cell=2)
            b.bar((xa, 0.99, za), (xb, 0.99, zb), 0.2, 0.09, PLASTER, WHITE, cell=2)
    for a in np.arange(23.5, s[-1], 26.0):
        x, z = at(a, 0.1)
        b.lathe([(0.16, 0.95), (0.13, 1.35), (0.21, 1.4), (0.21, 1.5), (0.02, 1.55)], x, z, 10, RUST, 0)
        for k in range(7):  # steps
            (xa, za), (xb, zb) = at(a - 1.4, 0.4 + 0.34 * k), at(a + 1.4, 0.4 + 0.34 * k)
            (xc, zc), (xd, zd) = at(a - 1.4, 0.4 + 0.34 * (k + 1)), at(a + 1.4, 0.4 + 0.34 * (k + 1))
            y = 0.75 - 0.24 * k
            b.quad((xc, y, zc), (xd, y, zd), (xb, y, zb), (xa, y, za), CONCRETE, 0, cell=2)
            b.quad((xc, y - 0.24, zc), (xd, y - 0.24, zd), (xd, y, zd), (xc, y, zc), CONCRETE, 0, cell=2)
    return b.done()


def rampart(shore, z0, z1, seed=42, corner=True):
    """Aguada's lower wall: laterite, leaning back, a round moulding under the parapet, gun openings."""
    b = Build(seed)
    p, o = line(shore, "north", z0, z1, 0.4, 2.0, 9)
    H = 7.4
    sweep(b, p, o, [(1.0, -9), (0.1, 1.0), (-1.5, H)], STONE, side="north", cell=1.1)
    sweep(b, p, o, [(-1.5, H), (-1.28, H + 0.08), (-1.28, H + 0.32), (-1.5, H + 0.4)], STONE, side="north")
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    at = lambda q, d: np.array([np.interp(q, s, p[:, 0] + o[:, 0] * d), 0, np.interp(q, s, p[:, 1] + o[:, 1] * d)])
    top = H + 1.75
    for a in np.arange(0, s[-1] - 0.5, 6.4):
        for u, v, y1 in ((a, min(a + 5.2, s[-1]), top), (min(a + 5.2, s[-1]), min(a + 6.4, s[-1]), H + 0.75)):
            if v - u < 0.2:
                continue
            qs = np.linspace(u, v, 4 if v - u > 2 else 2)
            for m, n in zip(qs[:-1], qs[1:]):
                A, B, C, D = at(m, -1.55), at(n, -1.55), at(n, -3.0), at(m, -3.0)
                y0 = H + 0.4
                U = lambda P, y: P + UP * y
                b.quad(U(B, y0), U(A, y0), U(A, y1), U(B, y1), STONE, 0, cell=1.3)
                b.quad(U(B, y1), U(A, y1), U(D, y1 + 0.0), U(C, y1 + 0.0), STONE, 0, cell=1.5)
                b.quad(U(D, y0), U(C, y0), U(C, y1), U(D, y1), STONE, 0, cell=1.5)
            if y1 == top:
                for q, sg in ((u, -1), (v, 1)):
                    A, D = at(q, -1.55), at(q, -3.0)
                    f = (U(A, H + 0.4), U(D, H + 0.4), U(D, top), U(A, top))
                    b.quad(*(f if sg < 0 else (f[1], f[0], f[3], f[2])), STONE, 0, cell=1.5)
    sweep(b, p, o, [(-1.5, H + 0.4), (-16, H + 0.4)], GRASS, side="north", cell=5)
    if corner:
        q = at(s[-1] * 0.5, -0.9)
        turret(b, q[0], H + 0.6, q[2])
    return b.done()


def bastion(seed=43):
    """The round bastion under the light, rising straight out of the sea."""
    b = Build(seed)
    H, R = 18.4, 13.0
    b.lathe([(R + 1.4, -12), (R + 0.2, 1.2), (R - 2.0, H), (R - 1.75, H + 0.1), (R - 1.75, H + 0.42), (R - 2.0, H + 0.5)], 0, 0, 56, STONE, 0, cell=1.3)
    b.lathe([(R - 2.0, H + 0.5), (0.02, H + 0.55)], 0, 0, 40, STONE, 0, cell=2.5)
    n = 22
    for i in range(n):  # the broken crown of the wall
        a0, a1 = 2 * pi * i / n, 2 * pi * (i + 0.74) / n
        h = 1.45 * (0.55 + 0.45 * b.r.random()) if b.r.random() < 0.8 else 0.35
        g = np.linspace(a0, a1, 4)
        ro, ri, y0, y1 = R - 2.05, R - 3.2, H + 0.45, H + 0.45 + h
        c = lambda r, y: np.stack([r * np.sin(g), 0 * g + y, r * np.cos(g)], -1)
        b.grid(np.stack([c(ro, y0), c(ro, y1)]), STONE)
        b.grid(np.stack([c(ro, y1), c(ri, y1)]), STONE)
        b.grid(np.stack([c(ri, y1), c(ri, y0)]), STONE)
        for q, f in ((0, False), (-1, True)):
            e = np.stack([np.stack([c(ri, y0)[q], c(ro, y0)[q]]), np.stack([c(ri, y1)[q], c(ro, y1)[q]])])
            b.grid(e, STONE, flip=f)
    for a in (0.55, 2.4, 4.2, 5.6):
        turret(b, (R - 1.5) * sin(a), H + 0.5, (R - 1.5) * cos(a), 1.2)
    for k in range(9):  # drain mouths, each with its own black streak
        a = 2 * pi * k / 9 + 0.2
        with b.at((R - 1.45) * sin(a), 13.2, (R - 1.45) * cos(a), yaw=a):
            b.box(-0.16, 0.16, -0.15, 0.15, -0.6, 0.7, STONE, 0, cell=9)
            b.quad((-0.1, -0.08, 0.705), (0.1, -0.08, 0.705), (0.1, 0.1, 0.705), (-0.1, 0.1, 0.705), PLAIN, BLACK, cell=9)
    return b.done()


def lighthouse(seed=44):
    """The old light of Aguada, from 1864: a short white tower of rings, a gallery and an iron lantern."""
    b = Build(seed)
    y, R = 0.0, 4.1
    for i, (h, r) in enumerate(((3.6, 4.1), (3.3, 3.55), (3.0, 3.05))):
        b.lathe([(r + 0.12, y), (r + 0.12, y + 0.35), (r, y + 0.42), (r * 0.955, y + h - 0.5), (r * 0.955 + 0.16, y + h - 0.42), (r * 0.955 + 0.3, y + h - 0.2), (r * 0.955 + 0.3, y + h), (r - 0.7, y + h + 0.02)], 0, 0, 40, PLASTER, WHITE, cell=1.2)
        for a in np.arange(4) * pi / 2 + 0.3 + i * 0.7:
            with b.at(r * 0.968 * sin(a), y + 1.1, r * 0.968 * cos(a), yaw=a):
                b.quad((-0.42, 0, 0.09), (0.42, 0, 0.09), (0.42, 1.35, 0.03), (-0.42, 1.35, 0.03), GLASS, 0, cell=9)
                for x in (-0.46, 0, 0.46):
                    b.bar((x, -0.05, 0.12), (x, 1.4, 0.07), 0.07, 0.08, PAINT, WHITE)
                for q in (-0.05, 0.65, 1.4):
                    b.bar((-0.5, q, 0.12 - 0.035 * q), (0.5, q, 0.12 - 0.035 * q), 0.07, 0.08, PAINT, WHITE)
        y += h
    b.lathe([(2.3, y), (2.3, y + 1.3), (2.55, y + 1.36), (3.0, y + 1.5), (3.0, y + 1.66), (1.2, y + 1.68)], 0, 0, 36, PLASTER, WHITE, cell=1)
    y += 1.66
    n = 20
    for i in range(n):
        a, c = 2 * pi * i / n, 2 * pi * (i + 1) / n
        P = lambda g, q: (2.86 * sin(g), y + q, 2.86 * cos(g))
        b.bar(P(a, 0), P(a, 1.0), 0.045, 0.045, PAINT, BLACK)
        for q in (0.35, 0.68, 1.0):
            b.bar(P(a, q), P(c, q), 0.04, 0.04, PAINT, BLACK)
    b.lathe([(1.5, y), (1.5, y + 0.75), (1.56, y + 0.8)], 0, 0, 24, PAINT, RED)
    for i in range(12):  # the lantern
        a = 2 * pi * i / 12
        b.bar((1.5 * sin(a), y + 0.75, 1.5 * cos(a)), (1.5 * sin(a), y + 2.9, 1.5 * cos(a)), 0.075, 0.075, PAINT, RED)
        c = 2 * pi * (i + 1) / 12
        for q in (1.45, 2.2):
            b.bar((1.5 * sin(a), y + q, 1.5 * cos(a)), (1.5 * sin(c), y + q, 1.5 * cos(c)), 0.045, 0.045, PAINT, RED)
    b.lathe([(0.24, y + 0.7), (0.24, y + 1.2), (0.62, y + 1.3), (0.72, y + 1.85), (0.62, y + 2.4), (0.24, y + 2.5)], 0, 0, 20, BEACON, 0)
    b.lathe([(1.72, y + 2.88), (1.72, y + 3.0), (1.45, y + 3.35), (0.95, y + 3.7), (0.3, y + 3.9), (0.3, y + 4.2), (0.42, y + 4.3), (0.3, y + 4.55), (0.04, y + 4.65), (0.03, y + 6.0)], 0, 0, 24, PAINT, RED)
    b.bar((-0.5, y + 5.5, 0), (0.7, y + 5.5, 0), 0.05, 0.05, PAINT, BLACK)
    # the keeper's house beside it
    with b.at(7.0, 0, -2.5, yaw=-1.0):
        b.wall((-3, 0, 2), (0, 0, 1), 6, 3.0, PLASTER, OCHRE, holes=[hole(1.4, 0.9, 1.0, 1.3, fill="dark"), hole(3.0, 0, 1.0, 2.2, fill="door"), hole(4.6, 0.9, 1.0, 1.3, fill="dark")])
        b.wall((3, 0, 2), (1, 0, 0), 4, 3.0, PLASTER, OCHRE)
        b.wall((-3, 0, -2), (-1, 0, 0), 4, 3.0, PLASTER, OCHRE)
        b.wall((3, 0, -2), (0, 0, -1), 6, 3.0, PLASTER, OCHRE)
        b.roof(-3, 3, -2, 2, 3.05, 1.5, over=0.45)
    print("lamp at", round(18.95 + y + 1.85, 2))
    return b.done()


def rock(seed, a, b_, c, top):
    """Black laterite worn by the sea. a, b_, c: half sizes; top: how far it stands out of the water."""
    b = Build(seed)
    r = b.r
    w = [(unit(r.standard_normal(3)) * k, r.uniform(0, 7), h) for k, h in [(1.5, 0.10)] * 5 + [(3.6, 0.060)] * 7 + [(8.5, 0.020)] * 9 + [(19, 0.007)] * 10]
    g, t = np.linspace(0, 2 * pi, 65), np.linspace(0.0, 1.0, 30) ** 0.9 * 2.35
    d = np.stack([np.sin(t)[:, None] * np.sin(g)[None], np.cos(t)[:, None] * np.ones(65)[None], np.sin(t)[:, None] * np.cos(g)[None]], -1)
    h = 1 + sum((1 - 2 * np.abs(np.sin(d @ k + q)) if m < 0.08 else np.sin(d @ k + q)) * m for k, q, m in w)
    P = d * h[..., None] * (a, b_, c)
    P[..., 1] += top - P[0, 0, 1]
    P[..., 1] = np.where(P[..., 1] < 0, P[..., 1] * 1.8, P[..., 1])  # it goes down steeply
    P[:, -1] = P[:, 0]
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=-1).mean(1))]
    n = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)))
    n[0], n[:, 0] = UP, unit(n[:, 0] + n[:, -1])
    n[:, -1] = n[:, 0]
    b.grid(P, ROCK, 0, n=n, flip=(n * d).sum(-1).mean() < 0, uv=np.stack(np.broadcast_arrays(g[None] * (a + c) / 2, s[:, None]), -1))
    return b.done()


def stakes(shore, row):
    """A line of fishing stakes: crooked trunks driven into the mud, two ropes, and what is left of a net."""
    b = Build(80 + row)
    q = [k for k in shore["stakes"] if k[4] == row]
    tie = []
    for x, z, h, lean, _ in q:
        k = np.linspace(-4.5, h, 7)
        bend = b.r.normal(0, 0.05, 2)
        p = np.stack([x + lean * k * 0.6 + bend[0] * k * k * 0.12, k, z + bend[1] * k * 1.2], -1)
        b.tube(p, np.linspace(0.085, 0.05, 7) * b.r.uniform(0.8, 1.25), 7, PLANK, 0, caps=True)
        tie.append([np.array([np.interp(y, k, p[:, i]) for i in range(3)]) for y in (0.55, 0.05)])
    for p, n in zip(tie[:-1], tie[1:]):
        for a, c, sag in ((p[0], n[0], 0.16), (p[1], n[1], 0.30)):
            t = np.linspace(0, 1, 7)[:, None]
            b.tube(a * (1 - t) + c * t - UP * sag * 4 * t * (1 - t), 0.016, 4, PLAIN, BLACK)
        for t in np.arange(0.12, 0.95, 0.16):  # floats and rags of net
            o = p[0] * (1 - t) + n[0] * t - UP * (0.16 * 4 * t * (1 - t) + 0.02)
            if b.r.random() < 0.55:
                b.tube([o, o + (b.r.normal(0, 0.05), -b.r.uniform(0.25, 0.7), b.r.normal(0, 0.05))], [0.014, 0.004], 4, PLAIN, BLACK)
    return b.done()


def parts(out):
    shore = json.load(open(out + "/shore.json"))
    P = {f"quay{i}": (lambda a=a: quay(shore, a, a + 65, 41 + i)) for i, a in enumerate(range(1046, 1430, 65))}
    P |= {f"fort{i}": (lambda a=a, i=i: rampart(shore, a, a + 62, 50 + i, i % 2 == 0)) for i, a in enumerate(range(2270, 2700, 62))}
    P |= {f"stakes{i}": (lambda i=i: stakes(shore, i)) for i in range(5)}
    return P | {"bastion": bastion, "lighthouse": lighthouse, "rock1": lambda: rock(61, 5.2, 3.4, 4.2, 2.1), "rock2": lambda: rock(62, 3.4, 2.6, 6.0, 1.3), "rock3": lambda: rock(63, 2.6, 2.4, 2.4, 0.9)}


if __name__ == "__main__":
    P = parts(sys.argv[1])
    for k in sys.argv[2:] or P:
        save(f"{sys.argv[1]}/{k}.npz", P[k]())
