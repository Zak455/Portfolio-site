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
import { THREE, M, T, blob, leaf, canvasTex, rr, rnd, setSeed, fbm, chanterelle, fillet, breastWhole, speckle } from './dish3d.js';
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
const meatMat = (color, o = {}) => M.phys(Object.assign({ color, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.5, sheenColor: C('#ffc0a0') }, o));

// ── textures ────────────────────────────────────────────────────────────────
const TX = {
  trout: () => canvasTex('troutside', 512, 256, (c, w, h) => {
    setSeed(71);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3e5a46'); g.addColorStop(0.28, '#6f8a68'); g.addColorStop(0.46, '#c7a49a'); g.addColorStop(0.55, '#e59a9a'); g.addColorStop(0.64, '#d8d4c8'); g.addColorStop(1, '#f4f1e8');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { c.strokeStyle = `rgba(255,255,255,${rr(0.04, 0.12)})`; c.lineWidth = 1; c.beginPath(); const y = rnd() * h; c.moveTo(0, y); c.lineTo(w, y + rr(-6, 6)); c.stroke(); }
    for (let i = 0; i < 140; i++) { const y = Math.pow(rnd(), 1.4) * h * 0.62; c.fillStyle = `rgba(20,24,18,${rr(0.45, 0.85)})`; c.beginPath(); c.arc(rnd() * w, y, rr(1.5, 4), 0, TAU); c.fill(); }
    for (let i = 0; i < 26; i++) { const x = rnd() * w, y = h * rr(0.38, 0.58); c.fillStyle = '#f4e8e0'; c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); c.fillStyle = '#c8303a'; c.beginPath(); c.arc(x, y, 3, 0, TAU); c.fill(); }
  }, { repeat: 1 }),
  porcini: () => canvasTex('porcinistem', 256, 256, (c, w, h) => { setSeed(72); c.fillStyle = '#dcc8a2'; c.fillRect(0, 0, w, h); speckle(c, w, h, 260, ['#8a7058', '#b8a080', '#fff8ea'], 0.8, 2.6); for (let i = 0; i < 40; i++) { c.strokeStyle = 'rgba(150,120,90,.25)'; c.beginPath(); const x = rnd() * w; c.moveTo(x, 0); c.lineTo(x + rr(-20, 20), h); c.stroke(); } }),
  pcap: () => canvasTex('porcinicap', 256, 256, (c, w, h) => { setSeed(73); const g = c.createRadialGradient(w * 0.4, h * 0.4, 0, w / 2, h / 2, w * 0.7); g.addColorStop(0, '#a86a38'); g.addColorStop(1, '#5a321a'); c.fillStyle = g; c.fillRect(0, 0, w, h); speckle(c, w, h, 160, ['#3a2010', '#c08a58'], 1, 3.5); }),
  venison: () => canvasTex('venisonside', 256, 256, (c, w, h) => {
    setSeed(74); c.fillStyle = '#7a1c1e'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const n = fbm(x / 30, y / 30); c.fillStyle = `rgba(${n > 0.5 ? '160,50,50' : '60,10,14'},${Math.abs(n - 0.5) * 0.7})`; c.fillRect(x, y, 4, 4); }
    for (let i = 0; i < 30; i++) { c.strokeStyle = `rgba(240,200,190,${rr(0.15, 0.35)})`; c.lineWidth = rr(0.6, 1.6); c.beginPath(); let x = rnd() * w, y = rnd() * h; c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += rr(-20, 20); y += rr(-14, 14); c.lineTo(x, y); } c.stroke(); }
  }),
  skin: () => canvasTex('birdskin', 256, 256, (c, w, h) => { setSeed(75); c.fillStyle = '#dca88a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '170,110,90' : '250,220,200'},${rr(0.2, 0.5)})`; c.beginPath(); c.arc(rnd() * w, rnd() * h, rr(0.8, 1.8), 0, TAU); c.fill(); } }),
  rabbit: () => canvasTex('rabbitmeat', 256, 256, (c, w, h) => { setSeed(76); c.fillStyle = '#c8746c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 50; i++) { c.strokeStyle = `rgba(250,215,205,${rr(0.15, 0.4)})`; c.lineWidth = rr(0.8, 2.5); c.beginPath(); const y = rnd() * h; c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + rr(-20, 20), w * 0.7, y + rr(-20, 20), w, y); c.stroke(); } }),
  carrotskin: () => canvasTex('carrotskin', 256, 64, (c, w, h) => { setSeed(77); c.fillStyle = '#a8501a'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += rr(5, 12)) { c.strokeStyle = `rgba(70,30,8,${rr(0.3, 0.6)})`; c.lineWidth = 1; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + rr(-3, 3), h); c.stroke(); } speckle(c, w, h, 120, ['#6a3010', '#c87a3a'], 0.5, 1.4); }),
};

// ── models ──────────────────────────────────────────────────────────────────
function chanterelleM() {
  const m = chanterelle(1.36); m.rotation.set(0, 0, 0);
  m.geometry = m.geometry.clone(); m.geometry.rotateX(-Math.PI / 2); m.geometry.scale(1, 0.4, 1); m.geometry.translate(0, 0.2, 0.88);
  m.material = m.material.clone(); m.material.color.set('#eea33a');
  return new THREE.Group().add(m);
}
function porciniM() {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(topUV(blob(0.44, 0.3, 0.68, 0.05, 2, 6, 36), -0.44, 0.44, -0.68, 0.68), M.phys({ map: TX.porcini(), roughness: 0.6, sheen: 0.2, sheenColor: C('#f0e0c0') }));
  stem.position.set(0, 0.26, 0.28); stem.userData.flesh = '#f4ead4'; g.add(stem);
  const capG = blob(0.8, 0.34, 0.3, 0.04, 2, 2, 40); topUV(capG, -0.8, 0.8, -0.3, 0.3);
  const cap = new THREE.Mesh(capG, M.phys({ map: TX.pcap(), roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.3 }));
  cap.position.set(0, 0.32, -0.52); cap.userData.flesh = '#f0e2c4'; g.add(cap);
  const pores = new THREE.Mesh(blob(0.72, 0.26, 0.1, 0.02, 2, 3), M.phys({ color: '#d8c070', roughness: 0.8 })); pores.position.set(0, 0.28, -0.34); pores.userData.flesh = '#e8d8a0'; g.add(pores);
  return g;
}
function garlicM() {
  const g = new THREE.Group(); setSeed(201);
  for (let i = 0; i < 8; i++) { const l = leaf(1.6, 0.2 + rnd() * 0.05, i % 2 ? '#2f7a2a' : '#3f9034'); l.position.set(rr(-0.06, 0.06), 0.03 + i * 0.014, 0.86); l.rotation.y = (i - 3.5) * 0.11 + rr(-0.04, 0.04); g.add(l); }
  const stems = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.32, 8), M.phys({ color: '#e8f0d0', roughness: 0.5 })); stems.rotation.x = Math.PI / 2; stems.position.set(0, 0.05, 0.86); g.add(stems);
  const fl = new THREE.Group(); fl.position.set(0.05, 0.14, -0.84);
  for (let i = 0; i < 14; i++) { const f = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), M.phys({ color: '#ffffff', roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.08 })); const a = rnd() * TAU, d = Math.sqrt(rnd()) * 0.1; f.position.set(Math.cos(a) * d, rr(0, 0.04), Math.sin(a) * d); f.scale.y = 0.4; fl.add(f); }
  g.add(fl);
  return g;
}
function sorrelM() {
  const g = new THREE.Group(); setSeed(202);
  for (let i = 0; i < 5; i++) {
    const yaw = (i - 2) * 0.42, l = leaf(0.95, 0.3, i % 2 ? '#3f8a30' : '#4f9a3a', true); l.rotation.y = yaw; l.position.set(Math.sin(yaw) * 0.05, 0.05 + i * 0.02, 0.18); g.add(l);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.62, 5), M.phys({ color: '#6a9a3a', roughness: 0.6 })); st.rotation.set(Math.PI / 2, 0, -yaw); st.position.set(-Math.sin(yaw) * 0.3 + rr(-0.05, 0.05), 0.03, 0.48); g.add(st);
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
  const body = new THREE.Mesh(carrotGeo(), M.phys({ color: '#e8741a', roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.35 })); body.userData.flesh = '#ffb24a'; g.add(body);
  if (!opt.noTop) for (let i = 0; i < 7; i++) {
    const a = (i - 3) * 0.16, c = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.85, 0.17, 0), new THREE.Vector3(-1.05, 0.2, Math.sin(a) * 0.12), new THREE.Vector3(-1.35, 0.12 + rr(0, 0.06), Math.sin(a) * 0.35)]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 12, 0.014, 5), M.phys({ color: '#4f8a34', roughness: 0.6 })));
  }
  return g;
}
function troutM() {
  const g = new THREE.Group();
  const bg = blob(0.82, 0.13, 0.24, 0.02, 2, 4, 48), p = bg.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 0.82, z = p.getZ(i); const taper = x < 0 ? 1 - Math.pow(-x, 1.6) * 0.75 : 1 - Math.pow(x, 2.2) * 0.35; p.setZ(i, z * taper + (x > 0.7 ? 0 : 0)); p.setY(i, p.getY(i) * (x < 0 ? 1 - Math.pow(-x, 2) * 0.6 : 1)); }
  bg.computeVertexNormals(); topUV(bg, -0.82, 0.82, -0.26, 0.26);
  const body = new THREE.Mesh(bg, M.phys({ map: TX.trout(), roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.4, iridescenceIOR: 1.3 })); body.position.y = 0.11; g.add(body);
  const fin = (pts, col, y = 0.1) => { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); const geo = new THREE.ShapeGeometry(s); geo.rotateX(Math.PI / 2); const m = new THREE.Mesh(geo, M.phys({ color: col, roughness: 0.4, transparent: true, opacity: 0.9, side: THREE.DoubleSide, sheen: 0.4 })); m.position.y = y; g.add(m); return m; };
  fin([[-0.78, 0], [-1.02, -0.22], [-0.95, 0], [-1.02, 0.22]], '#a8b0a0', 0.1);
  fin([[0.05, -0.2], [0.18, -0.33], [0.3, -0.31], [0.3, -0.2]], '#6a7a62', 0.12);
  fin([[-0.1, 0.2], [0.0, 0.31], [0.12, 0.2]], '#c8c0b8', 0.08);
  fin([[0.42, 0.18], [0.5, 0.3], [0.6, 0.17]], '#d8c8c0', 0.08);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), M.phys({ color: '#0a0a08', roughness: 0.05, clearcoat: 1 })); eye.position.set(0.66, 0.2, -0.04); g.add(eye);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 20), M.phys({ color: '#e8d8a0', roughness: 0.3 })); ring.rotation.x = Math.PI / 2; ring.position.copy(eye.position); g.add(ring);
  const gill = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.008, 4, 20, 1.6), M.std({ color: '#5a4a40' })); gill.rotation.set(Math.PI / 2, 0, Math.PI * 0.2); gill.position.set(0.44, 0.235, 0.0); g.add(gill);
  return g;
}
function rabbitM() {
  const g = new THREE.Group(), mat = meatMat('#ffffff', { map: TX.rabbit() });
  const add = (geo, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.userData.flesh = '#f0b8b0'; g.add(m); return m; };
  add(blob(0.5, 0.17, 0.2, 0.05, 2, 3, 40), 0, 0.15, 0);
  add(blob(0.1, 0.1, 0.12, 0.05, 2, 4), 0.48, 0.13, 0);
  for (const s of [-1, 1]) {
    add(blob(0.24, 0.09, 0.09, 0.06, 2, 5 + s), 0.62, 0.1, s * 0.17, s * 0.6);
    add(blob(0.34, 0.12, 0.12, 0.06, 2, 7 + s), -0.62, 0.12, s * 0.19, -s * 0.5);
  }
  return g;
}
function pheasantM() {
  const g = new THREE.Group(), mat = M.phys({ map: TX.skin(), color: '#ffffff', roughness: 0.55, clearcoat: 0.15, sheen: 0.6, sheenColor: C('#fff0e0') });
  const add = (geo, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
  add(blob(0.8, 0.36, 0.55, 0.05, 2, 9, 48), 0.05, 0.3, 0);
  for (const s of [-1, 1]) { add(blob(0.26, 0.13, 0.12, 0.05, 2, 3 + s), -0.78, 0.14, s * 0.34, s * 0.5); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), M.phys({ color: '#f4e8dc', roughness: 0.4 })); kn.position.set(-1.0, 0.12, s * 0.48); g.add(kn); add(blob(0.18, 0.08, 0.08, 0.05, 2, 6 + s), 0.15, 0.2, s * 0.56, s * 0.3); }
  add(blob(0.1, 0.1, 0.1, 0.05, 2, 11), 0.86, 0.22, 0);
  return g;
}
function thymeM() {
  const g = new THREE.Group(); setSeed(203);
  const c = new THREE.CatmullRomCurve3([[0.98, 0.04, 0], [0.4, 0.05, -0.03], [-0.2, 0.045, -0.01], [-0.95, 0.04, 0.06]].map((p) => new THREE.Vector3(...p)));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.024, 6), M.phys({ color: '#5a3e26', roughness: 0.8 })));
  const xs = []; for (let x = 0.9; x > -0.82; x -= 0.075) for (const s of [-1, 1]) xs.push([x, s]);
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6), M.phys({ color: '#4a7a36', roughness: 0.55, sheen: 0.6, sheenColor: C('#b8e0a0') }), xs.length);
  im.castShadow = true; g.add(im); g.userData.leaves = { im, xs, curve: c };
  return g;
}
function venisonM() {
  const g = new THREE.Group();
  const rb = (w, h, d, r) => { const geo = new THREE.BoxGeometry(w, h, d, 8, 4, 8), p = geo.attributes.position, v = new THREE.Vector3(), cc = new THREE.Vector3(); const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); cc.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz)); v.sub(cc); if (v.lengthSq() > 0) v.normalize().multiplyScalar(r); p.setXYZ(i, cc.x + v.x, cc.y + v.y, cc.z + v.z); } geo.computeVertexNormals(); return geo; };
  const meat = new THREE.Mesh(topUV(rb(1.72, 0.42, 0.8, 0.12), -0.86, 0.86, -0.4, 0.4), meatMat('#ffffff', { map: TX.venison(), roughness: 0.55 })); meat.position.set(0, 0.21, 0.04); meat.userData.flesh = '#8a1e22'; g.add(meat);
  const fat = new THREE.Mesh(rb(1.74, 0.3, 0.12, 0.05), M.phys({ color: '#f4e8da', roughness: 0.5, sheen: 0.6 })); fat.position.set(0, 0.17, -0.38); fat.userData.flesh = '#fff4e8'; g.add(fat);
  return g;
}
const BUILD = { chanterelle: chanterelleM, porcini: porciniM, garlic: garlicM, sorrel: sorrelM, carrot: carrotM, trout: troutM, rabbitDressed: rabbitM, pheasantPlucked: pheasantM, thyme: thymeM, venison: venisonM };

function shadowAll(o) { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; }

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
      const cap = new THREE.Mesh(m.geometry, new THREE.MeshStandardMaterial({ color: m.userData.flesh, roughness: 0.6, side: THREE.BackSide, clippingPlanes: world, emissive: m.userData.flesh, emissiveIntensity: 0.25 }));
      cap.position.copy(m.position); cap.rotation.copy(m.rotation); cap.scale.copy(m.scale); m.parent.add(cap);
    }
  });
  piece.add(copy); piece.userData = { local, world };
  return piece;
}
function setPlanes(piece, list) { // list of [nx, nz, c] in piece-local x/z: keep nx*x + nz*z + c >= 0
  const u = piece.userData;
  while (u.local.length < list.length) { u.local.push(new THREE.Plane()); u.world.push(new THREE.Plane()); }
  u.local.length = u.world.length = list.length;
  list.forEach(([nx, nz, c], i) => u.local[i].set(new THREE.Vector3(nx, 0, nz), c));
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
    const model = BUILD[d.ing](d.opt || {}); shadowAll(model);
    const sz = task.size * (d.ing === 'venison' ? 0.95 : 0.85);
    const frame = new THREE.Group(); root.add(frame);
    S.extra = { model, sz, frame, key: '' };
  } else if (type === 'trace') {
    const s = task.size;
    if (d.mode === 'fillet') {
      const fish = shadowAll(troutM()); fish.scale.setScalar(s); root.add(fish);
      const f = shadowAll(new THREE.Group().add(fillet())); f.children[0].scale.set(1.3, 1, 1.15); f.scale.setScalar(s * 0.9); f.visible = false; root.add(f);
      S.parts = [fish]; S.extra = { lift: f };
    } else if (d.mode === 'joint') {
      const model = shadowAll(rabbitM());
      const fore = clippedCopy(model, true), hind = clippedCopy(model, true), mid = clippedCopy(model, true);
      setPlanes(fore, [[1, 0, -0.45]]); setPlanes(hind, [[-1, 0, -0.53]]); setPlanes(mid, [[-1, 0, 0.45], [1, 0, 0.53]]);
      [fore, hind, mid].forEach((p) => { p.scale.setScalar(s); root.add(p); });
      S.parts = [fore, hind, mid]; S.clipped = true;
    } else if (d.mode === 'breast') {
      const bird = shadowAll(pheasantM()); bird.scale.setScalar(s); root.add(bird);
      const br = [0, 1].map(() => { const b = shadowAll(new THREE.Group().add(breastWhole(0))); b.children[0].material = b.children[0].material.clone(); b.children[0].material.color.set('#c46a5a'); b.scale.setScalar(s * 1.1); b.visible = false; root.add(b); return b; });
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
  if (S.type === 'rub') {
    const e = S.extra, box = task.box;
    e.dm.userData.box.set(ps.bx - box, ps.by - box, box * 2);
    if (task.ver !== e.ver) { e.ver = task.ver; e.tex.needsUpdate = true; }
    if (e.tex.image !== task.mask) { e.tex.image = task.mask; e.tex.needsUpdate = true; }
    e.dm.opacity = 1 - (task.fadeOut || 0);
    if (S.mode === 'scale' && task.done) S.root.children[0].rotation.z = 0;
  } else if (S.type === 'chop') tickChop(S, task);
  else if (S.type === 'trace') tickTrace(S, task, t);
  else if (S.type === 'peel') tickPeel(S, task);
  if (S.clipped || S.type === 'chop' || S.type === 'peel') S.root.traverse((o) => { if (o.userData && o.userData.local) syncPlanes(o); });
}

function tickChop(S, task) {
  const e = S.extra, d = task.def;
  e.frame.rotation.y = -task.passRot;
  const xs = [-1e4].concat(task.cuts[0].map((q) => q.at).sort((a, b) => a - b), [1e4]);
  const ys = [-1e4].concat(task.cuts[1].map((q) => -q.at).sort((a, b) => a - b), [1e4]);
  const key = xs.length + 'x' + ys.length;
  if (key !== e.key) {
    e.key = key; e.frame.clear(); e.pieces = [];
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
      const p = clippedCopy(e.model, true), inner = p.children[0];
      inner.scale.setScalar(e.sz); inner.rotation.y = -(d.rot || 0);
      const planes = [];
      if (xs[i] > -1e3) planes.push([1, 0, -xs[i]]); if (xs[i + 1] < 1e3) planes.push([-1, 0, xs[i + 1]]);
      if (ys[j] > -1e3) planes.push([0, 1, -ys[j]]); if (ys[j + 1] < 1e3) planes.push([0, -1, ys[j + 1]]);
      setPlanes(p, planes); p.userData.ij = [i, j]; e.frame.add(p); e.pieces.push(p);
    }
  }
  const sp0 = (task.pass === 0 ? task.spread : 1) * 10, sp1 = (task.pass === 1 ? task.spread : 0) * 10;
  for (const p of e.pieces) { const [i, j] = p.userData.ij; p.position.set((i - (xs.length - 2) / 2) * sp0, 0, (j - (ys.length - 2) / 2) * sp1); }
}

function tickTrace(S, task, t) {
  const d = task.def, s = task.size, mo = task.morph || 0, sep = task.sep;
  const showMain = 1 - mo;
  S.parts.forEach((p) => { p.visible = showMain > 0.02; p.scale.setScalar(s * Math.max(0.0001, 0.6 + 0.4 * showMain)); });
  if (d.mode === 'fillet') {
    const f = S.extra.lift; f.visible = sep[0] > 0.01 && showMain > 0.02;
    f.position.set(0, 0.15 * s + sep[0] * s * 0.12, -sep[0] * s * 0.45); f.rotation.z = Math.sin(sep[0] * Math.PI) * 0.15;
  } else if (d.mode === 'joint') {
    S.parts[0].position.x = sep[0] * s * 0.25; S.parts[0].position.y = Math.sin(sep[0] * Math.PI) * s * 0.06;
    S.parts[1].position.x = -sep[1] * s * 0.25; S.parts[1].position.y = Math.sin(sep[1] * Math.PI) * s * 0.06;
  } else if (d.mode === 'breast') {
    S.extra.br.forEach((b, i) => { b.visible = sep[1] > 0.01 && showMain > 0.02; b.position.set(0, 0.45 * s + sep[1] * s * 0.1, -sep[1] * s * 0.5 + i * s * 0.3); });
  } else {
    const L = S.parts[0].userData.leaves, total = task.paths[0].length, cut = 0.98 - (task.p / Math.max(1, total - 1)) * 1.9, o = new THREE.Object3D(), pt = new THREE.Vector3();
    L.xs.forEach(([x, side], i) => {
      const u = clamp((0.98 - x) / 1.93); L.curve.getPointAt(u, pt);
      const gone = x > cut;
      o.position.set(pt.x, pt.y + 0.015, pt.z + side * 0.06); o.rotation.set(0, side * 0.5 + Math.sin(i) * 0.2, 0);
      o.scale.set(gone ? 0.0001 : 0.06, 0.025, gone ? 0.0001 : 0.034); o.updateMatrix(); L.im.setMatrixAt(i, o.matrix);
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
