"""Works out how much daylight reaches every corner of every building and boat, then packs them all for the game.

  <blender python> pack.py OUT_DIR ASSETS_DIR [part ...]     after town.py, bridges.py, ships.py and coast.py
The daylight is kept in OUT_DIR/ao, so naming a few parts only works those out again.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..")]
import bpy
import numpy as np

from pack3d import write

REACH = {"span": 7, "setu": 12, "church": 6, "tower": 6, "barge": 5, "casino": 4, "bastion": 8, "beacon": 0.8, "canoe": 0.8, "lamp": 0.6, "ferry": 2.5, "trawler": 1.5, "rock1": 1.5, "rock2": 1.2, "rock3": 1}


def daylight(d, reach):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.samples = 40
    s.world = bpy.data.worlds.new("w")
    s.world.light_settings.distance = reach
    v, n, f = d["v"], d["n"], d["f"]
    turn = lambda q: np.stack([-q[:, 0], q[:, 2], q[:, 1]], 1).astype(np.float32)

    def sheet(name, q):
        me = bpy.data.meshes.new(name)
        me.vertices.add(len(q))
        me.vertices.foreach_set("co", turn(q).ravel())
        me.loops.add(f.size)
        me.loops.foreach_set("vertex_index", f.ravel())
        me.polygons.add(len(f))
        me.polygons.foreach_set("loop_start", np.arange(0, f.size, 3, dtype=np.int32))
        me.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
        me.update(calc_edges=True)
        o = bpy.data.objects.new(name, me)
        s.collection.objects.link(o)
        me.materials.append(bpy.data.materials.new(name))
        return o, me

    sheet("solid", v)  # what stands in the way of the light
    o, me = sheet("skin", d["s"] + n * 0.004)  # where it is measured, a hair above the surface
    me.normals_split_custom_set_from_vertices(turn(n))
    me.color_attributes.active_color = me.color_attributes.new(name="ao", type="FLOAT_COLOR", domain="POINT")
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    s.render.bake.target = "VERTEX_COLORS"
    s.render.bake.margin = 0
    bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
    c = np.zeros(len(v) * 4, np.float32)
    me.color_attributes["ao"].data.foreach_get("color", c)
    return c.reshape(-1, 4)[:, 0]


def lamps(d):
    """Every separate light: where it is, how many square metres of it shine, what it is and when it fails."""
    v, f, mk = d["v"], d["f"], d["mk"]
    f = f[(mk[f[:, 0], 0] >= 13)]
    if not len(f):
        return []
    _, same = np.unique(np.round(v * 200).astype(int), axis=0, return_inverse=True)
    same, top = same.ravel(), {}

    def root(a):
        while top.setdefault(a, a) != a:
            top[a] = a = top[top[a]]
        return a

    for a, b, c in same[f]:
        top[root(b)] = root(a)
        top[root(c)] = root(a)
    group = {}
    for t in f:
        q = v[t]
        group.setdefault((root(same[t[0]]), int(mk[t[0], 0]), int(mk[t[0], 2])), []).append((np.linalg.norm(np.cross(q[1] - q[0], q[2] - q[0])) / 2, q.mean(0)))
    out = []
    for (_, mat, ph), x in group.items():
        area = sum(a for a, _ in x)
        out.append([*(np.round(sum(a * c for a, c in x) / area, 2).tolist()), round(float(area), 2), mat, ph])
    return out


def main(out, assets, *only):
    os.makedirs(out + "/ao", exist_ok=True)
    meshes, total = {}, 0
    for file in sorted(os.listdir(out)):
        k = file[:-4]
        if not file.endswith(".npz"):
            continue
        d, at = np.load(f"{out}/{file}"), f"{out}/ao/{k}.npy"
        if k in only or not os.path.exists(at) or len(np.load(at)) != len(d["v"]):
            np.save(at, daylight(d, REACH.get(k, 3.5)))
        ao, v = np.load(at), d["v"]
        lo, hi = v.min(0), v.max(0)
        c = (lo + hi) / 2 if k[:4] in ("quay", "fort", "stak") else np.zeros(3)  # the walls are built where they stand
        r = float(np.abs(v - c).max()) * 1.0001
        mk = np.stack([d["mk"][:, 0], np.round(np.clip(ao, 0, 1) * 255), d["mk"][:, 1], d["mk"][:, 2]], 1)
        # thin things last (bars, slats, the ends of tiles): from far away they are left out
        f, e = d["f"], lambda i, j: np.linalg.norm(v[d["f"][:, i]] - v[d["f"][:, j]], axis=1)
        area = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1)
        thin = (area / np.maximum(np.maximum(np.maximum(e(0, 1), e(1, 2)), e(2, 0)), 1e-6) < 0.13) & (d["mk"][f[:, 0], 0] < 12)
        f = np.vstack([f[~thin], f[thin]])
        assert np.abs(d["uv"]).max() < 63.9, (k, np.abs(d["uv"]).max())
        meshes[k] = {"f": f, "position": (np.round((v - c) / r * 32767), "i16", True), "nor": (np.round(d["n"] * 127), "i8", True), "tuv": (np.round(d["uv"] * 512), "i16", False), "mk": (mk, "u8", False),
                     "extra": {"scale": r, "big": int((~thin).sum() * 3), "at": np.round(c, 3).tolist(), "lo": np.round(lo, 2).tolist(), "hi": np.round(hi, 2).tolist(), "lamps": lamps(d)}}
        total += len(v)
        print(f"{k:11s} {len(v):6d} points  {(~thin).mean():.0%} of the triangles are big  daylight {ao.mean():.2f}")
    raw, z = write(assets + "/town.mesh", meshes)
    print("town.mesh", total, "points", raw // 1024, "KB, zipped", z // 1024, "KB")


if __name__ == "__main__":
    main(*sys.argv[1:])
