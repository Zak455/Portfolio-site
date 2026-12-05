// Aetherbound: multi-zone world builder (Thornwick, Greyhollow, Ostrel, Ash Roads, Root Archive).
(function () {
  const T = AB.TILE;
  let W = 92, H = 64;
  const G = 0, PATH = 1, WATER = 2, BRIDGE = 3, FIELD = 4, FOREST = 5, STONE = 6, BANK = 7, YARD = 8, GARDEN = 9, VOID = 10;

  // Seeded RNG so each world is deterministic.
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  const world = {
    W, H, zone: 'thornwick', theme: 'normal', expanded: false,
    tiles: new Uint8Array(W * H), trees: [], buildings: [], props: [],
    herbs: [], deadTrees: [], tracks: [], seals: [], colliders: [],
    well: null, dummy: null, campfire: null, blackMonolith: null,
  };
  function setSize(w, h) {
    W = w; H = h;
    world.W = w; world.H = h;
    if (world.tiles.length !== w * h) world.tiles = new Uint8Array(w * h);
    if (!world.hgt || world.hgt.length !== w * h) world.hgt = new Float32Array(w * h);
  }
  world.CIRCLE = { x: 77 * T, y: 45 * T, r: 5.5 * T };
  world.HOME = { x: 21.5 * T, y: 15.6 * T };

  const idx = (x, y) => y * W + x;
  const setT = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) world.tiles[idx(x, y)] = v; };
  world.tileAt = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? -1 : world.tiles[idx(x, y)];
  // every zone lays its own river (or none): riverFn is swapped by the zone builder
  const defaultRiver = (y) => 45 + Math.sin(y * 0.18) * 1.6 + Math.sin(y * 0.05 + 1) * 1.2;
  let riverFn = defaultRiver;
  function riverX(y) { return riverFn(y); }
  world.riverX = riverX;

  function line(points, half, v, under) {
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, y0] = points[i], [x1, y1] = points[i + 1];
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
      for (let k = 0; k <= n; k++) {
        const px = x0 + (x1 - x0) * k / n, py = y0 + (y1 - y0) * k / n;
        for (let dy = -half; dy <= half; dy++) for (let dx = -half; dx <= half; dx++) {
          const tx = Math.round(px + dx), ty = Math.round(py + dy);
          const cur = world.tileAt(tx, ty);
          if (cur === -1) continue;
          if (under && cur === WATER) continue;
          setT(tx, ty, v);
        }
      }
    }
  }

  function resetLists() {
    world.tiles.fill(G);
    world.trees = []; world.buildings = []; world.props = [];
    world.herbs = []; world.deadTrees = []; world.tracks = [];
    world.seals = []; world.colliders = [];
    world.well = null; world.dummy = null; world.campfire = null; world.blackMonolith = null;
    world.noRiver = false; world.bridgeRows = []; world.lamps = null; world.canyonX = null; riverFn = defaultRiver;
    world.hgt.fill(0); world.ramps = []; world.cliffs = []; world.caches = []; world.bridgeH = 0;
    world.life = null;
  }

  // ---------- height: terraces, cliffs and ramps ----------
  // Heights are in 3D model units; one terrace step is LV. Flat tiles keep one height; a ramp is a rectangle that
  // rises along one axis ('n' = rises as you walk north). Where two neighbouring tiles meet at different heights
  // the edge becomes a cliff: a wall for walking, a rock face in 3D.
  const LV = 0.95; world.LV = LV;
  world.hgt = new Float32Array(W * H); world.ramps = []; world.cliffs = []; world.caches = [];
  function raiseRect(x0, y0, x1, y1, lv) { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (x >= 0 && y >= 0 && x < W && y < H) world.hgt[idx(x, y)] = lv * LV; }
  function raiseBlob(cx, cy, r, lv, wob, seed) {
    for (let y = Math.floor(cy - r - 3); y <= cy + r + 3; y++) for (let x = Math.floor(cx - r - 3); x <= cx + r + 3; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, a = Math.atan2(dy, dx);
      const rr = r + (wob ? Math.sin(a * 3 + (seed || 0)) * wob + Math.sin(a * 5 + (seed || 0) * 2) * wob * 0.5 : 0);
      if (Math.hypot(dx, dy) < rr) world.hgt[idx(x, y)] = lv * LV;
    }
  }
  function raiseWhere(fn, lv) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (fn(x, y)) world.hgt[idx(x, y)] = lv * LV; }
  function ramp(x0, y0, x1, y1, dir, lv0, lv1) {
    const r = { x0, y0, x1, y1, dir, h0: lv0 * LV, h1: lv1 * LV };
    world.ramps.push(r);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (x >= 0 && y >= 0 && x < W && y < H) world.hgt[idx(x, y)] = (r.h0 + r.h1) / 2;
    return r;
  }
  function rampAt(tx, ty) { for (const r of world.ramps) if (tx >= r.x0 && tx < r.x1 && ty >= r.y0 && ty < r.y1) return r; return null; }
  world.rampAt = rampAt;
  // the surface height of tile (tx, ty) at fraction (fx, fy) inside it
  function surf(tx, ty, fx, fy) {
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) return 0;
    if (world.tiles[idx(tx, ty)] === VOID) return 0;      // the void has no floor: raised walkways show their edges
    const r = rampAt(tx, ty);
    if (!r) return world.hgt[idx(tx, ty)];
    const X = tx + fx, Y = ty + fy;
    const k = r.dir === 'n' ? (r.y1 - Y) / (r.y1 - r.y0) : r.dir === 's' ? (Y - r.y0) / (r.y1 - r.y0) : r.dir === 'e' ? (X - r.x0) / (r.x1 - r.x0) : (r.x1 - X) / (r.x1 - r.x0);
    return r.h0 + (r.h1 - r.h0) * Math.max(0, Math.min(1, k));
  }
  world.surf = surf;
  world.heightAt = function (px, py) {
    const fx = px / T, fy = py / T, tx = Math.floor(fx), ty = Math.floor(fy);
    return surf(tx, ty, fx - tx, fy - ty);
  };
  // find every edge between tiles of different height: a collider for walking, a face record for the 3D cliff
  function buildCliffs() {
    world.cliffs = [];
    const open = (t) => t === WATER || t === VOID, isBr = (x, y) => world.tileAt(x, y) === BRIDGE;
    const TH = 0.04, runs = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (x + 1 < W) {
        const a0 = surf(x, y, 1, 0), a1 = surf(x, y, 1, 1), b0 = surf(x + 1, y, 0, 0), b1 = surf(x + 1, y, 0, 1);
        if ((Math.abs(a0 - b0) > TH || Math.abs(a1 - b1) > TH) && !isBr(x, y) && !isBr(x + 1, y)) {
          const am = surf(x, y, 1, 0.5), bm = surf(x + 1, y, 0, 0.5);
          world.cliffs.push({ x0: x + 1, y0: y, x1: x + 1, y1: y + 1, top0: Math.max(a0, b0), bot0: Math.min(a0, b0), top1: Math.max(a1, b1), bot1: Math.min(a1, b1), nx: am > bm ? 1 : -1, ny: 0 });
          if (!open(world.tileAt(x, y)) && !open(world.tileAt(x + 1, y))) runs.push(['v', x + 1, y]);
        }
      }
      if (y + 1 < H) {
        const a0 = surf(x, y, 0, 1), a1 = surf(x, y, 1, 1), b0 = surf(x, y + 1, 0, 0), b1 = surf(x, y + 1, 1, 0);
        if ((Math.abs(a0 - b0) > TH || Math.abs(a1 - b1) > TH) && !isBr(x, y) && !isBr(x, y + 1)) {
          const am = surf(x, y, 0.5, 1), bm = surf(x, y + 1, 0.5, 0);
          world.cliffs.push({ x0: x, y0: y + 1, x1: x + 1, y1: y + 1, top0: Math.max(a0, b0), bot0: Math.min(a0, b0), top1: Math.max(a1, b1), bot1: Math.min(a1, b1), nx: 0, ny: am > bm ? 1 : -1 });
          if (!open(world.tileAt(x, y)) && !open(world.tileAt(x, y + 1))) runs.push(['h', x, y + 1]);
        }
      }
    }
    // merge neighbouring edge pieces into longer walls
    const key = (k, a, b) => k + a + ',' + b, have = new Set(runs.map(r => key(r[0], r[1], r[2]))), used = new Set();
    const th = 5;
    for (const [k, a, b] of runs) {
      if (used.has(key(k, a, b))) continue;
      if (k === 'h') {
        let e = a; while (have.has(key('h', e + 1, b))) { e++; used.add(key('h', e, b)); }
        world.colliders.push({ type: 'rect', cliff: true, x: a * T - 2, y: b * T - th / 2, w: (e - a + 1) * T + 4, h: th });
      } else {
        let e = b; while (have.has(key('v', a, e + 1))) { e++; used.add(key('v', a, e)); }
        world.colliders.push({ type: 'rect', cliff: true, x: a * T - th / 2, y: b * T - 2, w: th, h: (e - b + 1) * T + 4 });
      }
      used.add(key(k, a, b));
    }
  }

  function addBridgeAndRails(cyTile) {
    world.bridgeRows.push(cyTile);
    const bx = riverX(cyTile) * T, cy = (cyTile + 0.5) * T, half = 3.3 * T, inner = 0.72 * T + 9;
    for (let x = Math.floor(riverX(cyTile) - 3); x <= Math.ceil(riverX(cyTile) + 3); x++) {
      for (let y = cyTile - 1; y <= cyTile + 1; y++) setT(x, y, BRIDGE);
    }
    world.colliders.push({ type: 'rect', x: bx - half, y: cy - inner - 20, w: half * 2, h: 20 });
    world.colliders.push({ type: 'rect', x: bx - half, y: cy + inner, w: half * 2, h: 20 });
  }

  function addStandingCircle(cxTile, cyTile, count) {
    world.CIRCLE = { x: cxTile * T, y: cyTile * T, r: 5.5 * T };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - cxTile, y + 0.5 - cyTile);
      if (d < 5.6) setT(x, y, STONE);
    }
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2;
      const s = { type: 'stone', x: (cxTile + Math.cos(a) * 4.6) * T, y: (cyTile + Math.sin(a) * 4.0) * T, r: 12, h: 30 + (i % 3) * 8 };
      world.props.push(s);
      world.colliders.push({ type: 'circle', x: s.x, y: s.y, r: 11 });
    }
  }

  function scatterTrees(r, pineChance, denseEast, borderRate, forestRate, villageRate) {
    const blocked = (x, y) => {
      const t = world.tileAt(x, y);
      if (t !== G && t !== FOREST) return true;
      for (const b of world.buildings) if (x * T > b.x - 40 && x * T < b.x + b.w + 40 && y * T > b.y - 50 && y * T < b.y + b.h + 50) return true;
      for (const p of world.props) if (Math.hypot(p.x - x * T, p.y - y * T) < 64) return true;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (world.tileAt(x + dx, y + dy) === PATH || world.tileAt(x + dx, y + dy) === BRIDGE) return true;
      return false;
    };
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const border = x < 6 || y < 7 || x > W - 4 || y > H - 5;
      const forest = world.tileAt(x, y) === FOREST;
      const village = !forest && !border;
      let p = border ? borderRate : forest ? (x > 62 ? denseEast : forestRate) : villageRate;
      if (village && (x > 39 && x < 43)) p = Math.max(villageRate, 0.05);
      if (r() < p && !blocked(x, y)) {
        const tx = (x + 0.2 + r() * 0.6) * T, ty = (y + 0.2 + r() * 0.6) * T;
        const pine = forest && r() < pineChance;
        const blighted = !!(world.expanded && (x > 84 || y > 54));
        world.trees.push({ x: tx, y: ty, s: 0.8 + r() * 0.5, pine, dark: forest && x > 62, blighted, hue: r() });
      }
    }
    world.trees.forEach(t => world.colliders.push({ type: 'circle', x: t.x, y: t.y, r: 9 * t.s }));
  }

  function scatterHerbs(r, count) {
    const kinds = ['Silverleaf', 'Duskberry', 'Bellcap'];
    let tries = 0;
    while (world.herbs.length < count && tries++ < 3000) {
      const x = 7 + Math.floor(r() * (W - 12)), y = 8 + Math.floor(r() * (H - 14));
      const t = world.tileAt(x, y);
      if (t !== G && t !== FOREST) continue;
      if (t === G && !(x < 10 || y > 33 || x > 38 || y < 10)) continue;
      const hx = (x + 0.5) * T, hy = (y + 0.5) * T;
      if (world.trees.some(tr => Math.hypot(tr.x - hx, tr.y - hy) < 24)) continue;
      world.herbs.push({ x: hx, y: hy, kind: kinds[world.herbs.length % 3], k: world.herbs.length % 3, alive: true, regrow: 0 });
    }
  }

  function buildThornwick(expanded) {
    const r = rng(2026);
    world.expanded = !!expanded;
    world.HOME = { x: 21.5 * T, y: 15.6 * T };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) setT(x, y, x > riverX(y) + 3 ? FOREST : G);
    for (let y = 0; y < H; y++) {
      const rx = riverX(y);
      for (let x = Math.floor(rx - 3); x <= Math.ceil(rx + 3); x++) {
        const d = Math.abs(x - rx);
        if (d < 1.6) setT(x, y, WATER); else if (d < 2.6) setT(x, y, BANK);
      }
    }
    for (let y = 31; y < 40; y++) for (let x = 8; x < 16; x++) setT(x, y, FIELD);
    for (let y = 22; y < 28; y++) for (let x = 13; x < 19; x++) setT(x, y, YARD);
    for (let y = 16; y < 20; y++) for (let x = 22; x < 27; x++) setT(x, y, GARDEN);
    line([[6, 21], [20, 21], [36, 21], [42, 21]], 0, PATH);
    line([[21, 14], [21, 21], [21, 31]], 0, PATH);
    line([[21, 25], [18, 25]], 0, PATH);
    line([[29, 20], [29, 21]], 0, PATH);
    line([[33, 13], [33, 21]], 0, PATH);
    line([[28, 21], [28, 26], [30, 26]], 0, PATH);
    addBridgeAndRails(21);
    line([[48, 21], [55, 22], [60, 27], [64, 33], [70, 38], [74, 43]], 0, PATH, true);
    addStandingCircle(77, 45, 9);

    if (expanded) {
      line([[21, 14], [21, 4]], 0, PATH);
      line([[21, 31], [21, 51], [42, 51]], 0, PATH);
      addBridgeAndRails(51);
      line([[48, 51], [66, 56], [84, 56], [96, 52], [99, 41]], 0, PATH, true);
      line([[81, 45], [91, 44], [99, 41]], 0, PATH, true);
      for (let y = 36; y <= 46; y++) for (let x = 94; x <= 105; x++) {
        if (Math.hypot(x + 0.5 - 99.5, y + 0.5 - 41.0) < 3.8) setT(x, y, STONE);
      }
    }

    const B = (x, y, w, h, roof, name) => world.buildings.push({ x: x * T, y: y * T, w: w * T, h: h * T, roof, name });
    B(18, 10, 7, 4, '#5d2a26', 'Break house');
    B(30, 10, 5, 3, '#4b3a2a', "Hesk's shed");
    B(27, 17, 4, 3, '#5a4630', 'Mill house');
    B(11, 16, 4, 3, '#4a3d33', 'House');
    B(35, 23, 4, 3, '#4f3330', 'House');
    B(11, 27, 4, 3, '#43392d', 'House');
    B(36, 14, 4, 3, '#55372b', 'House');
    if (expanded) {
      B(16, 4, 4, 3, '#3c3b46', 'North Watchtower');
      B(24, 44, 5, 3, '#5a352a', 'Timber Tavern');
      B(32, 46, 4, 3, '#3e3d42', 'Smithy');
    }
    world.buildings.forEach(b => world.colliders.push({ type: 'rect', x: b.x + 4, y: b.y + 18, w: b.w - 8, h: b.h - 18 }));

    const P = (type, tx, ty, extra) => { const p = Object.assign({ type, x: tx * T, y: ty * T }, extra || {}); world.props.push(p); return p; };
    world.well = P('well', 27.5, 23.5, { r: 30 });
    world.dummy = P('dummy', 17.5, 24.5, { r: 10, hp: 9999, hitFlash: 0 });
    world.campfire = P('campfire', 31.5, 26.2, { r: 10 });
    if (expanded) {
      world.blackMonolith = P('monolith', 99.5, 41.0, { r: 16, h: 46 });
      for (let i = 0; i < 4; i++) {
        const a = (i + 0.5) / 4 * Math.PI * 2;
        P('stone', 99.5 + Math.cos(a) * 3.6, 41.0 + Math.sin(a) * 3.2, { r: 11, h: 28 });
      }
    }
    world.props.filter(p => p.r).forEach(p => world.colliders.push({ type: 'circle', x: p.x, y: p.y, r: p.r }));
    for (let x = 8; x < 16; x++) { P('fence', x + 0.5, 30.6); P('fence', x + 0.5, 40.3); }

    scatterTrees(r, 0.55, 0.3, 0.55, 0.17, 0.015);
    const deadSpots = [[51, 13], [53, 17], [56, 12], [50, 30], [8, 13], [9, 24], [40, 30], [58, 18]];
    if (expanded) deadSpots.push([28, 55], [60, 58], [89, 34], [94, 56]);
    deadSpots.forEach(([x, y]) => {
      const d = { x: (x + 0.5) * T, y: (y + 0.5) * T, hp: 3, alive: true };
      world.deadTrees.push(d);
      world.colliders.push({ type: 'circle', x: d.x, y: d.y, r: 9, dead: d });
    });
    scatterHerbs(r, expanded ? 48 : 34);

    const trail = [[49, 21], [55, 22], [60, 27], [64, 33], [70, 38], [74, 43]];
    for (let i = 0; i < trail.length - 1; i++) {
      const [x0, y0] = trail[i], [x1, y1] = trail[i + 1];
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5);
      for (let k = 0; k < n; k++) {
        const px = (x0 + (x1 - x0) * k / n + 0.5) * T, py = (y0 + (y1 - y0) * k / n + 0.5) * T;
        world.tracks.push({ x: px + (k % 2 ? 6 : -6), y: py, a: Math.atan2(y1 - y0, x1 - x0), seen: false });
      }
    }
  }

  // ---------- shared helpers for the hand-laid zones ----------
  const fillR = (x0, y0, x1, y1, v) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) setT(x, y, v); };
  function blob(cx, cy, r, v, wob, seed) {
    for (let y = Math.floor(cy - r - 3); y <= cy + r + 3; y++) for (let x = Math.floor(cx - r - 3); x <= cx + r + 3; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, a = Math.atan2(dy, dx);
      const rr = r + (wob ? Math.sin(a * 3 + (seed || 0)) * wob + Math.sin(a * 5 + (seed || 0) * 2) * wob * 0.5 : 0);
      if (Math.hypot(dx, dy) < rr) setT(x, y, v);
    }
  }
  function carveRiver() {
    for (let y = 0; y < H; y++) {
      const rx = riverX(y);
      for (let x = Math.floor(rx - 3); x <= Math.ceil(rx + 3); x++) {
        const d = Math.abs(x - rx);
        if (d < 1.6) setT(x, y, WATER); else if (d < 2.6) setT(x, y, BANK);
      }
    }
  }
  const Bld = (x, y, w, h, roof, name) => world.buildings.push({ x: x * T, y: y * T, w: w * T, h: h * T, roof, name });
  const Prop = (type, tx, ty, extra) => { const p = Object.assign({ type, x: tx * T, y: ty * T }, extra || {}); world.props.push(p); return p; };
  // a stone wall along a row or a column, in 2-tile pieces (so 2D culling and sorting stay right); the tiles under it turn to stone
  function wall(x0, y0, x1, y1, skip) {
    const horiz = y0 === y1, a = horiz ? x0 : y0, b = horiz ? x1 : y1, th = 0.7 * T;
    for (let s = a; s < b; s += 2) {
      const e = Math.min(b, s + 2);
      if (skip && skip(s, e)) continue;
      for (let k = s; k < e; k++) setT(horiz ? k : x0, horiz ? y0 : k, STONE);
      const p = horiz
        ? { type: 'wall', x: (s + e) / 2 * T, y: (y0 + 0.5) * T + th / 2, w: (e - s) * T, d: th }
        : { type: 'wall', x: (x0 + 0.5) * T, y: e * T, w: th, d: (e - s) * T };
      world.props.push(p);
      world.colliders.push({ type: 'rect', x: p.x - p.w / 2, y: p.y - p.d, w: p.w, d: p.d, h: p.d });
    }
  }
  const rock = (tx, ty, s) => Prop('rock', tx, ty, { r: 12 * (s || 1), s: s || 1 });
  function finishColliders() {
    world.buildings.forEach(b => world.colliders.push({ type: 'rect', x: b.x + 4, y: b.y + 18, w: b.w - 8, h: b.h - 18 }));
    world.props.filter(p => p.r).forEach(p => world.colliders.push({ type: 'circle', x: p.x, y: p.y, r: p.r }));
  }
  function plantTree(tx, ty, pine, s) {
    const t = { x: tx * T, y: ty * T, s: s || 0.9, pine: !!pine, dark: false, blighted: false, hue: (tx * 7 + ty * 3) % 10 / 10 };
    world.trees.push(t); return t;
  }
  function deadTreesAt(spots) {
    spots.forEach(([x, y]) => {
      if (world.tileAt(x, y) === VOID || world.tileAt(x, y) === WATER) return;
      const d = { x: (x + 0.5) * T, y: (y + 0.5) * T, hp: 3, alive: true };
      world.deadTrees.push(d);
      world.colliders.push({ type: 'circle', x: d.x, y: d.y, r: 9, dead: d });
    });
  }

  // set dressing kit
  const crate = (tx, ty, s) => Prop('crate', tx, ty, { r: 10 * (s || 1), s: s || 1 });
  const barrel = (tx, ty) => Prop('barrel', tx, ty, { r: 9 });
  const banner = (tx, ty, col) => Prop('banner', tx, ty, { col });
  const timber = (tx, ty) => Prop('timber', tx, ty, { r: 7 });
  const cart = (tx, ty) => Prop('cart', tx, ty, { r: 14 });
  function rail(pts) { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]]; world.props.push({ type: 'rail', x0: a[0] * T, y0: a[1] * T, x1: b[0] * T, y1: b[1] * T, x: (a[0] + b[0]) / 2 * T, y: Math.max(a[1], b[1]) * T, w: Math.abs(a[0] - b[0]) * T + T }); } }
  // low dry-stone field walls: knee high, they block like a fence but the tiles under them stay grass
  function dyke(x0, y0, x1, y1, skip) {
    const horiz = y0 === y1, a = horiz ? x0 : y0, b = horiz ? x1 : y1, th = 0.45 * T;
    for (let s = a; s < b; s += 2) {
      const e = Math.min(b, s + 2);
      if (skip && skip(s, e)) continue;
      const p = horiz
        ? { type: 'dyke', x: (s + e) / 2 * T, y: (y0 + 0.5) * T + th / 2, w: (e - s) * T, d: th }
        : { type: 'dyke', x: (x0 + 0.5) * T, y: e * T, w: th, d: (e - s) * T };
      world.props.push(p);
      world.colliders.push({ type: 'rect', x: p.x - p.w / 2, y: p.y - p.d, w: p.w, d: p.d, h: p.d });
    }
  }
  function cache(id, tx, ty, label, xp, herbs) { const c = { id, x: tx * T, y: ty * T, label, xp: xp || 60, herbs: herbs || 3 }; world.caches.push(c); Prop('cache', tx, ty, { id, r: 10 }); return c; }

  // Greyhollow: the border fort on its stone terrace, a switchback road up the quarry shelves to the mine,
  // a river gorge with a high bridge, and the Stag's knoll in the blighted wood beyond
  function buildGreyhollow() {
    const r = rng(3012);
    riverFn = (y) => 72 + Math.sin(y * 0.12) * 2.2 + Math.sin(y * 0.04 + 2) * 1.4;
    world.HOME = { x: 19.5 * T, y: 47.5 * T };
    // terrace edges are laid out as clean steps, not noise: long straight runs with a few deliberate jogs
    const ridgeEdge = (x) => x < 30 ? 7 : x < 46 ? 8 : 7;
    const shelfEdge = (x) => x < 27 ? 16 : x < 38 ? 18 : x < 50 ? 17 : 18;
    const eastEdge = (y) => y < 30 ? 60 : y < 50 ? 61 : 60;
    // ground and tile types
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) setT(x, y, x > riverX(y) + 3 ? FOREST : G);
    for (let x = 20; x < 66; x++) for (let y = 0; y < shelfEdge(x); y++) setT(x, y, y < ridgeEdge(x) ? STONE : G);
    blob(40, 12, 4.5, STONE, 0.8, 1); blob(50, 14, 3.2, STONE, 0.6, 2); blob(30, 11, 2.6, STONE, 0.5, 3);
    carveRiver();
    fillR(9, 33, 34, 56, YARD);
    // heights: valley 0, fort terrace 1, quarry shelf 1, ridge 2, east plateau 1, gorge 0, knoll 2
    raiseWhere((x, y) => x < 7 && y < 24 || x < 20 && y < 12 + Math.sin(x * 0.6) * 2, 1);   // wooded rise framing the north-west
    raiseWhere((x, y) => x >= 20 && x < 66 && y < shelfEdge(x), 1);
    raiseWhere((x, y) => x >= 22 && x < 64 && y < ridgeEdge(x), 2);
    raiseWhere((x, y) => x >= eastEdge(y), 1);
    raiseRect(7, 31, 36, 58, 1);
    raiseRect(61, 36, 65, 45, 1);
    raiseWhere((x, y) => Math.abs(x + 0.5 - riverX(y)) < 2.6, 0);
    raiseBlob(85, 48, 7, 2, 0, 0); raiseRect(78, 45, 81, 51, 2);
    // ramps and stairs
    ramp(18, 26, 22, 31, 's', 0, 1);          // fort north gate
    ramp(36, 42, 41, 47, 'w', 0, 1);          // fort east gate
    raiseRect(29, 15, 34, 19, 1); ramp(29, 19, 34, 24, 'n', 0, 1);    // valley up to the quarry shelf
    raiseRect(52, 3, 57, 7, 2); ramp(52, 7, 57, 12, 'n', 1, 2);       // shelf up to the mine terrace
    raiseRect(22, 3, 26, 8, 2); ramp(22, 8, 26, 19, 'n', 0, 2);       // the old stair: ridge straight down to the fort
    ramp(56, 38, 61, 43, 'e', 0, 1);          // valley up to the east plateau
    ramp(74, 46, 78, 51, 'e', 1, 2);          // up the Stag's knoll

    // roads
    line([[20, 33], [20, 46]], 0, PATH); line([[14, 44], [33, 44]], 0, PATH);
    line([[20, 31], [20, 26], [24, 24], [31, 24], [31, 18], [36, 15], [46, 13], [54, 13], [54, 6], [44, 6], [40, 5.4]], 0, PATH);
    line([[24, 7], [24, 19], [21, 25]], 0, PATH);
    line([[35, 44], [41, 44], [48, 42], [56, 40], [riverX(40) - 3, 40]], 0, PATH);
    line([[62, 40], [63, 32], [65, 28]], 0, PATH);
    addBridgeAndRails(40);
    raiseWhere((x, y) => world.tileAt(x, y) === BRIDGE, 1);
    line([[riverX(40) + 3, 40], [74, 44], [76, 48], [85, 48]], 0, PATH, true);
    addStandingCircle(85, 48, 9);

    // buildings
    Bld(11, 34, 7, 4, '#3e4856', 'March Fort');
    Bld(24, 34, 5, 3, '#4a4f5a', 'Barracks');
    Bld(11, 40, 4, 3, '#5a4c46', 'Infirmary');
    Bld(11, 49, 5, 3, '#4d4640', 'Smithy');
    Bld(26, 49, 4, 3, '#4b4540', 'Supply shed');
    Bld(36, 1, 6, 3, '#3b3842', 'Minehead');
    Bld(63, 24, 4, 3, '#4a3a2c', "Hunter's lodge");
    // fort walls with two gates
    wall(8, 32, 35, 32, (s, e) => e > 18 && s < 22);
    wall(8, 56, 35, 56);
    wall(8, 33, 8, 56);
    wall(34, 33, 34, 56, (s, e) => e > 41 && s < 47);
    // the mine cut: a tunnel mouth in the ridge face, rails and carts across the shelf
    const tn = Prop('tunnel', 40, 8.6);
    world.colliders.push({ type: 'rect', x: tn.x - 28, y: tn.y - 18, w: 56, h: 18 });
    rail([[40, 8.8], [40, 11.5], [48, 11.5], [52, 14.2]]);
    cart(40.2, 10.9); cart(45.5, 11.6);
    timber(37.2, 9.0); timber(42.8, 9.0); timber(49.5, 12.6);
    [[35.5, 9.2], [43.6, 9.4], [44.4, 10.1]].forEach(([x, y]) => crate(x, y, 0.9));
    barrel(36.6, 9.6); barrel(51, 10.6);

    world.campfire = Prop('campfire', 22.5, 45.5, { r: 10 });
    world.dummy = Prop('dummy', 28.5, 41.5, { r: 10, hp: 9999, hitFlash: 0 });
    // fort dressing
    [[30.5, 51.4], [31.4, 52.6], [29.6, 53], [17.6, 50.6], [17.8, 52]].forEach(([x, y], i) => (i % 2 ? barrel : crate)(x, y));
    [[10, 32.6], [17, 32.6], [24, 32.6], [31, 32.6]].forEach(([x, y]) => banner(x, y, '#3a4a6a'));
    banner(33.4, 40.2, '#3a4a6a'); banner(33.4, 47.8, '#3a4a6a');
    // scree on the shelf, boulders along the ridge top
    [[33, 12, 1.2], [46, 16, 0.9], [36, 16, 0.8], [57, 14, 1.0], [27.5, 13, 0.9], [59, 9, 1.1], [31.5, 9, 0.8]].forEach(([x, y, s]) => rock(x + 0.5, y + 0.5, s));
    for (let x = 27; x < 64; x += 2.4) { if (x > 33 && x < 44) continue; if (x > 51 && x < 58) continue; rock(x + r(), 1.4 + r() * 2.6, 1.0 + r() * 0.6); }
    // the secrets: a collapsed side cut, the back of the lodge, an overlook above the gorge
    [[27, 8.6, 1.0], [26.9, 10.5, 1.0], [28.1, 11.7, 1.1], [29.7, 8.3, 0.8]].forEach(([x, y, s]) => rock(x, y, s));
    cache('oreCut', 28.3, 9.7, 'Collapsed side cut', 80, 2);
    cache('lodge', 65.2, 23.3, "Behind the hunter's lodge", 60, 4);
    cache('overlook', 66.5, 58.2, 'Gorge overlook', 60, 3);

    // ---- the lived-in valley ----
    // the old chapel and its graveyard under the wooded rise, reached by a lane off the north gate road
    Bld(10, 15, 4, 3, '#4a4650', 'Chapel');
    line([[20, 28], [17, 26.5], [12.5, 26.5], [12.5, 18]], 0, PATH);
    dyke(8, 20, 17, 20, (s, e) => s < 14 && e > 11); dyke(8, 25, 17, 25, (s, e) => s < 14 && e > 11);
    dyke(8, 20, 8, 25); dyke(17, 20, 17, 25);
    for (const y of [21.4, 23.3]) for (const x of [9.6, 10.9, 14.3, 15.6]) Prop('grave', x + (y > 22 ? 0.3 : 0), y, { r: 6, k: Math.round(x * 3 + y) % 3 });
    plantTree(16.2, 18.6, true, 1.05).dark = true; plantTree(8.8, 18.8, true, 0.9).dark = true;
    // a crofter's farmstead: house, a barley field, a sheep pen inside dry-stone walls, hay and a scarecrow
    Bld(43, 21, 4, 3, '#6a4a38', 'Croft');
    fillR(49, 23, 57, 32, FIELD);
    line([[45, 24.5], [45, 33], [44, 38], [41, 44]], 0, PATH);
    dyke(36, 27, 42, 27); dyke(36, 34, 42, 34); dyke(36, 27, 36, 34); dyke(42, 27, 42, 34, (s, e) => s < 32 && e > 30);
    Prop('hay', 47.6, 22.6, { r: 9 }); Prop('hay', 48.2, 23.9, { r: 9 }); Prop('hay', 41.2, 23.2, { r: 9 });
    Prop('scarecrow', 53, 27.5, { r: 6 }); cart(47.8, 26.2); barrel(42.6, 24.6);
    // refugees from the blighted east camp under the fort's east wall
    line([[41, 44], [41.5, 49]], 0, PATH);
    [[39, 48.9, '#7a6a52'], [42.8, 48.4, '#6a5a48'], [45.6, 50.8, '#8a7a5e'], [38.6, 53.6, '#5e5a4c'], [44.2, 54.6, '#7a6a52']].forEach(([x, y, col]) => Prop('tent', x, y, { r: 12, col }));
    Prop('firepit', 41.8, 51.6, { r: 8 }); Prop('bedroll', 40.2, 50.6); Prop('bedroll', 43.4, 52.6); Prop('wash', 39.6, 55.6, { x1: 42.4 });
    cart(47, 53); crate(46.6, 54.4, 0.9); barrel(37.6, 51.2);
    // the woodcutter's yard down in the south valley
    Bld(54, 57, 4, 3, '#5a4632', "Woodcutter's hut");
    line([[44, 55.5], [48, 58], [53, 59.4]], 0, PATH);
    Prop('logs', 48.6, 59.8, { r: 14 }); Prop('logs', 51, 61.6, { r: 14 }); Prop('block', 51.6, 58.6, { r: 6 }); Prop('sawhorse', 49.6, 57.6, { r: 7 });
    // a ruined watchtower on the plateau above the gorge: the landmark you see from the bridge
    Prop('tower', 64.5, 52.5, { r: 44 });
    [[62.6, 50.2, 0.8], [66.6, 54.6, 1.0], [63, 55.2, 0.7], [66.8, 50.4, 0.6]].forEach(([x, y, s]) => rock(x, y, s));
    line([[61, 43], [62.5, 47], [63.5, 49.6]], 0, PATH);
    // fort dressing: market stalls by the fire, the training yard, the smith's anvil, hay by the barracks
    Prop('stall', 26.2, 47.3, { r: 16, col: '#a8453a' }); Prop('stall', 30.4, 47.3, { r: 16, col: '#3a6a8a' });
    Prop('target', 31.8, 37.8, { r: 8 }); Prop('target', 31.8, 40.4, { r: 8 }); Prop('rack', 25.6, 39.4, { r: 8 });
    Prop('anvil', 13.6, 53.6, { r: 8 }); Prop('hay', 31.4, 35.2, { r: 9 }); Prop('bench', 22.5, 47.3); Prop('bench', 24.6, 45.6, { rot: 1 });
    // signposts at the forks
    Prop('sign', 40.3, 45.4, { r: 5 }); Prop('sign', 32.2, 25.2, { r: 5 }); Prop('sign', 60.4, 44, { r: 5 });
    Prop('jetty', 69.2, 30);
    finishColliders();
    world.lamps = [[17.4, 31.2], [22.6, 31.2], [35.4, 40.6], [35.4, 47.4], [16.4, 39.2], [25.5, 47.4], [38.2, 7.6], [41.8, 7.6], [45.6, 5.8], [55.2, 12.4], [61.6, 39.4], [66.2, 41.6]];

    scatterTrees(r, 0.85, 0.22, 0.48, 0.1, 0.03);
    world.trees = world.trees.filter(t => !rampAt(Math.floor(t.x / T), Math.floor(t.y / T)));
    world.colliders = world.colliders.filter(c => !(c.type === 'circle' && c.r < 20 && !c.dead && rampAt(Math.floor(c.x / T), Math.floor(c.y / T)) && !world.props.some(p => p.x === c.x && p.y === c.y)));
    const ring = []; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + 0.2; ring.push([Math.round(85 + Math.cos(a) * 6.6), Math.round(48 + Math.sin(a) * 6.2)]); }
    deadTreesAt(ring.concat([[44, 35], [52, 50], [61, 48], [50, 46.5], [19, 22]]));
    // autumn on the highland: the broadleaf trees turn; the firs and the blighted wood stay as they are
    const AUT = ['#c8642a', '#d89a34', '#a8452c', '#7f8a3a', '#b8782a', '#e0b04a'];
    world.trees.forEach(t => { if (!t.pine && !t.blighted && !t.dark) t.col = AUT[Math.floor(t.hue * AUT.length * 0.999)]; });
    scatterHerbs(r, 18);
    // who lives here (tile coordinates; all of it is visual, drawn by js/dressing.js)
    world.life = {
      leaves: ['#c8642a', '#d89a34', '#a8452c', '#e0b04a'],
      people: [
        { look: 'guard', act: 'spar', at: [26.4, 41.6], to: [27.6, 41.6] },
        { look: 'guard2', act: 'spar2', at: [27.6, 41.6], to: [26.4, 41.6] },
        { look: 'smith', act: 'smith', at: [14.5, 53.9], to: [13.6, 53.6] },
        { look: 'guard', act: 'walk', path: [[21, 33.5], [21, 43], [32, 43], [32, 45], [21, 45], [21, 54], [17, 54.6], [17, 45], [21, 45]], speed: 1.2 },
        { look: 'guard2', act: 'walk', path: [[36.5, 44.2], [41, 44.2], [48, 42.2], [56, 40.2], [61, 40.3], [56, 40.2], [48, 42.2], [41, 44.2]], speed: 1.1 },
        { look: 'guard', act: 'idle', at: [19.2, 30.4], to: [19.2, 29] },
        { look: 'guard2', act: 'idle', at: [37.4, 42.4], to: [38.4, 42.6] },
        { look: 'merchant', act: 'idle', at: [26.2, 48.1], to: [26.2, 46.5] },
        { look: 'merchant2', act: 'idle', at: [30.4, 48.1], to: [30.4, 46.5] },
        { look: 'woman', act: 'walk', path: [[16, 44.6], [24.5, 44.6], [27, 46.4], [24.5, 44.6], [20.6, 41], [16.4, 43.6]], speed: 0.8 },
        { look: 'old', act: 'walk', path: [[21.2, 36], [21.2, 42], [26, 43.2], [30.4, 46.4], [26, 43.2], [21.2, 42]], speed: 0.55 },
        { look: 'refugee', act: 'sit', at: [40.5, 51.9], to: [41.8, 51.6] },
        { look: 'refugee2', act: 'sit', at: [43.1, 52.0], to: [41.8, 51.6] },
        { look: 'refugee3', act: 'stir', at: [41.8, 50.7], to: [41.8, 51.6] },
        { look: 'child', act: 'walk', path: [[40, 50], [43.6, 50.2], [44.4, 52.4], [40.4, 53.2]], speed: 1.5, pause: 0.4 },
        { look: 'refugee', act: 'walk', path: [[41.6, 49.6], [41.2, 45.2], [37.2, 44.3], [41.2, 45.2]], speed: 0.7 },
        { look: 'farmer', act: 'hoe', rect: [49.6, 24, 56.2, 31] },
        { look: 'shepherd', act: 'idle', at: [43, 31], to: [39, 30.5], look2: true },
        { look: 'woodcutter', act: 'chop', at: [52.3, 59], to: [51.6, 58.6] },
        { look: 'mourner', act: 'kneel', at: [14.3, 22.2], to: [14.3, 21.4] },
        { look: 'old', act: 'walk', path: [[12.5, 18.8], [12.5, 25.6], [17, 26.6], [12.5, 25.6]], speed: 0.45, pause: 3 },
      ],
      sheep: { rect: [36.8, 27.8, 41.6, 33.4], n: 7 },
      hens: { at: [45.4, 25.6], n: 4 },
      crows: [[52, 33.5], [15.8, 26.8], [50, 47], [33, 20.5]],
      fires: [[41.8, 51.6]], forge: [13.2, 53.2],
    };
  }

  // Ostrel: a canal city. A tight street grid of houses in the west, the walled Order Citadel and a stone plaza in the east
  function buildOstrel() {
    const r = rng(4015);
    riverFn = (y) => 31 + Math.sin(y * 0.05) * 0.4;
    world.HOME = { x: 25.5 * T, y: 36.5 * T };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) setT(x, y, x > riverX(y) + 3 ? STONE : YARD);
    carveRiver();
    // west quarter: a street grid
    blob(19.5, 43, 4.2, G, 0.4, 2);                                  // a little green square
    for (const x of [7, 15, 23]) line([[x, 5], [x, 60]], 0, PATH);
    for (const y of [12, 24, 36, 50]) line([[4, y], [28, y]], 0, PATH);
    // east: avenues from both bridges, the Citadel courtyard and the vault yard
    addBridgeAndRails(16);
    addBridgeAndRails(44);
    line([[28, 16], [riverX(16) - 3, 16]], 0, PATH); line([[28, 44], [riverX(44) - 3, 44]], 0, PATH);
    line([[riverX(16) + 3, 16], [38, 23], [50, 24], [56, 24]], 1, PATH);
    line([[56, 22], [56, 44]], 1, PATH);
    line([[riverX(44) + 3, 44], [72, 44], [78, 50]], 1, PATH);
    line([[56, 32], [86, 32]], 0, PATH);
    fillR(41, 5, 74, 21, YARD);
    addStandingCircle(79, 50, 10);
    // heights: the canal runs in a sunken stone channel; the city stands one level up on both sides, the Citadel
    // a level higher again on its walled plinth, and the Under-Vault is a sunken round court in the east
    raiseWhere((x, y) => Math.abs(x + 0.5 - riverX(y)) >= 2.6, 1);
    raiseWhere((x, y) => world.tileAt(x, y) === BRIDGE || (world.tileAt(x, y) === PATH && world.bridgeRows.some(b => Math.abs(y - b) <= 1)), 1);
    raiseRect(40, 4, 75, 22, 2);
    ramp(53, 22, 59, 26, 'n', 1, 2);                                  // the Citadel's grand stair
    raiseBlob(79, 50, 7, 0, 0.5, 4);
    ramp(68, 45, 74, 50, 'w', 0, 1);                                   // down into the Under-Vault

    const houseRows = [[14, 19], [26, 31], [38, 44], [52, 56]], cols = [9, 17, 24];
    const ROOFS = ['#6b3a32', '#3c4a5c', '#5d4a2e', '#4a3a52', '#6a5638'];
    let k = 0;
    houseRows.forEach((ys, ri) => cols.forEach((x, ci) => ys.forEach((y, yi) => {
      if (ri === 2 && ci === 1) return;                                // the green square
      if (ri === 1 && ci === 0) return;                                // Sable's shop takes this block
      if ((ri + ci + yi) % 4 === 3) return;                             // a few gaps so it reads as streets, not a wall
      Bld(x, y, 4, 3, ROOFS[k++ % ROOFS.length], ri === 0 && ci === 1 && yi === 0 ? 'Guild hall' : ri === 3 && ci === 2 && yi === 0 ? 'Inn' : 'House');
    })));
    Bld(8, 26, 5, 3, '#2b2440', "Sable's bookshop");
    Bld(50, 7, 9, 5, '#5d2228', 'Order Citadel');
    Bld(62, 12, 6, 4, '#4c1e24', 'Bind Hall');
    Bld(43, 11, 5, 4, '#4a2a30', 'Records hall');
    Bld(62, 36, 5, 3, '#3c3a44', 'Gatehouse');
    // the Citadel wall, with its gate on the avenue
    wall(40, 4, 75, 4);
    wall(40, 21, 75, 21, (s, e) => e > 53 && s < 59);
    wall(40, 5, 40, 21);
    wall(74, 5, 74, 21);
    world.well = Prop('well', 56.5, 36.5, { r: 30 });
    world.campfire = Prop('campfire', 20.5, 42.6, { r: 10 });
    // the fish market on the east quay, boats moored along the canal, washing strung across the alleys
    Prop('stall', 37.6, 41.4, { r: 16, col: '#3a6a8a' }); Prop('stall', 40.6, 41.4, { r: 16, col: '#a8453a' }); Prop('stall', 43.6, 41.4, { r: 16, col: '#6a8a3a' });
    [[36.4, 39.6], [45, 40], [45.6, 41.2]].forEach(([x, y], i) => (i % 2 ? barrel : crate)(x, y));
    [6, 26.5, 35, 53].forEach((y, i) => Prop('boat', riverX(y) + (i % 2 ? 0.9 : -0.9), y));
    Prop('wash', 13.4, 18.2, { x1: 16.6 }); Prop('wash', 21.4, 30.2, { x1: 23.6 }); Prop('wash', 5.4, 47.2, { x1: 8.6 });
    Prop('statue', 47, 36, { r: 16 });
    Prop('bench', 54.4, 29.6, { rot: 1 }); Prop('bench', 57.6, 39.6, { rot: 1 }); Prop('bench', 19.5, 46.8);
    [[42, 20.4], [48, 20.4], [64, 20.4], [70, 20.4], [42, 4.6], [72, 4.6]].forEach(([x, y]) => banner(x, y, '#7a1c26'));
    Prop('target', 46, 17, { r: 8 }); Prop('rack', 70.5, 18, { r: 8 });
    [[26.6, 22.6], [9.6, 48.4], [27, 48.2], [5, 22.6]].forEach(([x, y], i) => (i % 2 ? crate : barrel)(x, y));
    finishColliders();
    // avenue trees in little planters
    for (let y = 26; y <= 42; y += 4) for (const x of [53.6, 58.4]) { if (Math.abs(y - 36.5) < 2.5) continue; setT(Math.floor(x), Math.floor(y), GARDEN); const t = plantTree(x, y + 0.3, false, 0.85); world.colliders.push({ type: 'circle', x: t.x, y: t.y, r: 8 }); }
    for (const [x, y] of [[18, 41.5], [21.5, 45.5], [17.2, 45], [22, 40.8]]) { const t = plantTree(x, y, false, 0.95); world.colliders.push({ type: 'circle', x: t.x, y: t.y, r: 8 }); }
    world.lamps = [[15.6, 23.2], [7.6, 35.2], [23.6, 35.2], [15.6, 49.2], [27.3, 15.2], [27.3, 43.2], [34.8, 15.2], [34.8, 43.2], [53.2, 22.2], [59, 22.2], [55, 31.2], [70, 31.2], [74, 46]];

    world.seals = [
      { id: 'seal_1', x: 56 * T, y: 26 * T, label: 'Citadel Seal I', broken: false },
      { id: 'seal_2', x: 67 * T, y: 41 * T, label: 'Vault Seal II', broken: false },
      { id: 'seal_3', x: 82 * T, y: 30 * T, label: 'Pillar Seal III', broken: false },
    ];
    scatterTrees(r, 0.2, 0.0, 0.25, 0.0, 0.0);
    world.life = {
      cover: { grass: ['#6f9a52', '#86a85a', '#5d8a48'], pebbles: 0.05, moss: 0.06, flowers: ['#e8c040', '#f0ece0', '#e07a9a', '#9a7ad8'], flowerN: 14, heather: 0, bracken: null },
      leaves: ['#efe8d8', '#d8cfb8', '#e8dcc0'], leafN: 14,
      birds: { col: '#7a7c88', head: '#5a6a6a' }, crows: [[19.5, 44.4], [56.5, 33.6], [40.6, 43.4], [11, 24.2]],
      boats: [{ y0: 3, y1: 61, speed: 0.55 }],
      people: [
        { look: 'merchant', act: 'idle', at: [37.6, 40.6], to: [37.6, 42.6] },
        { look: 'fishwife', act: 'idle', at: [40.6, 40.6], to: [40.6, 42.6] },
        { look: 'merchant2', act: 'idle', at: [43.6, 40.6], to: [43.6, 42.6] },
        { look: 'fisher', act: 'sit', at: [35.2, 30.4], to: [31, 30.4] },
        { look: 'guard', act: 'idle', at: [52.4, 22.4], to: [52.4, 24] },
        { look: 'guard2', act: 'idle', at: [59.6, 22.4], to: [59.6, 24] },
        { look: 'scribe', act: 'walk', path: [[45, 17.5], [56, 13.6], [66, 17.5], [56, 19.4]], speed: 0.6, pause: 2.5 },
        { look: 'scribe2', act: 'walk', path: [[47, 16], [47, 9.6], [61, 10.2], [61, 17]], speed: 0.5, pause: 3 },
        { look: 'woman', act: 'walk', path: [[15, 6], [15, 24], [23, 24], [23, 36], [15, 36], [15, 24]], speed: 0.8 },
        { look: 'old', act: 'walk', path: [[7, 12], [7, 36], [15, 36], [15, 12]], speed: 0.45, pause: 3 },
        { look: 'citizen', act: 'walk', path: [[23, 50], [23, 44], [28, 44], [36, 44], [42, 44.2], [36, 44], [28, 44], [23, 44]], speed: 0.9 },
        { look: 'citizen2', act: 'walk', path: [[23, 12], [23, 16], [28, 16], [36, 16], [38.6, 22.6], [36, 16], [28, 16], [23, 16]], speed: 0.85 },
        { look: 'child', act: 'walk', path: [[17.6, 41.4], [21.6, 41.6], [22.4, 44.6], [18, 45.2]], speed: 1.5, pause: 0.4 },
        { look: 'child2', act: 'walk', path: [[21.6, 41.6], [22.4, 44.6], [18, 45.2], [17.6, 41.4]], speed: 1.5, pause: 0.4 },
        { look: 'refugee3', act: 'sit', at: [19.5, 47.4], to: [19.5, 45] },
        { look: 'citizen', act: 'idle', at: [12.4, 30.6], to: [10.4, 29.6] },
      ],
    };
  }

  // Ash Roads: burnt plains split by a canyon. The refugee camp sits south-west, the walled refinery north-east
  function buildAshroads() {
    const r = rng(5018);
    riverFn = (y) => 5 + Math.sin(y * 0.2) * 0.9;
    const canyonX = (y) => 50 + Math.sin(y * 0.11) * 4 + Math.sin(y * 0.05) * 2;
    world.canyonX = canyonX;
    world.HOME = { x: 30.5 * T, y: 26.5 * T };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) setT(x, y, x > canyonX(y) + 4 ? FOREST : G);
    carveRiver();
    for (let y = 0; y < H; y++) { const cx = canyonX(y); for (let x = Math.floor(cx - 5); x <= Math.ceil(cx + 5); x++) { const d = Math.abs(x + 0.5 - cx); if (d < 3.2) setT(x, y, VOID); else if (d < 4.3) setT(x, y, BANK); } }
    // two land crossings over the canyon
    for (const [a, b] of [[27, 31], [51, 55]]) for (let y = a; y < b; y++) { const cx = canyonX(y); for (let x = Math.floor(cx - 4); x <= Math.ceil(cx + 4); x++) setT(x, y, STONE); }
    fillR(11, 40, 28, 56, YARD);
    // craters
    for (const [x, y, rr] of [[31, 32, 2.4], [40, 45, 3], [64, 41, 2.6], [71, 33, 2], [34, 12, 2.2], [80, 50, 2.6]]) blob(x, y, rr, STONE, 0.4, x);
    line([[19, 40], [26, 35], [36, 31], [canyonX(29) - 4, 29]], 1, PATH);
    line([[canyonX(29) + 4, 29], [62, 26], [68, 25], [72, 23]], 1, PATH, true);
    line([[27, 52], [canyonX(53) - 4, 53]], 0, PATH);
    line([[canyonX(53) + 4, 53], [64, 54]], 0, PATH, true);
    line([[28, 34], [33, 23], [34, 21]], 0, PATH);
    fillR(65, 5, 88, 24, YARD);
    addStandingCircle(80, 15, 8);
    // heights: the refinery stands on a walled terrace, the monolith on a burnt hill, a ridge frames the north,
    // and a lone mesa rises out of the blighted wood across the canyon
    raiseRect(64, 4, 89, 25, 1);
    ramp(70, 25, 75, 29, 'n', 0, 1);                                  // up to the refinery gate
    raiseBlob(34.5, 19.5, 5, 1, 0.6, 3);
    ramp(31, 23, 36, 27, 'n', 0, 1);                                  // the pilgrim track up the monolith hill
    raiseWhere((x, y) => y < 5 + Math.round(Math.sin(x * 0.3)) && x < 44 && Math.abs(x + 0.5 - riverX(y)) > 2.6, 1);
    raiseBlob(83, 42, 4.2, 1, 0.5, 6);
    ramp(76, 40, 80, 44, 'e', 0, 1);

    Bld(14, 44, 5, 3, '#3b6a64', 'Triage tent');
    Bld(21, 44, 5, 3, '#5a4e3e', 'Camp store');
    Bld(62, 49, 6, 4, '#5a3a26', 'Waystation');
    Bld(66, 6, 7, 4, '#443c38', 'Ash Refinery');
    Bld(66, 15, 4, 3, '#3e3632', 'Slag shed');
    // the refinery wall, gate facing the camp road
    wall(64, 4, 89, 4);
    wall(64, 24, 89, 24, (s, e) => e > 69 && s < 75);
    wall(64, 5, 64, 24);
    wall(88, 5, 88, 24);
    Prop('monolith', 34.5, 20.2, { r: 16, h: 40 });
    [[32.6, 21.6, 0.8], [36.8, 19.4, 0.7], [33.2, 18.8, 0.6], [36.2, 22.4, 0.9]].forEach(([x, y, s]) => rock(x, y, s));
    for (const [x, y] of [[12.5, 41.6], [25.5, 41.6], [12.5, 52.5], [25.5, 53.5], [16, 54.6]]) Prop('tent', x, y, { r: 15, col: ['#7a6a52', '#5a6a5c', '#6a5040'][Math.floor(x + y) % 3] });
    world.campfire = Prop('campfire', 19.5, 47.6, { r: 10 });
    [[40, 46, 1.1], [42, 44, 0.8], [63, 42, 0.9], [72, 34, 1.0], [81, 51, 1.2], [29, 31, 0.8], [58, 12, 1.3], [24, 14, 1.1], [45, 8, 1.2], [84, 36, 1.0]].forEach(([x, y, s]) => rock(x, y, s));
    // the camp: stretchers by the triage tent, a queue at the store, washing, water and a cart; a burnt-out wagon on the road
    Prop('bedroll', 13.4, 49.4); Prop('bedroll', 15, 50.6); Prop('bedroll', 12.4, 51.2);
    Prop('wash', 22.2, 54.8, { x1: 25.4 }); cart(26.6, 50.6); barrel(21.4, 48.2); barrel(26, 47.8); crate(25.2, 48.2, 0.9); crate(13, 47.6, 0.8);
    Prop('sign', 20.8, 38.8, { r: 5 }); Prop('logs', 26.4, 42.4, { r: 14 });
    cart(40.6, 30.6); Prop('firepit', 41.6, 31.4, { r: 8, bare: true });
    // the refinery: slag heaps, an ore line with carts, a forge, stacked ingots
    Prop('slag', 78, 9.2, { r: 22 }); Prop('slag', 84.4, 20.4, { r: 22 }); Prop('slag', 85.6, 8, { r: 18 });
    rail([[66, 20.6], [76, 20.6], [76, 12], [74.6, 10.6]]); cart(68.6, 20.6); cart(76, 15.8);
    Prop('anvil', 72, 13.8, { r: 8 }); [[67, 11.4], [73.8, 18.4], [65.6, 18.6]].forEach(([x, y], i) => (i % 2 ? barrel : crate)(x, y));
    // the waystation keeper's yard across the canyon
    Prop('logs', 60.4, 51.6, { r: 14 }); barrel(68.8, 52.6); Prop('sign', 58.4, 55.6, { r: 5 });
    finishColliders();
    for (let x = 11; x < 28; x++) { if (x >= 18 && x <= 20) continue; Prop('fence', x + 0.5, 39.6); Prop('fence', x + 0.5, 56.4); }
    world.lamps = [[17.4, 39.3], [21.4, 39.3], [18, 50.4], [69.4, 24.6], [75.4, 24.6], [62.4, 53.2]];

    scatterTrees(r, 0.7, 0.1, 0.35, 0.08, 0.006);
    deadTreesAt([[30, 38], [38, 26], [42, 36], [44, 58], [8, 30], [12, 20], [26, 26], [60, 34], [70, 44], [74, 46], [58, 58], [84, 60], [36, 56], [18, 30], [56, 20]]);
    scatterHerbs(r, 20);
    world.life = {
      cover: { grass: ['#a89a6a', '#8a8058', '#b8a878', '#7a7050', '#6a6448'], forest: ['#3a3432', '#4a4038', '#2e2a2a'], pebbles: 0.3, moss: 0, flowers: ['#8a5a8a', '#c8a040'], flowerN: 14, heather: 0, bracken: ['#5a4a3a', '#3a3230'], grassN: 1 },
      leaves: ['#8a8580', '#a8a29a', '#6a6460', '#ff9a4a'], leafN: 34, fall: true,
      embers: true, motes: '#ffb070',
      birds: { col: '#1c1a20' }, crows: [[30, 37], [42, 35], [26, 27], [60, 33.2], [18, 31]],
      forge: [73.4, 12.8], fires: [],
      people: [
        { look: 'medic', act: 'kneel', at: [14, 50.1], to: [15, 50.6] },
        { look: 'patient', act: 'sit', at: [12.4, 50.4], to: [12.4, 52] },
        { look: 'refugee', act: 'idle', at: [22.6, 47.8], to: [22.6, 46.6] },
        { look: 'refugee2', act: 'idle', at: [23.4, 48.7], to: [22.6, 47.6] },
        { look: 'refugee3', act: 'idle', at: [24.4, 49.4], to: [23.4, 48.4] },
        { look: 'old', act: 'sit', at: [18.6, 46.7], to: [19.5, 47.6] },
        { look: 'child', act: 'walk', path: [[17, 51.6], [21.8, 51.4], [22.6, 54], [16.6, 53.8]], speed: 1.4, pause: 0.5 },
        { look: 'guard2', act: 'idle', at: [17.2, 38.8], to: [17.2, 36.6] },
        { look: 'scout', act: 'walk', path: [[19, 40.6], [26, 35], [36, 31], [43, 29.6], [36, 31], [26, 35]], speed: 1.0 },
        { look: 'refugee', act: 'walk', path: [[12.6, 43.4], [27, 43.4], [27, 55], [12.6, 55]], speed: 0.6, pause: 2 },
        { look: 'worker', act: 'smith', at: [72.2, 14.8], to: [72, 13.8] },
        { look: 'worker2', act: 'walk', path: [[67, 21.4], [75, 21.4], [76.8, 13.6], [75, 21.4]], speed: 0.5, pause: 2 },
        { look: 'worker', act: 'chop', at: [79.4, 10.2], to: [78.4, 9.6] },
        { look: 'keeper', act: 'idle', at: [65, 53.8], to: [62, 55] },
      ],
    };
  }

  // The Root Archive: stone islands adrift in the void, joined by walkways of pale page-stone
  function buildArchive() {
    world.noRiver = true;
    riverFn = () => -40;
    world.HOME = { x: 13.5 * T, y: 32.5 * T };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) setT(x, y, VOID);
    const isles = [[16, 32, 8, 1], [34, 32, 4, 2], [38, 14, 5.5, 3], [40, 50, 5.5, 4], [60, 32, 6, 5], [78, 46, 8.5, 6], [62, 12, 3.5, 7]];
    // walkways first, then the islands on top so their edges stay ragged
    const links = [[[22, 32], [31, 32]], [[34, 29], [37, 19]], [[34, 35], [39, 45]], [[37, 32], [55, 32]], [[64, 35], [72, 41]], [[43, 14], [59, 12]], [[62, 15], [60, 27]]];
    links.forEach(([a, b]) => line([a, b], 1, PATH));
    isles.forEach(([x, y, rr, s]) => blob(x, y, rr, STONE, 0.9, s));
    links.forEach(([a, b]) => line([a, b], 0, PATH));
    addStandingCircle(78, 46, 12);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; Prop('stone', 16 + Math.cos(a) * 6, 32 + Math.sin(a) * 5.2, { r: 12, h: 30 + (i % 3) * 6 }); }
    [[31.6, 29.6], [36.4, 34.6]].forEach(([x, y]) => Prop('stone', x, y, { r: 12, h: 40 }));
    [[62.5, 11, 1.0], [57, 36, 0.8], [43, 51, 0.9], [36, 12, 0.8]].forEach(([x, y, s]) => rock(x, y, s));
    // heights: the islands float at different levels, and the walkways climb between them
    const isleAt = (cx, cy, rr, lv) => raiseWhere((x, y) => world.tileAt(x, y) !== VOID && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < rr + 1.6, lv);
    isleAt(34, 32, 4, 1); isleAt(38, 14, 5.5, 2); isleAt(40, 50, 5.5, 0); isleAt(60, 32, 6, 1); isleAt(78, 46, 8.5, 2); isleAt(62, 12, 3.5, 2);
    raiseWhere((x, y) => world.tileAt(x, y) === PATH && x > 37 && x < 56 && y > 29 && y < 35, 1);
    raiseWhere((x, y) => world.tileAt(x, y) === PATH && x > 42 && x < 60 && y > 9 && y < 17, 2);
    ramp(24, 30, 31, 35, 'e', 0, 1);              // first island up to the crossroads
    ramp(32, 20, 40, 28, 'n', 1, 2);              // crossroads up to the north island
    ramp(33, 36, 41, 45, 'n', 0, 1);              // crossroads down to the south island
    ramp(57, 16, 65, 26, 'n', 1, 2);              // east island up to the high spur
    ramp(64, 35, 72, 42, 'e', 1, 2);              // east island up to the last circle
    // the archive's furniture: shelves at the island rims, lecterns, piles of books and candles
    [[9.4, 33, 1.2], [11.6, 38.4, 0.9], [20.6, 38.6, -0.9], [22.4, 26.8, -0.6], [34.4, 10.6, 0.6], [41.8, 10.4, -0.5], [36.4, 53, 0.8], [43.8, 53.2, -0.7], [55.6, 28.2, 0.7], [64.4, 28.4, -0.6], [84.6, 40.4, -0.6], [85, 52.6, -0.9], [71.6, 51.4, 0.9]].forEach(([x, y, a]) => Prop('shelf', x, y, { r: 14, a }));
    [[18.6, 30.8], [36, 17.6], [62.6, 35.6], [76, 52.6]].forEach(([x, y]) => Prop('lectern', x, y, { r: 8 }));
    [[33, 34.6], [38.2, 47], [63.6, 30.6], [12.4, 28.6], [42.4, 16.8], [81.4, 39.6]].forEach(([x, y]) => Prop('bookpile', x, y, { r: 8 }));
    [[13.2, 29.4], [19.8, 34.2], [35.6, 30.4], [40.2, 12.4], [60.6, 13.6], [41.6, 52.8], [58.4, 34.4], [74.8, 46.2]].forEach(([x, y]) => Prop('candles', x, y));
    finishColliders();
    world.seals = [
      { id: 'root_1', x: 38 * T, y: 14 * T, label: 'Root Seal Alpha', broken: false },
      { id: 'root_2', x: 40 * T, y: 50 * T, label: 'Root Seal Beta', broken: false },
      { id: 'root_3', x: 60 * T, y: 32 * T, label: 'Root Seal Gamma', broken: false },
    ];
    world.life = {
      cover: { grass: null, pebbles: 0.18, pebbleCols: ['#4a4060', '#3a3450', '#5a5070'], moss: 0, flowers: null, heather: 0, bracken: null, litter: ['#e8e1d3', '#d8cfb8', '#c8bfa8', '#c8323c'], litterRate: 0.9 },
      leaves: ['#e8e1d3', '#d8cfb8', '#ff5a6a'], leafN: 30, fall: true, motes: '#ff8a9a',
      birds: { kind: 'book' }, crows: [[12, 36.4], [40.6, 52.6], [62, 29.6], [80, 50], [37, 12]],
      people: [
        { look: 'ghost', act: 'stir', at: [18.6, 30], to: [18.6, 30.8] },
        { look: 'ghost2', act: 'stir', at: [36, 16.8], to: [36, 17.6] },
        { look: 'ghost', act: 'stir', at: [62.6, 34.8], to: [62.6, 35.6] },
        { look: 'ghost2', act: 'walk', path: [[10.6, 31.4], [11.6, 36.8], [19.6, 37.4], [21.6, 28.8], [12.6, 27.6]], speed: 0.35, pause: 3 },
        { look: 'ghost3', act: 'kneel', at: [42.2, 52.2], to: [43.8, 53.2] },
        { look: 'ghost3', act: 'walk', path: [[73.4, 50.6], [76.6, 53.4], [83.6, 51.4], [84, 42], [78, 39.8]], speed: 0.3, pause: 4 },
      ],
    };
  }

  function bucketize() {
    buckets = new Map();
    for (const c of world.colliders) {
      const x0 = c.type === 'rect' ? c.x : c.x - c.r, y0 = c.type === 'rect' ? c.y : c.y - c.r;
      const x1 = c.type === 'rect' ? c.x + c.w : c.x + c.r, y1 = c.type === 'rect' ? c.y + c.h : c.y + c.r;
      for (let by = Math.floor(y0 / BS); by <= Math.floor(y1 / BS); by++) for (let bx = Math.floor(x0 / BS); bx <= Math.floor(x1 / BS); bx++) {
        const k = bx + ',' + by; if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(c);
      }
    }
  }

  // Solid check for a circle at (x, y).
  // overCliffs: bolts fly over cliff edges (they only stop at real obstacles)
  world.solidAt = function (x, y, rad, overCliffs) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    const t = world.tileAt(tx, ty);
    if (t === -1 || t === WATER || t === VOID) return true;
    for (const c of world.near(x, y)) {
      if (c.dead && !c.dead.alive) continue;
      if (c.cliff && overCliffs) continue;
      if (c.type === 'circle') { if (Math.hypot(c.x - x, c.y - y) < c.r + rad) return true; }
      else if (x + rad > c.x && x - rad < c.x + c.w && y + rad > c.y && y - rad < c.y + c.h) return true;
    }
    return false;
  };
  world.inWater = (x, y) => world.tileAt(Math.floor(x / T), Math.floor(y / T)) === WATER;
  // open gaps that bolts fly over: water and the void
  world.overGap = (x, y) => { const t = world.tileAt(Math.floor(x / T), Math.floor(y / T)); return t === WATER || t === VOID; };

  let buckets = null;
  const BS = 4 * T;
  world.near = function (x, y) {
    const out = [];
    const bx = Math.floor(x / BS), by = Math.floor(y / BS);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const b = buckets.get((bx + dx) + ',' + (by + dy)); if (b) out.push(...b); }
    return out;
  };

  // How deep into the east side (0 west .. 1 deep east). Drives darkness.
  world.depth = function (x) {
    if (world.theme === 'epilogue') return 0;
    if (world.theme === 'siege') return Math.max(0.45, Math.min(1, (x / T - 30) / 36));
    if (world.zone === 'archive') return 0.9;
    return Math.max(0, Math.min(1, (x / T - 50) / (world.W > 96 ? 40 : 26)));
  };

  // ---------- 2D Fallback Drawing ----------
  let ground = null;
  function noise2(x, y) { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); }
  const ZPALS = {
    thornwick: {
      [G]: ['#2d3c24', '#2e3d25', '#2f3e26'], [FOREST]: ['#1c271a', '#1d281b', '#1e291c'], [PATH]: ['#4a3d2c', '#4c3f2d', '#493c2b'],
      [WATER]: ['#1c3340', '#1f3846', '#1a2f3b'], [BRIDGE]: ['#5b4632', '#634c36', '#56422f'], [FIELD]: ['#3b3122', '#41361f', '#3a3020'],
      [STONE]: ['#33322f', '#383733', '#2f2e2b'], [BANK]: ['#3a3a2a', '#3e3d2c', '#363627'], [YARD]: ['#4b402f', '#4f4431', '#473c2c'], [GARDEN]: ['#3a2f22', '#3e3324', '#362c20'],
    },
    greyhollow: {
      [G]: ['#4a5636', '#4e5a39', '#465232'], [FOREST]: ['#263022', '#293424', '#232c1f'], [PATH]: ['#7a6a50', '#806f54', '#74654c'],
      [WATER]: ['#203746', '#243d4e', '#1c313f'], [BRIDGE]: ['#5a4939', '#614e3d', '#534334'], [STONE]: ['#4a4a48', '#4e4e4c', '#464644'],
      [BANK]: ['#55543e', '#5a5942', '#504f3a'], [YARD]: ['#605a50', '#665f55', '#5a544b'], [FIELD]: ['#7a6630', '#806b33', '#74602d'],
    },
    ostrel: {
      [G]: ['#6b655a', '#706a5e', '#655f54'], [FOREST]: ['#383a44', '#3c3e48', '#343640'], [PATH]: ['#8f8778', '#968e7e', '#888071'],
      [WATER]: ['#1c3442', '#203a49', '#182e3b'], [BRIDGE]: ['#7a7266', '#82796d', '#726a5e'], [STONE]: ['#43444e', '#484a55', '#3e3f48'],
      [BANK]: ['#58564e', '#5e5c53', '#525048'], [YARD]: ['#736c60', '#797265', '#6d665a'], [GARDEN]: ['#4a5a36', '#4e5e39', '#465632'],
    },
    ashroads: {
      [G]: ['#5d5442', '#635946', '#574e3d'], [FOREST]: ['#332e32', '#373236', '#2f2a2e'], [PATH]: ['#766954', '#7d6f59', '#6f634f'],
      [WATER]: ['#2a2c30', '#2e3035', '#26282c'], [BRIDGE]: ['#5b4b38', '#63523d', '#534433'], [STONE]: ['#3b363a', '#403b3f', '#363135'],
      [BANK]: ['#4d463e', '#524b42', '#484139'], [YARD]: ['#685c48', '#6e624d', '#625643'], [VOID]: ['#140d0e', '#170f10', '#110b0c'],
    },
    archive: {
      [G]: ['#14121c', '#16141f', '#121019'], [FOREST]: ['#100e16', '#121019', '#0e0c14'], [PATH]: ['#6b6254', '#726859', '#645b4e'],
      [WATER]: ['#4a1018', '#54121c', '#400d14'], [BRIDGE]: ['#9c907c', '#a69a85', '#928673'], [STONE]: ['#3c3550', '#403955', '#38314a'],
      [BANK]: ['#2c1c24', '#301e27', '#281920'], [YARD]: ['#1f1c28', '#231f2d', '#1b1823'], [VOID]: ['#050409', '#06050b', '#040308'],
    },
  };
  const activePal = () => ZPALS[world.zone] || ZPALS.thornwick;

  function renderGround() {
    ground = document.createElement('canvas');
    ground.width = W * T; ground.height = H * T;
    const g = ground.getContext('2d'), pal = activePal();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = world.tileAt(x, y);
      const c = pal[t] || pal[G] || ZPALS.thornwick[G];
      g.fillStyle = c[Math.floor(noise2(x, y) * 3)];
      g.fillRect(x * T, y * T, T, T);
      for (let i = 0; i < 6; i++) {
        const n = noise2(x * 7 + i, y * 3 - i);
        const px = x * T + noise2(x + i, y) * T, py = y * T + n * T;
        if (t === G || t === FOREST) { g.strokeStyle = t === G ? 'rgba(90,120,60,0.28)' : 'rgba(60,85,50,0.28)'; g.beginPath(); g.moveTo(px, py); g.lineTo(px + 1.5, py - 4); g.stroke(); }
        else if (t === PATH || t === YARD) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(px, py, 2, 2); }
        else if (t === WATER) { g.fillStyle = world.zone === 'archive' ? 'rgba(220,70,80,0.18)' : 'rgba(120,170,200,0.12)'; g.fillRect(px, py, 6, 1); }
        else if (t === FIELD) { g.fillStyle = i % 2 ? '#6a7d34' : '#55662a'; g.fillRect(x * T + i * 5 + 2, y * T + 6 + (i % 3) * 8, 2, 6); }
        else if (t === BRIDGE) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x * T + (i * 6), y * T, 1, T); }
        else if (t === STONE) { g.fillStyle = 'rgba(255,255,255,0.04)'; g.fillRect(px, py, 3, 3); }
        else if (t === VOID) { if (n > 0.8) { g.fillStyle = world.zone === 'archive' ? 'rgba(220,60,80,0.35)' : 'rgba(255,120,40,0.35)'; g.fillRect(px, py, 2, 2); } }
        else if (t === GARDEN) { g.fillStyle = i % 2 ? '#4c6b2e' : '#7a5a8a'; g.beginPath(); g.arc(x * T + 5 + i * 4, y * T + 8 + (i % 2) * 12, 2.5, 0, 7); g.fill(); }
      }
    }
    for (let i = 0; i < 900; i++) {
      const x = noise2(i, 1) * W * T, y = noise2(1, i) * H * T, t = world.tileAt(Math.floor(x / T), Math.floor(y / T));
      if (t !== G && t !== FOREST) continue;
      const r = 30 + noise2(i, i) * 70;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      const c = i % 3 === 0 ? 'rgba(70,90,40,0.14)' : i % 3 === 1 ? 'rgba(10,20,10,0.18)' : 'rgba(90,80,40,0.10)';
      gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // terraces read lighter the higher they are; cliffs get a dark face on their south side
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const h = world.hgt[idx(x, y)]; if (h > 0.01) { g.fillStyle = `rgba(255,240,210,${Math.min(0.22, 0.07 * h / LV)})`; g.fillRect(x * T, y * T, T, T); } }
    for (const c of world.cliffs) {
      const d = Math.max(c.top0 - c.bot0, c.top1 - c.bot1) / LV;
      if (c.ny === 1) { const gr = g.createLinearGradient(0, c.y0 * T, 0, c.y0 * T + 12 * d); gr.addColorStop(0, 'rgba(20,16,14,0.75)'); gr.addColorStop(1, 'rgba(20,16,14,0.15)'); g.fillStyle = gr; g.fillRect(c.x0 * T, c.y0 * T, T, 12 * d); }
      else { g.fillStyle = 'rgba(20,16,14,0.6)'; if (c.ny === -1) g.fillRect(c.x0 * T, c.y0 * T - 3, T, 3); else g.fillRect(c.x0 * T - (c.nx === 1 ? 0 : 3), c.y0 * T, 3, T); }
    }
    g.globalAlpha = 0.25;
    if (!world.noRiver) for (let y = 0; y < H; y++) { const rx = riverX(y) * T; g.fillStyle = world.zone === 'archive' ? '#c8323c' : '#9ab'; g.fillRect(rx - 1.6 * T, y * T, 2, T); g.fillRect(rx + 1.6 * T - 2, y * T, 2, T); }
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(200,50,60,0.25)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(world.CIRCLE.x, world.CIRCLE.y, 3.2 * T, 2.8 * T, 0, 0, 7); g.stroke();
  }

  world.buildMinimap = function () {
    const m = document.createElement('canvas'); m.width = W; m.height = H;
    const g = m.getContext('2d'), pal = activePal();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = pal[world.tileAt(x, y)] || pal[G] || ZPALS.thornwick[G];
      g.fillStyle = c[1]; g.fillRect(x, y, 1, 1);
    }
    g.fillStyle = 'rgba(10,14,10,0.55)'; world.trees.forEach(t => g.fillRect(t.x / T, t.y / T, 1, 1));
    g.fillStyle = '#8a5a3a'; world.buildings.forEach(b => g.fillRect(b.x / T, b.y / T, b.w / T, b.h / T));
    world.minimap = m;
  };

  world.drawGround = function (ctx, cam, vw, vh, t) {
    ctx.drawImage(ground, cam.x, cam.y, vw, vh, 0, 0, vw, vh);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    ctx.strokeStyle = world.zone === 'archive' ? 'rgba(220,70,80,0.2)' : 'rgba(160,200,220,0.12)'; ctx.lineWidth = 1;
    const y0 = Math.floor(cam.y / T), y1 = Math.ceil((cam.y + vh) / T);
    for (let y = y0; y <= y1 && !world.noRiver; y++) {
      const rx = riverX(y) * T;
      if (rx < cam.x - 80 || rx > cam.x + vw + 80) continue;
      for (let k = 0; k < 2; k++) {
        const ox = Math.sin(t * 1.3 + y + k * 2) * 14;
        ctx.beginPath(); ctx.moveTo(rx - 20 + ox, y * T + k * 16 + 6); ctx.lineTo(rx - 6 + ox, y * T + k * 16 + 6); ctx.stroke();
      }
    }
    for (const s of world.seals) {
      ctx.fillStyle = s.broken ? 'rgba(124,198,255,0.65)' : 'rgba(200,50,60,0.85)';
      ctx.beginPath(); ctx.arc(s.x, s.y, 10, 0, 7); ctx.fill();
      ctx.strokeStyle = '#e8e1d3'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.restore();
  };

  world.sortables = function (cam, vw, vh) {
    const out = [];
    const inView = (x, y, m) => x > cam.x - m && x < cam.x + vw + m && y > cam.y - m && y < cam.y + vh + m + 40;
    for (const tr of world.trees) if (inView(tr.x, tr.y, 70)) out.push({ y: tr.y, draw: drawTree, o: tr });
    for (const b of world.buildings) if (inView(b.x + b.w / 2, b.y + b.h, b.w)) out.push({ y: b.y + b.h, draw: drawBuilding, o: b });
    for (const p of world.props) if (inView(p.x, p.y, p.w ? 40 + p.w : 40)) out.push({ y: p.y, draw: drawProp, o: p });
    for (const d of world.deadTrees) if (d.alive && inView(d.x, d.y, 50)) out.push({ y: d.y, draw: drawDead, o: d });
    return out;
  };

  function drawTree(ctx, tr, st) {
    const s = tr.s, x = tr.x, y = tr.y;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x + 4, y + 2, 16 * s, 7 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#2a1d14'; ctx.fillRect(x - 3 * s, y - 14 * s, 6 * s, 15 * s);
    const fade = st.fadeNear && Math.hypot(st.px - x, st.py - (y - 24 * s)) < 34 * s ? 0.45 : 1;
    ctx.globalAlpha = fade;
    if (tr.pine) {
      const c1 = tr.blighted ? '#09070f' : (tr.dark ? '#0d1710' : '#13241a'), c2 = tr.blighted ? '#161124' : (tr.dark ? '#14211a' : '#1c3324');
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i % 2 ? c2 : c1;
        ctx.beginPath(); ctx.moveTo(x, y - (52 - i * 10) * s); ctx.lineTo(x - (18 - i * 2) * s + i * 2, y - (16 + i * 4) * s); ctx.lineTo(x + (18 - i * 2) * s - i * 2, y - (16 + i * 4) * s); ctx.closePath(); ctx.fill();
      }
    } else {
      const base = tr.blighted ? ['#0f0b18', '#1b1428'] : tr.dark ? ['#101a10', '#16241a'] : (tr.hue > 0.7 ? ['#2c3a1a', '#3a4a22'] : ['#1a2d17', '#24391f']);
      ctx.fillStyle = base[0]; ctx.beginPath(); ctx.arc(x, y - 26 * s, 20 * s, 0, 7); ctx.fill();
      ctx.fillStyle = base[1]; ctx.beginPath(); ctx.arc(x - 5 * s, y - 31 * s, 13 * s, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.beginPath(); ctx.arc(x - 8 * s, y - 35 * s, 6 * s, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawDead(ctx, d, st) {
    const x = d.x, y = d.y;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 2, 12, 5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#4a3a2c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 34); ctx.moveTo(x, y - 20); ctx.lineTo(x - 12, y - 32); ctx.moveTo(x, y - 26); ctx.lineTo(x + 10, y - 38); ctx.stroke();
    ctx.lineCap = 'butt';
    if (st.ledgerMarks) { ctx.strokeStyle = 'rgba(200,50,60,0.8)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.strokeRect(x - 16, y - 44, 32, 48); ctx.setLineDash([]); }
    if (d.shake > 0) d.shake -= 1;
  }

  function drawBuilding(ctx, b) {
    const { x, y, w, h } = b;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x + 6, y + h - 4, w, 10);
    ctx.fillStyle = '#5a4838'; ctx.fillRect(x, y + h * 0.45, w, h * 0.55);
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    for (let i = 0; i < w; i += 16) ctx.fillRect(x + i, y + h * 0.45, 1, h * 0.55);
    ctx.fillStyle = '#3a2c20'; ctx.fillRect(x, y + h * 0.45, 4, h * 0.55); ctx.fillRect(x + w - 4, y + h * 0.45, 4, h * 0.55);
    ctx.fillStyle = '#1a1410'; ctx.fillRect(x + w / 2 - 9, y + h - 26, 18, 26);
    ctx.fillStyle = 'rgba(255,190,110,0.75)';
    ctx.fillRect(x + 12, y + h - 24, 12, 10); ctx.fillRect(x + w - 24, y + h - 24, 12, 10);
    ctx.fillStyle = b.roof; ctx.beginPath(); ctx.moveTo(x - 8, y + h * 0.5); ctx.lineTo(x + w / 2, y - 10); ctx.lineTo(x + w + 8, y + h * 0.5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) { const yy = y - 10 + (h * 0.5 + 10) * i / 5; const dx = (w / 2 + 8) * i / 5; ctx.beginPath(); ctx.moveTo(x + w / 2 - dx, yy); ctx.lineTo(x + w / 2 + dx, yy); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.moveTo(x + w / 2, y - 10); ctx.lineTo(x - 8, y + h * 0.5); ctx.lineTo(x + w / 2 - 6, y + h * 0.5); ctx.closePath(); ctx.fill();
  }

  function drawProp(ctx, p, st) {
    const { x, y } = p;
    if (p.type === 'well') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 4, 18, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#55544e'; ctx.beginPath(); ctx.ellipse(x, y, 16, 10, 0, 0, 7); ctx.fill();
      ctx.fillStyle = st.wellClean ? '#2a5a70' : '#3c4a2a'; ctx.beginPath(); ctx.ellipse(x, y - 1, 10, 6, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#3a2c20'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x - 14, y - 28); ctx.lineTo(x + 14, y - 28); ctx.lineTo(x + 14, y); ctx.stroke();
      ctx.fillStyle = '#5d2a26'; ctx.beginPath(); ctx.moveTo(x - 20, y - 26); ctx.lineTo(x, y - 40); ctx.lineTo(x + 20, y - 26); ctx.closePath(); ctx.fill();
    } else if (p.type === 'dummy') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 3, 10, 4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#4a3a2c'; ctx.fillRect(x - 2, y - 30, 4, 30); ctx.fillRect(x - 12, y - 24, 24, 4);
      ctx.fillStyle = p.hitFlash > 0 ? '#e8e1d3' : '#b09060'; ctx.beginPath(); ctx.ellipse(x, y - 18, 8, 11, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y - 34, 6, 0, 7); ctx.fill();
      if (p.hitFlash > 0) p.hitFlash -= 1;
    } else if (p.type === 'campfire') {
      ctx.fillStyle = '#3a2c20'; ctx.fillRect(x - 10, y - 2, 20, 4);
      const f = 6 + Math.sin(st.t * 12) * 1.5;
      ctx.fillStyle = '#ff8c2a'; ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.quadraticCurveTo(x, y - f * 3, x + 6, y); ctx.fill();
      ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.quadraticCurveTo(x, y - f * 1.6, x + 3, y); ctx.fill();
    } else if (p.type === 'fence') {
      ctx.fillStyle = '#4a3a2c'; ctx.fillRect(x - 16, y - 10, 32, 3); ctx.fillRect(x - 16, y - 4, 32, 3); ctx.fillRect(x - 2, y - 14, 4, 14);
    } else if (p.type === 'stone') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 2, 12, 5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#5a5852'; ctx.fillRect(x - 8, y - p.h, 16, p.h);
      ctx.fillStyle = '#6a6862'; ctx.fillRect(x - 8, y - p.h, 5, p.h);
      ctx.fillStyle = `rgba(200,50,60,${0.35 + Math.sin(st.t * 2 + x) * 0.25})`; ctx.fillRect(x - 2, y - p.h + 8, 4, 8);
    } else if (p.type === 'wall' || p.type === 'dyke') {
      const x0 = x - p.w / 2, hh = 28, top = world.zone === 'ostrel' ? '#8c8270' : world.zone === 'ashroads' ? '#6a5c50' : '#6c7078';
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x0 + 5, y - 2, p.w, 9);
      ctx.fillStyle = '#3e3d40'; ctx.fillRect(x0, y - hh, p.w, hh);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; for (let yy = y - hh + 7; yy < y; yy += 7) ctx.fillRect(x0, yy, p.w, 1);
      ctx.fillStyle = top; ctx.fillRect(x0, y - hh - p.d, p.w, p.d);
    } else if (p.type === 'rock') {
      const s = p.s || 1;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 2, 15 * s, 6 * s, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#55524c'; ctx.beginPath(); ctx.ellipse(x, y - 7 * s, 14 * s, 11 * s, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#6c6962'; ctx.beginPath(); ctx.ellipse(x - 4 * s, y - 11 * s, 7 * s, 5 * s, 0, 0, 7); ctx.fill();
    } else if (p.type === 'tent') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 2, 20, 7, 0, 0, 7); ctx.fill();
      ctx.fillStyle = p.col || '#6a5a44'; ctx.beginPath(); ctx.moveTo(x - 20, y); ctx.lineTo(x, y - 30); ctx.lineTo(x + 20, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.lineTo(x, y - 14); ctx.lineTo(x + 5, y); ctx.closePath(); ctx.fill();
    } else if (p.type === 'crate') {
      const s = p.s || 1, w = 18 * s;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - w / 2 + 3, y - 2, w, 6);
      ctx.fillStyle = '#6a4c30'; ctx.fillRect(x - w / 2, y - w, w, w);
      ctx.strokeStyle = '#3e2a1a'; ctx.lineWidth = 2; ctx.strokeRect(x - w / 2, y - w, w, w); ctx.beginPath(); ctx.moveTo(x - w / 2, y - w); ctx.lineTo(x + w / 2, y); ctx.stroke();
    } else if (p.type === 'barrel') {
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 1, 10, 4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#5e4028'; ctx.fillRect(x - 8, y - 20, 16, 20); ctx.fillStyle = '#3a3a3e'; ctx.fillRect(x - 8, y - 16, 16, 2); ctx.fillRect(x - 8, y - 6, 16, 2);
      ctx.fillStyle = '#4a3220'; ctx.beginPath(); ctx.ellipse(x, y - 20, 8, 3, 0, 0, 7); ctx.fill();
    } else if (p.type === 'cart') {
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 14, y - 2, 30, 6);
      ctx.fillStyle = '#4a4a50'; ctx.fillRect(x - 14, y - 18, 28, 14); ctx.fillStyle = '#2c2c30'; ctx.fillRect(x - 12, y - 20, 24, 4);
      ctx.fillStyle = '#7a6a5a'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x - 6 + i * 6, y - 20, 3, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#1e1e22'; ctx.beginPath(); ctx.arc(x - 8, y - 3, 4, 0, 7); ctx.arc(x + 8, y - 3, 4, 0, 7); ctx.fill();
    } else if (p.type === 'rail') {
      ctx.strokeStyle = '#6a5a4a'; ctx.lineWidth = 3;
      const dx = p.x1 - p.x0, dy = p.y1 - p.y0, L = Math.hypot(dx, dy), nx = -dy / L * 6, ny = dx / L * 6;
      for (let k = 0; k <= L; k += 12) { const px = p.x0 + dx * k / L, py = p.y0 + dy * k / L; ctx.beginPath(); ctx.moveTo(px - nx * 1.4, py - ny * 1.4); ctx.lineTo(px + nx * 1.4, py + ny * 1.4); ctx.stroke(); }
      ctx.strokeStyle = '#8a8a90'; ctx.lineWidth = 2;
      for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(p.x0 + nx * sg, p.y0 + ny * sg); ctx.lineTo(p.x1 + nx * sg, p.y1 + ny * sg); ctx.stroke(); }
    } else if (p.type === 'tunnel') {
      ctx.fillStyle = '#4a3420'; ctx.fillRect(x - 26, y - 44, 52, 44);
      ctx.fillStyle = '#07060a'; ctx.beginPath(); ctx.moveTo(x - 18, y); ctx.lineTo(x - 18, y - 28); ctx.quadraticCurveTo(x, y - 42, x + 18, y - 28); ctx.lineTo(x + 18, y); ctx.closePath(); ctx.fill();
    } else if (p.type === 'banner') {
      ctx.fillStyle = '#3a2c20'; ctx.fillRect(x - 1.5, y - 46, 3, 46);
      ctx.fillStyle = p.col || '#7a1c26'; ctx.beginPath(); ctx.moveTo(x + 1, y - 44); ctx.lineTo(x + 16, y - 44); ctx.lineTo(x + 16, y - 22); ctx.lineTo(x + 8, y - 26); ctx.lineTo(x + 1, y - 22); ctx.closePath(); ctx.fill();
    } else if (p.type === 'timber') {
      ctx.fillStyle = '#5a4028'; ctx.fillRect(x - 12, y - 30, 4, 30); ctx.fillRect(x + 8, y - 30, 4, 30); ctx.fillRect(x - 14, y - 32, 28, 5);
    } else if (p.type === 'cache') {
      if (st.cacheOpen && st.cacheOpen(p.id)) return;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 10, y - 2, 22, 5);
      ctx.fillStyle = '#7a4a24'; ctx.fillRect(x - 11, y - 14, 22, 13); ctx.fillStyle = '#9a6a34'; ctx.fillRect(x - 11, y - 18, 22, 5);
      ctx.fillStyle = '#d8b45a'; ctx.fillRect(x - 2, y - 13, 4, 5);
    } else if (p.type === 'monolith') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(x + 4, y + 3, 18, 7, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#1b1824'; ctx.fillRect(x - 11, y - p.h, 22, p.h);
      ctx.fillStyle = '#2d263a'; ctx.fillRect(x - 11, y - p.h, 6, p.h);
      ctx.fillStyle = `rgba(232,80,104,${0.45 + Math.sin(st.t * 3.2) * 0.3})`; ctx.fillRect(x - 2, y - p.h + 10, 4, p.h - 20);
    }
  }

  world.drawHerbs = function (ctx, st) {
    for (const h of world.herbs) {
      if (!h.alive) continue;
      const { x, y } = h;
      if (x < st.cam.x - 30 || x > st.cam.x + st.vw + 30 || y < st.cam.y - 30 || y > st.cam.y + st.vh + 30) continue;
      const glow = 0.25 + Math.sin(st.t * 3 + x) * 0.15;
      ctx.fillStyle = `rgba(232,225,211,${glow * 0.5})`; ctx.beginPath(); ctx.arc(x, y - 4, 12, 0, 7); ctx.fill();
      if (h.k === 0) { ctx.fillStyle = '#b8c8b0'; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 4, y - 4 + Math.sin(a) * 3, 4, 2, a, 0, 7); ctx.fill(); } }
      else if (h.k === 1) { ctx.fillStyle = '#2a4a22'; ctx.beginPath(); ctx.arc(x, y - 3, 7, 0, 7); ctx.fill(); ctx.fillStyle = '#6a2a6a'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x - 3 + (i % 2) * 6, y - 6 + (i > 1 ? 5 : 0), 2.2, 0, 7); ctx.fill(); } }
      else { ctx.fillStyle = '#d8cfb0'; ctx.fillRect(x - 1.5, y - 6, 3, 6); ctx.fillStyle = '#9a3a2a'; ctx.beginPath(); ctx.ellipse(x, y - 7, 6, 4, 0, Math.PI, 0); ctx.fill(); }
      const per = 2.6 + (x * 7 + y * 13) % 20 / 10, ph = (st.t + (x * 0.37 + y * 0.11) % 5) % per, k = ph < 0.75 ? Math.sin(Math.PI * ph / 0.75) : 0;
      if (k > 0) {
        const sx = x + Math.sin(Math.floor((st.t + x) / per) * 7.1 + y) * 5, sy = y - 16, r = 6 * k;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,244,200,${0.9 * k})`;
        ctx.beginPath(); ctx.moveTo(sx, sy - r); ctx.lineTo(sx + r * 0.18, sy - r * 0.18); ctx.lineTo(sx + r, sy); ctx.lineTo(sx + r * 0.18, sy + r * 0.18); ctx.lineTo(sx, sy + r); ctx.lineTo(sx - r * 0.18, sy + r * 0.18); ctx.lineTo(sx - r, sy); ctx.lineTo(sx - r * 0.18, sy - r * 0.18); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
  };

  world.drawTracks = function (ctx, st) {
    if (!st.tracksVisible) return;
    for (const tr of world.tracks) {
      if (Math.abs(tr.x - st.px) > st.vw || Math.abs(tr.y - st.py) > st.vh) continue;
      ctx.save(); ctx.translate(tr.x, tr.y); ctx.rotate(tr.a + Math.PI / 2);
      ctx.fillStyle = tr.seen ? 'rgba(200,50,60,0.35)' : 'rgba(220,70,80,0.75)';
      ctx.beginPath(); ctx.ellipse(0, 0, 3, 4, 0, 0, 7); ctx.fill();
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(i * 3, -5, 1.4, 0, 7); ctx.fill(); }
      ctx.restore();
    }
  };

  world.loadZone = function (zoneId, opts) {
    opts = opts || {};
    world.zone = zoneId || 'thornwick';
    world.theme = opts.siege ? 'siege' : opts.epilogue ? 'epilogue' : 'normal';
    const expanded = world.zone === 'thornwick' && !!opts.expanded;
    setSize(expanded ? 116 : 92, expanded ? 76 : 64);
    resetLists();
    if (world.zone === 'greyhollow') buildGreyhollow();
    else if (world.zone === 'ostrel') buildOstrel();
    else if (world.zone === 'ashroads') buildAshroads();
    else if (world.zone === 'archive') buildArchive();
    else buildThornwick(expanded);
    buildCliffs();
    dressZone();
    bucketize();
    renderGround();
    world.buildMinimap();
  };

  // modelled set dressing drawn by js/props3d.js in the 3D view (the 2D view skips them). Placed after the trees and
  // herbs are scattered so their layout stays exactly as it was; a spot is dropped if a tree or herb landed on it.
  // [model, x, y (tiles), height (world units), collider radius (px), turn]
  const DRESS = {
    thornwick: [
      ['Workbench', 29.2, 12.4, 0.42, 9, 0], ['Bag', 31.6, 19.4, 0.24, 6, 0.4], ['Bag', 31.9, 18.7, 0.22, 6, -0.6],
      ['Barrel', 18.6, 14.6, 0.46, 9], ['Crate_Wooden', 19.5, 14.8, 0.36, 9, 0.3], ['Bucket_Wooden_1', 26.4, 24.6, 0.16, 5],
      ['FarmCrate_Carrot', 16.8, 31.4, 0.22, 7, 0.1], ['FarmCrate_Empty', 16.9, 32.4, 0.2, 7, -0.2],
      ['Barrel', 15.6, 29.4, 0.46, 9], ['FarmCrate_Apple', 39.4, 26.6, 0.22, 7, 0.5],
      ['Prop_Wagon', 9.4, 18.4, 0.6, 16, 1.57], ['Bush_Common_Flowers', 15.6, 16.6, 0.32, 0], ['Bush_Common_Flowers', 22.4, 15.8, 0.3, 0],
      ['Bush_Common_Flowers', 35.2, 25.8, 0.32, 0], ['Bush_Common_Flowers', 10.6, 26.6, 0.3, 0],
      ['Rope_1', 35.6, 12.6, 0.05, 0], ['Vase_2', 24.2, 14.6, 0.2, 6],
      ['Mushroom_Common', 52.4, 15.2, 0.18, 0], ['Mushroom_Common', 57.6, 24.6, 0.16, 0, 1], ['Mushroom_Common', 47.6, 30.4, 0.18, 0, 2], ['Mushroom_Common', 62.4, 35.6, 0.16, 0, 3],
    ],
    // Chapter 5: the vanguard's wrecked siege engines in the woods east of the bridge (Kenney Castle Kit)
    thornwickSiege: [
      ['kc_siege-catapult-demolished', 57.4, 17.6, 0.34, 14, 0.6], ['kc_siege-ballista-demolished', 65.0, 22.6, 0.3, 11, -0.8],
      ['kc_siege-ram-demolished', 61.0, 34.4, 0.32, 12, 1.9], ['kc_siege-tower-demolished', 67.2, 31.0, 0.6, 15, 0.3],
    ],
    thornwickX: [
      ['Barrel_Holder', 29.8, 46.2, 0.5, 9, 1.57], ['Barrel', 23.4, 46.6, 0.46, 9],
      ['Anvil', 34, 49.8, 0.3, 8, 0], ['Workbench', 36.8, 48.6, 0.42, 9, 1.57], ['WeaponStand', 31.3, 48.4, 0.7, 7, 0],
      ['Table_Large', 26.4, 48.6, 0.3, 14, 0], ['Stool', 25.1, 48.9, 0.22, 0, 0.3], ['Stool', 27.7, 48.9, 0.22, 0, -0.4],
    ],
    greyhollow: [
      // the chapel graveyard (Kenney Graveyard Kit): more stones, a wooden cross, candles and an urn among the old graves
      ['kg_gravestone-cross', 8.9, 22.4, 0.4, 5, 0.2], ['kg_gravestone-round', 9.9, 24.4, 0.3, 5, -0.1], ['kg_gravestone-broken', 11.0, 24.5, 0.22, 5, 0.4],
      ['kg_gravestone-decorative', 15.2, 24.4, 0.34, 5, 0], ['kg_cross-wood', 16.4, 22.4, 0.45, 4, -0.2], ['kg_candle-multiple', 10.3, 22.4, 0.12, 0, 0.5],
      ['kg_urn-round', 11.4, 20.6, 0.2, 3, 0], ['kg_lantern-candle', 14.2, 19.6, 0.32, 3, 0.3],
      ['Workbench', 16.6, 54.0, 0.42, 9, 0], ['WeaponStand', 11.4, 53.6, 0.7, 7, 0.3], ['Bucket_Wooden_1', 12.6, 54.5, 0.16, 5],
      ['Barrel_Apples', 24.6, 49.6, 0.4, 8], ['FarmCrate_Apple', 32.0, 47.7, 0.22, 7, 0.4],
      ['Whetstone', 10.0, 52.6, 0.42, 10, 1.57], ['Shield_Wooden', 24.6, 39.6, 0.26, 6, 0.3], ['Vase_2', 14.6, 18.6, 0.2, 6],
      ['Rope_1', 38.4, 10.2, 0.05, 0], ['Chain_Coil', 47.2, 12.6, 0.04, 0], ['Pot_1', 42.6, 51.9, 0.12, 5],
      ['Bag', 43.6, 50.4, 0.24, 6, 0.6],
    ],
    ostrel: [
      ['FarmCrate_Apple', 39.1, 40.1, 0.22, 7, 0.2], ['FarmCrate_Carrot', 42.1, 40.1, 0.22, 7, -0.2],
      ['Bucket_Wooden_1', 35.9, 41.6, 0.16, 5], ['Barrel_Holder', 46.9, 40.5, 0.5, 9, 1.57],
      ['Stall_Cart_Empty', 50.5, 40.8, 0.95, 18, 0], ['BookStand', 14.0, 28.8, 0.55, 7, -0.5], ['Book_Stack_1', 13.6, 29.6, 0.1, 0, 0.3],
      ['Chest_Wood', 48.2, 15.4, 0.3, 8, 0],
    ],
    ashroads: [
      ['Cauldron', 20.5, 49.0, 0.3, 8], ['Bag', 26.4, 47.0, 0.24, 6, 0.5], ['Chest_Wood', 68.8, 51.4, 0.3, 8, 1.57],
      ['Crate_Metal', 70.6, 17.4, 0.36, 9, 0.2], ['Crate_Metal', 70.9, 16.4, 0.32, 9, -0.3],
      ['Chain_Coil', 70.4, 12.4, 0.04, 0], ['Pot_1', 21.4, 49.6, 0.12, 5], ['Table_Large', 66.6, 55.6, 0.3, 14, 0],
    ],
  };
  function dressZone() {
    const list = (DRESS[world.zone] || []).concat(world.zone === 'thornwick' && world.expanded ? DRESS.thornwickX : []);
    if (world.zone === 'thornwick' && world.theme === 'siege') list.push(...DRESS.thornwickSiege);
    list.forEach(([m, tx, ty, h, r, rot]) => {
      const x = tx * T, y = ty * T, near = (o) => Math.hypot(o.x - x, o.y - y) < r + 14;
      if (world.trees.some(near) || world.herbs.some(near) || world.deadTrees.some(near)) return;
      world.props.push({ type: 'pk', x, y, m, h, r, rot });
      if (r) world.colliders.push({ type: 'circle', x, y, r });
    });
  }

  // Colliders for solid things that only exist in the 3D set (dressing, village life, modelled props).
  // render3d measures them after every build and hands them here; they replace the previous set.
  world.addSolids = function (list) {
    world.colliders = world.colliders.filter(c => !c.r3);
    list.forEach(c => { c.r3 = true; world.colliders.push(c); });
    bucketize();
  };
  world.rebucket = () => bucketize();

  world.init = function () { world.loadZone('thornwick'); };
  AB.World = world;
})();
