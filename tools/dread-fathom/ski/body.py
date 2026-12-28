"""Reads the MakeHuman base body (CC0, as packed in the npm package ara3d-data) and keeps what the arm needs.

  python -I body.py path/to/base.pack OUT_DIR      -> mh.npz: points, faces, picture places, arm weights, joints
"""
import gzip
import json
import struct
import sys

import numpy as np

TYPES = {"Uint32Array": np.uint32, "Uint8Array": np.uint8, "Float32Array": np.float32}


def main(path, out):
    b = gzip.open(path).read()
    n = struct.unpack("<I", b[4:8])[0]
    h = json.loads(b[8 : 8 + n])
    size = max(a["offset"] + a["length"] * np.dtype(TYPES[a["type"]]).itemsize for a in h["arrays"])
    a = {x["name"]: np.frombuffer(b, TYPES[x["type"]], x["length"], len(b) - size + x["offset"]) for x in h["arrays"]}
    P = a["positions"].reshape(-1, 3).astype(float)
    names = [x["name"] for x in h["meta"]["bones"]]
    parts = ("arm", "wrist", "meta", "finger")
    keep = [i for i, x in enumerate(names) if x.endswith(".L") and any(s in x for s in parts)]
    W = np.zeros(len(P))
    for v in range(len(P)):
        i, j = a["wOff"][v], a["wOff"][v + 1]
        W[v] = a["wVal"][i:j][np.isin(a["wBone"][i:j], keep)].sum()
    J = {}
    for k, v in h["meta"]["joints"].items():
        if ".L" in k and any(s in k for s in parts):
            J["J_" + k.replace("____head", "").replace("____tail", "_tail")] = P[v].mean(0)
    np.savez(out + "/mh.npz", P=P, F=a["faceVerts"].reshape(-1, 4), UV=a["uvs"].reshape(-1, 2), FU=a["faceUVs"].reshape(-1, 4), W=W, **J)


if __name__ == "__main__":
    main(*sys.argv[1:3])
