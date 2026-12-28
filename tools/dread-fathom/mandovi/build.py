"""Building kit for the river: walls with real openings, tiled roofs, columns, railings, hulls and broken masonry.

Axes as in the game: y up, right handed. A house faces +z. Every point carries a surface (see js/shaders.js, SOLID),
a paint, and a number that decides when its lamp fails. Lengths are metres, also on the surfaces.
"""
from contextlib import contextmanager
from math import cos, pi, sin

import numpy as np

PLASTER, STONE, TILE, CONCRETE, RUST, PAINT, PLANK, MUD, ROCK, GRASS, GLASS, PLAIN, WINDOW, LAMP, NEON, BEACON = range(16)
MAIN, OCHRE, BLUE, RED, GREEN, PINK, NIGHT, BLACK, ORANGE, CREAM, WHITE = range(11)  # MAIN is chosen when a thing is placed
SIZE = [4, 2.4, 2, 6, 6, 3, 2, 4, 3, 4, 4, 4, 4, 4, 4, 4]  # metres one picture covers
UP = np.array([0.0, 1, 0])


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def hole(s, y, w, h, arch=0.0, **o):
    """An opening: its middle along the wall, its foot, its size. arch: how much of the height is the curve on top."""
    return dict(s=s, y=y, w=w, h=h, arch=arch, s0=s - w / 2, s1=s + w / 2, y1=y + h, **o)


class Build:
    def __init__(self, seed=1, cell=0.95):
        self.v, self.n, self.uv, self.mk, self.f, self.spot, self.count = [], [], [], [], [], [], 0
        self.M, self.cell, self.r = np.eye(4), cell, np.random.default_rng(seed)

    @contextmanager
    def at(self, x=0.0, y=0.0, z=0.0, yaw=0.0, pitch=0.0, roll=0.0):
        a, b, c = yaw, pitch, roll
        R = np.array([[cos(a), 0, sin(a)], [0, 1, 0], [-sin(a), 0, cos(a)]]) @ np.array([[1, 0, 0], [0, cos(b), -sin(b)], [0, sin(b), cos(b)]]) @ np.array([[cos(c), -sin(c), 0], [sin(c), cos(c), 0], [0, 0, 1]])
        old, T = self.M, np.eye(4)
        T[:3, :3], T[:3, 3] = R, (x, y, z)
        self.M = old @ T
        yield self
        self.M = old

    def add(self, v, f, n, uv, mat, paint=0, ph=0, spot=None):
        """spot: where to measure daylight instead, for bars whose ends are buried in something else."""
        v, n, uv = np.asarray(v, float).reshape(-1, 3), np.asarray(n, float).reshape(-1, 3), np.asarray(uv, float).reshape(-1, 2)
        uv = uv - np.round((uv.min(0) + uv.max(0)) / 2 / SIZE[mat]) * SIZE[mat]  # small numbers keep their precision
        self.v.append(v @ self.M[:3, :3].T + self.M[:3, 3])
        self.spot.append(self.v[-1].copy() if spot is None else np.asarray(spot, float).reshape(-1, 3) @ self.M[:3, :3].T + self.M[:3, 3])
        self.n.append(unit(n @ self.M[:3, :3].T))
        self.uv.append(uv)
        self.mk.append(np.broadcast_to([mat, paint, ph], (len(v), 3)))
        self.f.append(np.asarray(f, int) + self.count)
        self.count += len(v)

    def grid(self, P, mat, paint=0, ph=0, uv=None, n=None, flip=False, spot=None):
        """A sheet of points, rows by columns, smooth. It faces columns x rows."""
        P = np.asarray(P, float)
        h, w = P.shape[:2]
        if n is None:
            a, b = np.gradient(P, axis=1) if w > 1 else 0, np.gradient(P, axis=0)
            n = np.cross(a, b)
            bad = np.linalg.norm(n, axis=-1) < 1e-9
            if bad.any():
                n[bad] = np.nanmean(np.where(bad[..., None], np.nan, n), axis=(0, 1)) if not bad.all() else UP
            n = unit(n)
        if uv is None:
            s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=-1).max(0))]
            t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=-1).max(1))]
            uv = np.stack(np.broadcast_arrays(s[None], t[:, None]), -1)
        i, j = np.meshgrid(np.arange(h - 1), np.arange(w - 1), indexing="ij")
        q = (i * w + j).ravel()
        f = np.vstack([np.stack([q, q + 1, q + w + 1], 1), np.stack([q, q + w + 1, q + w], 1)])
        self.add(P, f[:, ::-1] if flip else f, -n if flip else n, uv, mat, paint, ph, spot)

    def quad(self, a, b, c, d, mat, paint=0, ph=0, cell=None, turn=False, buried=False):
        """Flat, seen with a, b, c, d running anticlockwise. The picture runs along a to b."""
        a, b, c, d = (np.asarray(x, float) for x in (a, b, c, d))
        cell = cell or self.cell
        n = unit(np.cross(b - a, d - a) if np.linalg.norm(d - a) > 1e-6 else np.cross(b - a, c - a))
        nu = max(1, int(np.ceil(max(np.linalg.norm(b - a), np.linalg.norm(c - d)) / cell)))
        nv = max(1, int(np.ceil(max(np.linalg.norm(d - a), np.linalg.norm(c - b)) / cell)))
        s, t = np.linspace(0, 1, nu + 1)[None, :, None], np.linspace(0, 1, nv + 1)[:, None, None]
        at = lambda t: (a * (1 - s) + b * s) * (1 - t) + (d * (1 - s) + c * s) * t
        P = at(t)
        k = unit(b - a) if np.linalg.norm(b - a) > 1e-6 else unit(c - d)
        w = np.cross(n, k)
        uv = np.stack([P @ k, P @ w], -1)
        if turn:
            uv = np.stack([uv[..., 1], -uv[..., 0]], -1)
        self.grid(P, mat, paint, ph, uv=uv, n=np.broadcast_to(n, P.shape), spot=at(np.clip(t, 0.14, 0.86)) if buried else None)

    def box(self, x0, x1, y0, y1, z0, z1, mat, paint=0, skip="", cell=None, ph=0, turn=False):
        """skip: faces to leave out, small letter for the low side (x y z), capital for the high side (X Y Z)."""
        p = lambda x, y, z: (x, y, z)
        F = {"X": (p(x1, y0, z1), p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1)), "x": (p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0)),
             "Z": (p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)), "z": (p(x1, y0, z0), p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0)),
             "Y": (p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), p(x0, y1, z0)), "y": (p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1))}
        for k, q in F.items():
            if k not in skip:
                self.quad(*q, mat, paint, ph, cell, turn)

    def bar(self, p, q, w, h=None, mat=PAINT, paint=BLACK, ph=0, ends=False, cell=99):
        """A square bar from one point to another."""
        p, q, h = np.asarray(p, float), np.asarray(q, float), h or w
        t = unit(q - p)
        s = np.cross(t, UP)
        s = unit(s) if np.linalg.norm(s) > 0.05 else np.array([1.0, 0, 0])
        u = np.cross(s, t)
        k = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        A, B = ([o + s * i * w / 2 + u * j * h / 2 for i, j in k] for o in (p, q))
        for i in range(4):
            j = (i + 1) % 4
            self.quad(A[j], A[i], B[i], B[j], mat, paint, ph, cell, turn=True, buried=True)
        if ends:
            self.quad(A[0], A[1], A[2], A[3], mat, paint, ph, cell)
            self.quad(B[1], B[0], B[3], B[2], mat, paint, ph, cell)

    def tube(self, p, r, sides=8, mat=PAINT, paint=BLACK, ph=0, caps=False):
        """Round, through a list of points. r: one radius, or one for each point."""
        p = np.asarray(p, float)
        r = np.broadcast_to(np.asarray(r, float), len(p))
        t = unit(np.gradient(p, axis=0))
        a = np.cross(t[0], UP)
        A = [unit(a) if np.linalg.norm(a) > 0.05 else np.array([1.0, 0, 0])]
        for k in t[1:]:
            A.append(unit(A[-1] - k * (A[-1] @ k)))
        A = np.array(A)
        B = np.cross(t, A)
        g = np.arange(sides + 1) / sides * 2 * pi
        N = A[:, None] * np.cos(g)[None, :, None] + B[:, None] * np.sin(g)[None, :, None]
        P = p[:, None] + r[:, None, None] * N
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
        uv = np.stack(np.broadcast_arrays(g[None] * r.max(), s[:, None]), -1)
        S = P.copy()
        S[0], S[-1] = P[0] * 0.8 + P[1] * 0.2, P[-1] * 0.8 + P[-2] * 0.2
        self.grid(P, mat, paint, ph, uv=uv, n=N, spot=S)
        if caps:
            for e, o in ((0, -1), (-1, 1)):
                self.fan(P[e][:-1][::o], mat, paint, ph)

    def fan(self, ring, mat, paint=0, ph=0):
        """A flat many sided face, anticlockwise."""
        ring = np.asarray(ring, float)
        c = ring.mean(0)
        v = np.vstack([c[None], ring])
        n = unit(np.cross(ring[0] - c, ring[1] - c))
        k = unit(ring[0] - c)
        m = len(ring)
        f = [[0, 1 + i, 1 + (i + 1) % m] for i in range(m)]
        self.add(v, f, np.broadcast_to(n, v.shape), np.stack([v @ k, v @ np.cross(n, k)], -1), mat, paint, ph)

    def lathe(self, prof, x=0, z=0, sides=14, mat=PLASTER, paint=MAIN, ph=0, turn=0.0, cell=2.5):
        """Turned round an upright line: prof is a list of (radius, height). Each step keeps its own edge."""
        g = np.arange(sides + 1) / sides * 2 * pi + turn
        d = np.stack([np.sin(g), 0 * g, np.cos(g)], -1)
        top = max(q[0] for q in prof)
        for (r0, y0), (r1, y1) in zip(prof[:-1], prof[1:]):
            m = max(1, int(np.ceil(np.hypot(r1 - r0, y1 - y0) / cell)))
            k = np.linspace(0, 1, m + 1)
            r, y = r0 + (r1 - r0) * k, y0 + (y1 - y0) * k
            P = d[None] * r[:, None, None] + np.stack([0 * y + x, y, 0 * y + z], -1)[:, None]
            n = unit(d * (y1 - y0) + UP * (r0 - r1))
            v = np.r_[0, np.cumsum(np.hypot(np.diff(r), np.diff(y)))] + (y0 if abs(y1 - y0) > 1e-6 else 0)
            self.grid(P, mat, paint, ph, uv=np.stack(np.broadcast_arrays(g[None] * top, v[:, None]), -1), n=np.broadcast_to(n, P.shape))

    # ---- walls
    def wall(self, o, n, w, h, mat, paint=MAIN, holes=(), depth=0.28, trim=WHITE, cell=None):
        """o: the lower left corner, seen from outside. n: which way it faces."""
        o, n = np.asarray(o, float), np.asarray(n, float)
        t = np.cross(UP, n)
        P = lambda s, y, d=0.0: o + t * s + UP * y + n * d
        S = sorted({0.0, float(w), *[float(np.clip(x, 0, w)) for q in holes for x in (q["s0"], q["s1"])]})
        for s0, s1 in zip(S[:-1], S[1:]):
            if s1 - s0 < 1e-4:
                continue
            y = 0.0
            for q in sorted((q for q in holes if q["s0"] < s1 - 1e-4 and q["s1"] > s0 + 1e-4), key=lambda q: q["y"]) + [dict(y=h, y1=h)]:
                if q["y"] - y > 1e-4:
                    self.quad(P(s0, y), P(s1, y), P(s1, q["y"]), P(s0, q["y"]), mat, paint, cell=cell)
                y = max(y, q["y1"])
        for q in holes:
            self.opening(P, q, mat, paint, depth, trim)

    def opening(self, P, q, mat, paint, depth, trim):
        s, y0, w, h, a, s0, s1, y1 = (q[k] for k in ("s", "y", "w", "h", "arch", "s0", "s1", "y1"))
        out = [(s0, y0), (s1, y0), (s1, y1 - a)]
        if a:
            g = np.linspace(0, pi, 11)
            arc = [(s + w / 2 * cos(k), y1 - a + a * sin(k)) for k in g]
            for (sa, ya), (sb, yb) in zip(arc[:-1], arc[1:]):
                self.quad(P(sb, yb), P(sa, ya), P(sa, y1), P(sb, y1), mat, paint)
            out += arc[1:]
        else:
            out += [(s0, y1)]
        m, depth = len(out), q.get("depth", depth)
        for i in range(m):
            (sa, ya), (sb, yb) = out[i], out[(i + 1) % m]
            self.quad(P(sa, ya), P(sb, yb), P(sb, yb, -depth), P(sa, ya, -depth), mat, paint, cell=2)
        # a raised band round the opening
        bw = q.get("band", 0.16)
        if bw:
            pts, door = np.array(out), q.get("fill") in ("door", "arch")
            e = np.roll(pts, -1, 0) - pts
            nn = unit(np.stack([e[:, 1], -e[:, 0]], -1))
            mm = nn + np.roll(nn, 1, 0)
            big = pts + mm / np.maximum((mm * nn).sum(1, keepdims=True), 0.5) * bw
            d = 0.055
            for i in range(m):
                j = (i + 1) % m
                if i == 0 and door:
                    continue
                self.quad(P(*big[i], d), P(*big[j], d), P(*pts[j], d), P(*pts[i], d), PLASTER, trim, cell=3)
                self.quad(P(*big[i]), P(*big[j]), P(*big[j], d), P(*big[i], d), PLASTER, trim, cell=3)
                self.quad(P(*pts[j]), P(*pts[i]), P(*pts[i], d), P(*pts[j], d), PLASTER, trim, cell=3)
        fill, back = q.get("fill", "dark"), -depth
        lit = {"lit": WINDOW, "dark": GLASS, "void": PLAIN}.get(fill)
        if lit is not None:
            self.quad(P(s0, y0, back), P(s1, y0, back), P(s1, y1, back), P(s0, y1, back), lit, BLACK, q.get("ph", int(self.r.integers(0, 256))), cell=9)
        if fill in ("lit", "dark"):
            f, k = back + 0.035, 0.055
            for x in (s0 + k / 2, s, s1 - k / 2):
                self.bar(P(x, y0, f), P(x, y1, f), k, 0.05, PAINT, q.get("wood", WHITE))
            for y in np.linspace(y0 + k / 2, y1 - (a or k / 2), max(2, int(h / 0.62) + 1)):
                self.bar(P(s0, y, f), P(s1, y, f), 0.05, k, PAINT, q.get("wood", WHITE))
        if fill == "door":
            self.quad(P(s0, y0, back / 2), P(s1, y0, back / 2), P(s1, y1, back / 2), P(s0, y1, back / 2), PLANK, 0, turn=True, cell=9)
        if q.get("sill"):
            self.slab(P, s0 - 0.22, s1 + 0.22, y0 - 0.14, y0 - 0.02, 0.20, PLASTER, trim)
        if "leaf" in q:  # shutters: how far each one stands open
            for side, g in zip((1, -1), q["leaf"]):
                if g is None:
                    continue
                k, hs = np.array([side * cos(g), sin(g)]), s0 if side > 0 else s1
                L, H = w / 2 - 0.02, h - a - 0.04
                Q = lambda u, y, d=0.0: P(hs + k[0] * u - side * k[1] * d, y0 + 0.02 + y, 0.075 + k[1] * u + k[0] * d * 1.0)
                c = q.get("wood", GREEN)
                for u in (0.04, L - 0.04):
                    self.bar(Q(u, 0), Q(u, H), 0.08, 0.045, PAINT, c)
                for y in (0.05, H * 0.5, H - 0.05):
                    self.bar(Q(0, y), Q(L, y), 0.045, 0.10, PAINT, c)
                ys = np.arange(0.12, H - 0.1, 0.105)
                for y in ys:
                    self.quad(Q(0.07, y - 0.045, 0.02), Q(L - 0.07, y - 0.045, 0.02), Q(L - 0.07, y + 0.035, -0.02), Q(0.07, y + 0.035, -0.02), PAINT, c, cell=9)

    def slab(self, P, s0, s1, y0, y1, d, mat, paint, cell=2.0):
        """A ledge standing out of a wall."""
        self.quad(P(s0, y0, d), P(s1, y0, d), P(s1, y1, d), P(s0, y1, d), mat, paint, cell=cell)
        self.quad(P(s0, y1, d), P(s1, y1, d), P(s1, y1), P(s0, y1), mat, paint, cell=cell)
        self.quad(P(s0, y0), P(s1, y0), P(s1, y0, d), P(s0, y0, d), mat, paint, cell=cell)
        self.quad(P(s0, y0), P(s0, y0, d), P(s0, y1, d), P(s0, y1), mat, paint, cell=cell)
        self.quad(P(s1, y0, d), P(s1, y0), P(s1, y1), P(s1, y1, d), mat, paint, cell=cell)

    def ledge(self, x0, x1, z0, z1, y0, y1, d, mat=PLASTER, paint=WHITE, steps=1):
        """A cornice all the way round, in steps."""
        for i in range(steps):
            a, b, e = y0 + (y1 - y0) * i / steps, y0 + (y1 - y0) * (i + 1) / steps, d * (i + 1) / steps
            self.box(x0 - e, x1 + e, a, b, z0 - e, z1 + e, mat, paint, skip="" if i == steps - 1 else "Y", cell=2.2)

    # ---- roofs
    def roof(self, x0, x1, z0, z1, y, rise, over=0.75, hips=(1, 1), ends=True, gone=None):
        """Tiled. The ridge runs along x. hips: how far the ridge ends stand in, as a share of a true hip; 0 is a gable."""
        mid, half = (z0 + z1) / 2, (z1 - z0) / 2
        k = rise / half
        ye = y - over * k
        X0, X1, Z0, Z1 = x0 - over, x1 + over, z0 - over, z1 + over
        r0, r1 = (X0 + (half + over) * hips[0], X1 - (half + over) * hips[1])
        top = y + rise
        E = [np.array(q, float) for q in ((X0, ye, Z1), (X1, ye, Z1), (X1, ye, Z0), (X0, ye, Z0))]
        R = [np.array((r0, top, mid)), np.array((r1, top, mid))]
        sheets = [(E[0], E[1], R[1], R[0]), (E[2], E[3], R[0], R[1])]
        sheets += [(E[3], E[0], R[0], R[0])] if hips[0] else []
        sheets += [(E[1], E[2], R[1], R[1])] if hips[1] else []
        dn = UP * -0.13
        for a, b, c, d in sheets:
            self.quad(a, b, c, d, TILE, 0, cell=0.8)
            self.quad(b + dn, a + dn, d + dn, c + dn, PLANK, 0, cell=2.5)
            self.quad(a + dn, b + dn, b, a, PLANK, 0, cell=2.5)
            if ends:  # the row of round tile ends along the eaves
                t, L = unit(b - a), np.linalg.norm(b - a)
                w = unit((c + d) / 2 - (a + b) / 2)
                w = unit(w - t * (w @ t))
                n = np.cross(t, w)
                g = np.linspace(0, pi, 5)
                base = np.arange(0.12, L - 0.1, 2 / 9)
                for s in base + self.r.normal(0, 0.006, len(base)):
                    o = a + t * s - w * (0.05 + 0.02 * self.r.random())
                    arc = (t * np.cos(g)[:, None] * -0.075 + n * np.sin(g)[:, None] * 0.075) - n * 0.015
                    P = np.stack([o + arc, o + arc * 0.9 + w * 0.34])
                    self.grid(P, TILE, 0, uv=np.stack(np.broadcast_arrays(s + g[None] * 0.04, np.array([[0.02], [0.3]])), -1), n=np.stack([unit(arc + n * 0.02)] * 2), flip=False)
                    self.add(np.vstack([o - n * 0.05, o + arc]), [[0, i + 1, i + 2] for i in range(4)], np.broadcast_to(-w, (6, 3)), np.zeros((6, 2)) + 0.03, PLAIN, BLACK)
        cap = [(R[0], R[1])] + ([(E[0], R[0]), (E[3], R[0])] if hips[0] else []) + ([(E[1], R[1]), (E[2], R[1])] if hips[1] else [])
        for a, b in cap:
            L = np.linalg.norm(b - a)
            if L < 0.3:
                continue
            m = max(2, int(L / 0.4))
            s = np.repeat(np.linspace(0, 1, m + 1), 2)[1:-1]
            rad = np.tile([0.15, 0.125], m)
            self.tube(a + (b - a) * s[:, None] + UP * 0.02, rad, 7, TILE, 0)
        return top

    # ---- small things
    def column(self, x, z, y0, y1, r=0.17, mat=PLASTER, paint=WHITE, sides=12):
        h = y1 - y0
        self.box(x - r * 1.5, x + r * 1.5, y0, y0 + 0.28, z - r * 1.5, z + r * 1.5, mat, paint, skip="y", cell=9)
        self.lathe([(r * 1.35, y0 + 0.28), (r * 1.35, y0 + 0.36), (r, y0 + 0.42), (r * 0.98, y0 + h * 0.35), (r * 0.84, y1 - 0.34), (r * 1.1, y1 - 0.32), (r * 1.1, y1 - 0.27), (r * 0.86, y1 - 0.26), (r * 0.9, y1 - 0.18), (r * 1.35, y1 - 0.12)], x, z, sides, mat, paint)
        self.box(x - r * 1.45, x + r * 1.45, y1 - 0.12, y1, z - r * 1.45, z + r * 1.45, mat, paint, skip="Y", cell=9)

    def rail(self, p, q, h=1.0, gap=0.13, mat=PAINT, paint=BLACK, w=0.028, knees=0):
        """An iron railing between two points on a floor."""
        p, q = np.asarray(p, float), np.asarray(q, float)
        L = np.linalg.norm(q - p)
        self.bar(p + UP * h, q + UP * h, 0.055, 0.045, mat, paint)
        self.bar(p + UP * 0.10, q + UP * 0.10, 0.03, 0.03, mat, paint)
        for k in range(knees):
            self.bar(p + UP * h * (k + 1) / (knees + 1), q + UP * h * (k + 1) / (knees + 1), 0.03, 0.03, mat, paint)
        for s in np.linspace(0, 1, max(2, int(round(L / gap)) + 1)):
            self.bar(p + (q - p) * s, p + (q - p) * s + UP * h, w, w, mat, paint)

    def masonry(self, here, lo, hi, size=0.8, mat=STONE, paint=0, rough=0.10, seed=3):
        """Broken stonework: a room full of blocks, here(x, y, z) says which are still standing. Corners are worn at random."""
        lo, hi = np.asarray(lo, float), np.asarray(hi, float)
        m = np.ceil((hi - lo) / size).astype(int)
        c = [lo[k] + (np.arange(m[k]) + 0.5) * size for k in range(3)]
        X, Y, Z = np.meshgrid(*c, indexing="ij")
        on = np.zeros(m + 2, bool)
        on[1:-1, 1:-1, 1:-1] = here(X, Y, Z)
        jit = np.random.default_rng(seed).normal(0, rough, (*(m + 1), 3)).clip(-2.2 * rough, 2.2 * rough)
        corner = lambda i, j, k: lo + np.stack([i, j, k], -1) * size + jit[i, j, k]
        for ax in range(3):
            for sg in (0, 1):
                nb = np.roll(on, -1 if sg else 1, ax)
                i, j, k = np.nonzero(on & ~nb)
                i, j, k = i - 1, j - 1, k - 1
                if not len(i):
                    continue
                d = np.zeros(3, int)
                d[ax] = sg
                a, b = np.zeros(3, int), np.zeros(3, int)
                a[(ax + 1) % 3], b[(ax + 2) % 3] = 1, 1
                if not sg:
                    a, b = b, a
                Q = [corner(i + d[0] + e[0], j + d[1] + e[1], k + d[2] + e[2]) for e in (0 * a, a, a + b, b)]
                v = np.stack(Q, 1)
                n = unit(np.cross(v[:, 2] - v[:, 0], v[:, 3] - v[:, 1]))
                nn = np.eye(3)[ax] * (1 if sg else -1)
                n = np.where((n @ nn)[:, None] < 0, -n, n)
                p = v.reshape(-1, 3)
                uv = np.stack([p[:, 0], -p[:, 2]], -1) if ax == 1 else np.stack([p[:, 2 if ax == 0 else 0], p[:, 1]], -1)
                q = np.arange(len(v))[:, None] * 4
                f = np.vstack([q + [0, 1, 2], q + [0, 2, 3]])
                span = np.ptp(uv, axis=0).max()
                assert span < 63, span
                self.add(p, f, np.repeat(n, 4, 0), uv, mat, paint)

    def ruin(self, o, n, w, h, left, t=0.44, mat=PLASTER, paint=MAIN, cell=0.27, core=STONE):
        """One wall of a ruin, cut out of a sheet: left(s, y) is above zero where it still stands. The torn edge shows the stone inside.

        o: foot of the wall at s = 0, n: the way it faces. Returns nothing; the wall is t thick."""
        o, n = np.asarray(o, float), unit(n)
        ax = np.cross(UP, n)
        S, Y = np.meshgrid(np.linspace(0, w, int(np.ceil(w / cell)) + 1), np.linspace(-0.4, h, int(np.ceil((h + 0.4) / cell)) + 1))
        f = left(S, Y)
        e = 1e-3
        side = lambda s, y: np.array([left(s + e, y) - left(s - e, y), left(s, y + e) - left(s, y - e)]) / (2 * e)
        keep = {}
        V, N, U, F, E, EN, EF = [], [], [], [], [], [], []

        def spot(s, y):
            k = (round(s, 4), round(y, 4))
            if k not in keep:
                keep[k] = len(V)
                V.append((s, y))
            return keep[k]

        for j in range(S.shape[0] - 1):
            for i in range(S.shape[1] - 1):
                q = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]
                a = [f[c] for c in q]
                if max(a) <= 0:
                    continue
                ring, cut = [], []
                for k in range(4):
                    c, d = q[k], q[(k + 1) % 4]
                    if a[k] > 0:
                        ring.append(spot(S[c], Y[c]))
                    if (a[k] > 0) != (a[(k + 1) % 4] > 0):
                        u = a[k] / (a[k] - a[(k + 1) % 4])
                        m = spot(S[c] + (S[d] - S[c]) * u, Y[c] + (Y[d] - Y[c]) * u)
                        ring.append(m)
                        cut.append((m, a[k] > 0))
                F += [(ring[0], ring[k], ring[k + 1]) for k in range(1, len(ring) - 1)]
                for k, (m, out) in enumerate(cut):
                    if out:
                        E.append((m, cut[(k + 1) % len(cut)][0]))
        V = np.array(V)
        F = np.array(F)
        bump = 0.035 * (np.sin(V[:, 0] * 1.3 + V[:, 1] * 0.7) + np.sin(V[:, 0] * 0.6 - V[:, 1] * 1.9 + 2))
        bump *= np.clip(np.minimum(V[:, 0], w - V[:, 0]) / 0.7, 0, 1)  # corners still meet
        P = o + V[:, :1] * ax + V[:, 1:] * UP
        self.add(P + bump[:, None] * n, F, np.broadcast_to(n, P.shape), V, mat, paint)
        self.add(P - (t - bump[:, None] * 0.5) * n, F, np.broadcast_to(-n, P.shape), V * [-1, 1], mat, paint)
        for a, b in E:  # through the wall
            m = (V[a] + V[b]) / 2
            g = side(*m)
            g = -(g[0] * ax + g[1] * UP)
            p = np.array([P[a] + bump[a] * n, P[b] + bump[b] * n, P[b] - (t - bump[b] * 0.5) * n, P[a] - (t - bump[a] * 0.5) * n])
            l = np.linalg.norm(V[a] - V[b])
            u = V[a].sum()
            self.add(p, [(0, 1, 2), (0, 2, 3)], np.broadcast_to(unit(g), (4, 3)), [(u, 0), (u + l, 0), (u + l, t), (u, t)], core, 0)

    def settle(self, amount=0.02, scale=3.0, seed=5):
        """Old houses are never straight: everything leans and sags a little."""
        r = np.random.default_rng(seed)
        w = r.normal(0, 1 / scale, (6, 3))
        ph, am = r.random((6, 3)) * 2 * pi, r.normal(0, amount, (6, 3))
        for v in self.v + self.spot:
            q = v @ w.T
            for k in range(3):
                v[:, k] += (np.sin(q + ph[:, k]) * am[:, k]).sum(1) * (0.5 if k == 1 else 1)

    def done(self):
        v, n = np.vstack(self.v), np.vstack(self.n)
        f = np.vstack(self.f)
        g = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
        area = np.linalg.norm(g, axis=1)
        turn = (g * n[f].sum(1)).sum(1) < 0
        f = np.where(turn[:, None], f[:, ::-1], f)[area > 1e-7]
        return dict(v=v.astype(np.float32), s=np.vstack(self.spot).astype(np.float32), n=n.astype(np.float32), uv=np.vstack(self.uv).astype(np.float32), mk=np.vstack(self.mk).astype(np.uint8), f=f.astype(np.int32))


def save(path, m):
    np.savez(path, m=m["mk"][:, 0], **m)
    print(path.split("/")[-1], len(m["v"]), "points", len(m["f"]), "triangles", m["v"].min(0).round(1), m["v"].max(0).round(1))
