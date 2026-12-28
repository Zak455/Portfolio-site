"""Turns the bare hand into a rescue glove: panels, moulded knuckles, ribs, seams and grain.   python glove.py OUT_DIR

Reads arm-pose.npz (grip.py), writes glove.npz (mesh) and glove-maps.npz (colour, roughness, normal, hollow; 1024 x 1024).
"""
import sys

import numpy as np

from grip import MID, A, D, U, GLOVE, R_GRIP
from shapes import unit
from surface import bump, cells, lay_flat, noise, normals, spread, subdivide

SIZE = 1024
S = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def design(p, n, w, H, T, names):
    """Height above the skin (metres), colour and roughness for points p with normals n on the resting hand."""
    ix = {x: i for i, x in enumerate(names)}
    wr = H["hand"]
    c = 0.5 * (H["f3a"] + H["f4a"])
    fw = unit(c - wr)
    ac = H["f5a"] - H["f2a"]
    ac = unit(ac - fw * (ac @ fw))
    up = np.cross(fw, ac)
    up = up if up @ np.array([0.82, 0.56, 0.1]) > 0 else -up
    q = p - c
    X, Y, back = q @ ac, q @ fw, n @ up
    size = p.shape[:-1]
    W = lambda x: w[..., ix[x]]
    hand = W("hand") + sum(W(f"palm{k}") for k in range(2, 6)) + W("upper") + W("fore")
    h = np.zeros(size)
    # ---- grain of the leather and slack of the material
    d1, d2 = cells(p / 0.0013)
    grain = S(0.0, 0.35, d2 - d1)
    leather = 0.00007 * grain
    weave_u, weave_v = (X * 0.8 + Y * 0.6) / 0.0011, (Y * 0.8 - X * 0.6) / 0.0011
    weave = 0.00009 * (np.sin(weave_u * 2 * np.pi) * (np.cos(weave_v * np.pi) > 0) + np.sin(weave_v * 2 * np.pi) * (np.cos(weave_u * np.pi) > 0))
    slack = 0.00035 * noise(p / 0.017) + 0.00022 * noise(p / 0.0075 + 9)
    col = np.zeros(size + (3,)) + [0.020, 0.0205, 0.0215]
    rough = np.full(size, 0.56) + 0.07 * noise(p / 0.01 + 3)
    palm = S(0.10, -0.25, back)
    col = col * (1 - palm[..., None]) + palm[..., None] * np.array([0.034, 0.033, 0.032])
    rough = rough + 0.14 * palm
    stretch = np.zeros(size)
    rubber = np.zeros(size)
    raise_ = np.zeros(size)
    seam = np.full(size, 1.0)  # distance to the nearest seam
    # ---- fingers: a stretch panel on the back with rubber ribs, seams down the sides, a cap on the tip
    for k in range(1, 6):
        own = sum(W(f"f{k}{x}") for x in "abc")
        for j, b in enumerate("abc"):
            nm = f"f{k}{b}"
            e = T[nm] - H[nm]
            L = np.linalg.norm(e)
            e = e / L
            r = p - H[nm]
            t = r @ e / L
            nn = up if k > 1 else unit(0.80 * (lambda z: z if z @ -ac > 0 else -z)(unit(np.cross(T["f1b"] - H["f1b"], up))) + 0.60 * up)
            nn = unit(nn - e * (nn @ e))
            side = np.cross(e, nn)
            r = r - (r @ e)[..., None] * e
            wide = {1: 0.0100, 2: 0.0086, 3: 0.0090, 4: 0.0085, 5: 0.0075}[k] * (1.0, 0.94, 0.86)[j]
            x, y = r @ side, r @ nn
            phi = np.abs(np.arctan2(x, y))
            m = W(nm) * S(0.25, 0.6, own)
            if j < 2 or k == 1:
                stretch = np.maximum(stretch, m * S(1.12, 1.02, phi) * (1 if j < 2 else S(0.42, 0.36, t)))
            seam = np.where(m > 0.34, np.minimum(seam, np.abs(phi - 1.07) * wide), seam)
            # ribs
            at = {0: (0.40, 0.58, 0.76), 1: (0.36, 0.62), 2: ()}[j] if k > 1 else {0: (), 1: (0.40, 0.62), 2: ()}[j]
            for a in at:
                dx = np.abs(x) - (wide * 0.66 - 0.0018 * abs(a - 0.55) * 4)
                dy = np.abs((t - a) * L - 0.0020 * (x / wide) ** 2) - 0.0024
                sd = np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - 0.0010
                rib = S(0.0004, -0.0011, sd) * (y > 0) * S(0.3, 0.6, m)
                raise_ = np.maximum(raise_, rib * (0.0015 + 0.0004 * S(-0.0006, -0.0026, sd)))
                rubber = np.maximum(rubber, rib)
            if j == 2 and k > 1:  # the leather of the tip folds over the nail
                cap = S(0.30, 0.34, t) * m * (y > -0.002)
                seam = np.where((m > 0.5) & (y > -0.004), np.minimum(seam, np.abs(t - 0.32) * L), seam)
                h = h + 0.0004 * cap
            # folds inside every bent joint
            if j > 0:
                near = np.exp(-(((t) * L / 0.0065) ** 2)) * S(0.2, -0.5, y / wide) * S(0.2, 0.5, own)
                h = h + near * 0.0007 * np.sin((t * L + 0.0009 * noise(p / 0.006)) / 0.0031 * 2 * np.pi)
                over = np.exp(-(((t) * L / 0.0075) ** 2)) * S(0.1, 0.7, y / wide) * S(0.2, 0.5, own)
                h = h + over * 0.00025 * np.sin((t * L) / 0.0026 * 2 * np.pi)
    # ---- moulded guard over the four knuckles
    sd = np.full(size, 1.0)
    ridge = np.zeros(size)
    for k in range(2, 6):
        o = H[f"f{k}a"] - c
        kx, ky = o @ ac, o @ fw
        rx, ry = {2: (0.0108, 0.0135), 3: (0.0108, 0.0145), 4: (0.0102, 0.0135), 5: (0.0092, 0.0120)}[k]
        u, v = (X - kx) / rx, (Y - ky + 0.001) / ry
        s1 = ((np.abs(u) ** 2.6 + np.abs(v) ** 2.6 + 1e-9) ** (1 / 2.6) - 1) * min(rx, ry)
        sd = smin(sd, s1, 0.0035)
        ridge = np.maximum(ridge, S(0.0002, -0.0030, s1))
        for a in (-0.0036, 0.0, 0.0036):  # breathing slots
            slot = np.maximum(np.abs(Y - ky + 0.001 - a) - 0.0006, np.abs(X - kx) - 0.0042 + np.abs(a) * 0.3)
            ridge = ridge - 0.55 * S(0.0004, -0.0003, slot)
    top = S(0.35, 0.60, back)
    guard = S(0.0005, -0.0008, sd) * top * S(0.25, 0.5, hand + sum(W(f"f{k}a") for k in range(2, 6)))
    raise_ = np.maximum(raise_, guard * (0.0013 + 0.0021 * np.clip(ridge, 0, 1)))
    rubber = np.maximum(rubber, guard)
    # ---- back of the hand: stretch cloth inside a piped edge, with a printed badge
    bx = np.abs(X + 0.002 + 0.10 * (Y + 0.03)) - (0.0270 + 0.10 * (Y + 0.05))
    by = np.maximum(Y + 0.0125, -(Y + 0.084))
    sb = np.hypot(np.maximum(bx, 0), np.maximum(by, 0)) + np.minimum(np.maximum(bx, by), 0)
    backs = S(0.0003, -0.0006, sb) * S(0.30, 0.5, back) * S(0.5, 0.9, hand)
    stretch = np.maximum(stretch, backs * (1 - guard))
    pipe = np.exp(-(((sb - 0.0012) / 0.0010) ** 4)) * S(0.25, 0.45, back) * S(0.5, 0.9, hand) * (1 - guard) * (Y < -0.010)
    # long soft folds from the wrist to the knuckles, and tight ones across the wrist
    folds = noise(np.stack([X / 0.011, Y / 0.055, 0 * X + 4.2], -1))
    h = h + backs * 0.0006 * folds
    cross = np.exp(-(((Y + 0.090) / 0.016) ** 2)) * S(0.3, 0.8, hand)
    h = h + cross * 0.0009 * np.sin((Y + 0.0035 * noise(np.stack([X / 0.02, Y / 0.03, 0 * X], -1))) / 0.0082 * 2 * np.pi)
    # web of the thumb
    web = S(0.12, 0.35, W("f1a")) * S(0.95, 0.6, W("f1a") + W("f1b"))
    h = h + web * 0.0006 * noise(np.stack([X / 0.004, Y / 0.018, 0 * X + 1.7], -1))
    # ---- put it together
    soft = np.clip(stretch * (1 - rubber), 0, 1)
    h = h + slack * (1 - rubber) + leather * (1 - soft) * (1 - rubber) + weave * soft - 0.0003 * soft + raise_ + 0.0009 * pipe
    h = h - 0.0005 * np.exp(-((seam / 0.0007) ** 2)) * (1 - rubber) + 0.00025 * np.exp(-(((seam - 0.0016) / 0.0007) ** 2)) * (1 - rubber)
    col = col * (1 - soft[..., None]) + soft[..., None] * np.array([0.030, 0.0325, 0.036]) * (0.85 + 0.3 * (weave[..., None] > 0))
    rough = rough * (1 - soft) + 0.80 * soft
    col = col * (1 - rubber[..., None]) + rubber[..., None] * np.array([0.0215, 0.0225, 0.0240])
    rough = rough * (1 - rubber) + (0.40 + 0.05 * noise(p / 0.004)) * rubber
    col = col * (1 - pipe[..., None]) + pipe[..., None] * np.array([0.60, 0.072, 0.016])
    # wear: the high places are rubbed pale, the low ones hold salt and grime
    wear = S(0.55, 0.95, noise(p / 0.006) * 0.5 + 0.5) * S(0.0010, 0.0030, raise_)
    col = col + wear[..., None] * 0.020
    rough = np.clip(rough + 0.1 * wear, 0.2, 0.95)
    lift = raise_ * 0.8 + 0.0006 * pipe
    return h, lift, col, rough


def main(out):
    d = np.load(out + "/arm-pose.npz")
    names = [str(x) for x in d["names"]]
    H, T = dict(zip(names, d["heads"])), dict(zip(names, d["tails"]))
    F, w, rest = d["F"], d["w"], d["rest"]
    # keep the hand and the first bit of the forearm
    fore = unit(H["hand"] - H["fore"])
    s = (rest - H["hand"]) @ fore  # metres past the wrist
    corners = d["UV"][d["FU"]]
    on = (corners[..., 1].max(1) < 0.3) & (corners[..., 0].min(1) > 0.5)
    F, C = F[on], corners[on]
    use, inv = np.unique(F, return_inverse=True)
    F = inv.reshape(F.shape)
    Vs = [d["v"][use], d["v1"][use], rest[use]]
    w = w[use]
    print("hand reaches", round(float(s[use].min()) * 1000), "mm up the forearm,", len(F), "faces")
    lo, hi = C.reshape(-1, 2).min(0), C.reshape(-1, 2).max(0)
    C = (C - lo) / (hi - lo).max() * 0.976 + 0.012
    levels = [(F, Vs, C, w)]
    for _ in range(3):
        F, Vs, C, w = subdivide(F, Vs, C, w)
        levels.append((F, Vs, C, w))
    # the pictures come from the finest mesh
    N0, N1 = normals(Vs[2], F), normals(Vs[0], F)
    (P, N, R, RN, B), on = lay_flat(F, C, [Vs[0], N1, Vs[2], N0, w], (SIZE, SIZE), 4)
    keep = on.copy()
    (P, on1), (N, _), (R, _), (RN, _), (B, _) = (spread(x, keep, 10) for x in (P, N, R, RN, B))
    N, RN = unit(N), unit(RN)
    h, lift, col, rough = design(R, RN, B, H, T, names)
    nm = bump(P, N, h * on1)
    # hollows: where the surface lies under its own blurred self
    from PIL import Image, ImageFilter

    def blur(x, r):
        im = Image.fromarray(np.where(on1, x, 0).astype(np.float32))
        wt = Image.fromarray(on1.astype(np.float32))
        k = [np.asarray(i.resize((SIZE // 2, SIZE // 2), Image.BILINEAR)) for i in (im, wt)]
        def g(a):
            t = np.exp(-0.5 * (np.arange(-3 * r, 3 * r + 1) / r) ** 2)
            t /= t.sum()
            a = np.apply_along_axis(lambda m: np.convolve(m, t, "same"), 0, a)
            return np.apply_along_axis(lambda m: np.convolve(m, t, "same"), 1, a)
        return np.asarray(Image.fromarray((g(k[0]) / np.maximum(g(k[1]), 1e-4)).astype(np.float32)).resize((SIZE, SIZE), Image.BILINEAR))

    low = np.clip((blur(h, 5) - h) / 0.0012, 0, 1)
    np.savez_compressed(out + "/glove-maps.npz", col=col.astype(np.float32), rough=rough.astype(np.float32), n=nm.astype(np.float32), low=low.astype(np.float32), on=on)
    # the mesh for the game is one round finer than the base, raised where the pads are
    F, Vs, C, w = levels[1]
    v, v1, r0 = Vs
    n, n1, rn = normals(v, F), normals(v1, F), normals(r0, F)
    _, lift, _, _ = design(r0, rn, w, H, T, names)
    fat = GLOVE + lift
    q = v - MID
    v, v1 = v + n * fat[:, None], v1 + n1 * fat[:, None]
    for x in (v, v1):  # but never into the bar
        q = x - MID
        s = q @ A
        r = q - s[:, None] * A
        dist = np.linalg.norm(r, axis=1)
        inside = (np.abs(s) < 0.085) & (dist < R_GRIP + 0.0004)
        x += unit(r) * np.where(inside, R_GRIP + 0.0004 - dist, 0)[:, None]
    # split points along picture seams
    key = np.round(np.c_[F.reshape(-1, 1), C.reshape(-1, 2) * 8192]).astype(np.int64)
    u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    vid = u[:, 0]
    np.savez(out + "/glove.npz", v=v[vid], v1=v1[vid], n=normals(v, F)[vid], F=inv.reshape(-1, 4), uv=C.reshape(-1, 2)[first], w=w[vid], names=names)
    print("glove", len(vid), "points", len(F) * 2, "triangles")


if __name__ == "__main__":
    main(sys.argv[1])
