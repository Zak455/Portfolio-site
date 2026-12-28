// The run: down the Mandovi on a monsoon evening, from the mangroves of Chorao past flooded Ribandar, under the
// bridges at Panjim, through the laid up ore barges and out over the bar to the lighthouse at Aguada.
// z runs downriver, toward the sea. +x is the south bank (left on the screen), -x the north bank.
import { V, clamp, mix, smooth, rng, vnoise } from './core.js';
export const END = 2560, HOUSE = { x: -46, z: 2712 };
export const lineX = (z) => 15 * Math.sin(z / 175) * smooth(0, 150, z) + 7 * Math.sin(z / 71 + 1) * smooth(60, 220, z) * (1 - 0.6 * smooth(760, 820, z) * (1 - smooth(1300, 1380, z)));
export const BEACONS = [[240, 7], [530, -8], [850, 3], [1175, -4], [1560, 9], [1930, -9], [2310, 5]].map(([z, o]) => ({ x: lineX(z) + o, z }));
const R = rng(41), pick = (a, b) => a + (b - a) * R(), along = (z, pts) => { let i = 0; while (i < pts.length - 2 && z > pts[i + 1][0]) i++; return mix(pts[i][1], pts[i + 1][1], smooth(pts[i][0], pts[i + 1][0], z)); };
// ---- the two banks: how far they stand from the line you ride
const SOUTH = [[-200, 40], [120, 52], [430, 46], [560, 40], [700, 38], [1010, 40], [1080, 70], [1400, 78], [1520, 104], [1900, 128], [2100, 210], [2400, 420], [2800, 900]], NORTH = [[-200, 38], [150, 44], [360, 58], [540, 50], [760, 64], [1040, 72], [1150, 84], [1420, 88], [1560, 96], [1880, 104], [2080, 78], [2300, 62], [2560, 66], [2700, 60], [2760, 90], [2820, 300], [2900, 900]];
const wiggle = (z, s) => 4.5 * vnoise(z / 41, s, 2.2) + 1.8 * vnoise(z / 13, s, 7.7);
export const south = (z) => lineX(z) + along(z, SOUTH) + wiggle(z, 1.5) * (1 - smooth(1040, 1090, z) * (1 - smooth(1400, 1460, z)));
export const north = (z) => lineX(z) - along(z, NORTH) - wiggle(z, 8.5);
export const SHORE = new Float32Array(3200 * 2); for (let i = 0; i < 3200; i++) { SHORE[i * 2] = south(i - 200); SHORE[i * 2 + 1] = north(i - 200); }
const bank = (x, z) => { const i = clamp(Math.round(z) + 200, 0, 3199) * 2; return Math.min(SHORE[i] - x, x - SHORE[i + 1]); };
// places cut level for something to stand on: side, z, how far in, how high, half as long and half as deep as the flat part
const FLAT = [[1, 468, 90, 9.5, 9, 10], [1, 700, 45, 3.4, 12, 19], [-1, 2104, 48, 17, 11, 18], [-1, 2140, 33, 14.5, 9, 8]], QUAY = [1046, 1436], FORT = [2262, 2716];
const between = ([a, b], z, k) => smooth(a - k, a, z) * (1 - smooth(b, b + k, z));
// how high the land stands, some way in from the water
export function ground(z, side, d) {
  const mud = d < 0 ? 0.11 * d : 0.16 * Math.min(d, 7) + 0.012 * Math.max(0, d - 7), hill = side < 0 ? smooth(1960, 2120, z) * (15 * smooth(5, 16, d) + 26 * smooth(18, 120, d)) + smooth(1040, 1200, z) * (1 - smooth(1500, 1700, z)) * 13 * smooth(20, 90, d) : 4 * smooth(30, 160, d) * (1 - smooth(1900, 2200, z));
  let y = -0.25 + mud + hill * (0.85 + 0.3 * vnoise(z / 60, d / 40, side)) + 0.25 * vnoise(z / 7, d / 5, side * 3) * smooth(-2, 4, d);
  if (side > 0) y = mix(y, d < 0.3 ? -2.6 : d < 14 ? 0.55 : Math.min(y, 1.02), between(QUAY, z, 0.5)); else y = mix(y, d < 1.2 ? -2.6 : 6.6 + 0.4 * smooth(3, 14, d) + 1.1 * smooth(14, 18, d) + 30 * smooth(17, 120, d) * (0.85 + 0.3 * vnoise(z / 60, d / 40, 5)), between(FORT, z, 0.5));
  for (const [s, z0, d0, h, a, b] of FLAT) if (s === side) y = mix(y, h, 1 - smooth(1, 1.9, Math.max(Math.abs(z - z0) / a, Math.abs(d - d0) / b))); return y;
}
// ---- what stands in the water
export const ISLETS = [[128, -21, 4.5], [186, 24, 6.5], [292, -25, 6], [338, 16, 3.4], [396, -15, 3.4], [446, 24, 6.5], [482, -28, 5], [2395, 27, 5], [2470, -26, 6]].map(([z, o, r], i) => ({ x: lineX(z) + o, z, r, rock: z > 2000, seed: i * 7.3 }));
export const STAKES = []; for (const [row, [z, o, n, a]] of [[95, 24, 12, 0.35], [250, -26, 14, -0.3], [365, 27, 11, 0.5], [560, -30, 15, -0.2], [2020, 34, 9, 0.3]].entries()) for (let i = 0; i < n; i++) STAKES.push({ row, x: lineX(z) + o + Math.sin(a) * i * 2.1 + pick(-0.15, 0.15), z: z + Math.cos(a) * i * 2.1, h: pick(0.9, 2.1), lean: pick(-0.16, 0.16) });
const boxD = (b, x, z) => { const c = Math.cos(b.yaw || 0), s = Math.sin(b.yaw || 0), dx = x - b.x, dz = z - b.z, u = Math.abs(dx * c - dz * s) - b.w, v = Math.abs(dx * s + dz * c) - b.l; return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(0, Math.max(u, v)); };
export const BOXES = [], POSTS = [], PLACES = [];
export const wall = {
  // metres to the nearest solid thing (thin posts are left out: see post())
  dist(x, z) { let d = Math.min(99, bank(x, z) + 1.5); for (const r of ISLETS) if (Math.abs(r.z - z) < 60) d = Math.min(d, Math.hypot(x - r.x, z - r.z) - r.r); for (const b of BOXES) if (Math.abs(b.z - z) < 60 + b.l) d = Math.min(d, boxD(b, x, z)); return d; },
  grad(x, z) { const e = 0.25, a = this.dist(x + e, z) - this.dist(x - e, z), b = this.dist(x, z + e) - this.dist(x, z - e), l = Math.hypot(a, b) || 1; return [a / l, b / l]; },
  post(x, z) { for (const p of POSTS) if (Math.abs(p.z - z) < 3 && Math.hypot(p.x - x, p.z - z) < (p.r ?? 0.3) + 0.45) return p; for (const p of BEACONS) if (Math.hypot(p.x - x, p.z - z) < 1.5) return p; return null; },
};
// ---- trees. Each: x, y, z, size, which card, a tint, mirrored or not, how deep in the wood it stands
// cards: 0 to 3 mangroves on stilts, 4 and 5 broad trees, 6 low growth at the water's edge, 7 drowned snag, 8 to 11 coconut palms
export const TREES = [];
{
  const r = rng(77), put = (x, y, z, s, c, deep = 0) => TREES.push({ x, y, z, s, c, tint: r(), flip: r() < 0.5 ? 1 : 0, deep }), any = (...a) => a[Math.floor(r() * a.length)], one = (z, side, d, s, c, deep) => put((side > 0 ? south(z) : north(z)) + side * d, ground(z, side, d) - 0.12 * s, z, s, c, deep);
  const wild = (z, side) => side > 0 ? 1 - smooth(545, 590, z) * (1 - smooth(1440, 1500, z)) : 1 - 0.55 * smooth(1060, 1120, z) * (1 - smooth(1400, 1500, z)); // how much of the bank is still mangrove
  for (const side of [1, -1]) for (let z = -90; z < 2760; z += 5.2) {
    const w = wild(z, side), open = side > 0 && z > 2080, far = Math.abs((side > 0 ? south(z) : north(z)) - lineX(z)) > 170; if (open || far) continue; const cliff = side < 0 && z > 2090, j = () => z + (r() - 0.5) * 5;
    if (!cliff && r() < w * 0.85) one(j(), side, -0.6 + 1.6 * r(), 0.75 + 0.45 * r(), 6, 0);
    if (!cliff && r() < w * 0.92) one(j(), side, 1.5 + 3 * r(), 0.72 + 0.4 * r(), any(0, 1, 2, 3), 0.1);
    if (!cliff && r() < w * 0.8) one(j(), side, 7.5 + 4 * r(), 0.95 + 0.45 * r(), any(0, 1, 2, 3, 4), 0.45);
    if (r() < 0.55 * w + 0.2) one(j(), side, 13 + 7 * r(), 0.85 + 0.5 * r(), any(4, 5, 4, 5, 8, 9, 10, 11), 0.6);
    if (r() < 0.7) one(j(), side, 23 + 12 * r(), 1.0 + 0.5 * r(), any(4, 5, 5, 4, 10, 8), 0.8);
    if (r() < (side < 0 && z > 540 ? 0.5 : 0.3)) one(j(), side, 40 + 50 * r(), 1.2 + 0.6 * r(), any(4, 5, 8, 10), 0.8);
    if (!cliff && r() < 0.10) one(j(), side, 3 + 5 * r(), 0.85 + 0.35 * r(), any(8, 9, 10, 11), 0.05); // a palm leaning out over the water
  }
  for (const i of ISLETS) if (!i.rock) for (let n = Math.round(i.r * 1.1); n > 0; n--) { const a = r() * 6.283, q = Math.sqrt(r()) * i.r * 0.55; put(i.x + Math.cos(a) * q, -0.15, i.z + Math.sin(a) * q, 0.55 + 0.35 * r(), n === 1 && r() < 0.5 ? 7 : any(0, 1, 2, 3, 6), 0.1); }
  for (const [z, o] of [[58, 30], [410, 34], [470, -40], [600, -44], [1010, -52], [1985, -60], [2050, 60]]) put(lineX(z) + o, -0.5, z, 0.9 + 0.3 * r(), 7, 0);
}
// ---- the land itself, as strips along each bank
const CUTS = [-16, -9, -5, -2.5, -0.8, 0.2, 0.9, 2.5, 5, 8, 12, 15, 19, 24, 30, 38, 48, 60, 75, 95, 120, 160, 220, 330];
export function strip(side, z0, z1) { const p = [], n = [], u = [], ix = [], w = CUTS.length, dz = 4, N = Math.round((z1 - z0) / dz), at = (z, d) => [(side > 0 ? south(z) : north(z)) + side * d, d < -10 ? -2.6 : ground(z, side, d), z]; for (let i = 0; i <= N; i++) for (const d of CUTS) { const z = z0 + i * dz, q = at(z, d), a = V.sub(at(z + 1, d), at(z - 1, d)), b = V.sub(at(z, d + 1), at(z, d - 1)), m = V.norm(V.cross(a, b)); p.push(...q); n.push(...(m[1] < 0 ? V.mul(m, -1) : m)); u.push(q[0], q[2]); } for (let i = 0; i < N; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, c = a + w; ix.push(a, a + 1, c + 1, a, c + 1, c); } return { p, n, u, ix }; }
export const HOUSE_LAMP = [HOUSE.x, 32.36, HOUSE.z];
