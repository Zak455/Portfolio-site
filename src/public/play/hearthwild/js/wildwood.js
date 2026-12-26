// Hearthwild · the small things of the wood in 3D: shaded canopies, ferns, logs with shelf fungus,
// mossy stones, leaf litter, reeds, mist and dew, the wild plants drawn close to how they really
// grow, and the lookalikes a careful forager leaves alone. forage3d.js places them.
import { THREE, M, leaf, instanced, sprig, berryCluster, elderflower, hazelnut, shadowed, canvasTex, rr, rnd, setSeed, fbm } from './dish3d.js';

const TAU = Math.PI * 2;
const C = (c) => new THREE.Color(c);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mat = (color, o = {}) => M.std(Object.assign({ color, roughness: 0.85 }, o));

// ── geometry tools ──────────────────────────────────────────────────────────
// merge keeps colours, and gives every part a colour so vertex colours can be used throughout
export function mergeC(list) {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; parts.forEach((g) => (n += g.attributes.position.count));
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of parts) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3); else col.fill(1, o * 3, (o + c) * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += c;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
export function lumpy(g, amp, f, s) {
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + (fbm(v.x * f + s, v.y * f + v.z * f * 0.7 + s * 2) - 0.5) * amp * 2; p.setXYZ(i, v.x * n, v.y * n, v.z * n); }
  return g;
}
// paint vertex colours with a function of (position, normal) → [r, g, b]
function paint(g, fn) {
  const p = g.attributes.position, nr = g.attributes.normal, n = p.count, col = new Float32Array(n * 3), v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); q.fromBufferAttribute(nr, i); const c = fn(v, q, i); col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
const rgb = (hex) => { const c = C(hex); return [c.r, c.g, c.b]; };
const mixA = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// ── trees: canopies shaded like real foliage (dark inside and under, sunlit on top) ──
// Each canopy is a clump of leaf masses. Vertex colours carry the shading, so the instance colour
// (the species and season tint) multiplies over it and every tree still reads as one living mass.
export function canopyGeo(type) {
  setSeed(type.length * 13 + 5);
  const parts = [];
  if (type === 'pine') {
    for (let i = 0; i < 7; i++) {
      const t = i / 6, r = 0.32 * (1 - t * 0.78) + 0.03, g = new THREE.ConeGeometry(r, 0.26 - t * 0.06, 11, 3, true);
      // droop the tier edge and give it a ragged hem
      const p = g.attributes.position;
      for (let j = 0; j < p.count; j++) { const x = p.getX(j), z = p.getZ(j), d = Math.hypot(x, z) / r, a = Math.atan2(z, x); p.setY(j, p.getY(j) - d * d * 0.05 + Math.sin(a * 11) * 0.012 * d); p.setX(j, x * (1 + Math.sin(a * 7 + i) * 0.08 * d)); p.setZ(j, z * (1 + Math.cos(a * 5 + i) * 0.08 * d)); }
      g.translate(0, 0.25 + t * 0.66, 0); g.rotateY(i * 0.9); lumpy(g, 0.06, 7, i * 3); g.computeVertexNormals();
      parts.push(g);
    }
  } else {
    const birch = type === 'birch', n = birch ? 16 : 13;
    for (let i = 0; i < n; i++) {
      const t = i / n, r = birch ? rr(0.085, 0.125) : rr(0.12, 0.19) * (i < 3 ? 1.2 : 1), g = new THREE.IcosahedronGeometry(r, 3);
      lumpy(g, 0.34, 8, i * 7 + 1);
      if (birch) g.scale(1, 1.35, 1);
      const a = i * 2.39996, d = i === 0 ? 0 : (birch ? 0.03 + Math.sqrt(t) * 0.09 : 0.06 + Math.sqrt(t) * 0.19);
      const y = birch ? 0.48 + t * 0.42 + rr(-0.04, 0.04) : 0.6 + (1 - Math.abs(t - 0.45) * 1.6) * 0.16 + rr(-0.05, 0.05);
      g.translate(Math.cos(a) * d, y, Math.sin(a) * d * 0.85);
      parts.push(g);
    }
  }
  const geo = mergeC(parts);
  // ambient occlusion and sunlit tops, with clumps of lighter and darker leaves
  const box = new THREE.Box3().setFromBufferAttribute(geo.attributes.position), y0 = box.min.y, y1 = box.max.y;
  const dark = rgb(type === 'pine' ? '#3a4a40' : '#4a5640'), lite = rgb(type === 'pine' ? '#e8f0d0' : '#fffbe0');
  paint(geo, (v, nn) => {
    const h = (v.y - y0) / (y1 - y0), out = Math.hypot(v.x, v.z) / 0.3;
    let k = 0.18 + h * 0.5 + Math.max(0, nn.y) * 0.25 + clamp(out) * 0.18 + (fbm(v.x * 22 + 3, v.y * 22 + v.z * 14) - 0.5) * 0.5;
    if (nn.y < -0.2) k *= 0.6;
    return mixA(dark, lite, clamp(k));
  });
  return geo;
}
// trunk with a flared root and a few limbs reaching into the crown
export function trunkGeo(type) {
  setSeed(type.length * 7 + 11);
  const birch = type === 'birch', pine = type === 'pine', r0 = birch ? 0.018 : pine ? 0.03 : 0.036;
  const parts = [];
  const tr = new THREE.CylinderGeometry(r0 * 0.7, r0 * 1.15, 1, 8, 6); tr.translate(0, 0.5, 0);
  { const p = tr.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), f = 1 + Math.max(0, 0.08 - y) * 9; p.setX(i, p.getX(i) * f + Math.sin(y * 9) * 0.004); p.setZ(i, p.getZ(i) * f); } }
  parts.push(tr);
  if (!pine) {
    for (let i = 0; i < (birch ? 4 : 5); i++) {
      const l = birch ? rr(0.16, 0.24) : rr(0.18, 0.28), b = new THREE.CylinderGeometry(r0 * 0.25, r0 * 0.5, l, 5); b.translate(0, l / 2, 0);
      b.rotateZ(rr(0.6, 1.0) * (i % 2 ? 1 : -1)); b.rotateY(i * 1.9); b.translate(0, birch ? 0.45 + i * 0.08 : 0.42 + i * 0.05, 0); parts.push(b);
    }
  }
  for (const g of parts) g.computeVertexNormals();
  const geo = mergeC(parts);
  paint(geo, (v) => { const k = clamp(0.55 + v.y * 0.8); return [k, k, k * 0.97]; });
  return geo;
}

// ── undergrowth ─────────────────────────────────────────────────────────────
// a fern: arching fronds, each a rachis lined with leaflets that shrink to the tip
export function fernGeo(fronds = 8, seed = 3) {
  setSeed(seed);
  const pos = [], col = [];
  const base = rgb('#2c5a24'), tip = rgb('#9ac860');
  for (let f = 0; f < fronds; f++) {
    const yaw = (f / fronds) * TAU + rr(-0.25, 0.25), L = rr(0.75, 1.05), lift = rr(0.5, 0.75), N = 16;
    const ca = Math.cos(yaw), sa = Math.sin(yaw);
    const at = (t) => { const r = t * L, y = Math.sin(t * Math.PI * 0.72) * lift - t * t * 0.25; return [r, y]; };
    for (let i = 1; i < N; i++) {
      const t = i / N, [r, y] = at(t), [r2, y2] = at(t + 1 / N), len = (1 - t) * 0.17 + 0.03, w = len * 0.32;
      for (const side of [-1, 1]) {
        // a leaflet: thin diamond out to the side, tipped slightly forward and down
        const px = [r, y, 0], ex = [r + len * 0.35, y - len * 0.25, side * len], mid1 = [r + len * 0.05 + w * 0.6, y + w * 0.2, side * len * 0.5], mid0 = [r2 - w * 0.2, y2 - w * 0.2, side * len * 0.45];
        const tri = [px, mid1, ex, px, ex, mid0];
        for (const q of tri) { pos.push(q[0] * ca - q[2] * sa, q[1], q[0] * sa + q[2] * ca); const c = mixA(base, tip, t * 0.85 + rnd() * 0.15); col.push(...c); }
      }
      // rachis
      const a = [r, y, 0], b = [r2, y2, 0], th = 0.008 * (1 - t) + 0.002;
      for (const q of [a, b, [b[0], b[1] + th, 0], a, [b[0], b[1] + th, 0], [a[0], a[1] + th * 1.4, 0]]) { pos.push(q[0] * ca - q[2] * sa, q[1], q[0] * sa + q[2] * ca); col.push(...rgb('#3a5a20')); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  // leaf surfaces read best lit from above whichever way they were wound
  const nr = g.attributes.normal; for (let i = 0; i < nr.count; i++) if (nr.getY(i) < 0) nr.setXYZ(i, -nr.getX(i), -nr.getY(i), -nr.getZ(i));
  return g;
}
// a soft bush made of leaf masses, shaded like the canopies
export function bushGeo(seed = 1) {
  setSeed(seed);
  const parts = [];
  for (let i = 0; i < 6; i++) { const r = rr(0.26, 0.4), g = new THREE.IcosahedronGeometry(r, 2); lumpy(g, 0.3, 4, i * 5 + seed); const a = i * 2.4; g.translate(Math.cos(a) * rr(0.1, 0.36), r * 0.7 + rr(0, 0.14), Math.sin(a) * rr(0.05, 0.2)); parts.push(g); }
  const geo = mergeC(parts), dark = rgb('#36452f'), lite = rgb('#f4f8d8');
  paint(geo, (v, nn) => mixA(dark, lite, clamp(0.12 + v.y * 0.65 + Math.max(0, nn.y) * 0.3 + (fbm(v.x * 9, v.y * 9 + v.z * 6) - 0.5) * 0.5)));
  return geo;
}
const ringTex = () => canvasTex('treerings', 128, 128, (c, w) => {
  setSeed(61); c.fillStyle = '#d6b88a'; c.fillRect(0, 0, w, w);
  for (let r = 4; r < w / 2; r += rr(2.5, 5)) { c.strokeStyle = `rgba(120,80,40,${rr(0.25, 0.55)})`; c.lineWidth = rr(0.6, 1.6); c.beginPath(); c.ellipse(w / 2 + rr(-1, 1), w / 2 + rr(-1, 1), r, r * rr(0.96, 1.02), 0, 0, TAU); c.stroke(); }
  for (let i = 0; i < 6; i++) { c.strokeStyle = 'rgba(90,60,30,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(w / 2, w / 2); const a = rnd() * TAU; c.lineTo(w / 2 + Math.cos(a) * w * 0.45, w / 2 + Math.sin(a) * w * 0.45); c.stroke(); }
  const g = c.createRadialGradient(w / 2, w / 2, w * 0.4, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(60,40,20,0)'); g.addColorStop(1, 'rgba(60,36,18,1)'); c.fillStyle = g; c.fillRect(0, 0, w, w);
});
const logBark = () => canvasTex('logbark', 256, 64, (c, w, h) => {
  setSeed(62); c.fillStyle = '#5a4230'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '30,18,10' : '150,120,90'},${rr(0.2, 0.5)})`; c.fillRect(rnd() * w, rnd() * h, rr(20, 70), rr(1, 3)); }
});
// moss sits on whatever faces the sky
const mossy = (g, base, moss = '#5f8a34', amt = 0.55) => { const b = rgb(base), m = rgb(moss); return paint(g, (v, nn) => mixA(b, m, clamp((nn.y - amt) * 3 + (fbm(v.x * 6, v.z * 6 + v.y * 4) - 0.5) * 1.2))); };
// a fallen log with cut ends, moss on top, bracket fungus down one side and a few toadstools
export function fallenLog(len = 1, r = 0.11) {
  setSeed(Math.round(len * 100));
  const g = new THREE.Group();
  const cg = new THREE.CylinderGeometry(r, r * 1.08, len, 16, 8, true); lumpy(cg, 0.06, 5, 4); cg.rotateZ(Math.PI / 2); cg.computeVertexNormals(); mossy(cg, '#ffffff', '#86b04a', 0.45);
  const body = new THREE.Mesh(cg, mat('#ffffff', { map: logBark(), vertexColors: true, roughness: 0.95 })); body.position.y = r * 0.92; g.add(body);
  const ends = mat('#ffffff', { map: ringTex(), roughness: 0.9 });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(r * (s > 0 ? 1 : 1.08), 18), ends); e.rotation.y = s * Math.PI / 2; e.position.set(s * len / 2, r * 0.92, 0); g.add(e); }
  // bracket fungus: stacked half discs with pale rims
  const fm = M.phys({ color: '#c89a5a', roughness: 0.6, sheen: 0.6, sheenColor: C('#fff0d0') }), rim = mat('#f4e6c8');
  for (let i = 0; i < 3; i++) {
    const fr = r * rr(0.28, 0.42), f = new THREE.Mesh(new THREE.CylinderGeometry(fr, fr * 0.9, fr * 0.22, 14, 1, false, 0, Math.PI), fm);
    f.position.set(rr(-len * 0.3, len * 0.3), r * (0.75 + i * 0.12), r * 0.98); f.rotation.y = -Math.PI / 2; g.add(f);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(fr, fr * 0.06, 4, 14, Math.PI), rim); lip.rotation.set(Math.PI / 2, 0, Math.PI); lip.position.copy(f.position); lip.position.y -= fr * 0.11; g.add(lip);
  }
  for (let i = 0; i < 4; i++) g.add(toadstool(rr(0.03, 0.05), i % 2 ? '#c8a070' : '#e8d8b8', rr(-len * 0.45, len * 0.45), rr(0.12, 0.2) * (i % 2 ? 1 : -1)));
  // a scatter of twigs
  for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, rr(0.2, 0.35), 4), mat('#4a3424')); t.rotation.set(Math.PI / 2, 0, rr(-1, 1)); t.position.set(rr(-len * 0.4, len * 0.4), 0.008, rr(0.15, 0.3)); g.add(t); }
  return shadowed(g);
}
export function toadstool(s, color, x = 0, z = 0) {
  const g = new THREE.Group();
  const st = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.18, s * 0.26, s * 1.1, 7), mat('#f2ead8')); st.position.y = s * 0.55;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(s * 0.55, 12, 8, 0, TAU, 0, Math.PI / 2), M.phys({ color, roughness: 0.4, clearcoat: 0.4 })); cap.scale.y = 0.6; cap.position.y = s * 1.05;
  g.add(st, cap); g.position.set(x, 0, z); g.rotation.z = rr(-0.2, 0.2); return g;
}
// an old stump with root flares, rings on top and a cushion of moss
export function stump(r = 0.12) {
  setSeed(Math.round(r * 1000));
  const g = new THREE.Group();
  const h = r * rr(1.2, 1.8), sg = new THREE.CylinderGeometry(r * 0.95, r * 1.2, h, 14, 4); lumpy(sg, 0.08, 6, 2); sg.translate(0, h / 2, 0); sg.computeVertexNormals(); mossy(sg, '#ffffff', '#7aa042', 0.3);
  g.add(new THREE.Mesh(sg, mat('#ffffff', { map: logBark(), vertexColors: true, roughness: 0.95 })));
  const top = new THREE.Mesh(new THREE.CircleGeometry(r * 0.96, 18), mat('#ffffff', { map: ringTex(), roughness: 0.9 })); top.rotation.x = -Math.PI / 2; top.position.y = h + 0.002; g.add(top);
  const bm = mat('#5a4230', { roughness: 1 });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + rr(-0.3, 0.3), l = r * rr(0.9, 1.4), f = new THREE.Mesh(new THREE.ConeGeometry(r * 0.32, l, 6), bm); f.rotation.set(0, -a, Math.PI / 2 - 0.35); f.position.set(Math.cos(a) * (r + l * 0.32), r * 0.14, Math.sin(a) * (r + l * 0.32)); f.rotation.order = 'YZX'; g.add(f); }
  const moss = new THREE.Mesh(lumpy(new THREE.SphereGeometry(r * 0.5, 12, 8, 0, TAU, 0, Math.PI / 2), 0.25, 8, 3), mat('#55782e', { roughness: 1 })); moss.scale.y = 0.35; moss.position.set(r * 0.25, h, r * 0.1); g.add(moss);
  for (let i = 0; i < 3; i++) g.add(toadstool(rr(0.025, 0.04), '#b8743a', Math.cos(i * 2) * r * 1.3, Math.sin(i * 2) * r * 1.3 + r * 0.4));
  return shadowed(g);
}
// a mossy fieldstone
export function stoneGeo(seed = 1) {
  setSeed(seed);
  const g = lumpy(new THREE.IcosahedronGeometry(1, 3), 0.28, 1.6, seed * 3); g.scale(1, rr(0.45, 0.7), rr(0.7, 1)); g.computeVertexNormals();
  const a = rgb('#8a8478'), b = rgb('#b8b0a0'), m = rgb('#6a9238');
  paint(g, (v, nn) => { const n = fbm(v.x * 3 + seed, v.z * 3 + v.y * 2); const s = mixA(a, b, clamp(n * 1.4 - 0.2)); return mixA(s, m, clamp((nn.y - 0.55) * 3 + (n - 0.5) * 1.5)); });
  return g;
}
// a fallen leaf lying on the ground (cupped a little)
export function litterLeafGeo() {
  const g = new THREE.PlaneGeometry(1, 0.55, 2, 1); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setX(i, x * (1 - Math.abs(y) * 0.6)); p.setZ(i, Math.abs(y) * 0.25); }
  g.rotateX(-Math.PI / 2); g.computeVertexNormals(); return g;
}
// reeds and a few bulrushes along the bank
export function reedGeo() {
  const parts = [];
  for (let i = 0; i < 7; i++) { const h = rr(0.6, 1), b = new THREE.PlaneGeometry(0.03, h, 1, 4); b.translate(0, h / 2, 0); const p = b.attributes.position; for (let j = 0; j < p.count; j++) { const y = p.getY(j) / h; p.setX(j, p.getX(j) * (1 - y * 0.85) + y * y * 0.12 * (i % 2 ? 1 : -1)); } b.rotateY(i * 0.9); b.translate(rr(-0.06, 0.06), 0, rr(-0.04, 0.04)); parts.push(b); }
  const geo = mergeC(parts); paint(geo, (v) => mixA(rgb('#3a5a2a'), rgb('#b8c878'), clamp(v.y))); geo.computeVertexNormals(); return geo;
}
export function bulrush() {
  const g = new THREE.Group();
  const st = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 1, 4), mat('#5a7a3a')); st.position.y = 0.5;
  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.14, 3, 8), M.phys({ color: '#5a3418', roughness: 0.9, sheen: 0.8, sheenColor: C('#c89060') })); head.position.y = 0.86;
  g.add(st, head); return g;
}
export function lilyPad(r = 0.1, flower = false) {
  const g = new THREE.Group(), s = new THREE.Shape();
  s.moveTo(0, 0); s.absarc(0, 0, r, 0.25, TAU - 0.05, false); s.lineTo(0, 0);
  const pad = new THREE.Mesh(new THREE.ShapeGeometry(s, 20), M.phys({ color: '#4a7a34', roughness: 0.4, clearcoat: 0.8, side: THREE.DoubleSide })); pad.rotation.x = -Math.PI / 2; g.add(pad);
  if (flower) {
    const pm = M.phys({ color: '#fff4f0', roughness: 0.5, sheen: 1, sheenColor: C('#ffd8e8'), side: THREE.DoubleSide });
    for (let i = 0; i < 10; i++) { const p = leaf(r * 0.5, r * 0.16, '#fff4f0'); p.traverse((m) => m.isMesh && (m.material = pm)); p.rotation.y = (i / 10) * TAU; p.children[0].rotation.x = i < 5 ? -0.5 : -0.9; p.position.y = 0.006; g.add(p); }
    const c = new THREE.Mesh(new THREE.SphereGeometry(r * 0.1, 8, 6), mat('#f2c030')); c.position.y = r * 0.08; g.add(c);
  }
  return g;
}
export function mistTex() {
  return canvasTex('mistband', 256, 64, (c, w, h) => {
    setSeed(71);
    for (let i = 0; i < 70; i++) { const x = rnd() * w, y = h * rr(0.45, 0.8), rx = rr(20, 60), ry = rr(6, 14); const g = c.createRadialGradient(x, y, 0, x, y, rx); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.save(); c.translate(x, y); c.scale(1, ry / rx); c.translate(-x, -y); c.beginPath(); c.arc(x, y, rx, 0, TAU); c.fill(); c.restore(); }
    const f = c.createLinearGradient(0, 0, 0, h); f.addColorStop(0, 'rgba(0,0,0,1)'); f.addColorStop(0.45, 'rgba(0,0,0,0)'); f.addColorStop(0.9, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,1)');
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = f; c.fillRect(0, 0, w, h);
  });
}

// ── wild plants, drawn close to how they grow (unit height ≈ 1, base at y = 0) ──
function upLeaf(len, wid, color, tilt, yaw, arrow) { const l = leaf(len, wid, color, arrow); l.rotation.x = tilt; const g = new THREE.Group(); g.add(l); g.rotation.y = yaw; return g; }
function upSprig(len, ll, color, needles, tilt, yaw) { const s = sprig(len, ll, color, needles); s.rotation.x = tilt; const g = new THREE.Group(); g.add(s); g.rotation.y = yaw; return g; }
function stem(h, r, color, x = 0, z = 0, lean = 0) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r, h, 5), mat(color)); m.geometry.translate(0, h / 2, 0); m.position.set(x, 0, z); m.rotation.z = lean; return m; }
function tipOf(s) { const h = s.geometry.parameters.height; return new THREE.Vector3(s.position.x - Math.sin(s.rotation.z) * h, Math.cos(s.rotation.z) * h, s.position.z); }
// a heart-shaped leaflet (wood sorrel) and a round one (clover)
function leaflet(r, heart, color, chevron) {
  const s = new THREE.Shape();
  if (heart) { s.moveTo(0, 0); s.bezierCurveTo(r * 0.9, r * 0.3, r * 1.1, r * 1.2, r * 0.45, r * 1.15); s.quadraticCurveTo(r * 0.15, r * 1.1, 0, r * 0.85); s.quadraticCurveTo(-r * 0.15, r * 1.1, -r * 0.45, r * 1.15); s.bezierCurveTo(-r * 1.1, r * 1.2, -r * 0.9, r * 0.3, 0, 0); }
  else { s.moveTo(0, 0); s.bezierCurveTo(r * 0.8, r * 0.1, r * 0.8, r * 1.1, 0, r * 1.1); s.bezierCurveTo(-r * 0.8, r * 1.1, -r * 0.8, r * 0.1, 0, 0); }
  const g = new THREE.ShapeGeometry(s, 8); g.rotateX(-Math.PI / 2);
  { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, Math.abs(x) * 0.35); } g.computeVertexNormals(); }
  const grp = new THREE.Group(); grp.add(new THREE.Mesh(g, M.phys({ color, roughness: 0.5, side: THREE.DoubleSide, sheen: 0.3, sheenColor: C('#e0ffc0') })));
  if (chevron) { const cg = new THREE.ShapeGeometry(s, 6); cg.rotateX(-Math.PI / 2); cg.scale(0.55, 1, 0.5); cg.translate(0, 0.004, -r * 0.2); grp.add(new THREE.Mesh(cg, mat('#b8d8a0', { side: THREE.DoubleSide, transparent: true, opacity: 0.6 }))); }
  return grp;
}
function trefoil(h, r, heart, color, chevron) {
  const g = new THREE.Group(); const s = stem(h, 0.008, heart ? '#a8c890' : '#8ab070'); g.add(s);
  for (let i = 0; i < 3; i++) { const l = leaflet(r, heart, color, chevron); l.rotation.set(heart ? 0.25 : 0.1, (i / 3) * TAU, 0); const w = new THREE.Group(); w.add(l); w.position.y = h; g.add(w); }
  return g;
}
// a dome or flat plate of tiny florets (umbel), the carrot family's signature
function umbel(r, color, n, dome, centre) {
  const g = new THREE.Group();
  const fl = new THREE.CircleGeometry(r * 0.06, 5).rotateX(-Math.PI / 2);
  g.add(instanced(fl, M.phys({ color, roughness: 0.6, side: THREE.DoubleSide, sheen: 1, sheenColor: C('#ffffff') }), n, (o) => { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r; o.position.set(Math.cos(a) * d, dome * (1 - (d / r) ** 2) * r + rr(0, r * 0.05), Math.sin(a) * d); o.rotation.set(rr(-0.3, 0.3), rnd() * 6, rr(-0.3, 0.3)); }));
  // spokes
  const sm = mat('#7a9a5a');
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, sp = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, r * 1.05, 3), sm); sp.geometry.translate(0, r * 0.52, 0); sp.rotation.set(0, -a, Math.PI / 2 - 0.5); sp.rotation.order = 'YZX'; sp.position.y = -r * 0.35; g.add(sp); }
  if (centre) { const c = new THREE.Mesh(new THREE.SphereGeometry(r * 0.07, 8, 6), mat(centre)); c.position.y = dome * r + r * 0.03; g.add(c); }
  return g;
}
// six-pointed white stars on a loose ball: ramsons
function starUmbel(r, n) {
  const s = new THREE.Shape(); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, k = i % 2 ? r * 0.04 : r * 0.13; i ? s.lineTo(Math.cos(a) * k, Math.sin(a) * k) : s.moveTo(Math.cos(a) * k, Math.sin(a) * k); }
  const g = new THREE.Group();
  g.add(instanced(new THREE.ShapeGeometry(s), M.phys({ color: '#fffef6', roughness: 0.5, side: THREE.DoubleSide, sheen: 1, sheenColor: C('#ffffff'), emissive: C('#ffffff'), emissiveIntensity: 0.06 }), n, (o) => { const u = rnd() * TAU, v = Math.acos(rr(-0.2, 1)); o.position.set(Math.sin(v) * Math.cos(u) * r, Math.cos(v) * r, Math.sin(v) * Math.sin(u) * r); o.lookAt(o.position.x * 3, o.position.y * 3, o.position.z * 3); }));
  g.add(instanced(new THREE.SphereGeometry(r * 0.03, 5, 4), mat('#d8e080'), n, (o) => { const u = rnd() * TAU, v = Math.acos(rr(-0.2, 1)); o.position.set(Math.sin(v) * Math.cos(u) * r * 1.02, Math.cos(v) * r * 1.02, Math.sin(v) * Math.sin(u) * r * 1.02); }));
  return g;
}
function fiveFlower(r, color, centre = '#f2d040') {
  const g = new THREE.Group(), pm = M.phys({ color, roughness: 0.5, side: THREE.DoubleSide, sheen: 1, sheenColor: C('#ffffff') });
  for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new THREE.CircleGeometry(r * 0.5, 10), pm); p.rotation.x = -Math.PI / 2 + 0.3; const w = new THREE.Group(); p.position.set(0, 0, -r * 0.5); w.add(p); w.rotation.y = (i / 5) * TAU; g.add(w); }
  const c = new THREE.Mesh(new THREE.SphereGeometry(r * 0.22, 8, 6), mat(centre)); c.position.y = r * 0.06; g.add(c);
  return g;
}
const moss = (r) => { const m = new THREE.Mesh(lumpy(new THREE.SphereGeometry(r, 14, 8, 0, TAU, 0, Math.PI / 2), 0.25, 6, 2), mat('#5a8a34', { roughness: 1 })); m.scale.y = 0.28; return m; };

export function wildPlant(id) {
  setSeed(id.length * 29 + 7);
  const g = new THREE.Group();
  switch (id) {
    case 'garlic': { // ramsons: broad soft leaves and loose balls of white stars
      for (let i = 0; i < 8; i++) g.add(upLeaf(rr(0.55, 0.75), rr(0.15, 0.19), i % 2 ? '#3c8c30' : '#4a9a36', rr(0.75, 1.15), (i / 8) * TAU + rr(-0.2, 0.2)));
      for (let i = 0; i < 3; i++) { const s = stem(rr(0.75, 0.95), 0.01, '#6a9a4a', rr(-0.06, 0.06), rr(-0.06, 0.06), rr(-0.15, 0.15)); g.add(s); const u = starUmbel(0.1, 22); u.position.copy(tipOf(s)); g.add(u); }
      return g;
    }
    case 'sorrel': { // wood sorrel: trefoils of folded hearts and little white cups veined lilac
      for (let i = 0; i < 9; i++) { const t = trefoil(rr(0.3, 0.5), 0.11, true, i % 2 ? '#62a840' : '#549a36'); const a = (i / 9) * TAU, d = rr(0.04, 0.2); t.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); t.rotation.z = Math.cos(a) * 0.25; t.rotation.x = Math.sin(a) * 0.25; g.add(t); }
      for (let i = 0; i < 3; i++) { const s = stem(rr(0.45, 0.6), 0.006, '#a8c890', rr(-0.1, 0.1), rr(-0.1, 0.1), rr(-0.25, 0.25)); g.add(s); const f = fiveFlower(0.07, '#fbf4ff', '#f2e080'); f.position.copy(tipOf(s)); f.rotation.x = 0.4; g.add(f); }
      g.add(moss(0.28));
      return g;
    }
    case 'carrot': { // wild carrot: feathery leaves, a lace-flat umbel with one dark floret at its heart
      for (let i = 0; i < 9; i++) g.add(upSprig(rr(0.5, 0.75), 0.1, i % 2 ? '#6aaa4a' : '#5a9a3a', false, rr(0.8, 1.35), (i / 9) * TAU + rr(-0.2, 0.2)));
      for (let i = 0; i < 2; i++) { const s = stem(rr(0.85, 1.05), 0.012, '#7a9a5a', i ? 0.08 : -0.05, i ? -0.04 : 0.04, i ? -0.12 : 0.1); g.add(s); const u = umbel(0.17, '#fffdf4', 120, i ? 0.25 : -0.15, '#5a1a3a'); u.position.copy(tipOf(s)); g.add(u); }
      const root = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.4, 18), M.phys({ color: '#ec7a22', roughness: 0.4, clearcoat: 0.4 })); root.rotation.set(Math.PI, 0, 0.35); root.position.set(0.04, -0.12, 0.02); g.add(root);
      return g;
    }
    case 'thyme': { // a low cushion of tiny leaves with pink-mauve flower heads
      const cushion = new THREE.Mesh(lumpy(new THREE.SphereGeometry(0.42, 20, 12, 0, TAU, 0, Math.PI / 2), 0.2, 5, 3), mat('#5a7a40', { roughness: 1 })); cushion.scale.y = 0.55; g.add(cushion);
      const lv = new THREE.SphereGeometry(0.02, 5, 4).scale(1, 0.4, 0.6);
      g.add(instanced(lv, M.phys({ color: '#7a9a58', roughness: 0.6, sheen: 0.6, sheenColor: C('#d8e8c0') }), 340, (o) => { const u = rnd() * TAU, v = Math.acos(rr(0.05, 1)); o.position.set(Math.sin(v) * Math.cos(u) * 0.43, Math.cos(v) * 0.43 * 0.56, Math.sin(v) * Math.sin(u) * 0.43); o.rotation.set(rnd() * 3, rnd() * 6, 0); }));
      g.add(instanced(new THREE.SphereGeometry(0.028, 7, 5), M.phys({ color: '#c880c8', roughness: 0.6, sheen: 1, sheenColor: C('#ffe0ff') }), 40, (o) => { const u = rnd() * TAU, v = Math.acos(rr(0.35, 1)); o.position.set(Math.sin(v) * Math.cos(u) * 0.45, Math.cos(v) * 0.45 * 0.6 + 0.04, Math.sin(v) * Math.sin(u) * 0.45); o.scale.set(1, 1.4, 1); }));
      for (let i = 0; i < 7; i++) g.add(upSprig(rr(0.3, 0.42), 0.05, '#6a8a48', false, rr(0.5, 0.9), (i / 7) * TAU));
      return g;
    }
    case 'blackberry': { // bramble: arching canes, leaves in threes, berries black and red, a few white flowers
      const cm = mat('#7a3a3a', { roughness: 0.7 });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + rr(-0.3, 0.3), L = rr(0.6, 0.9);
        const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(a) * L * 0.3, L * 0.8, Math.sin(a) * L * 0.25), new THREE.Vector3(Math.cos(a) * L * 0.75, L * 0.7, Math.sin(a) * L * 0.55), new THREE.Vector3(Math.cos(a) * L, L * 0.25, Math.sin(a) * L * 0.75)]);
        g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.014, 5), cm));
        for (let j = 1; j < 5; j++) {
          const p = curve.getPointAt(j / 5);
          for (let k = 0; k < 3; k++) { const l = upLeaf(0.17, 0.08, k === 1 ? '#3a6a30' : '#447834', rr(0.2, 0.6), a + (k - 1) * 0.8); l.position.copy(p); g.add(l); }
          if (j % 2 === 0) { const b = berryCluster(0.05, 0.022, (i + j) % 3 ? '#1a0a1e' : '#b02a2a'); b.scale.setScalar(1.6); b.position.copy(p).add(new THREE.Vector3(0, -0.06, 0)); g.add(b); }
          else if (i % 2) { const f = fiveFlower(0.07, '#fff6f6'); f.position.copy(p).add(new THREE.Vector3(0, 0.03, 0)); g.add(f); }
        }
      }
      return g;
    }
    case 'elderflower': { // an elder bush carrying flat creamy plates
      const bm = mat('#ffffff', { vertexColors: true, roughness: 0.9 }); bm.color = C('#5a8a40');
      for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(bushGeo(5 + i), bm); b.scale.setScalar(rr(0.4, 0.55)); b.position.set((i - 1) * 0.24, 0, rr(-0.05, 0.05)); g.add(b); }
      for (let i = 0; i < 4; i++) { const s = stem(rr(0.55, 0.75), 0.014, '#8a7a5a', (i - 1.5) * 0.12, 0.05, (i - 1.5) * -0.25); g.add(s); }
      for (let i = 0; i < 6; i++) { const f = elderflower(); f.scale.setScalar(2.6); const a = (i / 6) * TAU; f.position.set(Math.cos(a) * 0.26, 0.6 + rr(0, 0.16), Math.sin(a) * 0.18 + 0.12); f.rotation.set(rr(-0.2, 0.2), 0, rr(-0.2, 0.2)); g.add(f); }
      for (let i = 0; i < 8; i++) { const l = upLeaf(0.2, 0.07, '#3e7034', rr(0.3, 0.8), rnd() * TAU, false); l.position.set(rr(-0.3, 0.3), rr(0.3, 0.6), rr(0.1, 0.3)); g.add(l); }
      return g;
    }
    case 'hazelnut': {
      const b = new THREE.Mesh(bushGeo(7), mat('#ffffff', { vertexColors: true, roughness: 0.9 })); b.material.color = C('#6a8a40'); b.scale.setScalar(0.9); g.add(b);
      for (let i = 0; i < 5; i++) { const h = hazelnut(0.06); const a = (i / 5) * TAU + 0.3; h.position.set(Math.cos(a) * 0.36, rr(0.3, 0.55), Math.abs(Math.sin(a)) * 0.28 + 0.1); g.add(h); }
      for (let i = 0; i < 8; i++) { const l = upLeaf(0.22, 0.13, '#5a7a34', rr(0.2, 0.7), rnd() * TAU); l.position.set(rr(-0.35, 0.35), rr(0.25, 0.55), rr(0.1, 0.3)); g.add(l); }
      return g;
    }
    // ── lookalikes: they share the look of the real thing, but not the tells ──
    case 'jackolantern': { // a tight orange cluster growing from buried wood, with sharp true gills
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.6, 10), mat('#5a4230')); log.rotation.z = Math.PI / 2; log.position.y = 0.06; g.add(log);
      const cm = M.phys({ color: '#e8701a', roughness: 0.35, clearcoat: 0.5 }), gm = mat('#f08a2a');
      for (let i = 0; i < 8; i++) {
        const s = rr(0.6, 1), m = new THREE.Group(), a = (i / 8) * TAU, d = rr(0.03, 0.12);
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * s, 0.025 * s, 0.32 * s, 7), gm); st.position.y = 0.16 * s;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.15 * s, 0.09 * s, 18, 1, true), cm); cap.rotation.x = Math.PI; cap.position.y = 0.34 * s;
        const top = new THREE.Mesh(new THREE.CircleGeometry(0.15 * s, 18), cm); top.rotation.x = -Math.PI / 2; top.position.y = 0.385 * s;
        for (let k = 0; k < 14; k++) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.13 * s, 0.035 * s), mat('#f4902e', { side: THREE.DoubleSide })); gl.rotation.y = (k / 14) * Math.PI; gl.position.y = 0.33 * s; m.add(gl); }
        m.add(st, cap, top); m.position.set(Math.cos(a) * d, 0.08, Math.sin(a) * d); m.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); g.add(m);
      }
      return g;
    }
    case 'clover': { // white clover: round leaflets with a pale chevron, white pompom heads
      for (let i = 0; i < 11; i++) { const t = trefoil(rr(0.15, 0.32), 0.09, false, '#4a8a36', true); const a = (i / 11) * TAU, d = rr(0.05, 0.3); t.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); g.add(t); }
      for (let i = 0; i < 3; i++) {
        const s = stem(rr(0.4, 0.55), 0.007, '#8ab070', rr(-0.15, 0.15), rr(-0.15, 0.15), rr(-0.2, 0.2)); g.add(s);
        const head = new THREE.Group(); head.position.copy(tipOf(s));
        head.add(instanced(new THREE.ConeGeometry(0.012, 0.05, 5), M.phys({ color: '#fffdf6', roughness: 0.6, sheen: 1, sheenColor: C('#ffe8f0') }), 40, (o) => { const u = rnd() * TAU, v = Math.acos(rr(-0.6, 1)); const n = new THREE.Vector3(Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)); o.position.copy(n).multiplyScalar(0.05); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); }));
        g.add(head);
      }
      return g;
    }
    case 'hemlock': { // poison hemlock: tall, smooth, purple-blotched stems, domed umbels, no dark floret
      const blot = canvasTex('hemlockstem', 32, 128, (c, w, h) => { setSeed(81); c.fillStyle = '#7aa05a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(110,30,70,${rr(0.6, 0.9)})`; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, rr(2, 6), rr(3, 9), 0, 0, TAU); c.fill(); } });
      const sm = mat('#ffffff', { map: blot, roughness: 0.4 });
      for (let i = 0; i < 3; i++) {
        const h = rr(1.05, 1.3), s = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, h, 7), sm); s.geometry.translate(0, h / 2, 0); s.position.set(rr(-0.08, 0.08), 0, rr(-0.06, 0.06)); s.rotation.z = rr(-0.12, 0.12); g.add(s);
        const u = umbel(0.13, '#fffdf2', 90, 0.6, null); u.position.copy(tipOf(s)); g.add(u);
      }
      for (let i = 0; i < 10; i++) { const sp = upSprig(rr(0.45, 0.7), 0.1, '#2e5a26', false, rr(0.6, 1.2), (i / 10) * TAU); g.add(sp); }
      return g;
    }
    case 'yew': { // yew: flat glossy needles in sprays, fleshy red cups
      const b = new THREE.Mesh(bushGeo(9), mat('#ffffff', { vertexColors: true, roughness: 0.6 })); b.material.color = C('#2e4a2c'); b.scale.set(0.8, 1, 0.8); g.add(b);
      for (let i = 0; i < 10; i++) { const s = upSprig(rr(0.3, 0.42), 0.07, '#1e3a1e', true, rr(0.4, 1.2), (i / 10) * TAU); s.position.y = rr(0.3, 0.7); g.add(s); }
      const am = M.phys({ color: '#d81a2a', roughness: 0.15, clearcoat: 1, transmission: 0.2 }), sd = mat('#2a1a12');
      for (let i = 0; i < 12; i++) { const a = rnd() * TAU, y = rr(0.25, 0.75), r = 0.3 * (1 - (y - 0.25) * 0.6); const c = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8, 0, TAU, 0, Math.PI * 0.7), am); c.rotation.x = Math.PI; c.position.set(Math.cos(a) * r, y, Math.sin(a) * r * 0.7 + 0.08); const s = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), sd); s.position.copy(c.position); s.position.y -= 0.01; g.add(c, s); }
      return g;
    }
    case 'flyagaric': { // fly agaric: scarlet cap with white warts, white gills, a skirt and a bulb
      const one = (s, x, z) => {
        const m = new THREE.Group();
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.07 * s, 0.5 * s, 12), mat('#f6f2e8')); st.position.y = 0.25 * s;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1 * s, 12, 10), mat('#f2ece0')); bulb.scale.y = 0.7; bulb.position.y = 0.05 * s;
        const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.1 * s, 0.05 * s, 14, 1, true), mat('#fbf8ee', { side: THREE.DoubleSide })); skirt.position.y = 0.4 * s;
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.24 * s, 26, 14, 0, TAU, 0, Math.PI / 2), M.phys({ color: '#d4181a', roughness: 0.25, clearcoat: 1 })); cap.scale.y = 0.55; cap.position.y = 0.5 * s;
        const gills = new THREE.Mesh(new THREE.CircleGeometry(0.235 * s, 26), mat('#fbf6e6')); gills.rotation.x = Math.PI / 2; gills.position.y = 0.501 * s;
        m.add(st, bulb, skirt, cap, gills);
        m.add(instanced(new THREE.SphereGeometry(0.018 * s, 6, 4), mat('#fffdf4'), 26, (o) => { const u = rnd() * TAU, v = rr(0.1, 1.25); o.position.set(Math.sin(v) * Math.cos(u) * 0.24 * s, 0.5 * s + Math.cos(v) * 0.24 * s * 0.55, Math.sin(v) * Math.sin(u) * 0.24 * s); o.scale.set(1, 0.5, 1); }));
        m.position.set(x, 0, z); m.rotation.z = rr(-0.1, 0.1); return m;
      };
      g.add(one(1.1, 0, 0), one(0.65, 0.26, 0.1));
      for (let i = 0; i < 5; i++) { const l = leaf(0.16, 0.07, ['#8a5a2a', '#a8743a', '#6a4a2a'][i % 3]); l.position.set(rr(-0.35, 0.35), 0.01, rr(-0.25, 0.25)); l.rotation.y = rnd() * TAU; g.add(l); }
      return g;
    }
  }
  return null;
}
export { shadowed };
