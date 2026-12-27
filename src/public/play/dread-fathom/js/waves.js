// The sea: a wind spectrum turned into a moving surface with inverse Fourier transforms.
// Three tiles of different size carry the long swell, the chop and the ripples. The long one is also
// worked out here on the processor, so the ski and the monsters ride the same water you see.
import { rng } from './core.js';
const G = 9.81, TAU = Math.PI * 2;
export const TILES = [223, 41.3, 7.9];          // metres
const CUT = [0, TAU / 9, TAU / 1.9, 1e9];       // each tile only holds its own range of wave numbers
const WIND = 10.5, HEAD = 0.55, HEIGHT = 0.52;  // wind speed, where the waves run to (radians from +z), spread of the swell in metres
const PULL = [1.25, 0.95, 0.7];                 // how far crests are pulled together
export const PULLS = PULL;

function energy(kx, kz) { // Pierson-Moskowitz, fanned out around the wind, plus an older swell from the side
  const k2 = kx * kx + kz * kz; if (k2 < 1e-9) return 0; const k = Math.sqrt(k2), a = Math.atan2(kx, kz);
  const fan = (d, n) => Math.max(0, Math.cos((a - d) / 2)) ** n, kp = G / (WIND * WIND) * 0.75;
  const wind = 0.0055 / (k2 * k2) * Math.exp(-1.25 * (kp / k) ** 2) * (0.93 * fan(HEAD, k < 0.7 ? 9 : 4) * 0.75 + 0.05);
  const swell = 0.9 * Math.exp(-(((k - 0.105) / 0.022) ** 2)) * fan(HEAD - 1.0, 40);
  return (wind + swell) * Math.exp(-k2 * 0.00001);
}
// starting amplitudes for one tile, n by n: real and imaginary parts
function seed(tile, n) {
  const L = TILES[tile], dk = TAU / L, r = rng(77 + tile * 13), h = new Float32Array(n * n * 2), half = 32; let sum = 0;
  // drawn from the middle outwards, so a small grid and a big one start from the same waves
  const at = (i, j) => { const kx = i * dk, kz = j * dk, k = Math.hypot(kx, kz), u = Math.sqrt(-Math.log(1 - r())), v = TAU * r(); if (k < CUT[tile] || k >= CUT[tile + 1] || Math.abs(i) >= n / 2 || Math.abs(j) >= n / 2) return; const e = Math.sqrt(energy(kx, kz) * 0.5) * dk * u, o = (((j + n) % n) * n + ((i + n) % n)) * 2; h[o] = e * Math.cos(v); h[o + 1] = e * Math.sin(v); sum += 2 * e * e; };
  if (tile === 0) for (let j = -half; j <= half; j++) for (let i = -half; i <= half; i++) at(i, j); else for (let j = -n / 2; j < n / 2; j++) for (let i = -n / 2; i < n / 2; i++) at(i, j);
  if (tile === 0) { const k = HEIGHT / Math.sqrt(sum); for (let i = 0; i < h.length; i++) h[i] *= k; } return h;
}
// everything the graphics card needs: three tiles side by side, h0(k) and h0(-k)
export function spectrum(n) {
  const out = new Float32Array(3 * n * n * 4);
  for (let c = 0; c < 3; c++) { const h = seed(c, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = (j * n + i) * 2, b = (((n - j) % n) * n + ((n - i) % n)) * 2, o = (j * 3 * n + c * n + i) * 4; out[o] = h[a]; out[o + 1] = h[a + 1]; out[o + 2] = h[b]; out[o + 3] = h[b + 1]; } }
  return out;
}
const N = 128, DK = TAU / TILES[0];
const COS = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos((TAU * i) / N)), SIN = Float64Array.from({ length: N / 2 }, (_, i) => Math.sin((TAU * i) / N)), FLIP = Uint16Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 0; b < 7; b++) r |= ((i >> b) & 1) << (6 - b); return r; });
function line(re, im, o, step) { // one transform in place
  for (let i = 0; i < N; i++) { const j = FLIP[i]; if (j > i) { const a = o + i * step, b = o + j * step; let t = re[a]; re[a] = re[b]; re[b] = t; t = im[a]; im[a] = im[b]; im[b] = t; } }
  for (let s = 1; s < N; s *= 2) for (let k = 0; k < s; k++) { const c = COS[(k * N) / (2 * s)], d = SIN[(k * N) / (2 * s)]; for (let i = k; i < N; i += 2 * s) { const a = o + i * step, b = a + s * step, x = re[b] * c - im[b] * d, y = re[b] * d + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
export class Sea {
  constructor() {
    this.t = 0; this.amp = 1; this.at = NaN; const h = seed(0, N); this.modes = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = (j * N + i) * 2, b = (((N - j) % N) * N + ((N - i) % N)) * 2; if (!h[a] && !h[a + 1] && !h[b] && !h[b + 1]) continue; const x = (i < N / 2 ? i : i - N) * DK, z = (j < N / 2 ? j : j - N) * DK, k = Math.hypot(x, z); this.modes.push([j * N + i, h[a], h[a + 1], h[b], h[b + 1], x / k, z / k, Math.sqrt(G * k)]); }
    this.rows = [...new Set(this.modes.map((m) => Math.floor(m[0] / N)))]; [this.h, this.x, this.z, this.q] = [0, 0, 0, 0].map(() => new Float32Array(N * N));
  }
  fresh() {
    if (this.at === this.t) return; this.at = this.t; const { h, x, z, q } = this; h.fill(0); x.fill(0); z.fill(0); q.fill(0);
    for (const [i, a, b, c, d, u, v, w] of this.modes) { const p = w * this.t, C = Math.cos(p), S = Math.sin(p), re = a * C + b * S + c * C - d * S, im = b * C - a * S - c * S - d * C; h[i] = re * (1 - u); x[i] = im * (1 - u); z[i] = -im * v; q[i] = re * v; }
    for (const j of this.rows) { line(h, x, j * N, 1); line(z, q, j * N, 1); } for (let i = 0; i < N; i++) { line(h, x, i, N); line(z, q, i, N); }
  }
  height(px, pz) { // undo the sideways pull of the crests, then read the height
    this.fresh(); const K = N / TILES[0], { h, x, z } = this, s = PULL[0] * this.amp; let u = px, v = pz, y = 0;
    for (let n = 0; n < 3; n++) { const a = u * K, b = v * K, i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, i0 = i & 127, i1 = (i + 1) & 127, j0 = (j & 127) * N, j1 = ((j + 1) & 127) * N, w0 = (1 - f) * (1 - g), w1 = f * (1 - g), w2 = (1 - f) * g, w3 = f * g; if (n === 2) { y = h[j0 + i0] * w0 + h[j0 + i1] * w1 + h[j1 + i0] * w2 + h[j1 + i1] * w3; break; } u = px - s * (x[j0 + i0] * w0 + x[j0 + i1] * w1 + x[j1 + i0] * w2 + x[j1 + i1] * w3); v = pz - s * (z[j0 + i0] * w0 + z[j0 + i1] * w1 + z[j1 + i0] * w2 + z[j1 + i1] * w3); }
    return y * this.amp;
  }
}
