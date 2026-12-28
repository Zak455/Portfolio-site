// The water: a wind spectrum turned into a moving surface with inverse Fourier transforms.
// Three tiles of different size carry the long swell, the chop and the ripples, each with its own strength,
// so a sheltered river and the open sea come from the same waves. The first two tiles are also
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
  if (tile < 2) for (let j = -half; j <= half; j++) for (let i = -half; i <= half; i++) at(i, j); else for (let j = -n / 2; j < n / 2; j++) for (let i = -n / 2; i < n / 2; i++) at(i, j);
  if (tile === 0) { const k = HEIGHT / Math.sqrt(sum); for (let i = 0; i < h.length; i++) h[i] *= k; } return h;
}
// everything the graphics card needs: three tiles side by side, h0(k) and h0(-k)
export function spectrum(n) {
  const out = new Float32Array(3 * n * n * 4);
  for (let c = 0; c < 3; c++) { const h = seed(c, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = (j * n + i) * 2, b = (((n - j) % n) * n + ((n - i) % n)) * 2, o = (j * 3 * n + c * n + i) * 4; out[o] = h[a]; out[o + 1] = h[a + 1]; out[o + 2] = h[b]; out[o + 3] = h[b + 1]; } }
  return out;
}
// one transform in place, for a grid of n
const table = (n) => ({ n, cos: Float64Array.from({ length: n / 2 }, (_, i) => Math.cos((TAU * i) / n)), sin: Float64Array.from({ length: n / 2 }, (_, i) => Math.sin((TAU * i) / n)), flip: Uint16Array.from({ length: n }, (_, i) => { let r = 0; for (let b = 1; b < n; b *= 2) r = (r << 1) | (i & b ? 1 : 0); return r; }) });
function line({ n, cos, sin, flip }, re, im, o, step) {
  for (let i = 0; i < n; i++) { const j = flip[i]; if (j > i) { const a = o + i * step, b = o + j * step; let t = re[a]; re[a] = re[b]; re[b] = t; t = im[a]; im[a] = im[b]; im[b] = t; } }
  for (let s = 1; s < n; s *= 2) for (let k = 0; k < s; k++) { const c = cos[(k * n) / (2 * s)], d = sin[(k * n) / (2 * s)]; for (let i = k; i < n; i += 2 * s) { const a = o + i * step, b = a + s * step, x = re[b] * c - im[b] * d, y = re[b] * d + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
class Tile {
  constructor(tile, n) {
    const h = seed(tile, n), dk = TAU / TILES[tile]; this.n = n; this.k = n / TILES[tile]; this.pull = PULL[tile]; this.tab = table(n); this.modes = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = (j * n + i) * 2, b = (((n - j) % n) * n + ((n - i) % n)) * 2; if (!h[a] && !h[a + 1] && !h[b] && !h[b + 1]) continue; const x = (i < n / 2 ? i : i - n) * dk, z = (j < n / 2 ? j : j - n) * dk, k = Math.hypot(x, z); this.modes.push([j * n + i, h[a], h[a + 1], h[b], h[b + 1], x / k, z / k, Math.sqrt(G * k)]); }
    this.rows = [...new Set(this.modes.map((m) => Math.floor(m[0] / n)))]; [this.h, this.x, this.z, this.q] = [0, 0, 0, 0].map(() => new Float32Array(n * n));
  }
  fresh(t) {
    const { h, x, z, q, n, tab } = this; h.fill(0); x.fill(0); z.fill(0); q.fill(0);
    for (const [i, a, b, c, d, u, v, w] of this.modes) { const p = w * t, C = Math.cos(p), S = Math.sin(p), re = a * C + b * S + c * C - d * S, im = b * C - a * S - c * S - d * C; h[i] = re * (1 - u); x[i] = im * (1 - u); z[i] = -im * v; q[i] = re * v; }
    for (const j of this.rows) { line(tab, h, x, j * n, 1); line(tab, z, q, j * n, 1); } for (let i = 0; i < n; i++) { line(tab, h, x, i, n); line(tab, z, q, i, n); }
  }
  // adds height and sideways pull at one spot to o, k times as strong
  read(px, pz, o, k) {
    const { n, h, x, z } = this, m = n - 1, a = px * this.k, b = pz * this.k, i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, i0 = i & m, i1 = (i + 1) & m, j0 = (j & m) * n, j1 = ((j + 1) & m) * n, A = j0 + i0, B = j0 + i1, C = j1 + i0, D = j1 + i1, w0 = (1 - f) * (1 - g), w1 = f * (1 - g), w2 = (1 - f) * g, w3 = f * g, s = this.pull * k;
    o[0] += k * (h[A] * w0 + h[B] * w1 + h[C] * w2 + h[D] * w3); o[1] += s * (x[A] * w0 + x[B] * w1 + x[C] * w2 + x[D] * w3); o[2] += s * (z[A] * w0 + z[B] * w1 + z[C] * w2 + z[D] * w3);
  }
}
export class Sea {
  constructor() { this.t = 0; this.amp = [1, 1, 1]; this.at = NaN; this.tiles = [new Tile(0, 128), new Tile(1, 64)]; this.o = [0, 0, 0]; }
  height(px, pz, k = 1) { // k: how much of the chop to count. Undo the sideways pull of the crests, then read the height
    if (this.at !== this.t) { this.at = this.t; for (const c of this.tiles) c.fresh(this.t); }
    const o = this.o, [A, B] = this.tiles, a = this.amp[0], b = this.amp[1] * k; let u = px, v = pz; for (let n = 0; ; n++) { o[0] = o[1] = o[2] = 0; A.read(u, v, o, a); B.read(u, v, o, b); if (n === 3) return o[0]; u = px - o[1]; v = pz - o[2]; }
  }
}
