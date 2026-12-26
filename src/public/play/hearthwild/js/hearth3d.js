// Hearthwild · the working hearth: a log stack, firedogs, fire irons, a kettle keeping warm,
// copper hanging from the mantel, a garlic plait, soot on the wall, and steam and sizzle
// that answer the heat. cook3d.js calls dressHearth() while building and tickHearth() each frame.
import { THREE, M, T, leaf, instanced, shadowed, canvasTex, rr, rnd, setSeed, fbm } from './dish3d.js';

const TAU = Math.PI * 2;
const C = (c) => new THREE.Color(c);
const ironM = () => M.phys({ color: '#2e2a28', metalness: 0.6, roughness: 0.45, bumpMap: T.stone(), bumpScale: 0.4, clearcoat: 0.3 });
const copperM = () => M.phys({ color: '#a8603a', metalness: 0.9, roughness: 0.42, clearcoat: 0.2 });

const ringTex = () => canvasTex('logend', 128, 128, (c, w) => {
  setSeed(161); c.fillStyle = '#c8a270'; c.fillRect(0, 0, w, w);
  for (let r = 3; r < w / 2; r += rr(2.5, 5)) { c.strokeStyle = `rgba(110,70,36,${rr(0.25, 0.55)})`; c.lineWidth = rr(0.6, 1.5); c.beginPath(); c.arc(w / 2 + rr(-1, 1), w / 2 + rr(-1, 1), r, 0, TAU); c.stroke(); }
  for (let i = 0; i < 5; i++) { c.strokeStyle = 'rgba(70,40,20,.5)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(w / 2, w / 2); const a = rnd() * TAU; c.lineTo(w / 2 + Math.cos(a) * w * 0.48, w / 2 + Math.sin(a) * w * 0.48); c.stroke(); }
  const g = c.createRadialGradient(w / 2, w / 2, w * 0.42, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(70,40,20,0)'); g.addColorStop(1, 'rgba(60,34,16,1)'); c.fillStyle = g; c.fillRect(0, 0, w, w);
});
const barkTex = () => canvasTex('logbark2', 256, 128, (c, w, h) => {
  setSeed(162); c.fillStyle = '#4e3a2a'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 120; i++) { c.strokeStyle = `rgba(${rnd() < 0.5 ? '24,14,8' : '140,110,80'},${rr(0.25, 0.6)})`; c.lineWidth = rr(1, 3.5); const y = rnd() * h; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= w; x += 20) c.lineTo(x, y + rr(-2, 2)); c.stroke(); }
  for (let i = 0; i < 30; i++) { c.fillStyle = `rgba(110,130,70,${rr(0.15, 0.35)})`; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, rr(4, 12), rr(2, 5), 0, 0, TAU); c.fill(); }
});
// a split log: a wedge of the round, bark on the curve, pale heartwood on the split faces
function splitLog(len, r, wedge) {
  const g = new THREE.Group(), th = wedge ? TAU / 3 : TAU;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.03, len, 14, 1, true, 0, th), M.phys({ map: barkTex(), roughness: 0.95 }));
  g.add(body);
  const endM = M.std({ map: ringTex(), roughness: 0.9 }), faceM = M.std({ color: '#c89a64', roughness: 0.85, bumpMap: T.wood(), bumpScale: 1, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(r, 18, 0, th), endM); e.rotation.x = s * -Math.PI / 2; e.position.y = s * len / 2; g.add(e); }
  if (wedge) for (const a of [0, th]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(r, len), faceM); f.geometry.translate(r / 2, 0, 0); f.rotation.y = a - Math.PI / 2; g.add(f); }
  g.rotation.z = Math.PI / 2;
  return new THREE.Group().add(g);
}
function logStack(u) {
  const g = new THREE.Group(); setSeed(163);
  const rows = [5, 4, 3, 2];
  rows.forEach((n, row) => { for (let i = 0; i < n; i++) { const l = splitLog(u * rr(0.9, 1.05), u * 0.11, (i + row) % 2 === 0); l.position.set(rr(-0.03, 0.03) * u, u * (0.1 + row * 0.19), (i - (n - 1) / 2) * u * 0.215); l.rotation.set(rr(-0.4, 0.4) + Math.PI * (i % 2), rr(-0.06, 0.06), 0); l.rotation.order = 'YXZ'; g.add(l); } });
  // a few twigs of kindling leaning on the end
  for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(u * 0.012, u * 0.016, u * rr(0.5, 0.7), 5), M.std({ color: '#6a5038', roughness: 1 })); t.position.set(u * 0.55, u * 0.25, (i - 2.5) * u * 0.08); t.rotation.z = 0.35 + rr(-0.1, 0.1); g.add(t); }
  return shadowed(g);
}
function fireIrons(u) {
  const g = new THREE.Group(), m = ironM(), brass = M.phys({ color: '#d8b060', metalness: 1, roughness: 0.3 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(u * 0.12, u * 0.15, u * 0.03, 20), m); base.position.y = u * 0.015; g.add(base);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(u * 0.012, u * 0.012, u * 0.9, 8), m); post.position.y = u * 0.45; g.add(post);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(u * 0.1, u * 0.008, 6, 24), m); ring.rotation.x = Math.PI / 2; ring.position.y = u * 0.82; g.add(ring);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(u * 0.03, 12, 10), brass); knob.position.y = u * 0.92; g.add(knob);
  // poker, shovel and tongs hanging round the ring
  [[0, 'poker'], [2.1, 'shovel'], [4.2, 'tongs']].forEach(([a, kind]) => {
    const t = new THREE.Group(), x = Math.cos(a) * u * 0.1, z = Math.sin(a) * u * 0.1;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(u * 0.008, u * 0.008, u * 0.75, 6), m); shaft.position.y = -u * 0.38; t.add(shaft);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(u * 0.022, 10, 8), brass); hd.position.y = u * 0.02; t.add(hd);
    if (kind === 'shovel') { const b = new THREE.Mesh(new THREE.BoxGeometry(u * 0.1, u * 0.12, u * 0.01), m); b.position.y = -u * 0.8; t.add(b); }
    if (kind === 'poker') { const h = new THREE.Mesh(new THREE.ConeGeometry(u * 0.015, u * 0.06, 6), m); h.position.set(u * 0.02, -u * 0.74, 0); h.rotation.z = 1.2; t.add(h); }
    if (kind === 'tongs') { const s2 = shaft.clone(); s2.position.x = u * 0.025; s2.rotation.z = 0.05; t.add(s2); }
    t.position.set(x, u * 0.82, z); t.rotation.z = Math.cos(a) * 0.08; g.add(t);
  });
  return shadowed(g);
}
function firedog(u) {
  const g = new THREE.Group(), m = ironM();
  const up = new THREE.Mesh(new THREE.CylinderGeometry(u * 0.06, u * 0.08, u * 0.6, 10), m); up.position.y = u * 0.3; g.add(up);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(u * 0.11, 16, 12), m); ball.position.y = u * 0.68; g.add(ball);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(u * 0.08, u * 0.06, u * 1.2), m); bar.position.set(0, u * 0.1, -u * 0.55); g.add(bar);
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(u * 0.3, u * 0.04, u * 0.06), m); f.position.set(s * u * 0.1, u * 0.02, 0); f.rotation.z = s * 0.3; g.add(f); }
  return shadowed(g);
}
function kettle(u) {
  const g = new THREE.Group(), m = copperM();
  g.add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.42, 0], [0.5, 0.08], [0.52, 0.3], [0.42, 0.52], [0.2, 0.6], [0.16, 0.64], [0, 0.64]].map(([x, y]) => new THREE.Vector2(x * u, y * u)), 36), m));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(u * 0.06, 12, 8), M.phys({ color: '#3a2a1a', roughness: 0.5 })); knob.position.y = u * 0.68; g.add(knob);
  const spout = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.4, 0.2, 0], [0.62, 0.32, 0], [0.75, 0.5, 0]].map(([x, y, z]) => new THREE.Vector3(x * u, y * u, z))), 12, u * 0.05, 8), m); g.add(spout);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(u * 0.36, u * 0.03, 8, 24, Math.PI), M.phys({ color: '#2a2422', metalness: 0.6, roughness: 0.4 })); handle.position.y = u * 0.58; g.add(handle);
  return shadowed(g);
}
function ladle(u) {
  const g = new THREE.Group(), m = copperM();
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(u * 0.12, 20, 12, 0, TAU, Math.PI / 2, Math.PI / 2), m); bowl.material.side = THREE.DoubleSide; bowl.position.y = -u * 0.62; g.add(bowl);
  const h = new THREE.Mesh(new THREE.CylinderGeometry(u * 0.012, u * 0.014, u * 0.6, 8), m); h.position.y = -u * 0.3; g.add(h);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(u * 0.03, u * 0.008, 6, 14, Math.PI * 1.4), m); g.add(hook);
  return shadowed(g);
}
function hangingPan(u) {
  const g = new THREE.Group(), m = copperM();
  const pan = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.34, 0.03], [0.36, 0.16], [0.33, 0.16], [0.31, 0.04], [0, 0.03]].map(([x, y]) => new THREE.Vector2(x * u, y * u)), 36), m);
  pan.material.side = THREE.DoubleSide; pan.rotation.set(Math.PI / 2 - 0.9, 0.5, 0); pan.position.y = -u * 0.62; g.add(pan);
  const h = new THREE.Mesh(new THREE.BoxGeometry(u * 0.04, u * 0.32, u * 0.015), M.phys({ color: '#2a2422', metalness: 0.7, roughness: 0.4 })); h.position.y = -u * 0.17; g.add(h);
  return shadowed(g);
}
function garlicPlait(u) {
  const g = new THREE.Group(), skin = M.phys({ color: '#f2e8d8', roughness: 0.5, sheen: 0.8, sheenColor: C('#fff0f4') }), straw = M.std({ color: '#c8a868', roughness: 0.9 });
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(u * 0.02, u * 0.03, u * 0.9, 6), straw); cord.position.y = -u * 0.45; g.add(cord);
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(u * 0.085, 14, 10), skin); b.scale.set(1, 0.85, 1); const s = i % 2 ? 1 : -1; b.position.set(s * u * 0.07, -u * (0.12 + i * 0.085), u * 0.03); g.add(b); const t = new THREE.Mesh(new THREE.ConeGeometry(u * 0.025, u * 0.08, 6), skin); t.position.copy(b.position); t.position.y += u * 0.08; t.rotation.z = -s * 0.5; g.add(t); }
  return shadowed(g);
}
function herbBunch(u, col) {
  const g = new THREE.Group();
  for (let k = 0; k < 9; k++) { const l = leaf(u * 0.4, u * 0.07, [col, '#7a8a50', '#8a7a4a'][k % 3]); l.rotation.set(Math.PI / 2 + rr(-0.35, 0.35), rr(0, 6), rr(-0.3, 0.3)); l.position.y = -u * 0.05; g.add(l); }
  const tie = new THREE.Mesh(new THREE.CylinderGeometry(u * 0.025, u * 0.025, u * 0.05, 8), M.std({ color: '#c8a870' })); g.add(tie);
  const str = new THREE.Mesh(new THREE.CylinderGeometry(u * 0.004, u * 0.004, u * 0.2, 4), M.std({ color: '#c8a870' })); str.position.y = u * 0.1; g.add(str);
  return shadowed(g);
}
export const sootBrick = () => canvasTex('brick2', 512, 512, (c, w, h) => {
  // fire bricks blackened by years of smoke: soot thick at the top, warmer and ashier low down
  setSeed(10); c.fillStyle = '#1a1310'; c.fillRect(0, 0, w, h);
  for (let y = 0, r = 0; y < h; y += 32, r++) for (let x = (r % 2) * -32; x < w; x += 64) {
    const low = y / h, base = [rr(50, 80) * (0.4 + low * 0.6), rr(28, 40) * (0.4 + low * 0.5), rr(20, 28) * (0.4 + low * 0.4)];
    c.fillStyle = `rgb(${base.map((v) => v | 0).join(',')})`; c.fillRect(x + 3, y + 3, 58, 26);
    for (let k = 0; k < 6; k++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '10,6,4' : '150,110,80'},${rr(0.08, 0.25)})`; c.fillRect(x + 3 + rnd() * 52, y + 3 + rnd() * 20, rr(3, 12), rr(2, 6)); }
  }
  // mortar pale with ash in the lower courses
  c.globalCompositeOperation = 'destination-over'; c.fillStyle = '#6a625a'; c.fillRect(0, h * 0.5, w, h * 0.5); c.globalCompositeOperation = 'source-over';
  const soot = c.createLinearGradient(0, 0, 0, h); soot.addColorStop(0, 'rgba(4,2,2,.92)'); soot.addColorStop(0.45, 'rgba(6,4,3,.55)'); soot.addColorStop(0.8, 'rgba(10,6,4,.15)'); soot.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = soot; c.fillRect(0, 0, w, h);
  // tongues of soot licked up the back by the flames
  for (let i = 0; i < 9; i++) { const x = rr(0.15, 0.85) * w, g = c.createRadialGradient(x, h * 0.55, 0, x, h * 0.55, rr(50, 110)); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, h * 0.45, rr(30, 60), rr(120, 200), 0, 0, TAU); c.fill(); }
}, { repeat: 1 });

export function dressHearth(st, o) {
  const { scene } = st, { W, H, hw, hx, fy, top, zw, fz, at, night } = o;
  const floorAt = (sx, z) => { const p = at(sx, fy, z).p; p.y = -fy; return p; };
  // smoke-darkened plaster above the mantel
  { const q = at(hx, top - hw * 0.28, zw + 1); const m = new THREE.Mesh(new THREE.PlaneGeometry(hw * 1.1 * q.s, hw * 0.6 * q.s), new THREE.MeshBasicMaterial({ map: T.soft(), color: '#000000', transparent: true, opacity: night ? 0.5 : 0.38, depthWrite: false })); m.position.copy(q.p); scene.add(m); }
  // log stack against the wall, left of the hearth
  { const u = hw * 0.26, ls = logStack(u); ls.position.copy(floorAt(hx - hw * 0.74, zw + hw * 0.12)); ls.rotation.y = Math.PI / 2 + 0.08; scene.add(ls); }
  // fire irons on the right
  { const u = hw * 0.36, fi = fireIrons(u); fi.position.copy(floorAt(hx + hw * 0.7, zw + hw * 0.16)); fi.rotation.y = 0.4; scene.add(fi); }
  // firedogs flanking the burning logs
  for (const s of [-1, 1]) { const u = hw * 0.12, fd = firedog(u); const p = at(hx + s * hw * 0.2, fy, fz + hw * 0.08).p; p.y = -fy + hw * 0.02; fd.position.copy(p); scene.add(fd); }
  // the kettle keeping warm at the edge of the hearthstone
  { const u = hw * 0.11, k = kettle(u); const p = at(hx + hw * 0.47, fy, -hw * 0.02).p; p.y = -fy + hw * 0.03; k.position.copy(p); k.rotation.y = -2.4; scene.add(k); st.kettle = { p: p.clone().add(new THREE.Vector3(-u * 0.55, u * 0.5, u * 0.4)), u }; }
  // copper and a garlic plait hanging from hooks under the mantel
  const mq = at(hx, top - hw * 0.1, hw * 0.16), hang = (obj, dx, rz) => { obj.position.set(hx + dx * mq.s, mq.p.y - hw * 0.03 * mq.s, mq.p.z); obj.rotation.z = rz; scene.add(obj); return obj; };
  st.hung = [hang(ladle(hw * 0.2), -hw * 0.5, 0.04), hang(hangingPan(hw * 0.13), hw * 0.5, -0.03), hang(garlicPlait(hw * 0.15), -hw * 0.58, 0.02), hang(herbBunch(hw * 0.2, '#6a7a4a'), hw * 0.59, 0)];
  st.hung.forEach((h, i) => (h.userData.ph = i * 1.7));
  // steam above the vessel and from the kettle spout
  const sm = new THREE.SpriteMaterial({ map: T.soft(), color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
  st.steam = []; for (let i = 0; i < 18; i++) { const sp = new THREE.Sprite(sm.clone()); sp.userData = { life: rnd(), k: i < 12 ? 'pan' : 'kettle', x: rr(-0.5, 0.5) }; scene.add(sp); st.steam.push(sp); }
  // spits of fat when the pan is hot
  const fat = new THREE.SpriteMaterial({ map: T.soft(), color: '#fff2c8', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  st.spits = []; for (let i = 0; i < 16; i++) { const sp = new THREE.Sprite(fat.clone()); sp.visible = false; sp.userData = { life: 0 }; scene.add(sp); st.spits.push(sp); }
}

export function tickHearth(st, dt, t, cs) {
  const h = cs.heat, vr = cs.vr, hp = st.holder.position, full = cs.contents.length > 0 || cs.liquid > 0, wet = !!st.liquid;
  for (const g of st.hung || []) g.rotation.z = Math.sin(t * 0.6 + g.userData.ph) * 0.02;
  for (const sp of st.steam || []) {
    const u = sp.userData, pan = u.k === 'pan';
    u.life += dt * (pan ? 0.35 + h * 0.4 : 0.22); if (u.life > 1) { u.life -= 1; u.x = rr(-0.5, 0.5); }
    const L = u.life;
    if (pan) {
      const amt = full ? Math.max(0, h - (wet ? 0.25 : 0.45)) * (wet ? 1.4 : 1) : 0;
      sp.position.set(hp.x + u.x * vr * 1.2 + Math.sin(L * 5 + t) * vr * 0.1, hp.y + vr * 0.25 + L * vr * 1.6, hp.z + vr * 0.1);
      sp.scale.setScalar(vr * (0.22 + L * 0.6)); sp.material.opacity = Math.sin(L * Math.PI) * 0.09 * Math.min(1, amt * 2); sp.material.rotation = L * 2 + u.x;
    } else if (st.kettle) {
      const k = st.kettle; sp.position.set(k.p.x - L * k.u * 0.6 + Math.sin(L * 6 + t) * k.u * 0.1, k.p.y + L * k.u * 2.2, k.p.z);
      sp.scale.setScalar(k.u * (0.25 + L * 0.9)); sp.material.opacity = Math.sin(L * Math.PI) * 0.13;
    }
  }
  // fat spitting from a hot, dry pan
  if (!wet && cs.contents.length && h > 0.55 && Math.random() < dt * (h - 0.5) * 30) {
    const s = st.spits.find((f) => !f.visible); if (s) { const u = s.userData; u.life = 0; u.max = rr(0.25, 0.5); u.x = rr(-0.7, 0.7) * vr; u.z = rr(-0.3, 0.3) * vr; u.vx = rr(-1, 1) * vr; u.vy = rr(1.5, 3) * vr; s.visible = true; }
  }
  for (const s of st.spits || []) { if (!s.visible) continue; const u = s.userData; u.life += dt; if (u.life > u.max) { s.visible = false; continue; } u.vy -= vr * 9 * dt; u.x += u.vx * dt; s.position.set(hp.x + u.x, hp.y + vr * 0.12 + (u.vy * u.life), hp.z + u.z); s.scale.setScalar(vr * 0.035); s.material.opacity = 1 - u.life / u.max; }
}
