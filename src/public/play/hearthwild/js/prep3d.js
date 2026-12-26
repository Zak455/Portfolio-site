// Hearthwild · the prep board in 3D. Top-down camera: world (x, 0, y) is screen pixel (x, y),
// so the 2D task logic (and the painted ingredient being worked) stays perfectly aligned.
import { THREE, Dish3D, T, M, leaf, sprig, instanced, shadowed, canvasTex, rr, rnd, setSeed, fbm, speckle } from './dish3d.js';
import { roundedBox, ing3d, pastryDisc, heap } from './cook3d.js';
import { makeSubject, tickSubject, dropSubject } from './subject3d.js';
import { miseEnPlace, scraps } from './pantry3d.js';

const TAU = Math.PI * 2;
let S = null;

const counterTex = () => canvasTex('counter2', 1024, 1024, (c, w, h) => {
  setSeed(21); const ph = h / 6;
  for (let p = 0; p < 6; p++) {
    const y0 = p * ph, base = ['#a27a52', '#8e6844', '#9c7450', '#87623f', '#a8805a', '#93704a'][p];
    c.fillStyle = base; c.fillRect(0, y0, w, ph);
    c.save(); c.beginPath(); c.rect(0, y0, w, ph); c.clip();
    // cathedral grain: nested arches drifting along each plank
    const off = rnd() * w;
    for (let k = 0; k < 26; k++) {
      c.strokeStyle = `rgba(${rnd() < 0.6 ? '70,40,18' : '210,170,120'},${rr(0.07, 0.2)})`; c.lineWidth = rr(0.8, 2.6);
      const cy = y0 + ph * rr(0.1, 0.9), amp = rr(6, ph * 0.4), ax = off + rr(-200, 200);
      c.beginPath(); for (let x = 0; x <= w; x += 8) { const d = (x - ax) / (w * 0.35), arch = Math.exp(-d * d) * amp; const yy = cy - arch + Math.sin(x * 0.012 + k) * 2.2; x ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke();
    }
    for (let k = 0; k < 90; k++) { c.strokeStyle = `rgba(60,34,14,${rr(0.04, 0.12)})`; c.lineWidth = rr(0.5, 1.2); const yy = y0 + rnd() * ph, x = rnd() * w; c.beginPath(); c.moveTo(x, yy); c.lineTo(x + rr(30, 140), yy + rr(-1.5, 1.5)); c.stroke(); }
    // a knot or two
    for (let k = 0; k < (rnd() < 0.6 ? 1 : 2); k++) { const kx = rnd() * w, ky = y0 + ph * rr(0.3, 0.7); for (let r = 14; r > 1; r -= 2.4) { c.strokeStyle = `rgba(60,30,12,${0.12 + (14 - r) * 0.03})`; c.lineWidth = 1.4; c.beginPath(); c.ellipse(kx, ky, r * 1.9, r * 0.8, rr(-0.1, 0.1), 0, TAU); c.stroke(); } c.fillStyle = 'rgba(50,24,8,.55)'; c.beginPath(); c.ellipse(kx, ky, 4, 2, 0, 0, TAU); c.fill(); }
    // wear: lighter where hands and pans pass, darker towards the ends
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(40,20,8,.18)'); g.addColorStop(0.5, 'rgba(255,230,190,.08)'); g.addColorStop(1, 'rgba(40,20,8,.18)'); c.fillStyle = g; c.fillRect(0, y0, w, ph);
    c.restore();
    // the seam between planks, with a little light catching the far edge
    c.fillStyle = 'rgba(28,14,6,.75)'; c.fillRect(0, y0, w, 2.5); c.fillStyle = 'rgba(255,225,180,.14)'; c.fillRect(0, y0 + 2.5, w, 1.2);
    // a butt joint on most planks
    if (p % 2 === 0) { const jx = rr(w * 0.2, w * 0.8); c.fillStyle = 'rgba(28,14,6,.6)'; c.fillRect(jx, y0, 2, ph); }
  }
  // rings left by cups, a scorch from a hot pan
  for (let i = 0; i < 3; i++) { c.strokeStyle = 'rgba(60,30,10,.12)'; c.lineWidth = rr(2, 4); c.beginPath(); c.arc(rnd() * w, rnd() * h, rr(18, 30), 0, TAU); c.stroke(); }
  { const x = rnd() * w, y = rnd() * h, g = c.createRadialGradient(x, y, 0, x, y, 70); g.addColorStop(0, 'rgba(30,14,4,.22)'); g.addColorStop(1, 'rgba(30,14,4,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
}, { repeat: 1 });
const boardTex = () => canvasTex('board', 1024, 1024, (c, w, h) => {
  setSeed(22); const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#d8a870'); g.addColorStop(0.5, '#c48e56'); g.addColorStop(1, '#a87442'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 120; i++) { c.strokeStyle = `rgba(${rnd() < 0.5 ? '130,76,34' : '255,232,195'},${rr(0.05, 0.16)})`; c.lineWidth = rr(0.6, 2.4); const y = rnd() * h; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= w; x += 20) c.lineTo(x, y + Math.sin(x * 0.01 + i) * 5); c.stroke(); }
  for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(100,56,22,${rr(0.06, 0.14)})`; c.lineWidth = 1; const x = rnd() * w, y = rnd() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rr(-8, 8), y + rr(14, 34)); c.stroke(); }
  // years of knife work: fine scores crossing the middle
  for (let i = 0; i < 900; i++) { const x = w * (0.5 + (rnd() - 0.5) * rr(0.2, 0.75)), y = h * (0.5 + (rnd() - 0.5) * rr(0.2, 0.75)), a = (rnd() < 0.5 ? 0 : Math.PI / 2) + rr(-0.5, 0.5), l = rr(6, 30); c.strokeStyle = `rgba(${rnd() < 0.7 ? '110,64,30' : '255,236,205'},${rr(0.05, 0.16)})`; c.lineWidth = rr(0.5, 1.1); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  // old stains: berry juice and herb green, faint
  for (const [col, n] of [['120,30,60', 3], ['70,90,30', 3], ['150,80,30', 2]]) for (let i = 0; i < n; i++) { const x = rr(0.15, 0.85) * w, y = rr(0.15, 0.85) * h, r = rr(16, 46), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},.12)`); g.addColorStop(0.7, `rgba(${col},.06)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r, r * rr(0.6, 1), rnd() * 3, 0, TAU); c.fill(); }
  // the oiled rim darkens where hands hold the board
  { const g = c.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.72); g.addColorStop(0, 'rgba(70,36,12,0)'); g.addColorStop(1, 'rgba(70,36,12,.35)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  // juice groove
  c.strokeStyle = 'rgba(110,60,25,.45)'; c.lineWidth = 7; c.beginPath(); c.roundRect(28, 28, w - 56, h - 56, 34); c.stroke();
  c.strokeStyle = 'rgba(255,235,200,.3)'; c.lineWidth = 2; c.beginPath(); c.roundRect(33, 33, w - 66, h - 66, 30); c.stroke();
});
function bowl() {
  const prof = [[0, 0.04], [0.5, 0.04], [0.55, 0], [0.7, 0.02], [0.95, 0.3], [1.0, 0.44], [0.95, 0.44], [0.88, 0.3], [0.6, 0.1], [0, 0.08]].map(([x, y]) => new THREE.Vector2(x, y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), M.phys({ color: '#f0e6d6', roughness: 0.35, clearcoat: 0.7, side: THREE.DoubleSide }));
  const glaze = new THREE.Mesh(new THREE.CircleGeometry(0.8, 40), M.phys({ color: '#b98a5e', roughness: 0.3, clearcoat: 1 })); glaze.rotation.x = -Math.PI / 2; glaze.position.y = 0.1;
  return shadowed(new THREE.Group().add(m, glaze));
}
function mortar() {
  const prof = [[0, 0], [0.85, 0], [1.0, 0.1], [1.1, 0.5], [1.1, 0.62], [1.02, 0.66], [0.86, 0.62], [0.82, 0.4], [0.6, 0.2], [0, 0.16]].map(([x, y]) => new THREE.Vector2(x, y));
  return shadowed(new THREE.Mesh(new THREE.LatheGeometry(prof, 64), M.phys({ map: T.stone(), color: '#d6d0c4', roughness: 0.75, side: THREE.DoubleSide })));
}
function pestle() {
  const prof = [[0, 0], [0.18, 0.02], [0.24, 0.12], [0.2, 0.3], [0.13, 0.6], [0.15, 0.95], [0.12, 1.02], [0, 1.03]].map(([x, y]) => new THREE.Vector2(x, y));
  return shadowed(new THREE.Mesh(new THREE.LatheGeometry(prof, 32), M.phys({ map: T.stone(), color: '#efe9dd', roughness: 0.6 })));
}
function rollingPin() {
  const g = new THREE.Group(), wood = M.phys({ color: '#d4a466', roughness: 0.5, clearcoat: 0.3 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.4, 28), wood); body.rotation.z = Math.PI / 2; g.add(body);
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.32, 4, 12), M.phys({ color: '#9a6a3a', roughness: 0.5 })); h.rotation.z = Math.PI / 2; h.position.x = s * 0.92; g.add(h); }
  return shadowed(g);
}

// a chef's knife in the same place and pose as the 2D glyph: blade tip at local (−4, 86), handle up
function chefKnife() {
  const g = new THREE.Group();
  const sh = new THREE.Shape(); sh.moveTo(-9, -10); sh.lineTo(9, -10); sh.lineTo(8.4, 58); sh.quadraticCurveTo(5, 80, -4, 86); sh.quadraticCurveTo(-9.5, 76, -9, 64); sh.closePath();
  const bg = new THREE.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: true, bevelThickness: 0.9, bevelSize: 1.2, bevelSegments: 3, curveSegments: 16 }); bg.rotateX(Math.PI / 2);
  const steel = M.phys({ color: '#d4dae0', metalness: 1, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.1 }); steel.userData.env = 1.1;
  const blade = new THREE.Mesh(bg, steel); g.add(blade);
  const edge = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[8.6, 0, -8], [8.3, 0, 40], [7.6, 0, 62], [4, 0, 80], [-4, 0, 85.5]].map((p) => new THREE.Vector3(...p))), 30, 0.7, 4), M.phys({ color: '#ffffff', metalness: 1, roughness: 0.08 }));
  edge.position.y = 0.2; g.add(edge);
  const bolster = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 19, 16), steel); bolster.rotation.z = Math.PI / 2; bolster.scale.set(1, 1, 0.75); bolster.position.set(0, 1, -11); g.add(bolster);
  const wood = M.phys({ map: T.wood(), color: '#8a5a34', roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const handle = new THREE.Mesh(roundedBox(17, 9, 60, 4, 3), wood); handle.position.set(0, 1.5, -42); g.add(handle);
  const brass = M.phys({ color: '#e8dcc8', metalness: 0.9, roughness: 0.25 });
  for (const zz of [-56, -40, -24]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 10, 12), brass); r.position.set(0, 1.5, zz); g.add(r); }
  return shadowed(g);
}

function build(ps) {
  const W = innerWidth, H = innerHeight, { bx, by, bw, bh, s } = ps, P = (window.SKY && SKY[ps.r.time]) || {};
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#2a1a10');
  const fov = 30, D0 = H / (2 * Math.tan((fov * Math.PI) / 360));
  const cam = new THREE.PerspectiveCamera(fov, W / H, 2, D0 * 3); cam.position.set(W / 2, D0, H / 2); cam.up.set(0, 0, -1); cam.lookAt(W / 2, 0, H / 2);
  const st = { scene, cam, ps, key: W + 'x' + H, bowls: [], ready: [], W, H, D0 };
  // light: low window sun with muntin shadows, warm fill
  scene.add(new THREE.HemisphereLight('#ffeedd', '#2a1608', 0.36));
  const sun = new THREE.DirectionalLight(P.light || '#ffdcb0', 2.35); sun.position.set(W * 0.1 - W * 0.9, D0 * 0.62, H * 0.05 - H * 0.6); sun.target.position.set(W / 2, 0, H / 2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -W; sc.right = W; sc.top = H; sc.bottom = -H; sc.near = 10; sc.far = D0 * 4; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 1.2;
  scene.add(sun, sun.target);
  // cool bounce from the room side, so the shadow side of each ingredient keeps its shape
  const fill = new THREE.DirectionalLight('#b8c8ff', 0.45); fill.position.set(W * 1.6, D0 * 0.5, H * 1.4); fill.target.position.set(W / 2, 0, H / 2); scene.add(fill, fill.target);
  // invisible window frame high up, so the sun throws window-pane shadows across the counter
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const fp = new THREE.Vector3().lerpVectors(sun.target.position, sun.position, 0.45);
  const frame = new THREE.Group(); frame.position.copy(fp); frame.lookAt(sun.position);
  for (const [w, h, x, y] of [[W * 0.06, H * 3, 0, 0], [W * 3, H * 0.05, 0, H * 0.25], [W * 3, H * 0.05, 0, -H * 0.55], [W * 0.06, H * 3, W * 0.7, 0]]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), ghost); b.position.set(x, y, 0); b.castShadow = true; frame.add(b); }
  scene.add(frame);
  // counter and board
  const ct = counterTex().clone(); ct.needsUpdate = true; ct.repeat.set(W / 720, H / 720);
  const counter = new THREE.Mesh(new THREE.PlaneGeometry(W * 3, H * 3), M.phys({ map: ct, roughness: 0.55, clearcoat: 0.25 }));
  counter.rotation.x = -Math.PI / 2; counter.position.set(W / 2, -32, H / 2); counter.receiveShadow = true; scene.add(counter);
  const board = new THREE.Mesh(roundedBox(bw, 30, bh, Math.min(14, bh * 0.05), 4), M.phys({ map: boardTex(), roughness: 0.78, clearcoat: 0 }));
  // roundedBox UVs come from the box faces, which suits the top face
  board.position.set(bx, -15, by); board.castShadow = board.receiveShadow = true; scene.add(board);
  // flour dust on the board
  setSeed(5);
  scene.add(instanced(new THREE.CircleGeometry(1, 6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#fffaf0', transparent: true, opacity: 0.35, roughness: 1 }), 140, (o) => { o.position.set(bx + bw * 0.3 + rr(-0.25, 0.2) * bw, 0.5, by + rr(-0.45, 0.45) * bh); o.scale.setScalar(rr(0.6, 2.4)); }));
  // props on the counter: herbs, a salt cellar, a linen cloth
  const prop = (o, x, z, r, sc2) => { o.position.set(x, 0, z); o.rotation.y = r; o.scale.setScalar(sc2); scene.add(shadowed(o)); };
  prop(sprig(1, 0.08, '#3f5a3a', true), W - 30, 30, 2.2, 170);
  prop(sprig(1, 0.07, '#6a8a48'), 40, H - 30, -0.6, 150);
  const cellar = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.85, 0.9, 32, 1, true), M.phys({ color: '#efe6d6', roughness: 0.3, clearcoat: 0.8, side: THREE.DoubleSide })); const salt = new THREE.Mesh(new THREE.CircleGeometry(0.95, 24), M.std({ color: '#ffffff', roughness: 0.9 })); salt.rotation.x = -Math.PI / 2; salt.position.y = 0.3;
  const cel = new THREE.Group().add(cellar, salt); cellar.position.y = 0.45; prop(cel, W < H ? W - 48 : bx + bw / 2 + 70, W < H ? H - 60 : by - bh / 2 + 40, 0, 30);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 20, 20), M.phys({ map: T.linen(), color: '#e8dcc8', roughness: 0.95, sheen: 1, sheenColor: new THREE.Color('#ffffff'), side: THREE.DoubleSide }));
  { const pp = cloth.geometry.attributes.position; for (let i = 0; i < pp.count; i++) pp.setZ(i, (fbm(pp.getX(i) * 4 + 1, pp.getY(i) * 4) - 0.5) * 0.06); cloth.geometry.computeVertexNormals(); }
  cloth.rotation.x = -Math.PI / 2; cloth.rotation.z = 0.3; prop(cloth, W < H ? 60 : bx - bw / 2 - 90, W < H ? 70 : by + bh * 0.3, 0.3, 200); cloth.position.y = -30;
  miseEnPlace(scene, ps, W, H);
  st.mess = ps.bowls.length; ps.bowls.forEach((b, i) => { const d = ps.r.prep[i]; if (d) scene.add(scraps(d, ps)); });
  // bowls of finished prep along the board's lower edge (same layout as the 2D version)
  const n = ps.r.prep.length, gap = Math.min(86, bw / n), y = Math.min(H - 70, by + bh / 2 + 52);
  for (let i = 0; i < n; i++) {
    const x = bx + (i - (n - 1) / 2) * gap, r = Math.min(30, gap * 0.38);
    const b = bowl(); b.position.set(x, y > by + bh / 2 ? -30 : 0, y); b.scale.setScalar(r); scene.add(b);
    st.bowls.push({ b, x, y, r, item: null });
  }
  // task props
  st.mortar = mortar(); st.mortar.visible = false; scene.add(st.mortar);
  st.pestle = pestle(); st.pestle.visible = false; scene.add(st.pestle);
  st.berries = instanced(new THREE.SphereGeometry(1, 12, 10), M.phys({ color: '#3e4f82', roughness: 0.55, sheen: 1, sheenColor: new THREE.Color('#9ab0d8') }), 16, () => {}); st.berries.visible = false; scene.add(st.berries);
  st.powder = new THREE.Mesh(new THREE.CircleGeometry(1, 32), M.std({ color: '#46507a', roughness: 1 })); st.powder.rotation.x = -Math.PI / 2; st.powder.visible = false; scene.add(st.powder);
  st.knife = chefKnife(); st.knife.visible = false; scene.add(st.knife);
  st.pin = rollingPin(); st.pin.visible = false; scene.add(st.pin);
  st.pastry = pastryDisc(); st.pastry.material = M.phys({ color: '#f4e4c6', roughness: 0.78, sheen: 0.6, sheenColor: new THREE.Color('#fffaf0'), bumpMap: T.pastry(), bumpScale: 0.6 }); st.pastry.visible = false; scene.add(st.pastry);
  st.flour = new THREE.Mesh(new THREE.CircleGeometry(1, 40), M.std({ map: T.soft(), color: '#fffaf0', transparent: true, opacity: 0.55, roughness: 1, depthWrite: false })); st.flour.rotation.x = -Math.PI / 2; st.flour.visible = false; scene.add(st.flour);
  // a cup of tea going cold beside the board, and dust drifting in the sunbeam
  if (W >= H) {
    const cup = new THREE.Group(), cer = M.phys({ color: '#e8dccb', roughness: 0.3, clearcoat: 0.8 });
    const body = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.8, 0], [0.95, 0.1], [1.05, 0.9], [0.98, 0.9], [0.88, 0.12], [0, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 40), cer); cup.add(body);
    const tea = new THREE.Mesh(new THREE.CircleGeometry(0.97, 32), M.phys({ color: '#7a3e14', roughness: 0.05, clearcoat: 1 })); tea.rotation.x = -Math.PI / 2; tea.position.y = 0.72; cup.add(tea);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.08, 8, 20, Math.PI * 1.3), cer); handle.position.set(1.1, 0.48, 0); handle.rotation.z = -Math.PI * 0.65; cup.add(handle);
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.3, 0.12, 40), cer); saucer.position.y = -0.04; cup.add(saucer);
    const cx = Math.min(W - 60, bx + bw / 2 + 95), cz = Math.min(H - 80, by + bh * 0.28);
    cup.position.set(cx, -30, cz); cup.scale.setScalar(34); cup.rotation.y = 0.6; scene.add(shadowed(cup));
    st.steam = []; const sm = new THREE.SpriteMaterial({ map: T.soft(), color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
    for (let i = 0; i < 8; i++) { const sp = new THREE.Sprite(sm.clone()); sp.userData = { life: i / 8, x: cx, z: cz }; scene.add(sp); st.steam.push(sp); }
  }
  { const n = 60, pos = new Float32Array(n * 3), base = []; setSeed(19);
    for (let i = 0; i < n; i++) base.push([rr(0, W * 0.6), rr(10, D0 * 0.5), rr(0, H * 0.6), rnd() * 9]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    st.dust = new THREE.Points(g, new THREE.PointsMaterial({ map: T.soft(), color: P.light || '#ffe0b0', size: 7, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
    st.dust.userData.base = base; st.dust.frustumCulled = false; scene.add(st.dust); }
  scene.traverse((m) => { if (m.material) [].concat(m.material).forEach((mt) => { if (mt.envMapIntensity !== undefined) mt.envMapIntensity = 0.35; }); });
  // lens: board crisp, counter edges fall softly out of focus like a close-up on a real table
  st.look = { band: 1 - by / H, width: bh / H * 0.5 + 0.03, soft: 0.25, top: 0.7, bot: 0.7, bloom: 0.26, thresh: 0.86, exposure: 0.9, sat: 1.1, con: 1.16, warm: 0.07, cool: 0.04, vig: 0.5, sunX: 0.08, sunY: 0.95, sunAmt: 0.12, sunTint: P.light || '#ffd8a0' };
  return st;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
function tick(dt, time) {
  const st = S, ps = st.ps;
  if (!G.scene || G.scene !== ps) return;
  if (innerWidth + 'x' + innerHeight !== st.key) { relayout(); return; }
  const { bx, by, s } = ps;
  // the thing being prepared, in 3D
  if (st.subj && st.subj.task !== ps.task) { dropSubject(st, st.subj); st.subj = null; }
  if (!st.subj && ps.task && st.subjFail !== ps.task) {
    try { st.subj = makeSubject(st, ps.task); } catch (e) { console.warn('3D subject unavailable', e); st.subj = null; }
    if (!st.subj) st.subjFail = ps.task;
  }
  if (st.subj) { try { tickSubject(st, st.subj, time); } catch (e) { console.warn('3D subject failed', e); dropSubject(st, st.subj); st.subj = null; st.subjFail = ps.task; } }
  ps.d3s = !!st.subj;
  if (st.steam) for (const sp of st.steam) { const u = sp.userData; u.life = (u.life + dt * 0.18) % 1; const L = u.life; sp.position.set(u.x + Math.sin(L * 6 + time) * 8, 30 + L * 60, u.z - 10 - L * 70); sp.scale.setScalar(20 + L * 50); sp.material.opacity = Math.sin(L * Math.PI) * 0.16; sp.material.rotation = L * 2; }
  if (st.dust) { const p = st.dust.geometry.attributes.position, b = st.dust.userData.base; for (let i = 0; i < p.count; i++) { const q = b[i]; p.setXYZ(i, q[0] + Math.sin(time * 0.15 + q[3]) * 40, q[1], q[2] + Math.cos(time * 0.11 + q[3]) * 30); } p.needsUpdate = true; }
  // the knife, wherever the task last asked for it
  const kr = ps.knifeReq, kOn = !!(kr && ps.d3s && G.t - kr.t < 0.12);
  st.knife.visible = kOn;
  if (kOn) {
    const lift = (1 - clamp01(kr.down)) * 22 + 3;
    st.knife.position.set(kr.x, lift, kr.y); st.knife.rotation.set(0, -kr.rot, 0.5); st.knife.scale.setScalar(kr.s);
  }
  // each finished task leaves its honest mess on the board
  while (st.mess < ps.bowls.length) { const d = ps.r.prep[st.mess++]; if (d) st.scene.add(scraps(d, ps)); }
  // bowls fill as tasks finish
  st.bowls.forEach((B, i) => {
    const b = ps.bowls[i];
    if (b && !B.item) { B.item = heap(b.ing); B.item.rotation.y = i * 2.1; st.scene.add(B.item); }
    if (B.item) { const k = b ? b.t : 1; B.item.visible = !!b && !st.readyOn; B.item.position.set(B.x, B.b.position.y + B.r * 0.06 + (1 - k) * 40, B.y); B.item.scale.setScalar(B.r * 1.06 * Math.max(0.01, k)); }
  });
  // ready: everything gathered on the board, slowly turning
  const ready = !ps.task && ps.bowls.length;
  if (ready && !st.readyOn) { st.readyOn = true; st.ready = ps.bowls.map((b) => { const o = ing3d(b.ing); st.scene.add(o); return o; }); }
  if (st.readyOn) st.ready.forEach((o, i) => { const a = (i / st.ready.length) * TAU + time * 0.2; o.position.set(bx + Math.cos(a) * s * 1.1, 4, by + Math.sin(a) * s * 0.6); o.scale.setScalar(s * 0.9); o.rotation.y = time * 0.3 + i; });
  // grind
  const task = ps.task, k = task ? task.intro : 0;
  const grind = task && task.def.type === 'grind', roll = task && task.def.type === 'roll';
  st.mortar.visible = st.pestle.visible = st.berries.visible = st.powder.visible = !!grind;
  if (grind) {
    const R = task.R * (0.85 + 0.15 * k);
    st.mortar.position.set(bx, 0, by); st.mortar.scale.set(R, R * 0.6, R);
    const p = task.p, o = new THREE.Object3D();
    task.berries.forEach(([x, y, a], i) => { const kk = 1 - Math.min(1, Math.max(0, p * 1.3 - i * 0.02)); o.position.set(bx + x * R * 0.9 + Math.cos(time * 0.5 + a) * 2, R * 0.12 + R * 0.06, by + y * R * 0.9); o.scale.setScalar(Math.max(0.001, R * 0.1 * kk)); o.updateMatrix(); st.berries.setMatrixAt(i, o.matrix); });
    st.berries.instanceMatrix.needsUpdate = true;
    st.powder.position.set(bx, R * 0.1 + 2, by + R * 0.05); st.powder.scale.setScalar(Math.max(0.01, R * 0.62 * p));
    const down = G.pointer.down, px = down ? G.pointer.x : bx + R * 0.4, py = down ? G.pointer.y : by - R * 0.2;
    st.pestle.position.set(px, R * (down ? 0.12 : 0.3), py); st.pestle.scale.setScalar(R * 1.05); st.pestle.rotation.set(-0.5, 0, 0.35);
  }
  st.pin.visible = st.pastry.visible = st.flour.visible = !!roll;
  if (roll) {
    const p = task.p, sc = 0.85 + 0.15 * k;
    st.flour.position.set(bx, 0.6, by); st.flour.scale.set(s * 1.5, s * 1.2, 1);
    st.pastry.position.set(bx, 2, by); const rp = s * (0.55 + p * 0.65) * sc, th = s * 0.09 * (1 - p * 0.65); st.pastry.scale.set(rp / 0.28, th / 0.025, rp / 0.28 * 0.92);
    const yy = G.pointer.down ? task.py : by + Math.sin(time * 2) * 8 - s * 0.6;
    st.pin.position.set(bx, s * 0.1 + 6, yy); st.pin.scale.setScalar(s * 1.25);
  }
}
function dispose() {}
function relayout() { const ps = S.ps; S = build(ps); Dish3D.custom({ scene: S.scene, camera: S.cam, tick, dispose, look: S.look }); }
window.Prep3D = {
  start(ps) {
    if (!Dish3D.ok) return false;
    try { S = build(ps); } catch (e) { console.warn('3D board unavailable', e); S = null; return false; }
    return Dish3D.custom({ scene: S.scene, camera: S.cam, tick, dispose, look: S.look });
  },
  stop() { if (S) Dish3D.stop(); S = null; },
};
