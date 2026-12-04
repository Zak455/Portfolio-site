// Aetherbound in the Tiny Diorama look: builders for Thornwick, the Ashwood and its people.
// Reads the real map from AB.World (game data), turns it into a floating model tile.
(function () {
  const THREE = window.THREE, K = window.K;
  const PAL = {
    backdrop: '#b4d2de', evening: '#8f9fc4', night: '#3a4560', grass: '#9fc47c', forest: '#6f9a63', leaf: ['#5fa574', '#3f866c', '#84ba6b', '#2f6a58'], trunk: '#8b5b3e',
    earth: ['#5c4135', '#8f6248', '#c9955f', '#7c7f8e'], stone: ['#a9a9b0', '#d9cdb8', '#8d8f9c'],
    cream: '#f6ebd8', slate: '#44718a', mustard: '#f0b040', accent: '#c8323c', glass: '#2c4658', dark: '#272b36',
    road: '#d8c193', kraft: '#cb9c68', skin: '#f2c8a2', smoke: '#ffffff', water: '#8fd0e0', lampGlow: '#ffc56e',
    terracotta: '#b9674b', thatch: '#c9a26a', timber: '#7a5238', soil: '#7d5a40', slime: '#7cc46a', wolf: '#6d6f7c', mana: '#7cc6ff',
  };
  const FONT = '700 160px Almendra, Georgia, serif';
  const D2R = Math.PI / 180;
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

  // SHAPES ----------------------------------------------------------
  // A rounded rectangle lying on the ground, as a loop of points with outward normals and the distance walked so far.
  function ring(w, d, r, n = 10) {
    const pts = [], hx = w / 2 - r, hz = d / 2 - r; let u = 0, px = 0, pz = 0;
    for (let k = 0; k < 4; k++) for (let i = 0; i <= n; i++) {
      const a = (k + i / n) * Math.PI / 2, x = (k === 0 || k === 3 ? hx : -hx) + r * Math.cos(a), z = (k < 2 ? hz : -hz) + r * Math.sin(a);
      if (pts.length) u += Math.hypot(x - px, z - pz);
      px = x; pz = z; pts.push({ x, z, nx: Math.cos(a), nz: Math.sin(a), u });
    }
    pts.push({ ...pts[0], u: u + Math.hypot(pts[0].x - px, pts[0].z - pz) });
    pts.around = pts[pts.length - 1].u;
    return pts;
  }
  // Sweep a side profile around that loop: this is how the tile, its grass cap, plinths and ponds are made.
  // profile = [[inset, y, slope?], ...] from the top edge down; slope is the normal's angle from straight up
  // (0 = up, PI/2 = out, PI = down) and is worked out from the neighbours when left out. Group 0 = sides, 1 = top.
  function loft(loop, profile, cap = true) {
    const P = profile.map(([inset, y, a], j) => { const p0 = profile[Math.max(0, j - 1)], p1 = profile[Math.min(profile.length - 1, j + 1)]; return [inset, y, a == null ? Math.atan2(p0[1] - p1[1], p0[0] - p1[0]) : a]; });
    const M = loop.length, pos = [], nor = [], uv = [], idx = [], y0 = P[0][1], y1 = P[P.length - 1][1];
    for (const [inset, y, a] of P) for (const p of loop) { pos.push(p.x - p.nx * inset, y, p.z - p.nz * inset); nor.push(p.nx * Math.sin(a), Math.cos(a), p.nz * Math.sin(a)); uv.push(p.u / loop.around, (y - y1) / (y0 - y1 || 1)); }
    for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < M - 1; i++) { const a = j * M + i, b = a + 1, c = a + M, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(), sideCount = idx.length;
    if (cap) {
      const base = pos.length / 3; pos.push(0, y0, 0); nor.push(0, 1, 0); uv.push(0, 0);
      for (const p of loop) { const x = p.x - p.nx * P[0][0], z = p.z - p.nz * P[0][0]; pos.push(x, y0, z); nor.push(0, 1, 0); uv.push(x, z); }
      for (let i = 0; i < M - 1; i++) idx.push(base, base + 2 + i, base + 1 + i);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.addGroup(0, sideCount, 0); if (cap) g.addGroup(sideCount, idx.length - sideCount, 1);
    return g;
  }
  const lip = (r, y, n = 5) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI / 2; return [r * (1 - Math.sin(a)), y - r * (1 - Math.cos(a)), a]; });   // a quarter-round top edge
  // A flat outline with rounded corners, pushed out into a solid with soft edges: roofs, the van body, anything with a silhouette.
  function prism(pts, r, depth, bevel = 0.04) {
    const s = new THREE.Shape(), n = pts.length;
    pts.forEach((p, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.min(Array.isArray(r) ? r[i] : r, da / 2, db / 2);
      const p0 = [p[0] + (a[0] - p[0]) * k / da, p[1] + (a[1] - p[1]) * k / da], p1 = [p[0] + (b[0] - p[0]) * k / db, p[1] + (b[1] - p[1]) * k / db];
      if (i === 0) s.moveTo(p0[0], p0[1]); else s.lineTo(p0[0], p0[1]);
      s.quadraticCurveTo(p[0], p[1], p1[0], p1[1]);
    });
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: depth - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 6 });
    g.translate(0, 0, -(depth - 2 * bevel) / 2);
    return g;
  }

  // PAINT -----------------------------------------------------------
  // Everything is matte model paint. One material per colour, shared.
  const paints = new Map();
  const paint = (hex, rough = 0.86) => { const key = hex + rough; if (!paints.has(key)) paints.set(key, new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0 })); return paints.get(key); };
  // something that can light up: dark glass by day, a warm lamp when `.emissiveIntensity` is raised
  const lampPaint = (hex = PAL.glass, glow = PAL.lampGlow) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.45, emissive: glow, emissiveIntensity: 0 });
  function put(parent, geo, mat, p = [0, 0, 0], r, cast = true) {
    const m = new THREE.Mesh(geo, typeof mat === 'string' ? paint(mat) : mat); m.position.set(p[0], p[1], p[2]); if (r) m.rotation.set(r[0], r[1], r[2]);
    m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
  }
  const box = (parent, w, h, d, color, p, r = 0.06, rot) => put(parent, K.roundedBox(w, h, d, r, 4), color, p, rot);
  const decal = (parent, w, h, r, mat, p, rot) => put(parent, K.roundedRect(w, h, r), mat, p, rot, false);   // a flat painted panel just off a surface

  // THE TILE --------------------------------------------------------
  // A thick slab cut out of the ground: a grass cap with a soft lip, then the cut side showing topsoil, clay and
  // rock, tapering away underneath so it reads as floating. Returns the group everything else is planted on.
  function tile(parent, { w, d, r, grassCol }) {
    const g = new THREE.Group(); parent.add(g);
    const rr = K.rng(7), baseGrass = grassCol || PAL.grass;
    const grass = K.canvasTex(1024, 1024, (ctx, W) => {            // flock: soft blotches of two greens and a fine speckle
      ctx.fillStyle = baseGrass; ctx.fillRect(0, 0, W, W);
      for (let i = 0; i < 90; i++) { const x = rr.range(0, W), y = rr.range(0, W), s = rr.range(60, 190), c = rr.chance(0.5) ? '255,246,190' : '60,120,70'; for (const ox of [-W, 0, W]) for (const oy of [-W, 0, W]) { const gr = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, s); gr.addColorStop(0, `rgba(${c},0.11)`); gr.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = gr; ctx.fillRect(x + ox - s, y + oy - s, 2 * s, 2 * s); } }
      for (let i = 0; i < 26000; i++) { ctx.fillStyle = rr.chance(0.5) ? 'rgba(255,255,210,0.10)' : 'rgba(40,90,50,0.10)'; ctx.fillRect(rr.range(0, W), rr.range(0, W), 2, 2); }
    }, { repeat: [1 / 5, 1 / 5] });
    const grassMat = new THREE.MeshPhysicalMaterial({ map: grass, roughness: 0.95, sheen: 0.6, sheenRoughness: 0.7, sheenColor: new THREE.Color('#e8f5b0') });
    const cap = put(g, loft(ring(w + 0.18, d + 0.18, r + 0.09, 12), [...lip(0.11, 0), [0, -0.19, Math.PI / 2], [0.1, -0.27, Math.PI]]), [grassMat, grassMat]);
    cap.material[0] = new THREE.MeshPhysicalMaterial({ color: baseGrass, roughness: 0.95, sheen: 0.6, sheenRoughness: 0.7, sheenColor: new THREE.Color('#e8f5b0') });   // the lip has no flat UVs, so it gets the plain colour

    // the cut: a painted cross-section that wraps twice around the tile
    const H = 1.8, strata = K.canvasTex(2048, 512, (ctx, W, Hh) => {
      const wave = (base, amp, k, ph) => (x) => base + amp * Math.sin(x / W * Math.PI * 2 * k + ph) + amp * 0.5 * Math.sin(x / W * Math.PI * 2 * (k * 2 + 1) + ph * 2.3);
      const band = (top, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, Hh); for (let x = 0; x <= W; x += 8) ctx.lineTo(x, top(x)); ctx.lineTo(W, Hh); ctx.fill(); };
      ctx.fillStyle = PAL.earth[0]; ctx.fillRect(0, 0, W, Hh);
      band(wave(44, 7, 5, 0.4), PAL.earth[1]); band(wave(170, 14, 3, 1.9), PAL.earth[2]); band(wave(292, 16, 2, 4.0), PAL.earth[3]);
      const blob = (x, y, a, b, rot, color) => { for (const ox of [-W, 0, W]) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x + ox, y, a, b, rot, 0, 7); ctx.fill(); } };
      for (let i = 0; i < 6; i++) { ctx.strokeStyle = 'rgba(255,240,205,0.28)'; ctx.lineWidth = 5; ctx.beginPath(); const f = wave(194 + i * 15, 12, 3, 1.9 + i * 0.25); for (let x = 0; x <= W; x += 8) ctx.lineTo(x, f(x)); ctx.stroke(); }   // seams in the clay
      for (let i = 0; i < 46; i++) blob(rr.range(0, W), rr.range(66, 160), rr.range(7, 20), rr.range(5, 12), rr.range(-0.5, 0.5), rr.pick(['#d7c4a6', '#a88a70', '#6f4c3b']));   // pebbles in the soil
      for (let i = 0; i < 30; i++) blob(rr.range(0, W), rr.range(322, 500), rr.range(24, 70), rr.range(10, 24), rr.range(-0.3, 0.3), rr.pick(['#8b8e9d', '#6e7181', '#73768a']));   // rock faces
      for (let i = 0; i < 40; i++) { const x = rr.range(0, W); ctx.strokeStyle = 'rgba(60,40,30,0.5)'; ctx.lineWidth = rr.range(2, 4); ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + rr.range(-18, 18), 30, x + rr.range(-26, 26), rr.range(40, 90)); ctx.stroke(); }   // roots
    }, { repeat: [2, 1] });
    put(g, loft(ring(w, d, r, 12), [[0, -0.19, Math.PI / 2], [0, -1.32, Math.PI / 2], [0.07, -1.52], [0.3, -1.76], [0.62, -1.9], [0.95, -H - 0.19]], false), new THREE.MeshStandardMaterial({ map: strata, roughness: 0.9 }));
    put(g, loft(ring(w - 1.9, d - 1.9, 0.3), [[0, -H - 0.17, 0]]), PAL.earth[3]);   // closes the underside
    // stones pressed half-way into the cut, so the side is not only paint
    const loop = ring(w, d, r, 12), stones = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), paint('#ffffff', 0.9), 30); stones.castShadow = stones.receiveShadow = true; g.add(stones);
    for (let i = 0; i < stones.count; i++) {
      const at = rr.range(0, loop.around), j = loop.findIndex((q) => q.u >= at), a = loop[Math.max(0, j - 1)], b = loop[j], f = (at - a.u) / (b.u - a.u || 1), p = { x: K.lerp(a.x, b.x, f), z: K.lerp(a.z, b.z, f), nx: b.nx, nz: b.nz }, y = rr.range(-0.45, -1.25), s = rr.range(0.05, 0.11);
      K.place(stones, i, [p.x - p.nx * s * 0.25, y, p.z - p.nz * s * 0.25], [rr.range(0, 3), rr.range(0, 3), 0], [s * rr.range(1, 1.7), s * rr.range(0.6, 1), s]);
      stones.setColorAt(i, new THREE.Color(y > -1.0 ? rr.pick(PAL.stone) : PAL.stone[2]));
    }
    g.userData.grass = cap.material[0];
    return g;
  }
  // A raised ribbon along a path (road, river, track). Returns the curve so things can travel on it.
  function ribbon(parent, pts, { width = 1.1, height = 0.05, texture, period = 1 }) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'); curve.arcLengthDivisions = 600;
    const len = curve.getLength(), n = Math.ceil(len * 14), pos = [], uv = [], idx = [], cross = [[-width / 2, 0, 0], [-width / 2 + 0.05, height, 0.06], [width / 2 - 0.05, height, 0.94], [width / 2, 0, 1]];
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n), tg = curve.getTangentAt(i / n);
      for (const [o, y, v] of cross) { pos.push(p.x - tg.z * o, y, p.z + tg.x * o); uv.push(i / n * len / period, v); }
      if (i < n) for (let k = 0; k < 3; k++) { const a = i * 4 + k; idx.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    put(parent, g, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9 }), [0, 0, 0], null, false);
    return Object.assign(curve, { len });
  }

  // BUILDING BLOCKS -------------------------------------------------
  const gable = (w, h, len, r = 0.1) => prism([[-w / 2, 0], [w / 2, 0], [0, h]], [r, r, r * 1.6], len, 0.05);   // ridge along z
  // a window: a frame with a pane that can light up. Returns the pane's material.
  function windowPane(parent, w, h, p, rotY = 0, frame = PAL.cream) {
    const g = new THREE.Group(); g.position.set(p[0], p[1], p[2]); g.rotation.y = rotY; parent.add(g);
    box(g, w + 0.12, h + 0.12, 0.07, frame, [0, 0, 0], 0.03);
    const m = lampPaint(); decal(g, w, h, 0.04, m, [0, 0, 0.04]); box(g, 0.035, h, 0.02, frame, [0, 0, 0.045], 0.008);
    return m;
  }
  // tiny people are turned wooden pegs: a body, a ball for a head and one prop that says who they are
  function peg(parent, color, hat) {
    const g = new THREE.Group(); parent.add(g);
    const body = new THREE.LatheGeometry([[0, 0], [0.15, 0], [0.185, 0.04], [0.17, 0.3], [0.12, 0.43], [0, 0.46]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
    put(g, body, color); put(g, new THREE.SphereGeometry(0.15, 20, 14), PAL.skin, [0, 0.58, 0]);
    if (hat === 'cap') { put(g, new THREE.SphereGeometry(0.158, 20, 10, 0, 7, 0, 1.25), color, [0, 0.6, 0]); box(g, 0.2, 0.03, 0.14, color, [0, 0.64, 0.15], 0.012); }
    if (hat === 'helmet') put(g, new THREE.SphereGeometry(0.17, 20, 10, 0, 7, 0, 1.5), PAL.mustard, [0, 0.6, 0]);
    if (hat === 'hair') put(g, new THREE.SphereGeometry(0.162, 20, 10, 0, 7, 0, 1.75), PAL.trunk, [0, 0.59, -0.012], [-0.35, 0, 0]);
    return g;
  }
  function tree(parent, x, z, s, kind, y = 0) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g);
    put(g, new THREE.CylinderGeometry(0.06, 0.09, 0.6, 10), PAL.trunk, [0, 0.3, 0]);
    if (kind === 'fir') {      // a gumdrop
      // profile runs bottom to top: the other way round the faces point inwards and the trunk shows through
      put(g, new THREE.LatheGeometry([[0, 0.38], [0.4, 0.4], [0.5, 0.52], [0.47, 0.72], [0.3, 1.2], [0.1, 1.68], [0, 1.75]].map(([a, b]) => new THREE.Vector2(a, b)), 22), PAL.leaf[1]);
    } else {                   // a lollipop with a smaller ball on its shoulder
      put(g, new THREE.SphereGeometry(0.52, 24, 16), PAL.leaf[kind === 'pale' ? 2 : 0], [0, 0.98, 0]).scale.set(1, 0.92, 1);
      put(g, new THREE.SphereGeometry(0.3, 20, 14), PAL.leaf[kind === 'pale' ? 2 : 0], [0.3, 0.74, 0.22]);
    }
    return g;
  }
  // The label of a stop: a card on a pin that always turns to face the lens. One side is grey ("not yet"), the other
  // is the accent colour ("done"); `flip` is the part to rotate about x by PI to change state.
  function sign(parent, word, number) {
    const g = new THREE.Group(), flip = new THREE.Group(); parent.add(g); g.add(flip);
    const PX = 380, SPACING = 0.05, m = document.createElement('canvas').getContext('2d'); m.font = FONT; m.letterSpacing = SPACING * 160 + 'px';
    const capPx = m.measureText('H').actualBoundingBoxAscent, k = 0.3 * PX / capPx, textW = m.measureText(word).width * k / PX;     // letters 0.3 units tall
    const bh = 0.62, coin = 0.4, bw = textW + coin * 2 + 0.34, tx = -bw / 2 + coin * 2 + 0.08;
    const face = (bg, fg) => new THREE.MeshStandardMaterial({ roughness: 0.8, map: K.canvasTex(Math.round(bw * PX), Math.round(bh * PX), (ctx, W, Hh) => {
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, Hh); ctx.fillStyle = fg; ctx.font = FONT.replace('160px', 160 * k + 'px'); ctx.letterSpacing = SPACING * 160 * k + 'px'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(word, (tx + bw / 2) * PX, Hh / 2 + 0.15 * PX);
    }) });
    const disc = (bg, fg) => new THREE.MeshStandardMaterial({ roughness: 0.8, map: K.canvasTex(256, 256, (ctx) => {
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 256, 256); ctx.fillStyle = fg; ctx.font = FONT.replace('160px', '190px'); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      const mm = ctx.measureText(String(number)); ctx.fillText(String(number), 128, 128 + mm.actualBoundingBoxAscent / 2);
    }) });
    box(flip, bw, bh, 0.1, PAL.cream, [0, 0, 0], 0.05);
    put(flip, new THREE.CylinderGeometry(coin + 0.07, coin + 0.07, 0.16, 40), PAL.cream, [-bw / 2 + coin, 0, 0], [Math.PI / 2, 0, 0]);
    for (const [side, bg, fg, cbg, cfg] of [[1, '#ece8df', '#7d8996', '#aab3bd', '#f4f1ea'], [-1, PAL.accent, '#fff6e6', '#fff6e6', PAL.accent]]) {
      const s = new THREE.Group(); s.rotation.x = side > 0 ? 0 : Math.PI; flip.add(s);
      decal(s, bw - 0.09, bh - 0.09, 0.03, face(bg, fg), [0, 0, 0.052]);
      put(s, new THREE.CircleGeometry(coin, 40), disc(cbg, cfg), [-bw / 2 + coin, 0, 0.082], null, false);
    }
    const pole = put(g, new THREE.CylinderGeometry(0.05, 0.06, 1, 12), PAL.cream, [0, 0, -0.1]);
    put(g, new THREE.CylinderGeometry(0.13, 0.15, 0.08, 16), PAL.slate, [0, 0.04, -0.1]);
    return { g, flip, pole, setHeight(h) { flip.position.y = h; pole.scale.y = h; pole.position.y = h / 2; } };
  }
  // The vehicle: a silhouette pushed out sideways, four wheels, glass, lamps and a hatch. x is forward.
  function van(parent, color) {
    const g = new THREE.Group(), body = new THREE.Group(); parent.add(g); g.add(body);
    put(body, prism([[-0.92, 0.2], [0.92, 0.2], [0.94, 0.52], [0.68, 0.61], [0.4, 1.05], [-0.92, 1.05]], [0.08, 0.1, 0.1, 0.05, 0.14, 0.12], 0.86, 0.06), color);
    const glass = paint(PAL.glass, 0.6), n = new THREE.Vector3(0.44, 0.28, 0).normalize();
    const ws = decal(body, 0.66, 0.38, 0.07, glass, [0.54 + n.x * 0.012, 0.835 + n.y * 0.012, 0]); ws.lookAt(ws.position.clone().add(n));
    for (const s of [1, -1]) {
      const rot = [0, s > 0 ? 0 : Math.PI, 0];
      decal(body, 0.3, 0.26, 0.05, glass, [0.2, 0.83, s * 0.432], rot);
      decal(body, 1.5, 0.09, 0.03, PAL.cream, [-0.1, 0.44, s * 0.432], rot);
      decal(body, 0.46, 0.34, 0.05, PAL.cream, [-0.42, 0.78, s * 0.432], rot);
      box(body, 0.2, 0.15, 0.012, PAL.kraft, [-0.42, 0.765, s * 0.436], 0.005); box(body, 0.045, 0.152, 0.014, color, [-0.42, 0.765, s * 0.437], 0.004);   // a parcel painted on the side
    }
    box(body, 0.09, 0.1, 0.82, PAL.slate, [0.93, 0.27, 0], 0.03); box(body, 0.09, 0.1, 0.82, PAL.slate, [-0.92, 0.25, 0], 0.03);
    const lamps = lampPaint('#fff3d6', '#fff0c8'); for (const s of [1, -1]) put(body, new THREE.CylinderGeometry(0.065, 0.065, 0.04, 16), lamps, [0.945, 0.42, s * 0.28], [0, 0, Math.PI / 2]);
    decal(body, 0.72, 0.62, 0.05, PAL.dark, [-0.923, 0.64, 0], [0, -Math.PI / 2, 0]);              // the dark inside, seen when the hatch is up
    const hatch = new THREE.Group(); hatch.position.set(-0.94, 1.0, 0); body.add(hatch);
    box(hatch, 0.05, 0.74, 0.76, color, [0, -0.37, 0], 0.025); box(hatch, 0.02, 0.2, 0.44, PAL.glass, [-0.02, -0.2, 0], 0.01);
    const wheels = [];
    for (const [x, z] of [[0.56, 0.37], [0.56, -0.37], [-0.56, 0.37], [-0.56, -0.37]]) {
      const w = new THREE.Group(); w.position.set(x, 0.2, z); g.add(w); wheels.push(w);
      put(w, new THREE.CylinderGeometry(0.2, 0.2, 0.17, 24), PAL.dark, [0, 0, 0], [Math.PI / 2, 0, 0]);
      put(w, new THREE.CylinderGeometry(0.1, 0.1, 0.19, 16), PAL.cream, [0, 0, 0], [Math.PI / 2, 0, 0]);
      put(w, new THREE.CylinderGeometry(0.028, 0.028, 0.2, 8), PAL.dark, [0.055, 0, 0], [Math.PI / 2, 0, 0]);   // one off-centre dot so the spin shows
    }
    return { g, body, hatch, wheels, lamps };
  }
  // Puffs: matte white balls that swell, drift and shrink away. `list` = [{ at:[x,y,z], t0, life, size, rise, drift }]
  function puffs(parent, count) {
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), paint(PAL.smoke, 0.95), count); m.castShadow = true; m.frustumCulled = false; parent.add(m);
    return { mesh: m, set(i, at, age, o) {      // age 0..1
      const s = age <= 0 || age >= 1 ? 0 : o.size * K.smooth(0, 0.3, age) * (1 - K.smooth(0.55, 1, age)) * (0.7 + 0.5 * age);
      K.place(m, i, [at[0] + (o.drift || 0) * age * age, at[1] + o.rise * age, at[2] + (o.driftZ || 0) * age], null, Math.max(s, 1e-4));
    } };
  }

  // MOTION ----------------------------------------------------------
  // distance travelled for a move that speeds up for `a` of the time, cruises, and brakes for `b` of it (0..1 in, 0..1 out)
  const trap = (u, a, b) => { u = K.clamp(u); const v = 1 / (1 - a / 2 - b / 2); return u < a ? v * u * u / (2 * a) : u < 1 - b ? v * (u - a / 2) : 1 - v * (1 - u) * (1 - u) / (2 * b); };
  // a hop from one spot to another: returns [x, y, z, squash] (squash > 0 just after landing)
  const hop = (t, t0, len, from, to, height) => { const u = K.clamp((t - t0) / len), e = K.ease.inOut(u), land = t - t0 - len; return [from[0] + (to[0] - from[0]) * e, height * Math.sin(Math.PI * u), from[1] + (to[1] - from[1]) * e, land > 0 ? Math.exp(-land * 14) * Math.sin(land * 30) * 0.12 : 0]; };


  // ---------------------------------------------------------------- Aetherbound pieces
  const U = 0.5, TS = 32;                         // one game tile = half a unit
  const getMW = () => ((window.AB && AB.World && AB.World.W) || 92) * U;
  const getMD = () => ((window.AB && AB.World && AB.World.H) || 64) * U;
  const wx = (px) => px / TS * U - getMW() / 2, wz = (py) => py / TS * U - getMD() / 2;
  const gH = (px, py) => (window.AB && AB.World && AB.World.heightAt) ? AB.World.heightAt(px, py) : 0;

  // the ground: painted from the real tile map (paths, fields, yard, garden, forest floor, the stone clearing)
  function groundTexture(world) {
    const tw = world.W || 92, th = world.H || 64;
    const PX = 24, W = tw * PX, H = th * PX, rr = K.rng(11), z = world.zone || 'thornwick';
    const ZCOL = {
      thornwick: { 0: PAL.grass, 1: PAL.road, 2: '#7fae8c', 3: PAL.road, 4: '#9c7a52', 5: PAL.forest, 6: '#a3a98c', 7: '#d9cdb0', 8: '#c8ac80', 9: '#6e5038' },
      greyhollow: { 0: '#7d8c5a', 1: '#b9a27a', 2: '#4f7a86', 3: '#c8b8a2', 4: '#b8984a', 5: '#4e5a3e', 6: '#8a8a86', 7: '#8c8a68', 8: '#a19a8a', 9: '#605852', 10: '#14161c' },
      ostrel: { 0: '#b8b0a0', 1: '#d2c9b8', 2: '#6f96a6', 3: '#c4baaa', 4: '#9c7a52', 5: '#7d808c', 6: '#8e909c', 7: '#c4bca8', 8: '#aca494', 9: '#7d8a58', 10: '#14161c' },
      ashroads: { 0: '#a89a78', 1: '#cab896', 2: '#6e7278', 3: '#ba9f78', 4: '#887254', 5: '#6d6466', 6: '#7d757a', 7: '#b2a692', 8: '#9b8b6c', 9: '#6e5038', 10: '#1c1214' },
      archive: { 0: '#1c1824', 1: '#d8ceb8', 2: '#7c1a28', 3: '#e8dfc8', 4: '#241f2e', 5: '#16131d', 6: '#7a6c94', 7: '#4a1d2a', 8: '#231f2c', 9: '#2a2434', 10: '#020104' },
    };
    const col = ZCOL[z] || ZCOL.thornwick;
    return K.canvasTex(W, H, (ctx) => {
      for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
        const tv = world.tileAt(x, y);
        ctx.fillStyle = (z === 'thornwick' && world.expanded && x >= 84 && (tv === 0 || tv === 5)) ? '#2f2b36' : (col[tv] || col[0]);
        ctx.fillRect(x * PX, y * PX, PX + 1, PX + 1);
      }
      ctx.filter = 'blur(10px)'; ctx.drawImage(ctx.canvas, 0, 0); ctx.filter = 'none';
      if (z === 'thornwick') {
        for (let y = 31; y < 40; y += 0.5) { ctx.fillStyle = 'rgba(70,45,25,0.28)'; ctx.fillRect(8 * PX, y * PX, 8 * PX, PX * 0.16); }
        for (let x = 22; x < 27; x += 0.7) { ctx.fillStyle = 'rgba(120,180,90,0.7)'; for (let y = 16.3; y < 19.7; y += 0.55) { ctx.beginPath(); ctx.arc(x * PX + 6, y * PX, 5, 0, 7); ctx.fill(); } }
      } else if (z === 'greyhollow') {
        // painted detail: cobbles in the fort yard, ruts and verge stones on the roads, furrows in the barley,
        // tufts and heather in the grass, needles on the forest floor
        for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
          const tv = world.tileAt(x, y), X = x * PX, Y = y * PX;
          if (tv === 8) {
            for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const ox = (j % 2) * 3; ctx.fillStyle = rr.chance(0.5) ? 'rgba(70,64,58,0.22)' : 'rgba(255,250,235,0.10)'; ctx.beginPath(); ctx.roundRect(X + i * 6 + ox - 1, Y + j * 6, 5, 5, 1.5); ctx.fill(); }
          } else if (tv === 1) {
            ctx.fillStyle = 'rgba(90,70,48,0.16)'; for (let k = 0; k < 6; k++) ctx.fillRect(X + rr.range(0, PX), Y + rr.range(0, PX), rr.range(2, 5), 2);
            for (let k = 0; k < 3; k++) { ctx.fillStyle = rr.chance(0.5) ? 'rgba(120,118,110,0.6)' : 'rgba(210,200,180,0.5)'; ctx.fillRect(X + rr.range(0, PX), Y + rr.range(0, PX), 2, 2); }
          } else if (tv === 4) {
            for (let k = 0; k < PX; k += 4) { ctx.fillStyle = 'rgba(110,80,30,0.32)'; ctx.fillRect(X, Y + k, PX, 1.5); ctx.fillStyle = 'rgba(255,230,140,0.25)'; ctx.fillRect(X, Y + k + 2, PX, 1); }
          } else if (tv === 0 || tv === 5) {
            const n = tv === 0 ? 9 : 6;
            for (let k = 0; k < n; k++) { const px = X + rr.range(0, PX), py = Y + rr.range(0, PX); ctx.strokeStyle = tv === 0 ? (rr.chance(0.5) ? 'rgba(160,180,100,0.45)' : 'rgba(55,75,40,0.35)') : (rr.chance(0.5) ? 'rgba(120,70,40,0.35)' : 'rgba(30,40,28,0.35)'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + rr.range(-1.5, 1.5), py - rr.range(2, 4)); ctx.stroke(); }
            if (tv === 0 && rr.chance(0.05)) { const cx = X + rr.range(0, PX), cy = Y + rr.range(0, PX), s = rr.range(10, 22), g = ctx.createRadialGradient(cx, cy, 0, cx, cy, s); g.addColorStop(0, 'rgba(120,70,110,0.35)'); g.addColorStop(1, 'rgba(120,70,110,0)'); ctx.fillStyle = g; ctx.fillRect(cx - s, cy - s, 2 * s, 2 * s); }
          } else if (tv === 6) {
            ctx.strokeStyle = 'rgba(50,52,58,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X + rr.range(0, PX), Y + rr.range(0, PX)); ctx.lineTo(X + rr.range(0, PX), Y + rr.range(0, PX)); ctx.stroke();
            if (rr.chance(0.3)) { ctx.fillStyle = 'rgba(110,130,80,0.35)'; ctx.fillRect(X + rr.range(0, PX), Y + rr.range(0, PX), 4, 3); }
          }
        }
      } else if (z === 'ostrel') {
        ctx.strokeStyle = 'rgba(70,65,60,0.12)'; ctx.lineWidth = 1;
        for (let x = 0; x < tw; x += 2) { ctx.beginPath(); ctx.moveTo(x * PX, 0); ctx.lineTo(x * PX, H); ctx.stroke(); }
        for (let y = 0; y < th; y += 2) { ctx.beginPath(); ctx.moveTo(0, y * PX); ctx.lineTo(W, y * PX); ctx.stroke(); }
      } else if (z === 'ashroads') {
        for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) if (world.tileAt(x, y) === 10 && rr.chance(0.18)) { const cx = (x + rr.range(0, 1)) * PX, cy = (y + rr.range(0, 1)) * PX, s = rr.range(8, 26), g = ctx.createRadialGradient(cx, cy, 0, cx, cy, s); g.addColorStop(0, 'rgba(255,120,40,0.55)'); g.addColorStop(1, 'rgba(255,80,20,0)'); ctx.fillStyle = g; ctx.fillRect(cx - s, cy - s, 2 * s, 2 * s); }
      } else if (z === 'archive') {
        for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) if (world.tileAt(x, y) === 10 && rr.chance(0.06)) { ctx.fillStyle = rr.chance(0.5) ? 'rgba(232,80,104,0.7)' : 'rgba(232,225,211,0.5)'; ctx.fillRect((x + rr.range(0, 1)) * PX, (y + rr.range(0, 1)) * PX, 2, 2); }
        ctx.strokeStyle = 'rgba(200,50,60,0.16)'; ctx.lineWidth = 1;
        for (let x = 0; x < tw; x += 3) { ctx.beginPath(); ctx.moveTo(x * PX, 0); ctx.lineTo(x * PX, H); ctx.stroke(); }
        for (let y = 0; y < th; y += 3) { ctx.beginPath(); ctx.moveTo(0, y * PX); ctx.lineTo(W, y * PX); ctx.stroke(); }
      }
      const blotches = Math.round(520 * (tw * th) / (92 * 64));
      for (let i = 0; i < blotches; i++) { const x = rr.range(0, W), y = rr.range(0, H), s = rr.range(40, 140), c = rr.chance(0.5) ? '255,246,190' : (z === 'archive' ? '200,50,60' : '40,90,60'); const g = ctx.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, `rgba(${c},0.10)`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(x - s, y - s, 2 * s, 2 * s); }
      const specks = Math.round(90000 * (tw * th) / (92 * 64));
      for (let i = 0; i < specks; i++) { ctx.fillStyle = rr.chance(0.5) ? 'rgba(255,255,210,0.10)' : 'rgba(30,70,40,0.10)'; ctx.fillRect(rr.range(0, W), rr.range(0, H), 2, 2); }
    });
  }

  // a cottage built from Medieval Village MegaKit pieces (Quaternius, CC0; models/village/mv_*): plaster or brick
  // wall sections round a stone plinth, timber corners, a round-tile roof in the house's own colour and a brick
  // chimney. The lit window panes and the doorway glow stay the game's own, set into the kit's openings.
  // opts.shared: draw the pieces with every other house in one instanced set (the zone build); otherwise the
  // pieces live in the house's own group, so the house can be moved after it is made (films, the intro).
  const MV = 'models/village/mv_';
  function cottage(parent, b, rng, opts) {
    const w = b.w / TS * U, d = b.h / TS * U, g = new THREE.Group(); g.position.set(wx(b.x) + w / 2, 0, wz(b.y) + d / 2); parent.add(g);
    const big = b.name === 'Break house' || b.name === 'Timber Tavern' || b.name === 'Order Citadel' || b.name === 'March Fort' || b.name === 'Ash Refinery', shed = b.name.includes('shed');
    const customRoof = /Order|Bind|March|Ash Refinery|Triage|Sable|Watchtower|Smithy|Timber/.test(b.name || '');
    const roofCol = customRoof ? b.roof : big ? PAL.slate : shed ? PAL.thatch : ['#8a5a48', PAL.terracotta, '#5d7f6a', PAL.thatch, '#6b6f86', PAL.terracotta][(b.x / 32 + b.y / 32) % 6 | 0];
    const wallH = big ? 1.25 : 0.95, dd = d * 0.75, cz = d * 0.12, S = wallH / 3.12, base = 0.08;
    put(g, loft(ring(w + 0.2, dd + 0.2, 0.14), [...lip(0.05, 0.1), [0, 0, Math.PI / 2]]), PAL.stone[1], [0, 0, cz]);
    const kit = AB.M3.collector(), brick = big || /Citadel|Fort|Refinery|Smithy|Watchtower/.test(b.name || '');
    const wall = (kind) => MV + (brick ? 'Wall_UnevenBrick_' : 'Wall_Plaster_') + (kind === 'win' ? 'Window_Wide_Flat' : kind === 'door' ? (brick ? 'Straight' : 'Door_Flat') : 'Straight') + '.glb';
    const W = w - 0.1, nF = Math.max(3, Math.round(W / (2 * S)) | 1), mF = Math.max(1, Math.round(dd / (2 * S)));
    const fz = cz + dd / 2, sxF = W / nF / 2, sxS = dd / mF / 2, wins = [];
    const WALL = { raw: true, bright: { UnevenBrick: 1.45, Plaster: 1.35 } };
    const piece = (url, p, ry, sx, tag) => kit.add(url, tag || 'w', WALL, { p, r: [0, ry, 0], s: [sx, S, S] });
    for (let i = 0; i < nF; i++) {
      const x = -W / 2 + (i + 0.5) * W / nF, door = i === (nF - 1) / 2, win = !door && !shed;
      piece(wall(door ? 'door' : win ? 'win' : 'plain'), [x, base, fz - 0.09 * S], 0, sxF);
      piece(wall('plain'), [x, base, cz - dd / 2 + 0.09 * S], Math.PI, sxF);
      if (win) {
        wins.push(windowPane(g, 1.2 * sxF, 0.95 * S, [x, base + 1.8 * S, fz - 0.03], 0, PAL.timber));
        if (!brick) kit.add(MV + 'WindowShutters_Wide_Flat_Open.glb', 'sh', { raw: true }, { p: [x, base, fz - 0.09 * S], r: [0, 0, 0], s: [sxF, S, S * 0.5] });
      }
    }
    for (let j = 0; j < mF; j++) {
      const z = cz - dd / 2 + (j + 0.5) * dd / mF;
      piece(wall('plain'), [W / 2 - 0.09 * S, base, z], Math.PI / 2, sxS);
      piece(wall('plain'), [-W / 2 + 0.09 * S, base, z], -Math.PI / 2, sxS);
    }
    for (const x of [-W / 2, W / 2]) for (const z of [cz - dd / 2, fz]) kit.add(MV + 'Corner_Exterior_Wood.glb', 'c', { raw: true }, { p: [x, base, z], s: [S * 1.2, wallH / 3, S * 1.2] });
    // the roof: the kit's 4x6 round-tile roof turned so its ridge runs along the house, stretched to fit
    const roofH = big ? 0.95 : 0.75, ry = (roofH + 0.2) / 4.24;
    kit.add(MV + 'Roof_RoundTiles_4x6.glb', 'roof', { raw: true, tint: /RoundTiles/, grey: true, lift: 1.0 }, { p: [0, wallH + base + 0.52 * ry - 0.1, cz], r: [0, Math.PI / 2, 0], s: [(dd + 0.5) / 5.52, ry, (w + 0.3) / 7.58], c: roofCol });
    // the doorway glow and the door leaf sit in the kit's door opening
    const doorway = lampPaint(PAL.dark, '#ffca7a'); decal(g, 0.95 * sxF, 2.0 * S, 0.04, doorway, [0, base + 1.0 * S, fz - 0.06]);
    box(g, 0.9 * sxF, 1.95 * S, 0.04, big ? PAL.mustard : PAL.kraft, [0, base + 0.98 * S, fz - 0.04], 0.01);
    let chimney = null;
    if (!shed) {
      const cx = w * 0.28, czz = cz - 0.1;
      kit.add(MV + 'Prop_Chimney2.glb', 'ch', { raw: true }, { p: [cx, wallH + 0.2, czz], s: [0.28, 0.7 / 3, 0.28] });
      chimney = [g.position.x + cx, wallH + 0.95, g.position.z + czz];
    }
    if (opts && opts.shared) kit.into(AB.M3.shared(parent), [g.position.x, gH(b.x + b.w / 2, b.y + b.h / 2), g.position.z]);
    else kit.flush(g);
    return { g, wins, doorway, chimney };
  }

  // the well: the stone ring and water stay; posts, a gabled plank roof and the bucket are Medieval Village pieces
  function well(parent, p) {
    const g = new THREE.Group(); g.position.set(wx(p.x), 0, wz(p.y)); parent.add(g);
    put(g, loft(ring(0.9, 0.9, 0.44, 8), [...lip(0.06, 0.38), [0, 0, Math.PI / 2]]), PAL.stone[0]);
    put(g, new THREE.CylinderGeometry(0.34, 0.34, 0.02, 24), new THREE.MeshStandardMaterial({ color: '#3d7d8f', roughness: 0.2 }), [0, 0.3, 0], null, false);
    const kit = AB.M3.collector(), raw = { raw: true };
    for (const sx of [-1, 1]) kit.add(MV + 'Corner_Exterior_Wood.glb', 'post', raw, { p: [sx * 0.4, 0.28, 0], s: [0.45, 0.9 / 3, 0.45] });
    for (const sz of [-1, 1]) kit.add(MV + 'Roof_Wooden_2x1.glb', 'roof', raw, { p: [0, 1.02, 0], r: [0, sz > 0 ? 0 : Math.PI, 0], s: [0.55, 0.3, 0.27] });
    kit.add(MV + 'Prop_Crate.glb', 'bucket', raw, { p: [0.05, 0.64, 0], s: [0.15, 0.15, 0.15] });
    kit.flush(g);
    put(g, new THREE.CylinderGeometry(0.05, 0.05, 0.8, 10), PAL.timber, [0, 0.98, 0], [0, 0, Math.PI / 2]);
    return g;
  }
  function dummy(parent, p) {
    const g = new THREE.Group(); g.position.set(wx(p.x), 0, wz(p.y)); parent.add(g);
    put(g, new THREE.CylinderGeometry(0.05, 0.06, 1.0, 10), PAL.timber, [0, 0.5, 0]);
    put(g, new THREE.CylinderGeometry(0.035, 0.035, 0.7, 8), PAL.timber, [0, 0.72, 0], [0, 0, Math.PI / 2]);
    const sack = put(g, new THREE.SphereGeometry(0.22, 18, 12), PAL.thatch, [0, 0.72, 0]); sack.scale.set(1, 1.25, 0.9);
    put(g, new THREE.SphereGeometry(0.15, 16, 12), PAL.thatch, [0, 1.08, 0]);
    put(g, new THREE.CylinderGeometry(0.1, 0.1, 0.05, 16), PAL.mustard, [0, 0.74, 0.19], [Math.PI / 2, 0, 0]);
    return g;
  }
  function campfire(parent, p) {
    const g = new THREE.Group(); g.position.set(wx(p.x), 0, wz(p.y)); parent.add(g);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; put(g, new THREE.SphereGeometry(0.09, 10, 8), PAL.stone[i % 3], [Math.cos(a) * 0.3, 0.05, Math.sin(a) * 0.3]).scale.set(1.2, 0.7, 1); }
    for (const a of [0.3, 1.9, 3.4]) put(g, new THREE.CylinderGeometry(0.04, 0.045, 0.45, 8), PAL.timber, [0, 0.08, 0], [Math.PI / 2 - 0.25, a, 0]);
    const flame = new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff8a2a', emissiveIntensity: 3, roughness: 0.6 });
    const f1 = put(g, new THREE.ConeGeometry(0.13, 0.42, 12), flame, [0, 0.26, 0], null, false);
    const f2 = put(g, new THREE.ConeGeometry(0.08, 0.3, 10), new THREE.MeshStandardMaterial({ color: '#fff1b0', emissive: '#ffd26a', emissiveIntensity: 4 }), [0.03, 0.22, 0.02], null, false);
    const light = new THREE.PointLight('#ff9a4a', 3, 4, 2); light.position.set(0, 0.5, 0); g.add(light);
    return { g, f1, f2, light, flame };
  }
  // a fence panel: the Medieval Village wooden fence, drawn with every other panel in one instanced set
  function fence(parent, p) {
    const g = new THREE.Group(); g.position.set(wx(p.x), 0, wz(p.y)); parent.add(g);
    AB.M3.shared(parent).add(MV + 'Prop_WoodenFence_Single.glb', 'fence', { raw: true, bright: { WoodTrim: 1.25 } }, { p: [g.position.x, gH(p.x, p.y), g.position.z], s: [0.27, 0.42, 0.6] });
    return g;
  }
  function standingStone(parent, p, i) {
    const h = (p.h / 30) * 0.9, g = new THREE.Group(); g.position.set(wx(p.x), 0, wz(p.y)); g.rotation.y = i * 0.7; parent.add(g);
    put(g, K.roundedBox(0.42, h, 0.28, 0.1, 4), PAL.stone[2], [0, h / 2 - 0.04, 0], [0, 0, (i % 2 ? 0.06 : -0.05)]);
    const rune = new THREE.MeshStandardMaterial({ color: '#2c3e50', emissive: PAL.mana, emissiveIntensity: 0, roughness: 0.6 });
    decal(g, 0.12, 0.3, 0.03, rune, [0, h * 0.55, 0.145]);
    return rune;
  }

  function blackMonolith(parent, p) {
    const g = new THREE.Group(); g.position.set(wx(p.x), 0, wz(p.y)); parent.add(g);
    put(g, loft(ring(0.95, 0.95, 0.14, 6), [...lip(0.06, 0.12), [0, 0, Math.PI / 2]]), '#231f2e');
    put(g, K.roundedBox(0.56, 1.85, 0.36, 0.08, 4), '#17131f', [0, 0.96, 0], [0, 0.18, 0]);
    const fissure = new THREE.MeshStandardMaterial({ color: '#421622', emissive: PAL.mana, emissiveIntensity: 1.8, roughness: 0.4 });
    decal(g, 0.1, 1.15, 0.04, fissure, [0, 1.0, 0.17]);
    return { g, fissure };
  }

  // instanced trees from the Kenney Nature Kit (CC0, models/nature/kn_*): broadleaf kinds in the village and the
  // woods, pines in the Ashwood. Each kind is one instanced mesh per material; the leaves take the zone's own
  // colour per tree (autumn, dark, blighted), the bark keeps the kit's. Falls back to nothing until a model loads.
  const ROUND = ['tree_default', 'tree_oak', 'tree_fat', 'tree_simple', 'tree_detailed'], PINE = ['tree_pineRoundA', 'tree_pineRoundC', 'tree_pineTallA', 'tree_cone'];
  function forest(parent, trees) {
    const kinds = {};
    const leaf = (t) => t.blighted ? (t.pine ? '#2c2338' : '#1f1a26') : t.col ? t.col : t.dark ? PAL.leaf[3] : t.pine ? PAL.leaf[1] : PAL.leaf[t.hue < 0.33 ? 2 : 0];
    const spot = (t, k) => ({ p: [wx(t.x), gH(t.x, t.y), wz(t.y)], r: [0, t.hue * 6, 0], s: t.s * (t.pine ? 1 : 0.95) * k, c: leaf(t) });
    trees.forEach((t, i) => {
      const set = t.pine ? PINE : ROUND, n = Math.abs(Math.round(t.x * 0.37 + t.y * 0.61 + i * 0.13)) % set.length, name = set[n];
      (kinds[name] = kinds[name] || { name, pine: !!t.pine, ts: [] }).ts.push(t);
    });
    const hs = Object.values(kinds).map(kd => ({ kd, h: AB.M3.instances(parent, 'models/nature/kn_' + kd.name + '.glb', kd.ts.map(t => spot(t, 1)),
      { h: kd.pine ? 1.85 : 1.7, tint: /^leafs/, lift: 1.15, recolor: { woodBark: PAL.trunk, woodBarkDark: '#6a4a36' } }) }));
    // cutaway: trees standing between the lens and the action sink down to stumps so the player is never hidden
    function cut(cx, cz, r = 3.2) {
      const k = (t) => { const x = wx(t.x) - cx, z = wz(t.y) - cz; if (z < -0.6) return 1; const d = Math.hypot(x * 0.8, z * 0.55); return 0.25 + 0.75 * K.smooth(r * 0.6, r, d); };
      hs.forEach(({ kd, h }) => h.setAll((it, i) => { const t = kd.ts[i], o = spot(t, k(t)); it.s = o.s; return it; }));
    }
    return { cut, ready: Promise.all(hs.map(x => x.h.ready)) };
  }
  // foraged herbs, each a small plant that sits in the world: Silverleaf (a silvery rosette with white flowers),
  // Duskberry (a dark leafy bush hung with purple berries), Bellcap (a cluster of red, white-spotted mushrooms).
  // Instanced by part; slots[j] lists [mesh, index, matrix] for herb j so a picked one can be hidden.
  // spark: two billboard stars per herb that render3d blinks now and then so they are easy to spot.
  function herbs(parent, list) {
    const leafG = new THREE.SphereGeometry(1, 10, 6); leafG.scale(0.36, 0.09, 1); leafG.translate(0, 0, 1);
    const stemG = new THREE.CylinderGeometry(0.5, 0.65, 1, 6); stemG.translate(0, 0.5, 0);
    const ballG = new THREE.SphereGeometry(1, 12, 8);
    const capG = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const parts = { leaf: [leafG, 0.75], stem: [stemG, 0.8], clump: [ballG, 0.85], bead: [ballG, 0.3], cap: [capG, 0.5] };
    const items = {}; Object.keys(parts).forEach(k => items[k] = []);
    const slots = list.map(() => []), sparkAt = [];
    const HS = 1.6; // plant scale: big enough to read at the play camera next to Kayden
    const rr = K.rng(5), root = new THREE.Object3D(), o = new THREE.Object3D(); o.rotation.order = 'YXZ';
    const add = (j, part, pos, rot, sc, col) => {
      o.position.set(pos[0], pos[1], pos[2]); o.rotation.set(rot ? rot[0] : 0, rot ? rot[1] : 0, rot ? rot[2] : 0);
      if (typeof sc === 'number') o.scale.setScalar(sc); else o.scale.set(sc[0], sc[1], sc[2]);
      o.updateMatrix(); items[part].push({ j, m: new THREE.Matrix4().multiplyMatrices(root.matrix, o.matrix), c: new THREE.Color(col) });
    };
    const pick = (a) => a[Math.floor(rr.range(0, a.length * 0.999))];
    list.forEach((h, j) => {
      root.position.set(wx(h.x), gH(h.x, h.y), wz(h.y)); root.rotation.set(0, rr.range(0, 6.283), 0); root.scale.setScalar(HS); root.updateMatrix();
      let top = 0.3;
      if (h.k === 0) {
        // Silverleaf: an outer rosette of grey-green leaves, an upright silvery heart, three white flowers
        for (let i = 0; i < 8; i++) add(j, 'leaf', [0, 0.012, 0], [-rr.range(0.3, 0.55), i / 8 * 6.283 + rr.range(-0.2, 0.2), 0], rr.range(0.07, 0.09), i % 2 ? '#a9c3a3' : '#8aae86');
        for (let i = 0; i < 5; i++) add(j, 'leaf', [0, 0.02, 0], [-rr.range(0.85, 1.1), i / 5 * 6.283 + 0.4, 0], rr.range(0.05, 0.06), '#d3e3cf');
        for (let f = 0; f < 3; f++) {
          const a = f / 3 * 6.283 + rr.range(-0.3, 0.3), d = rr.range(0.03, 0.06), x = Math.cos(a) * d, z = Math.sin(a) * d, ht = rr.range(0.15, 0.23);
          add(j, 'stem', [x, 0, z], null, [0.012, ht, 0.012], '#86a77e');
          for (let p = 0; p < 5; p++) { const b = p / 5 * 6.283; add(j, 'bead', [x + Math.cos(b) * 0.022, ht, z + Math.sin(b) * 0.022], null, [0.018, 0.011, 0.018], '#f6f7ff'); }
          add(j, 'bead', [x, ht + 0.006, z], null, 0.011, '#f2c94c');
          top = Math.max(top, ht + 0.08);
        }
      } else if (h.k === 1) {
        // Duskberry: low leaves, a mound of dark foliage, berries in little bunches across the top
        for (let i = 0; i < 5; i++) add(j, 'leaf', [0, 0.01, 0], [-0.2, i / 5 * 6.283 + rr.range(-0.3, 0.3), 0], rr.range(0.06, 0.075), '#4a7541');
        for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + rr.range(-0.3, 0.3), d = rr.range(0.05, 0.09), s = rr.range(0.065, 0.09); add(j, 'clump', [Math.cos(a) * d, s * 0.75, Math.sin(a) * d], null, [s, s * 0.85, s], pick(['#3c6838', '#4c7a44', '#335e36'])); }
        add(j, 'clump', [0, 0.13, 0], null, [0.08, 0.07, 0.08], '#467340');
        for (let b = 0; b < 4; b++) {
          const a = rr.range(0, 6.283), pp = rr.range(0.45, 1.25), cx = Math.cos(a) * Math.sin(pp) * 0.12, cy = 0.09 + Math.cos(pp) * 0.11, cz = Math.sin(a) * Math.sin(pp) * 0.12;
          for (let i = 0; i < 3; i++) add(j, 'bead', [cx + rr.range(-0.02, 0.02), cy + rr.range(-0.015, 0.015), cz + rr.range(-0.02, 0.02)], null, rr.range(0.02, 0.027), pick(['#5b2b7a', '#7b3f9e', '#4a2266']));
        }
        top = 0.32;
      } else {
        // Bellcap: two or three toadstools of different sizes with pale gills and white spots, a tuft of grass
        for (let i = 0; i < 4; i++) add(j, 'leaf', [rr.range(-0.04, 0.04), 0.01, rr.range(-0.04, 0.04)], [-rr.range(0.9, 1.2), rr.range(0, 6.283), 0], rr.range(0.045, 0.06), '#6f9a5a');
        const shrooms = [[0, 0, 0.16, 0.075], [0.075, 0.035, 0.1, 0.052], [-0.06, 0.055, 0.07, 0.038]];
        shrooms.forEach(([x, z, ht, r], n) => {
          if (n === 2 && rr.chance(0.35)) return;
          x += rr.range(-0.01, 0.01); z += rr.range(-0.01, 0.01); ht *= rr.range(0.9, 1.1);
          const cy = ht - r * 0.15;
          add(j, 'stem', [x, 0, z], null, [r * 0.36, ht, r * 0.36], '#efe5cc');
          add(j, 'clump', [x, cy, z], null, [r * 0.92, r * 0.1, r * 0.92], '#e2cfa8');
          add(j, 'cap', [x, cy, z], null, [r, r * 0.72, r], pick(['#c4432c', '#cf4f2e', '#b83a2a']));
          for (let s = 0; s < 4; s++) { const a = s / 4 * 6.283 + rr.range(-0.4, 0.4), pp = rr.range(0.3, 1.0); add(j, 'bead', [x + Math.sin(pp) * Math.cos(a) * r, cy + Math.cos(pp) * r * 0.72, z + Math.sin(pp) * Math.sin(a) * r], null, [r * 0.17, r * 0.08, r * 0.17], '#fff6e6'); }
        });
        top = 0.26;
      }
      sparkAt.push({ x: root.position.x, y: top * HS, z: root.position.z, per: rr.range(2.6, 4.6), off: rr.range(0, 5) });
    });
    const meshes = Object.keys(parts).filter(k => items[k].length).map(k => {
      const m = new THREE.InstancedMesh(parts[k][0], paint('#ffffff', parts[k][1]), items[k].length); m.castShadow = m.receiveShadow = true; parent.add(m);
      items[k].forEach((it, i) => { m.setMatrixAt(i, it.m); m.setColorAt(i, it.c); slots[it.j].push([m, i, it.m]); });
      return m;
    });
    // the glitter: a four-point star with a soft core, drawn additively so it blooms
    const star = K.canvasTex(64, 64, (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 20); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,248,210,0.85)'); g.addColorStop(0.6, 'rgba(255,230,160,0.25)'); g.addColorStop(1, 'rgba(255,230,160,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
      const ray = (ang, len, wd) => { ctx.save(); ctx.translate(32, 32); ctx.rotate(ang); const lg = ctx.createLinearGradient(-len, 0, len, 0); lg.addColorStop(0, 'rgba(255,240,190,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,1)'); lg.addColorStop(1, 'rgba(255,240,190,0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(0, -wd); ctx.lineTo(len, 0); ctx.lineTo(0, wd); ctx.closePath(); ctx.fill(); ctx.restore(); };
      ray(0, 31, 3.4); ray(Math.PI / 2, 31, 3.4); ray(Math.PI / 4, 16, 2.2); ray(-Math.PI / 4, 16, 2.2);
    });
    const spark = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: star, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), Math.max(1, list.length * 2));
    spark.frustumCulled = false; spark.renderOrder = 10; spark.castShadow = spark.receiveShadow = false; parent.add(spark);
    const zero = new THREE.Matrix4().makeScale(0, 0, 0), black = new THREE.Color(0, 0, 0);
    for (let i = 0; i < spark.count; i++) { spark.setMatrixAt(i, zero); spark.setColorAt(i, black); }
    return { meshes, slots, spark, sparkAt };
  }

  // characters ------------------------------------------------------
  // Kayden: a small peg in the accent red (the one thing the story follows), dark hair, a wooden sword
  function hero(parent) {
    const p = peg(parent, PAL.accent, 'hair'); p.scale.setScalar(0.85);
    const sword = new THREE.Group(); sword.position.set(0.12, 0.3, 0); p.add(sword);
    box(sword, 0.05, 0.42, 0.03, PAL.kraft, [0, 0.12, 0], 0.012); box(sword, 0.16, 0.035, 0.04, PAL.timber, [0, -0.08, 0], 0.01);
    return { g: p, sword };
  }
  function villager(parent, col, hat, scale = 1) { const p = peg(parent, col, hat); p.scale.setScalar(scale); return p; }
  function slime(parent) {
    const g = new THREE.Group(); parent.add(g);
    const mat = new THREE.MeshPhysicalMaterial({ color: PAL.slime, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.15 });
    const body = put(g, new THREE.SphereGeometry(0.3, 24, 16, 0, 6.283, 0, Math.PI * 0.62), mat, [0, 0, 0]); body.scale.set(1, 0.9, 1);
    for (const s of [-1, 1]) { put(g, new THREE.SphereGeometry(0.06, 12, 8), '#ffffff', [s * 0.1, 0.18, 0.22]); put(g, new THREE.SphereGeometry(0.032, 10, 8), PAL.dark, [s * 0.1, 0.18, 0.27]); }
    return { g, body };
  }
  function wolf(parent, boss) {
    const g = new THREE.Group(), body = new THREE.Group(); parent.add(g); g.add(body);
    const col = boss ? '#4b4c57' : PAL.wolf, light = boss ? '#8a8b96' : '#b9bac4';
    box(body, 0.9, 0.38, 0.4, col, [0, 0.5, 0], 0.16);
    box(body, 0.42, 0.34, 0.34, col, [0.55, 0.68, 0], 0.13); box(body, 0.22, 0.16, 0.2, light, [0.82, 0.62, 0], 0.06);
    const eyeMat = boss ? new THREE.MeshStandardMaterial({ color: '#ff5a4a', emissive: '#ff3a2a', emissiveIntensity: 2.5 }) : PAL.dark;
    for (const s of [-1, 1]) { put(body, new THREE.ConeGeometry(0.07, 0.18, 8), col, [0.5, 0.93, s * 0.1]); put(body, new THREE.SphereGeometry(0.035, 10, 8), eyeMat, [0.74, 0.74, s * 0.1]); }
    const legs = [];
    for (const [x, z] of [[0.3, 0.14], [0.3, -0.14], [-0.3, 0.14], [-0.3, -0.14]]) { const l = new THREE.Group(); l.position.set(x, 0.42, z); body.add(l); box(l, 0.11, 0.42, 0.11, col, [0, -0.2, 0], 0.04); legs.push(l); }
    const tail = put(body, new THREE.CylinderGeometry(0.06, 0.1, 0.42, 10), col, [-0.55, 0.62, 0], [0, 0, 1.0]);
    if (boss) { g.scale.setScalar(1.2); box(body, 0.5, 0.18, 0.44, '#2d2e36', [0.15, 0.72, 0], 0.08); }
    return { g, body, legs, tail };
  }

  // drifting Archive pages hovering around the Root Archive slab
  function floatingPages(parent) {
    const g = new THREE.Group(); parent.add(g);
    const rr = K.rng(99), sheets = [];
    const geo = new THREE.PlaneGeometry(0.45, 0.62);
    const mat = new THREE.MeshStandardMaterial({ color: '#f3ead6', emissive: '#c8323c', emissiveIntensity: 0.2, side: THREE.DoubleSide, roughness: 0.85 });
    for (let i = 0; i < 42; i++) {
      const m = new THREE.Mesh(geo, mat);
      const MW = getMW(), MD = getMD(), x = rr.range(-MW * 0.48, MW * 0.48), z = rr.range(-MD * 0.45, MD * 0.45), y = rr.range(0.4, 3.6);
      m.position.set(x, y, z);
      m.rotation.set(rr.range(-0.6, 0.6), rr.range(0, 6.28), rr.range(-0.3, 0.3));
      g.add(m);
      sheets.push({ m, x, y, z, ph: rr.range(0, 6.28), sp: rr.range(0.15, 0.4) });
    }
    return { g, tick(t) { sheets.forEach(s => { s.m.position.y = 0.5 + ((s.y + t * s.sp) % 3.6); s.m.rotation.y += 0.005; }); } };
  }

  window.AetherDiorama = { PAL, FONT, U, get MW() { return getMW(); }, get MD() { return getMD(); }, wx, wz, groundTexture, cottage, well, dummy, campfire, fence, standingStone, blackMonolith, forest, herbs, hero, villager, slime, wolf, floatingPages, helpers: { ring, loft, lip, prism, paint, lampPaint, put, box, decal, tile, ribbon, gable, windowPane, peg, tree, sign, puffs, trap, hop } };
})();
