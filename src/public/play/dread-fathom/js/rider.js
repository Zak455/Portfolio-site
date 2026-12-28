// The rider's arms. The hands hold the grips, so they turn with the bars; the shoulders hang from a body that lags behind
// the ski; the elbows go where they must so that both stay true. Everything here is in the space of the ski.
import { V, clamp, smooth } from './core.js';

const { add, sub, mul, dot, cross, norm, len } = V, ease = (k, dt) => 1 - Math.exp(-k * dt);
// turning matrices as three rows
const about = ([x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a), t = 1 - c; return [[c + x * x * t, x * y * t - z * s, x * z * t + y * s], [y * x * t + z * s, c + y * y * t, y * z * t - x * s], [z * x * t - y * s, z * y * t + x * s, c + z * z * t]]; };
const by = (m, v) => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
const times = (a, b) => a.map((r) => [0, 1, 2].map((j) => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j]));
const flat = (v, e) => norm(sub(v, mul(e, dot(v, e)))); // the part of v square to e
const face = (e, n) => { e = norm(e); n = flat(n, e); return [e, n, cross(e, n)]; }; // three directions, as rows
const between = (a, b) => [0, 1, 2].map((i) => [0, 1, 2].map((j) => b[0][i] * a[0][j] + b[1][i] * a[1][j] + b[2][i] * a[2][j])); // turns the first three into the second

export class Rider {
  constructor(arm, bars) {
    this.hinge = bars.hinge; this.axis = bars.axis; this.out = new Float32Array(96); this.pull = [0, 0]; this.jolt = [0, 0]; this.steer = 0; this.t = 0;
    this.side = [1, -1].map((s) => { const [S, E, W, K] = arm.joints.map((p) => [p[0] * s, p[1], p[2]]), bend = norm(cross(sub(E, S), sub(W, E))), g = [0.3595 * s, 1.0585, -0.007], A = norm([0.959 * s, -0.048, -0.275]); return { s, S, E, W, K, g, A, bend, la: len(sub(E, S)), lb: len(sub(W, E)), up: face(sub(E, S), bend), fo: face(sub(W, E), bend), pole: flat(sub(E, S), norm(sub(W, S))) }; });
  }
  // c: the ski. Returns three rows of numbers for each of four bones of both arms
  update(c, dt) {
    const r = c.ride; this.t += dt; this.steer += (-c.steer * 0.36 - this.steer) * ease(14, dt); this.pull[1] += (smooth(0.12, 1, c.gas) - this.pull[1]) * ease(11, dt); this.pull[0] += (smooth(0.42, 0.16, c.gas) - this.pull[0]) * ease(11, dt);
    const T = about(this.axis, this.steer), turn = (p) => add(this.hinge, by(T, sub(p, this.hinge))), body = [r.x * 0.9 + Math.sin(c.lean) * 0.30, r.y * 0.95, r.z * 0.9], hum = 0.0011 * clamp(c.speed / 25, 0, 1) * (0.4 + 0.6 * c.rev);
    this.side.forEach((q, n) => {
      const buzz = [Math.sin(this.t * 71 + n * 2) * hum, Math.sin(this.t * 83 + n) * hum, 0]; let S = add(add(q.S, body), [0, -c.roll * 0.10 * q.s, 0]), W, R, d, roll = 0;
      // the wrist gives with the forearm: a third of the change turns the hand on the grip
      for (let k = 0; k < 2; k++) { const H = about(q.A, roll); R = times(T, H); W = turn(add(q.g, by(H, sub(q.W, q.g)))); if (k) break; const a = flat(sub(q.W, q.E), q.A), b = flat(sub(W, add(q.E, mul(body, 0.55))), q.A); roll = clamp(Math.atan2(dot(cross(a, b), q.A), dot(a, b)) * 0.45, -0.24, 0.30); }
      let line = sub(W, S); d = len(line); const most = (q.la + q.lb) * 0.985; if (d > most) { S = add(W, mul(line, -most / d)); line = sub(W, S); d = most; } const e = mul(line, 1 / d), x = (q.la * q.la - q.lb * q.lb + d * d) / (2 * d), h = Math.sqrt(Math.max(q.la * q.la - x * x, 0));
      const pole = flat(add(q.pole, [q.s * (0.5 * Math.max(0, -r.y) * 4 - 0.35 * c.steer * q.s), Math.max(0, -r.y) * 2.2, 0]), e), E = add(add(add(S, mul(e, x)), mul(pole, h)), buzz), bend = norm(cross(sub(E, S), sub(W, E)));
      const A = between(q.up, face(sub(E, S), bend)), B = between(q.fo, face(sub(W, E), bend)), f = norm(sub(W, E)), u = flat(by(B, q.fo[1]), f), v = flat(by(R, q.fo[1]), f), C = times(about(f, Math.atan2(dot(cross(u, v), f), dot(u, v))), B);
      [[A, q.S, S], [B, q.E, E], [C, q.W, W], [R, q.W, W]].forEach(([m, p0, p1], i) => { const t = sub(p1, by(m, p0)); for (let k = 0; k < 3; k++) this.out.set([m[k][0], m[k][1], m[k][2], t[k]], (n * 4 + i) * 12 + k * 4); });
    }); return this;
  }
}
