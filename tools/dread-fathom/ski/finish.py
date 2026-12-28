"""Works out where daylight cannot reach (hands on the grips, bars over the hood), then packs the whole ski for the game.

  <blender python> finish.py OUT_DIR ASSETS_DIR        (after deck.py, bars.py, grip.py, glove.py, sleeve.py, arms.py)
"""
import os
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import bpy
import numpy as np

from bars import HINGE, SCREEN, SWING, lever
from pack3d import unit16, write


def main(out, assets):
    d = np.load(out + "/deck.npz")
    X, Y, Z = (d[k][::2, ::2] for k in "XYZ")
    h, w = X.shape
    dv = np.stack([X, Y, Z], -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(h - 1), np.arange(w - 1), indexing="ij")
    a = (i * w + j).ravel()
    df = np.vstack([np.stack([a, a + w, a + w + 1], 1), np.stack([a, a + w + 1, a + 1], 1)])
    b, m = np.load(out + "/bars.npz"), np.load(out + "/arm.npz")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.samples = 48
    world = bpy.data.worlds.new("w")
    s.world = world
    world.light_settings.distance = 0.55

    def obj(name, v, f, n=None):
        me = bpy.data.meshes.new(name)
        q = np.stack([-v[:, 0], v[:, 2], v[:, 1]], 1).astype(np.float32)
        me.vertices.add(len(q))
        me.vertices.foreach_set("co", q.ravel())
        f = np.asarray(f, np.int32)
        me.loops.add(f.size)
        me.loops.foreach_set("vertex_index", f.ravel())
        me.polygons.add(len(f))
        me.polygons.foreach_set("loop_start", np.arange(0, f.size, 3, dtype=np.int32))
        me.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
        me.update(calc_edges=True)
        me.validate()
        if n is not None:
            me.normals_split_custom_set_from_vertices(np.stack([-n[:, 0], n[:, 2], n[:, 1]], 1).astype(np.float32))
        o = bpy.data.objects.new(name, me)
        s.collection.objects.link(o)
        o.data.materials.append(bpy.data.materials.get("m") or bpy.data.materials.new("m"))
        return o

    mirror = m["v"] * np.array([-1, 1, 1], np.float32)
    objs = {"deck": obj("deck", dv, df), "bars": obj("bars", b["v"], b["f"], b["n"]), "arm": obj("arm", m["v"], m["f"], m["n"])}
    obj("arm2", mirror, m["f"][:, ::-1])
    ao = {}
    for k, o in objs.items():
        at = o.data.color_attributes.new(name="ao", type="FLOAT_COLOR", domain="POINT")
        o.data.color_attributes.active_color = at
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        s.render.bake.target = "VERTEX_COLORS"
        s.render.bake.margin = 0
        bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
        c = np.zeros(len(o.data.vertices) * 4, np.float32)
        o.data.color_attributes["ao"].data.foreach_get("color", c)
        ao[k] = c.reshape(-1, 4)[:, 0]
        print(k, "daylight", ao[k].min().round(2), ao[k].mean().round(2), ao[k].max().round(2))
    u8 = lambda x: np.round(np.clip(x, 0, 1) * 255)
    deep = np.abs(m["v1"] - m["v"]).max()
    piv = {s_: lever(s_) for s_ in (1, -1)}
    meshes = {
        "deck": {"f": df, "pos": (unit16(dv, 2.2), "i16", True), "ao": (u8(ao["deck"]), "u8", True), "extra": {"scale": 2.2}},
        "bars": {"f": b["f"], "pos": (unit16(b["v"], 2.2), "i16", True), "nor": (np.round(b["n"] * 127), "i8", True), "ao": (u8(ao["bars"]), "u8", True), "kind": (np.stack([b["m"], b["tag"]], 1), "u8", False), "tuv": (np.round(np.clip(b["uv"], 0, 1) * 65535), "u16", True), "extra": {"scale": 2.2, "hinge": HINGE[0].round(5).tolist(), "axis": HINGE[1].round(5).tolist(), "screen": SCREEN.round(5).tolist(), "swing": SWING, "levers": [[np.round(piv[q][0], 5).tolist(), np.round(piv[q][1], 5).tolist()] for q in (-1, 1)]}},
        "arm": {"f": m["f"], "pos": (unit16(m["v"], 2.2), "i16", True), "nor": (np.round(m["n"] * 127), "i8", True), "pull": (np.round((m["v1"] - m["v"]) / deep * 127), "i8", True), "ao": (u8(ao["arm"]), "u8", True), "tuv": (np.round(np.clip(m["uv"], 0, 1) * 65535), "u16", True), "way": (np.round(m["chain"] / 3 * 65535), "u16", True), "extra": {"scale": 2.2, "deep": float(deep), "joints": m["joints"].round(5).tolist()}},
    }
    raw, z = write(assets + "/ski.mesh", meshes)
    for n in ("ski-c", "ski-n", "ski-m", "arm-c", "arm-n", "arm-m"):
        shutil.copy(f"{out}/{n}.webp", f"{assets}/{n}.webp")
    print("ski.mesh", raw // 1024, "KB, zipped", z // 1024, "KB;", {k: (len(v["pos"][0]), len(v["f"])) for k, v in meshes.items()})


if __name__ == "__main__":
    main(*sys.argv[1:3])
