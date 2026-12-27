// How the ski rides: a hull that the water holds up at eight points, a jet behind it, and a keel that grips less the harder you turn.
import { V, clamp, mix, smooth } from './core.js';
import { wall, lineX, END } from './course.js';
const KEEL = [[0, 1.9, 0.28], [0, 1.2, 0.02], [0.4, 0.9, 0.06], [-0.4, 0.9, 0.06], [0.45, 0, 0], [-0.45, 0, 0], [0.4, -0.9, 0], [-0.4, -0.9, 0]]; // across, along, height of the hull there
const DRAFT = 0.10, SINK = 0.13; // how deep it sits, and how much deeper a wave can ever push it
const ease = (k, dt) => 1 - Math.exp(-k * dt);
export class Ski {
  constructor(sea) { this.sea = sea; this.reset(0, 0, 25); }
  reset(x, z, speed) { const a = Math.atan2(lineX(z + 12) - x, 12); this.yaw = a; this.pitch = this.roll = this.lean = this.steer = 0; this.w = [0, 0, 0]; this.v = [Math.sin(a) * speed, 0, Math.cos(a) * speed]; this.p = [x, this.sea.height(x, z), z]; this.gas = 0.7; this.h = null; this.wet = 1; this.air = 0; this.landed = 0; this.impact = 0; this.scrape = 0; this.axes(); }
  axes() { const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch); this.F = [sy * cp, sp, cy * cp]; const x = [cy, 0, -sy], y = V.cross(this.F, x), r = this.roll + this.lean, c = Math.cos(r), s = Math.sin(r); this.X = V.add(V.mul(x, c), V.mul(y, s)); this.U = V.cross(this.F, this.X); this.speed = Math.hypot(this.v[0], this.v[2]); }
  at(x, y, z) { return V.add(this.p, V.add(V.mul(this.X, x), V.add(V.mul(this.U, y), V.mul(this.F, z)))); }
  // as drawn: tipped by a little nod around the rider's head
  matrix(nod = 0) { const C = Math.cos(nod), S = Math.sin(nod), X = this.X, F = V.add(V.mul(this.F, C), V.mul(this.U, S)), U = V.add(V.mul(this.U, C), V.mul(this.F, -S)), p = V.add(this.at(0, 1.17, -0.58), V.add(V.mul(U, -1.17), V.mul(F, 0.58))); return [X[0], U[0], F[0], p[0], X[1], U[1], F[1], p[1], X[2], U[2], F[2], p[2], 0, 0, 0, 1]; }
  // turn: -1 left, 1 right. push: 1 faster, -1 slower
  step(dt, turn, push, hold = 1) {
    // read the water where the ski is about to be, so it climbs a wave instead of driving into it
    const sea = this.sea, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), p = this.p, v = this.v, H = (x, z, t) => sea.height(p[0] + v[0] * t + cy * x + sy * z, p[2] + v[2] * t - sy * x + cy * z), hb = H(0, 1.6, 0.05), hs = H(0, -0.9, 0.05), hl = H(0.5, 0.2, 0.03), hr = H(-0.5, 0.2, 0.03);
    this.steer += (turn - this.steer) * ease(7, dt); this.gas += ((push > 0 ? 1 : push < 0 ? 0.15 : 0.72) * hold - this.gas) * ease(4, dt);
    // up and down: the highest water under any part of the hull carries it
    const lift = (t) => { let y = -99; for (const [x, z, k] of KEEL) { const q = this.X[1] * x + this.F[1] * z + this.U[1] * k; y = Math.max(y, H(x, z, t) - q); } return y - DRAFT; };
    const h = lift(0.05), vh = clamp((h - (this.h ?? h)) / dt, -7, 7), was = this.wet, dep = h - p[1]; this.h = h; this.wet = clamp(dep / 0.25 + 1, 0, 1);
    v[1] -= 9.81 * dt * (1 + 0.9 * smooth(0.9, 0.1, -dep)); // the wet hull clings to the water a little before it lets go
    if (this.wet > 0) { v[1] += this.wet * (9.81 * 1.9 + clamp(dep, -0.25, 0.4) * 150) * dt; v[1] += (vh - v[1]) * ease(15 * this.wet, dt); } p[1] += v[1] * dt;
    if (this.wet < 0.05) this.air += dt; else if (was < 0.05 || this.air > 0.12) { this.landed = clamp(this.air * 1.6, 0, 1); this.air = 0; }
    // lie along the water, a little nose up under power
    const k = this.wet, tp = Math.atan2(hb - hs, 2.5) * 0.95 + 0.05 * this.gas, tr = Math.atan2(hl - hr, 1.0) * 0.55; this.w[0] += ((tp - this.pitch) * 170 - this.w[0] * 21) * dt * k - 0.5 * (1 - k) * dt; this.w[2] += ((tr - this.roll) * 90 - this.w[2] * 15) * dt * k; this.pitch = clamp(this.pitch + this.w[0] * dt, -0.7, 0.7); this.roll = clamp(this.roll + this.w[2] * dt, -0.6, 0.6); this.lean += (this.steer * 0.27 * smooth(4, 20, this.speed) - this.lean) * ease(5, dt);
    // turning: +yaw is to the left
    const grip = 0.25 + 0.75 * k; this.w[1] += (-this.steer * 1.12 * smooth(1, 9, this.speed) * (1.15 - 0.3 * clamp(this.speed / 32, 0, 1)) - this.w[1]) * ease(5.5 * grip, dt); this.yaw += this.w[1] * dt;
    const f = [Math.sin(this.yaw), Math.cos(this.yaw)], side = [f[1], -f[0]]; let a = v[0] * f[0] + v[2] * f[1], b = v[0] * side[0] + v[2] * side[1]; const top = 4 + 31.5 * this.gas; a += (top * hold - a) * ease((a < top ? 0.75 : 0.45) * (0.1 + 0.9 * k), dt); b *= Math.exp(-dt * (2.6 * k + 0.05)); v[0] = f[0] * a + side[0] * b; v[2] = f[1] * a + side[1] * b;
    // the current keeps you near the run
    const off = p[0] - lineX(p[2]), far = Math.max(0, Math.abs(off) - 48); if (far) { p[0] -= Math.sign(off) * Math.min(far, 14) * 0.9 * dt; const want = Math.atan2(lineX(p[2] + 60) - p[0], 60), d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += d * Math.min(1.4, far * 0.05) * dt; } if (Math.cos(this.yaw) < 0.1) this.yaw -= Math.sin(this.yaw) * 1.6 * dt;
    p[0] += v[0] * dt; p[2] += v[2] * dt;
    // rock and steel
    this.gap = wall.dist(p[0], p[2]); this.impact = 0; if (this.gap < 0.75) { const g = wall.grad(p[0], p[2]), n = v[0] * g[0] + v[2] * g[1]; p[0] += g[0] * (0.75 - this.gap); p[2] += g[1] * (0.75 - this.gap); if (n < 0) { this.impact = -n; v[0] -= g[0] * n * 1.35; v[2] -= g[1] * n * 1.35; const t = Math.atan2(v[0], v[2]), d = Math.atan2(Math.sin(t - this.yaw), Math.cos(t - this.yaw)); this.yaw += d * 0.35; } }
    const q = wall.post(p[0], p[2]); if (q && q !== this.hitPost) { this.hitPost = q; this.impact = Math.max(this.impact, 4); v[0] *= 0.55; v[2] *= 0.55; this.w[1] += p[0] > q.x ? 0.9 : -0.9; } if (!q) this.hitPost = null; this.axes();
    const low = lift(0) - SINK; if (p[1] < low) { p[1] = low; v[1] = Math.max(v[1], Math.min(vh, 5)); } // never under
  }
  // where a careful rider would steer
  pilot() { const p = this.p, look = 26, tx = lineX(p[2] + look), want = Math.atan2(tx - p[0], look); let d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); const n = [p[0] + this.F[0] * 16, p[2] + this.F[2] * 16], g = wall.dist(n[0], n[1]); if (g < 5) d += wall.grad(n[0], n[1])[0] * 0.25 * (5 - g); return clamp(-d * 2.4, -1, 1); }
}
