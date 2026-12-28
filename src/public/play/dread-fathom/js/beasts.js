// The monsters: where they come from, how they aim, when they have you, and the many times they only pass by.
import { V, clamp, mix, smooth, rng } from './core.js';
import { END, lineX } from './course.js';
export const CALM = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
// length, size, where the jaw turns, and how many points its spine has
const BEASTS = [{ L: 27, S: 1.6, hinge: [-0.10, 0.10], n: 32 }, { L: 9.5, S: 2.2, hinge: [-0.35, 0.22], n: 32 }, { L: 36, S: 1, hinge: [0, 0], n: 48 }];
export const STRIDE = 12 + 48 * 8;
const DEEP = 17; // this much of every arm stays below, running down into the dark
// how thick the serpent is from neck to tail, and an arm from root to tip (same numbers as tools/dread-fathom/beasts.mjs)
const BODY = [[0, 0.56], [0.09, 0.66], [0.19, 0.93], [0.30, 1.04], [0.42, 0.88], [0.54, 0.56], [0.66, 0.36], [0.80, 0.23], [0.92, 0.12], [1, 0.03]];
const bodyR = (s) => { s = clamp(s, 0, 1); let i = 0; while (i < BODY.length - 2 && s > BODY[i + 1][0]) i++; const [a, u] = BODY[i], [b, v] = BODY[i + 1]; return mix(u, v, smooth(a, b, s)); };
const armR = (s) => 1.55 * Math.pow(1 - s, 0.80) + 0.05;
const flat = (a) => V.norm([a[0], 0, a[2]]), UPV = [0, 1, 0], bez = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
const upFor = (f, side) => V.norm(V.cross(f, V.sub(side, V.mul(f, V.dot(side, f)))));
const bell2 = (a, b, k, t) => smooth(a, a + k, t) * (1 - smooth(b - k, b, t));
export class Beasts {
  constructor(G) { this.G = G; this.list = []; this.wait = 3.2; this.r = rng((Date.now() & 0xffff) + 1); this.last = -1; this.data = new Float32Array(6 * STRIDE); this.mo = new Float32Array(24); this.n = 0; this.gl = new Float32Array(4); this.fear = 0.1; this.quiet = 0; this.plan = []; this.tries = 0; this.show = 0; this.look = [0, 0]; this.seen = 0; this.big = null; this.loom = [0, 0, 0, 0]; }
  clear(wait = 4) { this.list.length = 0; this.big = null; this.busy = false; this.wait = wait; this.grab = this.id = null; this.plan = []; this.quiet = 0; }
  wy(x, z) { return this.G.o.height(x, z, 1); }
  // where the rider will be in t seconds, if nothing changes
  ahead(t) { const c = this.G.c, k = clamp(c.w[1], -0.5, 0.5) * 0.25; return [c.p[0] + c.v[0] * t + c.v[2] * k * t, 0, c.p[2] + c.v[2] * t - c.v[0] * k * t]; }
  open(p, d = 5) { const G = this.G; return G.wall.dist(p[0], p[2]) > d && p[2] < END - 60; }
  spawn(kind) {
    const G = this.G, c = G.c; if (c.speed < 13 || c.v[2] < 6) return false; const lead = [3.1, 3.3, 2.7][kind], Q = this.ahead(lead), f = flat(c.v), R = V.cross(UPV, f); if (!this.open(Q, 6)) return false;
    if (kind === 2) { // arms come one at a time, each from the other side
      const id = this.id ??= { n: 3, s: this.r() < 0.5 ? -1 : 1 }; let b = null; for (const e of [id.s, -id.s]) { const t = V.add(Q, V.mul(R, e * (13.6 + 1.2 * this.r()))); if (this.open(t, 2.5)) { b = t; id.s = e; break; } } if (!b) return false;
      this.list.push({ kind, t: 0, b, dir: V.mul(R, -id.s), seed: this.r() * 9, id, P: [], U: [], glow: 0, jaw: 0 }); { const q = V.add(V.add(b, V.mul(R, id.s * 5)), V.mul(f, 8 + 4 * this.r())), q2 = V.add(b, V.mul(f, 13)), at = [q, q2].find(x => this.open(x, 2)); if (at && this.list.length < 6) this.list.push({ kind, t: -0.3, b: at, dir: V.norm(V.add(V.mul(R, -id.s), V.mul(f, -0.6))), seed: this.r() * 9, id, idle: 1, P: [], U: [], glow: 0, jaw: 0 }); } id.s = -id.s; id.n--; this.next = 1.75; return true; }
    const a = V.add(Q, V.mul(R, 10)), b = V.sub(Q, V.mul(R, 10)), da = G.wall.dist(a[0], a[2]), db = G.wall.dist(b[0], b[2]); let s = da < 7 ? -1 : db < 7 ? 1 : this.r() < 0.5 ? -1 : 1; if (Math.max(da, db) < 7) return false;
    const w = { kind, t: 0, s, seed: this.r() * 9, pre: kind ? 1.95 : 0.95, T: kind ? 1.35 : 2.1, off: kind ? [1.5 * s, 5.5] : [11.5 * s, 9], jaw: 0.1, glow: kind ? 1 : 0.2, P: [], U: [], trail: null, miss: G.auto ? (this.r() < 0.5 ? -4.6 : 4.6) : 0 }; w.S = this.spot(w, lead); this.list.push(w); return true;
  }
  spot(w, t) { const f = flat(this.G.c.v), R = V.cross(UPV, f); return V.add(this.ahead(t), V.add(V.mul(R, w.off[0]), V.mul(f, w.off[1]))); }
  step(dt) {
    const G = this.G, c = G.c, z = c.p[2]; this.mo.fill(0); this.mk = 0; if (!G.auto) this.scene(z); this.pass(dt);
    if (!this.list.length && !this.id && !this.big && !G.crash && !this.grab) this.direct(dt);
    if (this.id) { const id = this.id; if (id.n > 0 && !id.hit && !G.crash) { if ((this.next -= dt) < 0 && !this.spawn(2)) { id.n--; this.next = 0.2; } } else if (!this.list.length) { if (!id.hit && !G.crash) G.ride.add('arms', 300); this.id = null; } }
    if (this.grab) this.swallow(dt); for (const w of this.list) w.how === 'hold' ? this.cling(w, dt) : w.how ? this.glide(w, dt) : w.kind === 2 ? this.arm(w, dt) : this.leaper(w, dt);
    this.list = this.list.filter(w => !w.done); if (!this.list.length && this.busy) this.wait = this.plan[0]?.startsWith('attack') ? 1.7 + this.r() * 1.5 : this.plan.length ? 0.9 + this.r() * 1.3 : 4.6 + this.r() * 3.6; this.busy = this.list.length > 0; this.mood(dt); this.pack();
  }
  churn(x, z, r, k) { const o = this.mk * 4; if (this.mk < 6) { this.mo.set([x, z, r, k], o); this.mk++; } }
  spray(p, v, s, life, a, puff, grow) { const G = this.G; if (G.S.length < (G.cap ?? 1300) + 900) G.S.push({ p, v, s, l: life, m: life, a, puff, grow }); }
  // a column of water thrown up by something heavy
  splash(x, z, k, vx = 0, vz = 0) {
    const r = this.r, y = this.wy(x, z), n = Math.floor(260 * k * clamp((this.G.cap ?? 1300) / 1300, 0.4, 1)); for (let i = 0; i < n; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 1.9 * k, puff = r() < 0.42, jet = r() < 0.25 ? 1.35 : 0.8, up = (3 + r() * 9.5) * (0.55 + 0.5 * k) * (1.15 - 0.4 * q / (1.9 * k)) * jet, out = (0.8 + r() * 4.2) * (jet > 1 ? 0.55 : 1.15); this.spray([x + Math.sin(a) * q, y + 0.1, z + Math.cos(a) * q], [Math.sin(a) * out + vx, up * (puff ? 0.85 : 0.72), Math.cos(a) * out + vz], puff ? 0.45 + r() * 0.8 : 0.05 + r() * 0.12, puff ? 0.9 + r() * 1.1 : 0.7 + r() * 0.8, puff ? 0.20 : 0.85, puff ? 1 : 0, puff ? 2.4 : 0.10); }
    const d = Math.hypot(x - this.G.c.p[0], z - this.G.c.p[2]), v = clamp(1.25 - d / 70, 0.1, 1) * k; if (this.G.snd?.on) { this.G.snd.thump(62, 0.9 * v, 0.5); this.G.snd.burst('lowpass', 1800, 240, 1.4, 1.0 * v, 0.4); } if (d < 25) this.G.shake = Math.max(this.G.shake, 0.6 * v);
  }
  // water pouring off whatever is in the air, and white water where it breaks the surface
  wet(w, dt, rad) {
    const r = this.r, P = w.P, N = P.length - 1; let above = false; for (let i = 0; i < N; i++) { const a = P[i], b = P[i + 1], ha = a[1] - this.wy(a[0], a[2]), hb = b[1] - this.wy(b[0], b[2]), R = rad(i / N); if (ha > -R) above = true;
      if ((ha > 0) !== (hb > 0)) { const k = ha / (ha - hb), x = mix(a[0], b[0], k), z = mix(a[2], b[2], k), sp = w.soft ? w.spd ?? 1.2 : w.sp ?? 5; this.churn(x, z, w.soft ? 0.3 + R * 1.25 : 0.8 + R * 1.9, w.soft ? 0.42 : 0.9); for (let n = Math.floor(sp * R * 60 * dt + r()); n > 0; n--) { const q = r() * 6.283; this.spray([x + Math.sin(q) * R * 1.1, this.wy(x, z) + 0.1, z + Math.cos(q) * R * 1.1], [Math.sin(q) * (1 + 2.5 * r()), 1.5 + 4.5 * r(), Math.cos(q) * (1 + 2.5 * r())], (0.08 + 0.18 * r()) * (w.soft ? 0.7 : 1), 0.5 + 0.6 * r(), w.soft ? 0.5 : 0.75, r() < 0.45 ? 1 : 0, 1.3); } }
      for (let n = Math.floor((w.soft ? 5 * R : w.kind === 2 ? 7 : 26 * clamp(R, 0.3, 1.6) * Math.exp(-0.5 * Math.max(0, (w.tt ?? 0) - 1.6))) * dt + r()); ha > 0.4 && n > 0; n--) { const q = (r() - 0.5) * 2 * R; const k = r(); this.spray([mix(a[0], b[0], k) + q, mix(a[1], b[1], k) - R * (0.55 + 0.4 * r()), mix(a[2], b[2], k) + q], [q * 0.8, -0.8 - 1.5 * r(), q * 0.8], 0.04 + r() * 0.10, 0.5 + 0.5 * r(), 0.75, r() < 0.22 ? 1 : 0, 0.35); } }
    return above;
  }
  near(w, i, r) { const p = this.G.c.p; return Math.hypot(w.P[i][0] - p[0], w.P[i][1] - p[1] - 0.8, w.P[i][2] - p[2]) < r; }
  hits() { return !this.G.auto && !this.G.crash && !this.grab; }
  // serpent and maw: wait under the surface, then leap along an arc that ends where you are going to be
  leaper(w, dt) {
    const G = this.G, c = G.c, B = BEASTS[w.kind], maw = w.kind === 1; w.t += dt; const f = flat(c.v);
    if (w.t < w.pre) { // under the surface: boiling water, or a light that should not be there
      const k0 = w.t / w.pre, left = w.pre - w.t + w.T, want = this.spot(w, left), d = V.sub(want, w.S), l = V.len(d) || 1, st = Math.min(l, (maw ? 7 * smooth(1, 0.7, k0) : 11) * dt); w.S = V.add(w.S, V.mul(d, st / l)); const [x, , z] = w.S, y = this.wy(x, z), k = w.t / w.pre, face = flat(V.sub(c.p, w.S)), side = V.cross(UPV, face), dip = maw ? smooth(0.80, 1, k) : 0;
      if (maw) { const rise = smooth(0, 0.35, k); w.f = V.norm([face[0], 0.16, face[2]]); w.p = [x, y - 1.50 - 3.6 * (1 - rise) - 4.4 * dip + 0.18 * Math.sin(w.t * 3), z]; w.glow = (0.55 + 0.45 * rise) * (1 - 0.4 * dip); w.jaw = 0.05; this.churn(x + face[0] * 2, z + face[2] * 2, 2.4 + 2.0 * dip, 0.40 + 0.6 * dip); } else { w.f = V.norm([face[0] * 0.5, 0.9, face[2] * 0.5]); w.p = [x, y - 5, z]; this.churn(x, z, 1.4 + 2.2 * k, 0.35 + 0.6 * k); }
      if (this.r() < (maw ? 0.3 + dip * 3 : 1 + 5 * k) * 14 * dt) { const q = this.r() * 6.283, R = (maw ? 2 : 1.5) * this.r(); this.spray([x + Math.sin(q) * R, y + 0.1, z + Math.cos(q) * R], [0, 1 + 3 * k * this.r(), 0], 0.15 + 0.3 * this.r(), 0.7, 0.4, 1, 1.4); }
      w.u = upFor(w.f, side); w.P = []; w.U = []; const bk = V.norm(V.add(V.mul(w.f, maw ? -1 : -1), [0, maw ? -0.35 : 0, 0])); for (let i = 0; i < 32; i++) { w.P.push(V.add(w.p, V.mul(bk, i * B.L / 31))); w.U.push(upFor(V.mul(bk, -1), side)); } return;
    }
    if (!w.trail) { // go
      w.tt = 0; const y0 = maw ? w.p[1] : this.wy(w.S[0], w.S[2]) - 4; w.p = [w.S[0], y0, w.S[2]]; const face = flat(V.sub(this.ahead(w.T), w.S)); w.h = face; const Q = this.aim(w, w.T); w.v = [(Q[0] - w.p[0]) / w.T, (Q[1] - y0 + 4.905 * w.T * w.T) / w.T, (Q[2] - w.p[2]) / w.T]; const back = V.norm(V.mul(w.v, -1)); w.trail = []; for (let i = 0; i < 80; i++) w.trail.push(V.add(w.p, V.mul(back, i * 0.45))); G.snd?.roar?.(w.kind, 0.6); }
    w.tt += dt; const tr = w.T - w.tt; const lock = 1.28; if (tr > lock && !w.bit) { // it steers on the way up, then it is committed: that is when to swerve
      const Q = this.aim(w, tr), lim = maw ? 22 : 18; for (const i of [0, 2]) w.v[i] += clamp((Q[i] - w.p[i]) / tr - w.v[i], -lim * dt * (i === 2 ? 2.6 : 1), lim * dt * (i === 2 ? 2.6 : 1)); w.v[1] += clamp((Q[1] - w.p[1] + 4.905 * tr * tr) / tr - w.v[1], -6 * dt, 6 * dt); }
    const h0 = w.p[1] - this.wy(w.p[0], w.p[2]); if (!w.bit) { w.v[1] -= 9.81 * dt * (h0 < 0 && tr < 0 ? 0.35 : 1); w.p = V.add(w.p, V.mul(w.v, dt)); } const h1 = w.p[1] - this.wy(w.p[0], w.p[2]) + 0.8; w.sp = V.len(w.v);
    if (!w.out && h1 > 0) { w.out = 1; this.splash(w.p[0], w.p[2], maw ? 1.7 : 1.35, w.v[0] * 0.3, w.v[2] * 0.3); G.snd?.roar?.(w.kind, 1); } if (w.out && !w.back && h1 < 0.6 && w.v[1] < 0) { w.back = 1; this.splash(w.p[0], w.p[2], maw ? 1.7 : 1.3); }
    // look at the rider, mouth open, snap at the end
    if (!w.bit) { const vd = V.norm(w.v), rider = V.add(c.p, [0, 1.1, 0]), t0 = V.norm(V.sub(rider, w.p)), to = V.norm(V.add(t0, [0, (maw ? 0.44 : 0.28) * w.jaw, 0])), k = smooth(0.15, 0.7, w.tt / w.T) * (tr > -0.05 ? (maw ? 0.92 : 0.80) : Math.max(0, 0.8 + tr * 4)); w.f = V.norm(bez(w.f, V.norm(bez(vd, to, k)), 1 - Math.exp(-dt * 11))); w.jaw += ((tr > 0.02 ? (maw ? 1.05 : 0.80) * smooth(maw ? 1.25 : 1.5, maw ? 0.7 : 0.55, tr) + 0.06 : 0.04) - w.jaw) * (1 - Math.exp(-dt * (tr > 0.02 ? 9 : 22))); if (!w.snap && tr < 0.02) { w.snap = 1; G.snd?.snap?.(); } }
    w.glow = maw ? 0.7 + 0.3 * Math.sin(w.t * 9) : smooth(1.6, 0.4, tr) * 0.8; if (w.bit) { this.straight(w, B); this.wet(w, dt, s => 1); return; } const hd = flat(w.v); w.h = flat(bez(w.h, hd, 0.2)); w.u = upFor(w.f, V.cross(UPV, w.h));
    if (V.len(V.sub(w.p, w.trail[0])) > 0.3) w.trail.unshift(w.p.slice()); if (w.trail.length > 170) w.trail.length = 170; this.shape(w, B);
    const any = this.wet(w, dt, maw ? s => 1.7 * (1 - s) + 0.2 : s => 1.6 * bodyR(s)), mouth = V.add(V.add(w.p, V.mul(w.f, maw ? 1.8 : 2.0)), V.mul(w.u, -w.jaw * (maw ? 1.25 : 0.9))), rid = V.add(c.p, [0, 0.9, 0]), dist = V.len(V.sub(mouth, rid)); if (this.hits()) { if (tr > -0.35 && dist < (maw ? 1.8 : 2.1)) { w.bit = 1; this.grab = { t: 0, w }; c.hit = 0; G.snd?.roar?.(w.kind, 0.7); G.ride.minD = 9; } else if (!maw) for (let i = 4; i < 26; i++) if (this.near(w, i, 1.6 * bodyR(i / 31) + 0.15)) { w.hit = 1; G.wreck('beast'); break; } }
    if (!w.paid && (tr < -0.5 || V.dot(V.sub(w.p, c.p), f) < -3) && !w.hit && !G.crash) { w.paid = 1; G.ride.add(maw ? 'maw' : 'serpent', maw ? 350 : 300); } if (w.tt > w.T + 0.8 && !any || w.tt > w.T + 7) w.done = 1;
  }
  aim(w, t) { const Q = this.ahead(t), n = w.h ?? flat(V.sub(w.S, Q)), R = V.cross(UPV, flat(this.G.c.v)), k = w.kind ? 1.9 : 2.0; return [Q[0] - n[0] * k + R[0] * w.miss, this.wy(Q[0], Q[2]) * 0.5 + (w.kind ? 3.0 : 2.3), Q[2] - n[2] * k + R[2] * w.miss]; }
  // lay the body along the way the head came
  shape(w, B) {
    const tr = w.trail, P = [w.p], ds = B.L / 31, side = V.cross(UPV, w.h); let i = 0, a = w.p, left = ds; while (P.length < 32) { const b = tr[i] ?? V.add(a, [0, -1, 0]), d = V.sub(b, a), l = V.len(d); if (l < left) { left -= l; a = b; i++; if (i > tr.length + 60) break; } else { a = V.add(a, V.mul(d, left / l)); P.push(a); left = ds; } } while (P.length < 32) P.push(V.add(P[P.length - 1], [0, -ds, 0]));
    w.P = P.map((p, i) => V.add(p, V.mul(side, (w.kind ? 0.20 : 0.16 + 1.0 * smooth(12, 31, i)) * smooth(0, 9, i) * Math.sin(i * 0.36 - w.t * 3.6 + w.seed)))); const ro = i => (w.kind ? 0.16 * Math.sin(w.t * 4 + w.seed) : -w.s * 0.62 * smooth(0.25, 1.5, (w.tt ?? 0) - i * 0.022)) * (0.35 + 0.65 * smooth(0, 5, i)); w.U = w.P.map((p, i) => { const f = V.norm(V.sub(w.P[Math.max(0, i - 1)], w.P[Math.min(31, i + 1)])), u = upFor(f, side), a = ro(i); return V.add(V.mul(u, Math.cos(a)), V.mul(V.cross(u, f), Math.sin(a))); }); { const a = ro(0), u = w.u; w.u = V.add(V.mul(u, Math.cos(a)), V.mul(V.cross(u, w.f), Math.sin(a))); }
  }
  straight(w, B) { const h = flat(w.f), side = V.cross(UPV, h); let a = Math.asin(clamp(w.f[1], -1, 1)), p = w.p; w.P = []; w.U = []; for (let i = 0; i < 32; i++) { const d = [h[0] * Math.cos(a), Math.sin(a), h[2] * Math.cos(a)]; w.P.push(p); w.U.push(upFor(d, side)); p = V.sub(p, V.mul(d, B.L / 31)); if (i > 1) a = Math.min(1.2, a + (w.kind ? 0.03 : 0.075)); } w.h = h; }
  swallow(dt) { // the last thing you see is the roof of its mouth
    const G = this.G, g = this.grab, w = g.w, cam = G.cam; g.t += dt; const k = smooth(0, 0.30, g.t), maw = w.kind === 1, F = flat(cam.F); w.f = V.norm(bez(w.f, V.norm([-F[0], -0.10, -F[2]]), 1 - Math.exp(-dt * 16))); w.u = upFor(w.f, V.cross(UPV, flat(w.f))); const to = V.sub(V.add(cam.p, V.mul(cam.F, 0)), V.mul(w.f, mix(maw ? 3.6 : 4.2, maw ? 1.9 : 2.3, k))); w.p = bez(w.p, V.add(to, [0, maw ? 1.25 : 0.95, 0]), 1 - Math.exp(-dt * 26)); w.v = V.mul(w.f, 6); w.jaw = mix(maw ? 1.0 : 0.92, 0.12, smooth(0.16, 0.36, g.t)); G.shake = 1;
    if (g.t > 0.36) { this.grab = null; w.bit = 0; if (w.P.length > 2) w.trail = w.P.slice(1); w.hit = 1; w.back = 1; w.v = [-F[0] * 5, -5, -F[2] * 5]; w.tt = Math.max(w.tt, w.T + 0.1); G.wreck('beast'); G.fade = CALM ? 0.5 : 0.42; this.splash(w.p[0], w.p[2], 0.8); }
  }
  // An arm rears up, leans back, then comes down across your path. All of them lean in from below,
  // because the body they belong to is right under you.
  arm(w, dt) {
    const G = this.G, c = G.c, { L, n } = BEASTS[2], N = n - 1, ds = L / N, H = L - DEEP, t = w.t += dt, rel = V.sub(w.b, c.p), f = flat(c.v), tr = V.dot(rel, f) / Math.max(8, c.speed);
    if (t < 0) { w.P = Array(n).fill([w.b[0], -60, w.b[2]]); w.U = Array(n).fill(UPV); return; }
    const out = (w.tip ? 0.46 * smooth(0, 1.9, t) : smooth(0, 1.25, t)) * (1 - smooth(0, 1.9, w.gone ?? 0)), off = (1 - out) * H * 1.04;
    if (!w.out && !w.tip && t > 0.22) { w.out = 1; this.splash(w.b[0], w.b[2], 0.95); if (!w.id.r) { w.id.r = 1; G.snd?.roar?.(2, 0.9); } }
    if (!w.go && !w.idle && tr < 1.7) { w.go = 1; w.st = 0; const q = this.ahead(Math.max(0.1, tr)); if (G.auto) { const m = V.mul(f, 7); q[0] += m[0]; q[2] += m[2]; } w.to = flat(V.sub(q, w.b)); w.from = w.dir; } if (w.go) { w.st += dt; w.dir = flat(bez(w.from, w.to, smooth(0, 0.6, w.st))); }
    const down = w.go ? Math.pow(clamp((w.st - 0.5) / 0.88, 0, 1), 2.3) : 0, cock = w.go ? 1 + 0.55 * smooth(0, 0.45, w.st) - 1.55 * smooth(0.5, 1.0, w.st) : 1, wave = 1 - 0.75 * down, D = w.dir, side = V.cross(UPV, D), P = [], U = [];
    // how it bends at each point: u runs up the part above the water, q down the part below
    const turn = (i) => {
      const h = i * ds - off - DEEP, u = clamp(h / H, 0, 1), q = clamp(-h / DEEP, 0, 1.5), s = i / N, dn = w.go ? Math.pow(clamp((w.st - 0.36 - 0.20 * u) / 0.84, 0, 1), 2) : 0;
      const a = 0.10 - 0.66 * smooth(0, 1.1, q) + 0.10 * Math.sin(t * 1.1 - q * 3 + w.seed) * smooth(0, 0.3, q) + mix(-0.32 - 0.25 * cock, 0, w.go ? clamp(1 - cock, 0, 1) : 0) * smooth(0.05, 0.5, u) + cock * 1.7 * u * u * u + 0.20 * wave * smooth(0, 0.2, u) * Math.sin(u * 7 - t * 3.4 + w.seed)
        + dn * (1.72 * smooth(0.10, 0.34, u) - 0.14 * u) - 2.2 * dn * (1 - dn) * u * u + (0.8 + 0.7 * Math.sin(t * 1.7 + w.seed)) * smooth(0.80, 1, s) ** 2 * (1 - down);
      const y = 0.22 * wave * smooth(0, 0.2, u) * Math.sin(u * 5 + t * 2.3 + w.seed * 2) + 0.16 * smooth(0, 0.4, q) * Math.sin(t * 0.8 + q * 2.4 + w.seed * 3);
      return [V.norm(V.add(V.add(V.mul(D, Math.sin(a)), [0, Math.cos(a), 0]), V.mul(side, y))), V.sub([0, Math.sin(a), 0], V.mul(D, Math.cos(a)))];
    };
    // laid out both ways from the spot where it breaks the surface
    const base = [w.b[0], this.wy(w.b[0], w.b[2]), w.b[2]], f0 = (DEEP + off) / ds, i0 = Math.min(N, Math.ceil(f0)), d0 = turn(i0 - 1)[0]; let p = V.add(base, V.mul(d0, (i0 - f0) * ds));
    for (let i = i0; i <= N; i++) { const [d, u] = turn(i); P[i] = p; U[i] = u; p = V.add(p, V.mul(d, ds)); if (down > 0.5 && i > i0 + 3) { const fl = this.wy(p[0], p[2]) - 0.1; if (p[1] < fl) p[1] = mix(p[1], fl, 0.75); } }
    p = V.add(base, V.mul(d0, (i0 - 1 - f0) * ds)); for (let i = i0 - 1; i >= 0; i--) { P[i] = p; U[i] = turn(i)[1]; if (i) p = V.sub(p, V.mul(turn(i - 1)[0], ds)); }
    if (w.go && !w.boom && w.st > 1.34) { w.boom = 1; for (const k of [0.48, 0.65, 0.81]) { const q = w.P[Math.round((DEEP + k * H) / ds)]; if (q) this.splash(q[0], q[2], 0.62, 0, 0); } } if (w.st > 2.1 || (w.tip && t > 3.1) || tr < (w.idle ? 0.1 : -1.2)) w.gone = (w.gone ?? 0) + dt;
    w.P = P; w.U = U; w.sp = w.boom && w.st < 1.7 ? 10 : 4; this.wet(w, dt, armR); if (this.hits() && !w.idle) for (let i = i0; i < N - 1; i++) if (this.near(w, i, armR(i / N) + 0.5)) { w.id.hit = 1; G.wreck('beast'); break; } if ((w.gone ?? 0) > 1.9 || tr < -5) w.done = 1;
  }
  // ---- things that were there before you came. An arm holds on to something people built. When you come close it lets go
  // and slides back the way it came. way: spots it passes, from the deep end to the tip, and which way its back faces there
  hold(way, near) {
    const at = way.map(([p]) => p), up = way.map(([, u]) => u), path = [], n = way.length - 1, g = (l, i, k) => { const a = l[Math.max(0, i - 1)], b = l[i], d = l[i + 1], e = l[Math.min(n, i + 2)]; return [0, 1, 2].map((x) => b[x] + 0.5 * k * (d[x] - a[x] + k * (2 * a[x] - 5 * b[x] + 4 * d[x] - e[x] + k * (3 * (b[x] - d[x]) + e[x] - a[x])))); };
    let long = 0, last = null; for (let i = 0; i < n; i++) for (let k = 0; k < 24; k++) { const p = g(at, i, k / 24), u = V.norm(bez(up[i], up[i + 1], k / 24)); if (last) long += V.len(V.sub(p, last)); path.push([long, p, u]); last = p; }
    this.list.push({ kind: 2, how: 'hold', soft: 1, idle: 1, t: 0, seed: this.r() * 9, path, long, near, slip: 0, go: 0, P: [], U: [], glow: 0, jaw: 0, end: 1e9 });
  }
  cling(w, dt) {
    const c = this.G.c, { L, n } = BEASTS[2], N = n - 1, ds = L / N, Q = w.path, t = w.t += dt, m = Q[Math.floor(Q.length * 0.7)][1], d = Math.hypot(m[0] - c.p[0], m[2] - c.p[2]); if (!w.go && d < w.near) { w.go = 1; this.quiet = 1; this.sigh(0.8); this.G.snd?.groan(0.8); }
    if (w.go) { w.v = Math.min(17, (w.v ?? 0) + dt * 9); w.slip += w.v * dt; } let j = 0; const P = [], U = [], sg = w.slip > 0 ? 0 : 1, dir = V.norm(V.sub(Q[0][1], Q[3][1]));
    for (let i = 0; i <= N; i++) {
      const x = w.long - (N - i) * ds - w.slip, s = i / N; if (x <= 0) { P.push(V.add(Q[0][1], V.mul(dir, -x))); U.push(Q[0][2]); continue; } while (j < Q.length - 2 && Q[j + 1][0] < x) j++;
      const [a, p, u] = Q[j], [b, q, v] = Q[j + 1], k = clamp((x - a) / (b - a || 1), 0, 1), o = V.norm(bez(u, v, k)), f = V.norm(V.sub(q, p)), e = V.cross(o, f), tip = smooth(0.80, 1, s) ** 2, z = 0.05 * Math.sin(t * 1.5 - x * 0.7 + w.seed) + tip * (0.55 + 0.4 * Math.sin(t * 1.3 + w.seed)); P.push(V.add(V.add(bez(p, q, k), V.mul(o, z)), V.mul(e, tip * 0.6 * Math.sin(t * 0.9 + w.seed * 2)))); U.push(o);
    }
    w.P = P; w.U = U; w.spd = sg ? 0.25 : 1.6; this.wet(w, dt, armR); if (w.slip > 34 || V.dot(V.sub(m, c.p), flat(c.v)) < -40) w.done = 1;
  }
  // the few moments that always happen at the same place
  scene(z) {
    const G = this.G, at = [395, 985, 1205, 1440, 2030][this.seen]; if (at === undefined || z < at || this.grab || G.crash) return; const k = this.seen; if (z > at + 60) { this.seen++; return; } if (this.list.length > (k === 1 || k === 2 ? 3 : 0) || this.id) { if (k === 1 || k === 2) return; if (this.list.length || this.id) return; } this.seen++;
    if (k === 1) { // round a pier of the old bridge
      const x = -22, y = 1084.1, way = [[[x + 11.5, -10, y - 8.4], [0.6, 0.6, -0.5]], [[x + 9.0, -4.6, y - 6.8], [0.5, 0.75, -0.4]], [[x + 7.0, -0.3, y - 5.3], [0.45, 0.8, -0.35]], [[x + 5.0, 2.7, y - 3.5], [0.35, 0.9, -0.25]], [[x + 3.0, 3.9, y - 1.6], [0.3, 0.95, 0]]]; for (let i = 0; i < 25; i++) { const a = 0.12 + i * 0.62, q = 1.12 + mix(0.70, 0.10, i / 24), o = [Math.cos(a), 0, Math.sin(a)]; way.push([[x + o[0] * q, 4.1 + i * 0.205, y + o[2] * q], o]); } this.hold(way, 40);
    } else if (k === 2) { // over the side of the casino ship, pulling her down
      const x0 = lineX(1322) + 37, z0 = 1322, a = 0.21, ship = (x, y, q) => [x0 + x * Math.cos(a) - y * Math.sin(a), -1.4 + x * Math.sin(a) + y * Math.cos(a), z0 + q], out = V.norm([-Math.cos(a), -Math.sin(a) + 0.55, 0]);
      for (const [q, s, h] of [[-20, 1, 0], [1, -1, 1.2]]) this.hold([[[x0 - 17, -13, z0 + q - s * 7], out], [[x0 - 13.5, -6, z0 + q - s * 5], out], [ship(-9.6, 0.5, q - s * 3), out], [ship(-7.9, 3.6, q), out], [ship(-7.4, 5.8 + h, q + s * 2.6), out], [ship(-7.1, 7.6 + h, q + s * 5.4), out], [ship(-6.9, 8.6 + h, q + s * 8.6), out], [ship(-6.6, 10.0 + h, q + s * 11.5), out], [ship(-5.6, 11.6 + h, q + s * 13.4), V.norm(V.add(out, [0, 0.5, 0]))], [ship(-4.0, 12.6 + h, q + s * 14.6), UPV]], 47);
    } else this.big = { t: 0, s: this.r() < 0.5 ? -1 : 1, eye: k === 4, k };
  }
  // something far larger than all of them goes by underneath. You only see that the water there is darker
  pass(dt) {
    const b = this.big, G = this.G, c = G.c; if (!b) return; b.t += dt; const f = flat(c.v), R = V.cross(UPV, f), t = b.t, T = b.eye ? 11 : 9.5; b.f = b.f ? flat(bez(b.f, f, 1 - Math.exp(-dt * 0.8))) : f; const ah = b.eye ? mix(-58, 50, smooth(0, 1, t / T)) + 0 * t : -56 + 11.5 * t, lat = b.s * (b.eye ? 3.5 : 6 - 1.1 * t);
    b.p = [c.p[0] + b.f[0] * ah + R[0] * lat, 0, c.p[2] + b.f[2] * ah + R[2] * lat]; b.on = smooth(0, 1.4, t) * (1 - smooth(T - 1.6, T, t)); const over = Math.abs(ah) < 34 ? 1 - Math.abs(ah) / 34 : 0; b.over = over; this.quiet = Math.max(this.quiet, 0.9 * b.on); if (!b.felt && over > 0.1) { b.felt = 1; G.snd?.leviathan(b.eye ? 1 : 0.7); } if (!CALM) G.shake = Math.max(G.shake, 0.13 * over); if (c.wet > 0 && !G.auto) c.v[1] += 0.35 * over * Math.sin(t * 1.4) * dt;
    if (b.eye) { const o = smooth(3.4, 4.3, t) * (1 - smooth(6.9, 7.3, t)) * (1 - 0.94 * Math.exp(-(((t - 5.5) / 0.09) ** 2))); b.open = o; const q = V.add(c.p, V.add(V.mul(b.f, mix(10.5, 8.4, smooth(3.4, 7, t))), V.mul(R, b.s * mix(4.4, 3.5, smooth(3.4, 7, t))))); b.at = b.at && t > 3.4 ? bez(b.at, q, 1 - Math.exp(-dt * 7)) : q; }
    if (t > T) this.big = null;
  }
  // ---- glimpses. Nothing here attacks. Something is simply there, and then it is not.
  // One to three signs, a silence, then usually an attack by the thing that made them. Sometimes no attack. Sometimes no signs.
  makePlan() {
    const r = this.r, pick = a => a[Math.floor(r() * a.length)]; let k; do k = Math.floor(r() * 3); while (k === this.last); if (this.last < 0) k = 0; this.last = k; const far = [['roll', 'fluke', 'paddle'], ['light', 'roll'], ['tip', 'tip', 'fluke']][k], near = [['under', 'pace', 'under'], ['light', 'under'], ['under', 'tip']][k], p = [];
    const first = !this.told; this.told = 1; if (!first && r() < 0.14) return ['attack' + k]; p.push(pick(far)); if (first || r() < 0.62) p.push(first ? 'under' : pick(near)); if (!first && r() < 0.20) p.push(pick(near)); else p.push('attack' + k); return p;
  }
  direct(dt) { // decides what happens next, and how quiet it gets before it
    const G = this.G, next = this.plan[0] ?? (this.plan = this.makePlan())[0], hit = next.startsWith('attack'); if (hit && this.wait < 1.5) this.quiet = 1; if ((this.wait -= dt) > 0) return;
    const ok = hit ? this.spawn(+next[6]) : this.glimpse(next); if (ok) { this.plan.shift(); this.tries = 0; } else { this.wait = 0.3; if (++this.tries > 9) { this.plan.shift(); this.tries = 0; } }
  }
  mood(dt) {
    const G = this.G, z = G.c.p[2], out = 1 - 0.6 * smooth(END - 90, END, z), near = this.list.some(w => w.how === 'under' || w.how === 'pace' || w.how === 'pass'), want = clamp(0.10 + 0.52 * smooth(60, 2150, z) + 0.22 * this.quiet + (near || this.big ? 0.25 : 0), 0, 1) * out; this.fear += (want - this.fear) * (1 - Math.exp(-dt * (want > this.fear ? 0.9 : 0.35)));
    { // the water clears over it, and you cannot help looking
      const sh = this.big?.eye && this.big.t > 2 && this.big.t < 7.6 || this.list.some(w => w.how === 'under' || w.how === 'pace') ? 1 : this.list.some(w => !w.how && !w.tip && w.kind < 2 && (w.tt ?? 0) < 1.2) ? 0.35 : 0; this.show += (sh - this.show) * (1 - Math.exp(-dt * (sh > this.show ? 2.2 : 1.1))); let ya = 0, pi = 0; const w = this.list.find(w => w.how && w.how !== 'hold' || w.tip); if (this.big && !G.crash) { const b = this.big; pi = -(b.eye ? 0.20 * bell2(2.6, 7.4, 0.9, b.t) : 0.13 * bell2(2.2, 7, 1.2, b.t)); if (b.eye) ya = b.s * 0.22 * bell2(2.9, 7.4, 0.8, b.t); } else if (w && w.how !== 'pass' && !G.crash) { if (w.how === 'under') pi = -0.17 * bell2(0.2, 4.2, 0.8, w.t); else { const o = w.Q ?? w.b ?? V.add(G.c.p, V.add(V.mul(flat(G.c.v), 14), V.mul(V.cross(UPV, flat(G.c.v)), w.lat ?? w.s * 5))), d = V.sub(o, G.c.p), a = Math.atan2(d[0], d[2]) - Math.atan2(G.c.v[0], G.c.v[2]); ya = clamp(Math.atan2(Math.sin(a), Math.cos(a)) * 0.62, -0.30, 0.30) * bell2(0.35, 3.6, 0.6, w.t) * (V.len(d) > 9 ? 1 : 0.4); } } for (const [i, x] of [[0, ya], [1, -pi]]) this.look[i] += (x - this.look[i]) * (1 - Math.exp(-dt * 3)); }
    this.quiet = Math.max(0, this.quiet - dt * (this.list.some(w => !w.how && !w.tip) ? 2.5 : 0.25)); this.gl.fill(0); for (const w of this.list) if (w.kind === 1 && w.u && w.p) { const q = V.add(w.p, V.add(V.mul(w.u, 3.40), V.mul(w.f, 4.20))); this.gl.set([...q, w.glow * smooth(1.5, -0.3, q[1])]); }
  }
  glimpse(how) {
    const G = this.G, c = G.c, r = this.r; if (c.speed < 13 || c.v[2] < 6) return false; const f = flat(c.v), R = V.cross(UPV, f), side = d => G.wall.dist(c.p[0] + R[0] * d + f[0] * 25, c.p[2] + R[2] * d + f[2] * 25), a = side(15), b = side(-15), s = Math.min(a, b) > 14 ? (r() < 0.5 ? -1 : 1) : a > b ? 1 : -1, at = (t, lat) => V.add(this.ahead(t), V.mul(R, lat)); const w = { kind: 0, how, soft: 1, t: 0, s, seed: r() * 9, jaw: 0.03, glow: 0, P: [], U: [], sink: 0 };
    if (how === 'tip') { const p = at(2.5, s * (11 + 6 * r())); if (!this.open(p, 3)) return false; this.list.push({ kind: 2, tip: 1, idle: 1, soft: 1, t: 0, b: p, dir: V.norm(V.add(V.mul(R, -s), V.mul(f, r() - 0.5))), seed: r() * 9, id: { r: 1 }, P: [], U: [], glow: 0, jaw: 0 }); this.sigh(0.5); return true; }
    if (how === 'roll' || how === 'fluke' || how === 'paddle') {
      const Q = at(2.7, s * (7.5 + 4.5 * r())); if (!this.open(Q, 4)) return false; w.h = V.norm(V.add(V.mul(f, 0.9), V.mul(R, s * (r() * 0.7 - 0.15)))); w.Q = Q; w.d0 = 40; w.d = how === 'fluke' ? 53 : how === 'paddle' ? 48 : 43; w.sp = [7.5, 6, 3.5][['roll', 'fluke', 'paddle'].indexOf(how)]; w.end = how === 'paddle' ? 4.6 : Math.min(5.2, (40 + 27 + 8 - w.d) / w.sp);
    } else if (how === 'pace') { w.lat = s * (9 + 2.5 * r()); for (const t of [0.3, 1.5, 3]) if (!this.open(at(t, w.lat), 4)) return false; w.h = f; w.end = 4.6; }
    else if (how === 'under') { for (const t of [0.4, 1.5, 2.8]) if (!this.open(at(t, 0), 5)) return false; w.h = f; w.end = 5.2; }
    else if (how === 'light') { for (const t of [0.8, 1.8]) if (!this.open(at(t, s * 5), 4)) return false; w.kind = 1; w.h = f; w.glow = 0; w.end = 3.6; }
    this.list.push(w); this.sigh(how === 'under' || how === 'pace' ? 0.9 : 0.55); return true;
  }
  sigh(v) { if (this.r() < 0.75) this.G.snd?.moan?.(v); }
  // you are in the water and it goes past
  visit(k) { const y = k.a[0] - 1.15, F = [Math.sin(y), 0, Math.cos(y)], R = V.cross(UPV, F), s = this.r() < 0.5 ? -1 : 1; if (this.list.length < 6) this.list.push({ kind: 0, how: 'pass', soft: 1, t: 0, s, seed: this.r() * 9, jaw: 0.05, glow: 0, P: [], U: [], sink: 0, h: V.norm(V.add(V.mul(R, s), V.mul(F, -0.18))), F, R, end: 9 }); this.G.snd?.moan?.(1.2); }
  glide(w, dt) {
    const G = this.G, c = G.c, L = BEASTS[w.kind].L, ds = L / 31, how = w.how, t = w.t += dt, P = []; let roll = 0; const bell = (a, b, k) => smooth(a, a + k, t) * (1 - smooth(b - k, b, t));
    if (how === 'roll' || how === 'fluke' || how === 'paddle') { // the body slides through one fixed hump in the water, as a whale's does
      w.d += w.sp * dt; const side = V.cross(UPV, w.h), up = smooth(0, 0.9, t), hold = bell(0, 4.4, 1.2); if (Math.hypot(c.p[0] - w.Q[0], c.p[2] - w.Q[2]) < 11 || t > w.end - 1.0) w.sink += dt;
      for (let i = 0; i < 32; i++) { const d = w.d - i * ds, g = Math.exp(-(((d - w.d0) / (how === 'fluke' ? 6.5 : 8.5)) ** 2)), sw = 0.9 * Math.sin(d * 0.16 + w.seed) + 0.5 * smooth(16, 31, i) * Math.sin(i * 0.4 - t * 3); let x = w.Q[0] + w.h[0] * (d - w.d0) + side[0] * sw, z = w.Q[2] + w.h[2] * (d - w.d0) + side[2] * sw, y = how === 'paddle' ? mix(-6.5, -1.5, hold) - 0.05 * i : mix(-6.8, (how === 'fluke' ? 0.9 : 2.15) - 1.6 * bodyR(i / 31), g * up) - 2.4 * (1 - smooth(2, 6, i)); if (how === 'fluke') y += 1.9 * smooth(23, 30, i) * Math.exp(-(((d - w.d0) / 5.5) ** 2)); y += this.wy(x, z) * (how === 'paddle' ? hold : g) - 5 * w.sink * w.sink; P.push([x, y, z]); }
      if (how === 'paddle') roll = 1.42 * hold * w.s;
    } else if (how === 'pace' || how === 'under' || how === 'light') { // keeps up with you without effort
      w.h = flat(bez(w.h, flat(c.v), 1 - Math.exp(-dt * 1.6))); const side = V.cross(UPV, w.h); let ah, lat, y0;
      if (how === 'pace') { ah = 27 + 1.5 * t; lat = w.lat; y0 = mix(-6, 0.75, bell(0, 4.3, 1.1)); } else if (how === 'under') { ah = -7 + 12 * t; lat = w.s * (6.4 - 1.5 * t); y0 = -2.75 - 3.0 * (1 - smooth(0, 0.8, t)) - 2.6 * Math.max(0, t - 3.4) ** 2; } else { ah = 33 - 6 * t; lat = w.s * (7 - 1.6 * t); y0 = -7.4 + 0.5 * Math.sin(t * 1.3); w.glow = 0.95 * smooth(0, 0.9, t) * (t > 2.45 ? Math.max(0, 1 - (t - 2.45) * 9) : 0.88 + 0.12 * Math.sin(t * 5)); if (t > 2.5) y0 -= 4 * (t - 2.5) ** 2; }
      const head = V.add(c.p, V.add(V.mul(w.h, ah), V.mul(side, lat))); for (let i = 0; i < 32; i++) { const sw = (w.kind ? 0.15 : 0.12 + 1.1 * smooth(8, 31, i)) * Math.sin(i * 0.33 - t * 3.4 + w.seed), x = head[0] - w.h[0] * i * ds + side[0] * sw, z = head[2] - w.h[2] * i * ds + side[2] * sw; let y = y0; if (how === 'pace') y += 0.85 * Math.sin(i * 0.46 - t * 2.3 + w.seed) - 1.5 * bodyR(i / 31) - 1.7 * (1 - smooth(1, 6, i)) + this.wy(x, z); else if (!w.kind) y += 0.25 * Math.sin(i * 0.28 - t * 2); P.push([x, y, z]); }
      if (how === 'under') { const j = clamp(Math.round(ah / ds), 0, 31), over = ah > 1 && ah < L ? bodyR(j / 31) : 0; w.over = over; if (over > 0.4) { this.quiet = 1; this.churn(c.p[0] + w.h[0] * 4, c.p[2] + w.h[2] * 4, 3.6, -0.55 * over); if (c.wet > 0 && !G.auto) c.v[1] += 0.5 * over * dt; if (!w.felt) { w.felt = 1; G.snd?.rumble?.(); } if (!CALM) G.shake = Math.max(G.shake, 0.10 * over); } }
    } else { // past you, under water
      const cam = G.crash?.p ?? G.cam.p; w.o ??= [cam[0], this.wy(cam[0], cam[2]), cam[2]]; const u = -9 + 8.2 * t, side = V.cross(UPV, w.h); for (let i = 0; i < 32; i++) { const d = u - i * ds, sw = 1.3 * smooth(4, 31, i) * Math.sin(i * 0.30 - t * 2.3); P.push([w.o[0] + w.F[0] * 11.5 + w.h[0] * d + side[0] * sw, w.o[1] - 4.0 - 0.012 * d * d + 0.3 * Math.sin(d * 0.2), w.o[2] + w.F[2] * 11.5 + w.h[2] * d + side[2] * sw]); } roll = -0.22 * w.s;
    }
    const sd = V.cross(UPV, w.h); w.P = P; w.U = P.map((p, i) => { const f = V.norm(V.sub(P[Math.max(0, i - 1)], P[Math.min(31, i + 1)])), u = upFor(f, sd); return V.add(V.mul(u, Math.cos(roll)), V.mul(V.cross(u, f), Math.sin(roll))); }); w.p = P[0]; w.f = V.norm(V.sub(P[0], P[1])); w.u = w.U[0]; w.jaw = 0.03 + 0.03 * Math.sin(t * 1.3);
    w.spd = how === 'paddle' ? 0.5 : 0.55; if (how !== 'pass' && how !== 'under' && how !== 'light') this.wet(w, dt, s => 1.6 * bodyR(s)); if (t > w.end) w.done = 1;
  }
  pack() {
    let k = 0; for (const w of this.list) { const B = BEASTS[w.kind]; if (k >= 6 || w.P.length < B.n) continue; const o = k * STRIDE, d = this.data; d.set([...(w.f ?? [0, 0, 1]), w.jaw, ...(w.u ?? UPV), w.glow, B.L, w.kind, B.hinge[0] * B.S, B.hinge[1] * B.S], o); for (let i = 0; i < B.n; i++) { d.set(w.P[i], o + 12 + i * 8); d.set(w.U[i], o + 16 + i * 8); } w.slot = k++; } this.n = k;
  }
  kinds() { return this.list.filter(w => w.P.length >= BEASTS[w.kind].n).slice(0, 6).map(w => w.kind); }
}
