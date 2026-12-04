// Aetherbound: set dressing and ambient life for the hand-laid zones (Greyhollow first).
// build(ctx) is called by render3d once the zone's land is laid; it adds
//   * the zone's extra props (field walls, graves, stalls, the ruined tower ...) that world.js lists,
//   * ground cover scattered from the tile map: grass and reeds that sway, barley, heather, bracken, flowers,
//     pebbles and fallen leaves,
//   * the people and animals in world.life: guards sparring and on patrol, the smith at the anvil, townsfolk,
//     refugees round their fire, a farmer, a shepherd and his flock, a woodcutter, hens and crows.
// None of it touches game logic: actors only step aside for Kayden. tick() runs every frame.
(function () {
  const AB = window.AB = window.AB || {};
  const D = AB.Dress = {};
  let C = null, st = null;
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ------------------------------------------------------------------ looks
  const LOOKS = {
    guard: { body: '#3a4a6a', trim: '#d8c8a8', hair: '#4a3424', hat: 'helmet', outfit: 'armor', pants: '#383842', cape: '#2c3a58' },
    guard2: { body: '#4a5563', trim: '#c8b890', hair: '#2a1c14', hat: 'helmet', outfit: 'armor', pants: '#3a3a44', beard: '#2a1c14' },
    smith: { body: '#5a4434', trim: '#c89a6a', hair: '#2a1c14', hat: 'hair', style: 'bald', outfit: 'apron', beard: '#3a2416', pants: '#3a3430', skin: '#c88a64' },
    merchant: { body: '#8a5a2a', trim: '#f0d8a0', hair: '#5a3a24', hat: 'cap', capCol: '#a8453a', outfit: 'apron', pants: '#4a3e34' },
    merchant2: { body: '#3a6a8a', trim: '#e8e0cc', hair: '#c8a46a', hat: 'hair', style: 'bun', outfit: 'dress' },
    woman: { body: '#7a3a4a', trim: '#efe2c8', hair: '#3a2416', hat: 'hair', style: 'long', outfit: 'dress', bag: '#8a6240' },
    old: { body: '#6a6458', trim: '#d8d0bc', hair: '#d8d8d8', hat: 'hood', style: 'bald', outfit: 'robe', beard: '#e0e0e0', staff: true },
    refugee: { body: '#6a5e4c', trim: '#b8ac90', hair: '#4a3a2a', hat: 'hood', outfit: 'coat', pants: '#3e3830', bag: '#7a6040' },
    refugee2: { body: '#5a4a5a', trim: '#c8b8a8', hair: '#2a2420', hat: 'hair', style: 'long', outfit: 'dress', skin: '#a8785a' },
    refugee3: { body: '#4e5a48', trim: '#d8cfb8', hair: '#8a6a4a', hat: 'hair', style: 'bun', outfit: 'apron' },
    child: { body: '#b8783a', trim: '#efe4cf', hair: '#5a3a24', hat: 'hair', style: 'messy', outfit: 'tunic', pants: '#4a4038' },
    farmer: { body: '#7d8f5a', trim: '#d9c99a', hat: 'cap', capCol: '#c9a45a', outfit: 'overalls', beard: '#6b4a2e' },
    shepherd: { body: '#8a7a58', trim: '#e8dcc0', hair: '#7a5a3a', hat: 'cap', capCol: '#5a4a3a', outfit: 'coat', beard: '#7a5a3a', staff: true, bag: '#6a5034' },
    woodcutter: { body: '#a83a32', trim: '#e8d6a8', hair: '#3a2416', hat: 'cap', capCol: '#3a3a2a', outfit: 'tunic', beard: '#3a2416', pants: '#3a3430' },
    mourner: { body: '#2c2a34', trim: '#a8a0b0', hair: '#c8c0b8', hat: 'hood', outfit: 'robe' },
    fishwife: { body: '#5a7a8a', trim: '#e8e0cc', hair: '#8a4a2a', hat: 'hair', style: 'bun', outfit: 'apron', skin: '#e0b090' },
    fisher: { body: '#4a5a6a', trim: '#c8c0a8', hair: '#6a5a4a', hat: 'cap', capCol: '#3a4a5a', outfit: 'coat', beard: '#8a7a6a' },
    scribe: { body: '#5d2228', trim: '#d8c8a0', hair: '#2a1c14', hat: 'hood', outfit: 'robe', bag: '#c8b890' },
    scribe2: { body: '#4a2a30', trim: '#c8a038', hair: '#cfcfcf', hat: 'hair', style: 'bald', outfit: 'robe', beard: '#cfcfcf' },
    citizen: { body: '#6a5a8a', trim: '#efe4cf', hair: '#3a2a1e', hat: 'cap', capCol: '#4a3a5a', outfit: 'coat', pants: '#3a3440' },
    citizen2: { body: '#8a6a3a', trim: '#f0e2c4', hair: '#1c1816', hat: 'hair', style: 'long', outfit: 'dress', skin: '#9a684a' },
    child2: { body: '#5f9e6e', trim: '#efe4cf', hair: '#c8a46a', hat: 'hair', style: 'pigtails', outfit: 'dress' },
    medic: { body: '#3b6a64', trim: '#e8e1d3', hair: '#4a3a2a', hat: 'hair', style: 'bun', outfit: 'apron', bag: '#c8323c' },
    patient: { body: '#7a6e5a', trim: '#e8e0d0', hair: '#5a4a3a', hat: 'hair', style: 'messy', outfit: 'tunic', pants: '#4a4038' },
    scout: { body: '#5a5a3a', trim: '#c8b890', hair: '#3a2a1e', hat: 'hood', outfit: 'coat', pants: '#3a3430', bag: '#6a5034' },
    worker: { body: '#3a3634', trim: '#8a8580', hair: '#2a2420', hat: 'hood', outfit: 'apron', pants: '#2a2828', skin: '#b08068' },
    worker2: { body: '#4a4440', trim: '#7a7570', hair: '#1c1816', hat: 'cap', capCol: '#2a2828', outfit: 'overalls' },
    keeper: { body: '#6a4a2e', trim: '#d8c8a8', hair: '#d8d8d8', hat: 'cap', capCol: '#4a3a2a', outfit: 'coat', beard: '#d8d8d8' },
    ghost: { body: '#c8c2d8', trim: '#ff8a9a', hair: '#e8e4f0', hat: 'hood', outfit: 'robe', skin: '#e8e4f0', eye: '#ff5a6a' },
    ghost2: { body: '#b0a8c8', trim: '#e8e1d3', hair: '#d8d4e8', hat: 'hair', style: 'long', outfit: 'robe', skin: '#e8e4f0' },
    ghost3: { body: '#9a94b4', trim: '#e8b04a', hair: '#d8d4e8', hat: 'hood', outfit: 'coat', skin: '#e8e4f0' },
    gondolier: { body: '#2a3a5a', trim: '#efe4cf', hair: '#2a1c14', hat: 'cap', capCol: '#c8323c', outfit: 'tunic', pants: '#2a2a34' },
  };
  const SCALE = { child: 0.68, child2: 0.66, old: 0.95 };

  // ------------------------------------------------------------------ build
  D.build = function (ctx) {
    C = ctx; st = null;
    const Wd = ctx.Wd;
    if (!Wd.life) return;
    st = { people: [], sheep: [], hens: [], crows: [], parts: null, fires: [], wash: [], boats: [], flags: ctx.flags || [], uT: { value: 0 }, sfxT: 0 };
    occupancy();
    props();
    cover();
    life();
  };

  const T = () => C.T;
  const P = (tx, ty) => [C.wx(tx * C.T), C.hAt(tx * C.T, ty * C.T), C.wz(ty * C.T)];
  function group(tx, ty, rotY) { const g = new C.THREE.Group(); const [x, y, z] = P(tx, ty); g.position.set(x, y, z); if (rotY) g.rotation.y = rotY; C.land.add(g); return g; }

  // tiles that ground cover must keep off: buildings, walls, props and their colliders
  function occupancy() {
    const Wd = C.Wd, W = Wd.W, Hh = Wd.H, occ = new Uint8Array(W * Hh), T = C.T;
    const mark = (x0, y0, x1, y1) => { for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(Hh - 1, Math.floor(y1)); y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, Math.floor(x1)); x++) occ[y * W + x] = 1; };
    Wd.buildings.forEach(b => mark(b.x / T - 0.3, b.y / T - 0.6, (b.x + b.w) / T - 0.7, (b.y + b.h) / T + 0.2));
    Wd.colliders.forEach(c => { if (c.type === 'rect') mark(c.x / T, c.y / T, (c.x + c.w) / T - 0.01, (c.y + (c.h || c.d)) / T - 0.01); });
    Wd.props.forEach(p => { if (p.type === 'rail') return; const r = Math.max(0.3, (p.r || 8) / T); mark(p.x / T - r, p.y / T - r, p.x / T + r, p.y / T + r); });
    st.occ = occ;
  }
  const busy = (x, y) => { const Wd = C.Wd; x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= Wd.W || y >= Wd.H) return true; return st.occ[y * Wd.W + x] === 1; };

  // ------------------------------------------------------------------ props
  function props() {
    const { THREE, H, PAL } = C, Wd = C.Wd, U = C.A.U, T = C.T;
    Wd.props.forEach(p => {
      const tx = p.x / T, ty = p.y / T;
      if (p.type === 'dyke') {
        const w = p.w / T * U, d = p.d / T * U, g = group(tx, (p.y - p.d / 2) / T), along = w > d, len = Math.max(w, d), r = C.K.rng(Math.round(p.x + p.y));
        H.box(g, along ? len : 0.2, 0.2, along ? 0.2 : len, '#7e7c74', [0, 0.1, 0], 0.03);
        for (let k = -len / 2 + 0.07; k < len / 2; k += 0.12 + r() * 0.05) {
          const s = 0.09 + r() * 0.05, col = r.pick(['#8e8c84', '#9a978e', '#76746c', '#a4a092']);
          H.box(g, along ? s * 1.3 : s, s * 0.7, along ? s : s * 1.3, col, along ? [k, 0.22 + r() * 0.03, (r() - 0.5) * 0.05] : [(r() - 0.5) * 0.05, 0.22 + r() * 0.03, k], 0.02, [0, r() * 0.5, 0]);
        }
        if (r() < 0.5) H.put(g, new THREE.SphereGeometry(0.07, 8, 6), '#5a7a3a', [along ? (r() - 0.5) * len * 0.8 : 0.08, 0.27, along ? 0.06 : (r() - 0.5) * len * 0.8]).scale.set(1.4, 0.5, 1);
      } else if (p.type === 'grave') {
        const g = group(tx, ty, (Math.sin(p.x) * 0.15)); g.scale.setScalar(1.35); const col = ['#9a988e', '#8a8680', '#a8a49a'][p.k || 0];
        if (p.k === 1) { H.box(g, 0.06, 0.36, 0.05, col, [0, 0.18, 0], 0.01); H.box(g, 0.2, 0.06, 0.05, col, [0, 0.26, 0], 0.01); }
        else if (p.k === 2) H.box(g, 0.2, 0.26, 0.06, col, [0, 0.12, 0], 0.02, [0.18, 0, 0.1]);
        else { H.box(g, 0.2, 0.24, 0.06, col, [0, 0.12, 0], 0.02); H.put(g, new THREE.CylinderGeometry(0.1, 0.1, 0.06, 14, 1, false, 0, Math.PI), col, [0, 0.24, 0], [Math.PI / 2, 0, Math.PI / 2]); }
        H.put(g, new THREE.SphereGeometry(0.16, 10, 6), '#5a5a3c', [0, 0, 0.2]).scale.set(0.8, 0.25, 1.3);
        if (Math.sin(p.x * 3) > 0) H.put(g, new THREE.SphereGeometry(0.03, 6, 4), '#e8d8f0', [0.05, 0.04, 0.12]);
      } else if (p.type === 'hay') {
        const g = group(tx, ty, p.x * 0.3), m = H.put(g, new THREE.CylinderGeometry(0.17, 0.17, 0.28, 16), '#d4b45a', [0, 0.17, 0], [0, 0, Math.PI / 2]);
        for (const s of [-0.07, 0.07]) H.put(g, new THREE.CylinderGeometry(0.175, 0.175, 0.02, 16), '#a8883a', [s, 0.17, 0], [0, 0, Math.PI / 2]);
        H.put(g, new THREE.CircleGeometry(0.16, 16), '#e8cc78', [0.141, 0.17, 0], [0, Math.PI / 2, 0], false);
      } else if (p.type === 'scarecrow') {
        const g = group(tx, ty);
        H.box(g, 0.04, 0.9, 0.04, PAL.timber, [0, 0.45, 0], 0.01); H.box(g, 0.56, 0.035, 0.035, PAL.timber, [0, 0.66, 0], 0.01);
        H.box(g, 0.26, 0.3, 0.1, '#7a5a8a', [0, 0.6, 0], 0.03); for (const s of [-1, 1]) H.box(g, 0.16, 0.09, 0.08, '#6a4a7a', [s * 0.2, 0.66, 0], 0.02);
        H.put(g, new THREE.SphereGeometry(0.09, 12, 10), '#d8c08a', [0, 0.83, 0]);
        H.put(g, new THREE.ConeGeometry(0.14, 0.16, 12), '#5a4a2a', [0, 0.95, 0]); H.put(g, new THREE.CylinderGeometry(0.17, 0.17, 0.015, 14), '#5a4a2a', [0, 0.89, 0]);
        for (const s of [-1, 1]) H.put(g, new THREE.ConeGeometry(0.025, 0.08, 4), '#e0c060', [s * 0.3, 0.62, 0], [0, 0, Math.PI]);
        st.scare = g;
      } else if (p.type === 'firepit') {
        const f = C.A.campfire(C.land, p); f.g.position.y += C.hAtW(f.g.position.x, f.g.position.z);
        // a cook pot on a tripod
        if (!p.bare) for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; H.box(f.g, 0.025, 0.62, 0.025, '#3a2a1e', [Math.cos(a) * 0.2, 0.28, Math.sin(a) * 0.2], 0.005, [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]); }
        const pot = p.bare ? null : H.put(f.g, new THREE.SphereGeometry(0.11, 14, 10, 0, 6.283, 0.5, 2.4), '#2a2a2e', [0, 0.42, 0]);
        st.fires.push({ f, pot, at: [f.g.position.x, f.g.position.y, f.g.position.z], halo: halo([f.g.position.x, f.g.position.y + 0.35, f.g.position.z], '#ffa050', 1.5) });
      } else if (p.type === 'bedroll') {
        const g = group(tx, ty, p.x * 0.7); H.box(g, 0.24, 0.06, 0.44, '#7a4a3a', [0, 0.03, 0], 0.03); H.box(g, 0.2, 0.06, 0.12, '#d8ccb0', [0, 0.07, -0.14], 0.03);
      } else if (p.type === 'wash') {
        const [x0, y0, z] = P(tx, ty), [x1] = P(p.x1, ty);
        for (const x of [x0, x1]) H.box(C.land, 0.04, 0.7, 0.04, PAL.timber, [x, y0 + 0.35, z], 0.01);
        H.put(C.land, new THREE.BoxGeometry(x1 - x0, 0.008, 0.008), '#e8e1d3', [(x0 + x1) / 2, y0 + 0.66, z]);
        ['#c8c0a8', '#7a5a4a', '#5a6a7a', '#b8a888'].forEach((c, i, arr) => {
          const hh = i % 2 ? 0.2 : 0.26, geo = new THREE.PlaneGeometry(0.18, hh); geo.translate(0, -hh / 2, 0);
          const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.95 })); m.castShadow = true;
          m.position.set(x0 + (x1 - x0) * (i + 0.6) / (arr.length + 0.2), y0 + 0.655, z); C.land.add(m); st.wash.push({ m, ph: i * 1.1 });
        });
      } else if (p.type === 'logs') {
        const g = group(tx, ty, 0.2 + p.y * 0.1), bark = H.paint('#7a5232'), ring = H.paint('#d8b080');
        const lg = new THREE.CylinderGeometry(0.075, 0.08, 0.7, 10);
        [[-0.16, 0.08], [0, 0.08], [0.16, 0.08], [-0.08, 0.215], [0.08, 0.215], [0, 0.35]].forEach(([x, y], i) => { const m = new THREE.Mesh(lg, [bark, ring, ring]); m.position.set(x, y, (i % 2) * 0.03); m.rotation.set(Math.PI / 2, 0, 0); m.castShadow = m.receiveShadow = true; g.add(m); });
        H.box(g, 0.03, 0.4, 0.03, PAL.timber, [-0.3, 0.2, 0], 0.005); H.box(g, 0.03, 0.4, 0.03, PAL.timber, [0.3, 0.2, 0], 0.005);
      } else if (p.type === 'block') {
        const g = group(tx, ty); g.add(Object.assign(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.2, 12), [H.paint('#6a4a2e'), H.paint('#c8a070'), H.paint('#c8a070')]), { castShadow: true }));
        g.children[0].position.y = 0.1;
        for (let i = 0; i < 6; i++) H.box(g, 0.05, 0.015, 0.03, '#d8b888', [rnd(-0.3, 0.3), 0.008, rnd(-0.3, 0.3)], 0.003, [0, rnd(0, 3), 0]);
      } else if (p.type === 'sawhorse') {
        const g = group(tx, ty, 0.4);
        for (const z of [-0.18, 0.18]) for (const s of [-1, 1]) H.box(g, 0.03, 0.34, 0.03, PAL.timber, [s * 0.06, 0.16, z], 0.005, [0, 0, s * 0.35]);
        H.put(g, new THREE.CylinderGeometry(0.07, 0.07, 0.62, 10), '#8a6038', [0, 0.33, 0], [Math.PI / 2, 0, 0]);
      } else if (p.type === 'tower') {
        const g = group(tx, ty), sc = '#8e8b84', dk = '#77746e', r = C.K.rng(77);
        H.put(g, new THREE.CylinderGeometry(0.66, 0.74, 1.5, 16), sc, [0, 0.75, 0]);
        H.put(g, new THREE.CylinderGeometry(0.76, 0.76, 0.08, 16), dk, [0, 0.36, 0]);
        // the broken crown: uneven stubs of wall round the rim
        for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, hh = [0.5, 0.35, 0.1, 0, 0, 0.12, 0.42, 0.62, 0.55, 0.3, 0.2, 0.45][i]; if (!hh) continue; H.box(g, 0.34, hh, 0.16, i % 3 ? sc : dk, [Math.cos(a) * 0.6, 1.5 + hh / 2, Math.sin(a) * 0.6], 0.02, [0, -a + Math.PI / 2, 0]); }
        H.put(g, new THREE.CylinderGeometry(0.58, 0.58, 0.04, 16), '#5a5a40', [0, 1.49, 0]);
        // doorway and arrow slits, all facing the bridge (west) and the camera (south)
        H.put(g, new THREE.PlaneGeometry(0.26, 0.42), new THREE.MeshBasicMaterial({ color: '#0c0a0c' }), [0, 0.21, 0.745], null, false);
        for (const [a, y] of [[1.3, 0.95], [2.4, 1.15], [0.4, 1.2]]) H.put(g, new THREE.PlaneGeometry(0.06, 0.2), new THREE.MeshBasicMaterial({ color: '#0c0a0c' }), [Math.sin(a) * 0.7, y, Math.cos(a) * 0.7], [0, a, 0], false);
        // ivy up the south-west face
        for (let i = 0; i < 26; i++) { const a = rnd(-0.9, 0.6), y = rnd(0.05, 1.3) * (1 - Math.abs(a + 0.15) * 0.5); H.put(g, new THREE.SphereGeometry(rnd(0.05, 0.09), 7, 5), r.pick(['#3f6a32', '#4e7a3a', '#8a5a2a', '#355a2a']), [Math.sin(a) * 0.73, y, Math.cos(a) * 0.73]).scale.set(1, 1, 0.45); }
        // fallen blocks
        for (let i = 0; i < 7; i++) { const a = rnd(0, 6.28), d = rnd(0.85, 1.4); H.box(g, rnd(0.14, 0.24), rnd(0.1, 0.16), rnd(0.12, 0.2), r.pick([sc, dk]), [Math.cos(a) * d, 0.06, Math.sin(a) * d], 0.02, [rnd(-0.3, 0.3), rnd(0, 3), rnd(-0.3, 0.3)]); }
        // a tattered pennant still on its pole
        H.put(g, new THREE.CylinderGeometry(0.015, 0.015, 0.9, 6), PAL.timber, [0.3, 2.1, -0.3]);
        const pv = new THREE.Group(); pv.position.set(0.3, 2.45, -0.3); g.add(pv); H.box(pv, 0.34, 0.16, 0.01, '#6a2a2a', [0.17, 0, 0], 0.003); st.flags.push(pv);
      } else if (p.type === 'stall') {
        const g = group(tx, ty), cloth = C.K.canvasTex(64, 16, (c2) => { for (let i = 0; i < 8; i++) { c2.fillStyle = i % 2 ? '#efe4cf' : p.col; c2.fillRect(i * 8, 0, 8, 16); } });
        // posts and counter from the Medieval Village kit (CC0); the striped awning and the goods stay the game's own
        const kit = AB.M3.collector(), raw = { raw: true };
        for (const sx of [-0.42, 0.42]) for (const sz of [-0.22, 0.22]) kit.add('models/village/mv_Corner_Exterior_Wood.glb', 'post', raw, { p: [sx, 0, sz], s: [0.3, (sz < 0 ? 0.78 : 0.62) / 3, 0.3] });
        for (const sx of [-0.225, 0.225]) kit.add('models/village/mv_Prop_Crate.glb', 'counter', raw, { p: [sx, 0, 0], s: [0.42, 0.29, 0.32] });
        kit.flush(g);
        const aw = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.56), new THREE.MeshStandardMaterial({ map: cloth, side: THREE.DoubleSide, roughness: 0.9 })); aw.position.set(0, 0.72, 0.02); aw.rotation.x = -Math.PI / 2 + 0.35; aw.castShadow = true; g.add(aw);
        const goods = p.col === '#a8453a' ? ['#c8323c', '#e05a3a', '#8ab040', '#e8c040'] : ['#d8c8a0', '#8a6a4a', '#5a8a9a', '#c8a060'];
        for (let i = 0; i < 14; i++) H.put(g, new THREE.SphereGeometry(0.035, 8, 6), goods[i % 4], [-0.38 + (i % 7) * 0.12, 0.33, i < 7 ? -0.06 : 0.07]);
        H.box(g, 0.2, 0.16, 0.16, '#9a7046', [0.56, 0.08, 0.08], 0.02); H.box(g, 0.18, 0.14, 0.14, '#9a7046', [0.6, 0.23, 0.06], 0.02, [0, 0.4, 0]);
      } else if (p.type === 'target') {
        const g = group(tx, ty, -0.75), face = C.K.canvasTex(64, 64, (c2) => { [['#efe4cf', 32], ['#2a2a2e', 26], ['#3a6aa8', 20], ['#c8323c', 13], ['#f0c040', 6]].forEach(([c, r]) => { c2.fillStyle = c; c2.beginPath(); c2.arc(32, 32, r, 0, 7); c2.fill(); }); });
        for (const s of [-1, 1]) H.box(g, 0.03, 0.66, 0.03, PAL.timber, [s * 0.14, 0.32, -0.06], 0.005, [0.15, 0, s * 0.18]);
        H.box(g, 0.03, 0.6, 0.03, PAL.timber, [0, 0.28, -0.2], 0.005, [-0.4, 0, 0]);
        const d = H.put(g, new THREE.CylinderGeometry(0.22, 0.22, 0.06, 20), '#c8b080', [0, 0.46, 0], [Math.PI / 2 - 0.12, 0, 0]);
        H.put(g, new THREE.CircleGeometry(0.21, 20), new THREE.MeshStandardMaterial({ map: face, roughness: 0.9 }), [0, 0.465, 0.035], [-0.12, 0, 0], false);
        for (let i = 0; i < 3; i++) H.box(g, 0.012, 0.012, 0.2, '#6a4a2e', [rnd(-0.1, 0.1), 0.46 + rnd(-0.1, 0.1), 0.1], 0.002, [rnd(-0.2, 0.2), rnd(-0.2, 0.2), 0]);
      } else if (p.type === 'rack') {
        const g = group(tx, ty);
        for (const s of [-0.3, 0.3]) H.box(g, 0.04, 0.6, 0.04, PAL.timber, [s, 0.3, 0], 0.01);
        H.box(g, 0.68, 0.04, 0.04, PAL.timber, [0, 0.52, 0], 0.01); H.box(g, 0.68, 0.04, 0.12, PAL.timber, [0, 0.08, 0.06], 0.01);
        for (let i = 0; i < 4; i++) { const x = -0.22 + i * 0.15; H.box(g, 0.025, 0.72, 0.025, i % 2 ? '#8a6a44' : PAL.timber, [x, 0.36, 0.05], 0.005, [-0.12, 0, 0]); H.put(g, new THREE.ConeGeometry(0.03, i % 2 ? 0.1 : 0.06, 6), '#b8c0c8', [x, 0.74, 0.0]); }
      } else if (p.type === 'anvil') {
        const g = group(tx, ty, 0.3);
        H.put(g, new THREE.CylinderGeometry(0.15, 0.17, 0.24, 12), '#5a3e28', [0, 0.12, 0]);
        H.box(g, 0.3, 0.1, 0.13, '#34343a', [0, 0.29, 0], 0.02); H.box(g, 0.16, 0.06, 0.1, '#2a2a30', [0, 0.22, 0], 0.01);
        H.put(g, new THREE.ConeGeometry(0.05, 0.14, 8), '#34343a', [0.2, 0.3, 0], [0, 0, -Math.PI / 2]);
        // the forge: a brick hearth with glowing coals against the smithy wall
        const [fx, fy, fz] = P(...C.Wd.life.forge), fg = new THREE.Group(); fg.position.set(fx, fy, fz); C.land.add(fg);
        H.box(fg, 0.5, 0.36, 0.36, '#6a4a3a', [0, 0.18, 0], 0.03);
        const coal = new THREE.MeshStandardMaterial({ color: '#ff8a3a', emissive: '#ff5a1a', emissiveIntensity: 2.6, roughness: 0.8 });
        H.put(fg, new THREE.BoxGeometry(0.38, 0.04, 0.26), coal, [0, 0.37, 0], null, false);
        const light = new THREE.PointLight('#ff8a40', 1.2, 2.4, 1.6); light.position.set(0, 0.6, 0.2); fg.add(light);
        st.forge = { coal, light, at: [fx, fy + 0.45, fz], halo: halo([fx, fy + 0.45, fz], '#ff8a40', 1.1) };
      } else if (p.type === 'bench') {
        const g = group(tx, ty, p.rot ? Math.PI / 2 : 0);
        H.box(g, 0.6, 0.04, 0.14, '#8a6440', [0, 0.16, 0], 0.01); for (const s of [-0.24, 0.24]) H.box(g, 0.04, 0.16, 0.12, PAL.timber, [s, 0.08, 0], 0.01);
      } else if (p.type === 'sign') {
        const g = group(tx, ty);
        H.box(g, 0.05, 0.78, 0.05, PAL.timber, [0, 0.39, 0], 0.01);
        [[0.62, 0.4], [0.5, -0.5], [0.38, 2.6]].forEach(([y, a]) => { const b = new THREE.Group(); b.position.y = y; b.rotation.y = a; g.add(b); H.box(b, 0.34, 0.08, 0.025, '#a8845a', [0.17, 0, 0], 0.01); H.put(b, new THREE.ConeGeometry(0.06, 0.06, 3), '#a8845a', [0.36, 0, 0], [0, 0, -Math.PI / 2]).scale.z = 0.35; });
      } else if (p.type === 'statue') {
        // the Order's founder on a stepped plinth, a book held up in one hand
        const g = group(tx, ty), sc = '#b8b2a4', dk = '#8a8478';
        H.box(g, 0.8, 0.14, 0.8, dk, [0, 0.07, 0], 0.02); H.box(g, 0.6, 0.5, 0.6, sc, [0, 0.39, 0], 0.03); H.box(g, 0.66, 0.06, 0.66, dk, [0, 0.66, 0], 0.01);
        H.put(g, new THREE.CylinderGeometry(0.13, 0.2, 0.62, 10), sc, [0, 0.99, 0]); H.put(g, new THREE.SphereGeometry(0.1, 12, 10), sc, [0, 1.38, 0]);
        H.put(g, new THREE.ConeGeometry(0.12, 0.16, 10), sc, [0, 1.48, -0.02]);
        H.box(g, 0.05, 0.36, 0.05, sc, [0.17, 1.28, 0], 0.01, [0, 0, -0.5]); H.box(g, 0.16, 0.12, 0.04, '#7a1c26', [0.3, 1.48, 0], 0.01, [0, 0, -0.3]);
        for (let i = 0; i < 8; i++) H.put(g, new THREE.SphereGeometry(0.04, 6, 4), i % 2 ? '#e8c040' : '#f0ece0', [Math.cos(i) * 0.38, 0.16, Math.sin(i) * 0.38]);
      } else if (p.type === 'boat') {
        const g = group(tx, ty, Math.PI / 2 + Math.sin(p.y) * 0.15); g.position.y = 0.06;
        const hull = H.put(g, new THREE.SphereGeometry(0.2, 14, 8, 0, 6.283, Math.PI / 2, Math.PI / 2), p.col || '#6a4a30', [0, 0.05, 0]); hull.scale.set(2.6, 0.8, 1.1);
        H.box(g, 0.06, 0.02, 0.36, '#a8845a', [0.15, 0.05, 0], 0.005); H.box(g, 0.06, 0.02, 0.36, '#a8845a', [-0.18, 0.05, 0], 0.005);
        if (Math.sin(p.y * 3) > 0) H.box(g, 0.16, 0.08, 0.12, '#9a7046', [-0.3, 0.08, 0], 0.01);
        st.moored = (st.moored || []).concat([{ g, ph: p.y }]);
      } else if (p.type === 'shelf') {
        const g = group(tx, ty, p.a || 0), wood = '#3a2a30', r = C.K.rng(Math.round(p.x * 7 + p.y));
        H.box(g, 0.7, 0.95, 0.2, wood, [0, 0.475, 0], 0.02);
        for (let k = 0; k < 4; k++) { const y = 0.1 + k * 0.22; H.box(g, 0.64, 0.02, 0.19, '#2a1e24', [0, y, 0.01], 0.003); let x = -0.29; while (x < 0.27) { const w = 0.03 + r() * 0.035, hh = 0.12 + r() * 0.06; if (r() < 0.12) { x += w; continue; } H.box(g, w, hh, 0.13, r.pick(['#7c1a28', '#3a4a6a', '#5a4a2a', '#e8e1d3', '#2a3a2a', '#6a3a5a']), [x + w / 2, y + 0.01 + hh / 2, 0.03], 0.004, [0, 0, r() < 0.15 ? 0.25 : 0]); x += w + 0.004; } }
        if (r() < 0.6) H.box(g, 0.2, 0.08, 0.16, '#e8e1d3', [r() * 0.3 - 0.15, 0.04, 0.22], 0.01, [0, r(), 0]);
      } else if (p.type === 'lectern') {
        const g = group(tx, ty);
        H.box(g, 0.08, 0.5, 0.08, '#3a2a30', [0, 0.25, 0], 0.01); H.box(g, 0.26, 0.03, 0.2, '#3a2a30', [0, 0.02, 0], 0.01);
        H.box(g, 0.34, 0.04, 0.26, '#4a3438', [0, 0.53, 0.02], 0.01, [0.45, 0, 0]);
        const pg = new THREE.MeshStandardMaterial({ color: '#f0e8d8', emissive: '#ff8a9a', emissiveIntensity: 0.6, roughness: 0.9 });
        H.put(g, new THREE.BoxGeometry(0.3, 0.012, 0.2), pg, [0, 0.56, 0.03], [0.45, 0, 0]);
        st.glows = (st.glows || []).concat([pg]);
      } else if (p.type === 'bookpile') {
        const g = group(tx, ty, p.x), r = C.K.rng(Math.round(p.x * 13 + p.y));
        let y = 0; for (let i = 0; i < 5; i++) { const hh = 0.04 + r() * 0.03; H.box(g, 0.2 + r() * 0.08, hh, 0.15 + r() * 0.05, r.pick(['#7c1a28', '#3a4a6a', '#5a4a2a', '#2a3a2a', '#6a3a5a']), [r() * 0.04, y + hh / 2, r() * 0.04], 0.005, [0, r() * 1.2, 0]); y += hh; }
        for (let i = 0; i < 3; i++) H.box(g, 0.18, 0.04, 0.14, '#4a3a2a', [0.22 + i * 0.04, 0.02 + i * 0.04, -0.12], 0.005, [0, 0.6 + i * 0.3, 0]);
        H.box(g, 0.14, 0.004, 0.1, '#e8e1d3', [-0.22, 0.004, 0.14], 0.001, [0, 0.7, 0]);
      } else if (p.type === 'candles') {
        const g = group(tx, ty), fl = new THREE.MeshStandardMaterial({ color: '#ffd890', emissive: '#ffb050', emissiveIntensity: 3 });
        for (let i = 0; i < 4; i++) { const a = i * 1.9, d = i ? 0.09 : 0, hh = 0.08 + (i % 3) * 0.05; H.put(g, new THREE.CylinderGeometry(0.02, 0.022, hh, 8), '#e8e0d0', [Math.cos(a) * d, hh / 2, Math.sin(a) * d]); H.put(g, new THREE.SphereGeometry(0.014, 6, 4), fl, [Math.cos(a) * d, hh + 0.018, Math.sin(a) * d], null, false).scale.y = 1.6; }
        const light = new THREE.PointLight('#ffb060', 0.8, 1.8, 1.6); light.position.set(0, 0.3, 0); g.add(light);
        st.candles = (st.candles || []).concat([{ light, fl, ph: p.x }]);
      } else if (p.type === 'slag') {
        const g = group(tx, ty), r = C.K.rng(Math.round(p.x + p.y * 3));
        for (let i = 0; i < 6; i++) { const a = r() * 6.28, d = r() * 0.35; H.put(g, new THREE.IcosahedronGeometry(0.22 + r() * 0.15, 0), r.pick(['#2a2626', '#3a3432', '#1e1c1c']), [Math.cos(a) * d, 0.08 + r() * 0.1, Math.sin(a) * d]).scale.y = 0.6; }
        const hot = new THREE.MeshStandardMaterial({ color: '#ff7a2a', emissive: '#ff4a10', emissiveIntensity: 2.2 });
        for (let i = 0; i < 5; i++) H.put(g, new THREE.SphereGeometry(0.035, 6, 4), hot, [r() * 0.5 - 0.25, 0.2 + r() * 0.12, r() * 0.4 - 0.1], null, false);
        st.slag = (st.slag || []).concat([hot]);
      } else if (p.type === 'jetty') {
        const g = group(tx, ty), wy = 0.066 - g.position.y;
        for (let i = 0; i < 6; i++) H.box(g, 0.12, 0.03, 0.5, i % 2 ? '#9a7a50' : '#8a6a44', [i * 0.13, wy + 0.1, 0], 0.005);
        for (const x of [0, 0.65]) for (const z of [-0.22, 0.22]) H.put(g, new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8), PAL.timber, [x, wy, z]);
        const boat = new THREE.Group(); boat.position.set(0.5, wy, 0.5); boat.rotation.y = 0.2; g.add(boat);
        const hull = H.put(boat, new THREE.SphereGeometry(0.2, 14, 8, 0, 6.283, Math.PI / 2, Math.PI / 2), '#7a5032', [0, 0.06, 0]); hull.scale.set(2.2, 0.8, 1);
        H.box(boat, 0.06, 0.02, 0.32, '#a8845a', [0, 0.06, 0], 0.005); st.boat = boat;
      }
    });
  }

  // ------------------------------------------------------------------ ground cover
  // swaying: a vertex nudge by height (instance position phases it), added on top of the pixel shader
  function sway(mat, amt) {
    AB.Sprites.pixelize(C.THREE, new C.THREE.Mesh(new C.THREE.BufferGeometry(), mat));
    const prev = mat.onBeforeCompile, uT = st.uT;
    mat.onBeforeCompile = (sh) => {
      prev(sh); sh.uniforms.uTime = uT;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec2 ip = vec2(0.0);
          #ifdef USE_INSTANCING
            ip = instanceMatrix[3].xz;
          #endif
          float ph = uTime * 1.7 + ip.x * 0.8 + ip.y * 0.5;
          float gust = 0.6 + 0.4 * sin(uTime * 0.37 + ip.x * 0.12);
          float k = max(position.y, 0.0);
          transformed.x += k * ${amt.toFixed(2)} * gust * (sin(ph) + 0.35 * sin(ph * 2.3));
          transformed.z += k * ${(amt * 0.45).toFixed(2)} * gust * cos(ph * 0.8); }`);
    };
    mat.customProgramCacheKey = () => 'ab-sway' + amt;
    return mat;
  }
  // a tuft: thin triangular blades fanned round the centre, dark at the root, light at the tip, normals up
  function tuftGeo(THREE, n, h, w, spread, seed) {
    const r = C.K.rng(seed), pos = [], col = [], nor = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283 + r() * 0.8, d = r() * spread, x = Math.cos(a) * d, z = Math.sin(a) * d, hh = h * (0.6 + r() * 0.5), lean = 0.25 + r() * 0.4;
      const ox = Math.cos(a + 1.57) * w, oz = Math.sin(a + 1.57) * w, tx = x + Math.cos(a) * hh * lean, tz = z + Math.sin(a) * hh * lean;
      pos.push(x - ox, 0, z - oz, x + ox, 0, z + oz, tx, hh, tz);
      col.push(0.55, 0.55, 0.55, 0.62, 0.62, 0.62, 1.1, 1.1, 1.05);
      nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return g;
  }
  function inst(geo, mat, list, shadow) {
    const { THREE, K } = C, m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)), c = new THREE.Color();
    list.forEach((it, i) => { K.place(m, i, it.p, it.r, it.s); if (it.c) m.setColorAt(i, c.set(it.c)); });
    m.count = list.length; m.castShadow = !!shadow; m.receiveShadow = true; m.frustumCulled = false; C.land.add(m); return m;
  }
  function cover() {
    const { THREE, K } = C, Wd = C.Wd, T = C.T, r = K.rng(909);
    const tile = (x, y) => Wd.tileAt(x, y);
    const at = (fx, fy, lift) => { const [x, y, z] = P(fx, fy); return [x, y + (lift || 0), z]; };
    const CV = Object.assign({ grass: ['#6f8a48', '#86a050', '#5d7840', '#9aa85a', '#7a8a4a', '#a8a05a'], forest: ['#4f6a3a', '#5a7040', '#6a6a3a'], grassN: 2, pebbles: 0.55, pebbleCols: ['#8a8a84', '#9a968c', '#6e6c66', '#7a7870'], moss: 0.25,
      flowers: ['#9a5aa8', '#e8c040', '#f0ece0', '#7a8ad8', '#e07a5a'], flowerN: 46, heather: 0.05, bracken: ['#9a6a30', '#b07a34', '#8a5a2a', '#4f7a3a', '#5f8a42'], litter: null, litterRate: 0 }, Wd.life.cover || {});
    const GR = CV.grass || [], FG = CV.forest || GR;
    const grass = [], barley = [], reeds = [], pebbles = [], heather = [], fronds = [], heads = [], stems = [], leaves = [], bush = [];
    const nearPath = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const t = tile(x + dx, y + dy); if (t === 1 || t === 3) return true; } return false; };
    for (let y = 0; y < Wd.H; y++) for (let x = 0; x < Wd.W; x++) {
      const t = tile(x, y); if (busy(x, y) || Wd.rampAt(x, y) && t === 1) continue;
      if (CV.litter && (t === 6 || t === 1) && r() < CV.litterRate) { const k = 1 + Math.floor(r() * 2); for (let i = 0; i < k; i++) leaves.push({ p: at(x + r(), y + r(), 0.008), r: [-Math.PI / 2, 0, r() * 6.28], s: rnd(1.6, 2.4), c: r() < 0.9 ? r.pick(CV.litter.slice(0, -1)) : CV.litter[CV.litter.length - 1] }); }
      if ((t === 0 || t === 5) && GR.length) {
        const n = t === 0 ? (nearPath(x, y) ? CV.grassN + 1 : CV.grassN) : 1;
        for (let i = 0; i < n; i++) { const fx = x + r(), fy = y + r(); grass.push({ p: at(fx, fy), r: [0, r() * 6.28, 0], s: [0.8 + r() * 0.7, 0.6 + r() * 0.9, 0.8 + r() * 0.7], c: t === 0 ? r.pick(GR) : r.pick(FG) }); }
        if (t === 0 && r() < CV.heather) { const cx = x + r(), cy = y + r(); for (let i = 0; i < 4; i++) heather.push({ p: at(cx + rnd(-0.4, 0.4), cy + rnd(-0.3, 0.3)), r: [0, r() * 3, 0], s: [rnd(0.07, 0.12), rnd(0.04, 0.06), rnd(0.07, 0.12)], c: r.pick(['#8a4a7a', '#9a5a8a', '#6a4a5a', '#7a5a3a']) }); }
        // bracken in the woods and along the wood's edge, rust and green
        if (CV.bracken && ((t === 5 && r() < 0.18) || (t === 0 && r() < 0.015))) { const cx = x + r(), cy = y + r(), col = r.pick(CV.bracken), k = 5 + Math.floor(r() * 3), s = rnd(0.8, 1.3); for (let i = 0; i < k; i++) fronds.push({ p: at(cx, cy, 0.01), r: [-rnd(0.35, 0.7), i / k * 6.28 + r() * 0.4, 0], s: s, c: col }); }
      } else if (t === 4) {
        for (let i = 0; i < 5; i++) barley.push({ p: at(x + r(), y + (i + r() * 0.6) / 5), r: [0, r() * 6.28, 0], s: [1, 0.85 + r() * 0.35, 1], c: r.pick(['#d8b85a', '#c8a448', '#e0c470', '#b8983a']) });
      } else if (t === 7) {
        if (r() < 0.65) { const cx = x + r(), cy = y + r(); reeds.push({ p: at(cx, cy), r: [0, r() * 6.28, 0], s: [1, 0.8 + r() * 0.6, 1], c: r.pick(['#7a8a4a', '#8a9a52', '#a89a5a', '#6a7a40']) }); }
        if (r() < 0.4) pebbles.push({ p: at(x + r(), y + r(), 0.01), r: [r() * 3, r() * 3, 0], s: [rnd(0.05, 0.09), rnd(0.03, 0.05), rnd(0.05, 0.08)], c: r.pick(['#8a8a84', '#9a968c', '#6e6c66']) });
      } else if (t === 6 || t === 8) {
        if (r() < CV.pebbles * (t === 8 ? 0.3 : 1)) pebbles.push({ p: at(x + r(), y + r(), 0.01), r: [r() * 3, r() * 3, 0], s: [rnd(0.04, 0.1), rnd(0.03, 0.06), rnd(0.04, 0.09)], c: r.pick(CV.pebbleCols) });
        if (GR.length && r() < CV.moss) grass.push({ p: at(x + r(), y + r()), r: [0, r() * 6.28, 0], s: [0.7, 0.5, 0.7], c: r.pick(GR) });
      } else if (t === 1) {
        // verge stones and the odd tuft where the road meets the grass
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (tile(x + dx, y + dy) === 0 && r() < 0.35) { const fx = x + 0.5 + dx * 0.45, fy = y + 0.5 + dy * 0.45 + rnd(-0.4, 0.4) * Math.abs(dx); pebbles.push({ p: at(fx, fy, 0.01), r: [r() * 3, r() * 3, 0], s: [rnd(0.04, 0.08), rnd(0.03, 0.05), rnd(0.04, 0.07)], c: r.pick(['#9a968c', '#a8a49a', '#7a7870']) }); }
        if (r() < 0.08) grass.push({ p: at(x + r(), y + r()), r: [0, r() * 6.28, 0], s: [0.6, 0.45, 0.6], c: '#7a8a4a' });
      }
    }
    // flower patches in the open grass
    const FL = CV.flowers || [];
    for (let n = 0, tries = 0; FL.length && n < CV.flowerN && tries < 3000; tries++) {
      const cx = rnd(1, Wd.W - 1), cy = rnd(1, Wd.H - 1); if (tile(Math.floor(cx), Math.floor(cy)) !== 0 || busy(cx, cy)) continue; n++;
      const c = r.pick(FL), k = 6 + Math.floor(r() * 8);
      for (let i = 0; i < k; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.6, fx = cx + Math.cos(a) * d, fy = cy + Math.sin(a) * d; if (tile(Math.floor(fx), Math.floor(fy)) !== 0) continue; const h = rnd(0.08, 0.15), p = at(fx, fy); stems.push({ p: [p[0], p[1] + h / 2, p[2]], s: [1, h / 0.08, 1] }); heads.push({ p: [p[0], p[1] + h + 0.01, p[2]], r: [r() * 3, r() * 3, 0], s: rnd(0.8, 1.2), c: r() < 0.8 ? c : '#f0ece0' }); }
    }
    // fallen leaves under the turning trees, a few blown onto the roads
    Wd.trees.forEach(tr => {
      if (!tr.col) return;
      for (let i = 0; i < 9; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.9, fx = tr.x / T + Math.cos(a) * d, fy = tr.y / T + Math.sin(a) * d * 0.8; const t = tile(Math.floor(fx), Math.floor(fy)); if (t === 2 || t === 10 || busy(fx, fy) && t !== 1) continue; leaves.push({ p: at(fx, fy, 0.008), r: [-Math.PI / 2, 0, r() * 6.28], s: rnd(0.8, 1.3), c: r() < 0.85 ? tr.col : r.pick(['#d89a34', '#a8452c']) }); }
    });
    // shrubs hugging walls and houses
    Wd.props.filter(p => p.type === 'dyke' || p.type === 'wall').forEach(p => { if (r() > 0.35) return; const fx = p.x / T + rnd(-0.6, 0.6), fy = p.y / T + 0.4 + r() * 0.3; if (tile(Math.floor(fx), Math.floor(fy)) !== 0) return; const col = r.pick(['#4a6a34', '#3e5a2e', '#8a4a2a', '#5a7a3a']); for (let i = 0; i < 3; i++) bush.push({ p: at(fx + rnd(-0.18, 0.18), fy + rnd(-0.08, 0.08), 0.06), r: [r(), r(), 0], s: rnd(0.09, 0.14), c: col }); });

    const swayMat = (amt) => sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 }), amt);
    // nature models (Stylized Nature MegaKit, Ultimate Nature Pack, Kenney Nature Kit; CC0): grass clumps, flower
    // patches, ferns, pebbles and wall shrubs. Each keeps the zone's colour as a per-instance tint.
    const M = AB.M3, N = 'models/nature/', swayed = (amt) => (m) => { m.side = THREE.DoubleSide; return sway(m, amt); };
    const clumps = grass.filter((g, i) => i % 2 === 0).map(g => ({ p: g.p, r: g.r, s: [g.s[0] * 1.25, g.s[1] * 1.1, g.s[2] * 1.25], c: g.c }));
    M.instances(C.land, N + 'qn_Grass_Common_Short.glb', clumps, { h: 0.17, tint: /Grass/, lift: 1.9, shadow: false, mat: swayed(0.22) });
    inst(tuftGeo(THREE, 9, 0.3, 0.008, 0.08, 2), swayMat(0.3), barley);
    // barley ears: a second pass of the same field with fat seed heads on top
    inst(tuftGeo(THREE, 3, 0.34, 0.02, 0.06, 3), swayMat(0.3), barley.map(b => ({ p: b.p, r: [0, b.r[1] + 1, 0], s: b.s, c: '#e8cc78' })));
    inst(tuftGeo(THREE, 6, 0.42, 0.01, 0.06, 4), swayMat(0.25), reeds);
    const peb = [[], [], []]; pebbles.forEach((q, i) => peb[i % 3].push({ p: q.p, r: [0, q.r[1], 0], s: [q.s[0], q.s[1] * 1.6, q.s[2]], c: q.c }));
    peb.forEach((l, i) => M.instances(C.land, N + 'qn_Pebble_Round_' + (i + 1) + '.glb', l, { w: 2, tint: /Rock/, lift: 2.2 }));
    inst(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ roughness: 1 }), heather);
    // bracken: one fern per cluster of fronds, tinted rust or green
    const ferns = fronds.filter((f, i) => i % 6 === 0).map(f => ({ p: f.p, r: [0, f.r[1], 0], s: f.s, c: f.c }));
    M.instances(C.land, N + 'qn_Fern_1.glb', ferns, { h: 0.3, tint: /Leaves/, lift: 1.6, mat: swayed(0.12) });
    // flowers: a few tinted Kenney flowers per patch head group
    const fl = [[], [], []]; heads.forEach((hd, i) => { if (i % 2) return; fl[i % 3].push({ p: [hd.p[0], hd.p[1] - stems[i].s[1] * 0.08 - 0.01, hd.p[2]], r: [0, hd.r[1] * 2, 0], s: 0.85 + hd.s * 0.3, c: hd.c }); });
    ['A', 'B', 'C'].forEach((v, i) => M.instances(C.land, N + 'kn_flower_red' + v + '.glb', fl[i], { h: 0.16, tint: /^color/, recolor: { grass: '#5f8a42' }, shadow: false }));
    inst(new THREE.PlaneGeometry(0.05, 0.034), new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }), leaves);
    // shrubs: one Ultimate Nature bush per cluster of three
    const sh = [[], []]; bush.forEach((b, i) => { if (i % 3) return; sh[(i / 3) % 2].push({ p: [b.p[0], b.p[1] - 0.06, b.p[2]], r: [0, b.r[0] * 6, 0], s: b.s / 0.115, c: b.c }); });
    sh.forEach((l, i) => M.instances(C.land, N + 'un_Bush_' + (i + 1) + '.glb', l, { h: 0.28, tint: /Green/, lift: 1.5 }));
  }

  // ------------------------------------------------------------------ life
  function person(spec) {
    const { THREE } = C, g = new THREE.Group(); C.land.add(g);
    const a = { spec, g, x: 0, y: 0, i: 0, wait: rnd(0, 2), act: 0, pose: null, atk: 0, held: null, ph: rnd(0, 6), blocked: false };
    const start = spec.at || (spec.path && spec.path[0]) || [spec.rect[0], spec.rect[1]];
    a.x = start[0]; a.y = start[1];
    if (spec.act === 'chop') a.held = 'axe';
    if (spec.act === 'hoe') { a.held = 'axe'; a.dir = 1; a.row = spec.rect[1]; }
    if (spec.act === 'smith') a.held = 'iron';
    if (spec.act === 'spar' || spec.act === 'spar2') a.held = spec.act === 'spar' ? 'iron' : 'wood';
    C.spriteOf(g, 'person', LOOKS[spec.look] || LOOKS.refugee, SCALE[spec.look] || 0.96, () => {
      const o = { held: a.held };
      if (a.pose) { o.pose = a.pose; if (a.pose === 'atk') o.atk = a.atk; }
      return o;
    });
    place(a); face(a, spec.to);
    return a;
  }
  function place(a) { const [x, y, z] = P(a.x, a.y); a.g.position.set(x, y, z); }
  function face(a, to) { if (!to) return; a.g.rotation.y = Math.PI / 2 - Math.atan2(to[1] - a.y, to[0] - a.x); }
  function faceK(a, kx, kz) { const p = a.g.position; a.g.rotation.y = Math.PI / 2 - Math.atan2(kz - p.z, kx - p.x); }

  // a soft additive glow sprite around fires (Kenney Particle Pack, CC0); one shared texture, loaded once
  let haloTex = null;
  function halo(at, color, size) {
    const { THREE } = C;
    if (!haloTex) haloTex = new THREE.TextureLoader().load('fx/glow.png');
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.3 }));
    s.position.set(at[0], at[1], at[2]); s.scale.setScalar(size); s.renderOrder = 5; C.land.add(s); return s;
  }
  function life() {
    const { THREE, H, K } = C, L = C.Wd.life;
    st.people = (L.people || []).map(person);
    // sparks, chips and embers share one particle pool
    const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), 80);
    for (let i = 0; i < 80; i++) { K.place(pm, i, [0, -9, 0], null, 1e-4); pm.setColorAt(i, new THREE.Color('#ffffff')); } pm.frustumCulled = false; C.land.add(pm);
    st.parts = { m: pm, p: [], c: new THREE.Color() };
    st.smoke = H.puffs(C.land, 24); for (let i = 0; i < 24; i++) K.place(st.smoke.mesh, i, [0, -9, 0], null, 1e-4);
    // sheep: woolly bodies of overlapping balls, a dark face, little legs; they graze and bunch away from Kayden
    if (L.sheep) {
      const [x0, y0, x1, y1] = L.sheep.rect;
      for (let i = 0; i < L.sheep.n; i++) {
        const g = new THREE.Group(); C.land.add(g); const wool = i === 3 ? '#4a423c' : i % 3 === 2 ? '#d8cfb8' : '#ece6d6';
        for (const [x, y, z, s] of [[0, 0.13, 0, 0.1], [0.07, 0.14, 0.02, 0.08], [-0.07, 0.13, -0.02, 0.085], [0.02, 0.17, -0.03, 0.08], [-0.03, 0.16, 0.04, 0.075]]) H.put(g, new THREE.IcosahedronGeometry(s, 1), wool, [x, y, z]);
        const head = new THREE.Group(); head.position.set(0.14, 0.16, 0); g.add(head);
        H.put(head, new THREE.SphereGeometry(0.045, 10, 8), '#2e2a28', [0.02, 0, 0]).scale.set(1.3, 1, 0.9);
        for (const s of [-1, 1]) H.box(head, 0.02, 0.012, 0.05, '#2e2a28', [-0.01, 0.025, s * 0.04], 0.003);
        const legs = []; for (const lx of [-0.06, 0.06]) for (const lz of [-0.04, 0.04]) legs.push(H.box(g, 0.02, 0.08, 0.02, '#2e2a28', [lx, 0.04, lz], 0.004));
        g.scale.setScalar(1.6);
        const hx = rnd(x0, x1), hy = rnd(y0, y1);
        st.sheep.push({ g, head, legs, x: hx, y: hy, tx: hx, ty: hy, hd: rnd(0, 6), wait: rnd(0, 3), graze: 0, run: 0, rect: L.sheep.rect });
      }
    }
    // hens round the croft door
    if (L.hens) for (let i = 0; i < L.hens.n; i++) {
      const g = new THREE.Group(); C.land.add(g); const bc = i % 2 ? '#b07a4a' : '#f3efe4';
      H.put(g, new THREE.SphereGeometry(1, 12, 10), bc, [0, 0.07, 0]).scale.set(0.075, 0.06, 0.055);
      H.put(g, new THREE.ConeGeometry(0.035, 0.07, 6), bc, [-0.07, 0.1, 0], [0, 0, 1.0]);
      const head = new THREE.Group(); head.position.set(0.055, 0.12, 0); g.add(head);
      H.put(head, new THREE.SphereGeometry(0.03, 10, 8), bc, [0, 0, 0]); H.put(head, new THREE.BoxGeometry(0.03, 0.022, 0.008), '#d8323c', [0, 0.03, 0]);
      H.put(head, new THREE.ConeGeometry(0.01, 0.025, 5), '#f0b030', [0.032, -0.004, 0], [0, 0, -Math.PI / 2]);
      g.scale.setScalar(2.0);
      const hx = L.hens.at[0] + rnd(-0.8, 0.8), hy = L.hens.at[1] + rnd(-0.6, 0.6);
      st.hens.push({ g, head, x: hx, y: hy, hx, hy, tx: hx, ty: hy, hd: rnd(0, 6), wait: rnd(0, 2), peck: 0, run: 0 });
    }
    // crows: little black birds in loose groups; they hop and peck, and lift off and circle when Kayden comes near
    (L.crows || []).forEach(([cx, cy], gi) => {
      const B = L.birds || {}, book = B.kind === 'book';
      for (let i = 0; i < 3; i++) {
        const g = new THREE.Group(); C.land.add(g); let wings;
        if (book) {
          // a loose book: a block of pages with two covers that beat like wings
          H.box(g, 0.1, 0.03, 0.12, '#efe8d8', [0, 0.03, 0], 0.005);
          const cov = ['#7c1a28', '#3a4a6a', '#5a4a2a', '#6a3a5a'][(gi + i) % 4];
          wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(0, 0.03, s * 0.005); g.add(w); H.box(w, 0.11, 0.01, 0.07, cov, [0, 0, s * 0.035], 0.003); return { w, s }; });
          g.scale.setScalar(1.6);
        } else {
          const col = B.col || '#2c2a34', hc = B.head || col;
          H.put(g, new THREE.SphereGeometry(1, 10, 8), col, [0, 0.05, 0]).scale.set(0.07, 0.04, 0.04);
          H.put(g, new THREE.SphereGeometry(0.028, 8, 6), hc, [0.06, 0.08, 0]);
          H.put(g, new THREE.ConeGeometry(0.01, 0.035, 4), '#3a3436', [0.095, 0.077, 0], [0, 0, -Math.PI / 2]);
          H.box(g, 0.06, 0.008, 0.03, col, [-0.08, 0.06, 0], 0.003);
          wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(0, 0.07, s * 0.02); g.add(w); H.box(w, 0.06, 0.008, 0.11, col, [0, 0, s * 0.055], 0.003); return { w, s }; });
          g.scale.setScalar(1.7);
        }
        const hx = cx + rnd(-0.6, 0.6), hy = cy + rnd(-0.5, 0.5);
        st.crows.push({ g, wings, hx, hy, x: hx, y: hy, hd: rnd(0, 6), wait: rnd(0, 2), hop: 0, fly: 0, ang: rnd(0, 6), alt: 0, gi, flyT: 0 });
      }
    });
    // falling leaves and drifting motes round the camera
    const dot = C.K.canvasTex(4, 4, (c2) => { c2.fillStyle = '#ffffff'; c2.fillRect(0, 1, 4, 2); c2.fillRect(1, 0, 2, 4); });
    dot.magFilter = THREE.NearestFilter; dot.minFilter = THREE.NearestFilter;
    st.leaves = []; st.motes = [];
    const LC = L.leaves || ['#c8642a', '#d89a34'];
    for (let i = 0; i < (L.leafN || 30); i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: LC[i % LC.length], transparent: true, depthWrite: false })); s.scale.setScalar(0.05); s.visible = false; C.land.add(s); st.leaves.push({ s, age: 99, x: 0, y: -9, z: 0, vx: 0, vy: 0, ph: rnd(0, 6) }); }
    for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: L.motes || '#fff4d0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.scale.setScalar(0.03); C.land.add(s); st.motes.push({ s, ox: rnd(-5, 5), oz: rnd(-3.5, 3), oy: rnd(0.2, 1.2), ph: rnd(0, 6), sp: rnd(0.3, 0.9) }); }
    // a gondola poled up and down the canal
    st.boats = (L.boats || []).map((b, i) => {
      const g = new THREE.Group(); C.land.add(g);
      const hull = H.put(g, new THREE.SphereGeometry(0.2, 16, 8, 0, 6.283, Math.PI / 2, Math.PI / 2), '#1e1c22', [0, 0.05, 0]); hull.scale.set(3.6, 0.8, 1.0);
      H.box(g, 0.5, 0.02, 0.26, '#7a1c26', [0.05, 0.06, 0], 0.01); H.put(g, new THREE.ConeGeometry(0.04, 0.2, 6), '#c8a038', [0.74, 0.13, 0], [0, 0, -1.2]);
      const man = new THREE.Group(); C.land.add(man);
      const bt = { g, man, y: b.y0 + (b.y1 - b.y0) * 0.3, dir: 1, b, pole: 0 };
      C.spriteOf(man, 'person', LOOKS.gondolier, 0.9, () => ({ held: 'wood', pose: (bt.pole % 1) < 0.45 ? 'atk' : 'idle', atk: (bt.pole % 1) < 0.2 ? 0 : 0.5 }));
      return bt;
    });
  }

  function burst(at, n, col, spd, up, life, size) {
    const P2 = st.parts.p;
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), v = rnd(0.3, 1) * spd; P2.push({ x: at[0], y: at[1], z: at[2], vx: Math.cos(a) * v, vy: rnd(0.5, 1) * up, vz: Math.sin(a) * v, t: 0, life: life * rnd(0.6, 1.2), col, size }); }
    if (P2.length > 80) P2.splice(0, P2.length - 80);
  }
  const near = (x, z, fx, fz) => Math.max(0, 1 - Math.hypot(x - fx, z - fz) / 5);
  const sfx = (name, v) => { if (v > 0.02 && AB.Audio) AB.Audio.sfx(name, v); };

  // ------------------------------------------------------------------ tick
  D.tick = function (t, dt, fx, fz, kx, kz, dusk) {
    if (!st || !C) return;
    dt = Math.min(dt, 0.05);
    const { K } = C, U = C.A.U, T = C.T, toT = (x, z) => [(x + C.A.MW / 2) / U, (z + C.A.MD / 2) / U];
    st.uT.value = t;
    const kd = (x, z) => kx == null ? 99 : Math.hypot(x - kx, z - kz);
    // banners and the camp washing flap in the wind
    st.flags.forEach((f, i) => { f.rotation.y = Math.sin(t * 2.2 + i * 1.3) * 0.35 + Math.sin(t * 5.1 + i) * 0.08; });
    st.wash.forEach(w => { w.m.rotation.x = Math.sin(t * 2.1 + w.ph) * 0.22 + Math.sin(t * 5.3 + w.ph * 2) * 0.06 + 0.12; });
    if (st.boat) { st.boat.rotation.z = Math.sin(t * 1.3) * 0.05; st.boat.position.y += (Math.sin(t * 1.1) * 0.004 - (st.boat.userData.b || 0)); st.boat.userData.b = Math.sin(t * 1.1) * 0.004; }
    (st.moored || []).forEach(m => { m.g.rotation.z = Math.sin(t * 1.2 + m.ph) * 0.04; m.g.position.y = 0.06 + Math.sin(t * 1.5 + m.ph) * 0.006; });
    (st.candles || []).forEach(c => { const k = 1 + Math.sin(t * 11 + c.ph) * 0.12 + Math.sin(t * 23 + c.ph * 2) * 0.06; c.light.intensity = 0.7 * k; c.fl.emissiveIntensity = 3 * k; });
    (st.glows || []).forEach((g, i) => { g.emissiveIntensity = 0.5 + 0.35 * Math.sin(t * 1.6 + i); });
    (st.slag || []).forEach((m, i) => { m.emissiveIntensity = 1.8 + 0.8 * Math.sin(t * 2.3 + i * 1.7); });
    // the gondola: up and down the canal, turning at the ends; the gondolier leans on the pole
    st.boats.forEach(bt => {
      const RX = AB.World.riverX, { y0, y1, speed } = bt.b;
      bt.y += bt.dir * speed * dt; if (bt.y > y1) { bt.y = y1; bt.dir = -1; } if (bt.y < y0) { bt.y = y0; bt.dir = 1; }
      bt.pole += dt * 0.6;
      const x = RX(bt.y) + 0.35 * bt.dir, [px, , pz] = P(x, bt.y);
      bt.g.position.set(px, 0.04 + Math.sin(t * 1.4) * 0.006, pz); bt.g.rotation.y = bt.dir > 0 ? -Math.PI / 2 : Math.PI / 2; bt.g.rotation.z = Math.sin(t * 1.1) * 0.02;
      bt.man.position.set(px, 0.09, pz - 0.45 * bt.dir); bt.man.rotation.y = bt.dir > 0 ? 0 : Math.PI;
    });
    // embers lifting out of the canyon
    if (C.Wd.life.embers) for (let k = 0; k < 3; k++) if (Math.random() < dt * 14) {
      const ex = fx + rnd(-7, 7), ez = fz + rnd(-5, 4), [ttx, tty] = toT(ex, ez);
      if (C.Wd.tileAt(Math.floor(ttx), Math.floor(tty)) === 10) { st.parts.p.push({ x: ex, y: 0.05, z: ez, vx: rnd(-0.1, 0.1) + 0.12, vy: rnd(0.3, 0.6), vz: rnd(-0.1, 0.1), t: 0, life: rnd(1.8, 3.2), col: Math.random() < 0.5 ? '#ff8a3a' : '#ffc060', size: 0.022, g: -0.1 }); if (st.parts.p.length > 80) st.parts.p.shift(); }
    }
    // fires, forge, smoke
    let sn = 0;
    st.fires.forEach((F, i) => {
      const fl = 1 + Math.sin(t * 17 + i) * 0.12 + Math.sin(t * 7.3) * 0.08; F.f.f1.scale.set(1, fl, 1); F.f.f2.scale.set(1, 2 - fl, 1); F.f.light.intensity = 2.0 * fl; if (F.halo) F.halo.material.opacity = (0.22 + 0.3 * (dusk || 0)) * fl;
      for (let j = 0; j < 6 && sn < 24; j++, sn++) st.smoke.set(sn, [F.at[0], F.at[1] + 0.5, F.at[2]], (t * 0.3 + j / 6) % 1, { size: 0.08, rise: 1.6, drift: 0.5 });
      if (Math.random() < dt * 6) burst([F.at[0], F.at[1] + 0.3, F.at[2]], 1, Math.random() < 0.5 ? '#ffb050' : '#ffe08a', 0.12, 1.3, 1.3, 0.018);
    });
    // embers rising off the main camp fire too
    const cf = C.Wd.campfire;
    if (cf && !st.cfHalo) { const at = P(cf.x / C.T, cf.y / C.T); st.cfHalo = halo([at[0], at[1] + 0.35, at[2]], '#ffa050', 1.7); }
    if (st.cfHalo) st.cfHalo.material.opacity = (0.22 + 0.3 * (dusk || 0)) * (1 + Math.sin(t * 15) * 0.1 + Math.sin(t * 6.1) * 0.08);
    if (cf && st.parts && Math.random() < dt * 5) { const at = P(cf.x / C.T, cf.y / C.T); burst([at[0], at[1] + 0.3, at[2]], 1, Math.random() < 0.5 ? '#ffb050' : '#ffe08a', 0.12, 1.3, 1.3, 0.018); }
    if (st.forge) {
      const k = 1 + Math.sin(t * 6) * 0.15 + Math.sin(t * 13.7) * 0.08; st.forge.coal.emissiveIntensity = 2.4 * k; st.forge.light.intensity = (1.0 + 1.4 * dusk) * k; if (st.forge.halo) st.forge.halo.material.opacity = (0.18 + 0.3 * (dusk || 0)) * k;
      for (let j = 0; j < 4 && sn < 24; j++, sn++) st.smoke.set(sn, st.forge.at, (t * 0.4 + j / 4) % 1, { size: 0.06, rise: 1.1, drift: 0.3 });
    }
    for (; sn < 24; sn++) K.place(st.smoke.mesh, sn, [0, -9, 0], null, 1e-4);
    st.smoke.mesh.instanceMatrix.needsUpdate = true;

    // people
    st.people.forEach(a => {
      const s = a.spec, p = a.g.position, far = Math.hypot(p.x - fx, p.z - fz) > 11;
      a.blocked = kd(p.x, p.z) < 0.5;
      if (s.act === 'walk') {
        if (a.blocked) { a.pose = null; faceK(a, kx, kz); return; }
        if (a.wait > 0) { a.wait -= dt; a.pose = null; if (a.wait <= 0 && Math.random() < 0.3) a.g.rotation.y += rnd(-1, 1); return; }
        const tgt = s.path[(a.i + 1) % s.path.length], dx = tgt[0] - a.x, dy = tgt[1] - a.y, d = Math.hypot(dx, dy), sp = (s.speed || 1) * dt;
        if (d <= sp) { a.x = tgt[0]; a.y = tgt[1]; a.i = (a.i + 1) % s.path.length; if (Math.random() < 0.45) a.wait = (s.pause || rnd(0.8, 3)); }
        else { a.x += dx / d * sp; a.y += dy / d * sp; face(a, tgt); }
        place(a); a.pose = null;
      } else if (s.act === 'spar' || s.act === 'spar2') {
        // a two-beat drill: one swings while the other gives ground, then they swap
        const cyc = 1.6, c = ((t + (s.act === 'spar2' ? cyc / 2 : 0)) % (cyc * 2)) / cyc, mine = c < 1, k = mine ? c : c - 1;
        if (a.blocked) { a.pose = null; faceK(a, kx, kz); return; }
        face(a, s.to);
        if (mine && k > 0.3 && k < 0.7) { a.pose = 'atk'; a.atk = Math.round(K.smooth(0.3, 0.7, k) * 4) / 4; }
        else if (!mine && k > 0.45 && k < 0.7) a.pose = 'dash';
        else a.pose = null;
        const back = !mine ? Math.sin(Math.min(1, Math.max(0, (k - 0.45) / 0.4)) * Math.PI) * 0.18 : 0, ux = s.at[0] - s.to[0], uy = s.at[1] - s.to[1], ul = Math.hypot(ux, uy) || 1;
        a.x = s.at[0] + ux / ul * back; a.y = s.at[1] + uy / ul * back; place(a);
        if (mine && s.act === 'spar' && !far) { const hit = Math.floor((t - 0.55 * cyc) / cyc); if (hit !== a.hit) { a.hit = hit; sfx('shield', 0.2 * near(p.x, p.z, fx, fz)); burst([p.x + (s.to[0] - s.at[0]) * 0.25 * U, p.y + 0.45, p.z], 4, '#fff2b0', 0.6, 0.6, 0.25, 0.02); } }
      } else if (s.act === 'smith') {
        if (a.blocked) { a.pose = null; faceK(a, kx, kz); return; }
        face(a, s.to);
        const cyc = 0.95, c = (t % cyc) / cyc, rest = Math.floor(t / (cyc * 6)) % 3 === 2;   // every third set he stops and turns the piece
        if (rest) { a.pose = null; return; }
        a.pose = c < 0.55 ? 'atk' : null; a.atk = c < 0.35 ? 0 : c < 0.45 ? 0.5 : 1;
        const n = Math.floor(t / cyc); if (n !== a.hit && c > 0.42) { a.hit = n; const [ax, ay, az] = P(s.to[0], s.to[1]); if (!far) { burst([ax, ay + 0.36, az], 7, '#ffd070', 0.9, 1.1, 0.4, 0.022); sfx('hit', 0.12 * near(ax, az, fx, fz)); } }
      } else if (s.act === 'chop') {
        if (a.blocked) { a.pose = null; faceK(a, kx, kz); return; }
        face(a, s.to);
        const cyc = 1.4, c = (t % cyc) / cyc, pause = Math.floor(t / (cyc * 5)) % 2 === 1 && c < 0.9;
        if (pause) { a.pose = null; return; }
        a.pose = c > 0.2 && c < 0.75 ? 'atk' : null; a.atk = c < 0.45 ? 0 : c < 0.55 ? 0.5 : 1;
        const n = Math.floor(t / cyc); if (n !== a.hit && c > 0.52) { a.hit = n; const [ax, ay, az] = P(s.to[0], s.to[1]); if (!far) { burst([ax, ay + 0.22, az], 6, '#d8b080', 0.7, 1.0, 0.6, 0.026); sfx('chop', 0.14 * near(ax, az, fx, fz)); } }
      } else if (s.act === 'hoe') {
        if (a.blocked) { a.pose = null; faceK(a, kx, kz); return; }
        const [x0, y0, x1, y1] = s.rect, cyc = 1.3, c = (t % cyc) / cyc;
        if (c > 0.75) a.x += a.dir * dt * 0.6;
        a.pose = c < 0.45 ? 'atk' : null; a.atk = c < 0.3 ? 0 : c < 0.38 ? 0.5 : 1;
        if (a.x > x1 || a.x < x0) { a.dir *= -1; a.x = Math.max(x0, Math.min(x1, a.x)); a.row += 1.2; if (a.row > y1) a.row = y0; }
        a.y = a.row; place(a); face(a, [a.x + a.dir, a.y]);
      } else if (s.act === 'sit' || s.act === 'kneel') {
        if (a.blocked) { a.pose = null; faceK(a, kx, kz); return; }
        face(a, s.to); a.pose = 'crouch';
      } else if (s.act === 'stir') {
        if (a.blocked) { a.pose = null; faceK(a, kx, kz); return; }
        face(a, s.to); const c = (t * 0.7 + a.ph) % 1; a.pose = c < 0.6 ? 'cast' : null;
      } else {
        // idle: stand, glance about now and then, watch Kayden if he walks close
        if (kd(p.x, p.z) < 1.2) { faceK(a, kx, kz); a.pose = null; return; }
        a.wait -= dt; if (a.wait <= 0) { a.wait = rnd(2, 5); a.look = Math.random() < 0.5 ? rnd(-0.9, 0.9) : 0; }
        face(a, s.to); a.g.rotation.y += a.look || 0; a.pose = null;
      }
    });

    // sheep
    st.sheep.forEach(sh => {
      const [x0, y0, x1, y1] = sh.rect, p = sh.g.position, d = kd(p.x, p.z);
      if (d < 0.9 && sh.run <= 0) { const [ktx, kty] = toT(kx, kz), a = Math.atan2(sh.y - kty, sh.x - ktx) + rnd(-0.5, 0.5); sh.tx = Math.max(x0, Math.min(x1, sh.x + Math.cos(a) * 1.6)); sh.ty = Math.max(y0, Math.min(y1, sh.y + Math.sin(a) * 1.6)); sh.run = 1.2; sh.wait = 0; sh.graze = 0; }
      sh.run -= dt;
      if (sh.wait > 0) { sh.wait -= dt; if (sh.wait <= 0) { if (Math.random() < 0.6) { sh.graze = rnd(2, 5); sh.wait = sh.graze; } else { sh.tx = Math.max(x0, Math.min(x1, sh.x + rnd(-1.2, 1.2))); sh.ty = Math.max(y0, Math.min(y1, sh.y + rnd(-1, 1))); sh.graze = 0; } } }
      else {
        const dx = sh.tx - sh.x, dy = sh.ty - sh.y, dd = Math.hypot(dx, dy), sp = (sh.run > 0 ? 2.2 : 0.45) * dt;
        if (dd < 0.03) sh.wait = rnd(0.5, 3);
        else { const k = Math.min(dd, sp); sh.x += dx / dd * k; sh.y += dy / dd * k; let da = Math.atan2(dy, dx) - sh.hd; da = Math.atan2(Math.sin(da), Math.cos(da)); sh.hd += da * Math.min(1, dt * 6); }
      }
      const moving = sh.wait <= 0, [x, y, z] = P(sh.x, sh.y);
      sh.g.position.set(x, y + (moving ? Math.abs(Math.sin(t * (sh.run > 0 ? 16 : 9) + sh.hd)) * 0.02 : 0), z); sh.g.rotation.y = -sh.hd;
      const gz = sh.graze > 0 && sh.wait > 0 ? 1 : 0; sh.head.position.y = 0.16 - gz * 0.09; sh.head.rotation.z = -gz * 0.6 + (gz ? Math.sin(t * 5 + sh.hd) * 0.08 : 0);
      sh.legs.forEach((l, i) => { l.rotation.z = moving ? Math.sin(t * (sh.run > 0 ? 16 : 9) + i * Math.PI) * 0.5 : 0; });
    });
    // hens
    st.hens.forEach(h => {
      const p = h.g.position, d = kd(p.x, p.z);
      if (d < 0.7 && h.run <= 0) { const [ktx, kty] = toT(kx, kz), a = Math.atan2(h.y - kty, h.x - ktx) + rnd(-0.6, 0.6); h.tx = h.x + Math.cos(a) * 1.4; h.ty = h.y + Math.sin(a) * 1.4; h.run = 0.9; h.wait = 0; }
      h.run -= dt;
      if (h.wait > 0) { h.wait -= dt; h.peck = Math.max(0, h.peck - dt); if (h.wait <= 0) { if (Math.random() < 0.55) { h.peck = 0.6; h.wait = rnd(0.6, 1.4); } else { const a = rnd(0, 6.3), r = rnd(0.2, 0.9); h.tx = h.hx + Math.cos(a) * r; h.ty = h.hy + Math.sin(a) * r; } } }
      else { const dx = h.tx - h.x, dy = h.ty - h.y, dd = Math.hypot(dx, dy), sp = (h.run > 0 ? 2.6 : 0.5) * dt; if (dd < 0.03) h.wait = rnd(0.4, 2.5); else { const k = Math.min(dd, sp); h.x += dx / dd * k; h.y += dy / dd * k; let da = Math.atan2(dy, dx) - h.hd; da = Math.atan2(Math.sin(da), Math.cos(da)); h.hd += da * Math.min(1, dt * 10); } }
      if (Math.hypot(h.x - h.hx, h.y - h.hy) > 2.5 && h.run <= 0 && h.wait <= 0) { h.tx = h.hx; h.ty = h.hy; }
      const moving = h.wait <= 0, pk = h.peck > 0 ? Math.abs(Math.sin(h.peck * 16)) : 0, [x, y, z] = P(h.x, h.y);
      h.g.position.set(x, y + (moving ? Math.abs(Math.sin(t * (h.run > 0 ? 22 : 12) + h.hd)) * 0.02 : 0), z); h.g.rotation.set(0, -h.hd, h.run > 0 ? -0.15 : 0);
      h.head.position.set(0.055 + pk * 0.02, 0.12 - pk * 0.07, 0); h.head.rotation.z = -pk * 0.9;
    });
    // crows
    st.crows.forEach(c => {
      const [hx, hy, hz] = P(c.hx, c.hy);
      if (c.fly <= 0 && kd(c.g.position.x, c.g.position.z) < 1.3) { st.crows.forEach(o => { if (o.gi === c.gi && o.fly <= 0) { o.fly = rnd(5, 8); o.flyT = 0; o.ang = Math.atan2(o.g.position.z - hz, o.g.position.x - hx); } }); }
      if (c.fly > 0) {
        c.fly -= dt; c.flyT += dt; c.ang += dt * 1.1;
        const up = Math.min(1, c.flyT / 0.8), down = c.fly < 1.2 ? c.fly / 1.2 : 1, R = 1.2 + c.gi * 0.1;
        const x = hx + Math.cos(c.ang) * R * Math.min(up, down), z = hz + Math.sin(c.ang) * R * 0.7 * Math.min(up, down), y = hy + 1.6 * Math.min(up, down) + Math.sin(c.flyT * 3) * 0.08;
        c.g.position.set(x, y, z); c.g.rotation.set(0, -(c.ang + Math.PI / 2), 0);
        const fl = Math.sin(t * 22 + c.ang * 3) * 0.9; c.wings.forEach(w => w.w.rotation.x = -w.s * fl);
        if (c.fly <= 0) { c.x = c.hx + rnd(-0.5, 0.5); c.y = c.hy + rnd(-0.4, 0.4); }
        return;
      }
      c.wings.forEach(w => w.w.rotation.x = 0);
      if (c.wait > 0) c.wait -= dt;
      else { c.hop = 0.25; c.hd += rnd(-1.2, 1.2); c.x += Math.cos(c.hd) * 0.12; c.y += Math.sin(c.hd) * 0.1; if (Math.hypot(c.x - c.hx, c.y - c.hy) > 0.9) { c.x = c.hx; c.y = c.hy; } c.wait = rnd(0.4, 2.2); }
      c.hop = Math.max(0, c.hop - dt);
      const [x, y, z] = P(c.x, c.y), peck = c.wait > 0 && Math.sin(t * 9 + c.hx * 5) > 0.7;
      c.g.position.set(x, y + Math.sin(c.hop / 0.25 * Math.PI) * 0.05, z); c.g.rotation.set(0, -c.hd, peck ? -0.5 : 0);
    });
    // particles
    const PP = st.parts.p; for (let i = 0; i < 80; i++) {
      const q = PP[i]; if (!q) { K.place(st.parts.m, i, [0, -9, 0], null, 1e-4); continue; }
      q.t += dt; q.vy -= (q.g == null ? 3.2 : q.g) * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      const k = q.t / q.life; K.place(st.parts.m, i, [q.x, q.y, q.z], [q.t * 5, q.t * 3, 0], k >= 1 ? 1e-4 : q.size * (1 - k * 0.6));
      st.parts.m.setColorAt(i, st.parts.c.set(q.col));
    }
    st.parts.p = PP.filter(q => q.t < q.life); st.parts.m.instanceMatrix.needsUpdate = true; if (st.parts.m.instanceColor) st.parts.m.instanceColor.needsUpdate = true;
    // leaves on the wind (by day) and motes in the light
    st.leaves.forEach(l => {
      l.age += dt;
      if (l.age > 8 || l.y < -0.5) { if (dusk > 0.7) { l.s.visible = false; return; } l.x = fx - 4.5 + rnd(-1, 1); l.z = fz + rnd(-3.5, 2.5); l.y = rnd(0.8, 1.8) + C.hAtW(l.x, l.z); l.vx = rnd(0.3, 0.55); l.vy = -rnd(0.12, 0.22); l.age = rnd(0, 2); l.s.visible = true; }
      l.x += (l.vx + Math.sin(t * 1.3 + l.ph) * 0.2) * dt; l.y += (l.vy + Math.sin(t * 2.4 + l.ph) * 0.1) * dt; l.z += Math.cos(t * 0.9 + l.ph) * 0.1 * dt;
      const gy = C.hAtW(l.x, l.z); if (l.y < gy + 0.01) { l.y = gy + 0.01; l.vx = 0; l.vy = 0; }
      l.s.position.set(l.x, l.y, l.z); l.s.material.opacity = Math.min(1, l.age * 2, (8 - l.age)); l.s.material.rotation = t * 3 + l.ph;
    });
    st.motes.forEach(m => {
      const x = fx + m.ox + Math.sin(t * 0.21 * m.sp + m.ph) * 0.8, z = fz + m.oz + Math.cos(t * 0.17 * m.sp + m.ph) * 0.6, y = C.hAtW(x, z) + m.oy + Math.sin(t * 0.5 * m.sp + m.ph) * 0.15;
      m.s.position.set(x, y, z); m.s.material.opacity = (0.25 + 0.35 * Math.max(0, Math.sin(t * 0.9 * m.sp + m.ph * 3))) * (1 - dusk * 0.5);
    });
  };
  D._st = () => st;
})();
