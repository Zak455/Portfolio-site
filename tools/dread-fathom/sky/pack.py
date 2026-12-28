"""Packs the painted skies for the game: logarithms, a little noise against banding, then WebP.

  cc -O3 -march=native -ffast-math -fopenmp sky.c -o sky -lm
  ./sky gold 4096 1024 gold.f32 3        (the same for dusk and storm)
  python pack.py FOLDER_WITH_F32 OUT_FOLDER

Prints two numbers for each picture. The game needs them to unpack it (SKIES in render.js).
"""
import os
import sys

import numpy as np
from PIL import Image

W, H = 4096, 1024
src, dst = sys.argv[1:3]
rng = np.random.default_rng(1)


def write(name, a, s, top, quality=92):
    v = np.log1p(np.clip(a, 0, top) * s) / np.log1p(top * s) * 255
    v = np.clip(v + rng.random(v.shape), 0, 255).astype(np.uint8)
    path = f"{dst}/sky-{name}.webp"
    Image.fromarray(v).save(path, quality=quality, method=6)
    print(f"{name}: [{s:.4f}, {top:.4f}]  {os.path.getsize(path) // 1024} KB")


for name, channels in (("gold", 3), ("dusk", 3), ("storm", 6)):
    path = f"{src}/{name}.f32"
    if not os.path.exists(path):
        continue
    a = np.fromfile(path, np.float32).reshape(H, W, channels)[::-1]
    sky = a[..., :3]
    top = float(np.percentile(sky, 99.97))
    write(name, sky, min(6 / float(np.percentile(sky, 2) + 1e-4), 3000 / top), top)
    if channels == 6:  # the lightning: red, green and blue hold three separate flashes
        bolt = a[..., 3:].reshape(H // 2, 2, W // 2, 2, 3).mean((1, 3))
        top = float(np.percentile(bolt, 99.9))
        write("flash", bolt, 200 / top, top, 88)
