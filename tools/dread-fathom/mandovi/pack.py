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

REACH = {"span": 7, "setu": 12, "church": 6, "tower": 6, "barge": 5, "casino": 4, "bastion": 8, "beacon": 0.8, "canoe": 0.8, "lamp": 0.6, "ferry": 2.5, "trawler": 1.5}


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
        c = (lo + hi) / 2 if k[:4] in ("quay", "fort") else np.zeros(3)  # the walls are built where they stand
        r = float(np.abs(v - c).max()) * 1.0001
        mk = np.stack([d["mk"][:, 0], np.round(np.clip(ao, 0, 1) * 255), d["mk"][:, 1], d["mk"][:, 2]], 1)
        assert np.abs(d["uv"]).max() < 63.9, (k, np.abs(d["uv"]).max())
        meshes[k] = {"f": d["f"], "position": (np.round((v - c) / r * 32767), "i16", True), "nor": (np.round(d["n"] * 127), "i8", True), "tuv": (np.round(d["uv"] * 512), "i16", False), "mk": (mk, "u8", False),
                     "extra": {"scale": r, "at": np.round(c, 3).tolist(), "lo": np.round(lo, 2).tolist(), "hi": np.round(hi, 2).tolist()}}
        total += len(v)
        print(f"{k:11s} {len(v):6d} points  daylight {ao.mean():.2f}")
    raw, z = write(assets + "/town.mesh", meshes)
    print("town.mesh", total, "points", raw // 1024, "KB, zipped", z // 1024, "KB")


if __name__ == "__main__":
    main(*sys.argv[1:])
