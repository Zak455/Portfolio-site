"""Grows the river's trees and renders each one to a card.

Every card keeps its colour, and how light falls on it from five sun positions, from the open sky and
from a lamp held by the viewer. The game mixes those, so the trees stay lit correctly through the ride.

  python trees.py OUT_DIR [names...]
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from exr import read_exr

TAU = 2 * math.pi
SUNS = [-30, 0, 30, 60, 90]  # degrees to the left of straight ahead
LIFT = 9                     # how high those suns stand, in degrees


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


class Shape:
    """A pile of triangles and quads with a colour on every corner point."""

    def __init__(self):
        self.v, self.f, self.c, self.n = [], [], [], 0

    def add(self, v, f, c):
        self.v.append(np.asarray(v, np.float32))
        self.f.append(np.asarray(f, np.int64) + self.n)
        c = np.asarray(c, np.float32)
        self.c.append(np.broadcast_to(c, (len(v), 3)) if c.ndim == 1 else c)
        self.n += len(v)

    def tube(self, pts, radii, col, sides=7):
        pts = np.asarray(pts, float)
        radii = np.broadcast_to(radii, len(pts))
        t = unit(np.gradient(pts, axis=0))
        a = unit(np.cross(t, np.where(np.abs(t[:, 2:3]) > 0.9, [[1.0, 0, 0]], [[0, 0, 1.0]])))
        b = np.cross(t, a)
        ang = np.arange(sides) / sides * TAU
        ring = pts[:, None] + radii[:, None, None] * (a[:, None] * np.cos(ang)[None, :, None] + b[:, None] * np.sin(ang)[None, :, None])
        i, j = np.meshgrid(np.arange(len(pts) - 1), np.arange(sides), indexing="ij")
        k = (j + 1) % sides
        self.add(ring.reshape(-1, 3), np.stack([i * sides + j, i * sides + k, (i + 1) * sides + k, (i + 1) * sides + j], -1).reshape(-1, 4), col)

    def blades(self, base, along, face, length, width, col, droop=0.25, fold=0.35):
        """Leaves: each one runs from its base, bends down a little and folds along its middle."""
        n = len(base)
        side = unit(np.cross(along, face))
        up = np.cross(side, along)
        s = np.array([0, 0.3, 0.65, 1.0])
        w = np.array([0.12, 1.0, 0.82, 0.02])
        length, width = np.broadcast_to(length, n), np.broadcast_to(width, n)
        mid = base[:, None] + along[:, None] * (s * length[:, None])[..., None] - np.array([0, 0, 1.0]) * (s ** 2 * length[:, None] * droop)[..., None]
        off = (side[:, None] * 1.0) * (w * width[:, None] * 0.5)[..., None]
        lift = up[:, None] * (w * width[:, None] * 0.5 * fold)[..., None]
        v = np.stack([mid - off + lift, mid, mid + off + lift], 2).reshape(-1, 3)
        q = []
        for r in range(3):
            for c in range(2):
                a = r * 3 + c
                q.append([a, a + 1, a + 4, a + 3])
        f = (np.array(q)[None] + (np.arange(n) * 12)[:, None, None]).reshape(-1, 4)
        self.add(v, f, np.repeat(col, 12, 0))

    def mesh(self, name, mat):
        v, f, c = np.concatenate(self.v), np.concatenate(self.f), np.concatenate(self.c)
        m = bpy.data.meshes.new(name)
        m.vertices.add(len(v)); m.vertices.foreach_set("co", v.ravel())
        m.loops.add(f.size); m.loops.foreach_set("vertex_index", f.ravel().astype(np.int32))
        m.polygons.add(len(f)); m.polygons.foreach_set("loop_start", np.arange(0, f.size, 4, dtype=np.int32))
        m.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
        a = m.color_attributes.new("tint", "FLOAT_COLOR", "POINT")
        a.data.foreach_set("color", np.concatenate([c, np.ones((len(c), 1), np.float32)], 1).ravel())
        m.update(calc_edges=True)
        m.materials.append(mat)
        o = bpy.data.objects.new(name, m)
        bpy.context.scene.collection.objects.link(o)
        return o


def curve(pts, n=16):
    """A smooth line through a few points."""
    pts = np.asarray(pts, float)
    p = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]])
    out = []
    m = len(pts) - 1
    for t in np.linspace(0, m, n):
        i = min(int(t), m - 1); u = t - i; a, b, c, d = p[i:i + 4]
        out.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.array(out)


def leaf_colours(r, n, deep, light, dead=0.02):
    k = r.beta(1.6, 2.2, n)[:, None]
    c = np.array(deep) * (1 - k) + np.array(light) * k
    c *= r.uniform(0.75, 1.25, (n, 1))
    old = r.random(n) < dead
    c[old] = np.array([0.34, 0.25, 0.06]) * r.uniform(0.5, 1.2, (old.sum(), 1))
    return c


def canopy(leaves, wood, r, blobs, stems, clusters, per, size, deep, light, bark, spread=0.34, dead=0.02, floor=None, twigs=0.16):
    """Leaves gathered in tufts over a few rounded masses, each tuft on a branch that leads back to a stem."""
    area = np.array([b[1][0] * b[1][2] + b[1][0] * b[1][1] for b in blobs]); area = area / area.sum()
    for k in r.choice(len(blobs), clusters, p=area):
        c, e = np.array(blobs[k][0], float), np.array(blobs[k][1], float)
        d = unit(r.normal(size=3)); d[2] = abs(d[2]) if r.random() < 0.72 else d[2]
        d = unit(d); q = c + d * e * (r.uniform(0.80, 1.04) + 0.07 * math.sin(5 * d[0] + 7 * d[2] + 9 * k))
        if floor is not None:  # high tide trims every mangrove to the same line
            q[2] = max(q[2], floor + r.normal() * 0.10)
        # tufts deep inside another mass would never be seen
        if any(np.sum(((q - np.array(b[0])) / np.array(b[1])) ** 2) < 0.42 for i, b in enumerate(blobs) if i != k):
            continue
        out = unit(q - c + np.array([0, 0, 0.35 * e[2]]))
        n = int(per * r.uniform(0.6, 1.4))
        dirs = unit(out * 0.75 + r.normal(size=(n, 3)) * 0.62 + np.array([0, 0, 0.15]))
        base = q + r.normal(size=(n, 3)) * spread * np.array([1, 1, 0.62]) * r.uniform(0.7, 1.3)
        face = unit(np.array([0, 0, 1.0]) + r.normal(size=(n, 3)) * 0.55)
        leaves.blades(base, dirs, face, size * r.uniform(0.7, 1.25, n), size * 0.46 * r.uniform(0.8, 1.2, n), leaf_colours(r, n, deep, light, dead))
        if r.random() < twigs:
            s = min(stems, key=lambda s: np.linalg.norm(s - q, axis=1).min()); j = np.argmin(np.linalg.norm(s - q, axis=1) + 0.4 * np.maximum(0, s[:, 2] - q[2] + 0.6)); a = s[j]
            m = (a + q) / 2 + np.array([0, 0, -0.10]) * np.linalg.norm(q - a) + r.normal(size=3) * 0.12
            wood.tube(curve([a, m, q], 9), np.linspace(0.045, 0.012, 9), bark, 5)


def mangrove(seed, wide=1.0, tall=1.0):
    r = np.random.default_rng(seed); leaves, wood = Shape(), Shape()
    bark, wet = np.array([0.115, 0.092, 0.070]), np.array([0.045, 0.038, 0.028])
    stems, tops = [], []
    trunks = [((i - 2) * 1.35 * wide + r.normal() * 0.35, r.uniform(-0.9, 0.9)) for i in range(5)]
    for x, y in trunks:
        h0, top = r.uniform(1.1, 1.9), r.uniform(4.0, 5.6) * tall
        lean = r.normal(size=2) * 0.7
        s = curve([[x, y, h0], [x + 0.25 * lean[0], y + 0.25 * lean[1], h0 + 1.2], [x + 0.6 * lean[0] + r.normal() * 0.3, y + 0.6 * lean[1], (h0 + top) / 2], [x + lean[0], y + lean[1], top]], 22)
        wood.tube(s, np.linspace(0.12, 0.035, 22), bark * r.uniform(0.8, 1.2), 8); stems.append(s); tops.append(s[-1])
        for _ in range(int(r.integers(13, 20))):  # stilt roots, arching out and down into the mud
            a = r.uniform(0, TAU); z0 = h0 + r.uniform(-0.25, 1.6) * r.random(); R = r.uniform(0.35, 1.9) * (0.6 + 0.5 * z0 / 2.4)
            p0 = np.array([x, y, z0]); o = np.array([math.cos(a), math.sin(a) * 0.8, 0])
            c = curve([p0, p0 + o * R * 0.5 + [0, 0, r.uniform(-0.18, 0.12) * z0], p0 * [1, 1, 0] + o * R * r.uniform(0.82, 1.0) + [r.normal() * 0.05, 0, z0 * r.uniform(0.40, 0.6)], p0 * [1, 1, 0] + o * R * r.uniform(0.95, 1.12) + [r.normal() * 0.10, 0, -0.9]], 16)
            k = np.clip((c[:, 2:3] - 0.35) / 0.5, 0, 1); rad = r.uniform(0.018, 0.050)
            wood.tube(c, np.linspace(rad * 1.25, rad * 0.8, 16), np.repeat(wet * (1 - k) + bark * k * 1.15, 6, 0), 6)
            if r.random() < 0.55:
                j = int(r.integers(8, 12)); b = r.uniform(-0.9, 0.9); q = c[j]; o2 = np.array([math.cos(a + b), math.sin(a + b) * 0.8, 0])
                wood.tube(curve([q, q + o2 * 0.28 + [0, 0, -0.25], q * [1, 1, 0] + o2 * 0.5 + [0, 0, -0.9]], 9), np.linspace(rad * 0.8, rad * 0.6, 9), wet, 5)
    blobs, w = [], 3.9 * wide
    for i in range(15):
        x = -w + 2 * w * (i + 0.5) / 15 + r.normal() * 0.35; crown = (2.9 + 3.6 * math.cos(x / w * 1.25) ** 0.8) * tall
        for z in (crown * 0.42, crown * 0.74):
            blobs.append(([x + r.normal() * 0.35, r.uniform(-1.2, 1.2), z + 0.75 + r.normal() * 0.25], [r.uniform(0.95, 1.5), r.uniform(0.9, 1.3), r.uniform(0.75, 1.2)]))
    canopy(leaves, wood, r, blobs, stems, 1500, 46, 0.170, (0.018, 0.040, 0.010), (0.072, 0.120, 0.022), bark, 0.27, floor=1.75)
    return leaves, wood


def broadleaf(seed):
    r = np.random.default_rng(seed); leaves, wood = Shape(), Shape(); bark = np.array([0.10, 0.082, 0.062]); stems = []
    main = curve([[0, 0, -0.3], [r.normal() * 0.2, 0, 2.4], [r.normal() * 0.6, r.normal() * 0.3, 5.5], [r.normal() * 0.9, 0, 9.0]], 24); wood.tube(main, np.linspace(0.34, 0.08, 24), bark, 10); stems.append(main); blobs = []
    for i in range(11):
        a = i * 2.4 + r.normal() * 0.3; h = 3.8 + 5.6 * (i / 10) ** 0.8; R = (4.3 - 0.27 * i) * r.uniform(0.75, 1.1); j = main[min(23, 6 + int(i * 1.2))]
        e = np.array([math.cos(a) * R, math.sin(a) * R * 0.8, h]); s = curve([j, (j + e) / 2 + [0, 0, -0.35], e], 14); wood.tube(s, np.linspace(0.13, 0.04, 14), bark, 7); stems.append(s)
        blobs.append((e + [0, 0, 0.35], [r.uniform(1.7, 2.4), r.uniform(1.6, 2.1), r.uniform(1.25, 1.8)]))
    for i in range(9):
        a = i * 2.4; blobs.append(([math.cos(a) * 2.6, math.sin(a) * 2.0, 5.2 + 0.5 * i], [1.9, 1.7, 1.4]))
    canopy(leaves, wood, r, blobs, stems, 1700, 50, 0.21, (0.016, 0.034, 0.009), (0.060, 0.100, 0.020), bark, 0.42, 0.012)
    return leaves, wood


def thicket(seed):
    """Low growth for the edge of the bank: young mangroves, spikes of root, reeds."""
    r = np.random.default_rng(seed); leaves, wood = Shape(), Shape(); bark = np.array([0.10, 0.08, 0.06]); stems, blobs = [], []
    for x in np.linspace(-4.2, 4.2, 9):
        x += r.normal() * 0.3; y = r.uniform(-0.7, 0.7); h = r.uniform(1.3, 3.0); s = curve([[x, y, -0.4], [x + r.normal() * 0.15, y, h * 0.5], [x + r.normal() * 0.4, y, h]], 10); wood.tube(s, np.linspace(0.05, 0.02, 10), bark, 6); stems.append(s); blobs.append((s[-1], [r.uniform(0.7, 1.15), 0.8, r.uniform(0.55, 0.95)]))
        for _ in range(5):
            a = r.uniform(0, TAU); q = np.array([x + math.cos(a) * r.uniform(0.3, 0.9), y + math.sin(a) * 0.6, -0.5]); wood.tube(curve([s[3], (s[3] + q) / 2 + [0, 0, 0.15], q], 8), 0.018, bark * 0.5, 5)
    for _ in range(90):
        x, y = r.uniform(-4.8, 4.8), r.uniform(-1.4, 1.4); h = r.uniform(0.15, 0.5); wood.tube([[x, y, -0.4], [x + r.normal() * 0.03, y, h]], [0.016, 0.007], bark * 0.45, 4)
    n = 900; base = np.stack([r.uniform(-4.9, 4.9, n), r.uniform(-1.0, 1.6, n), np.full(n, -0.3)], 1); al = unit(np.stack([r.normal(size=n) * 0.22, r.normal(size=n) * 0.2, np.ones(n)], 1)); leaves.blades(base, al, unit(r.normal(size=(n, 3))), r.uniform(0.6, 1.7, n), 0.035, leaf_colours(r, n, (0.045, 0.060, 0.016), (0.120, 0.135, 0.040), 0.12), 0.35)
    canopy(leaves, wood, r, blobs, stems, 330, 42, 0.145, (0.020, 0.044, 0.010), (0.080, 0.125, 0.024), bark, 0.28)
    return leaves, wood


def snag(seed):
    """A drowned tree: bare, bleached, hung with weed."""
    r = np.random.default_rng(seed); leaves, wood = Shape(), Shape(); bark = np.array([0.24, 0.215, 0.18])

    def grow(p, d, length, rad, depth):
        n = 9; pts = [p]
        for i in range(n):
            d = unit(d + r.normal(size=3) * 0.16 + np.array([0, 0, 0.05])); pts.append(pts[-1] + d * length / n)
        pts = np.array(pts); k = np.clip((pts[:, 2:3] - 0.3) / 0.7, 0.2, 1); wood.tube(pts, np.linspace(rad, rad * 0.55, n + 1), np.repeat(bark * k * r.uniform(0.8, 1.15), 8, 0), 8)
        if depth:
            for _ in range(int(r.integers(2, 4))):
                j = int(r.integers(4, n + 1)); grow(pts[j], unit(d + r.normal(size=3) * 0.85), length * r.uniform(0.45, 0.75), rad * 0.5, depth - 1)
        elif r.random() < 0.8:
            m = 14; q = pts[r.integers(3, n, m)] + r.normal(size=(m, 3)) * 0.03; leaves.blades(q, unit(np.stack([r.normal(size=m) * 0.12, r.normal(size=m) * 0.12, -np.ones(m)], 1)), unit(r.normal(size=(m, 3))), r.uniform(0.2, 0.9, m), 0.02, leaf_colours(r, m, (0.05, 0.05, 0.03), (0.11, 0.10, 0.06), 0))
    for x in (-1.6, 0.9):
        grow(np.array([x, 0, -0.6]), unit(np.array([r.normal() * 0.35, 0, 1.0])), r.uniform(3.4, 4.8), 0.17, 4)
    return leaves, wood


def palm(seed, height, lean):
    r = np.random.default_rng(seed); leaves, wood = Shape(), Shape(); bark = np.array([0.155, 0.135, 0.112])
    t = np.linspace(0, 1, 90); trunk = np.stack([lean * t ** 1.6 * height * 0.32 + 0.12 * np.sin(t * 5 + seed), 0.2 * np.sin(t * 3 + seed), -0.4 + t * (height + 0.4)], 1)
    ring = 1 + 0.045 * (np.arange(90) % 2); wood.tube(trunk, (0.13 + 0.12 * np.exp(-t * 14) - 0.015 * t) * ring, np.repeat(bark[None] * (0.72 + 0.4 * r.random((90, 1))), 9, 0), 9)
    top = trunk[-1]; n = 27
    for i in range(n):
        old = (i + 0.5) / n; a = i * 2.39996 + r.normal() * 0.12; el = math.radians(80 - 128 * old ** 1.15 + r.normal() * 6); L = r.uniform(4.1, 5.0) * (0.62 + 0.38 * min(1, old * 3.2 + 0.25))
        d = np.array([math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)]); p, pts = top + d * 0.12, [top]
        for _ in range(26):
            d = unit(d + np.array([0.004, 0, -(0.034 + 0.045 * old) * (0.4 + math.hypot(d[0], d[1]))])); p = p + d * L / 26; pts.append(p)
        s = np.array(pts); tone = np.array([0.16, 0.16, 0.055]) if old < 0.86 else np.array([0.20, 0.135, 0.07]); wood.tube(s, np.linspace(0.036, 0.006, 27), tone, 5)
        m = 92; u = np.linspace(0.13, 0.995, m); q = np.stack([np.interp(u * 26, np.arange(27), s[:, k]) for k in range(3)], 1); tan = unit(np.gradient(q, axis=0)); side = unit(np.cross(tan, [0, 0, 1.0])); up = np.cross(side, tan)
        ln = 0.88 * np.sin(np.pi * np.clip(u * 0.86 + 0.12, 0, 1)) ** 0.7 * r.uniform(0.9, 1.05)
        for sgn in (-1, 1):
            dr = unit(side * sgn * 0.86 + tan * (0.42 + 0.35 * u[:, None]) + up * (0.30 - 0.75 * old) + r.normal(size=(m, 3)) * 0.07); keep = r.random(m) > (0.03 if old < 0.8 else 0.22)
            col = leaf_colours(r, m, (0.030, 0.052, 0.012), (0.085, 0.130, 0.026), 0.015) if old < 0.86 else leaf_colours(r, m, (0.13, 0.085, 0.035), (0.24, 0.17, 0.08), 0)
            leaves.blades(q[keep], dr[keep], unit(up + r.normal(size=(m, 3)) * 0.15)[keep], ln[keep], 0.044, col[keep], 0.35 + 0.5 * old, 0.5)
    for i in range(9):  # coconuts
        a = r.uniform(0, TAU); c = top + np.array([math.cos(a) * 0.30, math.sin(a) * 0.30, -0.18 - 0.25 * r.random()]); w = np.linspace(-1, 1, 8); wood.tube(c + np.outer(w, [0, 0, 0.13]), np.sqrt(np.maximum(0.0004, 1 - w ** 2)) * 0.105, np.array([0.10, 0.115, 0.03]) * r.uniform(0.6, 1.3), 9)
    return leaves, wood


# name: (maker, width of the card in metres, height, pixels wide, pixels tall)
TREES = {
    "root1": (lambda: mangrove(3), 10.5, 10.5, 512, 512),
    "root2": (lambda: mangrove(11, 1.15, 0.86), 10.5, 10.5, 512, 512),
    "root3": (lambda: mangrove(29, 0.9, 1.12), 10.5, 10.5, 512, 512),
    "root4": (lambda: mangrove(47, 1.1, 1.0), 10.5, 10.5, 512, 512),
    "dome1": (lambda: broadleaf(5), 13, 13, 512, 512),
    "dome2": (lambda: broadleaf(17), 13, 13, 512, 512),
    "edge": (lambda: thicket(8), 10.5, 10.5, 512, 512),
    "snag": (lambda: snag(21), 10.5, 10.5, 512, 512),
    "palm1": (lambda: palm(2, 12.6, 0.10), 10.5, 21, 512, 1024),
    "palm2": (lambda: palm(7, 11.0, -0.75), 10.5, 21, 512, 1024),
    "palm3": (lambda: palm(13, 14.4, 0.35), 10.5, 21, 512, 1024),
    "palm4": (lambda: palm(31, 9.4, 0.95), 10.5, 21, 512, 1024),
}


def material(name, leaf):
    m = bpy.data.materials.new(name); t = m.node_tree; N = t.nodes; N.clear()
    at = N.new("ShaderNodeAttribute"); at.attribute_name = "tint"; out = N.new("ShaderNodeOutputMaterial"); em = N.new("ShaderNodeEmission")
    ns = N.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 9 if leaf else 22; ns.inputs["Detail"].default_value = 6; mul = N.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"; mul.inputs["Factor"].default_value = 0.35 if leaf else 0.75
    t.links.new(at.outputs["Color"], mul.inputs[6]); t.links.new(ns.outputs["Fac"], mul.inputs[7]); gain = N.new("ShaderNodeMix"); gain.data_type = "RGBA"; gain.blend_type = "MULTIPLY"; gain.inputs["Factor"].default_value = 1; gain.inputs[7].default_value = (1.25, 1.25, 1.25, 1) if leaf else (1.6, 1.6, 1.6, 1); t.links.new(mul.outputs[2], gain.inputs[6]); col = gain.outputs[2]
    bs = N.new("ShaderNodeBsdfPrincipled"); bs.inputs["Roughness"].default_value = 0.42 if leaf else 0.8; t.links.new(col, bs.inputs["Base Color"]); t.links.new(col, em.inputs["Color"]); last = bs.outputs[0]
    if leaf:
        tr = N.new("ShaderNodeBsdfTranslucent"); hue = N.new("ShaderNodeMix"); hue.data_type = "RGBA"; hue.blend_type = "MULTIPLY"; hue.inputs["Factor"].default_value = 1; hue.inputs[7].default_value = (1.9, 1.9, 0.9, 1); t.links.new(col, hue.inputs[6]); t.links.new(hue.outputs[2], tr.inputs["Color"]); mx = N.new("ShaderNodeMixShader"); mx.inputs[0].default_value = 0.42; t.links.new(last, mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); last = mx.outputs[0]
    m["lit"] = 1; return m, (t, last, em.outputs[0], out.inputs["Surface"])


def stage():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.device = "CPU"; s.render.film_transparent = True; s.cycles.max_bounces = 7; s.cycles.diffuse_bounces = 4; s.cycles.transmission_bounces = 5; s.cycles.use_denoising = False; s.cycles.sample_clamp_indirect = 4; s.view_settings.view_transform = "Standard"
    w = bpy.data.worlds.new("sky"); s.world = w; w.lightgroup = "sky"; vl = s.view_layers[0]
    t = w.node_tree; bg = t.nodes.get("Background") or t.nodes.new("ShaderNodeBackground"); ow = t.nodes.get("World Output") or t.nodes.new("ShaderNodeOutputWorld"); t.links.new(bg.outputs[0], ow.inputs[0]); tc = t.nodes.new("ShaderNodeTexCoord"); sx = t.nodes.new("ShaderNodeSeparateXYZ"); rp = t.nodes.new("ShaderNodeMapRange"); t.links.new(tc.outputs["Generated"], sx.inputs[0]); t.links.new(sx.outputs[2], rp.inputs[0])  # sky above, a little light back from the water
    rp.inputs["From Min"].default_value = -0.02; rp.inputs["From Max"].default_value = 0.02; rp.inputs["To Min"].default_value = 0.10; rp.inputs["To Max"].default_value = 1.0; t.links.new(rp.outputs[0], bg.inputs["Strength"]); bg.inputs["Color"].default_value = (1, 1, 1, 1)
    names = ["sky"]
    for i, a in enumerate(SUNS + [180]):
        l = bpy.data.lights.new(f"s{i}", "SUN"); l.energy = 1.0; l.angle = math.radians(1.5); o = bpy.data.objects.new(l.name, l); s.collection.objects.link(o); f, e = math.radians(a), math.radians(LIFT if a < 180 else 1.5); o.lightgroup = l.name; names.append(l.name)
        from mathutils import Vector
        o.rotation_euler = Vector((-math.sin(f) * math.cos(e), math.cos(f) * math.cos(e), math.sin(e))).to_track_quat("Z", "Y").to_euler()
    for n in names:
        vl.lightgroups.add(name=n)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); cam.data.type = "ORTHO"; cam.location = (0, -60, 0); cam.rotation_euler = (math.pi / 2, 0, 0); s.collection.objects.link(cam); s.camera = cam; cam.data.clip_end = 200
    f = s.render.image_settings; f.media_type = "MULTI_LAYER_IMAGE"; f.file_format = "OPEN_EXR_MULTILAYER"; f.color_depth = "16"; f.exr_codec = "NONE"; f.use_exr_interleave = True
    return s, cam, names


def shoot(name, out, spp=72, over=2):
    make, w, h, px, py = TREES[name]; s, cam, names = stage(); leaves, wood = make(); mats = [material("leaf", True), material("wood", False)]
    if leaves.n:
        leaves.mesh("leaves", mats[0][0])
    wood.mesh("wood", mats[1][0])
    s.render.resolution_x, s.render.resolution_y = px * over, py * over; cam.data.ortho_scale = max(w, h); cam.location.z = h / 2 - 0.5
    got = {}
    for kind, n in (("colour", 24), ("light", spp)):
        for _, (t, lit, flat, slot) in mats:
            t.links.new(flat if kind == "colour" else lit, slot)
        s.cycles.samples = n; s.cycles.max_bounces = 0 if kind == "colour" else 7; s.render.filepath = str(out / f"{name}-{kind}.exr"); bpy.ops.render.render(write_still=True); got[kind] = read_exr(s.render.filepath); Path(s.render.filepath).unlink()
    pick = lambda d, tag: np.stack([next(v for k, v in d.items() if k.endswith(f"{tag}.{c}")) for c in "RGB"], -1)
    small = lambda a: a.reshape(py, over, px, over, *a.shape[2:]).mean((1, 3)); alpha = next(v for k, v in got["colour"].items() if k.endswith("Combined.A")); lum = lambda a: a @ np.array([0.3, 0.6, 0.1])
    A = small(alpha); base = small(pick(got["colour"], "Combined")); light = [lum(small(pick(got["light"], f"Combined_{n}"))) for n in names]; b = np.maximum(lum(base), 1e-4)
    ratio = np.stack([light[0] / b] + [l * math.pi / b for l in light[1:]], -1)
    np.savez(out / f"{name}.npz", rgb=(base / np.maximum(A, 1e-3)[..., None]).astype(np.float32), a=A.astype(np.float32), light=ratio.astype(np.float32)); print(name, "done", [round(float(np.median(ratio[A > 0.6][:, i])), 3) for i in range(ratio.shape[-1])], flush=True)


if __name__ == "__main__":
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); quick = "--quick" in sys.argv; todo = [a for a in sys.argv[2:] if not a.startswith("-")] or list(TREES)
    for n in todo:
        shoot(n, out, *((10, 1) if quick else (72, 2)))
