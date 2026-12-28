"""Helpers for painting on a bent mesh: smoother meshes, noise, and pictures of a mesh laid out flat."""
import numpy as np

from shapes import unit


def subdivide(F, Vs, C, w=None):
    """One round of Catmull-Clark on quads. Vs: point lists that share the faces. C: flat (picture) place of every face corner."""
    n = len(Vs[0])
    e = np.stack([F, np.roll(F, -1, 1)], 2).reshape(-1, 2)
    lo, hi = e.min(1), e.max(1)
    key, inv, cnt = np.unique(lo * n + hi, return_inverse=True, return_counts=True)
    ea, eb, ne = key // n, key % n, len(key)
    FE = inv.reshape(-1, 4)
    edge_border = cnt == 1
    on_border = np.zeros(n, bool)
    on_border[ea[edge_border]] = on_border[eb[edge_border]] = True
    val = np.bincount(np.r_[ea, eb], minlength=n)
    out = []
    add = lambda idx, x, m: np.stack([np.bincount(idx, x[:, j], m) for j in range(x.shape[1])], 1)
    for V in Vs:
        fp = V[F].mean(1)
        fs = add(FE.ravel(), np.repeat(fp, 4, 0), ne)
        ep = np.where(edge_border[:, None], (V[ea] + V[eb]) / 2, (V[ea] + V[eb] + fs / np.maximum(cnt, 1)[:, None] * 2) / 4)
        nf = np.bincount(F.ravel(), minlength=n)
        Q = add(F.ravel(), np.repeat(fp, 4, 0), n) / np.maximum(nf, 1)[:, None]
        mid = (V[ea] + V[eb]) / 2
        R = (add(ea, mid, n) + add(eb, mid, n)) / np.maximum(val, 1)[:, None]
        k = np.maximum(val, 3)[:, None]
        vp = (Q + 2 * R + (k - 3) * V) / k
        bm = add(ea[edge_border], V[eb[edge_border]], n) + add(eb[edge_border], V[ea[edge_border]], n)
        vp = np.where(on_border[:, None], (6 * V + bm) / 8, vp)
        out.append(np.vstack([vp, ep, fp]))
    f0 = n + ne + np.arange(len(F))
    NF = np.stack([np.stack([F[:, i], n + FE[:, i], f0, n + FE[:, (i + 3) % 4]], 1) for i in range(4)], 1).reshape(-1, 4)
    cm = C.mean(1)
    NC = np.stack([np.stack([C[:, i], (C[:, i] + C[:, (i + 1) % 4]) / 2, cm, (C[:, i] + C[:, (i + 3) % 4]) / 2], 1) for i in range(4)], 1).reshape(-1, 4, 2)
    if w is not None:  # plain averages for weights
        w = np.vstack([w, (w[ea] + w[eb]) / 2, w[F].mean(1)])
        return NF, out, NC, w
    return NF, out, NC


def normals(V, F):
    t = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F
    c = np.cross(V[t[:, 1]] - V[t[:, 0]], V[t[:, 2]] - V[t[:, 0]])
    return unit(np.stack([np.bincount(t.ravel(), np.repeat(c[:, j], 3), len(V)) for j in range(3)], 1))


def lay_flat(F, C, attrs, size, k=6):
    """Pictures of per-point values laid out flat. C in 0..1 (v up). Returns a picture per attribute and where it is filled."""
    w, h = size
    g = (np.arange(k) + 0.5) / k
    a, b = (x.ravel() for x in np.meshgrid(g, g, indexing="ij"))
    B = np.stack([(1 - a) * (1 - b), a * (1 - b), a * b, (1 - a) * b])  # corner shares per sample
    X = np.concatenate([(C[:, :, 0] @ B).ravel()]) * w
    Y = np.concatenate([(C[:, :, 1] @ B).ravel()]) * h
    ix, iy = np.clip(X.astype(int), 0, w - 1), np.clip(Y.astype(int), 0, h - 1)
    id_ = iy * w + ix
    n = np.bincount(id_, minlength=w * h).astype(np.float32)
    out = []
    for v in attrs:
        v = v.reshape(len(v), -1)
        o = np.zeros((w * h, v.shape[1]), np.float32)
        for j in range(v.shape[1]):
            o[:, j] = np.bincount(id_, (v[F, j] @ B).ravel(), w * h) / np.maximum(n, 1)
        out.append(o.reshape(h, w, -1))
    return out, (n > 0).reshape(h, w)


def spread(img, on, steps=8):
    """Carries the edge of every filled patch outward, so that filtering never picks up empty texels."""
    img, on = img.copy(), on.copy()
    for _ in range(steps):
        s, c = np.zeros_like(img), np.zeros(on.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            m = np.roll(on, (dy, dx), (0, 1))
            s += np.roll(img, (dy, dx), (0, 1)) * m[..., None]
            c += m
        new = ~on & (c > 0)
        img[new] = s[new] / c[new][:, None]
        on |= new
    return img, on


def bump(P, N, h):
    """Normals of a surface P with normals N after raising it by h (all pictures on the same layout)."""
    d = lambda a, ax: (np.roll(a, -1, ax) - np.roll(a, 1, ax)) / 2
    Pu, Pv = d(P, 1), d(P, 0)
    hu, hv = d(h, 1)[..., None], d(h, 0)[..., None]
    r1, r2 = np.cross(Pv, N), np.cross(N, Pu)
    det = np.sum(Pu * r1, -1, keepdims=True)
    g = (hu * r1 + hv * r2) / np.where(np.abs(det) < 1e-12, 1e-12, det)
    return unit(N - g)


_rng = np.random.RandomState(7)
_perm = np.r_[_rng.permutation(512), _rng.permutation(512)]
_grad = unit(_rng.normal(size=(512, 3))).astype(np.float32)


def noise(p):
    """Smooth random hills in space, about -1..1."""
    p = np.asarray(p, np.float32)
    i = np.floor(p).astype(np.int64)
    f = p - i
    u = f * f * f * (f * (f * 6 - 15) + 10)
    out = 0
    for c in range(8):
        o = np.array([c & 1, (c >> 1) & 1, (c >> 2) & 1])
        q = i + o
        h = (_perm[(_perm[(q[..., 0]) & 511] + q[..., 1]) & 511] + q[..., 2] * 37) & 511
        g = np.einsum("...i,...i->...", _grad[h], f - o)
        w = np.prod(np.where(o, u, 1 - u), -1)
        out = out + g * w
    return out * 1.7


def cells(p, seed=0):
    """Distance to the nearest and second nearest of scattered points, for leather grain."""
    p = np.asarray(p, np.float32)
    i = np.floor(p).astype(np.int64)
    d1 = np.full(p.shape[:-1], 9.0, np.float32)
    d2 = d1.copy()
    for a in range(-1, 2):
        for b in range(-1, 2):
            for c in range(-1, 2):
                q = i + [a, b, c]
                h = (_perm[(_perm[(q[..., 0] + seed) & 511] + q[..., 1]) & 511] + q[..., 2] * 53) & 511
                d = np.linalg.norm(q + 0.5 + 0.45 * _grad[h] - p, axis=-1)
                m = d < d1
                d2 = np.where(m, d1, np.minimum(d2, d))
                d1 = np.where(m, d, d1)
    return d1, d2
