// The rescue ski and the rider's gloved arms. Metres; z forward, y up, x to the side; symmetric in x.
// Materials: 0 yellow shell, 1 black rubber, 2 bare metal, 3 lamp glass, 4 glove, 5 dry suit, 6 glove armour, 7 red strap
import { V, SD, clamp, mix, smooth, vnoise, mesh, join } from './clay.mjs';
const s = SD.smin;
const best = (...parts) => parts.reduce((a, b) => (b[0] < a[0] ? b : a));
export const BAR = [[0.10, 0.800, 0.235], [0.445, 0.835, 0.075]], AX = V.norm(V.sub(BAR[1], BAR[0])), GRIP = V.add(BAR[0], V.mul(AX, 0.245));
const UP = V.norm([0, 1, -0.12]), FW = V.norm(V.cross(AX, UP));

function shell(x, y, z) {
  const a = Math.abs(x), t = clamp((z + 0.9) / 2.9, 0, 1), beam = 0.50 * Math.sqrt(Math.max(1e-3, 1 - Math.pow(t, 3.2))), keel = -0.10 + 0.55 * t * t * t, deck = 0.40 + 0.09 * Math.sin(t * 2.6) - 0.10 * smooth(0.55, 1, t);
  const mid = (keel + deck) / 2, half = Math.max(0.03, (deck - keel) / 2), q = Math.pow(Math.pow(a / beam, 3) + Math.pow(Math.abs(y - mid) / half, 3), 1 / 3);
  let hull = Math.max((q - 1) * Math.min(beam, half) * 0.75, z - 1.98, -0.92 - z);
  // a raised spine running into the console, with two intakes cut beside it
  let d = s(hull, SD.ell(a, y, z, [0, 0.44, 0.92], [0.235, 0.20, 0.86]), 0.10);
  d = s(d, SD.cap(a, y, z, [0, 0.50, 0.42], [0, 0.66, 0.24], 0.165, 0.125), 0.10);
  d = -s(-d, SD.ell(a, y, z, [0.285, 0.50, 0.98], [0.055, 0.07, 0.36]), 0.03);
  const seam = Math.abs(a - 0.205 - 0.03 * Math.sin(z * 3)); d += 0.006 * smooth(0.010, 0.002, seam) * smooth(0.40, 0.46, y);
  const bumper = SD.cap(a, y, z, [0.47, 0.30, -0.9], [0.40, 0.36, 1.25], 0.045, 0.030);
  return best([d, a > 0.205 && y > 0.30 ? 1 : 0], [bumper, 1]);
}
function console_(x, y, z) {
  const a = Math.abs(x), pod = SD.slab(a, y * 0.92 + z * 0.39, z * 0.92 - y * 0.39, [0, 0.945, 0.070], [0.150, 0.085, 0.030], 0.028); // tilted toward the rider
  const neck = SD.cap(a, y, z, [0, 0.60, 0.34], [0, 0.76, 0.46], 0.070, 0.045), clampBlock = SD.slab(a, y, z, [0, 0.79, 0.235], [0.085, 0.030, 0.040], 0.018);
  const lampRim = Math.max(SD.cap(a, y, z, [0, 0.735, 0.44], [0, 0.72, 0.54], 0.060, 0.074), z - 0.555), lens = SD.ell(a, y, z, [0, 0.72, 0.55], [0.060, 0.060, 0.018]);
  return best([s(pod, neck, 0.03), 1], [clampBlock, 2], [lampRim, 1], [lens, 3]);
}
const along = (u, h, f) => V.add(GRIP, V.add(V.mul(AX, u), V.add(V.mul(UP, h), V.mul(FW, f))));
const FINGERS = [-0.040, -0.0135, 0.0130, 0.0380].map((u, i) => { const r = [0.0118, 0.0126, 0.0122, 0.0108][i], reach = [1, 1.05, 1.0, 0.88][i]; return { r, p: [along(u * 0.92, 0.030, -0.040), along(u, 0.0365, 0.004 * reach), along(u, 0.018, 0.035 * reach), along(u, -0.014, 0.033), along(u * 0.98, -0.031, 0.010)] }; });
const WRIST = along(0.010, 0.004, -0.108), ELBOW = [0.56, 0.62, -0.40];
function bars(x, y, z) {
  const a = Math.abs(x), tube = Math.min(SD.cap(a, y, z, [0, 0.795, 0.245], BAR[0], 0.0125, 0.0125), SD.cap(a, y, z, BAR[0], BAR[1], 0.0125, 0.0125));
  const g0 = V.add(BAR[0], V.mul(AX, 0.165)), u = V.dot(V.sub([a, y, z], g0), AX), grip = SD.cap(a, y, z, g0, BAR[1], 0.0172, 0.0172) + 0.0010 * Math.sin(u * 420), end = SD.cap(a, y, z, BAR[1], V.add(BAR[1], V.mul(AX, 0.010)), 0.0215, 0.0215);
  const lever = s(SD.cap(a, y, z, along(-0.115, 0.004, 0.026), along(-0.055, 0.002, 0.062), 0.0075, 0.0065), SD.cap(a, y, z, along(-0.055, 0.002, 0.062), along(0.060, -0.004, 0.066), 0.0065, 0.0055), 0.01), pod = SD.cap(a, y, z, along(-0.118, 0.004, 0.0), along(-0.088, 0.004, 0.0), 0.025, 0.023);
  return best([tube, 2], [grip, 1], [end, 2], [lever, 2], [pod, 1]);
}
function glove(x, y, z) {
  const p = [Math.abs(x), y, z], [a] = p; let palm = SD.cap(a, y, z, along(-0.026, 0.017, -0.046), along(0.028, 0.017, -0.046), 0.0235, 0.0225);
  palm = s(palm, SD.cap(a, y, z, along(-0.014, 0.012, -0.076), along(0.020, 0.012, -0.076), 0.0245, 0.0225), 0.02); palm = s(palm, SD.cap(a, y, z, along(0.004, 0.006, -0.092), WRIST, 0.030, 0.0275), 0.022);
  let fingers = 1; for (const f of FINGERS) { let d = 1; for (let i = 0; i < 4; i++) d = s(d, SD.cap(a, y, z, f.p[i], f.p[i + 1], f.r * (1.10 - 0.06 * i), f.r * (1.04 - 0.06 * i)), 0.004); d += 0.0012 * smooth(0.006, 0.0, Math.abs(V.dot(V.sub(p, f.p[1]), FW) - 0.012)); fingers = Math.min(fingers, d); }
  const thumb = s(SD.cap(a, y, z, along(-0.036, 0.006, -0.066), along(-0.064, 0.000, -0.026), 0.0165, 0.0140), SD.cap(a, y, z, along(-0.064, 0.000, -0.026), along(-0.056, -0.022, 0.012), 0.0138, 0.0115), 0.010);
  const fold = 0.0012 * vnoise(a * 90, y * 90, z * 60), hand = s(s(palm, fingers, 0.011), thumb, 0.012) + fold;
  let armour = 1; FINGERS.forEach((f, i) => { armour = Math.min(armour, SD.ell(a, y, z, V.add(f.p[0], V.mul(UP, 0.0095)), [0.0108, 0.0075, 0.0165])); }); const plate = SD.ell(a, y, z, along(0.004, 0.037, -0.074), [0.026, 0.0075, 0.019]);
  return best([hand, 4], [Math.min(armour, plate), 6]);
}
function sleeve(x, y, z) {
  const a = Math.abs(x), p = [a, y, z], d = V.norm(V.sub(ELBOW, WRIST)), t = V.dot(V.sub(p, WRIST), d), cuff = SD.cap(a, y, z, V.add(WRIST, V.mul(d, 0.004)), V.add(WRIST, V.mul(d, 0.062)), 0.0345, 0.0395) + 0.0014 * Math.sin(t * 380), strap = SD.cap(a, y, z, V.add(WRIST, V.mul(d, 0.024)), V.add(WRIST, V.mul(d, 0.036)), 0.0385, 0.0390);
  const wr = 0.0045 * Math.sin(t * 74 + 5 * vnoise(a * 16, y * 16, z * 16)) * smooth(0.03, 0.10, t) + 0.004 * vnoise(a * 34, y * 34, z * 24); return best([cuff, 4], [strap, 7], [SD.cap(a, y, z, V.add(WRIST, V.mul(d, 0.055)), ELBOW, 0.040, 0.066) + wr, 5]);
}
// both sides from one: only x > 0 is meshed
const mirror = (m) => { const v = m.v.slice(); for (let k = 0; k < v.length; k += 8) { v[k] *= -1; v[k + 4] *= -1; } return { v, i: m.i }; };
export function ski() {
  const near = [0.01, 0.03, 0.07], hand = mesh(glove, [0.18, 0.72, -0.10], [0.46, 0.90, 0.22], 0.0034, [0.006, 0.014, 0.03]), arm = mesh(sleeve, [0.26, 0.52, -0.52], [0.68, 0.92, 0.10], 0.0062, near), bar = mesh(bars, [-0.012, 0.74, -0.01], [0.48, 0.89, 0.30], 0.0040, near);
  return join([mesh(shell, [-0.60, -0.16, -0.98], [0.60, 0.80, 2.06], 0.020, [0.03, 0.08, 0.2]), mesh(console_, [-0.21, 0.56, 0.10], [0.21, 1.00, 0.60], 0.0072, near), bar, mirror(bar), hand, mirror(hand), arm, mirror(arm)]);
}
