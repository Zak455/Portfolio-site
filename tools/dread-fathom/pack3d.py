"""Packs shapes for the game (js/load.js unpacks them): a list of what is inside, then every list of numbers stored as
steps from one point to the next, low bytes and high bytes apart, which zip squeezes far better than raw points."""
import gzip
import json

import numpy as np

TYPES = {"i16": np.int16, "u16": np.uint16, "u8": np.uint8, "i8": np.int8, "u32": np.uint32}


def planes(a, t):
    a = np.asarray(a)
    a = a.reshape(len(a), -1).astype(TYPES[t])
    u = a.view({1: np.uint8, 2: np.uint16, 4: np.uint32}[a.itemsize])
    d = u.copy()
    d[1:] = u[1:] - u[:-1]
    out = []
    for c in range(d.shape[1]):
        for b in range(a.itemsize):
            out.append(((d[:, c] >> (8 * b)) & 255).astype(np.uint8))
    return np.concatenate(out).tobytes(), d.shape[1]


def order(f, n):
    """Points in the order the triangles use them."""
    seen, first = np.unique(f.ravel(), return_index=True)
    rank = np.argsort(first)
    new = np.full(n, -1)
    new[seen[rank]] = np.arange(len(seen))
    return new[f], seen[rank]


def write(path, meshes):
    """meshes: name -> {f: triangles, extra: {...}, attribute: (values, type, scaled to 0..1 or not)}"""
    head, body = {}, b""
    for name, m in meshes.items():
        f = np.asarray(m["f"])
        n = len(next(v for k, v in m.items() if k not in ("f", "extra"))[0])
        f, keep = order(f, n)
        info = {"n": len(keep), "a": {}, **m.get("extra", {})}
        b, _ = planes(f.reshape(-1, 1), "u32")
        info["i"] = [len(body), f.size]
        body += b
        for k, v in m.items():
            if k in ("f", "extra"):
                continue
            vals, t, norm = v
            b, c = planes(np.asarray(vals).reshape(n, -1)[keep], t)
            info["a"][k] = [len(body), t, c, bool(norm)]
            body += b
        head[name] = info
    h = json.dumps(head, separators=(",", ":")).encode()
    raw = b"DFM2" + np.uint32(len(h)).tobytes() + h + body
    z = gzip.compress(raw, 9, mtime=0)
    open(path, "wb").write(z)
    return len(raw), len(z)


def unit16(x, scale):
    return np.round(np.clip(np.asarray(x) / scale, -1, 1) * 32767)
