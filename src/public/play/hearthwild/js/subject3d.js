// Hearthwild · the things you prepare, in 3D. Each prep task (brush, scale, pluck, chop, dice,
// fillet, joint, take the breasts, strip, peel) gets a lit model lying on the board. The game logic,
// input and guides stay in prep.js; this module mirrors each task's state every frame:
//  - rub: the task's own dirt / scale / feather mask is projected onto the model as a decal,
//    so every stroke you scrub away clears the real surface
//  - chop and dice: the model is cut with clipping planes at each cut, the pieces part, and the
//    cut faces show the flesh inside
//  - trace: fillets lift off, legs come away, breasts rise, leaves strip off the stem
//  - peel: strips of skin come off the carrot band by band
// Model units: 1 = the 2D sprite's size. x right, z down the screen, y up off the board.
import { THREE, M, T, blob, leaf, canvasTex, rr, rnd, setSeed, fbm, chanterelle, breastWhole, speckle } from './dish3d.js';
import { ing3d } from './cook3d.js';

const TAU = Math.PI * 2;
const C = (c) => new THREE.Color(c);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;

// planar UVs from the top view, so a side-on painted texture wraps the lying model
function topUV(g, x0, x1, z0, z1) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) - x0) / (x1 - x0); uv[i * 2 + 1] = 1 - (p.getZ(i) - z0) / (z1 - z0); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
const meatMat = (color, o = {}) => M.phys(Object.assign({ color, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.45, sheen: 0.35, sheenColor: C('#ffb8a0'), bumpMap: BT.fiber(), bumpScale: 1.5 }, o));

// ── textures ────────────────────────────────────────────────────────────────
const TX = {
  trout: () => canvasTex('troutside2', 1024, 512, (c, w, h) => {
    setSeed(71);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#2e3e2a'); g.addColorStop(0.22, '#536a44'); g.addColorStop(0.38, '#8c9472'); g.addColorStop(0.49, '#cf8e96'); g.addColorStop(0.56, '#dfa6a6'); g.addColorStop(0.66, '#e6e2d6'); g.addColorStop(1, '#f7f5ee');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { c.strokeStyle = `rgba(255,255,255,${rr(0.04, 0.12)})`; c.lineWidth = 1; c.beginPath(); const y = rnd() * h; c.moveTo(0, y); c.lineTo(w, y + rr(-6, 6)); c.stroke(); }
    c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 1; for (let x = -h; x < w; x += 9) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + h, h); c.stroke(); c.beginPath(); c.moveTo(x + h, 0); c.lineTo(x, h); c.stroke(); }
    for (let i = 0; i < 320; i++) { const y = Math.pow(rnd(), 1.3) * h * 0.64; c.fillStyle = `rgba(18,20,14,${rr(0.5, 0.9)})`; c.beginPath(); c.ellipse(rnd() * w, y, rr(2, 5.5), rr(1.6, 4.5), rnd() * 3, 0, TAU); c.fill(); }
    for (let i = 0; i < 18; i++) { const x = rnd() * w, y = h * rr(0.42, 0.55); c.fillStyle = 'rgba(200,60,60,.55)'; c.beginPath(); c.arc(x, y, rr(2, 3.5), 0, TAU); c.fill(); }
  }, { repeat: 1 }),
  porcini: () => canvasTex('porcinistem', 256, 256, (c, w, h) => { setSeed(72); c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); speckle(c, w, h, 160, ['#b8a080', '#d8c8a8', '#ffffff'], 0.6, 1.8); for (let i = 0; i < 40; i++) { c.strokeStyle = 'rgba(150,120,90,.25)'; c.beginPath(); const x = rnd() * w; c.moveTo(x, 0); c.lineTo(x + rr(-20, 20), h); c.stroke(); } }),
  pcap: () => canvasTex('porcinicap2', 256, 256, (c, w, h) => { setSeed(73); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#56402a'); g.addColorStop(0.55, '#7c5a3c'); g.addColorStop(0.85, '#a08058'); g.addColorStop(1, '#d4b88e'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 30; i++) { const x = rnd() * w, y = rnd() * h * 0.7; const r = c.createRadialGradient(x, y, 0, x, y, rr(10, 30)); r.addColorStop(0, 'rgba(40,18,6,.3)'); r.addColorStop(1, 'rgba(40,18,6,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h); } speckle(c, w, h, 60, ['#3a2010', '#c08a58'], 0.6, 1.6); }),
  silver: () => canvasTex('silverskin2', 512, 256, (c, w, h) => { setSeed(78); c.clearRect(0, 0, w, h); for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(235,238,250,${rr(0.04, 0.14)})`; c.lineWidth = rr(6, 22); c.beginPath(); const y = rnd() * h; c.moveTo(rr(-40, w * 0.4), y); c.bezierCurveTo(w * 0.3, y + rr(-30, 30), w * 0.6, y + rr(-30, 30), rr(w * 0.6, w + 40), y + rr(-20, 20)); c.stroke(); } }),
  venison: () => canvasTex('venisonside5', 512, 512, (c, w, h) => {
    setSeed(74); c.fillStyle = '#5c1a22'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const n = fbm(x / 60, y / 22); c.fillStyle = `rgba(${n > 0.5 ? '150,40,44' : '50,6,10'},${Math.abs(n - 0.5) * 0.8})`; c.fillRect(x, y, 4, 4); }
    for (let i = 0; i < 220; i++) { c.strokeStyle = `rgba(${rnd() < 0.5 ? '30,0,4' : '170,60,60'},${rr(0.12, 0.3)})`; c.lineWidth = rr(0.6, 1.8); c.beginPath(); const y = rnd() * h; c.moveTo(0, y); for (let x = 0; x <= w; x += 40) c.lineTo(x, y + Math.sin(x * 0.02 + i) * 4); c.stroke(); }
    for (let i = 0; i < 24; i++) { c.strokeStyle = `rgba(225,225,240,${rr(0.04, 0.1)})`; c.lineWidth = rr(8, 20); c.beginPath(); const y = rnd() * h * 0.5; c.moveTo(rr(-40, w * 0.3), y); c.bezierCurveTo(w * 0.3, y + rr(-20, 20), w * 0.6, y + rr(-20, 20), rr(w * 0.7, w + 40), y + rr(-14, 14)); c.stroke(); }
    for (let i = 0; i < 26; i++) { c.strokeStyle = `rgba(245,220,215,${rr(0.18, 0.4)})`; c.lineWidth = rr(0.5, 1.4); c.beginPath(); let x = rnd() * w, y = rnd() * h; c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += rr(-24, 24); y += rr(-10, 10); c.lineTo(x, y); } c.stroke(); }
  }),
  skin: () => canvasTex('birdskin2', 512, 512, (c, w, h) => { setSeed(75); c.fillStyle = '#e2b896'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { const x = rnd() * w, y = rnd() * h, r = rr(20, 70), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rnd() < 0.5 ? '200,140,120' : '240,210,170'},.35)`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); } for (let y = 4; y < h; y += 9) for (let x = (y / 9) % 2 ? 0 : 4.5; x < w; x += 9) { c.fillStyle = `rgba(150,96,72,${rr(0.25, 0.5)})`; c.beginPath(); c.arc(x + rr(-1.5, 1.5), y + rr(-1.5, 1.5), rr(0.9, 1.7), 0, TAU); c.fill(); } }),
  rabbit: () => canvasTex('rabbitmeat2', 256, 256, (c, w, h) => { setSeed(76); c.fillStyle = '#c87870'; c.fillRect(0, 0, w, h); for (let i = 0; i < 14; i++) { const x = rnd() * w, y = rnd() * h, g = c.createRadialGradient(x, y, 0, x, y, rr(20, 50)); g.addColorStop(0, 'rgba(235,235,245,.35)'); g.addColorStop(1, 'rgba(235,235,245,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); } for (let i = 0; i < 50; i++) { c.strokeStyle = `rgba(250,215,205,${rr(0.15, 0.4)})`; c.lineWidth = rr(0.8, 2.5); c.beginPath(); const y = rnd() * h; c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + rr(-20, 20), w * 0.7, y + rr(-20, 20), w, y); c.stroke(); } }),
  carrotskin: () => canvasTex('carrotskin', 256, 64, (c, w, h) => { setSeed(77); c.fillStyle = '#a8501a'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += rr(5, 12)) { c.strokeStyle = `rgba(70,30,8,${rr(0.3, 0.6)})`; c.lineWidth = 1; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + rr(-3, 3), h); c.stroke(); } speckle(c, w, h, 120, ['#6a3010', '#c87a3a'], 0.5, 1.4); }),
};

// height maps for bump: fine surface detail so nothing reads as smooth plastic
const BT = {
  fiber: () => canvasTex('b-fiber', 256, 256, (c, w, h) => { setSeed(81); c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.strokeStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rr(0.08, 0.3)})`; c.lineWidth = rr(0.6, 2.2); const y = rnd() * h; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= w; x += 32) c.lineTo(x, y + Math.sin(x * 0.03 + i) * 3); c.stroke(); } }, { srgb: false }),
  pores: () => canvasTex('b-pores', 256, 256, (c, w, h) => { setSeed(82); c.fillStyle = '#909090'; c.fillRect(0, 0, w, h); for (let i = 0; i < 1600; i++) { c.fillStyle = `rgba(0,0,0,${rr(0.15, 0.45)})`; c.beginPath(); c.arc(rnd() * w, rnd() * h, rr(0.6, 1.6), 0, TAU); c.fill(); } for (let i = 0; i < 40; i++) { c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 1; c.beginPath(); const x = rnd() * w, y = rnd() * h; c.moveTo(x, y); c.lineTo(x + rr(-30, 30), y + rr(-30, 30)); c.stroke(); } }, { srgb: false }),
  grain: () => canvasTex('b-grain', 256, 256, (c, w, h) => { setSeed(83); const d = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = (fbm(x / 18, y / 18) * 0.7 + rnd() * 0.3) * 255, k = (y * w + x) * 4; d.data[k] = d.data[k + 1] = d.data[k + 2] = v; d.data[k + 3] = 255; } c.putImageData(d, 0, 0); }, { srgb: false }),
  rings: () => canvasTex('b-rings', 256, 64, (c, w, h) => { setSeed(84); c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += rr(6, 16)) { c.fillStyle = `rgba(0,0,0,${rr(0.25, 0.6)})`; c.fillRect(x, 0, rr(1, 2.5), h); } for (let i = 0; i < 80; i++) { c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(rnd() * w, rnd() * h, rr(2, 6), 1); } }, { srgb: false }),
  net: () => canvasTex('b-net', 256, 256, (c, w, h) => { setSeed(85); c.fillStyle = '#a0a0a0'; c.fillRect(0, 0, w, h); const pts = []; for (let i = 0; i < 70; i++) pts.push([rnd() * w, rnd() * h]); c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 1.4; for (const [x, y] of pts) { const nb = pts.map((q) => [Math.hypot(q[0] - x, q[1] - y), q]).sort((a, b) => a[0] - b[0]).slice(1, 4); for (const [, q] of nb) { c.beginPath(); c.moveTo(x, y); c.lineTo(q[0], q[1]); c.stroke(); } } }, { srgb: false }),
};
function tune(o) {
  o.traverse((m) => { if (m.material) [].concat(m.material).forEach((mt) => { if (mt.envMapIntensity !== undefined) mt.envMapIntensity = mt.userData.env ?? 0.38; }); });
  return o;
}

function instancedFrom(geo, mat, list, place) {
  const im = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((e, i) => { place(o, e); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  im.castShadow = true; return im;
}

// ── models ──────────────────────────────────────────────────────────────────
// a lathe profile [[r, axial], ...] revolved round the x axis and laid on its side on the board:
// the round cross-section is squashed into a half-height oval that rests on y = 0
function lyingLathe(prof, seg, warp, squash = 0.6) {
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg), p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const lx = p.getX(i), lz = p.getZ(i), ax = p.getY(i), a = Math.atan2(lz, lx);
    let rv = Math.hypot(lx, lz); const w = warp ? warp(a, ax, rv, i) : null;
    let axo = ax; if (w) { rv *= w.k ?? 1; axo += w.dy ?? 0; if (w.c) { col[i * 3] = w.c.r; col[i * 3 + 1] = w.c.g; col[i * 3 + 2] = w.c.b; } }
    const cy = Math.cos(a), sz = Math.sin(a);
    p.setXYZ(i, axo, rv * (cy * 0.5 + 0.5) * squash * 2, -rv * sz);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals(); return g;
}
function chanterelleM() {
  // stem at -x, funnel cap flaring to +x; forked false gills run down the outside of the funnel
  const prof = [[0, -0.95], [0.1, -0.95], [0.13, -0.75], [0.14, -0.45], [0.17, -0.15], [0.24, 0.12], [0.36, 0.34], [0.52, 0.52], [0.68, 0.68], [0.78, 0.8], [0.8, 0.86], [0.74, 0.9], [0.5, 0.84], [0.24, 0.8], [0, 0.78]];
  const cStem = C('#f4c46a'), cGill = C('#f2a83c'), cCap = C('#e88a1e'), tmp = new THREE.Color();
  const geo = lyingLathe(prof, 96, (a, ax, rv) => {
    const t = clamp((ax + 0.1) / 0.95), inside = ax > 0.79 && rv < 0.76;
    const wave = 1 + (Math.sin(a * 3 + 1) * 0.12 + Math.sin(a * 7 + 2) * 0.05) * t * t;
    const gill = !inside && ax > -0.3 && ax < 0.8 ? Math.pow(Math.abs(Math.sin(a * 17 + Math.sin(a * 3) * 0.6 + ax * 1.5)), 8) * 0.04 * clamp((ax + 0.3) * 2) : 0;
    tmp.copy(cStem).lerp(cGill, clamp((ax + 0.3) * 1.4)); if (ax > 0.7 || inside) tmp.lerp(cCap, inside ? 0.8 : clamp((ax - 0.7) * 6));
    tmp.offsetHSL(0, 0, -gill * 3);
    return { k: wave * (1 + gill), dy: Math.sin(a * 5) * 0.05 * t * t, c: tmp.clone() };
  }, 0.42);
  geo.rotateY(Math.PI / 2); geo.scale(0.95, 1, 0.95);
  const m = new THREE.Mesh(geo, M.phys({ vertexColors: true, roughness: 0.64, sheen: 0.6, sheenColor: C('#ffd890'), bumpMap: BT.grain(), bumpScale: 1.2 }));
  m.userData.flesh = '#fbe8b8';
  return new THREE.Group().add(m);
}
function porciniM() {
  const g = new THREE.Group();
  // bulbous stem lying with its base towards the viewer (+z), fine white net near the cap
  const stemG = lyingLathe([[0, -0.3], [0.26, -0.3], [0.3, -0.1], [0.36, 0.15], [0.42, 0.42], [0.41, 0.6], [0.32, 0.74], [0.14, 0.8], [0, 0.8]], 48, (a, ax) => ({ c: C('#e9dcc0').lerp(C('#c8a87a'), clamp((ax - 0.2) * 1.6)), k: 1 + (fbm(a * 2, ax * 3) - 0.5) * 0.08 }), 0.62);
  stemG.rotateY(-Math.PI / 2); topUV(stemG, -0.45, 0.45, -0.35, 0.85);
  const stem = new THREE.Mesh(stemG, M.phys({ vertexColors: true, map: TX.porcini(), roughness: 0.82, sheen: 0.25, sheenColor: C('#fff4dc'), bumpMap: BT.net(), bumpScale: 1.2 }));
  stem.position.set(0, 0, 0.02); stem.userData.flesh = '#f6eedc'; g.add(stem);
  // cap: a fat dome, flat on the side that meets the stem
  const capG = blob(0.84, 0.38, 0.42, 0.035, 2, 2, 48), cp = capG.attributes.position;
  for (let i = 0; i < cp.count; i++) { const z = cp.getZ(i); if (z > 0) cp.setZ(i, z * 0.32); cp.setY(i, Math.max(-0.02, cp.getY(i))); }
  capG.computeVertexNormals(); topUV(capG, -0.84, 0.84, -0.42, 0.42);
  const cap = new THREE.Mesh(capG, M.phys({ map: TX.pcap(), roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.35, sheen: 0.3, sheenColor: C('#ffcf9a'), bumpMap: BT.grain(), bumpScale: 1 }));
  cap.position.set(0, 0.02, -0.34); cap.userData.flesh = '#f4e8cc'; g.add(cap);
  // the spongy pore layer under the cap
  const pores = new THREE.Mesh(blob(0.76, 0.3, 0.09, 0.02, 2, 3, 40), M.phys({ color: '#86784a', roughness: 0.9, bumpMap: BT.pores(), bumpScale: 3 }));
  pores.position.set(0, 0.05, -0.24); pores.userData.flesh = '#e8d8a0'; g.add(pores);
  return g;
}
// a real leaf: a dense grid between two outline curves, cupped across, arched along, with a
// creased midrib and vertex colour (paler rib and base, deeper edges)
function broadLeaf(len, wid, col, o = {}) {
  const nu = 28, nv = 10, pos = [], cols = [], idx = [], base = C(col), rib = base.clone().offsetHSL(0.02, -0.12, 0.14), edge = base.clone().offsetHSL(0, 0.05, -0.08), tmp = new THREE.Color();
  const wf = o.wf || ((u) => Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 0.85));
  for (let i = 0; i <= nu; i++) {
    const u = i / nu, w = wid * wf(u);
    for (let j = 0; j <= nv; j++) {
      const v = (j / nv) * 2 - 1, x = u * len, z = v * w;
      const y = Math.abs(v) * w * (o.cup ?? 0.35) * (1 - Math.abs(v) * 0.4) + Math.sin(u * Math.PI) * len * (o.arch ?? 0.05) - (Math.abs(v) < 0.12 ? w * 0.06 : 0) + Math.sin(u * 9 + v * 2 + (o.seed || 0)) * w * (o.wave ?? 0.08) * Math.abs(v);
      pos.push(x, y, z);
      tmp.copy(base).lerp(edge, Math.abs(v)); if (Math.abs(v) < 0.1) tmp.lerp(rib, 0.7); tmp.lerp(rib, Math.max(0, 0.3 - u) * 1.6);
      cols.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.setIndex(idx);
  const uv = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) uv.push(i / nu, j / nv); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, M.phys({ vertexColors: true, roughness: o.rough ?? 0.5, sheen: 0.5, sheenColor: C('#e0ffc0'), clearcoat: o.coat ?? 0.15, clearcoatRoughness: 0.5, side: THREE.DoubleSide, bumpMap: BT.grain(), bumpScale: 0.6 }));
  return m;
}
function starFlower(r) { // six pointed ramsons star
  const sh = new THREE.Shape(); for (let i = 0; i <= 12; i++) { const a = (i / 12) * TAU, k = i % 2 ? r * 0.38 : r; i ? sh.lineTo(Math.cos(a) * k, Math.sin(a) * k) : sh.moveTo(k, 0); }
  return new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2);
}
function garlicM() {
  const g = new THREE.Group(); setSeed(201);
  // a loose bunch of broad ramsons leaves, stalks gathered at the base (+z), tips fanning up the board
  for (let i = 0; i < 6; i++) {
    const L = 1.45 + rr(-0.1, 0.08), l = broadLeaf(L, 0.19 + rr(-0.02, 0.03), i % 2 ? '#3f7d2c' : '#4a8c34', { seed: i * 3, cup: 0.3, wave: 0.12, flesh: '#9fd07a' });
    l.rotation.y = Math.PI / 2 + (i - 2.5) * 0.1 + rr(-0.04, 0.04); l.rotation.x = rr(-0.15, 0.15);
    l.position.set(rr(-0.04, 0.04), 0.03 + i * 0.022, 0.62); g.add(l);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.42, 6), M.phys({ color: '#d8e8b8', roughness: 0.5, sheen: 0.4 })); st.rotation.set(Math.PI / 2, 0, (i - 2.5) * 0.04); st.position.set(rr(-0.03, 0.03), 0.03, 0.82); st.userData.flesh = '#f0f8e0'; g.add(st);
  }
  // one flowering stem with its umbel of white stars
  const fs = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 1.5, 6), M.phys({ color: '#7aa858', roughness: 0.5 })); fs.rotation.set(Math.PI / 2, 0, 0.12); fs.position.set(0.12, 0.13, 0.08); g.add(fs);
  const fl = new THREE.Group(); fl.position.set(0.2, 0.16, -0.72);
  const pet = M.phys({ color: '#fbfbf4', roughness: 0.55, side: THREE.DoubleSide, sheen: 1, sheenColor: C('#ffffff') }), eye = M.std({ color: '#e8e0a0' });
  for (let i = 0; i < 16; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * 0.15, f = new THREE.Mesh(starFlower(rr(0.035, 0.048)), pet);
    f.position.set(Math.cos(a) * d, rr(0, 0.05), Math.sin(a) * d * 0.8); f.rotation.set(rr(-0.4, 0.4), rnd() * 6, rr(-0.4, 0.4)); fl.add(f);
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 4), eye); c.position.copy(f.position); c.position.y += 0.006; fl.add(c);
  }
  g.add(fl);
  return g;
}
function sorrelM() {
  const g = new THREE.Group(); setSeed(202);
  // arrow-headed sorrel leaves on slim stalks, overlapping like a little posy
  const wf = (u) => (u < 0.15 ? 0.75 + u * 1.67 : Math.pow(Math.max(0, 1 - (u - 0.15) / 0.85), 0.42));
  for (let i = 0; i < 6; i++) {
    const yaw = (i - 2.5) * 0.34 + rr(-0.06, 0.06), L = rr(0.78, 0.95);
    const l = broadLeaf(L * 0.9, 0.3, i % 2 ? '#3f8530' : '#4c9238', { wf, seed: i, cup: 0.25, wave: 0.06, coat: 0.2, flesh: '#a8d888' });
    l.rotation.y = Math.PI / 2 + yaw; l.position.set(Math.sin(yaw) * 0.1, 0.04 + i * 0.03, 0.3 - Math.cos(yaw) * 0.08); g.add(l);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.5, 5), M.phys({ color: '#7a9a40', roughness: 0.6 })); st.rotation.set(Math.PI / 2, 0, -yaw); st.position.set(-Math.sin(yaw) * 0.18, 0.03, 0.55); st.userData.flesh = '#c8e0a0'; g.add(st);
  }
  return g;
}
function carrotGeo(r0 = 0.17, inflate = 1) {
  const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24, r = r0 * Math.pow(1 - t, 0.75) * (1 + Math.sin(t * 40) * 0.015) * inflate; pts.push(new THREE.Vector2(Math.max(0.002, r), t * 1.85)); }
  pts.unshift(new THREE.Vector2(0.0, -0.005)); pts.splice(1, 0, new THREE.Vector2(r0 * 0.85 * inflate, 0));
  const g = new THREE.LatheGeometry(pts, 32); g.rotateZ(-Math.PI / 2); g.translate(-0.85, r0, 0); return g;
}
function carrotM(opt = {}) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(carrotGeo(), M.phys({ color: '#e06a14', roughness: 0.55, clearcoat: 0.12, clearcoatRoughness: 0.5, bumpMap: BT.rings(), bumpScale: 1.6 })); body.userData.flesh = '#f07a20'; body.userData.cap = 'carrot'; g.add(body);
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 10, 0, TAU, 0, Math.PI / 2), M.phys({ color: '#9a7a2a', roughness: 0.7 })); crown.rotation.z = Math.PI / 2; crown.scale.set(1, 0.25, 1); crown.position.set(-0.86, 0.17, 0); g.add(crown);
  if (!opt.noTop) {
    // feathery tops: a few stalks, each lined with tiny divided leaflets
    const stalk = M.phys({ color: '#5a8e36', roughness: 0.55 }), lf = [];
    for (let i = 0; i < 6; i++) {
      const a = (i - 2.5) * 0.2 + rr(-0.05, 0.05), L = rr(0.45, 0.62);
      const c = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.86, 0.18, 0), new THREE.Vector3(-0.98, 0.2 + rr(0, 0.04), Math.sin(a) * 0.08), new THREE.Vector3(-0.86 - L, 0.1 + rr(0, 0.06), Math.sin(a) * L * 0.75)]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 14, 0.011, 5), stalk));
      for (let k = 0; k < 9; k++) { const u = 0.25 + k * 0.085, p = c.getPointAt(u), t = c.getTangentAt(u); for (const sd of [-1, 1]) lf.push([p, Math.atan2(-t.z, t.x) + sd * 0.9 + rr(-0.2, 0.2), (1.2 - u) * rr(0.7, 1.1)]); }
    }
    const geo = new THREE.SphereGeometry(1, 8, 5); geo.scale(1, 0.25, 0.4); geo.translate(1, 0, 0);
    g.add(instancedFrom(geo, M.phys({ color: '#4c8a30', roughness: 0.55, sheen: 0.6, sheenColor: C('#c8f0a0'), side: THREE.DoubleSide }), lf, (o, [p, yaw, k]) => { o.position.copy(p); o.rotation.set(rr(-0.3, 0.3), yaw, 0); o.scale.setScalar(0.05 * k); }));
  }
  return g;
}
const FISH = [[0.82, 0.01], [0.74, -0.1], [0.6, -0.17], [0.4, -0.22], [0.15, -0.25], [-0.15, -0.23], [-0.42, -0.17], [-0.62, -0.09], [-0.74, -0.065], [-0.74, 0.065], [-0.62, 0.08], [-0.4, 0.15], [-0.1, 0.22], [0.2, 0.235], [0.45, 0.2], [0.64, 0.13], [0.76, 0.07]];
function fishShape(sc = 1, dz = 0) { const s = new THREE.Shape(); FISH.forEach(([x, z], i) => (i ? s.lineTo(x * sc, -(z * sc + dz)) : s.moveTo(x * sc, -(z * sc + dz)))); return s; }
function smoothShape(pts) { const c = new THREE.SplineCurve(pts.map(([x, z]) => new THREE.Vector2(x, -z)).concat([new THREE.Vector2(pts[0][0], -pts[0][1])])); return new THREE.Shape(c.getPoints(120)); }
const finTex = () => canvasTex('finrays', 128, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(120,120,100,1)'); g.addColorStop(1, 'rgba(200,190,170,.55)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(50,50,40,.55)'; c.lineWidth = 1.5; for (let y = 4; y < h; y += 7) { c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, y); c.stroke(); } setSeed(91); for (let i = 0; i < 30; i++) { c.fillStyle = 'rgba(30,30,24,.5)'; c.beginPath(); c.arc(rnd() * w, rnd() * h, rr(1, 2.4), 0, TAU); c.fill(); } }, { repeat: 1 });
function troutM() {
  const g = new THREE.Group();
  const bg = new THREE.ExtrudeGeometry(smoothShape(FISH), { depth: 0.02, bevelEnabled: true, bevelThickness: 0.11, bevelSize: 0.05, bevelSegments: 8, curveSegments: 4 });
  bg.rotateX(-Math.PI / 2);
  const p = bg.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), k = x < 0 ? 1 - Math.pow(-x / 0.75, 1.6) * 0.72 : 1 - Math.pow(x / 0.82, 3) * 0.45; p.setY(i, (y + 0.11) * k * 0.95); }
  bg.computeVertexNormals(); topUV(bg, -0.9, 0.9, -0.31, 0.31);
  const body = new THREE.Mesh(bg, M.phys({ map: TX.trout(), roughness: 0.28, clearcoat: 0.85, clearcoatRoughness: 0.1, iridescence: 0.45, iridescenceIOR: 1.3, iridescenceThicknessRange: [200, 600], bumpMap: BT.pores(), bumpScale: 0.7 }));
  body.userData.flesh = '#f29a78'; g.add(body);
  const fm = M.phys({ map: finTex(), transparent: true, roughness: 0.4, side: THREE.DoubleSide, sheen: 0.3, depthWrite: false });
  const fin = (pts, y = 0.06, rotX = 0) => { const geo = new THREE.ShapeGeometry(smoothShape(pts)); geo.rotateX(-Math.PI / 2 + rotX); const b = new THREE.Box3().setFromBufferAttribute(geo.attributes.position); topUV(geo, b.min.x, b.max.x, b.min.z, b.max.z); const m = new THREE.Mesh(geo, fm); m.position.y = y; g.add(m); return m; };
  fin([[-0.7, 0], [-0.86, -0.12], [-1.0, -0.26], [-0.96, -0.08], [-0.92, 0], [-0.96, 0.08], [-1.0, 0.26], [-0.86, 0.12]], 0.05);
  fin([[0.12, -0.23], [0.16, -0.36], [0.24, -0.38], [0.36, -0.36], [0.3, -0.21]], 0.09);
  fin([[-0.44, -0.16], [-0.46, -0.24], [-0.38, -0.23], [-0.36, -0.17]], 0.07);
  fin([[-0.32, 0.15], [-0.36, 0.27], [-0.26, 0.28], [-0.2, 0.17]], 0.05);
  fin([[0.02, 0.21], [0.0, 0.32], [0.1, 0.33], [0.14, 0.22]], 0.05);
  fin([[0.52, 0.06], [0.42, 0.2], [0.38, 0.17], [0.46, 0.04]], 0.2);
  // head: a golden-ringed eye, gill cover and mouth line
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 20, 14), M.phys({ color: '#060606', roughness: 0.02, clearcoat: 1 })); eye.position.set(0.66, 0.17, -0.03); eye.scale.y = 0.6; g.add(eye);
  const iris = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.055, 24).rotateX(-Math.PI / 2), M.phys({ color: '#c8a050', roughness: 0.3, metalness: 0.4 })); iris.position.set(0.66, 0.185, -0.03); g.add(iris);
  const gill = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.004, 6, 24, 1.9), M.phys({ color: '#8a6e64', roughness: 0.5 })); gill.rotation.set(Math.PI / 2, 0, Math.PI * 0.03 - 0.95); gill.position.set(0.36, 0.2, 0.0); gill.scale.set(0.9, 1.25, 1); g.add(gill);
  const flush = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20).rotateX(-Math.PI / 2), M.phys({ map: T.soft(), color: '#d87070', transparent: true, opacity: 0.4, roughness: 0.4, depthWrite: false })); flush.position.set(0.46, 0.215, 0.03); flush.scale.set(1, 1, 1.3); g.add(flush);
  const mouth = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.8, 0.1, 0.03), new THREE.Vector3(0.7, 0.13, 0.07), new THREE.Vector3(0.6, 0.14, 0.06)]), 10, 0.006, 4), M.std({ color: '#3a2420' })); g.add(mouth);
  return g;
}
const TXF = () => canvasTex('filletflesh', 512, 256, (c, w, h) => {
  setSeed(92); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#e9805e'); g.addColorStop(0.5, '#f49c78'); g.addColorStop(1, '#f6b090'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(255,240,228,.75)'; for (let x = -20; x < w + 20; x += rr(16, 24)) { c.lineWidth = rr(1.2, 2.6); c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x - 18, h * 0.25, x, h * 0.5); c.quadraticCurveTo(x - 18, h * 0.75, x, h); c.stroke(); }
  c.fillStyle = 'rgba(180,70,50,.35)'; c.fillRect(0, h * 0.47, w, h * 0.06);
  speckle(c, w, h, 120, ['#ffd8c8', '#d86848'], 0.5, 1.5);
});
function filletM() {
  // a whole side of trout, flesh side up, cut from the same outline as the fish
  const geo = new THREE.ExtrudeGeometry(smoothShape(FISH.map(([x, z]) => [x * 0.98, z * 0.9 + 0.01]).filter(([x]) => x < 0.62).concat([[0.62, 0.1], [0.6, -0.14]])), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.03, bevelSegments: 5, curveSegments: 4 });
  geo.rotateX(-Math.PI / 2); topUV(geo, -0.8, 0.62, -0.26, 0.26);
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); if (y > 0.02) p.setY(i, y + Math.cos(x * 1.8) * 0.03 * (1 - Math.abs(p.getZ(i)) * 3)); }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, [M.phys({ map: TXF(), roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, sheen: 0.4, sheenColor: C('#ffd0c0') }), M.phys({ map: TX.trout(), roughness: 0.3, clearcoat: 0.8 })]);
}
// a tapered limb or muscle lying along +x from 0 to len, resting on the board
function limb(len, r0, rm, r1, squash = 0.62, seg = 32) {
  const sm = (a, b, t) => a + (b - a) * (t * t * (3 - 2 * t)), prof = [[0, 0]];
  for (let i = 1; i < 20; i++) {
    const t = i / 20; let r;
    if (t < 0.1) r = r0 * Math.sqrt(t / 0.1); else if (t < 0.42) r = sm(r0, rm, (t - 0.1) / 0.32); else if (t < 0.88) r = sm(rm, r1, (t - 0.42) / 0.46); else r = r1 * Math.sqrt(Math.max(0, 1 - (t - 0.88) / 0.12));
    prof.push([Math.max(0.003, r), t * len]);
  }
  prof.push([0, len]);
  return lyingLathe(prof, seg, null, squash);
}
function rabbitM() {
  const g = new THREE.Group(), mat = meatMat('#ffffff', { map: TX.rabbit(), vertexColors: true, sheen: 0.55, sheenColor: C('#e6ecff'), clearcoat: 0.4 });
  const add = (geo, x, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, 0, z); m.rotation.y = ry; m.userData.flesh = '#e8a49a'; g.add(m); return m; };
  const tone = (geo, c) => { const col = geo.attributes.color; for (let i = 0; i < col.count; i++) col.setXYZ(i, c.r, c.g, c.b); return geo; };
  // saddle and ribcage: a long loin with a spine ridge and the faint ladder of ribs
  const body = lyingLathe([[0, -0.6], [0.11, -0.57], [0.16, -0.44], [0.145, -0.22], [0.145, 0.0], [0.18, 0.18], [0.215, 0.34], [0.2, 0.46], [0.12, 0.58], [0, 0.63]], 56, (a, ax) => {
    const rib = ax > 0.12 && ax < 0.5 ? Math.max(0, Math.sin(ax * 70)) * 0.025 * Math.abs(Math.sin(a)) : 0;
    const c = C('#ffffff').lerp(C('#e4c4c8'), ax > 0.1 ? 0.6 : 0).lerp(C('#f4d8d0'), Math.exp(-a * a * 6) * 0.5);
    return { k: 1 + Math.exp(-a * a * 25) * 0.07 + rib, c };
  }, 0.72);
  add(body, 0, 0);
  for (const sd of [-1, 1]) {
    // hind legs: heavy thigh, then the slim lower leg
    add(tone(limb(0.5, 0.11, 0.15, 0.075, 0.75), C('#ecd0cc')), -0.54, sd * 0.12, Math.PI + sd * 0.62);
    add(tone(limb(0.4, 0.06, 0.055, 0.032, 0.85), C('#f6e0dc')), -0.92, sd * 0.4, Math.PI + sd * 0.3);
    // fore legs, reaching forward from the shoulders
    add(tone(limb(0.44, 0.06, 0.065, 0.032, 0.85), C('#f0d8d4')), 0.47, sd * 0.13, -sd * 0.75);
  }
  return g;
}
function pheasantM() {
  const g = new THREE.Group(), mat = M.phys({ map: TX.skin(), color: '#ffffff', roughness: 0.58, clearcoat: 0.15, clearcoatRoughness: 0.5, sheen: 0.45, sheenColor: C('#fff0e0'), bumpMap: BT.pores(), bumpScale: 2.2 });
  const add = (geo, x, z, ry = 0, y = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.userData.flesh = '#d89080'; g.add(m); return m; };
  // breast up: plump body with a keel ridge between the two breasts
  const bg = blob(0.72, 0.4, 0.4, 0.03, 2, 9, 56), p = bg.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y > 0) p.setY(i, y + 0.05 * Math.exp(-(z * z) / 0.004) * clamp(1 - Math.abs(x - 0.1) / 0.6) - 0.03 * Math.exp(-((z - 0.0) ** 2) / 0.0004)); p.setZ(i, z * (x < -0.3 ? 1 - (-0.3 - x) * 0.4 : 1)); }
  bg.computeVertexNormals(); topUV(bg, -0.75, 0.75, -0.46, 0.46);
  add(bg, 0.05, 0, 0, 0.16);
  for (const sd of [-1, 1]) {
    add(limb(0.55, 0.1, 0.13, 0.06, 0.8), 0.48, sd * 0.36, Math.PI + sd * 0.18, 0.08);   // folded wing
    add(limb(0.42, 0.11, 0.14, 0.07, 0.85), -0.42, sd * 0.24, Math.PI + sd * 0.7); // thigh
    add(limb(0.34, 0.07, 0.055, 0.036, 0.85), -0.72, sd * 0.5, Math.PI + sd * 0.25); // drumstick
    const kn = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), M.phys({ color: '#f2e2cc', roughness: 0.35, clearcoat: 0.4 })); kn.position.set(-1.0, 0.04, sd * 0.57); g.add(kn);
  }
  add(limb(0.2, 0.09, 0.075, 0.05, 0.7), 0.7, 0, 0);
  return g;
}
function thymeM() {
  const g = new THREE.Group(); setSeed(203);
  const c = new THREE.CatmullRomCurve3([[0.98, 0.035, 0], [0.4, 0.045, -0.03], [-0.2, 0.04, -0.01], [-0.95, 0.035, 0.06]].map((p) => new THREE.Vector3(...p)));
  const wood = M.phys({ color: '#6a4a30', roughness: 0.85, bumpMap: BT.grain(), bumpScale: 1 });
  g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 48, 0.016, 6), wood));
  // little side twigs
  const twigs = [];
  for (const [u, side] of [[0.3, 1], [0.5, -1], [0.68, 1], [0.82, -1]]) {
    const p0 = c.getPointAt(u), t = c.getTangentAt(u), q = new THREE.Vector3(-t.z, 0, t.x).multiplyScalar(side);
    const tc = new THREE.CatmullRomCurve3([p0, p0.clone().addScaledVector(q, 0.08).addScaledVector(t, 0.05), p0.clone().addScaledVector(q, 0.17).addScaledVector(t, 0.14)]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(tc, 8, 0.008, 5), wood)); twigs.push({ u, curve: tc });
  }
  // tiny grey-green leaves in opposite pairs, each pair turned a quarter from the last, plus leaves on the twigs
  const xs = [];
  let n = 0;
  for (let x = 0.94; x > -0.86; x -= 0.05, n++) for (const sd of [-1, 1]) xs.push({ x, side: sd, yaw: (n % 2 ? 0.25 : 1.1) * sd + rr(-0.2, 0.2), s: rr(0.8, 1.15) * (x < -0.6 ? 0.75 : 1), lift: n % 2 ? 0.02 : 0.008 });
  for (const tw of twigs) for (let k = 0; k < 6; k++) { const pt = tw.curve.getPointAt(0.25 + k * 0.13); xs.push({ x: 0.98 - tw.u * 1.93, twig: pt, yaw: rnd() * 6, s: rr(0.6, 0.9), lift: 0.02 }); }
  const lg = new THREE.SphereGeometry(1, 10, 6); lg.scale(1, 0.5, 0.62);
  const im = new THREE.InstancedMesh(lg, M.phys({ color: '#5f7d4a', roughness: 0.62, sheen: 0.8, sheenColor: C('#cfe0c0'), bumpMap: BT.pores(), bumpScale: 0.6 }), xs.length);
  im.castShadow = true; g.add(im); g.userData.leaves = { im, xs, curve: c };
  return g;
}
function venisonM() {
  const g = new THREE.Group();
  const rb = (w, h, d, r) => { const geo = new THREE.BoxGeometry(w, h, d, 8, 4, 8), p = geo.attributes.position, v = new THREE.Vector3(), cc = new THREE.Vector3(); const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); cc.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz)); v.sub(cc); if (v.lengthSq() > 0) v.normalize().multiplyScalar(r); p.setXYZ(i, cc.x + v.x, cc.y + v.y, cc.z + v.z); } geo.computeVertexNormals(); return geo; };
  // a trimmed loin: rounder than a block, one end tapering, a seam where two muscles meet,
  // and pearly silverskin left in patches on top for the knife to find
  const prof = [[0, -0.87], [0.16, -0.85], [0.29, -0.76], [0.37, -0.55], [0.4, -0.2], [0.4, 0.2], [0.38, 0.48], [0.31, 0.7], [0.18, 0.84], [0, 0.88]];
  const geo = lyingLathe(prof, 64, (a, ax) => {
    const seam = -0.035 * Math.exp(-((a - 0.95) ** 2) / 0.015), n = fbm(ax * 3 + 4, a * 1.3 + 2);
    const silver = clamp((Math.cos(a) - 0.35) * 2) * clamp((n - 0.5) * 5), c = C('#ffffff').lerp(C('#c8c0d8'), silver * 0.45).lerp(C('#a07070'), Math.max(0, -Math.cos(a)) * 0.3);
    return { k: 1 + seam + (n - 0.5) * 0.07, c };
  }, 0.55);
  topUV(geo, -0.88, 0.88, -0.42, 0.42);
  const meat = new THREE.Mesh(geo, meatMat('#ffffff', { map: TX.venison(), vertexColors: true, roughness: 0.46, clearcoat: 0.5, clearcoatRoughness: 0.3, sheenColor: C('#ffb0b0') })); meat.userData.flesh = '#6e161c'; g.add(meat);
  const sk = new THREE.Mesh(geo, M.phys({ map: TX.silver(), transparent: true, opacity: 0.3, roughness: 0.25, clearcoat: 1, depthWrite: false, color: '#f0f0ff' })); sk.scale.setScalar(1.004); g.add(sk);
  return g;
}
const BUILD = { chanterelle: chanterelleM, porcini: porciniM, garlic: garlicM, sorrel: sorrelM, carrot: carrotM, trout: troutM, rabbitDressed: rabbitM, pheasantPlucked: pheasantM, thyme: thymeM, venison: venisonM };

function shadowAll(o) { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; }

// ── cut faces: the inside of a clipped solid, drawn from its back faces with the flesh pattern ──
const CAPK = { plain: 0, carrot: 1, fungus: 2, meat: 3 };
function capMat(flesh, kind, planes) {
  const m = new THREE.MeshStandardMaterial({ color: flesh, roughness: 0.55, side: THREE.BackSide, clippingPlanes: planes, emissive: flesh, emissiveIntensity: 0.18 });
  const k = CAPK[kind] || 0;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vObj;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vObj = position;');
    sh.fragmentShader = 'varying vec3 vObj;\nfloat hwH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat hwN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hwH(i),hwH(i+vec2(1,0)),f.x),mix(hwH(i+vec2(0,1)),hwH(i+vec2(1,1)),f.x),f.y);}\n' +
      sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', `vec4 diffuseColor = vec4( diffuse, opacity );
      ${k === 1 ? `float hwT = clamp((vObj.x + 0.85) / 1.85, 0.0, 1.0); float hwR = length(vec2(vObj.y - 0.17, vObj.z)) / (0.17 * pow(1.0 - hwT, 0.75) + 0.002);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.8, 0.38), smoothstep(0.56, 0.44, hwR) * 0.75);
        diffuseColor.rgb *= 1.0 - smoothstep(0.06, 0.0, abs(hwR - 0.5)) * 0.18 - smoothstep(0.08, 0.0, abs(hwR - 0.97)) * 0.25;` : ''}
      ${k === 2 ? `diffuseColor.rgb *= 0.9 + 0.16 * hwN(vec2(vObj.x * 6.0, vObj.z * 60.0)) + 0.05 * hwN(vObj.xz * 90.0);` : ''}
      ${k === 3 ? `diffuseColor.rgb *= 0.78 + 0.34 * hwN(vec2(vObj.x * 5.0, vObj.z * 70.0 + vObj.y * 40.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.85, 0.82), step(0.93, hwN(vObj.xz * 24.0)) * 0.5);` : ''}
      ${k === 0 ? `diffuseColor.rgb *= 0.92 + 0.12 * hwN(vObj.xz * 50.0);` : ''}`);
  };
  m.customProgramCacheKey = () => 'hwcap' + k;
  return m;
}

// ── clipped copies (chop, dice, joint) ───────────────────────────────────────
// A piece holds its own clipping planes in local space; world copies are refreshed each frame.
function clippedCopy(model, caps) {
  const piece = new THREE.Group(), local = [], world = [];
  const copy = model.clone(true);
  copy.traverse((m) => {
    if (!m.isMesh) return;
    const mats = [].concat(m.material).map((mt) => { const c = mt.clone(); c.clippingPlanes = world; c.clipShadows = true; return c; });
    m.material = Array.isArray(m.material) ? mats : mats[0];
    if (caps && m.userData.flesh && !m.isInstancedMesh) {
      const cap = new THREE.Mesh(m.geometry, capMat(m.userData.flesh, m.userData.cap || model.userData.kind, world));
      cap.position.copy(m.position); cap.rotation.copy(m.rotation); cap.scale.copy(m.scale); m.parent.add(cap);
    }
  });
  piece.add(copy); piece.userData = { local, world }; setPlanes(piece, []);
  return piece;
}
// Every clipped material always carries the same number of planes (spares keep everything), so
// three.js compiles the clipping shaders once when the task starts instead of on the first cuts.
const MAXP = 4, KEEP = [0, 0, 1e7];
function setPlanes(piece, list) { // list of [nx, nz, c] in piece-local x/z: keep nx*x + nz*z + c >= 0
  const u = piece.userData;
  while (u.local.length < MAXP) { u.local.push(new THREE.Plane()); u.world.push(new THREE.Plane()); }
  for (let i = 0; i < MAXP; i++) { const [nx, nz, c] = list[i] || KEEP; u.local[i].set(nx || nz ? new THREE.Vector3(nx, 0, nz) : new THREE.Vector3(0, 1, 0), c); }
}
function syncPlanes(piece) { piece.updateMatrixWorld(true); const u = piece.userData; u.local.forEach((pl, i) => u.world[i].copy(pl).applyMatrix4(piece.matrixWorld)); }

// ── rub decal: the task's own mask, projected from the camera onto the model ─────────────────
function decalMat(tex, st, mode) {
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: mode === 'scale' ? 0.25 : mode === 'pluck' ? 0.7 : 0.95, metalness: mode === 'scale' ? 0.35 : 0, side: THREE.DoubleSide });
  m.userData.box = new THREE.Vector3(); m.userData.cam = new THREE.Vector3(st.W / 2, st.H / 2, st.D0);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBox = { value: m.userData.box }; sh.uniforms.uCam = { value: m.userData.cam };
    sh.vertexShader = 'uniform vec3 uBox; uniform vec3 uCam;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 hwW = modelMatrix * vec4(transformed, 1.0);
      float hwK = uCam.z / max(1.0, uCam.z - hwW.y);
      vec2 hwS = vec2(uCam.x + (hwW.x - uCam.x) * hwK, uCam.y + (hwW.z - uCam.y) * hwK);
      vMapUv = vec2((hwS.x - uBox.x) / uBox.z, 1.0 - (hwS.y - uBox.y) / uBox.z);`);
  };
  return m;
}

// ── the subject for one task ─────────────────────────────────────────────────
export function makeSubject(st, task) {
  const d = task.def, type = d.type, ps = st.ps;
  const root = new THREE.Group(); root.position.set(ps.bx, 0, ps.by);
  const S = { task, root, type, mode: d.mode, parts: [], extra: {} };
  setSeed(900 + (d.ing || '').length);
  if (type === 'rub') {
    const model = shadowAll(BUILD[d.ing]()); model.scale.setScalar(task.size); root.add(model);
    const tex = new THREE.CanvasTexture(task.mask); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    const dm = decalMat(tex, st, d.mode); S.extra = { tex, dm, ver: -1 };
    model.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && !(m.material.transparent && m.material.opacity < 1)) { const o = new THREE.Mesh(m.geometry, dm); o.position.copy(m.position); o.rotation.copy(m.rotation); o.scale.copy(m.scale); o.renderOrder = 3; m.parent.add(o); } });
  } else if (type === 'chop') {
    const model = BUILD[d.ing](d.opt || {}); shadowAll(model); model.userData.kind = { chanterelle: 'fungus', porcini: 'fungus', venison: 'meat' }[d.ing] || 'plain';
    const sz = task.size * (d.ing === 'venison' ? 0.95 : 0.85);
    const frame = new THREE.Group(); root.add(frame);
    S.extra = { model, sz, frame, key: '' };
  } else if (type === 'trace') {
    const s = task.size;
    if (d.mode === 'fillet') {
      const fish = shadowAll(troutM()); fish.scale.setScalar(s); root.add(fish);
      const f = shadowAll(new THREE.Group().add(filletM())); f.scale.setScalar(s); f.visible = false; root.add(f);
      S.parts = [fish]; S.extra = { lift: f };
    } else if (d.mode === 'joint') {
      const model = shadowAll(rabbitM()); model.userData.kind = 'meat';
      const fore = clippedCopy(model, true), hind = clippedCopy(model, true), mid = clippedCopy(model, true);
      setPlanes(fore, [[1, 0, -0.45]]); setPlanes(hind, [[-1, 0, -0.53]]); setPlanes(mid, [[-1, 0, 0.45], [1, 0, 0.53]]);
      [fore, hind, mid].forEach((p) => { p.scale.setScalar(s); root.add(p); });
      S.parts = [fore, hind, mid]; S.clipped = true;
    } else if (d.mode === 'breast') {
      const bird = shadowAll(pheasantM()); bird.scale.setScalar(s); root.add(bird);
      const br = [0, 1].map(() => { const b = shadowAll(new THREE.Group().add(new THREE.Mesh(breastWhole(0).geometry, meatMat('#a64c42', { sheenColor: C('#ffd0c8'), bumpMap: BT.grain(), bumpScale: 1 })))); b.scale.setScalar(s * 1.1); b.visible = false; root.add(b); return b; });
      S.parts = [bird]; S.extra = { br };
    } else {
      const th = shadowAll(thymeM()); th.scale.setScalar(s); root.add(th); S.parts = [th];
    }
  } else if (type === 'peel') {
    const s = task.size, car = shadowAll(carrotM()); car.scale.setScalar(s); root.add(car);
    // a skin shell per band; each band is two clipped halves so a stroke can open a gap in the middle
    const shellG = carrotGeo(0.17, 1.035), skin = M.phys({ map: TX.carrotskin(), color: '#ffffff', roughness: 0.75 });
    const bands = [];
    for (let i = 0; i < 5; i++) {
      const pair = [0, 1].map(() => { const sh = new THREE.Mesh(shellG, skin); sh.castShadow = false; sh.receiveShadow = true; const p = clippedCopy(new THREE.Group().add(sh), false); p.scale.setScalar(s); root.add(p); return p; });
      bands.push(pair);
    }
    S.extra = { bands };
  } else return null;
  // output pieces for the trace morph (same layout as the 2D version)
  if (type === 'trace') {
    const out = d.mode === 'fillet' ? 'troutFillet' : d.mode === 'joint' ? 'rabbitPiece' : d.mode === 'breast' ? 'pheasantBreast' : 'thymeLeaves';
    const n = d.mode === 'joint' ? 4 : d.mode === 'breast' ? 2 : 1;
    S.outs = []; for (let i = 0; i < n; i++) { const o = ing3d(out); const bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3()); o.userData.unit = 1.7 / Math.max(0.05, sz.x, sz.z); o.visible = false; root.add(o); S.outs.push(o); }
  }
  tune(root);
  // soft contact shadow so the ingredient sits on the board instead of floating over it
  {
    let bb;
    if (type === 'chop') { const m = S.extra.model; m.updateMatrixWorld(true); bb = new THREE.Box3().setFromObject(m); bb.min.multiplyScalar(S.extra.sz); bb.max.multiplyScalar(S.extra.sz); if (Math.abs(Math.sin(d.rot || 0)) > 0.7) { const t = [bb.min.x, bb.max.x]; bb.min.x = bb.min.z; bb.max.x = bb.max.z; bb.min.z = t[0]; bb.max.z = t[1]; } }
    else { root.updateMatrixWorld(true); bb = new THREE.Box3(); root.children.forEach((c) => { if (c.visible) bb.expandByObject(c); }); bb.min.sub(root.position); bb.max.sub(root.position); }
    if (!bb.isEmpty()) {
      const sz = bb.getSize(new THREE.Vector3()), cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: T.soft(), color: '#000000', transparent: true, opacity: 0.42, depthWrite: false }));
      sh.position.set(cx + sz.x * 0.03, 0.4, cz + sz.z * 0.05); sh.scale.set(sz.x * 1.15, 1, sz.z * 1.3); sh.renderOrder = -1; root.add(sh); S.contact = sh;
    }
  }
  st.scene.add(root);
  return S;
}

export function dropSubject(st, S) { if (!S) return; st.scene.remove(S.root); S.root.traverse((o) => { if (o.geometry && o.geometry !== undefined && o.userData.own) o.geometry.dispose(); }); }

const pop = (k) => (k <= 0 ? 0.0001 : k >= 1 ? 1 : 1 - Math.exp(-6 * k) * Math.cos(9 * k) * (1 - k));

export function tickSubject(st, S, t) {
  const task = S.task, d = task.def, ps = st.ps;
  const k = task.intro == null ? 1 : task.intro;
  S.root.position.set(ps.bx, 0, ps.by);
  S.root.scale.setScalar(Math.max(0.0001, (0.85 + 0.15 * k) * pop(Math.min(1, k * 1.4))));
  if (S.contact) S.contact.material.opacity = 0.42 * (1 - (task.morph || 0)) * (1 - (task.fadeOut || 0));
  if (S.type === 'rub') {
    const e = S.extra, box = task.box;
    e.dm.userData.box.set(ps.bx - box, ps.by - box, box * 2);
    if (task.ver !== e.ver) { if (e.ver >= 0) e.kick = Math.min(1, (e.kick || 0) + 0.12); e.ver = task.ver; e.tex.needsUpdate = true; }
    // each stroke gives the ingredient a little nudge, as a brush would
    e.kick = (e.kick || 0) * 0.9; const mdl = S.root.children[0];
    if (mdl && !task.done) { mdl.rotation.y = Math.sin(t * 38) * e.kick * 0.025; mdl.position.y = Math.abs(Math.sin(t * 38)) * e.kick * 2; }
    if (e.tex.image !== task.mask) { e.tex.image = task.mask; e.tex.needsUpdate = true; }
    e.dm.opacity = 1 - (task.fadeOut || 0);
    if (S.mode === 'scale' && task.done) S.root.children[0].rotation.z = 0;
  } else if (S.type === 'chop') tickChop(S, task);
  else if (S.type === 'trace') tickTrace(S, task, t);
  else if (S.type === 'peel') tickPeel(S, task);
  if (S.clipped || S.type === 'chop' || S.type === 'peel') S.root.traverse((o) => { if (o.userData && o.userData.local) syncPlanes(o); });
}

function tickChop(S, task) {
  const e = S.extra, d = task.def, now = performance.now() / 1000;
  e.frame.rotation.y = -task.passRot;
  const xs = [-1e4].concat(task.cuts[0].map((q) => q.at).sort((a, b) => a - b), [1e4]);
  const ys = [-1e4].concat(task.cuts[1].map((q) => -q.at).sort((a, b) => a - b), [1e4]);
  const key = xs.length + 'x' + ys.length, lim = e.sz * 1.05;
  if (key !== e.key) {
    e.key = key; e.frame.clear(); e.pieces = []; e.cutAt = now;
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
      const p = clippedCopy(e.model, true), inner = p.children[0];
      inner.scale.setScalar(e.sz); inner.rotation.y = -(d.rot || 0);
      const planes = [];
      if (xs[i] > -1e3) planes.push([1, 0, -xs[i]]); if (xs[i + 1] < 1e3) planes.push([-1, 0, xs[i + 1]]);
      if (ys[j] > -1e3) planes.push([0, 1, -ys[j]]); if (ys[j + 1] < 1e3) planes.push([0, -1, ys[j + 1]]);
      setPlanes(p, planes);
      // each piece turns about its own middle, so a slice can tip over and show its cut face
      const cx = (Math.max(xs[i], -lim) + Math.min(xs[i + 1], lim)) / 2, cz = (Math.max(ys[j], -lim) + Math.min(ys[j + 1], lim)) / 2;
      const pv = new THREE.Group(); p.position.set(-cx, 0, -cz); pv.add(p);
      pv.userData = { ij: [i, j], cx, cz, w: Math.min(xs[i + 1], lim) - Math.max(xs[i], -lim), seed: rnd() };
      e.frame.add(pv); e.pieces.push(pv);
    }
    tune(e.frame);
  }
  const sp0 = (task.pass === 0 ? task.spread : 1) * 10, sp1 = (task.pass === 1 ? task.spread : 0) * 10;
  const since = now - (e.cutAt || 0), hop = Math.exp(-since * 7) * Math.sin(since * 22);
  const n0 = xs.length - 1, settle = clamp(task.spread || 0), thin = !d.dice;
  for (const pv of e.pieces) {
    const { ij: [i, j], cx, cz, w, seed } = pv.userData;
    pv.position.set(cx + (i - (n0 - 1) / 2) * sp0, Math.max(0, hop) * 3, cz + (j - (ys.length - 2) / 2) * sp1);
    // thin slices lean on their neighbours once the cuts spread; dice just shuffle a little
    const lean = thin && (e.model.userData.kind === 'fungus' || d.ing === 'carrot') && n0 > 2 && i > 0 && i < n0 - 1 && w < e.sz * 0.45 ? (i % 2 ? 1 : -1) * 0.2 * settle : 0;
    pv.rotation.set(0, (seed - 0.5) * 0.12 * settle * (d.dice ? 1 : 0.4), lean + hop * 0.03);
  }
}
function tickTrace(S, task, t) {
  const d = task.def, s = task.size, mo = task.morph || 0, sep = task.sep;
  const showMain = 1 - mo;
  S.parts.forEach((p) => { p.visible = showMain > 0.02; p.scale.setScalar(s * Math.max(0.0001, 0.6 + 0.4 * showMain)); });
  if (d.mode === 'fillet') {
    const f = S.extra.lift; f.visible = sep[0] > 0.01 && showMain > 0.02;
    f.position.set(0, 0.12 * s + Math.sin(sep[0] * Math.PI) * s * 0.12, -sep[0] * s * 0.5); f.rotation.x = -Math.sin(sep[0] * Math.PI) * 0.12;
  } else if (d.mode === 'joint') {
    S.parts[0].position.x = sep[0] * s * 0.25; S.parts[0].position.y = Math.sin(sep[0] * Math.PI) * s * 0.06;
    S.parts[1].position.x = -sep[1] * s * 0.25; S.parts[1].position.y = Math.sin(sep[1] * Math.PI) * s * 0.06;
  } else if (d.mode === 'breast') {
    S.extra.br.forEach((b, i) => { b.visible = sep[1] > 0.01 && showMain > 0.02; b.position.set(0, 0.45 * s + sep[1] * s * 0.1, -sep[1] * s * 0.5 + i * s * 0.3); });
  } else {
    const L = S.parts[0].userData.leaves, total = task.paths[0].length, cut = 0.98 - (task.p / Math.max(1, total - 1)) * 1.9, o = new THREE.Object3D(), pt = new THREE.Vector3();
    L.xs.forEach((e, i) => {
      const gone = e.x > cut;
      if (gone && e.at == null) e.at = t; else if (!gone) e.at = null;
      if (e.twig) pt.copy(e.twig); else { L.curve.getPointAt(clamp((0.98 - e.x) / 1.93), pt); pt.z += e.side * 0.035; }
      // stripped leaves tumble off the stem and settle on the board before fading
      const f = e.at == null ? 0 : Math.min(1.6, t - e.at), out = 1 - Math.exp(-f * 4), sd = e.side || (i % 2 ? 1 : -1);
      o.position.set(pt.x - out * 0.08, Math.max(0.006, pt.y + e.lift + Math.sin(Math.min(1, f * 2) * Math.PI) * 0.05 - out * 0.03), pt.z + sd * out * (0.14 + (i % 5) * 0.03));
      o.rotation.set(out * 1.2 * sd, e.yaw + out * 2, 0);
      const k = f > 1.1 ? e.s * Math.max(0.0001, 1 - (f - 1.1) * 2) : e.s; o.scale.set(0.042 * k, 0.03 * k, 0.042 * k); o.updateMatrix(); L.im.setMatrixAt(i, o.matrix);
    });
    L.im.instanceMatrix.needsUpdate = true;
  }
  if (S.outs) {
    const n = S.outs.length, sz = s * (n > 1 ? 0.32 : 0.6);
    S.outs.forEach((o, i) => { o.visible = mo > 0.01; const kk = mo * (0.8 + mo * 0.2); o.position.set((i - (n - 1) / 2) * s * 0.55, 0, 0); o.scale.setScalar(Math.max(0.0001, sz * o.userData.unit * kk)); o.rotation.y = 0.2 * i + t * 0.2; });
  }
}

function tickPeel(S, task) {
  const s = task.size, bh = 0.4 / 5;
  S.extra.bands.forEach((pair, i) => {
    const b = task.bands[i], y0 = task.bandY(i) / s - bh / 2 - 0.02, y1 = y0 + bh + 0.005;
    const on = b < 1;
    pair.forEach((p) => (p.visible = on));
    if (!on) return;
    let a = 1e4, c = -1e4;
    if (task.cur && task.cur.band === i && task.cur.max - task.cur.min > 4) { a = task.cur.min / s; c = task.cur.max / s; }
    setPlanes(pair[0], [[0, 1, -y0], [0, -1, y1], [-1, 0, Math.min(a, 1e3)]]);
    setPlanes(pair[1], [[0, 1, -y0], [0, -1, y1], [1, 0, -Math.max(c, -1e3)]]);
    if (a > 1e3) pair[1].visible = false;
  });
}
