"""Closes the left hand round the grip and bends the arm to suit.   python grip.py OUT_DIR   (needs arm-rest.npz from weights.py)

Axes as in the game: x left, y up, z ahead, metres. Writes arm-pose.npz: the skin with the lever free (v) and pulled (v1).
"""
import sys

import numpy as np

from bars import ALONG, GRIP0, GRIP1, touch
from shapes import unit

A = ALONG  # along the grip, away from the middle
U = unit(np.array([0, 1.0, 0]) - A * A[1])
D = np.cross(U, A) * -1 if np.cross(U, A)[2] < 0 else np.cross(U, A)  # ahead
MID = GRIP0 + A * 0.062
R_GRIP, GLOVE = 0.0166, 0.0016
LEVER0, LEVER1 = (np.array([(p - MID) @ D, (p - MID) @ U]) for p in (touch(0.0), touch(1.0)))  # where the first finger meets the lever


def quat(R):
    """Turning matrices to quaternions."""
    m = np.asarray(R)
    w = np.sqrt(np.maximum(0, 1 + m[..., 0, 0] + m[..., 1, 1] + m[..., 2, 2])) / 2
    x = np.sqrt(np.maximum(0, 1 + m[..., 0, 0] - m[..., 1, 1] - m[..., 2, 2])) / 2 * np.sign(m[..., 2, 1] - m[..., 1, 2] + 1e-12)
    y = np.sqrt(np.maximum(0, 1 - m[..., 0, 0] + m[..., 1, 1] - m[..., 2, 2])) / 2 * np.sign(m[..., 0, 2] - m[..., 2, 0] + 1e-12)
    z = np.sqrt(np.maximum(0, 1 - m[..., 0, 0] - m[..., 1, 1] + m[..., 2, 2])) / 2 * np.sign(m[..., 1, 0] - m[..., 0, 1] + 1e-12)
    return unit(np.stack([w, x, y, z], -1))


def qmul(a, b):
    aw, ax, ay, az = np.moveaxis(a, -1, 0)
    bw, bx, by, bz = np.moveaxis(b, -1, 0)
    return np.stack([aw * bw - ax * bx - ay * by - az * bz, aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw], -1)


def skin(P, w, R, t0, t1):
    """Dual quaternion skinning: bends keep their thickness. Bone k turns by R[k] about t0[k] and moves to t1[k]."""
    q = quat(R)
    t = t1 - np.einsum("kij,kj->ki", R, t0)
    d = 0.5 * qmul(np.concatenate([np.zeros((len(t), 1)), t], 1), q)
    ref = q[np.argmax(w.sum(0))]
    s = np.where(np.einsum("ki,i->k", q, ref) < 0, -1.0, 1.0)
    top = np.argmax(w, 1)
    sg = np.where(np.einsum("vi,ki->vk", q[top], q) < 0, -1.0, 1.0)
    Q = np.einsum("vk,vk,ki->vi", w, sg, q)
    E = np.einsum("vk,vk,ki->vi", w, sg, d)
    n = np.linalg.norm(Q, axis=1, keepdims=True)
    Q, E = Q / n, E / n
    conj = Q * [1, -1, -1, -1]
    p = np.concatenate([np.zeros((len(P), 1)), P], 1)
    return (qmul(qmul(Q, p), conj) + 2 * qmul(E, conj))[:, 1:]


def basis(e, n):
    """Columns: along the bone, toward the back of the hand, and across."""
    e = unit(e)
    n = unit(n - e * (n @ e))
    return np.stack([e, n, np.cross(e, n)], 1)


def turn(axis, a):
    x, y, z = unit(np.asarray(axis, float))
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def wrap(p, L, R, c=(0.0, 0.0), sign=1, first=None):
    """Bones of length L laid round a circle, each one touching it. Works in the plane across the grip."""
    p, c, out = np.array(p, float), np.array(c, float), []
    for i, l in enumerate(L):
        r = c - p
        dist = np.linalg.norm(r)
        a = np.arcsin(min(1.0, (R[i] if np.ndim(R) else R) / dist)) * sign
        u = r / dist
        e = np.array([u[0] * np.cos(a) - u[1] * np.sin(a), u[0] * np.sin(a) + u[1] * np.cos(a)])
        if first is not None and i == 0:
            e = unit(np.array([np.cos(first), np.sin(first)]))
        out.append(e)
        p = p + e * l
    return out


def solve(d, pull=0.0):
    names = [str(n) for n in d["names"]]
    H0, T0 = dict(zip(names, d["heads"])), dict(zip(names, d["tails"]))
    # ---- the hand as it rests: across from first to little finger, ahead to the knuckles, up out of its back
    k2, k3, k5, wr = H0["f2a"], H0["f3a"], H0["f5a"], H0["hand"]
    fw = unit(0.5 * (k3 + H0["f4a"]) - wr)
    ac = k5 - k2
    ac = unit(ac - fw * (ac @ fw))
    up = np.cross(fw, ac)
    up = up if up @ np.array([0.82, 0.56, 0.1]) > 0 else -up
    rest = np.stack([ac, up, fw], 1)
    # ---- and on the grip: turned a little toward the forearm, knuckles above the bar
    lay, dive = np.radians(-11), np.radians(-7)
    ahead = turn(U, 0) @ D
    a1 = unit(A * np.cos(lay) - D * np.sin(lay))
    f1 = unit(D * np.cos(lay) + A * np.sin(lay))
    side = 1 if np.cross(f1, a1) @ U > 0 else -1
    lay_fix = np.stack([a1, U, f1], 1)
    T = turn(a1, -dive * side) @ lay_fix
    T = T if (T[:, 2] @ U) < 0 else turn(a1, dive * side) @ lay_fix
    R = T @ rest.T
    k34 = 0.5 * (k3 + H0["f4a"])
    aim = MID - D * 0.0065 + U * 0.0355 + A * 0.001
    place = lambda p: aim + R @ (p - k34)
    Rm = {n: R for n in names}
    to = {n: place(H0[n]) for n in names}
    # the palm cups: the outer two rays drop toward the bar
    for k, deg in ((2, -1), (3, 0), (4, 2), (5, 5)):
        n = f"palm{k}"
        Q = turn(T[:, 0], np.radians(deg) * (1 if (turn(T[:, 0], 0.1) @ T[:, 2]) @ U < T[:, 2] @ U else -1))
        Rm[n] = Q @ R
        to[n] = to["hand"] + Q @ (place(H0[n]) - to["hand"])
        to[f"f{k}a"] = to["hand"] + Q @ (place(H0[f"f{k}a"]) - to["hand"])
    flat = lambda p: np.array([(p - MID) @ D, (p - MID) @ U])
    info = {}
    for k in range(2, 6):
        n = [f"f{k}{c}" for c in "abc"]
        L = [np.linalg.norm(T0[x] - H0[x]) for x in n]
        p = to[n[0]]
        thick = {2: 0.0094, 3: 0.0097, 4: 0.0092, 5: 0.0082}[k] * np.array([1.0, 0.90, 0.72]) + GLOVE
        if k == 2:  # the first finger lies over the lever
            c = LEVER0 + (LEVER1 - LEVER0) * pull
            es = wrap(flat(p), L, 0.0062 + thick, c)
        else:
            es = wrap(flat(p), L, R_GRIP + thick)
        e0 = [unit(T0[x] - H0[x]) for x in n]
        lean = {2: -0.10, 3: 0.02, 4: 0.03, 5: 0.05}[k]  # fingers close in on each other a little
        for i, x in enumerate(n):
            e = unit(es[i][0] * D + es[i][1] * U - A * lean * (1 if i == 0 else 0.3))
            nn = -es[i][1] * D + es[i][0] * U  # away from the bar
            Rm[x] = basis(e, nn) @ basis(e0[i], up).T
            to[x] = p
            p = p + e * L[i]
        info[k] = [np.degrees(np.arctan2(e[1], e[0])).round() for e in es]
    # ---- thumb: under the bar from behind, its tip up in front, next to the switches
    n = ["f1a", "f1b", "f1c"]
    L = [np.linalg.norm(T0[x] - H0[x]) for x in n]
    p = to["f1a"]
    goal = [MID - A * 0.049 - D * 0.0225 - U * 0.0125, MID - A * 0.057 - D * 0.0015 - U * 0.0305, MID - A * 0.054 + D * 0.0235 - U * 0.0215]
    e0 = [unit(T0[x] - H0[x]) for x in n]
    # the nail of the thumb looks across the palm at rest
    na = unit(np.cross(e0[1], up))
    na = na if na @ -ac > 0 else -na
    n0 = unit(0.80 * na + 0.60 * up)
    q = p
    for i, x in enumerate(n):
        e = unit(goal[i] - q)
        mid = q + e * L[i] / 2
        out = (mid - MID) - A * ((mid - MID) @ A)
        nn = unit(out) if i else unit(0.45 * unit(out) - 0.65 * A + 0.35 * U)
        Rm[x] = basis(e, nn) @ basis(e0[i], n0).T
        to[x] = q
        q = q + e * L[i]
    # ---- arm: shoulder and wrist are known, the elbow hangs down and out
    S, W = np.array([0.215, 1.185, -0.425]), to["hand"]
    la, lb = np.linalg.norm(T0["upper"] - H0["upper"]), np.linalg.norm(T0["fore"] - H0["fore"])
    sw = W - S
    dist = np.linalg.norm(sw)
    x = (la * la - lb * lb + dist * dist) / (2 * dist)
    h = np.sqrt(max(la * la - x * x, 0))
    pole = np.array([0.72, -0.66, -0.20])
    pole = unit(pole - unit(sw) * (pole @ unit(sw)))
    E = S + unit(sw) * x + pole * h
    bend0 = unit(np.cross(T0["upper"] - H0["upper"], T0["fore"] - H0["fore"]))
    bend1 = unit(np.cross(E - S, W - E))
    for nme, a, b in (("upper", S, E), ("fore", E, W)):
        Rm[nme] = basis(b - a, bend1) @ basis(T0[nme] - H0[nme], bend0).T
        to[nme] = a
    # how far the wrist is turned against the elbow: the forearm shares it out along its length
    ef = unit(W - E)
    flatten = lambda v: unit(v - ef * (v @ ef))
    u0, u1 = flatten(Rm["fore"] @ rest[:, 1]), flatten(T[:, 1])
    tw = np.arctan2(np.cross(u0, u1) @ ef, u0 @ u1)
    info["twist"], info["elbow"], info["wrist"] = np.degrees(tw).round(), E.round(3), W.round(3)
    info["reach"] = dist
    return names, Rm, to, info, (S, E, W, tw, ef)


def pose(d, pull=0.0):
    names, Rm, to, info, (S, E, W, tw, ef) = solve(d, pull)
    P, w = d["P"], d["w"]
    H0 = dict(zip(names, d["heads"]))
    T0 = dict(zip(names, d["tails"]))
    # the forearm becomes a row of bones that share the twist
    n = 8
    e0 = T0["fore"] - H0["fore"]
    s = np.clip((P - H0["fore"]) @ e0 / (e0 @ e0), 0, 1) * (n - 1)
    wf = np.maximum(0, 1 - np.abs(s[:, None] - np.arange(n)[None])) * w[:, [names.index("fore")]]
    keep = [i for i, x in enumerate(names) if x != "fore"]
    R = [Rm[names[i]] for i in keep] + [turn(ef, tw * 0.92 * (k / (n - 1)) ** 1.1) @ Rm["fore"] for k in range(n)]
    a = [H0[names[i]] for i in keep] + [H0["fore"] + e0 * k / (n - 1) for k in range(n)]
    b = [to[names[i]] for i in keep] + [E + (W - E) * k / (n - 1) for k in range(n)]
    return skin(P, np.hstack([w[:, keep], wf]), np.array(R), np.array(a), np.array(b)), info


def around(F, n):
    """Who touches whom, as index pairs."""
    e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]])
    e = np.unique(np.sort(e, 1), axis=0)
    e = np.vstack([e, e[:, ::-1]])
    return e, np.bincount(e[:, 0], minlength=n)


def relax(V, e, c, k=1, s=0.5):
    for _ in range(k):
        m = np.stack([np.bincount(e[:, 0], V[e[:, 1], j], len(V)) for j in range(3)], 1) / c[:, None]
        V = V + s * (m - V)
    return V


def normals(V, F):
    t = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    c = np.cross(V[t[:, 1]] - V[t[:, 0]], V[t[:, 2]] - V[t[:, 0]])
    n = np.stack([np.bincount(t.ravel(), np.repeat(c[:, j], 3), len(V)) for j in range(3)], 1)
    return unit(n)


def tangents(V, N, e):
    """One steady direction in the skin at every point, for carrying small bumps along."""
    first = np.zeros(len(V), int)
    first[e[::-1, 0]] = e[::-1, 1]
    t = V[first] - V
    t = unit(t - N * np.sum(t * N, 1, keepdims=True))
    return np.stack([t, N, np.cross(t, N)], 2)


def mush(P0, V, F, k=14):
    """Smooths what the bending crumpled and puts the small shapes of the resting hand back."""
    e, c = around(F, len(P0))
    a, b = relax(P0, e, c, k), relax(V, e, c, k)
    Ba, Bb = tangents(a, normals(a, F), e), tangents(b, normals(b, F), e)
    return b + np.einsum("vij,vj->vi", Bb, np.einsum("vji,vj->vi", Ba, P0 - a))


def clear(V, free=0.0):
    """Nothing may sit inside the bar: push it out, and let what is close flatten against it."""
    q = V - MID
    s = q @ A
    r = q - s[:, None] * A
    d = np.linalg.norm(r, axis=1)
    on = (s > -0.066) & (s < 0.084)
    want = R_GRIP + GLOVE + 0.0004
    push = np.where(on & (d < want), want - d, 0)
    return V + unit(r) * push[:, None]


if __name__ == "__main__":
    out = sys.argv[1]
    d = dict(np.load(out + "/arm-rest.npz"))
    res = []
    for pull in (0.0, 1.0):
        V, info = pose(d, pull)
        V = mush(d["P"], V, d["F"])
        e, c = around(d["F"], len(V))
        for _ in range(3):
            V = clear(V)
        res.append(V)
        print({k: (v if not isinstance(v, np.ndarray) else v.tolist()) for k, v in info.items()})
    np.savez(out + "/arm-pose.npz", v=res[0], v1=res[1], F=d["F"], FU=d["FU"], UV=d["UV"], rest=d["P"], w=d["w"], names=d["names"], heads=d["heads"], tails=d["tails"])
    # a plain view next to the bars
    b = np.load(out + "/bars.npz")
    t = np.vstack([d["F"][:, [0, 1, 2]], d["F"][:, [0, 2, 3]]])
    n = normals(res[0], d["F"])
    np.savez(out + "/view.npz", v=np.vstack([b["v"], res[0]]), f=np.vstack([b["f"], t + len(b["v"])]), n=np.vstack([b["n"], n]), m=np.r_[np.full(len(b["v"]), 1.0), np.zeros(len(n))])
