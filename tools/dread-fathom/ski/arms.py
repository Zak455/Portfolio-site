"""Puts glove, wrist strap, cuff and sleeve together into one arm with one set of pictures.   python arms.py OUT_DIR

Reads arm-pose, glove, glove-maps and sleeve (.npz); writes arm.npz and arm-c / arm-n / arm-m .webp (2048 x 1024).
The left half of the picture is the glove, the right half the sleeve with the cuff under it. The right arm is the
left one in a mirror. Every point knows its place along the arm: 0 upper arm, 1 to 2 forearm (turning with the wrist), 3 hand.
"""
import sys

import numpy as np
from PIL import Image

from grip import solve
from shapes import unit
from surface import cells, noise, normals, subdivide

S = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
# along the forearm from the wrist (mm, toward the elbow) and height over the skin (mm)
PROFILE = [(-13, 0.8), (-12.4, 2.4), (-11, 3.2), (-9, 3.5), (-6.4, 3.5), (-6.0, 4.6), (-5.2, 5.4), (-4, 5.7), (0, 5.8), (6, 5.8), (12, 5.8), (18.2, 5.7), (19.4, 5.4), (20.2, 4.6), (20.6, 3.6), (22, 3.4), (27, 3.7), (34, 4.4), (42, 5.2), (50, 6.1), (58, 7.1), (65, 8.1), (69.5, 8.7), (70.2, 9.6), (71.4, 10.4), (73.2, 10.7), (75, 10.4), (76.3, 9.6), (76.6, 8.6), (75.6, 7.7), (73, 7.0), (68, 6.2), (60, 5.2), (52, 4.4)]
ROUND = 96


def resize(a, w, h, wrap=True):
    """Smoothly enlarges a grid of values (rows along, columns around)."""
    a = np.asarray(a, np.float32)
    a = a.reshape(a.shape[0], a.shape[1], -1)
    n = a.shape[1]
    k = 6 if wrap else 0
    if wrap:
        a = np.concatenate([a[:, -k:], a, a[:, :k]], 1)
    W = round(w * (n + 2 * k) / n)
    out = [np.asarray(Image.fromarray(a[..., j]).resize((W, h), Image.BICUBIC)) for j in range(a.shape[2])]
    o = round(w * k / n)
    return np.stack(out, -1)[:, o : o + w]


def facing(P, h=None, wrap=True):
    """Normals of a grid of points; with h, of the grid raised by h."""
    du = (np.roll(P, -1, 1) - np.roll(P, 1, 1)) / 2
    if not wrap:
        du[:, 0], du[:, -1] = P[:, 1] - P[:, 0], P[:, -1] - P[:, -2]
    dv = np.gradient(P, axis=0)
    n = unit(np.cross(du, dv))
    if h is None:
        return n
    return facing(P + n * h[..., None], None, wrap)


def outward(n, P, centre):
    return n if np.sum(n * (P - centre)) > 0 else -n


def main(out):
    d = np.load(out + "/arm-pose.npz")
    names = [str(x) for x in d["names"]]
    _, Rm, to, _, (Sh, E, W, _, _) = solve(d)
    F2, (skin,), _ = subdivide(d["F"], [d["v"]], d["UV"][d["FU"]])
    H0, T0 = dict(zip(names, d["heads"])), dict(zip(names, d["tails"]))
    fw = unit(0.5 * (to["f3a"] + to["f4a"]) - W)
    ef = unit(E - W)
    # ---- the strap and cuff follow the skin round the wrist
    pr = np.array(PROFILE) / 1000
    s = pr[:, 0]
    bend = S(0.022, -0.022, s)[:, None]
    ax = unit(ef * (1 - bend) - fw * bend)
    fine = np.linspace(-0.02, 0.085, 211)
    fb = S(0.022, -0.022, fine)[:, None]
    line = np.cumsum(unit(ef * (1 - fb) - fw * fb) * (fine[1] - fine[0]), 0)
    line = line - np.stack([np.interp(0, fine, line[:, j]) for j in range(3)]) + W
    cen = np.stack([np.interp(s, fine, line[:, j]) for j in range(3)], 1)
    up = np.array([0, 1.0, 0])
    a = unit(up - ax * (ax @ up)[:, None])
    b = np.cross(ax, a)
    th = np.arange(ROUND) / ROUND * 2 * np.pi
    ring = a[:, None] * np.cos(th)[None, :, None] + b[:, None] * np.sin(th)[None, :, None]
    tri = np.vstack([F2[:, [0, 1, 2]], F2[:, [0, 2, 3]]])
    tri = tri[np.linalg.norm(skin[tri].mean(1) - W, axis=1) < 0.13]
    v0, e1, e2 = skin[tri[:, 0]], skin[tri[:, 1]] - skin[tri[:, 0]], skin[tri[:, 2]] - skin[tri[:, 0]]

    def exit_(o, dr):
        h = np.cross(dr, e2)
        det = np.einsum("ij,ij->i", e1, h)
        det = np.where(np.abs(det) < 1e-14, 1e-14, det)
        q = o - v0
        u = np.einsum("ij,ij->i", q, h) / det
        r = np.cross(q, e1)
        v = r @ dr / det
        t = np.einsum("ij,ij->i", e2, r) / det
        ok = (u > -0.01) & (v > -0.01) & (u + v < 1.01) & (t > 0.008) & (t < 0.075)
        return t[ok].min() if ok.any() else np.nan

    ks = np.linspace(-0.014, 0.080, 16)
    own = []
    for q in ks:
        i = np.argmin(np.abs(s - q))
        o = np.stack([np.interp(q, fine, line[:, j]) for j in range(3)])
        own.append([exit_(o, ring[i, j]) for j in range(0, ROUND, 4)])
    own = np.array(own)
    own = np.where(np.isnan(own), np.nanmedian(own, 1, keepdims=True), own)
    for _ in range(2):
        own = 0.5 * own + 0.25 * (np.roll(own, 1, 1) + np.roll(own, -1, 1))
    own = resize(own, ROUND, 160)[..., 0]
    skin_r = np.stack([np.interp(s, np.linspace(ks[0], ks[-1], 160), own[:, j]) for j in range(ROUND)], 1)
    deg = np.degrees((th + np.pi) % (2 * np.pi) - np.pi)
    tab = S(-38, -36, deg) * S(38, 36, deg)
    on_strap = S(-0.0052, -0.0042, s) * S(0.0194, 0.0184, s)
    outer = np.arange(len(s)) < 27
    rad = skin_r + pr[:, 1:2] + (on_strap * outer)[:, None] * (0.0013 * tab)[None]
    # the opening is not a perfect circle: it stands away more on the outside
    rad = rad + (S(0.030, 0.075, s))[:, None] * (0.0016 * np.cos(th - 0.5) + 0.0009 * np.cos(3 * th + 1))[None]
    cuff = cen[:, None] + ring * rad[..., None]

    # ---- the sleeve goes into the cuff
    z = np.load(out + "/sleeve.npz")
    X, p, own_s = z["v"], z["p"], z["own"]
    t = z["t"]
    q = X - p[:, None]
    al = np.sum(q * t[:, None], -1)
    r = q - al[..., None] * t[:, None]
    rr = np.linalg.norm(r, axis=-1)
    from_wrist = (X - W) @ ef
    room = own_s + 0.0036 + np.maximum(0, from_wrist - 0.0745) * 1.3
    rr2 = np.where(from_wrist < 0.11, np.minimum(rr, room), rr)
    X = p[:, None] + al[..., None] * t[:, None] + r / rr[..., None] * rr2[..., None]

    # ---- pictures: right half, sleeve on top (rows 256..1024), cuff at the bottom (rows 0..256)
    ch, sh, wd = 256, 768, 1024
    col, rough = np.zeros((1024, 2048, 3), np.float32), np.zeros((1024, 2048), np.float32)
    nor, low = np.zeros((1024, 2048, 3), np.float32), np.zeros((1024, 2048), np.float32)
    g = np.load(out + "/glove-maps.npz")
    from surface import spread

    for k, dst in (("col", col), ("rough", rough), ("n", nor), ("low", low)):
        im = g[k].reshape(1024, 1024, -1)
        im, _ = spread(im, g["on"], 6)
        fill = {"col": [0.02, 0.0205, 0.0215], "rough": [0.6], "n": [0, 1, 0], "low": [0]}[k]
        far = np.abs(im).sum(-1) == 0
        im[far] = fill
        dst[:, :1024] = im.reshape(dst[:, :1024].shape)
    # cuff
    arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))]
    vv = arc / arc[-1]
    rows = np.linspace(0, 1, ch)
    P = np.stack([np.stack([np.interp(rows, vv, cuff[:, j, k]) for j in range(ROUND)], 1) for k in range(3)], -1)
    P = resize(P, wd, ch)
    sm = np.interp(rows, vv, s)[:, None]
    hm = np.interp(rows, vv, pr[:, 1])[:, None]
    a_ = np.linspace(0, 2 * np.pi, wd, endpoint=False)[None]
    dg = np.degrees((a_ + np.pi) % (2 * np.pi) - np.pi)
    um = a_ * 0.036  # metres round
    inner = rows[:, None] > vv[27]
    strap = S(-0.0058, -0.0050, sm) * S(0.0200, 0.0192, sm) * ~inner
    tabm = S(-38, -37, dg) * S(38, 37, dg) * strap
    web = 0.00016 * np.sin(um / 0.0016 * 2 * np.pi) * np.sign(np.sin(sm / 0.0024 * 2 * np.pi)) * (1 - tabm)
    neo = noise(np.stack(np.broadcast_arrays(um / 0.0012, sm / 0.0012, 0 * um + 2.0), -1)) * 0.00005
    tabh = 0.0006 * S(-31, -30, dg) * S(31, 30, dg) * S(-0.0025, -0.0015, sm) * S(0.0165, 0.0155, sm)
    waves = 0.0005 * S(0.0009, 0.0003, np.abs(((sm - 0.007) + 0.0022 * np.sin(um / 0.0085 * 2 * np.pi)) % 0.0052 - 0.0026)) * S(-26, -24, dg) * S(26, 24, dg) * S(0.0005, 0.0015, sm) * S(0.0135, 0.0125, sm)
    ribs = 0.0005 * np.cos((sm - 0.024) / 0.0085 * 2 * np.pi) * S(0.024, 0.028, sm) * S(0.066, 0.060, sm) * ~inner
    stitch = -0.0003 * S(0.0004, 0.0001, np.abs(np.abs(sm - 0.007) - 0.0112)) * (np.sin(um / 0.0026 * 2 * np.pi) > -0.3) * strap * (1 - tabm)
    h = strap * web + (1 - strap) * neo * 4 + tabm * (tabh + waves) + ribs + stitch
    n = facing(P, h)
    cm = np.stack([np.interp(rows, vv, cen[:, k]) for k in range(3)], -1)[:, None]
    base = facing(P)
    sg = 1 if np.sum((base * (P - cm))[~np.broadcast_to(inner, base.shape[:2])]) > 0 else -1
    n = facing(P, h * sg) * sg
    c = np.broadcast_to([0.019, 0.020, 0.022], P.shape).copy()
    ro = np.full(P.shape[:2], 0.70)
    mixin = lambda c, m, x: c * (1 - m[..., None]) + m[..., None] * np.array(x)
    c = mixin(c, strap * np.ones_like(ro), [0.026, 0.0275, 0.030])
    c = mixin(c, tabm * np.ones_like(ro), [0.50, 0.060, 0.014])
    ro = ro * (1 - tabm) + 0.42 * tabm
    rim = S(0.0690, 0.0702, sm) * np.ones_like(ro)
    c = mixin(c, rim, [0.50, 0.060, 0.014])
    ro = ro * (1 - rim) + 0.55 * rim
    dark = (inner & (sm < 0.072)) * np.ones_like(ro)
    c = mixin(c, dark, [0.010, 0.010, 0.011])
    y0 = 0
    col[y0 : y0 + ch, 1024:], rough[y0 : y0 + ch, 1024:], nor[y0 : y0 + ch, 1024:] = c, ro, n
    low[y0 : y0 + ch, 1024:] = np.clip(np.where(inner, (0.077 - sm) / 0.012, 0), 0, 0.9)
    # sleeve
    L, R = X.shape[:2]
    along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    vs = along / along[-1]
    rows = np.linspace(0, 1, sh)
    P = np.stack([np.stack([np.interp(rows, vs, X[:, j, k]) for j in range(R)], 1) for k in range(3)], -1)
    P = resize(P, wd, sh)
    pm = np.stack([np.interp(rows, vs, p[:, k]) for k in range(3)], -1)[:, None]
    base = facing(P)
    sg = 1 if np.sum(base * (P - pm)) > 0 else -1
    base = base * sg
    fromw = ((along[-1] + 0.052) - rows * along[-1])[:, None]  # metres of cloth from the wrist
    a_ = np.linspace(0, 2 * np.pi, wd, endpoint=False)[None]
    um = a_ * 0.052
    # fine cloth with a rip-stop grid, a taped seam under the arm, a patch along the outside
    grid = np.maximum(S(0.00032, 0.0001, np.abs(um % 0.0052 - 0.0026)), S(0.0005, 0.0002, np.abs(fromw % 0.0052 - 0.0026)))
    cloth = 0.00007 * grid + 0.00004 * noise(np.stack(np.broadcast_arrays(um / 0.0011, fromw / 0.0015, 0 * um), -1))
    dg = np.degrees((a_ + np.pi) % (2 * np.pi) - np.pi)
    seam = np.abs(np.abs(dg) - 180) / 57.3 * 0.052
    seams = 0.0006 * S(0.0075, 0.0065, seam) - 0.0005 * S(0.0007, 0.0002, np.abs(seam - 0.0055))
    band = S(0.1130, 0.1142, fromw) * S(0.1450, 0.1438, fromw)
    trim = (S(0.1050, 0.1058, fromw) * S(0.1130, 0.1122, fromw) + S(0.1450, 0.1458, fromw) * S(0.1530, 0.1522, fromw))
    edge = np.abs(np.abs(fromw - 0.129) - 0.0148)
    sew = -0.0004 * S(0.0008, 0.0003, edge) * (np.sin(um / 0.0030 * 2 * np.pi) > -0.2)
    glass = noise(np.stack(np.broadcast_arrays(um / 0.0009, fromw / 0.0009, 0 * um + 5), -1))
    h = cloth * (1 - band) + seams + 0.0005 * band + 0.0004 * trim + sew
    n = facing(P, h * sg) * sg
    c = np.broadcast_to([0.0125, 0.0190, 0.0330], P.shape).copy() * (1 + 0.10 * noise(np.stack(np.broadcast_arrays(um / 0.03, fromw / 0.03, 0 * um + 8), -1))[..., None] + 0.12 * grid[..., None])
    ro = np.full(P.shape[:2], 0.52) + 0.06 * noise(np.stack(np.broadcast_arrays(um / 0.02, fromw / 0.02, 0 * um + 3), -1))
    c = mixin(c, band * np.ones_like(ro), [0.33, 0.34, 0.35]) * (1 + 0.12 * (band * glass)[..., None])
    c = mixin(c, trim * np.ones_like(ro), [0.50, 0.060, 0.014])
    ro = ro * (1 - band) + 0.38 * band
    grime = S(0.2, 0.9, noise(np.stack(np.broadcast_arrays(um / 0.012, fromw / 0.05, 0 * um + 11), -1)))
    c = c * (1 - 0.25 * grime[..., None])
    # hollows of the folds: how far the cloth lies under its own average
    rad_ = np.linalg.norm(P - pm, axis=-1)
    small = resize(rad_[::8, ::8, None], 128, 96)[..., 0]
    k = np.exp(-0.5 * (np.arange(-9, 10) / 3.6) ** 2)
    k /= k.sum()
    b1 = np.apply_along_axis(lambda m: np.convolve(np.pad(m, 9, "edge"), k, "valid"), 0, small)
    b1 = np.apply_along_axis(lambda m: np.convolve(np.pad(m, 9, "wrap"), k, "valid"), 1, b1)
    b1 = resize(b1[..., None], wd, sh)[..., 0]
    lo = np.clip((b1 - rad_) / 0.0075 + 0.05, 0, 0.85)
    col[ch:, 1024:], rough[ch:, 1024:], nor[ch:, 1024:], low[ch:, 1024:] = c, ro, n, lo
    save = lambda x, name, q: Image.fromarray((np.clip(x[::-1], 0, 1) * 255 + 0.5).astype(np.uint8)).save(f"{out}/{name}.webp", quality=q, method=6)
    save(np.sqrt(np.clip(col, 0, 1)), "arm-c", 86)
    save(unit(nor) * 0.5 + 0.5, "arm-n", 90)
    save(np.stack([rough, low, np.zeros_like(low)], -1), "arm-m", 84)

    # ---- the mesh
    gl = np.load(out + "/glove.npz")
    w = gl["w"]
    ix = {n: i for i, n in enumerate(names)}
    onfore = w[:, ix["fore"]] + w[:, ix["upper"]]
    parts = []
    tri = lambda q: np.vstack([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    sq = lambda x: x * np.array([0.5, 1.0])
    place = lambda P_: 1 + np.clip(1 - ((P_ - W) @ ef) / np.linalg.norm(E - W), 0, 1)  # 1 at the elbow, 2 at the wrist
    hand = lambda P_: S(0.046, -0.012, (P_ - W) @ ef)
    chain = lambda P_: place(P_) * (1 - hand(P_)) + 3 * hand(P_)
    c0 = np.maximum(chain(gl["v"]), 3 - onfore * 0.3)
    parts.append((gl["v"], gl["v1"], gl["n"], tri(gl["F"]), sq(gl["uv"]), c0))
    cn = unit(normals(cuff.reshape(-1, 3), quads(len(s), ROUND)))
    M = len(s)
    wrapcol = lambda a: np.concatenate([a, a[:, :1]], 1)
    cq = quads(M, ROUND + 1, closed=False)
    cnn = cn.reshape(M, ROUND, 3)
    cnn = cnn if np.sum(cnn[:20] * (cuff - cen[:, None])[:20]) > 0 else -cnn
    uv = np.stack(np.meshgrid(np.arange(ROUND + 1) / ROUND, vv), -1)
    uv = np.stack([0.5 + 0.5 * uv[..., 0], (0.5 + uv[..., 1] * (ch - 1)) / 1024], -1)
    cp = wrapcol(cuff).reshape(-1, 3)
    parts.append((cp, cp, wrapcol(cnn).reshape(-1, 3), tri(cq), uv.reshape(-1, 2), chain(cp)))
    sn = normals(X.reshape(-1, 3), quads(L, R)).reshape(L, R, 3)
    sn = sn if np.sum(sn * (X - p[:, None])) > 0 else -sn
    uv = np.stack(np.meshgrid(np.arange(R + 1) / R, vs), -1)
    uv = np.stack([0.5 + 0.5 * uv[..., 0], (ch + 0.5 + uv[..., 1] * (sh - 1)) / 1024], -1)
    sp = wrapcol(X).reshape(-1, 3)
    # the elbow: how far each ring has passed from the upper arm to the forearm
    past = np.interp(along, [np.interp(0, [0, 1], [0, along[-1]]), along[-1]], [0, along[-1]])
    el = along[np.argmin(np.linalg.norm(p - E, axis=1))]
    turn_ = S(-0.055, 0.055, past - el)[:, None] * np.ones((1, R + 1))
    chs = np.minimum(chain(sp).reshape(L, R + 1), 2.0)
    chs = turn_ * np.where(past[:, None] - el > 0.055, chs, np.maximum(1.0, np.where(turn_ >= 1, chs, 1.0)))
    parts.append((sp, sp, wrapcol(sn).reshape(-1, 3), tri(quads(L, R + 1, closed=False)), uv.reshape(-1, 2), chs.ravel()))
    o, V, V1, N, F, UV, C, K = 0, [], [], [], [], [], [], []
    for i, (v, v1, n, f, u, c) in enumerate(parts):
        fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
        flip = np.sum(fn * n[f[:, 0]]) < 0
        V.append(v), V1.append(v1), N.append(n), UV.append(u), C.append(c), K.append(np.full(len(v), i))
        F.append((f[:, ::-1] if flip else f) + o)
        o += len(v)
    V, V1, N, F, UV, C, K = (np.concatenate(x) for x in (V, V1, N, F, UV, C, K))
    joints = np.array([Sh, E, W, 0.5 * (to["f3a"] + to["f4a"])])
    np.savez(out + "/arm.npz", v=V.astype(np.float32), v1=V1.astype(np.float32), n=N.astype(np.float32), f=F.astype(np.int32), uv=UV.astype(np.float32), chain=C.astype(np.float32), part=K, joints=joints)
    print("arm", len(V), "points", len(F), "triangles; shoulder, elbow, wrist, knuckles", joints.round(4).tolist())


def quads(rows, cols, closed=True):
    i, j = np.meshgrid(np.arange(rows - 1), np.arange(cols if closed else cols - 1), indexing="ij")
    k, k1 = (i * cols + j).ravel(), (i * cols + (j + 1) % cols).ravel()
    return np.stack([k, k1, k1 + cols, k + cols], 1)


if __name__ == "__main__":
    main(sys.argv[1])
