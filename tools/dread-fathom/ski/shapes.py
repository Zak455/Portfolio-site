"""Small modelling kit: tubes, turned parts and rounded boxes as plain arrays. Axes as in the game: x left, y up, z ahead."""
import numpy as np


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def spline(pts, n):
    """A smooth line through a few points, evenly spaced."""
    p = np.asarray(pts, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1 : i + 3]
        t = np.linspace(0, 1, 40, endpoint=False)[:, None]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    q = np.vstack(out + [p[-2:-1]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    w = np.linspace(0, s[-1], n)
    return np.stack([np.interp(w, s, q[:, k]) for k in range(q.shape[1])], 1)


def frames(p, up=(0, 1, 0)):
    """Two directions square to a line, carried along it without twisting."""
    t = unit(np.gradient(p, axis=0))
    a = np.cross(t[0], up)
    a = a if np.linalg.norm(a) > 0.1 else np.cross(t[0], (0, 0, 1))
    A = [unit(a)]
    for k in t[1:]:
        A.append(unit(A[-1] - k * (A[-1] @ k)))
    A = np.array(A)
    return t, A, np.cross(t, A)


class Kit:
    def __init__(self):
        self.v, self.n, self.f, self.m, self.uv, self.tag, self.count = [], [], [], [], [], [], 0

    def add(self, v, f, mat, n=None, uv=None, tag=0, flat=False):
        """tag 1 marks what turns with the handlebars."""
        v, f = np.asarray(v, float), np.asarray(f, int)
        f = f if f.shape[1] == 3 else np.vstack([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
        if n is None:
            n = np.zeros_like(v)
            c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
            for k in range(3):
                np.add.at(n, f[:, k], c)
            key = np.round(v / 2e-5).astype(np.int64)  # corners that touch share their normal
            _, inv = np.unique(key, axis=0, return_inverse=True)
            s = np.zeros((inv.max() + 1, 3))
            np.add.at(s, inv.ravel(), n)
            n = unit(s[inv.ravel()])
            q = v[f] - v.mean(0)
            if np.sum(q[:, 0] * np.cross(q[:, 1], q[:, 2])) < 0 and not flat:  # inside out: turn it round
                f, n = f[:, ::-1], -n
        else:
            n = np.asarray(n, float)
            bad = np.sum(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]) * n[f].sum(1), 1) < 0
            f = np.where(bad[:, None], f[:, ::-1], f)
        self.v.append(v)
        self.n.append(unit(np.asarray(n, float)))
        self.f.append(f + self.count)
        self.m.append(np.broadcast_to(mat, len(v)).astype(float))
        self.uv.append(np.zeros((len(v), 2)) if uv is None else np.asarray(uv, float))
        self.tag.append(np.full(len(v), tag))
        self.count += len(v)

    def tube(self, pts, r, mat, sides=14, n=24, flat=1.0, tag=0, caps=True, up=(0, 1, 0), smooth=True, twist=0.0):
        p = spline(pts, n) if smooth else np.asarray(pts, float)
        n = len(p)
        r = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(np.atleast_1d(r))), np.atleast_1d(r))
        t, A, B = frames(p, up)
        a = np.arange(sides + 1) / sides * 2 * np.pi
        rot = np.linspace(0, twist, n)[:, None]
        ca, sa = np.cos(a[None] + rot), np.sin(a[None] + rot)
        v = p[:, None] + r[:, None, None] * (A[:, None] * ca[..., None] + B[:, None] * sa[..., None] * flat)
        i, j = np.meshgrid(np.arange(n - 1), np.arange(sides), indexing="ij")
        q = (i * (sides + 1) + j).ravel()
        f = np.stack([q, q + 1, q + sides + 2, q + sides + 1], 1)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
        uv = np.stack(np.broadcast_arrays(a[None] / (2 * np.pi), s[:, None]), -1).reshape(-1, 2)
        self.add(v.reshape(-1, 3), f, mat, uv=uv, tag=tag)
        if caps:
            for e, sg in ((0, -1), (n - 1, 1)):  # rounded ends
                rows = []
                for g in np.linspace(0, np.pi / 2, 5):
                    rows.append(p[e] + t[e] * sg * r[e] * 0.6 * np.sin(g) + r[e] * np.cos(g) * (A[e][None] * ca[e][:, None] + B[e][None] * sa[e][:, None] * flat))
                self.grid(np.array(rows), mat, tag=tag, flip=sg < 0)
        return p

    def grid(self, P, mat, tag=0, flip=False, uv=None, n=None):
        h, w = P.shape[:2]
        i, j = np.meshgrid(np.arange(h - 1), np.arange(w - 1), indexing="ij")
        q = (i * w + j).ravel()
        f = np.stack([q, q + 1, q + w + 1, q + w], 1)
        self.add(P.reshape(-1, 3), f[:, ::-1] if flip else f, mat, tag=tag, uv=None if uv is None else uv.reshape(-1, 2), n=n)

    def turned(self, c, axis, prof, mat, sides=32, tag=0, wobble=None):
        """A part turned on a lathe: prof is a list of (distance along the axis, radius)."""
        ax = unit(np.asarray(axis, float))
        a = unit(np.cross(ax, (0, 0, 1) if abs(ax[2]) < 0.9 else (0, 1, 0)))
        b = np.cross(ax, a)
        pr = np.asarray(prof, float)
        an = np.arange(sides + 1) / sides * 2 * np.pi
        R = pr[:, 1:2] * (1 if wobble is None else wobble(pr[:, :1], an[None]))
        P = np.asarray(c, float) + pr[:, 0][:, None, None] * ax + R[..., None] * (a * np.cos(an)[None, :, None] + b * np.sin(an)[None, :, None])
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(pr[:, :2], axis=0).T))]
        self.grid(P, mat, tag=tag, uv=np.stack(np.broadcast_arrays(an[None] / (2 * np.pi), s[:, None]), -1))

    def box(self, c, half, r, mat, turn=np.eye(3), tag=0, seg=4, fill=2, bend=None):
        """A box with rounded edges. turn holds its x, y, z directions as rows. bend can reshape it before it is placed."""
        h = np.asarray(half, float)
        r = min(r, h.min() * 0.999)
        a = np.tan(np.linspace(0, np.pi / 4, seg + 1))[1:]

        def steps(k):
            inner = np.linspace(-(h[k] - r), h[k] - r, fill + 1)
            return np.r_[-(h[k] - r) - r * a[::-1], inner, h[k] - r + r * a]

        for k in range(3):
            i, j = (k + 1) % 3, (k + 2) % 3
            U, V = np.meshgrid(steps(i), steps(j), indexing="ij")
            for s in (-1, 1):
                p = np.zeros(U.shape + (3,))
                p[..., k], p[..., i], p[..., j] = s * h[k], U, V
                q = np.clip(p, -(h - r), h - r)
                n = unit(p - q)
                w = q + r * n
                if bend is not None:
                    w = bend(w.reshape(-1, 3)).reshape(w.shape)
                self.grid(np.asarray(c) + w @ np.asarray(turn, float), mat, tag=tag, flip=s < 0, n=None if bend is not None else (n @ np.asarray(turn, float)).reshape(-1, 3))

    def quad(self, c, right, up, w, h, mat, tag=0, uv=((0, 0), (1, 1))):
        c, right, up = (np.asarray(x, float) for x in (c, right, up))
        (u0, v0), (u1, v1) = uv
        v = [c - right * w / 2 - up * h / 2, c + right * w / 2 - up * h / 2, c + right * w / 2 + up * h / 2, c - right * w / 2 + up * h / 2]
        n = np.cross(right, up)
        self.add(v, [[0, 1, 2, 3]], mat, n=[n] * 4, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)], tag=tag)

    def done(self):
        return dict(v=np.vstack(self.v).astype(np.float32), n=np.vstack(self.n).astype(np.float32), f=np.vstack(self.f).astype(np.int32), m=np.concatenate(self.m).astype(np.float32), uv=np.vstack(self.uv).astype(np.float32), tag=np.concatenate(self.tag).astype(np.uint8))
