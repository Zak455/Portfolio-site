// Small modelling kit for Dread Fathom: vectors, distance shapes, noise and a surface-nets mesher.
import { V, clamp, mix, smooth, rng, vnoise } from '../../src/public/play/dread-fathom/js/core.js';
export { V, clamp, mix, smooth, rng, vnoise };
// distance shapes (standard forms)
export const SD = {
  smin(a, b, k) { const h = Math.max(0, 1 - Math.abs(a - b) / k); return Math.min(a, b) - (k / 4) * h * h; },
  cap(x, y, z, a, b, ra, rb) { const ab = V.sub(b, a), ap = [x - a[0], y - a[1], z - a[2]], t = clamp(V.dot(ap, ab) / V.dot(ab, ab), 0, 1); return V.len(V.sub(ap, V.mul(ab, t))) - mix(ra, rb, t); },
  ell(x, y, z, c, r) { const q = [(x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]], k0 = V.len(q), k1 = V.len([q[0] / r[0], q[1] / r[1], q[2] / r[2]]); return k1 < 1e-5 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1; },
  slab(x, y, z, c, h, r) { const q = [Math.abs(x - c[0]) - h[0] + r, Math.abs(y - c[1]) - h[1] + r, Math.abs(z - c[2]) - h[2] + r]; return V.len(q.map((v) => Math.max(v, 0))) + Math.min(0, Math.max(...q)) - r; },
};
// Mesh of f = 0, where f(x, y, z) gives [distance, material].
// Vertex: x y z occlusion | nx ny nz material.
export function mesh(f, lo, hi, step, reach) {
  const dim = lo.map((l, a) => Math.ceil((hi[a] - l) / step) + 1), [nx, ny, nz] = dim, at = (i, j, k) => i + nx * (j + ny * k), field = new Float32Array(nx * ny * nz), B = 6;
  // blocks far from the surface are filled with one sample
  for (let bk = 0; bk < nz; bk += B) for (let bj = 0; bj < ny; bj += B) for (let bi = 0; bi < nx; bi += B) {
    const mid = f(lo[0] + (bi + B / 2) * step, lo[1] + (bj + B / 2) * step, lo[2] + (bk + B / 2) * step)[0], skip = Math.abs(mid) > step * B * 2.4;
    for (let k = bk; k < Math.min(nz, bk + B); k++) for (let j = bj; j < Math.min(ny, bj + B); j++) for (let i = bi; i < Math.min(nx, bi + B); i++) field[at(i, j, k)] = skip ? mid : f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step)[0];
  }
  const cell = new Map(), pts = [], index = [];
  for (let k = 0; k + 1 < nz; k++) for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
    let n = 0, s = [0, 0, 0], inside = 0; const c = []; for (let q = 0; q < 8; q++) { c[q] = field[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (c[q] < 0) inside++; }
    if (inside === 0 || inside === 8) continue;
    for (let q = 0; q < 8; q++) for (let ax = 0; ax < 3; ax++) { const w = q | (1 << ax); if (w === q || c[q] < 0 === c[w] < 0) continue; const t = c[q] / (c[q] - c[w]); for (let d = 0; d < 3; d++) s[d] += ((q >> d) & 1) + (d === ax ? t : 0); n++; }
    cell.set(at(i, j, k), pts.length); pts.push([lo[0] + (i + s[0] / n) * step, lo[1] + (j + s[1] / n) * step, lo[2] + (k + s[2] / n) * step]);
  }
  const stride = [1, nx, nx * ny];
  for (let k = 1; k + 1 < nz; k++) for (let j = 1; j + 1 < ny; j++) for (let i = 1; i + 1 < nx; i++) for (let ax = 0; ax < 3; ax++) {
    const o = at(i, j, k); if (field[o] < 0 === field[o + stride[ax]] < 0) continue; const u = stride[(ax + 1) % 3], v = stride[(ax + 2) % 3], q = [o, o - u, o - u - v, o - v].map((w) => cell.get(w)); if (q.includes(undefined)) continue; index.push(q[0], q[1], q[2], q[2], q[3], q[0]);
  }
  const v = new Float32Array(pts.length * 8), e = step * 0.6;
  pts.forEach(([x, y, z], n) => {
    const g = V.norm([f(x + e, y, z)[0] - f(x - e, y, z)[0], f(x, y + e, z)[0] - f(x, y - e, z)[0], f(x, y, z + e)[0] - f(x, y, z - e)[0]]);
    let shade = 0, w = 0.5; for (const r of reach) { shade += w * Math.max(0, 1 - f(x + g[0] * r, y + g[1] * r, z + g[2] * r)[0] / r); w *= 0.75; }
    v.set([x, y, z, clamp(1 - shade, 0.08, 1), ...g, f(x, y, z)[1]], n * 8);
  });
  return { v, i: new Uint32Array(index) };
}
export function join(parts) {
  const v = new Float32Array(parts.reduce((n, p) => n + p.v.length, 0)), i = new Uint32Array(parts.reduce((n, p) => n + p.i.length, 0)); let a = 0, b = 0;
  for (const p of parts) { v.set(p.v, a); p.i.forEach((x, n) => { i[b + n] = x + a / 8; }); a += p.v.length; b += p.i.length; }
  return { v, i };
}
// Compact file: header [verts, indices, scale], then positions, then packed normals and masks.
// position int16 x3 + jaw or occlusion uint16 | normal int8 x3, spare | material, occlusion, spare, spare (uint8)
export function pack({ v, i }, split) {
  const n = v.length / 8; let m = 0; for (let k = 0; k < v.length; k += 8) m = Math.max(m, Math.abs(v[k]), Math.abs(v[k + 1]), Math.abs(v[k + 2]));
  const buf = new ArrayBuffer(16 + n * 16 + i.length * 4), dv = new DataView(buf); dv.setUint32(0, n, true); dv.setUint32(4, i.length, true); dv.setFloat32(8, m, true);
  for (let k = 0; k < n; k++) {
    const o = k * 8, [mat, ao, jaw] = split(v[o + 3], v[o + 7]); for (let d = 0; d < 3; d++) dv.setInt16(16 + k * 8 + d * 2, Math.round((v[o + d] / m) * 32767), true); dv.setUint16(16 + k * 8 + 6, Math.round(clamp(jaw, 0, 1) * 65535), true);
    const q = 16 + n * 8 + k * 4; for (let d = 0; d < 3; d++) dv.setInt8(q + d, Math.round(clamp(v[o + 4 + d], -1, 1) * 127));
    const r = 16 + n * 12 + k * 4; dv.setUint8(r, mat); dv.setUint8(r + 1, Math.round(clamp(ao, 0, 1) * 255));
  }
  new Uint32Array(buf, 16 + n * 16).set(i); return Buffer.from(buf);
}
