"""Drapes the jacket sleeve over the bent arm with a real cloth simulation.   <blender python> sleeve.py OUT_DIR [frames]

Reads arm-pose.npz (grip.py) and writes sleeve.npz: rings of points from above the elbow down into the glove.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np

from grip import U
from shapes import spline, unit
from surface import normals, subdivide

BIG = 10.0  # the solver is happier with a big arm
ROUND, LONG = 68, 116
PULL = float(os.environ.get("PULL", 0.8))
EXTRA, STIFF = float(os.environ.get("EXTRA", 0.15)), float(os.environ.get("STIFF", 16.0))  # how much more cloth there is than the arm needs, and how thick the cloth feels


def centre_line(E, W, S, n):
    a, b = E + (S - E) * 0.52, W + unit(E - W) * 0.052
    m0, m1 = E + (S - E) * 0.20, E + (W - E) * 0.20
    p = spline([a, E + (S - E) * 0.36, m0, 0.5 * E + 0.25 * (m0 + m1), m1, E + (W - E) * 0.42, E + (W - E) * 0.62, b], n)
    return p


def frames_along(p, up):
    t = unit(np.gradient(p, axis=0))
    a = unit(up - t[0] * (up @ t[0]))
    A = [a]
    for k in t[1:]:
        a = unit(A[-1] - k * (A[-1] @ k))
        A.append(a)
    A = np.array(A)
    return t, A, np.cross(t, A)


def main(out, frames=46):
    d = np.load(out + "/arm-pose.npz")
    names = [str(x) for x in d["names"]]
    F, v = d["F"], d["v"]
    C = d["UV"][d["FU"]]
    F2, (v2,), _ = subdivide(F, [v], C)
    from grip import solve

    _, _, to, _, (S, E, W, _, _) = solve(dict(d, heads=d["heads"], tails=d["tails"]))
    p = centre_line(E, W, S, LONG)
    t, A, B = frames_along(p, U)
    arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    s = arc / arc[-1]
    # how wide the sleeve is cut, and how wide the arm is there
    cut = np.interp(s, [0, 0.35, 0.55, 0.8, 1.0], [0.055, 0.053, 0.050, 0.043, 0.037])
    th = np.arange(ROUND) / ROUND * 2 * np.pi
    ring = A[:, None] * np.cos(th)[None, :, None] + B[:, None] * np.sin(th)[None, :, None]
    # the arm's own radius seen from the centre line
    tri = np.vstack([F2[:, [0, 1, 2]], F2[:, [0, 2, 3]]])
    near = np.linalg.norm(v2[tri].mean(1)[:, None] - p[None, ::8], axis=2).min(1) < 0.09
    tri = tri[near]
    a0, e1, e2 = v2[tri[:, 0]], v2[tri[:, 1]] - v2[tri[:, 0]], v2[tri[:, 2]] - v2[tri[:, 0]]

    def reach(o, dr):
        h = np.cross(dr, e2)
        det = np.einsum("ij,ij->i", e1, h)
        det = np.where(np.abs(det) < 1e-14, 1e-14, det)
        q = o - a0
        u = np.einsum("ij,ij->i", q, h) / det
        r = np.cross(q, e1)
        vv = r @ dr / det
        tt = np.einsum("ij,ij->i", e2, r) / det
        ok = (u > -0.01) & (vv > -0.01) & (u + vv < 1.01) & (tt > 0) & (tt < 0.09)
        return tt[ok].max() if ok.any() else np.nan

    own = np.array([[reach(p[i], ring[i, j]) for j in range(0, ROUND, 4)] for i in range(0, LONG, 4)])
    own = np.where(np.isnan(own), np.nanmedian(own, axis=1, keepdims=True), own)
    from PIL import Image

    own = np.asarray(Image.fromarray(np.hstack([own, own[:, :1]]).astype(np.float32)).resize((ROUND + 4, LONG), Image.BICUBIC))[:, :ROUND]
    rad = np.maximum(cut[:, None], own + 0.0045)
    grip_in = np.clip((s - 0.90) / 0.06, 0, 1)[:, None]  # gathered where it goes into the glove
    rad = rad * (1 - grip_in) + (own + 0.0030) * grip_in
    top = np.clip((0.08 - s) / 0.05, 0, 1)[:, None]
    rad = rad * (1 - top) + (own + 0.012) * top
    X = p[:, None] + ring * rad[..., None]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.gravity = (0, 0, -9.8 * PULL)
    game = lambda q: np.stack([-q[..., 0], q[..., 2], q[..., 1]], -1).reshape(-1, 3) * BIG

    def obj(name, pts, faces):
        m = bpy.data.meshes.new(name)
        m.from_pydata(pts.tolist(), [], faces.tolist())
        o = bpy.data.objects.new(name, m)
        sc.collection.objects.link(o)
        return o

    arm = obj("arm", game(v2 + normals(v2, F2) * 0.0008), F2)
    arm.modifiers.new("hit", "COLLISION")
    arm.collision.thickness_outer = 0.02
    arm.collision.thickness_inner = 0.12
    arm.collision.cloth_friction = 9
    i, j = np.meshgrid(np.arange(LONG - 1), np.arange(ROUND), indexing="ij")
    k = (i * ROUND + j).ravel()
    k1 = (i * ROUND + (j + 1) % ROUND).ravel()
    Q = np.stack([k, k + ROUND, k1 + ROUND, k1], 1)
    cl = obj("sleeve", game(X), Q)
    g = cl.vertex_groups.new(name="pin")
    held = np.r_[np.arange(0, ROUND * 2), np.arange(ROUND * (LONG - 3), ROUND * LONG)]
    g.add(held.tolist(), 1.0, "REPLACE")
    m = cl.modifiers.new("cloth", "CLOTH")
    q = m.settings
    q.quality, q.mass = 6, 0.22
    q.tension_stiffness = q.compression_stiffness = 22
    q.shear_stiffness, q.bending_stiffness = 5, STIFF
    q.tension_damping = q.compression_damping = 8
    q.bending_damping, q.air_damping = 0.6, 1.5
    q.vertex_group_mass = "pin"
    q.shrink_min = -EXTRA  # it wants to be this much bigger than the space it has, so it folds
    c = m.collision_settings
    c.collision_quality, c.distance_min = 2, 0.02
    c.use_self_collision, c.self_distance_min, c.self_friction = True, 0.018, 4
    m.point_cache.frame_start, m.point_cache.frame_end = 1, frames
    sc.frame_start, sc.frame_end = 1, frames
    w = bpy.data.objects.new("wind", None)  # the air of the ride, from ahead
    sc.collection.objects.link(w)
    bpy.context.view_layer.objects.active = w
    w.select_set(True)
    bpy.ops.object.forcefield_toggle()
    w.field.type, w.field.strength, w.field.noise, w.field.seed = "WIND", 14, 2, 4
    w.rotation_euler = (np.pi / 2, 0, 0)  # blows toward -Y, the rider
    for f in range(1, frames + 1):
        sc.frame_set(f)
    ev = cl.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = ev.to_mesh()
    r = np.zeros(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", r)
    r = r.reshape(-1, 3) / BIG
    r = np.stack([-r[:, 0], r[:, 2], r[:, 1]], 1)
    move = np.linalg.norm(r - X.reshape(-1, 3), axis=1)
    print("sleeve moved", round(move.mean() * 1000, 1), "mm, at most", round(move.max() * 1000, 1))
    np.savez(out + "/sleeve.npz", v=r.reshape(LONG, ROUND, 3), s=s, own=own, p=p, A=A, B=B, t=t)


if __name__ == "__main__":
    main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 46)
