"""Handlebars, levers, sonar screen, lamps and cables of the rescue ski.   python bars.py OUT_DIR

What each part is made of: 0 grained plastic, 1 grip rubber, 2 brushed metal, 3 glossy black, 4 red cord and buttons,
5 white print, 6 soft pad, 7 the sonar screen, 8 lamp glass, 9 printed label.
"""
import sys

import numpy as np

from shapes import Kit, spline, unit

BAR = [(0, 0.975, 0.072), (0.05, 0.975, 0.072), (0.11, 1.000, 0.066), (0.17, 1.040, 0.046), (0.23, 1.058, 0.025), (0.30, 1.060, 0.010), (0.45, 1.0525, -0.033)]
GRIP0, GRIP1 = np.array([0.30, 1.060, 0.010]), np.array([0.436, 1.0532, -0.029])
ALONG = unit(GRIP1 - GRIP0)
HINGE = np.array([0, 0.985, 0.070]), unit(np.array([0, 0.902, -0.431]))  # what the bars turn about
FACE = unit(np.array([0, 0.55, -0.835]))  # the way the sonar looks
SCREEN = np.array([0, 0.938, 0.352])


PIVOT = np.array([0.262, 1.0585, 0.0165])  # left switch housing, the lever hangs in front of it
SWING = 0.20  # radians from free to pulled


def lever(s=1):
    """The line of the finger lever and the bolt it turns about."""
    al = ALONG * [s, 1, 1]
    T = frame(al)
    ahead = T[2] * (1 if T[2][2] > 0 else -1)
    piv = PIVOT * [s, 1, 1] + ahead * 0.030 - T[1] * 0.004
    path = [(0, 0), (0.016, 0.0135), (0.040, 0.0235), (0.064, 0.0235), (0.080, 0.0215), (0.092, 0.0255)]
    return piv, T[1], [piv + al * a + ahead * b - T[1] * 0.003 * (a / 0.09) ** 2 for a, b in path], al, ahead


def touch(pull):
    """The spot on the left lever where the first finger lies."""
    piv, up, path, al, ahead = lever()
    p = 0.5 * (path[2] + path[3]) + 0.35 * (path[3] - path[2]) - piv
    a = -SWING * pull
    x, z, y = p @ al, p @ ahead, p @ up
    return piv + al * (x * np.cos(a) - z * np.sin(a)) + ahead * (x * np.sin(a) + z * np.cos(a)) + up * y


def frame(x, up=(0, 1, 0)):
    x = unit(np.asarray(x, float))
    z = unit(np.cross(x, up))
    return np.array([x, np.cross(z, x), z])


def build():
    k = Kit()
    flip = lambda p, s: np.asarray(p, float) * [s, 1, 1]
    k.tube([flip(p, -1) for p in BAR[:0:-1]] + BAR, 0.0112, 2, sides=20, n=90, tag=1)
    # clamp, bolts and the pad over the middle
    lean = np.array([[1, 0, 0], [0, 0.93, -0.367], [0, 0.367, 0.93]])
    k.box((0, 0.957, 0.076), (0.047, 0.019, 0.026), 0.006, 2, lean, tag=1)
    puff = lambda p: p * np.stack([1 - 1.4 * np.maximum(p[:, 1], 0) - 0.5 * np.abs(p[:, 2]), 1 + 0.10 * np.cos(p[:, 0] * 22), 1 - 0.0 * p[:, 0]], 1) + np.stack([0 * p[:, 0], -1.4 * p[:, 0] ** 2, 0.7 * p[:, 0] ** 2], 1)
    k.box((0, 0.994, 0.062), (0.082, 0.027, 0.043), 0.021, 6, lean, tag=1, seg=7, fill=10, bend=puff)
    k.box((0, 1.0195, 0.0530), (0.046, 0.0035, 0.0215), 0.0033, 0, lean, tag=1, seg=3, fill=8, bend=lambda p: p + np.stack([0 * p[:, 0], -1.4 * p[:, 0] ** 2, 0.7 * p[:, 0] ** 2], 1))
    for i in range(12):  # the name on the pad follows its curve
        x0, x1 = -0.041 + i * 0.082 / 12, -0.041 + (i + 1) * 0.082 / 12
        P = []
        for y in (-0.0165, 0.0165):
            P.append([np.array([0, 1.0195, 0.0530]) + np.array([x, 0.0040 - 1.4 * x * x, y + 0.7 * x * x]) @ lean for x in (x0, x1)])
        a, b, c, d = P[0][0], P[0][1], P[1][1], P[1][0]
        u0, u1 = 1 - i / 12, 1 - (i + 1) / 12
        k.add([a, b, c, d], [[0, 3, 2, 1]], 9, n=[lean[1]] * 4, uv=[(u0, 0.5), (u1, 0.5), (u1, 1), (u0, 1)], tag=1)
    # rubber boot round the column
    ax = HINGE[1]
    rib = [(s, 0.050 - 0.010 * s / 0.17 + 0.0045 * np.cos(s * 230)) for s in np.linspace(0, 0.165, 70)]
    k.turned(HINGE[0] - ax * 0.205, ax, rib, 0, sides=36, tag=1)
    for s in (1, -1):
        g0, g1, al = flip(GRIP0, s), flip(GRIP1, s), flip(ALONG, s)
        T = frame(al)
        # grip: flange, ribbed sleeve, end cap
        L = np.linalg.norm(g1 - g0)
        prof = [(-0.004, 0.0112), (-0.004, 0.0215), (-0.002, 0.0232), (0.001, 0.0232), (0.003, 0.0215), (0.005, 0.0172)]
        for q in np.linspace(0.008, L - 0.006, 118):
            prof.append((q, 0.0164 + 0.0007 * (np.cos(q * 2 * np.pi / 0.0058) > -0.2) + 0.0010 * np.sin(q / L * np.pi)))
        prof += [(L - 0.003, 0.0172), (L, 0.0188), (L + 0.004, 0.0192), (L + 0.007, 0.0178), (L + 0.009, 0.013), (L + 0.0095, 0.0)]
        k.turned(g0, al, prof, 1, sides=40, tag=1, wobble=lambda q, a: 1 + 0.018 * (np.cos(a * 14) > 0.1) * (q > 0.006) * (q < L - 0.004))
        k.turned(g1 + al * 0.0088, al, [(0, 0.0095), (0.0012, 0.0090), (0.0016, 0.006), (0.0016, 0)], 2, sides=20, tag=1)
        # switch housing: two shells with a seam, screws, buttons
        c = flip(PIVOT, s)
        up = T[1]
        k.box(c + up * 0.0125, (0.0235, 0.0118, 0.0245), 0.007, 0, T, tag=1, seg=4)
        k.box(c - up * 0.0128, (0.0230, 0.0122, 0.0240), 0.007, 0, T, tag=1, seg=4)
        k.box(c, (0.0215, 0.004, 0.0225), 0.002, 3, T, tag=1, seg=2)
        back = T[2] * (1 if T[2][2] < 0 else -1)  # toward the rider
        spots = [((0.009, 0.0135), 4 if s < 0 else 3, 0.0068), ((-0.010, 0.0135), 3, 0.0052), ((-0.0005, -0.0125), 3, 0.0050)]
        for (u, v), mt, r in spots:
            p = c + al * u + up * v + back * 0.0236
            k.turned(p - back * 0.002, back, [(0, r + 0.0018), (0.0022, r + 0.0016), (0.0026, r + 0.0006), (0.0016, r + 0.0004), (0.0016, r), (0.0052, r * 0.97), (0.0062, r * 0.85), (0.0064, 0)], mt, sides=24, tag=1)
            k.quad(p + back * 0.00452, al * (1 if back @ np.cross(al, up) > 0 else -1), up, r * 1.0, r * 1.0, 9, tag=1, uv=((0, 0), (0.25, 0.25)) if r > 0.006 else ((0.25, 0), (0.5, 0.25)))
        for u in (-0.016, 0.016):
            k.turned(c + al * u + up * 0.0235, up, [(0, 0.0036), (0.0010, 0.0033), (0.0010, 0.0016), (0.0002, 0.0014), (0.0002, 0)], 2, sides=14, tag=1)
        # lever: a flat blade that bends round in front of the first finger. Tag 2 is the throttle, 3 the brake.
        ahead = -back
        piv, _, path, _, _ = lever(s)
        own = 2 if s < 0 else 3
        k.box(piv - ahead * 0.004, (0.011, 0.0085, 0.013), 0.004, 0, T, tag=1, seg=3)
        k.turned(piv + up * 0.0095, up, [(-0.019, 0), (-0.019, 0.0062), (0, 0.0062), (0.0012, 0.0052), (0.0012, 0)], 2, sides=20, tag=1)
        k.tube(path, [0.0050, 0.0058, 0.0062, 0.0060, 0.0058, 0.0070], 2, sides=18, n=34, flat=1.75, tag=own, up=T[2])
        # cables from the housing, round the front and into the boot
        for d, (r, mt) in enumerate(((0.0040, 3), (0.0030, 0))):
            q0 = c - up * (0.020 - 0.006 * d) + ahead * (0.012 + 0.008 * d)
            k.tube([q0, q0 - al * 0.035 - up * 0.016 + ahead * 0.018, flip((0.150 - 0.02 * d, 0.990 - 0.012 * d, 0.108 + 0.01 * d), s), flip((0.080, 0.930 - 0.01 * d, 0.140), s), flip((0.038, 0.868, 0.150), s)], r, mt, sides=9, n=40, tag=1)
            k.turned(q0 + up * 0.004, -up, [(0, r * 1.7), (0.012, r * 1.6), (0.015, r)], 3, sides=14, tag=1)
    # the cord that stops the engine if you fall: clipped to the left housing, coiled, tied to the wrist
    a0, a1 = np.array([0.272, 1.028, -0.010]), np.array([0.392, 1.018, -0.108])
    mid = spline([a0, a0 + [0.006, -0.034, -0.026], (a0 + a1) / 2 + [0, -0.052, -0.006], a1 + [-0.018, -0.022, 0.014], a1], 260)
    from shapes import frames
    _, A, B = frames(mid)
    s = np.linspace(0, 1, 260)
    w = np.clip(np.minimum(s, 1 - s) / 0.10, 0, 1)[:, None] * 0.0052
    ph = (s * 2 * np.pi * 17)[:, None]
    k.tube(mid + w * (A * np.cos(ph) + B * np.sin(ph)), 0.0016, 4, sides=7, n=260, tag=1, smooth=False)
    k.box(a0 + [0, 0.008, 0.004], (0.008, 0.011, 0.007), 0.003, 4, tag=1, seg=3)

    # ---- the sonar: case, bezel, screen, buttons and a sunshade
    R = np.array([[-1, 0, 0], np.cross(FACE, (-1, 0, 0)), FACE])  # right as you read it, up, toward you
    up = R[1]
    c = SCREEN - FACE * 0.0175
    k.box(c, (0.128, 0.0800, 0.0165), 0.012, 0, R, seg=5)
    k.box(c + FACE * 0.0120, (0.119, 0.0715, 0.0062), 0.0055, 3, R, seg=4)
    k.quad(SCREEN + FACE * 0.0012 + up * 0.005, R[0], up, 0.212, 0.117, 7)
    for i in range(5):
        k.box(SCREEN + R[0] * (-0.052 + 0.026 * i) - up * 0.0610 + FACE * 0.0004, (0.0085, 0.0032, 0.0022), 0.0016, 0, R, seg=3)
    for x in (-1, 1):
        for y in (-1, 1):
            k.turned(c + R[0] * x * 0.119 + up * y * 0.071 + FACE * 0.0160, FACE, [(0, 0.0042), (0.0010, 0.0038), (0.0010, 0.0019), (-0.0004, 0.0017), (-0.0004, 0)], 2, sides=14)
    # the shade runs up one side, over the top and down the other
    n = 60
    path, out = [], []
    for t in np.linspace(-1, 1, n):
        a = np.clip((abs(t) - 0.42) / 0.16, 0, 1) * np.pi / 2
        x = np.sign(t) * (np.minimum(abs(t) / 0.42, 1) * 0.108 + 0.026 * np.sin(a))
        y = 0.0600 + 0.026 * np.cos(a) - np.maximum(abs(t) - 0.58, 0) / 0.42 * 0.105
        path.append((x, y))
        out.append((np.sign(t) * np.sin(a), np.cos(a)))
    path, out = np.array(path), np.array(out)
    deep = 0.062 * (1 - 0.88 * np.clip((np.abs(np.linspace(-1, 1, n)) - 0.40) / 0.60, 0, 1) ** 0.8)
    rows = []
    for g, off in ((-0.03, 0.0), (0.2, 0.0), (0.6, 0.0), (0.97, 0.0), (1.0, 0.0008), (1.0, 0.0024), (0.97, 0.0032), (0.6, 0.0032), (0.2, 0.0032), (-0.03, 0.0032)):
        q = path + out * off
        rows.append(c + q[:, :1] * R[0] + q[:, 1:] * up + (0.006 + g * deep)[:, None] * FACE)
    k.grid(np.array(rows), 0)
    # its stand on the hood
    k.box((0, 0.880, 0.420), (0.082, 0.052, 0.055), 0.022, 0, np.array([[1, 0, 0], [0, 0.86, 0.51], [0, -0.51, 0.86]]), seg=5, fill=4, bend=lambda p: p * np.stack([1.15 - 3.0 * p[:, 1], np.ones(len(p)), np.ones(len(p))], 1))

    # ---- two work lamps on the hood
    for s in (1, -1):
        c, ax = np.array([s * 0.205, 0.905, 0.560]), unit(np.array([0, -0.045, 1.0]))
        fins = [(-0.030, 0), (-0.030, 0.012), (-0.028, 0.018)]
        for i in range(6):
            z = -0.026 + i * 0.006
            fins += [(z, 0.0195), (z + 0.0005, 0.0262), (z + 0.0028, 0.0262), (z + 0.0033, 0.0195)]
        k.turned(c, ax, fins + [(0.012, 0.0265), (0.014, 0.0315), (0.017, 0.0325), (0.031, 0.0325), (0.033, 0.0312), (0.033, 0.0285), (0.029, 0.0275)], 0, sides=36)
        k.turned(c + ax * 0.0285, ax, [(0, 0.028), (0.0008, 0.015), (0.0010, 0)], 8, sides=28)
        k.box(c + [0, -0.043, 0.004], (0.013, 0.014, 0.015), 0.004, 0, seg=3)
        for x in (-1, 1):
            k.box(c + [x * 0.0345, -0.012, 0.012], (0.0022, 0.026, 0.0075), 0.0018, 2, seg=2)
            k.turned(c + [x * 0.0365, 0, 0.012], (x, 0, 0), [(0, 0.0065), (0.003, 0.0060), (0.003, 0.003), (0.0015, 0.0028), (0.0015, 0)], 2, sides=16)
        k.box(c + [0, -0.0375, 0.012], (0.0365, 0.0020, 0.0085), 0.0018, 2, seg=2)
        k.tube([c - ax * 0.030, c - ax * 0.052 + [0, -0.012, 0], c + [-s * 0.03, -0.045, -0.075], c + [-s * 0.08, -0.050, -0.110]], 0.0033, 3, sides=9, n=24)
    # tow eye on the nose
    k.tube([(0.022, 0.640, 1.630), (0.022, 0.672, 1.632), (0.012, 0.686, 1.633), (-0.012, 0.686, 1.633), (-0.022, 0.672, 1.632), (-0.022, 0.640, 1.630)], 0.0050, 2, sides=12, n=40)
    return k.done()


if __name__ == "__main__":
    d = build()
    np.savez(sys.argv[1] + "/bars.npz", **d)
    print("bars", len(d["v"]), "points", len(d["f"]), "triangles")
