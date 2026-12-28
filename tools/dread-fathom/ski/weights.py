"""Cuts the left arm out of the MakeHuman base mesh (CC0) and works out how each point follows our own bones.

  <blender python> weights.py OUT_DIR/mh.npz OUT_DIR        (bones: upper, fore, hand, four palm bones, 3 per finger)
"""
import sys

import bpy
import numpy as np

SCALE = 0.116  # their decimetres to a grown man in metres


def main(src, out):
    d = np.load(src)
    P, F, UV, FU, W = d["P"] * SCALE, d["F"], d["UV"], d["FU"], d["W"]
    keep = W > 0.5
    f = keep[F].all(1)
    F, FU = F[f], FU[f]
    ids, inv = np.unique(F, return_inverse=True)
    P, F = P[ids], inv.reshape(F.shape)
    J = {k[2:]: d[k] * SCALE for k in d.files if k.startswith("J_")}
    unit = lambda v: v / np.linalg.norm(v)
    bones = {}
    sh, el, wr = J["upperarm01.L"], J["lowerarm01.L"], J["wrist.L"]
    bones["upper"], bones["fore"] = (sh, el), (el, wr)
    mcp = {}
    for k in range(2, 6):
        a, b = J[f"finger{k}-1.L"], J[f"finger{k}-2.L"]
        mcp[k] = a - unit(0.5 * unit(b - a) + 0.5 * unit(a - wr)) * 0.0130  # the real knuckle sits further back than their joint
        c, tip = J[f"finger{k}-3.L"], J[f"finger{k}-3.L_tail"]
        bones[f"palm{k}"] = (wr + 0.18 * (mcp[k] - wr), mcp[k])
        bones[f"f{k}a"], bones[f"f{k}b"], bones[f"f{k}c"] = (mcp[k], b), (b, c), (c, tip)
    t = [J["finger1-1.L"], J["finger1-2.L"], J["finger1-3.L"], J["finger1-3.L_tail"]]
    t[0] = t[0] - unit(t[1] - t[0]) * 0.012
    for i, n in enumerate("abc"):
        bones["f1" + n] = (t[i], t[i + 1])
    bones["hand"] = (wr, wr + 0.18 * (mcp[3] - wr))

    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    m = bpy.data.meshes.new("arm")
    m.from_pydata((P * 10).tolist(), [], F.tolist())  # heat weights behave better at a larger scale
    o = bpy.data.objects.new("arm", m)
    s.collection.objects.link(o)
    a = bpy.data.armatures.new("a")
    ao = bpy.data.objects.new("a", a)
    s.collection.objects.link(ao)
    bpy.context.view_layer.objects.active = ao
    bpy.ops.object.mode_set(mode="EDIT")
    for n, (h, t1) in bones.items():
        e = a.edit_bones.new(n)
        e.head, e.tail = (h * 10).tolist(), (t1 * 10).tolist()
    bpy.ops.object.mode_set(mode="OBJECT")
    o.select_set(True)
    ao.select_set(True)
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    names = list(bones)
    w = np.zeros((len(P), len(names)))
    g = [x.name for x in o.vertex_groups]
    for i, v in enumerate(m.vertices):
        for q in v.groups:
            w[i, names.index(g[q.group])] = q.weight
    print("points without weight", (w.sum(1) < 1e-6).sum(), "of", len(P))
    w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
    np.savez(out + "/arm-rest.npz", P=P, F=F, FU=FU, UV=UV, w=w, names=names, heads=np.array([bones[n][0] for n in names]), tails=np.array([bones[n][1] for n in names]))


if __name__ == "__main__":
    main(*sys.argv[1:3])
