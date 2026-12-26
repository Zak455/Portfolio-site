// Hearthwild · the mise en place around the prep board, and the honest mess each task leaves on it.
// Props are in pixel units for the top-down prep camera (y up off the counter).
import { THREE, M, T, leaf, sprig, instanced, shadowed, canvasTex, rr, rnd, setSeed, fbm } from './dish3d.js';

const TAU = Math.PI * 2;
const C = (c) => new THREE.Color(c);
const lathe = (pts, seg, mat) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), mat);
const ceramic = (c) => M.phys({ color: c, roughness: 0.3, clearcoat: 0.8, side: THREE.DoubleSide });

// ── props (unit ≈ 1, scaled by the caller) ────────────────────────────────────
function pepperMill() {
  const g = new THREE.Group(), wood = M.phys({ color: '#6a3e22', roughness: 0.4, clearcoat: 0.6, map: T.wood() });
  g.add(lathe([[0, 0], [0.32, 0], [0.36, 0.06], [0.3, 0.3], [0.26, 0.7], [0.3, 0.95], [0.34, 1.05], [0.3, 1.12], [0, 1.14]], 32, wood));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), M.phys({ color: '#c8ccd0', metalness: 1, roughness: 0.25 })); knob.position.y = 1.2; g.add(knob);
  return g;
}
function woodenSpoon() {
  const g = new THREE.Group(), wood = M.phys({ color: '#c89a60', roughness: 0.55, clearcoat: 0.2, map: T.wood() });
  const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 1.1, 4, 10), wood); h.rotation.z = Math.PI / 2; h.position.set(-0.35, 0.04, 0); g.add(h);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 12, 0, TAU, 0, Math.PI / 2), wood); b.scale.set(1.35, 0.35, 1); b.rotation.x = Math.PI; b.position.set(0.42, 0.08, 0); g.add(b);
  return g;
}
function loaf() {
  const g = new THREE.Group();
  const crust = canvasTex('crust', 256, 256, (c, w, h) => { setSeed(91); c.fillStyle = '#a8682c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '70,36,10' : '230,190,120'},${rr(0.1, 0.35)})`; c.beginPath(); c.arc(rnd() * w, rnd() * h, rr(1, 4), 0, TAU); c.fill(); } for (let i = 0; i < 1200; i++) { c.fillStyle = 'rgba(255,250,235,.25)'; c.fillRect(rnd() * w, rnd() * h, 1, 1); } });
  const geo = new THREE.SphereGeometry(1, 40, 24); geo.scale(1.25, 0.6, 0.8);
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const sc = y > 0 ? 1 - 0.07 * Math.max(0, Math.cos(x * 9)) * Math.min(1, y * 3) : 1; p.setXYZ(i, x, Math.max(-0.05, y) * sc + 0.05, z); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, M.phys({ map: crust, color: '#ffffff', roughness: 0.75, sheen: 0.3 })); g.add(m);
  // three slashes, flour-dusted
  for (let i = -1; i <= 1; i++) { const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.6, 3, 8), M.std({ color: '#f2dcae', roughness: 1 })); s.rotation.set(Math.PI / 2, 0, 0.5); s.scale.set(1, 1, 0.4); s.position.set(i * 0.55, 0.62, 0); g.add(s); }
  return g;
}
function butter(withPaper = true) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.36, 0.5, 4, 2, 4), M.phys({ color: '#f6dc8a', roughness: 0.35, clearcoat: 0.3, sheen: 0.4, sheenColor: C('#fff4c0') })); b.position.y = 0.18; g.add(b);
  const cut = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36), M.std({ color: '#f8e4a0', roughness: 0.6 })); cut.rotation.y = Math.PI / 2; cut.position.set(0.451, 0.18, 0); g.add(cut);
  if (withPaper) { const pp = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1, 8, 8), M.phys({ color: '#f4efe4', roughness: 0.8, side: THREE.DoubleSide, sheen: 0.4 })); const pa = pp.geometry.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, (fbm(pa.getX(i) * 3, pa.getY(i) * 3) - 0.5) * 0.08); pp.geometry.computeVertexNormals(); pp.rotation.x = -Math.PI / 2; pp.position.y = 0.01; g.add(pp); }
  return g;
}
function lemonHalf() {
  const g = new THREE.Group();
  const rind = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 16, 0, TAU, Math.PI / 2, Math.PI / 2), M.phys({ color: '#f2c82a', roughness: 0.45, clearcoat: 0.5, bumpMap: T.crumb(), bumpScale: 0.4, side: THREE.DoubleSide })); rind.scale.set(1, 0.9, 1); rind.position.y = 0.45; g.add(rind);
  const flesh = canvasTex('lemoncut', 256, 256, (c, w) => { const r = w / 2; c.fillStyle = '#fff6c8'; c.fillRect(0, 0, w, w); for (let i = 0; i < 10; i++) { const a0 = (i / 10) * TAU + 0.05, a1 = ((i + 1) / 10) * TAU - 0.05; c.fillStyle = '#f8dc58'; c.beginPath(); c.moveTo(r, r); c.arc(r, r, r * 0.84, a0, a1); c.closePath(); c.fill(); } for (let i = 0; i < 200; i++) { const a = rnd() * TAU, d = rr(0.1, 0.8) * r; c.fillStyle = 'rgba(255,255,230,.5)'; c.beginPath(); c.ellipse(r + Math.cos(a) * d, r + Math.sin(a) * d, 3, 1, a, 0, TAU); c.fill(); } c.fillStyle = '#fffbe8'; c.beginPath(); c.arc(r, r, r * 0.08, 0, TAU); c.fill(); });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.49, 32), M.phys({ map: flesh, color: '#ffffff', roughness: 0.15, clearcoat: 1, transmission: 0.1 })); face.rotation.x = -Math.PI / 2; face.position.y = 0.451; g.add(face);
  g.rotation.x = Math.PI; g.position.y = 0.9; // cut face up
  return new THREE.Group().add(g);
}
function onion() {
  const g = new THREE.Group();
  const skin = canvasTex('onionskin', 256, 128, (c, w, h) => { setSeed(92); c.fillStyle = '#b8743a'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += rr(3, 9)) { c.strokeStyle = `rgba(${rnd() < 0.5 ? '120,60,20' : '230,180,120'},${rr(0.2, 0.5)})`; c.lineWidth = rr(0.6, 1.6); c.beginPath(); c.moveTo(x, 0); c.lineTo(x + rr(-4, 4), h); c.stroke(); } });
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 20), M.phys({ map: skin, color: '#ffffff', roughness: 0.5, clearcoat: 0.5, sheen: 0.6, sheenColor: C('#ffe0b0') })); b.scale.set(1, 0.85, 1); b.position.y = 0.42; g.add(b);
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 8), M.std({ color: '#8a5a2a', roughness: 0.9 })); top.position.y = 0.92; g.add(top);
  return g;
}
function garlicBulb() {
  const g = new THREE.Group(), m = M.phys({ color: '#f4ecdc', roughness: 0.5, sheen: 0.8, sheenColor: C('#fff4ee') });
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, c = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), m); c.scale.set(0.8, 1.3, 0.8); c.position.set(Math.cos(a) * 0.17, 0.28, Math.sin(a) * 0.17); c.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); g.add(c); }
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 8), m); tip.position.y = 0.6; g.add(tip);
  return g;
}
function bayLeaves() { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const l = leaf(0.9, 0.22, i % 2 ? '#5a6a38' : '#6a7a44'); l.rotation.y = i * 0.7 - 0.5; l.position.set(i * 0.12, 0.01 + i * 0.01, i * 0.1); g.add(l); } return g; }
function eggs() {
  const g = new THREE.Group(), m = M.phys({ color: '#e8c8a0', roughness: 0.55, sheen: 0.3, bumpMap: T.crumb(), bumpScale: 0.15 });
  [[0, 0], [0.55, 0.25]].forEach(([x, z], i) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.25, 24, 16), m); e.scale.set(1.3, 1, 1); e.position.set(x, 0.25, z); e.rotation.y = i * 0.9; g.add(e); });
  return g;
}
function flourBowl() {
  const g = new THREE.Group();
  g.add(lathe([[0, 0.04], [0.5, 0.04], [0.55, 0], [0.7, 0.02], [0.95, 0.3], [1.0, 0.44], [0.95, 0.44], [0.88, 0.3], [0.6, 0.1], [0, 0.08]], 48, ceramic('#dfe4e8')));
  const heapG = new THREE.SphereGeometry(0.86, 32, 16, 0, TAU, 0, Math.PI / 2); heapG.scale(1, 0.32, 1);
  const f = new THREE.Mesh(heapG, M.std({ color: '#fbf7ee', roughness: 1, bumpMap: T.crumb(), bumpScale: 0.3 })); f.position.y = 0.26; g.add(f);
  return g;
}
function twine() {
  const g = new THREE.Group(), m = M.phys({ color: '#d8c49a', roughness: 0.9, sheen: 0.8, sheenColor: C('#fff2d0') });
  for (let i = 0; i < 9; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.34 - i * 0.004, 0.035, 6, 32), m); t.rotation.x = Math.PI / 2; t.position.y = 0.05 + i * 0.07; g.add(t); }
  const end = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.34, 0.6, 0], [0.6, 0.2, 0.2], [0.9, 0.02, 0.1], [1.2, 0.02, 0.35]].map((p) => new THREE.Vector3(...p))), 20, 0.02, 5), m); g.add(end);
  return g;
}
function jarOf(fill, color) {
  const g = new THREE.Group();
  g.add(lathe([[0, 0], [0.38, 0], [0.42, 0.05], [0.42, 0.7], [0.32, 0.8], [0.3, 0.9], [0.34, 0.92]], 32, M.phys({ color: '#e8f4f0', roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.45, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false })));
  setSeed(95);
  g.add(instanced(new THREE.SphereGeometry(0.06, 10, 8), M.phys({ color, roughness: 0.55, sheen: 1, sheenColor: C('#9ab0d8') }), 60, (o) => { const a = rnd() * TAU, d = Math.sqrt(rnd()) * 0.34; o.position.set(Math.cos(a) * d, rr(0.06, fill), Math.sin(a) * d); }));
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 28), M.phys({ color: '#b08a50', roughness: 0.4, map: T.wood() })); lid.position.set(0.55, 0.04, 0.2); g.add(lid);
  return g;
}
function saltDish() {
  const g = new THREE.Group();
  g.add(lathe([[0, 0], [0.42, 0], [0.5, 0.06], [0.55, 0.28], [0.5, 0.28], [0.44, 0.08], [0, 0.06]], 32, ceramic('#3e5a6a')));
  setSeed(96);
  g.add(instanced(new THREE.TetrahedronGeometry(0.05, 0), M.phys({ color: '#ffffff', roughness: 0.2, clearcoat: 1, transmission: 0.3 }), 70, (o) => { const a = rnd() * TAU, d = Math.sqrt(rnd()) * 0.42; o.position.set(Math.cos(a) * d, 0.08 + rnd() * 0.06, Math.sin(a) * d); o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); o.scale.setScalar(rr(0.6, 1.4)); }));
  return g;
}

const SETS = {
  toast: [[loaf, 1.1], [butter, 0.9]],
  trout: [[lemonHalf, 0.9], [butter, 0.8]],
  stew: [[onion, 0.95], [garlicBulb, 0.8], [bayLeaves, 0.8]],
  pheasant: [[jarOf, 0.95, 0.5, '#33405e'], [twine, 0.8]],
  pies: [[flourBowl, 1], [eggs, 0.9]],
};
// lay out the mise en place in the counter margins, away from the board, cup and cloth
export function miseEnPlace(scene, ps, W, H) {
  const { bx, by, bw, bh } = ps, side = (W - bw) / 2;
  if (W < H || side < 110) return;
  setSeed(97);
  const u = Math.min(side * 0.42, 95), put = (o, x, z, ry, s) => { o.position.set(x, -30, z); o.rotation.y = ry; o.scale.setScalar(s); scene.add(shadowed(o)); };
  const L = bx - bw / 2 - side / 2, R = bx + bw / 2 + side / 2;
  const set = SETS[ps.r.id] || [];
  const spots = [[L, by - bh * 0.32, -0.4], [R, by + bh * 0.7, 0.6], [L + u * 0.2, by + bh * 0.66, 0.3]];
  set.forEach(([fn, sc, ...args], i) => { const sp = spots[i]; if (sp) put(fn(...args), sp[0], sp[1], sp[2], u * sc); });
  put(pepperMill(), R - u * 0.2, by - bh * 0.05, 0, u * 0.62);
  put(saltDish(), R + u * 0.25, by - bh * 0.2, 0, u * 0.5);
  put(woodenSpoon(), L, by + bh * 0.04, 1.45, u * 0.9);
}

// ── scraps: what each finished task leaves behind on the board ───────────────
// placed in a ring near the board's edge so the next ingredient always has a clear middle
export function scraps(def, ps) {
  const g = new THREE.Group(), { bx, by, bw, bh } = ps;
  setSeed(300 + (def.title || '').length * 7);
  const ring = (n, place) => { const pts = []; for (let i = 0; i < n; i++) { const a = rnd() * TAU, k = rr(0.6, 0.92); pts.push([bx + Math.cos(a) * bw * 0.46 * k, by + Math.sin(a) * bh * 0.46 * k, a]); } return pts; };
  const add = (geo, mat, pts, sc, fn) => { const im = new THREE.InstancedMesh(geo, mat, pts.length), o = new THREE.Object3D(); pts.forEach(([x, z, a], i) => { o.position.set(x, 1, z); o.rotation.set(0, a + rr(-1, 1), 0); o.scale.setScalar(sc * rr(0.6, 1.4)); if (fn) fn(o, i); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = true; im.receiveShadow = true; g.add(im); };
  const t = def.type, m = def.mode, ing = def.ing;
  if (t === 'rub' && m === 'brush') {
    add(new THREE.IcosahedronGeometry(1, 1), M.std({ color: '#4a3424', roughness: 1, flatShading: true }), ring(60), 2.2, (o) => o.scale.y *= 0.6);
    add(new THREE.CapsuleGeometry(0.15, 5, 2, 4), M.std({ color: '#8a6a3a', roughness: 0.9 }), ring(8), 2, (o) => { o.rotation.z = Math.PI / 2; });
  } else if (t === 'rub' && m === 'scale') {
    add(new THREE.CircleGeometry(1, 8).rotateX(-Math.PI / 2), M.phys({ color: '#dfe8ec', metalness: 0.8, roughness: 0.2, iridescence: 1, transparent: true, opacity: 0.85, side: THREE.DoubleSide }), ring(90), 2.6, (o) => { o.rotation.x = rr(-0.3, 0.3); o.scale.z *= 0.8; });
  } else if ((t === 'rub' && m === 'pluck') || m === 'breast') {
    const fg = new THREE.PlaneGeometry(1, 0.35, 4, 1); { const p = fg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.15); } fg.rotateX(-Math.PI / 2);
    const feathers = [['#8a4a22', 18], ['#c07a3a', 12], ['#3a2a1a', 8], ['#e8d8c0', 6]];
    for (const [col, n] of feathers) add(fg, M.phys({ color: col, roughness: 0.7, sheen: 1, sheenColor: C('#ffe0c0'), side: THREE.DoubleSide }), ring(n), 34, (o) => (o.rotation.x = rr(-0.2, 0.2)));
  } else if (t === 'peel') {
    const curl = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => new THREE.Vector3(i * 0.25, 0.25 + Math.sin(i * 1.4) * 0.25, Math.cos(i * 1.4) * 0.25))), 40, 0.08, 4);
    curl.scale(1, 1, 1); add(curl, M.phys({ color: '#d8661c', roughness: 0.5, clearcoat: 0.4 }), ring(9), 14, (o) => o.scale.set(o.scale.x, o.scale.y * 0.5, o.scale.z * 0.6));
  } else if (t === 'chop' && (ing === 'garlic' || ing === 'sorrel')) {
    add(new THREE.CircleGeometry(1, 5).rotateX(-Math.PI / 2), M.phys({ color: ing === 'garlic' ? '#4a8c34' : '#4c9238', roughness: 0.5, side: THREE.DoubleSide }), ring(40), 3.4, (o) => (o.scale.z *= rr(0.4, 0.8)));
    add(new THREE.CircleGeometry(1, 5).rotateX(-Math.PI / 2), M.std({ color: '#3a6a28', transparent: true, opacity: 0.35, depthWrite: false }), ring(10), 9);
  } else if (t === 'chop' && (ing === 'chanterelle' || ing === 'porcini')) {
    add(new THREE.IcosahedronGeometry(1, 0), M.std({ color: ing === 'porcini' ? '#efe2c4' : '#f2b040', roughness: 0.7, flatShading: true }), ring(26), 2.2, (o) => (o.scale.y *= 0.5));
  } else if (t === 'chop' && ing === 'venison') {
    add(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), M.phys({ color: '#5a0a12', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.7, depthWrite: false }), ring(12), 7, (o) => (o.scale.z *= rr(0.5, 1)));
    add(new THREE.PlaneGeometry(1, 0.3).rotateX(-Math.PI / 2), M.phys({ color: '#e8e4f0', roughness: 0.3, clearcoat: 1, transparent: true, opacity: 0.8, side: THREE.DoubleSide }), ring(5), 20);
  } else if (m === 'fillet') {
    add(new THREE.CylinderGeometry(0.06, 0.03, 1, 4).rotateZ(Math.PI / 2), M.phys({ color: '#f2eee4', roughness: 0.3, clearcoat: 0.6 }), ring(16), 14);
    add(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), M.phys({ color: '#d0a0a0', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.4, depthWrite: false }), ring(6), 8);
  } else if (m === 'strip') {
    const lg = new THREE.SphereGeometry(1, 8, 6); lg.scale(1, 0.5, 0.62);
    add(lg, M.phys({ color: '#5f7d4a', roughness: 0.62, sheen: 0.8, sheenColor: C('#cfe0c0') }), ring(30), 3.2);
  } else if (t === 'grind') {
    add(new THREE.CircleGeometry(1, 6).rotateX(-Math.PI / 2), M.std({ color: '#46507a', roughness: 1, transparent: true, opacity: 0.6, depthWrite: false }), ring(30), 1.6);
  } else if (t === 'roll') {
    add(new THREE.CircleGeometry(1, 6).rotateX(-Math.PI / 2), M.std({ color: '#fffaf0', roughness: 1, transparent: true, opacity: 0.5, depthWrite: false }), ring(90), 2.4);
  } else if (m === 'joint') {
    add(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), M.phys({ color: '#b86a6a', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.35, depthWrite: false }), ring(6), 8);
  }
  return g;
}
