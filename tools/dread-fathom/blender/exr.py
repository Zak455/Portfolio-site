"""Reads the plain, uncompressed layered pictures that Blender writes. Returns {channel name: height x width array}."""
import struct

import numpy as np


def read_exr(path):
    b = open(path, "rb").read(); assert b[:4] == b"\x76\x2f\x31\x01"; o = 8; head = {}

    def word():
        nonlocal o
        e = b.index(b"\0", o); s = b[o:e].decode(); o = e + 1; return s
    while name := word():
        kind = word(); n = struct.unpack_from("<i", b, o)[0]; o += 4; head[name] = (kind, b[o:o + n]); o += n
    assert head["compression"][1][0] == 0, "save it without compression"; x0, y0, x1, y1 = struct.unpack("<4i", head["dataWindow"][1]); w, h = x1 - x0 + 1, y1 - y0 + 1; c, p, chans = head["channels"][1], 0, []
    while c[p]:
        e = c.index(b"\0", p); t = struct.unpack_from("<i", c, e + 1)[0]; chans.append((c[p:e].decode(), np.dtype(["<u4", "<f2", "<f4"][t]))); p = e + 17
    rows = np.frombuffer(b, "<u8", h, o); out = {n: np.empty((h, w), np.float32) for n, _ in chans}
    for r in rows:
        y, _ = struct.unpack_from("<2i", b, int(r)); q = int(r) + 8
        for n, d in chans:
            out[n][y - y0] = np.frombuffer(b, d, w, q); q += w * d.itemsize
    return out
