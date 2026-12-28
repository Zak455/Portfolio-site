// How the ski rides. Twelve points under the hull feel the water, which pushes back in three ways: with depth
// (floating), with speed (planing) and with the blow of a landing. The jet only drives while its intake is wet.
import { V, clamp, mix, smooth } from './core.js';
import { wall, lineX } from './course.js';
const G = 9.81, SUB = 3, ease = (k, dt) => 1 - Math.exp(-k * dt);
// across, along, height above the keel, how much it carries, how steeply the hull rises there
const HULL = [[0, 1.62, 0.34, 0.5, 0.32], [0.30, 1.15, 0.21, 0.7, 0.24], [-0.30, 1.15, 0.21, 0.7, 0.24], [0, 0.75, 0.05, 0.9, 0.09], [0.48, 0.35, 0.17, 1, 0.03], [-0.48, 0.35, 0.17, 1, 0.03], [0, -0.15, 0, 1.1, 0], [0.50, -0.65, 0.15, 1.15, 0], [-0.50, -0.65, 0.15, 1.15, 0], [0.50, -1.4, 0.13, 1.1, 0], [-0.50, -1.4, 0.13, 1.1, 0], [0, -1.3, 0, 1.1, 0]];
const RIM = [[0, 1.72, 0.66], [0.42, 1.25, 0.60], [-0.42, 1.25, 0.60], [0.58, 0.5, 0.52], [-0.58, 0.5, 0.52], [0.58, -0.5, 0.46], [-0.58, -0.5, 0.46], [0.54, -1.45, 0.44], [-0.54, -1.45, 0.44]]; // the edge of the deck
const SOON = 0.055; // seconds: the edge at the bow looks this far ahead
const MID = -0.24, FLOAT = 6.3, PLANE = 0.17, BLOW = 0.05, CHOP = 0.55; // where it balances, how hard the water pushes back, and how much of the short chop a hull this long feels
export const EYE = [0, 1.47, -0.56]; // the rider's eyes when nothing is happening
export class Ski {
  constructor(sea) { this.sea = sea; this.h0 = new Float32Array(12); this.h1 = new Float32Array(12); this.reset(0, 0, 25); }
  reset(x, z, speed) { const a = Math.atan2(lineX(z + 12) - x, 12); this.yaw = a; this.pitch = 0.05; this.roll = this.lean = this.steer = 0; this.w = [0, 0, 0]; this.v = [Math.sin(a) * speed, 0, Math.cos(a) * speed]; this.p = [x, this.sea.height(x, z) - 0.06, z]; this.gas = 0.7; this.rev = 0.6; this.wet = 1; this.dig = 0; this.air = 0; this.landed = 0; this.impact = 0; this.slip = 0; this.surge = 0; this.ride = { y: 0, vy: 0, z: 0, vz: 0, x: 0, was: null, at: 0 }; this.axes(); }
  frame(lean) { const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), F = [sy * cp, sp, cy * cp], x = [cy, 0, -sy], y = V.cross(F, x), r = this.roll + lean, c = Math.cos(r), s = Math.sin(r), X = V.add(V.mul(x, c), V.mul(y, s)); return [X, V.cross(F, X), F]; }
  axes() { [this.X, this.U, this.F] = this.frame(this.lean); this.speed = Math.hypot(this.v[0], this.v[2]); }
  at(x, y, z) { const { p, X, U, F } = this; return [p[0] + X[0] * x + U[0] * y + F[0] * z, p[1] + X[1] * x + U[1] * y + F[1] * z, p[2] + X[2] * x + U[2] * y + F[2] * z]; }
  matrix() { const { X, U, F, p } = this; return [X[0], U[0], F[0], p[0], X[1], U[1], F[1], p[1], X[2], U[2], F[2], p[2], 0, 0, 0, 1]; }
  // turn: -1 left, 1 right. push: 1 faster, -1 slower
  step(dt, turn, push, hold = 1) {
    const sea = this.sea, p = this.p, v = this.v, h = dt / SUB, H0 = this.h0, H1 = this.h1; this.steer += (turn - this.steer) * ease(7, dt); this.gas += ((push > 0 ? 1 : push < 0 ? 0.15 : 0.72) * hold - this.gas) * ease(4, dt);
    let [X, U, F] = this.frame(0); for (let i = 0; i < 12; i++) { const [x, z, y] = HULL[i], a = p[0] + X[0] * x + U[0] * y + F[0] * z, b = p[2] + X[2] * x + U[2] * y + F[2] * z; H0[i] = sea.height(a, b, CHOP); H1[i] = sea.height(a + v[0] * dt, b + v[2] * dt, CHOP); }
    const before = this.wet, drive = this.surge; let peak = 0, dig = 0, wet = 0;
    for (let n = 0; n < SUB; n++) {
      [X, U, F] = this.frame(0); const k = (n + 0.5) / SUB, go = v[0] * F[0] + v[2] * F[2]; let up = 0, tip = 0, bank = 0, near = 0; wet = 0;
      for (let i = 0; i < 12; i++) {
        const [x, z, y, area, rise] = HULL[i], d = mix(H0[i], H1[i], k) - (p[1] + X[1] * x + U[1] * y + F[1] * z); if (i > 6) near = Math.max(near, smooth(-0.35, 0, d)); if (d <= 0) continue; const w = Math.min(1, d / 0.10), into = go * (this.pitch + rise) - v[1] - this.w[0] * (z - MID) - this.w[2] * x; // how fast the hull is driven into the water there
        const f = area * clamp(FLOAT * Math.min(d, 0.6) + w * (PLANE * Math.abs(go) + 0.8) * into + (into > 0 ? w * BLOW * into * into : 0), -3.5, 40); up += f; tip += f * (z - MID); bank += f * x; if (i < 3) dig += f / SUB; if (i > 6) wet = Math.max(wet, w);
      }
      up = Math.min(up, 60); peak = Math.max(peak, up); v[1] += (up * U[1] - G * (1 + 0.55 * near)) * h; v[0] += up * U[0] * 0.3 * h; v[2] += up * U[2] * 0.3 * h; p[1] += v[1] * h;
      // the push of the jet lifts the nose, slowing down drops it, and the rider balances what is left
      this.w[0] += (tip / 0.66 + drive * 0.42 - (this.pitch - 0.03) * (wet ? 1 : 3.2)) * h; this.w[0] *= Math.exp(-h * (1.4 + 4.5 * wet)); this.w[2] += (bank / 0.15 - this.roll * 9) * h; this.w[2] *= Math.exp(-h * (2.5 + 8 * wet)); this.pitch = clamp(this.pitch + this.w[0] * h, -0.42, 0.52); this.roll = clamp(this.roll + this.w[2] * h, -0.5, 0.5);
    }
    this.wet = wet; this.dig += (dig - this.dig) * ease(18, dt); this.calm = (this.calm ?? 0) + dt; if (wet < 0.05) this.air += dt; else { const hit = clamp(Math.max((peak - 24) / 42, (this.air - 0.12) * 1.5), 0, 1); if (hit > 0.12 && this.calm > 0.22) { this.landed = hit; this.calm = 0; } this.air = 0; } this.rev += (clamp(this.gas * (wet > 0.05 ? 0.45 + 0.55 * this.speed / 33 : 1.25), 0, 1.25) - this.rev) * ease(wet > 0.05 ? 6 : 14, dt);
    this.lean += (this.steer * 0.36 * smooth(4, 20, this.speed) * (0.3 + 0.7 * wet) - this.lean) * ease(4.2, dt);
    // turning: the jet swings the stern round (+yaw is to the left), the hull carves, and slides if you ask too much of it
    const grip = 0.2 + 0.8 * wet; this.w[1] += (-this.steer * 1.12 * smooth(1, 9, this.speed) * (1.15 - 0.3 * clamp(this.speed / 32, 0, 1)) - this.w[1]) * ease(5 * grip, dt); this.yaw += this.w[1] * dt;
    const f = [Math.sin(this.yaw), Math.cos(this.yaw)], side = [f[1], -f[0]]; let a = v[0] * f[0] + v[2] * f[1], b = v[0] * side[0] + v[2] * side[1]; const top = 4 + 31.5 * this.gas, was = a; a += (top * hold - a) * ease((a < top ? 0.75 : 0.45) * (0.08 + 0.92 * wet), dt) - Math.min(6, Math.abs(b)) * 0.10 * dt * wet; b *= Math.exp(-dt * (2.9 * (1 - 0.42 * Math.abs(this.steer) * this.gas) * wet + 0.05)); v[0] = f[0] * a + side[0] * b; v[2] = f[1] * a + side[1] * b; this.slip = b; this.surge = clamp((a - was) / dt, -14, 14);
    // the current keeps you near the run
    const off = p[0] - lineX(p[2]), far = Math.max(0, Math.abs(off) - 48); if (far) { p[0] -= Math.sign(off) * Math.min(far, 14) * 0.9 * dt; const want = Math.atan2(lineX(p[2] + 60) - p[0], 60), d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += d * Math.min(1.4, far * 0.05) * dt; } if (Math.cos(this.yaw) < 0.1) this.yaw -= Math.sin(this.yaw) * 1.6 * dt;
    p[0] += v[0] * dt; p[2] += v[2] * dt;
    // stone and steel
    this.gap = wall.dist(p[0], p[2]); this.impact = 0; if (this.gap < 0.75) { const g = wall.grad(p[0], p[2]), n = v[0] * g[0] + v[2] * g[1]; p[0] += g[0] * (0.75 - this.gap); p[2] += g[1] * (0.75 - this.gap); if (n < 0) { this.impact = -n; v[0] -= g[0] * n * 1.35; v[2] -= g[1] * n * 1.35; const t = Math.atan2(v[0], v[2]), d = Math.atan2(Math.sin(t - this.yaw), Math.cos(t - this.yaw)); this.yaw += d * 0.35; } }
    const q = wall.post(p[0], p[2]); if (q && q !== this.hitPost) { this.hitPost = q; this.impact = Math.max(this.impact, 4); v[0] *= 0.55; v[2] *= 0.55; this.w[1] += p[0] > q.x ? 0.9 : -0.9; } if (!q) this.hitPost = null; this.axes();
    // the deck never goes under: if a wave would come over an edge, it lifts the ski instead
    let low = -99; for (const [x, y, z] of RIM) { const q = this.at(x, z, y), e = z > 0.4 ? SOON : 0; low = Math.max(low, sea.height(q[0] + v[0] * e, q[2] + v[2] * e) + 0.03 - (q[1] + v[1] * e - p[1])); } if (p[1] < low) { p[1] += (low - p[1]) * ease(20, dt); v[1] += Math.max(0, 1.1 - v[1]) * ease(16, dt); this.w[0] += 1.6 * Math.min(low - p[1], 0.3) * dt * 60 * 0.05; }
    this.rider(dt);
  }
  // the rider is not bolted on: knees and elbows soak up what the hull does, so the head comes after
  rider(dt) {
    const r = this.ride, seat = this.at(...EYE)[1], vs = r.was === null ? 0 : (seat - r.was) / dt, as = r.was === null ? 0 : clamp((vs - r.at) / dt, -70, 70); r.was = seat; r.at = vs; r.vy += (-as * 0.62 - 170 * r.y - 15 * r.vy) * dt; r.y = clamp(r.y + r.vy * dt, -0.20, 0.13); if (Math.abs(r.y) > 0.125) r.vy *= 0.8;
    r.vz += (-this.surge * 0.75 - 62 * r.z - 11 * r.vz) * dt; r.z = clamp(r.z + r.vz * dt, -0.09, 0.10); r.x += (-this.steer * 0.05 - r.x) * ease(4, dt);
  }
  eye() { const r = this.ride; return this.at(EYE[0] + r.x + Math.sin(this.lean) * 0.55, EYE[1] + r.y * 0.9, EYE[2] + r.z); }
  // where a careful rider would steer
  pilot() { const p = this.p, look = 26, tx = lineX(p[2] + look), want = Math.atan2(tx - p[0], look); let d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); const n = [p[0] + this.F[0] * 16, p[2] + this.F[2] * 16], g = wall.dist(n[0], n[1]); if (g < 5) d += wall.grad(n[0], n[1])[0] * 0.25 * (5 - g); return clamp(-d * 2.4, -1, 1); }
}
