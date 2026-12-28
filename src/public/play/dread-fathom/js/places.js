// Everything people built along the Mandovi, and where it stands. Shapes come from tools/dread-fathom/mandovi.
// Each: [shape, x, height of its foot, z, way it faces, paint, more]. A front looks along +z; facing the river is
// -PI/2 on the south bank (left of the screen) and +PI/2 on the north bank.
import { V, rng } from './core.js';
import { lineX, south, north, ground, BOXES, POSTS, ISLETS, STAKES, TREES, BEACONS, HOUSE } from './course.js';
const OCHRE = 1, BLUE = 2, RED = 3, GREEN = 4, PINK = 5, NIGHT = 6, BLACK = 7, ORANGE = 8, CREAM = 9, WHITE = 10, L = -Math.PI / 2, R = Math.PI / 2;
export const PLACES = [], CABLES = [], FLOATS = [];
const r = rng(303), put = (part, x, y, z, yaw = 0, paint = WHITE, o = {}) => { const p = { part, x, y, z, yaw, paint, ph: Math.floor(r() * 256), pitch: 0, roll: 0, ...o }; PLACES.push(p); return p; };
// something you can hit: half its width and half its length, turned the way it stands
const box = (x, z, w, l, yaw = 0) => BOXES.push({ x, z, w, l, yaw });
const inland = (z, side, d) => (side > 0 ? south(z) : north(z)) + side * d;

// ---- the power line over the river, and what is left of the old one along the road to Panjim
{
  const at = (x, y, z, yaw) => put('pylon', x, y - 0.4, z, yaw, WHITE), A = at(south(326) + 12, 1, 326, R), B = at(north(334) - 13, 1, 334, R), C = at(south(300) + 170, 4, 296, R), D = at(north(350) - 190, 3, 372, R);
  const tips = (p) => [[-5.2, 22.2], [5.2, 22.2], [-4.6, 27.4], [4.6, 27.4], [0, 34.2]].map(([s, h]) => [p.x + Math.cos(p.yaw) * s, p.y + h, p.z - Math.sin(p.yaw) * s]);
  for (const [p, q, sag] of [[A, B, 8.5], [A, C, 9], [B, D, 9]]) tips(p).forEach((a, i) => CABLES.push({ a, b: tips(q)[i], sag: i === 4 ? sag * 0.8 : sag, w: i === 4 ? 0.02 : 0.034 }));
}
put('tower', south(468) + 86, ground(468, 1, 86) - 0.4, 468, L + 0.3, WHITE);
put('jetty', north(418) - 1.5, 0, 418, R); box(north(418) + 7, 418, 8, 1.3);
// ---- Ribandar: the river has taken the road and the ground floors
const HOUSES = [[552, 'cottage', 33, -1.0, OCHRE], [580, 'house1', 30, -1.5, BLUE], [608, 'house3', 29, -1.4, PINK], [631, 'wrecked', 25, -1.7, CREAM], [657, 'house2', 28, -1.8, OCHRE], [741, 'house2', 29, -1.7, RED], [767, 'house1', 31, -2.0, CREAM], [792, 'house3', 30, -1.7, GREEN], [815, 'cottage', 29, -1.3, WHITE], [843, 'wrecked', 25, -2.0, PINK], [871, 'house1', 30, -2.2, OCHRE], [899, 'house2', 29, -1.9, BLUE], [925, 'house3', 28, -1.7, CREAM], [951, 'cottage', 31, -1.4, GREEN], [981, 'house1', 31, -1.8, PINK], [1009, 'wrecked', 28, -1.8, WHITE]];
const HALF = { house1: [6.6, 7.7], house2: [5.6, 6.2], house3: [5.6, 4.8], cottage: [6, 6.6], wrecked: [4.6, 6.1], terrace1: [5.5, 14], terrace2: [5.5, 14], terrace3: [5.5, 14] }; // half depth, half width
const house = (z, part, x, y, paint, side, lean = 0) => { const yaw = (side > 0 ? L : R) + lean, h = HALF[part]; put(part, x, y, z, yaw, paint); const back = h[0] * 0.92; box(x + side * Math.cos(lean) * back, z - side * Math.sin(lean) * back, h[1], h[0], yaw); };
for (const [z, part, o, y, paint] of HOUSES) house(z, part, lineX(z) + o, y, paint, 1, (r() - 0.5) * 0.10);
// across the water, the lower street: only its walls are left
for (const [z, part, o, y, paint] of [[838, 'wrecked', 31, -2.1, OCHRE], [862, 'house2', 33, -2.6, WHITE], [889, 'cottage', 34, -2.3, PINK], [914, 'wrecked', 30, -2.3, BLUE]]) house(z, part, lineX(z) - o, y, paint, -1, (r() - 0.5) * 0.14);
for (const [z, part, d, paint] of [[622, 'house1', 24, WHITE], [776, 'house2', 26, WHITE], [853, 'house1', 24, PINK], [940, 'house3', 24, WHITE]]) put(part, inland(z, 1, d), ground(z, 1, d) - 0.25, z, L, paint);
put('church', south(700) + 27, ground(700, 1, 30) - 0.15, 700, L, WHITE);
// lamp posts along the drowned road, and the poles that used to feed them
for (let z = 566, i = 0; z < 1040; z += 23.5, i++) { const x = lineX(z) + 21.5 + (r() - 0.5) * 0.8; put('lamp', x, 0.1 - 0.5 * r(), z, L, BLACK, { roll: (r() - 0.5) * 0.12, pitch: (r() - 0.5) * 0.10 }); POSTS.push({ x, z }); }
{ let last = null; for (let z = 556, i = 0; z < 1040; z += 37, i++) { const x = lineX(z) + 23.6, lean = (r() - 0.5) * 0.26, p = put('pole', x, -1.0, z, 0, WHITE, { roll: lean, pitch: (r() - 0.5) * 0.16 }); POSTS.push({ x, z }); const top = [-1, 0, 1].map((s) => [x - Math.sin(lean) * 8.7 + s * 0.95, 7.7 + s * Math.sin(lean) * 0.9, z + Math.sin(p.pitch) * 8.7]); if (last) top.forEach((b, k) => { if (r() < 0.24) CABLES.push({ a: last[k], b: [last[k][0] + 1.5 - 3 * r(), -0.6, last[k][2] + 9 + 7 * r()], sag: 1.6, w: 0.014 }); else CABLES.push({ a: last[k], b, sag: 0.9 + 1.3 * r(), w: 0.014 }); }); last = top; } }
// ---- the bridges at Panjim: the old pair, the new one between and high above them, and the stumps of the one that fell
for (let i = -3; i < 4; i++) for (const z of [1087, 1138]) put('span', -22 + i * 45, 0, z, 0, WHITE);
for (const z of [1087, 1138]) for (const x of [-67, -22, 23, 68]) box(x, z, 2.2, 7.6);
for (const x of [-232, -82, 68, 218]) put('setu', x, 0, 1112.5); for (const x of [-82, 68]) box(x, 1112.5, 4, 8);
for (const [x, y, a] of [[-47, 0, 0.05], [-23.5, -0.9, -0.06], [24.5, -0.2, 0.09], [47, -1.6, -0.03]]) { put('stump', x, y, 1056, a, WHITE, { roll: a * 0.8 }); box(x, 1056, 2.2, 5, a); }
// ---- Panjim: the river front, and the casino ship that broke her moorings
for (let i = 0; i < 6; i++) put('quay' + i, 0, 0, 0, 0, WHITE, { fixed: 1 });
for (let i = 0, z = 1064; z < 1432; z += 29.4, i++) { const d = 17.5, turn = Math.atan2(south(z + 12) - south(z - 12), 24); put('terrace' + (1 + ((i * 2) % 3)), south(z) + d, 0.9, z, L + turn, [OCHRE, WHITE, RED, BLUE, CREAM, GREEN, PINK, WHITE, OCHRE, NIGHT, CREAM, RED, WHITE][i]); }
for (let z = 1050; z < 1434; z += 24) put('lamp', south(z) + 1.6, 1.0, z, L, BLACK);
{ const z = 1322, x = lineX(z) + 37, yaw = 0.07; put('casino', x, -1.4, z, yaw, WHITE, { roll: 0.21, pitch: 0.05 }); box(x, z + 1, 7, 30, yaw); }
for (const [z, d, y] of [[1186, 9, 0.6], [1251, 10, 1.4]]) { const x = south(z) - d; FLOATS.push(put('trawler', x, 0, z, y, z < 1200 ? BLUE : GREEN)); box(x, z, 2.6, 6, y); }
for (const [z, part, d, paint] of [[1148, 'house2', 15, CREAM], [1183, 'cottage', 22, WHITE], [1236, 'house1', 19, OCHRE], [1290, 'cottage', 30, PINK], [1338, 'house3', 21, WHITE], [1392, 'house2', 26, BLUE], [1450, 'cottage', 20, OCHRE]]) put(part, inland(z, -1, d), ground(z, -1, d + 4) - 0.5, z, R, paint);
{ const z = 985, x = lineX(z) - 33; FLOATS.push(put('ferry', x, 0, z, 0.55, ORANGE, { slow: 0.4 })); box(x, z, 4.6, 11, 0.55); } // the last ferry, with nobody at the wheel
{ const z = 1212, x = lineX(z) - 47, yaw = -0.05; put('barge', x, 0, z, yaw, WHITE); box(x, z, 6.9, 31, yaw); }
// ---- the dead fleet: ore barges laid up in the roads. You go between two of them
for (const [z, o, yaw, y, roll, pitch] of [[1528, 45, 0.16, 0, 0, 0], [1596, -34, -0.10, 0.5, 0.02, 0], [1614, 74, 0.32, 0.2, 0, 0], [1700, 17.6, 0.035, 0, -0.025, 0], [1712, -17.8, -0.03, 0.4, 0.03, 0.006], [1782, 62, -0.20, 0, 0, 0], [1806, -52, 0.22, 0.2, -0.05, 0], [1838, 29, 0.10, -3.4, 0.17, -0.15], [1905, -36, -0.32, -0.8, -0.12, 0.05], [1968, 40, 0.45, 0, 0.03, 0]]) { const x = lineX(z) + o; put('barge', x, y, z, yaw, WHITE, { roll, pitch }); box(x, z, 6.9, pitch < -0.1 ? 24 : 31, yaw); }
for (const [z, o] of [[1500, -20], [1562, 21], [1655, -30], [1762, -22], [1772, 27], [1880, 20], [1945, -17], [2004, 22], [2088, -24]]) { const x = lineX(z) + o; FLOATS.push(put('mooring', x, 0, z, r() * 6.28, WHITE)); POSTS.push({ x, z, r: 1.9 }); }
{ const z = 1868, x = lineX(z) - 24; put('trawler', x, -0.7, z, 0.9, RED, { roll: 1.15, pitch: 0.12 }); box(x, z, 2.8, 5, 0.9); }
for (const [z, o, yaw] of [[423, -30, 0.5], [131, 33, 1.2], [676, 20, 0.25]]) FLOATS.push(put('canoe', lineX(z) + o, 0, z, yaw, z > 600 ? BLUE : WHITE));
// ---- the river mouth: the white church under Reis Magos, the long red wall of Aguada, and the light at the end of it
put('church', inland(2104, -1, 33), ground(2104, -1, 40) - 0.6, 2104, R, WHITE); put('house1', inland(2140, -1, 27), ground(2140, -1, 33) - 0.6, 2140, R, WHITE);
for (let i = 0; i < 7; i++) put('fort' + i, 0, 0, 0, 0, WHITE, { fixed: 1 });
{ const x = north(2262) - 5, z = 2261; put('bastion', x, -8.2, z, 0.6); box(x, z, 9, 9); box(x, z, 9, 9, 0.785); }
put('bastion', HOUSE.x, 0, HOUSE.z); put('lighthouse', HOUSE.x, 18.95, HOUSE.z, 0.9, WHITE, { light: 1 }); box(HOUSE.x, HOUSE.z, 9.6, 9.6); box(HOUSE.x, HOUSE.z, 9.6, 9.6, 0.785);
for (const i of ISLETS) if (i.rock) put('rock1', i.x, 0, i.z, i.seed, WHITE, { size: i.r / 5 });
for (const [z, o, k, s] of [[2238, 12, 3, 1], [2296, 7, 3, 1.2], [2342, 6, 2, 0.9], [2420, 7, 3, 1.4], [2486, 6, 2, 1], [2556, 8, 1, 0.9], [2618, 7, 3, 1.1], [2688, 11, 2, 1.1], [2706, 21, 3, 1.5], [2726, 17, 1, 1.0]]) { const x = north(z) + o; put('rock' + k, x, -0.2, z, r() * 6.28, WHITE, { size: s }); ISLETS.push({ x, z, r: 2.4 * s, rock: true, bare: true }); }
for (const [z, o, k, s] of [[2338, 74, 1, 1.3], [2352, 88, 2, 1.3], [2486, 96, 1, 1.6], [2590, 58, 2, 1.2], [2604, 70, 3, 1.5]]) { const x = lineX(z) + o; put('rock' + k, x, -0.3, z, r() * 6.28, WHITE, { size: s }); ISLETS.push({ x, z, r: 4 * s, rock: true, bare: true }); }
for (let i = 0; i < 5; i++) put('stakes' + i, 0, 0, 0, 0, WHITE, { fixed: 1 }); for (const q of STAKES) POSTS.push({ x: q.x, z: q.z, r: 0.1 });
BEACONS.forEach((q, i) => put('beacon', q.x, 0, q.z, i, RED, { beacon: i }));
// no tree grows through a wall
for (let i = TREES.length - 1; i >= 0; i--) { const t = TREES[i]; if (PLACES.some((p) => { const h = HALF[p.part] ?? { church: [16, 9], tower: [5, 5], pylon: [4, 4], bastion: [12, 12] }[p.part]; if (!h || Math.abs(p.z - t.z) > 40) return false; const s = Math.sin(p.yaw), c = Math.cos(p.yaw), dx = t.x - p.x, dz = t.z - p.z, u = dx * c - dz * s, v = dx * s + dz * c + (p.part === 'pylon' || p.part === 'tower' || p.part === 'bastion' ? 0 : h[0]); return Math.abs(u) < h[1] + 1.5 + 2.2 * t.s * (t.c < 8 ? 1 : 0.2) && Math.abs(v) < h[0] + 1.5 + 2.2 * t.s * (t.c < 8 ? 1 : 0.2); })) TREES.splice(i, 1); }
export const matrixOf = (p, y = p.y, tx = 0, tz = 0) => { const k = p.size ?? 1, a = p.yaw, b = p.pitch + tx, c = p.roll + tz, F = [Math.sin(a) * Math.cos(b), -Math.sin(b), Math.cos(a) * Math.cos(b)], x = [Math.cos(a), 0, -Math.sin(a)], u = V.cross(F, x), X = V.add(V.mul(x, Math.cos(c)), V.mul(u, Math.sin(c))), U = V.cross(F, X); return [X[0] * k, U[0] * k, F[0] * k, p.x, X[1] * k, U[1] * k, F[1] * k, y, X[2] * k, U[2] * k, F[2] * k, p.z, 0, 0, 0, 1]; };
