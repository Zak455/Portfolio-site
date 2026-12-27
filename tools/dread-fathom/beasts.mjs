// The three sea monsters of Dread Fathom, sculpted in code: heads and jaws as distance fields, bodies,
// limbs, teeth and suckers as swept tubes. Straight pose: z forward out of the snout, 0 at the back of
// the skull, negative down the body. The game bends them along a moving spine.
import { V, SD, clamp, mix, smooth, rng, vnoise, mesh, join } from './clay.mjs';
const BEASTS = [{ L: 27, S: 1.6, hinge: [-0.10, 0.10] }, { L: 9.5, S: 2.2, hinge: [-0.35, 0.22] }, { L: 20.5, S: 1, hinge: [0, 0] }];
class Clay {
  constructor() { this.v = []; this.i = []; }
  pt(p, n, m, ao = 1, jaw = 0) { this.v.push(p[0], p[1], p[2], jaw, n[0], n[1], n[2], m + 0.9 * clamp(ao, 0.02, 1)); return this.v.length / 8 - 1; }
  grid(o, nu, nv) { for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = o + i * (nv + 1) + j, b = a + nv + 1; this.i.push(a, b, b + 1, a, b + 1, a + 1); } }
  // c(t) centre line, r(t, angle) radius (or [x, y] radii)
  tube(c, r, nt, na, m, ao = () => 1, jaw = 0) {
    const o = this.v.length / 8, P = [], C = []; let up = null;
    for (let i = 0; i <= nt; i++) { const t = i / nt, p = c(t), d = V.norm(V.sub(c(Math.min(1, t + 0.01)), c(Math.max(0, t - 0.01)))); if (!up) up = Math.abs(d[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0]; up = V.norm(V.sub(up, V.mul(d, V.dot(up, d)))); const s = V.cross(up, d); C.push(p); for (let j = 0; j <= na; j++) { const a = j / na * 2 * Math.PI, q = r(t, a), [x, y] = q.length ? q : [q, q]; P.push(V.add(p, V.add(V.mul(s, Math.sin(a) * x), V.mul(up, Math.cos(a) * y)))); } }
    const w = na + 1; for (let i = 0; i <= nt; i++) for (let j = 0; j <= na; j++) { const p = P[i * w + j], du = V.sub(P[Math.min(nt, i + 1) * w + j], P[Math.max(0, i - 1) * w + j]), dv = V.sub(P[i * w + (j + 1) % na], P[i * w + (j + na - 1) % na]); let n = V.cross(du, dv); if (V.len(n) < 1e-9) n = V.sub(p, C[Math.max(0, i - 1)]); n = V.norm(n); if (V.dot(n, V.sub(p, C[i])) < 0) n = V.mul(n, -1); this.pt(p, n, m, ao(i / nt, j / na * 2 * Math.PI), jaw); }
    this.grid(o, nt, na);
  }
  // open sheet; e(u, v) is 1 at the root and 0 at the free edge
  sheet(f, nu, nv, m, e = () => 1, nn) { const o = this.v.length / 8, h = 1e-3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, w = j / nv, p = f(u, w), n = nn ?? V.norm(V.cross(V.sub(f(u + h, w), f(u - h, w)), V.sub(f(u, w + h), f(u, w - h)))); this.pt(p, n, m, e(u, w), p[3] ?? 0); } this.grid(o, nu, nv); }
  ball(c, r, m, k = 14, jaw = 0, ao = () => 1) { this.tube(t => [c[0], c[1], c[2] + r * Math.cos(Math.PI * (1 - t)) * 0.999], t => Math.max(1e-4, r * Math.sin(Math.PI * t)), k, k + 4, m, ao, jaw); }
  horn(a, b, c, r, m, k = 8, jaw = 0, na = 10, pw = 0.8) { this.tube(t => { const s = 1 - t; return [0, 1, 2].map(i => a[i] * s * s + 2 * b[i] * s * t + c[i] * t * t); }, t => r * Math.pow(1 - t, pw) + 0.0015, k, na, m, t => t, jaw); }
  // a tooth and the gum it grows out of
  gum(M, q, r, dir, jaw) { this.tube(t => M([q[0], q[1] + dir * mix(-0.045, 0.034, t), q[2]]), t => r * (1.02 + 0.95 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, t * 1.6 - 0.6), 2)))), 7, 11, 4, t => 0.75 - 0.35 * t, jaw); }
  tooth(M, x, y, z, l, r, dir, lean, jaw) { const q = [x, y, z]; this.horn(M([q[0], q[1] - dir * 0.05, q[2]]), M([q[0] + lean * 0.5, q[1] + dir * l * 0.55, q[2] + l * 0.18]), M([q[0] - lean, q[1] + dir * l, q[2] - l * 0.30]), r, 3, 9, jaw, 12, 0.62); this.gum(M, q, r, dir, jaw); }
  both(f) { for (const s of [-1, 1]) f(s, p => [p[0] * s, p[1], p[2], ...p.slice(3)]); }
  out(S = 1) { const v = new Float32Array(this.v); for (let i = 0; i < v.length; i += 8) { v[i] *= S; v[i + 1] *= S; v[i + 2] *= S; } return { v, i: new Uint32Array(this.i) }; }
}
// distance field to mesh, in the monsters' vertex format
function sculpt(f, lo, hi, h, S, jaw) { const m = mesh(f, lo, hi, h, [0.05, 0.12, 0.26, 0.50]); for (let i = 0; i < m.v.length; i += 8) { const ao = m.v[i + 3]; m.v[i] *= S; m.v[i + 1] *= S; m.v[i + 2] *= S; m.v[i + 3] = jaw; m.v[i + 7] += 0.9 * ao; } return m; }
const sph = (x, y, z, c, r) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r, cut = (a, b, k) => -SD.smin(-a, b, k), fold = (x, y, z) => { const q = 1 - Math.abs(vnoise(x, y, z)) * 1.6; return q > 0 ? q * q * q : 0; };
// a lid: part of a ring round the eye, squashed so it hoods it
function lidRing(x, y, z, c, e, R, r, sq) { const dx = x - c[0], dy = y - c[1], dz = z - c[2], h = dx * e[0] + dy * e[1] + dz * e[2], px = dx - h * e[0], py = (dy - h * e[1]) / sq, pz = dz - h * e[2], q = Math.hypot(px, py, pz) - R; return (Math.hypot(q, h - 0.01) - r) * sq; }
// ---- giant marine reptile, somewhere between a mosasaur and a crocodile
const sLip = z => -0.055 + 0.022 * Math.sin(z * 4.3 + 0.7) + 0.030 * smooth(1.5, 2.2, z) - 0.035 * smooth(0.55, 0.1, z), EYE0 = [0.418, 0.262, 0.80], EYED = V.norm([0.86, 0.16, 0.48]);
function serpentSkull(x, y, z) {
  const a = Math.abs(x), s = SD.smin; let d = SD.ell(a, y, z, [0, 0.13, 0.12], [0.54, 0.37, 0.80]); d = s(d, SD.ell(a, y, z, [0, 0.10, 0.98], [0.40, 0.255, 0.92]), 0.24); d = s(d, SD.cap(a, y, z, [0.0, 0.05, 1.2], [0, 0.03, 2.08], 0.225, 0.150), 0.16);
  d = s(d, SD.cap(a, y, z, [0.30, 0.01, 0.55], [0.115, 0.00, 2.06], 0.095, 0.072), 0.09); d = s(d, SD.ell(a, y, z, [0.40, 0.05, -0.02], [0.21, 0.36, 0.52]), 0.14); d = s(d, SD.cap(a, y, z, [0, -0.04, -1.0], [0, 0.0, 0.0], 0.60, 0.53), 0.26);
  d = s(d, SD.cap(a, y, z, [0.27, 0.375, 0.44], [0.315, 0.345, 0.98], 0.070, 0.050), 0.09); d = s(d, SD.cap(a, y, z, [0.02, 0.36, 0.55], [0.0, 0.205, 1.75], 0.045, 0.03), 0.12); d = s(d, sph(a, y, z, [0.385, 0.245, 0.80], 0.135), 0.09);
  d = cut(d, sph(a, y, z, V.add(EYE0, V.mul(EYED, 0.055)), 0.098), 0.02); d = s(d, lidRing(a, y, z, V.add(EYE0, V.mul(EYED, 0.035)), EYED, 0.098, 0.024, 0.66), 0.018); // eye, hooded
  d = cut(d, SD.ell(a, y, z, [0.085, 0.185, 1.80], [0.022, 0.035, 0.062]), 0.03); // nostril slits
  const jowl = smooth(0.55, 0.1, z) * smooth(0.25, -0.1, y), nk = smooth(0.15, -0.35, z); d += 0.022 * fold(a * 3.1 + 2, y * 5.5, z * 3.6 + y * 2) * (0.35 + 0.65 * Math.max(jowl, nk)) + 0.010 * fold(a * 8, y * 9 + 4, z * 7) + 0.018 * vnoise(x * 2.1 + 7, y * 2.3, z * 2.1) + 0.006 * vnoise(x * 13, y * 13, z * 13); d += 0.016 * Math.sin(z * 26 + 3 * vnoise(a * 2, y * 2, 3)) * nk * smooth(0.3, -0.2, y);
  d -= 0.012 * Math.max(0, Math.cos(z * 41)) * smooth(0.10, 0.0, Math.abs(y - sLip(z) - 0.05)) * smooth(0.3, 0.6, z); // swellings over the tooth roots
  const lip = Math.max(y - sLip(z), 0.10 - z), cav = SD.ell(a, y, z, [0, -0.09, 0.85], [0.255, 0.170, 1.16]), hole = Math.min(lip, cav); return [cut(d, hole, 0.022), hole < 0.018 && z > -0.3 ? 4 : 0];
}
function serpentJaw(x, y, z) {
  const a = Math.abs(x), s = SD.smin; let d = s(SD.cap(a, y, z, [0.41, -0.17, -0.04], [0.26, -0.20, 1.00], 0.165, 0.105), SD.cap(a, y, z, [0.26, -0.20, 1.00], [0.07, -0.185, 1.94], 0.105, 0.098), 0.06); d = s(d, SD.ell(a, y, z, [0, -0.27, 0.80], [0.32, 0.105, 1.06]), 0.10); d = s(d, SD.ell(a, y, z, [0, -0.26, -0.08], [0.47, 0.28, 0.62]), 0.18); d = s(d, sph(a, y, z, [0, -0.19, 1.93], 0.10), 0.07);
  const pouch = smooth(1.25, 0.2, z) * smooth(-0.20, -0.34, y); d += 0.017 * Math.sin(a * 46 + 2.2 * vnoise(x * 1.5, 1, z * 1.6)) * pouch + 0.018 * fold(a * 3.4, y * 5, z * 3.2 + 5) + 0.009 * fold(a * 8 + 3, y * 9, z * 7) + 0.014 * vnoise(x * 2.4 + 3, y * 2.4, z * 2.4) + 0.006 * vnoise(x * 13 + 5, y * 13, z * 13); d -= 0.012 * Math.max(0, Math.cos(z * 41 + 1.5)) * smooth(0.10, 0.0, Math.abs(y + 0.15)) * smooth(0.3, 0.6, z);
  const cv = SD.ell(a, y, z, [0, -0.06, 0.90], [0.205, 0.130, 1.04]), top = -(y + 0.100 - 0.018 * Math.sin(z * 4.3 + 0.7)); d = cut(d, top, 0.022); d = cut(d, cv, 0.03); let m = top < 0.016 || cv < 0.02 ? 4 : 0;
  const tg = SD.ell(a, y, z, [0, -0.165 + 0.02 * Math.sin(z * 3), 0.72], [0.105 * (1 - 0.25 * smooth(0.9, 1.5, z)), 0.040, 0.78]) + 0.006 * vnoise(x * 9, y * 9, z * 9); if (tg < d) { d = tg; m = 4; } return [d, m];
}
const edgeX = (f, y, z) => { let a = 0, b = 1.6; for (let i = 0; i < 18; i++) { const c = (a + b) / 2; f(c, y, z)[0] < 0 ? a = c : b = c; } return a; };
// where the flesh starts above (dir -1: tooth hangs down) or below a point in the mouth
const root = (f, x, z, dir) => { let y = dir < 0 ? -0.36 : 0.16; for (let i = 0; i < 230; i++) { if (f(x, y, z)[0] < 0.004) return y; y -= dir * 0.004; } return dir < 0 ? -0.05 : -0.12; };
const knots = (K, s) => { let i = 0; while (i < K.length - 2 && s > K[i + 1][0]) i++; const [a, x] = K[i], [b, y] = K[i + 1], t = clamp((s - a) / (b - a), 0, 1), p = (K[i - 1] ?? [2 * a - b, x])[1], q = (K[i + 2] ?? [0, y])[1], u = (y - p) / 2, v = (q - x) / 2; return ((2 * t - 3) * t * t + 1) * x + ((t - 2) * t + 1) * t * u + (3 - 2 * t) * t * t * y + (t - 1) * t * t * v; };
const BODY0 = [[0, 0.56], [0.09, 0.66], [0.19, 0.93], [0.30, 1.04], [0.42, 0.88], [0.54, 0.56], [0.66, 0.36], [0.80, 0.23], [0.92, 0.12], [1, 0.03]], bodyR = s => knots(BODY0, clamp(s, 0, 1)); // s: 0 neck, 1 tail
function serpentRest() {
  const k = new Clay(), r = rng(31), B = BEASTS[0], L = B.L / B.S;
  k.both((sd, M) => {
    // teeth: conical, bent back, uneven, one or two missing
    for (let i = 0; i < 15; i++) { if (sd > 0 ? i === 6 : i === 9) continue; const z = 2.10 - i * 0.108, y = sLip(z), x = Math.max(0.035 + i * 0.016, edgeX(serpentSkull, y + 0.05, z) - 0.052), l = (i === 0 ? 0.11 : i < 9 ? 0.155 : 0.12) * (0.72 + 0.5 * r()); k.tooth(M, x, root(serpentSkull, x, z, -1), z, l, 0.018 + l * 0.115, -1, 0.012 + 0.02 * r(), 0); }
    for (let i = 0; i < 14; i++) { if (sd > 0 ? i === 10 : i === 4) continue; const z = 1.955 - i * 0.108, x = Math.max(0.04 + i * 0.014, edgeX(serpentJaw, -0.16, z) - 0.052), l = (i === 0 ? 0.12 : i < 8 ? 0.145 : 0.11) * (0.72 + 0.5 * r()); k.tooth(M, x, root(serpentJaw, x, z, 1), z, l, 0.018 + l * 0.115, 1, 0.012 + 0.02 * r(), 1); }
    for (let i = 0; i < 6; i++) k.tooth(M, 0.085 + 0.006 * i, root(serpentSkull, 0.085 + 0.006 * i, 0.98 - i * 0.075, -1), 0.98 - i * 0.075, 0.055, 0.013, -1, 0.0, 0); // second row on the palate, as mosasaurs had
    k.ball(M(EYE0), 0.098, 5, 22);
    k.sheet((u, w) => M([0.415 - 0.05 * w - 0.13 * Math.sin(Math.PI * u) * (1 - 0.3 * w), mix(0.01, -0.17, u), -0.20 + 0.63 * w - 0.16 * w * Math.sin(Math.PI * u), smooth(0.12, 0.88, u)]), 18, 10, 4, () => 0.8, [sd, 0, 0]); // skin at the corner of the mouth
    // paddles: thick at the root, five buried fingers, trailing edge thin
    for (const [s0, l, c0, y] of [[0.205, 2.55, 0.46, -0.42], [0.50, 1.75, 0.34, -0.22]]) { const R = bodyR(s0), z = -s0 * L; k.tube(t => M([R * 0.62 + l * t * (1 - 0.10 * t), y - 0.50 * t - 0.30 * t * t, z - 0.15 * t - 1.15 * t * t]), (t, a) => { const w = Math.sin(Math.PI * Math.pow(clamp(t * 0.93 + 0.07, 0, 1), 0.62)), c = c0 * (0.55 + 0.75 * w) * Math.sqrt(Math.max(1 - Math.pow(t, 5), 0.0004)); return [c, 0.02 + (0.24 * (1 - t) + 0.045) * Math.sqrt(Math.max(1 - Math.pow(t, 5), 0)) * (1 + 0.20 * Math.cos(Math.asin(Math.sin(a)) * 9) * smooth(0.25, 0.6, t))]; }, 34, 30, 0, t => 0.6 + 0.4 * smooth(0, 0.25, t)); }
  });
  for (const [x0, z0, x1, z1] of [[0.23, 0.62, 0.21, 0.60], [-0.20, 1.02, -0.17, 1.10], [0.13, 1.46, 0.10, 1.38], [-0.08, 1.70, -0.10, 1.76], [-0.26, 0.40, -0.25, 0.44]]) k.sheet((u, w) => { const th = 0.0045 * (0.35 + 2.2 * Math.pow(Math.abs(u - 0.5) * 2, 3)); return [mix(x0, x1, u) + (w - 0.5) * th * 2, mix(0.04, -0.15, u), mix(z0, z1, u), u]; }, 14, 2, 9, () => 1, [0, 0, 1]); // strings of water
  // body: deep chest, folded neck, muscle down the flank, a low keel of scutes along the back
  k.tube(t => [0, -0.02 - 0.10 * smooth(0.05, 0.3, t) * (1 - smooth(0.4, 0.7, t)), -0.30 - t * (L - 0.30)], (t, a) => {
    const z = 0.30 + t * (L - 0.30), s = z / L, R = bodyR(s), c = Math.cos(a), sa = Math.sin(a), nk = smooth(0.16, 0.02, s), tr = smooth(0.10, 0.22, s) * smooth(0.60, 0.42, s); let k1 = 1 + 0.030 * vnoise(sa * 1.6 + 5, c * 1.6, z * 0.9) + 0.012 * vnoise(sa * 4, c * 4, z * 2.8);
    k1 -= 0.030 * nk * fold(sa * 2.2, c * 2.2 + 3, z * 4.2) + 0.012 * tr * (0.5 + 0.5 * Math.sin(z * 8.5 + Math.abs(a - Math.PI) * 1.4)) * smooth(0.75, 0.2, Math.abs(c)) + 0.040 * Math.exp(-(((Math.abs(a - Math.PI) - 1.75) / 0.20) ** 2)) * smooth(0.45, 0.60, s); // ribs, then the groove between the tail muscles
    const kl = Math.pow(Math.max(c, 0), 40), q = Math.abs(((z * 3.4) % 1) - 0.35); k1 += kl * (0.035 + 0.060 * smooth(0.5, 0.05, q)) * smooth(0.02, 0.12, s) * (0.6 / Math.max(R, 0.25)) * (1 - smooth(0.85, 1, s)); return [R * mix(0.98, 0.62, smooth(0.5, 0.85, s)) * k1, R * mix(c < 0 ? 0.90 : 0.98, 1.18, smooth(0.5, 0.85, s)) * k1];
  }, 330, 72, 0, (t, a) => 1 - 0.30 * smooth(0.1, -0.9, Math.cos(a)));
  // tail fin: the big lobe follows the bent-down tail, a softer one stands above it
  for (const [y0, y1, z0, z1, c, up] of [[0.02, 1.25, 0.80, 0.955, 0.62, 1], [-0.02, -1.45, 0.84, 0.990, 0.52, -1]]) k.tube(t => [0.02 * Math.sin(t * 5), mix(y0, y1, t), -L * mix(z0, z1, Math.pow(t, 0.8)) - 0.0], (t, a) => { const w = Math.sqrt(Math.max(1 - Math.pow(t, 4), 0.0004)); return [0.018 + 0.085 * (1 - t) * w, c * mix(0.42, 1.08, smooth(0, 0.42, t)) * (1 - 0.52 * smooth(0.35, 1, t)) * w]; }, 24, 22, 0, t => 0.7 + 0.3 * t);
  return k.out(B.S);
}
// ---- the maw: a deep-sea anglerfish the size of a van
const EYE1 = [0.462, 0.690, 0.782], EYEM = V.norm([0.62, 0.25, 0.74]);
function mawSkull(x, y, z) {
  const a = Math.abs(x), s = SD.smin; let d = SD.ell(a, y, z, [0, 0.16, -0.34], [0.92, 0.84, 1.22]); d = s(d, SD.ell(a, y, z, [0, 0.46, 0.40], [0.58, 0.40, 0.62]), 0.32); d = s(d, SD.cap(a, y, z, [0.84, -0.14, 0.16], [0.50, 0.08, 0.98], 0.150, 0.105), 0.16); d = s(d, SD.cap(a, y, z, [0.50, 0.08, 0.98], [0, 0.15, 1.17], 0.105, 0.10), 0.10); d = s(d, sph(a, y, z, [0.42, 0.665, 0.70], 0.165), 0.12); d = s(d, SD.cap(a, y, z, [0.20, 0.84, 0.10], [0.50, 0.80, 0.70], 0.060, 0.045), 0.12); d = s(d, SD.cap(a, y, z, [0.62, 0.62, -0.2], [0.80, 0.10, 0.10], 0.09, 0.07), 0.16);
  d = cut(d, sph(a, y, z, V.add(EYE1, V.mul(EYEM, 0.045)), 0.072), 0.02); d = s(d, lidRing(a, y, z, V.add(EYE1, V.mul(EYEM, 0.030)), EYEM, 0.064, 0.026, 0.72), 0.03);
  d += 0.050 * vnoise(x * 2.2 + 4, y * 2.4, z * 2.2) + 0.045 * fold(x * 1.9, y * 3.0 + 2, z * 1.9) + 0.012 * fold(x * 5.0 + 1, y * 6.2, z * 4.8) - 0.035 * smooth(0.50, 0.85, vnoise(x * 7.5, y * 7.5 + 8, z * 7.5)) + 0.010 * vnoise(x * 15, y * 15, z * 15); // slack skin, warts
  const lip = Math.max(y - (0.0 + 0.10 * smooth(0.2, 1.1, z) + 0.02 * vnoise(x * 5, 2, z * 5)), 0.20 - z), cav = SD.ell(a, y, z, [0, -0.07, 0.34], [0.61, 0.41, 0.90]), h = Math.min(lip, cav); return [cut(d, h, 0.04), h < 0.034 ? 4 : 0];
}
function mawJaw(x, y, z) {
  const a = Math.abs(x), s = SD.smin; let d = SD.cap(a, y, z, [0.88, -0.30, 0.08], [0.60, -0.42, 1.10], 0.165, 0.125); d = s(d, SD.cap(a, y, z, [0.60, -0.42, 1.10], [0, -0.40, 1.46], 0.125, 0.12), 0.10); d = s(d, SD.ell(a, y, z, [0, -0.62, 0.42], [0.84, 0.40, 1.03]), 0.18); d = s(d, SD.cap(a, y, z, [0, -0.50, 1.50], [0, -0.68, 1.42], 0.07, 0.04), 0.10); d += 0.040 * vnoise(x * 2.6 + 1, y * 2.6, z * 2.6) + 0.045 * fold(x * 2.0 + 3, y * 2.8, z * 1.8) + 0.012 * fold(x * 5.0, y * 6.0 + 4, z * 4.8) - 0.030 * smooth(0.50, 0.85, vnoise(x * 7.5 + 5, y * 7.5, z * 7.5)) + 0.010 * vnoise(x * 15 + 2, y * 15, z * 15);
  const top = y + 0.27 + 0.02 * vnoise(x * 5 + 4, 2, z * 5), cav = SD.ell(a, y, z, [0, -0.28, 0.42], [0.72, 0.42, 0.97]), h = Math.min(-top, cav); let m = h < 0.034 ? 4 : 0; d = cut(d, h, 0.04); const tg = SD.ell(a, y, z, [0, -0.62, 0.40], [0.26, 0.10, 0.66]) + 0.015 * vnoise(x * 8, y * 8, z * 8); if (tg < d) { d = tg; m = 4; } return [d, m];
}
function mawRest() {
  const k = new Clay(), r = rng(77), B = BEASTS[1], L = B.L / B.S;
  k.both((sd, M) => {
    const fang = (x, y, z, l, w, dir, jaw) => { const wob = (r() - 0.5) * 0.24 * l / 0.4; k.horn(M([x, y - dir * 0.03, z]), M([x + 0.05 + wob, y + dir * l * 0.5, z + 0.05 + l * 0.12]), M([x - 0.05 + wob, y + dir * l, z - 0.03 - l * 0.30]), w, 3, 10, jaw, 10, 0.66); k.gum(M, [x, y - dir * 0.012, z], w * 0.82, dir, jaw); };
    // two loose rows along the curve of each jaw: long ones lean in, short ones fill between
    const arc = (P, t) => { const q = 1 - t; return [0, 1].map(i => P[0][i] * q * q * q + 3 * P[1][i] * q * q * t + 3 * P[2][i] * q * t * t + P[3][i] * t * t * t); }, UP = [[0.0, 1.10], [0.40, 1.14], [0.58, 0.86], [0.78, 0.30]], LOW = [[0.0, 1.44], [0.50, 1.46], [0.70, 1.02], [0.86, 0.28]];
    for (let i = 0; i < 13; i++) { const u = (i + 0.4 + 0.5 * r()) / 13, big = i % 3 === 1, [x, z] = arc(UP, u), n = big ? 0.95 : 0.985, l = (big ? 0.36 + 0.24 * r() : 0.12 + 0.16 * r()) * (1 - 0.45 * u); fang(x * n, root(mawSkull, x * n, z * n, -1), z * n, l, 0.013 + l * 0.056, -1, 0); }
    for (let i = 0; i < 13; i++) { const u = (i + 0.3 + 0.5 * r()) / 13, big = i % 3 === 0, [x, z] = arc(LOW, u), n = big ? 0.95 : 0.980, l = (big ? 0.44 + 0.26 * r() : 0.14 + 0.18 * r()) * (1 - 0.5 * u); fang(x * n, root(mawJaw, x * n, z * n, 1), z * n, l, 0.014 + l * 0.056, 1, 1); }
    k.ball(M(EYE1), 0.066, 5, 18); k.sheet((u, w) => M([0.86 - 0.20 * w * w - 0.13 * Math.sin(Math.PI * u) * w, mix(0.12, -0.40, u), -0.62 + 1.42 * w - 0.24 * w * Math.sin(Math.PI * u), smooth(0.12, 0.88, u)]), 20, 16, 4, () => 0.6, [sd, 0, 0]);
    const f = (u, w) => { const q = -0.55 + 1.5 * u; return M([0.76 + 0.78 * w * Math.cos(q * 0.6) * (0.9 + 0.1 * Math.cos(u * 11 * Math.PI) * w), 0.02 - 0.30 * u + 0.42 * w * Math.sin(0.5 - q), -0.95 - 0.30 * u - 0.62 * w * (0.6 + 0.5 * u)]); }; k.sheet(f, 66, 8, 2, (u, w) => 1 - w); for (let i = 0; i <= 11; i++) k.horn(f(i / 11, -0.05), f(i / 11, 0.5), f(i / 11, 1.0), 0.026, 8, 7);
    for (let i = 0; i < 54; i++) { const q = 0.25 + r() * 2.5, z = -1.9 + r() * 2.5, R = 0.80 * Math.sqrt(Math.max(0.05, 1 - ((z + 0.34) / 1.7) ** 2)), p = [Math.sin(q) * R * 1.02, 0.16 + Math.cos(q) * R * 0.92, z], l = 0.03 + 0.11 * r() * r(); k.horn(M(p), M([p[0] * 1.06, p[1] * 1.05 + 0.02, z - l * 0.7]), M([p[0] * 1.08, p[1] * 1.05 - 0.03, z - l * 1.6]), 0.010 + l * 0.08, 0, 4, 0, 5); } // threads of loose skin
  });
  for (const [x0, z0, x1, z1] of [[0.42, 0.95, 0.38, 1.02], [-0.30, 1.10, -0.36, 1.18], [0.12, 1.12, 0.05, 1.30], [-0.55, 0.62, -0.58, 0.70], [0.60, 0.50, 0.62, 0.58]]) k.sheet((u, w) => { const th = 0.0050 * (0.35 + 2.4 * Math.pow(Math.abs(u - 0.5) * 2, 3)); return [mix(x0, x1, u) + (w - 0.5) * th * 2, mix(0.02, -0.33, u), mix(z0, z1, u), u]; }, 14, 2, 9, () => 1, [0, 0, 1]);
  k.tube(t => [0, 0.10 * (1 - t), -0.75 - t * (L - 0.95)], (t, a) => { const R = 0.80 * Math.pow(1 - t, 0.72) + 0.11, z = t * 4, w = 1 + 0.05 * vnoise(Math.sin(a) * 2, Math.cos(a) * 2, z * 1.6) - 0.045 * fold(Math.sin(a) * 2.4, Math.cos(a) * 2.4, z * 1.9); return [R * 0.86 * w, R * w]; }, 90, 48, 0, (t, a) => 1 - 0.3 * smooth(0.1, -0.9, Math.cos(a)));
  const tail = (u, w) => { const q = (u - 0.5) * 1.7; return [0.05 * Math.sin(u * 22) * w, Math.sin(q) * 1.05 * w, -L + 0.34 - Math.cos(q) * 0.80 * w * (0.90 + 0.10 * Math.cos(u * 18 * Math.PI))]; }; k.sheet(tail, 72, 6, 2, (u, w) => 1 - w, [1, 0, 0]); for (let i = 0; i <= 9; i++) k.horn(tail(i / 9, 0), tail(i / 9, 0.5), tail(i / 9, 1.0), 0.030, 8, 7);
  const back = (u, w) => [0.03 * Math.sin(u * 17) * w, 0.62 - 0.38 * u + (0.42 - 0.12 * u) * w * (0.9 + 0.1 * Math.cos(u * 14 * Math.PI)), -1.75 - 1.05 * u - 0.30 * w]; k.sheet(back, 56, 5, 2, (u, w) => 1 - w, [1, 0, 0]); for (let i = 0; i <= 7; i++) k.horn(back(i / 7, -0.1), back(i / 7, 0.5), back(i / 7, 1.0), 0.028, 8, 6);
  k.tube(t => [0, -0.10, -0.95 + 1.10 * t], (t, q) => { const w = 1 + 0.03 * vnoise(Math.sin(q) * 3, Math.cos(q) * 3, t * 4); return [(0.80 - 0.05 * t * t) * w, (Math.cos(q) > 0 ? 0.78 - 0.14 * t : 0.76 - 0.05 * t) * w]; }, 14, 40, 0, () => 0.5); // throat skin behind the hinge
  k.sheet((u, w) => { const q = u * 6.28318, R = 0.83 * w; return [Math.sin(q) * R * 0.84, 0.08 + Math.cos(q) * R * 0.98, -0.84 + 0.10 * w * w + 0.03 * vnoise(Math.sin(q) * w * 5, Math.cos(q) * w * 5, 2)]; }, 28, 6, 4, () => 0.3, [0, 0, 1]); // back of the gullet
  // rod and lamp
  k.tube(t => { const s = 1 - t; return [0.05 * Math.sin(t * 7) * t, 0.80 * s * s * s + 1.72 * 3 * s * s * t + 2.02 * 3 * s * t * t + 1.60 * t * t * t, 0.40 * s * s * s + 0.30 * 3 * s * s * t + 1.42 * 3 * s * t * t + 1.90 * t * t * t]; }, (t, a) => (0.062 * Math.pow(1 - t, 0.8) + 0.013) * (1 + 0.10 * Math.sin(t * 60)), 44, 10, 0); k.tube(t => [0.033, 1.63 - 0.27 * t, 1.905], (t, a) => 0.140 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.7) + 0.012, 18, 18, 6, t => smooth(0.0, 0.45, t)); for (let i = 0; i < 9; i++) { const q = i * 0.7, l = 0.10 + 0.16 * r(); k.horn([0.033 + 0.03 * Math.cos(q), 1.43, 1.905 + 0.03 * Math.sin(q)], [0.033 + 0.10 * Math.cos(q), 1.38 - l * 0.4, 1.905 + 0.10 * Math.sin(q)], [0.033 + 0.05 * Math.cos(q + 1), 1.40 - l * 1.3, 1.905 + 0.07 * Math.sin(q + 1)], 0.009, 8, 6, 0, 5); }
  return k.out(B.S);
}
// ---- one arm of something much larger
const armR = s => 0.92 * Math.pow(1 - s, 0.80) + 0.05;
function krakenArm() {
  const k = new Clay(), L = BEASTS[2].L, r = rng(9);
  // round back, flat gripping face with a thin web of skin down each edge
  k.tube(t => [0, 0, -t * L], (t, a) => { const R = armR(t), c = Math.cos(a), sa = Math.sin(a), z = t * L, web = Math.exp(-(((Math.abs(a - Math.PI) - 1.05) / 0.17) ** 2)), under = smooth(-0.15, -0.75, c); let q = 1 + 0.045 * vnoise(sa * 1.7, c * 1.7, z * 0.9) - 0.030 * fold(sa * 2.2, c * 2.2, z * 2.1) - 0.018 * (0.5 + 0.5 * Math.sin(z * 7 + 3 * vnoise(sa, c, z * 0.5))) * (1 - under); q += 0.16 * web * (1 + 0.35 * vnoise(sa * 3, 5, z * 1.8)); return [R * q, R * q * (1 - 0.26 * under)]; }, 220, 40, 0, (t, a) => 1 - 0.50 * smooth(-0.1, -0.8, Math.cos(a)));
  k.ball([0, 0, -L], 0.046, 0, 6); let z = 1.1; for (let i = 0; z < L - 0.30; i++) { const s = z / L, R = armR(s); for (const sd of [-1, 1]) { const q = R * 0.335 * (0.86 + 0.26 * r()), zz = z + (sd > 0 ? q * 1.05 : 0), tl = (r() - 0.5) * 0.35, ax = V.norm([sd * 0.40 + (r() - 0.5) * 0.2, -0.88, tl]), c = [sd * R * 0.40, -R * 0.60, -zz], prof = [[0.62, -0.10], [0.74, 0.14], [1.0, 0.36], [1.04, 0.47], [0.95, 0.54], [0.80, 0.50], [0.66, 0.34], [0.50, 0.14], [0.30, -0.08], [0, -0.20]], u = V.norm(V.cross(ax, [0, 0, 1])), w = V.cross(ax, u), o = k.v.length / 8; prof.forEach(([a, h], j) => { const A = prof[Math.max(0, j - 1)], D = prof[Math.min(prof.length - 1, j + 1)], nr = D[1] - A[1], na = -(D[0] - A[0]); for (let e = 0; e <= 12; e++) { const g = e / 12 * 6.28318, wb = 1 + 0.05 * Math.sin(g * 3 + i) + 0.03 * Math.sin(g * 7 + i * 2), dir = V.add(V.mul(u, Math.cos(g)), V.mul(w, Math.sin(g))); k.pt(V.add(c, V.add(V.mul(dir, a * q * wb), V.mul(ax, h * q * 1.1))), V.norm(V.add(V.mul(dir, nr), V.mul(ax, na))), 7, [0.35, 0.5, 0.85, 1, 1, 0.8, 0.5, 0.35, 0.2, 0.08][j]); } }); k.grid(o, prof.length - 1, 12); } z += R * 0.335 * 2.15; }
  return k.out(1);
}
export const BEAST_PARTS = [[0, () => sculpt(serpentSkull, [-0.80, -0.75, -0.80], [0.80, 0.62, 2.35], 0.0235, 1.6, 0)], [0, () => sculpt(serpentJaw, [-0.75, -0.66, -0.72], [0.75, 0.05, 2.14], 0.0235, 1.6, 1)], [0, serpentRest], [1, () => sculpt(mawSkull, [-1.20, -0.95, -1.70], [1.20, 1.20, 1.50], 0.0320, 2.2, 0)], [1, () => sculpt(mawJaw, [-1.20, -1.20, -0.75], [1.20, 0.0, 1.80], 0.0320, 2.2, 1)], [1, mawRest], [2, krakenArm]];
export function beastJoin(all) { const j = join(all), at = []; let q = 0; all.forEach((p, i) => { const k = BEAST_PARTS[i][0]; at[k] ??= { first: q, count: 0 }; at[k].count += p.i.length; q += p.i.length; }); return { ...j, at }; }
