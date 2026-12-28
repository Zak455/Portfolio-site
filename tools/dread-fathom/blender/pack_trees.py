"""Puts the twelve rendered trees on one sheet: colour with its cut-out, and three sheets of light.

  python pack_trees.py FOLDER_WITH_NPZ OUT_FOLDER
"""
import os
import sys

import numpy as np
from PIL import Image

SHEET = [("root1", "root2", "root3", "root4"), ("dome1", "dome2", "edge", "snag"), ("palm1", "palm2", "palm3", "palm4")]
src, dst = sys.argv[1:3]


def halve(x):
    h, w = x.shape[:2]
    return x.reshape(h // 2, 2, w // 2, 2, -1).mean((1, 3))


def spread(c, a):
    """Lets the colour run out past the edge of the leaves, so no dark rim shows when the picture is shrunk."""
    levels = [(c * a[..., None], a[..., None])]
    while min(levels[-1][0].shape[:2]) > 1:
        levels.append(tuple(halve(x) for x in levels[-1]))
    out = levels[-1][0] / np.maximum(levels[-1][1], 1e-6)
    for p, w in levels[-2::-1]:
        up = out.repeat(2, 0).repeat(2, 1)
        k = np.clip(w * 4, 0, 1)
        out = p / np.maximum(w, 1e-6) * k + up * (1 - k)
    return out


rows = {"c": [], "a": [], "b": [], "s": []}
for names in SHEET:
    strip = {k: [] for k in rows}
    for n in names:
        d = np.load(f"{src}/{n}.npz")
        a = np.clip(d["a"].astype(np.float32), 0, 1)
        rgb, light = spread(d["rgb"].astype(np.float32), a), spread(d["light"].astype(np.float32), a)
        code = lambda x, top: np.sqrt(np.clip(x / top, 0, 1))
        strip["c"].append(np.concatenate([code(rgb, 1), a[..., None]], -1))
        strip["a"].append(code(light[..., 1:4], 2))
        strip["b"].append(code(light[..., 4:7], 2))
        strip["s"].append(code(light[..., :1], 1.25))
        solid = a > 0.5
        print(n, "colour", rgb[solid].mean(0).round(3), "light", light[solid].mean(0).round(2), "brightest", np.percentile(light[solid], 99, 0).round(2))
    for k in rows:
        rows[k].append(np.concatenate(strip[k], 1))
for k, r in rows.items():
    x = np.concatenate(r, 0)
    if k != "c":  # light changes slowly across a tree: half the size is plenty
        x = halve(x)
    x = (x * 255 + 0.5).astype(np.uint8)
    path = f"{dst}/trees-{k}.webp"
    Image.fromarray(x[..., 0] if k == "s" else x).save(path, quality=86 if k == "c" else 82, method=6, alpha_quality=88, exact=True)
    print(k, x.shape, os.path.getsize(path) // 1024, "KB")
