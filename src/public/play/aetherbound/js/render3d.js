// Aetherbound: the 3D view. Thornwick and the Ashwood as one floating model tile in the "Tiny Diorama" look
// (STAGE kit + three.js). The game logic still runs in 2D pixel space; this file mirrors it into the model each frame.
(function () {
  const R = { ok: false, mode: 'off' };
  AB.R3 = R;
  const T = AB.TILE;
  let A, H, PAL, wx, wz, THREE, K;
  let S = null, cv = null, building = false, lastAspect = 0;
  let waterU = null, bridges = [];
  // height of the walking surface under a game-pixel position: the arched bridge deck, else the ground
  // underside of the arched bridge deck at x offset dx from its centre (high enough for a duck to pass under)
  function arcY(dx) { return 0.1 + 0.5 * (1 - (dx / 1.62) * (dx / 1.62)); }
  // terrace height under a game-pixel position, and the full walking height (terrace + bridge arch)
  function hAt(px, py) { const Wd = AB.World; return Wd && Wd.heightAt ? Wd.heightAt(px, py) : 0; }
  function gy(px, py) { return hAt(px, py) + deckY(px, py); }
  const hAtW = (x, z) => hAt((x + A.MW / 2) / A.U * T, (z + A.MD / 2) / A.U * T);
  function deckY(px, py) {
    if (!bridges.length) return 0;
    const x = wx(px), z = wz(py);
    let best = 0;
    for (let i = 0; i < bridges.length; i++) {
      const dx = x - bridges[i][0], dz = z - bridges[i][1];
      if (Math.abs(dz) > 0.8 || Math.abs(dx) > 1.8) continue;
      const top = arcY(Math.max(-1.5, Math.min(1.5, dx))) + 0.08;
      const y = Math.abs(dx) <= 1.5 ? top : top * (1 - (Math.abs(dx) - 1.5) / 0.3);
      if (y > best) best = y;
    }
    return best;
  }
  const waterMirror = { tMirror: { value: null }, uMirrorMatrix: { value: null } }; // matrix is created once THREE is loaded
  let scene, camera, worldRoot, land, sun, sky, paper, woods, houses = [], caches = [], runes = [], monoliths = [], fire, wellWater, smoke, waterTex, herbMesh, herbSig = '', deadGroups = [], sealMeshes = [], pagesGroup = null, trackMesh, tilt, kay, npcs = new Map(), pets = new Map(), foes = new Map(), bolts = [], enemyBolts = [], boltLight, glow, cards = [], cardQueue = [];
  const cam = { x: 0, z: 0, init: false };
  let lastCut = { x: 1e9, z: 1e9 };
  const ZONE_PAL = {
    thornwick:  { backdrop: '#b4d2de', evening: '#8f9fc4', grass: '#9fc47c', sun1: '#ffd9a6', sun2: '#ffa46a', sky1: '#a6bdf2', sky2: '#8592e6' },
    siege:      { backdrop: '#4a2b34', evening: '#2a1822', grass: '#7f8c68', sun1: '#ff9678', sun2: '#cc5248', sky1: '#7d6888', sky2: '#4f3a5c' },
    epilogue:   { backdrop: '#c8e4ec', evening: '#c8e4ec', grass: '#a6cc82', sun1: '#ffe6b8', sun2: '#ffe6b8', sky1: '#b8d4ff', sky2: '#b8d4ff' },
    greyhollow: { backdrop: '#a8b4bc', evening: '#5e6478', grass: '#7d8c5a', sun1: '#ffe6c2', sun2: '#d08a62', sky1: '#bccbe0', sky2: '#7a7aa6' },
    ostrel:     { backdrop: '#b6c4cf', evening: '#767a94', grass: '#b8b0a0', sun1: '#ffe2ba', sun2: '#d88a78', sky1: '#b0c2e8', sky2: '#7a7fa8' },
    ashroads:   { backdrop: '#c2ae92', evening: '#78625e', grass: '#a89a78', sun1: '#ffd098', sun2: '#cc7a54', sky1: '#cbb8a0', sky2: '#886f70' },
    archive:    { backdrop: '#09070d', evening: '#050408', grass: '#1c1824', sun1: '#ffd6d0', sun2: '#c8323c', sky1: '#4a2c44', sky2: '#2e1624' },
  };
  function zonePal() {
    const Wd = AB.World;
    if (Wd.zone === 'thornwick' && Wd.theme === 'siege') return ZONE_PAL.siege;
    if (Wd.zone === 'thornwick' && Wd.theme === 'epilogue') return ZONE_PAL.epilogue;
    return ZONE_PAL[Wd.zone] || ZONE_PAL.thornwick;
  }

  // ---------------------------------------------------------------- boot
  R.init = function () {
    try {
      THREE = window.THREE; K = window.K; A = window.AetherDiorama;
      if (!THREE || !K || !A) return false;
      const test = document.createElement('canvas');
      if (!(test.getContext('webgl2') || test.getContext('webgl'))) return false;
      ({ PAL, wx, wz } = A); H = A.helpers;
      build();
      addEventListener('resize', () => { clearTimeout(R._rt); R._rt = setTimeout(() => { const a = innerWidth / innerHeight; if (Math.abs(a - lastAspect) / lastAspect > 0.12) build(); }, 350); });
      hookLog();
      R.ok = true;
    } catch (e) { console.warn('3D view unavailable', e); R.ok = false; }
    return R.ok;
  };

  function size() {
    const mobile = Math.min(innerWidth, innerHeight) < 600;
    const budget = mobile ? 0.9e6 : 1.6e6, dpr = Math.min(1.5, devicePixelRatio || 1);
    let w = innerWidth * dpr, h = innerHeight * dpr; const k = Math.min(1, Math.sqrt(budget / (w * h)));
    return [Math.max(320, Math.round(w * k)), Math.max(240, Math.round(h * k))];
  }

  function build() {
    if (building) return; building = true;
    const old = cv; cv = document.createElement('canvas'); cv.id = 'gl'; cv.setAttribute('aria-hidden', 'true');
    const game = document.getElementById('game'); game.parentNode.insertBefore(cv, game);
    if (old) { try { S && S.renderer.dispose(); S && S.renderer.forceContextLoss(); } catch (e) {} old.remove(); }
    npcs.clear(); pets.clear(); foes.clear(); sprites = []; lanterns = []; bolts = []; enemyBolts = []; cards = []; houses = []; runes = []; monoliths = []; bridges = []; deadGroups = []; sealMeshes = []; pagesGroup = null; herbSig = ''; lastCut = { x: 1e9, z: 1e9 };
    const [w, h] = size(); lastAspect = innerWidth / innerHeight;
    const style = {
      id: 'aetherbound-live', duration: 1e9, fonts: [A.FONT],
      render: { samples: 1, shutter: 0, tone: 'neutral', exposure: 1.0, bloom: 0.5, bloomThreshold: 0.95, vignette: 0.4, grain: 0.0, saturation: 1.1, contrast: 1.06, fov: 20, near: 1, far: 400, background: PAL.backdrop },
    };
    S = K.createStage(cv, style, { samples: 1, width: w, height: h });
    scene = S.scene; camera = S.camera;
    makeWorld();
    S.setApi({ update() {} });
    tilt = S.addFilter(`uniform float focus, amt;
      void main(){
        float d = abs(vUv.y - focus);
        float r = amt * smoothstep(0.22, 0.6, d) * 9.0 * res.y / 900.0;
        vec3 c = texture2D(tex, vUv).rgb;
        if (r < 0.35) { gl_FragColor = vec4(c, 1.0); return; }
        vec3 acc = c; float wt = 1.0;
        for (int i = 0; i < 18; i++) { float a = float(i) * 2.39996; float rr = sqrt((float(i) + 0.5) / 18.0) * r; acc += texture2D(tex, vUv + vec2(cos(a), sin(a)) * rr / res).rgb; wt += 1.0; }
        gl_FragColor = vec4(acc / wt, 1.0);
      }`, { focus: { value: 0.5 }, amt: { value: 1 } });
    building = false;
  }

  function disposeGroup(root) {
    if (!root) return;
    root.traverse(o => {
      if (o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; } // sun and sky shadow maps (2048 and 1024 square) were kept after every chapter change
      if (o.geometry) o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(m => { if (m) { if (m.map) m.map.dispose(); m.dispose(); } });
    });
  }

  R.rebuildZone = function () {
    if (!R.ok || !S || !scene) return;
    S.mirrors.forEach(m => { try { m.rt && m.rt.dispose(); } catch (e) {} });
    S.mirrors = []; S.skyLights = []; S.softLights = [];
    if (worldRoot) { scene.remove(worldRoot); disposeGroup(worldRoot); worldRoot = null; }
    npcs.clear(); pets.clear(); foes.clear(); sprites = []; lanterns = []; bolts = []; enemyBolts = []; cards = []; cardQueue = [];
    houses = []; caches = []; runes = []; monoliths = []; bridges = []; deadGroups = []; sealMeshes = []; pagesGroup = null; life = null; fire = null; wellWater = null; herbMesh = null; herbSig = '';
    lastCut = { x: 1e9, z: 1e9 }; cam.init = false;
    makeWorld();
  };

  // ---------------------------------------------------------------- the model
  const WALLCOL = { greyhollow: ['#8d939c', '#a7adb5'], ostrel: ['#b9ab92', '#cfc3ab'], ashroads: ['#7a6a60', '#958476'], thornwick: ['#9a9a90', '#b0b0a6'] };
  const ROCKCOL = { greyhollow: '#868c96', ostrel: '#a39a8a', ashroads: '#6e625c', archive: '#3a3346' };
  function makeWorld() {
    const Wd = AB.World, zp = zonePal(), isInk = Wd.zone === 'archive';
    worldRoot = new THREE.Group(); scene.add(worldRoot);
    K.env(S, { top: '#c4dcf2', horizon: '#f2e8da', bottom: '#9db39a', intensity: isInk ? 0.25 : 0.4 });
    sun = K.sun(S, { pos: [-9, 13, 9], color: zp.sun1, power: isInk ? 2.4 : 3.3, size: 12, mapSize: 2048, far: 120 });
    sky = K.skyLight(S, { color: zp.sky1, power: isInk ? 0.7 : 0.95, size: 12, center: [0, 0, 0], mapSize: 1024, dist: 40 });
    worldRoot.add(sun, sun.target, sky, sky.target);
    const FLOOR = -4;
    paper = new THREE.MeshBasicMaterial({ color: zp.backdrop });
    H.put(worldRoot, new THREE.PlaneGeometry(900, 900), paper, [0, FLOOR, 0], [-Math.PI / 2, 0, 0], false);
    const shadeTex = K.canvasTex(512, 512, (ctx, Wc) => { ctx.filter = 'blur(30px)'; ctx.fillStyle = 'rgba(38,62,92,0.55)'; ctx.beginPath(); ctx.roundRect(60, 60, Wc - 120, Wc - 120, 60); ctx.fill(); });
    H.put(worldRoot, new THREE.PlaneGeometry(A.MW + 10, A.MD + 10), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: shadeTex }), [1.6, FLOOR + 0.02, -1], [-Math.PI / 2, 0, 0], false);

    land = H.tile(worldRoot, { w: A.MW + 0.6, d: A.MD + 0.6, r: 1.2, grassCol: zp.grass });
    land.traverse(o => { const m = o.material; if (m && !Array.isArray(m) && m.map && m.map.repeat && m.map.repeat.x === 2) m.map.repeat.set(9, 1); });
    const groundMat = new THREE.MeshPhysicalMaterial({ map: A.groundTexture(Wd), roughness: 0.95, sheen: isInk ? 0.1 : 0.6, sheenRoughness: 0.7, sheenColor: new THREE.Color('#e8f5b0') });
    H.put(land, new THREE.PlaneGeometry(A.MW, A.MD), groundMat, [0, 0.004, 0], [-Math.PI / 2, 0, 0], false);
    // river (the Archive has none)
    if (!Wd.noRiver) {
    const maxY = (Wd.H || 64) - 0.1;
    const pts = []; for (let y = -0.4; y <= (Wd.H || 64) + 0.4; y += 2) pts.push([wx(Wd.riverX(Math.min(maxY, Math.max(0, y))) * T), wz(y * T)]);
    const flat = (hex) => K.canvasTex(64, 64, (ctx) => { ctx.fillStyle = hex; ctx.fillRect(0, 0, 64, 64); });
    H.ribbon(land, pts, { width: 2.5, height: 0.05, texture: flat(isInk ? '#2a1d24' : PAL.stone[1]) });
    waterTex = flat('#ffffff'); waterTex.wrapS = THREE.RepeatWrapping;
    H.ribbon(land, pts, { width: 1.65, height: 0.06, texture: waterTex, period: 1 });
    const water = land.children[land.children.length - 1];
    water.material = waterMaterial(waterTex, isInk); water.receiveShadow = true;
    { land.updateMatrixWorld(true); const wy = land.localToWorld(new THREE.Vector3(0, 0.06, 0)).y;
      const rt = new THREE.WebGLRenderTarget(Math.round(S.W * 0.5), Math.round(S.H * 0.5), { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      waterMirror.tMirror.value = rt.texture; waterMirror.uMirrorMatrix.value = new THREE.Matrix4();
      S.mirrors.push({ mesh: water, rt, u: waterMirror, y: wy, rough: 0, cam: new THREE.PerspectiveCamera() }); }
    }
    makeTerrain(Wd, groundMat);
    const liftFrom = land.children.length;
    // bridges
    bridges = []; const bridgeGroups = [];
    const bridgeRows = Wd.bridgeRows || [];
    const slope = x => Math.atan(-1.0 * x / (1.62 * 1.62));
    bridgeRows.forEach(by => {
      const bridge = new THREE.Group(); bridge.position.set(wx(Wd.riverX(by) * T), 0, wz((by + 0.5) * T)); land.add(bridge); bridgeGroups.push(bridge); bridges.push([bridge.position.x, bridge.position.z]);
      for (let i = -6; i <= 6; i++) { const x = i * 0.25;
        H.box(bridge, 0.25, 0.08, 1.45, i % 2 ? PAL.kraft : '#b88a5a', [x, arcY(x) + 0.04, 0], 0.02, [0, 0, slope(x)]);
        for (const s of [-1, 1]) H.box(bridge, 0.27, 0.1, 0.08, '#6b4a2e', [x, arcY(x) - 0.04, s * 0.6], 0.01, [0, 0, slope(x)]); }
      for (const s of [-1, 1]) {
        const top = x => arcY(x) + 0.08 + 0.38;
        for (let i = -3; i <= 3; i++) { const x = i * 0.5; H.box(bridge, 0.07, 0.42, 0.07, PAL.timber, [x, arcY(x) + 0.08 + 0.21, s * 0.68], 0.02); }
        for (let i = -3; i < 3; i++) { const a = i * 0.5, b = a + 0.5, ya = top(a), yb = top(b);
          H.box(bridge, Math.hypot(0.5, yb - ya) + 0.04, 0.06, 0.06, PAL.timber, [(a + b) / 2, (ya + yb) / 2, s * 0.68], 0.02, [0, 0, Math.atan2(yb - ya, 0.5)]); }
      }
    });

    // buildings and props
    const rng = K.rng(3); houses = Wd.buildings.map(b => A.cottage(land, b, rng, { shared: true }));
    monoliths = []; flags = [];
    Wd.props.forEach(p => {
      if (AB.Elements && AB.Elements.prop(land, p, wx, wz)) return;
      if (AB.Props3D && AB.Props3D.prop(land, p, wx, wz, Wd.zone)) return;
      if (p.type === 'well') { const g = A.well(land, p); g.traverse(o => { if (o.material && o.material.roughness === 0.2) wellWater = o.material; }); }
      else if (p.type === 'dummy') A.dummy(land, p);
      else if (p.type === 'fence') A.fence(land, p);
      else if (p.type === 'monolith' && A.blackMonolith) monoliths.push(A.blackMonolith(land, p));
      else if (p.type === 'wall') {
        const w = p.w / T * A.U, d = p.d / T * A.U, x = wx(p.x), z = wz(p.y - p.d / 2), wc = WALLCOL[Wd.zone] || WALLCOL.greyhollow;
        // Medieval Village brick wall sections (CC0), greyed and tinted to the zone's stone, along the wall's run
        const along = w >= d, len = along ? w : d, n = Math.max(1, Math.round(len / 0.62)), seg = len / n, y0 = hAtW(x, z);
        for (let i = 0; i < n; i++) { const o = -len / 2 + (i + 0.5) * seg;
          AB.M3.shared(land).add('models/village/mv_Wall_UnevenBrick_Straight.glb', 'wall' + Wd.zone, { raw: true, tint: /./, grey: true, lift: 1.05 },
            { p: along ? [x + o, y0, z + 0.11 * (along ? d / 0.4 : 1)] : [x + 0.11 * w / 0.4, y0, z + o], r: [0, along ? 0 : Math.PI / 2, 0], s: [seg / 2, 0.86 / 3.12, (along ? d : w) / 0.4], c: wc[1] }); }
      }
      else if (p.type === 'rock') {
        const s = p.s || 1, g = H.put(land, new THREE.DodecahedronGeometry(0.34 * s, 0), ROCKCOL[Wd.zone] || PAL.stone[1], [wx(p.x), 0.2 * s, wz(p.y)], [p.x * 0.013, p.y * 0.021, 0.2]);
        g.scale.set(1.15, 0.78, 1);
      }
      else if (p.type === 'crate') { const s = 0.36 * (p.s || 1); H.box(land, s, s, s, '#9a7046', [wx(p.x), s / 2, wz(p.y)], 0.02, [0, (p.x + p.y) * 0.01, 0]); }
      else if (p.type === 'barrel') { const g = new THREE.Group(); g.position.set(wx(p.x), 0, wz(p.y)); land.add(g); H.put(g, new THREE.CylinderGeometry(0.15, 0.15, 0.4, 12), '#7a5232', [0, 0.2, 0]); for (const y of [0.08, 0.32]) H.put(g, new THREE.CylinderGeometry(0.155, 0.155, 0.03, 12), '#4a4a50', [0, y, 0]); }
      else if (p.type === 'cart') { const g = new THREE.Group(); g.position.set(wx(p.x), 0, wz(p.y)); land.add(g); H.box(g, 0.34, 0.24, 0.5, '#5c5c64', [0, 0.24, 0], 0.03); H.box(g, 0.28, 0.06, 0.44, '#3a3a40', [0, 0.37, 0], 0.02); for (const sx of [-1, 1]) for (const sz of [-1, 1]) H.put(g, new THREE.CylinderGeometry(0.07, 0.07, 0.04, 10), '#2a2a2e', [sx * 0.18, 0.08, sz * 0.15], [0, 0, Math.PI / 2]); for (let i = 0; i < 3; i++) H.put(g, new THREE.DodecahedronGeometry(0.07, 0), '#8a7a6a', [(i - 1) * 0.07, 0.42, (i - 1) * 0.1]); }
      else if (p.type === 'rail') {
        const x0 = wx(p.x0), z0 = wz(p.y0), x1 = wx(p.x1), z1 = wz(p.y1), L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0);
        const g = new THREE.Group(); g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); g.rotation.y = a; land.add(g);
        for (const sx of [-0.11, 0.11]) H.box(g, 0.025, 0.03, L, '#9a9aa4', [sx, 0.03, 0], 0.005);
        for (let k = -L / 2 + 0.1; k < L / 2; k += 0.22) H.box(g, 0.32, 0.025, 0.06, '#5a4230', [0, 0.012, k], 0.005);
      }
      else if (p.type === 'tunnel') {
        const g = new THREE.Group(); g.position.set(wx(p.x), 0, wz(p.y - 10)); land.add(g);
        H.box(g, 0.9, 0.08, 0.3, PAL.timber, [0, 0.82, 0], 0.02); for (const sx of [-0.4, 0.4]) H.box(g, 0.09, 0.82, 0.12, PAL.timber, [sx, 0.41, 0.05], 0.02);
        H.put(g, new THREE.PlaneGeometry(0.72, 0.78), new THREE.MeshBasicMaterial({ color: '#050407' }), [0, 0.39, -0.02], null, false);
      }
      else if (p.type === 'banner') { const g = new THREE.Group(); g.position.set(wx(p.x), 0, wz(p.y)); land.add(g); H.put(g, new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6), PAL.timber, [0, 0.75, 0]); const pv = new THREE.Group(); pv.position.set(0, 1.18, 0); g.add(pv); H.box(pv, 0.28, 0.5, 0.02, p.col || '#7a1c26', [0.15, 0, 0], 0.005); flags.push(pv); }
      else if (p.type === 'timber') { const g = new THREE.Group(); g.position.set(wx(p.x), 0, wz(p.y)); land.add(g); for (const sx of [-0.16, 0.16]) H.box(g, 0.06, 0.6, 0.06, PAL.timber, [sx, 0.3, 0], 0.01); H.box(g, 0.44, 0.07, 0.08, PAL.timber, [0, 0.62, 0], 0.01); }
      else if (p.type === 'cache') { const g = new THREE.Group(); g.position.set(wx(p.x), 0, wz(p.y)); land.add(g); H.box(g, 0.34, 0.2, 0.24, '#8a5428', [0, 0.1, 0], 0.03); H.box(g, 0.36, 0.08, 0.26, '#a8703a', [0, 0.23, 0], 0.03); H.box(g, 0.06, 0.08, 0.02, '#e8c46a', [0, 0.16, 0.13], 0.005); caches.push({ g, id: p.id }); }
      else if (p.type === 'tent') {
        const g = new THREE.Group(); g.position.set(wx(p.x), 0, wz(p.y)); land.add(g);
        H.put(g, new THREE.ConeGeometry(0.5, 0.78, 4), p.col || '#7a6a52', [0, 0.39, 0], [0, Math.PI / 4, 0]);
        H.box(g, 0.2, 0.3, 0.03, '#2a211c', [0, 0.15, 0.33], 0.01);
        H.box(g, 0.04, 0.95, 0.04, PAL.timber, [0, 0.47, 0], 0.01);
      }
    });
    if (Wd.campfire) fire = A.campfire(land, Wd.campfire);
    runes = Wd.props.filter(p => p.type === 'stone').map((p, i) => A.standingStone(land, p, i));
    woods = Wd.trees.length ? A.forest(land, Wd.trees) : null;
    if (Wd.herbs.length) herbMesh = A.herbs(land, Wd.herbs);
    deadGroups = Wd.deadTrees.map(d => {
      const g = new THREE.Group(); g.position.set(wx(d.x), 0, wz(d.y)); land.add(g);
      H.put(g, new THREE.CylinderGeometry(0.06, 0.1, 1.0, 8), '#9d9a94', [0, 0.5, 0]);
      H.put(g, new THREE.CylinderGeometry(0.03, 0.045, 0.5, 6), '#9d9a94', [0.13, 0.82, 0], [0, 0, -0.8]);
      H.put(g, new THREE.CylinderGeometry(0.025, 0.035, 0.4, 6), '#9d9a94', [-0.11, 0.7, 0], [0, 0, 0.9]);
      const mark = H.put(g, new THREE.TorusGeometry(0.1, 0.025, 8, 20), PAL.accent, [0, 0.55, 0], [Math.PI / 2, 0, 0]);
      const stump = H.put(g, new THREE.CylinderGeometry(0.1, 0.12, 0.14, 10), '#b89a74', [0, 0.07, 0]);
      return { g, d, mark, stump, parts: g.children.slice(0, 3) };
    });
    sealMeshes = (Wd.seals || []).map(s => {
      const g = new THREE.Group(); g.position.set(wx(s.x), 0, wz(s.y)); land.add(g);
      H.put(g, new THREE.CylinderGeometry(0.24, 0.3, 0.35, 8), PAL.stone[2], [0, 0.17, 0]);
      const mat = new THREE.MeshStandardMaterial({ color: '#ff4d57', emissive: '#ff3b45', emissiveIntensity: 2.2, roughness: 0.35 });
      const orb = H.put(g, new THREE.OctahedronGeometry(0.16, 0), mat, [0, 0.62, 0]);
      return { s, g, orb, mat };
    });
    // stand every static piece on the terrace under it (instanced trees and herbs place their own heights)
    for (let i = liftFrom; i < land.children.length; i++) { const o = land.children[i]; if (o.isInstancedMesh) continue; o.position.y += hAtW(o.position.x, o.position.z); }
    // set dressing, ground cover and the people and animals that live here (js/dressing.js)
    if (AB.Dress) AB.Dress.build({ THREE, K, H, A, PAL, land, wx, wz, hAt, hAtW, T, spriteOf, flags, Wd });
    if (isInk && A.floatingPages) pagesGroup = A.floatingPages(land);
    trackMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.06, 10), new THREE.MeshBasicMaterial({ color: PAL.accent, transparent: true, opacity: 0.75, depthWrite: false }), Math.max(1, Wd.tracks.length));
    Wd.tracks.forEach((tr, i) => K.place(trackMesh, i, [wx(tr.x), 0.012, wz(tr.y)], [-Math.PI / 2, 0, 0], [1, 1.35, 1]));
    land.add(trackMesh); trackMesh.visible = false;
    smoke = H.puffs(land, 30); for (let n = 0; n < 30; n++) K.place(smoke.mesh, n, [0, -9, 0], null, 1e-4);

    // the hero and the bolt pools
    function kaydenLook(Ls) {
      const ch = Ls.chapter || 1, F = Ls.flags || {};
      if (F.epilogue) {
        return { ageStage: 3, body: Ls.unwritten ? '#4f6d7a' : '#8a3538', trim: '#efe4cf', hair: '#2e2017', hat: 'hair', style: 'short', outfit: 'coat', pants: '#36323c', scarf: Ls.unwritten ? '#d8b45a' : '#7a2a2e', cape: '#483b3a', bag: '#8a6240', redGlint: false };
      }
      if (ch >= 5) {
        return { ageStage: 3, body: Ls.unwritten ? '#3c5a6a' : '#4a1b24', trim: '#c8323c', hair: '#2a1c14', hat: 'hair', style: 'messy', outfit: 'coat', pants: '#2c2732', cape: Ls.unwritten ? '#2d4552' : '#7a1c26', bag: '#6a4a30', redGlint: !Ls.unwritten };
      }
      if (ch >= 3) {
        return { ageStage: 2, body: F.pact || Ls.title === 'bound' ? '#2c303e' : '#6e272d', trim: '#e8d8be', hair: '#312219', hat: 'hair', style: 'messy', outfit: ch >= 4 ? 'coat' : 'tunic', pants: '#3a343d', scarf: '#a83a44', bag: '#7a5638', redGlint: true };
      }
      if (ch === 2) {
        return { ageStage: 1, body: '#b0383a', trim: '#efe2c8', hair: '#37261b', hat: 'hair', style: 'messy', outfit: 'tunic', pants: '#453b34', scarf: '#c8484c', bag: '#8a6240', redGlint: !!F.reverseWrite };
      }
      return { ageStage: 0, body: PAL.accent, trim: '#f1e6cf', hair: '#3b2a1e', hat: 'hair', style: 'messy', outfit: 'tunic', pants: '#4a4038', bag: '#8a6240', redGlint: false };
    }
    kay = A.hero(land);
    spriteOf(kay.g, 'person', { ageStage: 0, body: PAL.accent, trim: '#f1e6cf', hair: '#3b2a1e', hat: 'hair', style: 'messy', pants: '#4a4038', bag: '#8a6240' }, 0.85, (mv) => {
      const p = AB.Game && AB.Game.player, Ls = AB.Ledger.S, F = Ls.flags, ch = Ls.chapter || 1; if (!p) return {};
      const wt = Math.max(Ls.weaponTier || 0, F.swordUp ? 1 : 0);
      const sw = wt >= 2 ? 'steel' : wt === 1 ? 'iron' : 'wood';
      const held = (p.hold > 0 || p.swing > 0) ? (p.tool === 'axe' ? 'axe' : sw) : null;
      const grow = ch >= 6 ? 1.18 : ch >= 5 ? 1.15 : ch >= 4 ? 1.12 : ch >= 3 ? 1.09 : ch >= 2 ? 1.04 : 0.94;
      const o = { held, backA: held && held !== 'axe' ? null : sw, backB: F.hatchet && held !== 'axe' ? 'axe' : null, grow, look: kaydenLook(Ls) };
      if (p.swing > 0) { o.pose = 'atk'; o.atk = Math.round((1 - p.swing / 0.22) * 4) / 4; }
      else if (p.dashT > 0) o.pose = 'dash';
      else if (p.inv > 0.45) o.pose = 'hurt';
      else if (p.castCd > 0.1 || p.rewriteCd > 0.45) o.pose = 'cast';
      else if (p.healCd > 0.4) o.pose = 'heal';
      return o;
    });
    const boltMat = new THREE.MeshStandardMaterial({ color: '#bfe8ff', emissive: PAL.mana, emissiveIntensity: 4, roughness: 0.3 });
    for (let i = 0; i < 8; i++) { const b = H.put(land, new THREE.SphereGeometry(0.13, 16, 10), boltMat.clone(), [0, -5, 0], null, false); b.visible = false; bolts.push(b); }
    for (let i = 0; i < 16; i++) {
      const em = new THREE.MeshStandardMaterial({ color: '#ff9098', emissive: '#ff3b45', emissiveIntensity: 3.5, roughness: 0.3 });
      const b = H.put(land, new THREE.SphereGeometry(0.11, 12, 8), em, [0, -5, 0], null, false);
      b.visible = false; enemyBolts.push(b);
    }
    boltLight = new THREE.PointLight(PAL.mana, 0, 4, 2); land.add(boltLight);
    glow = new THREE.PointLight(PAL.mana, 0, 5, 2); land.add(glow);
    if (Wd.zone === 'thornwick' && Wd.theme !== 'siege') makeLife();
    if (Wd.lamps || Wd.zone === 'thornwick') makeLanterns(Wd.lamps);
    pixelize(worldRoot);
    const builtTo = land.children.length;
    const skipRoots = () => [bridgeGroups, sprites, kay, bolts, enemyBolts, boltLight, glow, trackMesh, smoke, caches, deadGroups, sealMeshes, runes, houses, woods, herbMesh, pagesGroup, life];
    const myLand = land;
    solidify(liftFrom, builtTo, skipRoots());
    // modelled props stream in a moment later; measure again once they have arrived
    [1500, 4000, 9000].forEach(ms => setTimeout(() => { if (land === myLand) solidify(liftFrom, builtTo, skipRoots()); }, ms));
  }

  // Everything solid in the set gets a collider, so Kayden can't walk through a barrow, a washing post or a
  // market stall that world.js never listed as an obstacle. Each piece of the set is measured where it stands:
  // anything taller than a shin whose footprint is still open ground becomes a circle (round things) or a box
  // (long things). Moving life (people, animals, bolts, particles) and pieces that already have colliders or
  // must stay walkable (bridges) are skipped. Ground cover is instanced and low, so it stays walk-through.
  function solidify(from, to, skipRoots) {
    const Wd = AB.World; if (!Wd || !Wd.addSolids) return;
    const skip = new Set();
    const grab = (v, d) => {
      if (!v || d > 5 || typeof v !== 'object' || ArrayBuffer.isView(v)) return;
      if (v.isObject3D) { skip.add(v); return; }
      if (v instanceof Map) { v.forEach(x => grab(x, d + 1)); return; }
      (Array.isArray(v) ? v : Object.values(v)).forEach(x => grab(x, d + 1));
    };
    grab(skipRoots, 0);
    const st = AB.Dress && AB.Dress._st && AB.Dress._st();
    // dressing's moving life; its fires, banners and props stay solid
    if (st) Object.keys(st).forEach(k => { if (k !== 'fires' && k !== 'flags' && k !== 'occ') grab(st[k], 1); });
    Wd.addSolids([]);                                                                 // measure against world.js colliders only
    land.updateMatrixWorld(true);
    const px = x => (x + A.MW / 2) / A.U * T, pz = z => (z + A.MD / 2) / A.U * T;
    const box = new THREE.Box3(), foot = new THREE.Box3(), mb = new THREE.Box3(), out = [];
    const solidMesh = m => m.isMesh && !m.isSprite && !m.isInstancedMesh && m.visible && !skip.has(m) && m.geometry && !(m.material && m.material.transparent && m.material.opacity < 0.6);
    const measure = (o, into) => { into.makeEmpty(); o.traverseVisible(m => { if (!solidMesh(m)) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); mb.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); into.union(mb); }); };
    const visit = (o, depth, path) => {
      if (skip.has(o) || o.isSprite || o.isPoints || o.isLine || o.isLight || o.isInstancedMesh || !o.visible) return;
      measure(o, box);
      if (box.isEmpty()) return;
      const sx = box.max.x - box.min.x, sz = box.max.z - box.min.z;
      if (sx > 3 || sz > 3) { if (depth < 5) o.children.forEach((c, k) => visit(c, depth + 1, path + '.' + k)); return; }
      const g = Wd.heightAt(px((box.min.x + box.max.x) / 2), pz((box.min.z + box.max.z) / 2));
      if (box.max.y - Math.max(box.min.y, g) < 0.22 || box.min.y > g + 0.45) return;   // ankle-high, or hanging overhead
      // the footprint is what stands on the ground: a lantern's post, not the arm it hangs from
      foot.makeEmpty();
      o.traverseVisible(m => { if (!solidMesh(m)) return; mb.copy(m.geometry.boundingBox || m.geometry.computeBoundingBox() || m.geometry.boundingBox).applyMatrix4(m.matrixWorld); if (mb.min.y < g + 0.3) foot.union(mb); });
      if (foot.isEmpty()) return;
      const x0 = px(foot.min.x), x1 = px(foot.max.x), y0 = pz(foot.min.z), y1 = pz(foot.max.z), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      let hit = 0;
      for (let i = 1; i < 4; i++) for (let j = 1; j < 4; j++) if (Wd.solidAt(x0 + (x1 - x0) * i / 4, y0 + (y1 - y0) * j / 4, 0)) hit++;
      if (hit) return;                                                                 // already (partly) solid
      const w = x1 - x0, d = y1 - y0, lo = Math.min(w, d), hi = Math.max(w, d);
      const c = hi < 1.2 * lo + 4 ? { type: 'circle', x: cx, y: cy, r: Math.max(4, Math.min(16, (w + d) / 4 * 0.85)) }
        : { type: 'rect', x: cx - Math.max(5, w * 0.8) / 2, y: cy - Math.max(5, d * 0.8) / 2, w: Math.max(5, w * 0.8), h: Math.max(5, d * 0.8) };
      c.src = path; out.push(c);
    };
    for (let i = from; i < Math.min(to, land.children.length); i++) visit(land.children[i], 0, '' + i);
    Wd.addSolids(out);
    R._solids = out;
    // anyone now standing inside a new collider steps out to open ground
    const G = AB.Game, E = AB.Ent;
    if (G && E && E.freeSpot) {
      if (G.player) { const [x, y] = E.freeSpot(G.player.x, G.player.y, G.player.r || 9); G.player.x = x; G.player.y = y; }
      (G.enemies || []).forEach(e => { const [x, y] = E.freeSpot(e.x, e.y, e.r || 10); e.x = x; e.y = y; });
    }
  }



  // terraces: a lit top for every raised or sloped tile (textured with the same ground map) and a rock face on
  // every edge where the ground steps down
  function makeTerrain(Wd, groundMat) {
    if (!Wd.cliffs || (!Wd.cliffs.length && !(Wd.ramps || []).length)) return;
    const tw = Wd.W, th = Wd.H, top = [], tuv = [], P = (cx, cy, h) => [wx(cx * T), h + 0.006, wz(cy * T)];
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
      const raised = Wd.hgt[y * tw + x] > 0.01 || Wd.rampAt(x, y);
      if (!raised || Wd.tileAt(x, y) === 10) continue;
      const c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([fx, fy]) => P(x + fx, y + fy, Wd.surf(x, y, fx, fy)));
      const u = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([fx, fy]) => [(x + fx) / tw, 1 - (y + fy) / th]);
      for (const k of [0, 2, 1, 0, 3, 2]) { top.push(...c[k]); tuv.push(...u[k]); }
    }
    if (top.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(top, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tuv, 2)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, groundMat); m.receiveShadow = true; m.castShadow = true; land.add(m);
    }
    const rc = ROCKCOL[Wd.zone] || '#8a8478';
    const rockTex = K.canvasTex(128, 128, (ctx) => {
      ctx.fillStyle = rc; ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.08)'; ctx.fillRect(0, i * 14 + (i * 7) % 5, 128, 5 + (i % 3) * 2); }
      for (let i = 0; i < 260; i++) { ctx.fillStyle = `rgba(0,0,0,${0.05 + (i % 5) * 0.03})`; ctx.fillRect((i * 37) % 128, (i * 53) % 128, 3 + i % 4, 2); }
      ctx.fillStyle = 'rgba(70,110,50,0.55)'; ctx.fillRect(0, 0, 128, 6);
    });
    rockTex.wrapS = rockTex.wrapT = THREE.RepeatWrapping;
    const pos = [], uv = [], nrm = [];
    for (const c of Wd.cliffs) {
      const a = [c.x0, c.y0], b = [c.x1, c.y1];
      const q = [P(a[0], a[1], c.top0), P(b[0], b[1], c.top1), P(b[0], b[1], c.bot1 - 0.02), P(a[0], a[1], c.bot0 - 0.02)];
      // nudge the face a hair toward the low side so it never z-fights the terrace edge
      const nx = c.nx * 0.004, nz = c.ny * 0.004; q.forEach(v => { v[0] += nx; v[2] += nz; });
      const along = (c.x0 + c.y0) * 0.5, U = [[along, c.top0 * 2], [along + 0.5, c.top1 * 2], [along + 0.5, c.bot1 * 2], [along, c.bot0 * 2]];
      // wind each face so its front looks toward the low side (a double-sided material flips back-face normals)
      const e1 = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]], e2 = [q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2]];
      const cx = e1[1] * e2[2] - e1[2] * e2[1], cz = e1[0] * e2[1] - e1[1] * e2[0];
      const order = (cx * c.nx + cz * c.ny) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const k of order) { pos.push(...q[k]); uv.push(...U[k]); nrm.push(c.nx, 0, c.ny); }
    }
    if (pos.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.92, side: THREE.DoubleSide })); m.castShadow = false; m.receiveShadow = true; land.add(m);
    }
  }

  // lantern posts along the village lanes: warm practicals with a breathing flame and a glow card for bloom
  function makeLanterns(spots) {
    const glowTex = K.canvasTex(64, 64, (ctx) => { const gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,214,140,1)'); gr.addColorStop(0.35, 'rgba(255,170,80,0.45)'); gr.addColorStop(1, 'rgba(255,140,60,0)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 64); });
    const flame = new THREE.MeshStandardMaterial({ color: '#ffcf7a', emissive: '#ffb04a', emissiveIntensity: 3.2 });
    (spots || [[20.2, 16.5], [22.1, 22.6], [19.6, 28.3], [27.4, 21.9], [32.2, 15.8], [41.6, 20.2], [16.4, 30.2]]).forEach(([x, y]) => {
      const g = new THREE.Group(); g.position.set(wx(x * T), hAt(x * T, y * T), wz(y * T)); land.add(g);
      H.box(g, 0.06, 0.9, 0.06, PAL.timber, [0, 0.45, 0], 0.015); H.box(g, 0.22, 0.04, 0.04, PAL.timber, [0.08, 0.88, 0], 0.01);
      H.box(g, 0.13, 0.04, 0.13, '#3b3430', [0.16, 0.86, 0], 0.01); H.box(g, 0.11, 0.14, 0.11, '#3b3430', [0.16, 0.74, 0], 0.01);
      H.put(g, new THREE.BoxGeometry(0.08, 0.1, 0.08), flame, [0.16, 0.74, 0], null, false);
      const light = new THREE.PointLight('#ffb866', 1.6, 3.2, 1.6); light.position.set(0.16, 0.7, 0.18); g.add(light);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 })); glow.position.set(0.16, 0.74, 0.02); glow.scale.setScalar(0.62); g.add(glow);
      lanterns.push({ g, light, glow });
    });
  }

  // pixel-art surfaces: every lit material is shaded in a short brightness ramp, picked through a 4x4 Bayer
  // dither on a world-space texel grid (about 22 texels a metre), plus a faint per-texel grain
  const pixelize = (root) => AB.Sprites.pixelize(THREE, root);

  // pixel sprites ----------------------------------------------------------
  // every character is drawn as a stepped pixel sprite on a camera-facing card (js/sprites.js); the old
  // 3D peg stays as an invisible anchor so all the movement code keeps working unchanged
  let sprites = [], lanterns = [], flags = [];
  function spriteOf(g, kind, look, scale, stateFn, faceFn) {
    const spr = AB.Sprites.make(THREE, kind, look, scale); land.add(spr.mesh);
    const e = { g, spr, stateFn, faceFn, kind, last: null, moveT: 0, ph: Math.random() * 7, wph: Math.random(), stride: spr.mesh.geometry.parameters.height * (AB.Sprites.STRIDE[kind] || 1) };   // ph: so idles don't breathe in step
    sprites.push(e); return e;
  }
  const pegFace = (g) => Math.PI / 2 - g.rotation.y;
  function syncSprites(dt, t, yaw) {
    sprites = sprites.filter(e => { if (e.g.parent) return true; land.remove(e.spr.mesh); e.spr.mesh.geometry.dispose(); e.spr.tex.dispose(); return false; });
    sprites.forEach(e => {
      const g = e.g; let vis = g.visible; for (let p = g.parent; p && vis; p = p.parent) vis = p.visible;
      g.traverse(o => { if (o.isMesh) o.visible = false; });
      const m = e.spr.mesh; m.visible = vis; if (!vis) { e.last = null; return; }
      const pos = g.position;
      let moving = false;
      if (e.last) {
        const sp = Math.hypot(pos.x - e.last[0], pos.z - e.last[1]) / Math.max(dt, 1e-3); e.moveT = sp > 0.2 ? 0.12 : Math.max(0, e.moveT - dt); moving = e.moveT > 0;
        // walk phase follows the ground covered, so a slow walker takes slow steps and feet don't skate
        if (sp > 0.2 && sp < 30) e.wph += sp * dt / e.stride;
      }
      e.last = [pos.x, pos.z];
      const a = (e.faceFn || pegFace)(g), v = AB.Sprites.view(a, yaw), FR = AB.Sprites.FR;
      const st = Object.assign({ dir: v.dir, flip: v.flip, pose: moving ? 'walk' : 'idle', frame: moving ? Math.floor(e.wph * FR.walk) % FR.walk : Math.floor((t + e.ph) * 5) % FR.idle }, e.stateFn ? e.stateFn(moving, t, a, yaw, e.wph) : {});
      // action poses (cast, heal, dash, hurt) loop their own short cycle; others hold one drawing
      if (st.pose !== 'walk' && st.pose !== 'idle' && !(e.stateFn && 'frame' in st && e.kind !== 'person')) st.frame = /^(cast|heal|dash|hurt)$/.test(st.pose) ? Math.floor(t * 12) % FR.act : 0;
      e.spr.set(st);
      // the card leans back towards the scenery; slide it forward by about half that lean so its upper body
      // never sinks into a wall or door the actor is standing against
      const sy = st.sy || 1, lean = m.geometry.parameters.height * sy * 0.276 * 0.6;
      m.position.set(pos.x + Math.sin(yaw) * lean, pos.y, pos.z + Math.cos(yaw) * lean); m.rotation.set(-0.28, yaw, 0);
      const gr = st.grow || 1;                     // older characters (Chapter 2) stand taller
      m.scale.set(gr / Math.sqrt(sy), gr * sy, gr);
    });
  }

  // ambient life ---------------------------------------------------------
  // Purely visual: fish that leap from the river, ducks along the banks, birds crossing overhead and
  // two farmers working the big field. None of it touches game logic; the river mirror reflects it all.
  const WY = 0.066;                                   // water surface (land-local)
  let life = null;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const riverAt = (ty) => [wx(AB.World.riverX(Math.max(0, Math.min((AB.World.H || 64) - 0.1, ty))) * T), wz(ty * T)];
  const tyOf = (z) => (z + A.MD / 2) / A.U;
  function makeLife() {
    life = { fish: null, jump: null, nextJump: 3, rings: [], drops: null, ducks: [], birds: null, nextBirds: 6, flock: null, farmers: [] };
    const ringMat = () => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
    for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 32), ringMat()); m.rotation.x = -Math.PI / 2; m.visible = false; land.add(m); life.rings.push({ m, age: 9, life: 1, size: 0.3 }); }
    // fish: a little silver-gold body and a forked tail, nose along +x
    { const g = new THREE.Group(); g.visible = false; land.add(g);
      const fm = new THREE.MeshPhysicalMaterial({ color: '#c9a35e', metalness: 0.55, roughness: 0.28, clearcoat: 1 });
      const body = H.put(g, new THREE.SphereGeometry(1, 16, 10), fm, [0, 0, 0]); body.scale.set(0.12, 0.045, 0.035);
      const tail = H.put(g, new THREE.ConeGeometry(0.05, 0.08, 4), fm, [-0.14, 0, 0], [0, 0, Math.PI / 2]); tail.scale.set(1, 1, 0.25);
      H.put(g, new THREE.ConeGeometry(0.02, 0.05, 3), fm, [0.01, 0.05, 0], [0, 0, -0.5]);
      g.scale.setScalar(1.5); life.fish = g; }
    const dm = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial({ color: '#e9f7ff', transparent: true, opacity: 0.85 }), 24);
    for (let i = 0; i < 24; i++) K.place(dm, i, [0, -9, 0], null, 1e-4); land.add(dm); life.drops = { m: dm, p: [] };
    // ducks: four mallards and a brown hen, homes spread along the village stretch of river
    [[14, -0.3, 1], [17.5, 0.35, 0], [25, -0.4, 1], [27.5, 0.2, 1], [33, 0.1, 0]].forEach(([ty, s, drake]) => {
      const g = new THREE.Group(); g.rotation.order = 'YXZ'; land.add(g);
      const body = H.put(g, new THREE.SphereGeometry(1, 16, 12), drake ? '#d8d2c4' : '#9a7650', [0, 0.05, 0]); body.scale.set(0.12, 0.065, 0.075);
      H.put(g, new THREE.ConeGeometry(0.045, 0.09, 8), drake ? '#3b3a38' : '#7f6040', [-0.12, 0.08, 0], [0, 0, 2.0]);
      const head = new THREE.Group(); head.position.set(0.09, 0.13, 0); g.add(head);
      H.put(head, new THREE.SphereGeometry(0.045, 14, 10), drake ? '#2f6e45' : '#8a6a46', [0, 0, 0]);
      if (drake) H.put(head, new THREE.TorusGeometry(0.035, 0.008, 6, 16), '#f4f1e8', [-0.01, -0.035, 0], [Math.PI / 2, 0, 0]);
      const bill = H.put(head, new THREE.SphereGeometry(1, 10, 6), '#e8a832', [0.05, -0.008, 0]); bill.scale.set(0.035, 0.012, 0.022);
      H.put(g, new THREE.SphereGeometry(1, 10, 8), drake ? '#7a7f8a' : '#7d5d3d', [-0.01, 0.075, 0.06]).scale.set(0.08, 0.03, 0.02);
      H.put(g, new THREE.SphereGeometry(1, 10, 8), drake ? '#7a7f8a' : '#7d5d3d', [-0.01, 0.075, -0.06]).scale.set(0.08, 0.03, 0.02);
      const legs = H.put(g, new THREE.BoxGeometry(0.02, 0.05, 0.08), '#e8a832', [0, -0.005, 0]);
      const wake = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 28), ringMat()); wake.rotation.x = -Math.PI / 2; land.add(wake);
      g.scale.setScalar(1.5);
      life.ducks.push({ g, head, legs, wake, home: ty, ty, s, tty: ty, ts: s, rest: 0, hd: 0, ph: Math.random() * 6, spd: 0.22 });
    });
    // birds: a small flock of dark gulls; wings are pivoted boxes
    { const flock = new THREE.Group(); flock.visible = false; land.add(flock); const birds = [];
      for (let i = 0; i < 5; i++) {
        const b = new THREE.Group(); flock.add(b);
        const bb = H.put(b, new THREE.SphereGeometry(1, 10, 8), '#3d4350', [0, 0, 0]); bb.scale.set(0.13, 0.04, 0.045);
        const wings = [-1, 1].map(sd => { const w = new THREE.Group(); w.position.set(0.01, 0.01, sd * 0.03); b.add(w); H.box(w, 0.09, 0.012, 0.24, '#4a505e', [0, 0, sd * 0.12], 0.005); return { w, sd }; });
        birds.push({ b, wings, off: [-Math.abs(i - 2) * 0.55 - (i ? 0.1 : 0), (i % 2 ? 0.12 : -0.08), (i - 2) * 0.5], ph: Math.random() * 6 });
      }
      flock.scale.setScalar(1.15);
      life.flock = { g: flock, birds, t: 0, dur: 0, from: null, dir: null }; }
    // farmers: one hoeing down the rows, one planting from a basket (field tiles x 8-16, y 31-40)
    const hoer = A.villager(land, '#7d8f5a', 'cap', 1);
    const hoe = new THREE.Group(); hoe.position.set(0.1, 0.32, 0.05); hoer.add(hoe);
    H.box(hoe, 0.03, 0.5, 0.03, PAL.timber, [0, 0.05, 0], 0.01); H.box(hoe, 0.1, 0.035, 0.16, '#9aa2aa', [0, -0.2, 0.07], 0.01);
    hoer.rotation.order = 'YXZ';
    const planter = A.villager(land, '#b06f4e', 'hair', 0.95); planter.rotation.order = 'YXZ';
    const basket = H.put(planter, new THREE.CylinderGeometry(0.07, 0.055, 0.08, 12), PAL.kraft, [0.02, 0.28, 0.13]);
    const seedlings = new THREE.InstancedMesh(new THREE.ConeGeometry(0.035, 0.08, 5), new THREE.MeshStandardMaterial({ color: '#6fae46', roughness: 0.8 }), 40);
    for (let i = 0; i < 40; i++) K.place(seedlings, i, [0, -9, 0], null, 1e-4); seedlings.castShadow = true; land.add(seedlings);
    for (let i = 0; i < 13; i++) K.place(seedlings, i, [wx((9 + i * 0.5) * T), 0.05, wz(38.1 * T)], [0, rnd(0, 3), 0], 1.2);   // the row already planted
    life.farmers = [
      { g: hoer, tool: hoe, kind: 'hoe', row: 33.2, x: 9.2, dir: 1, act: 0, step: 0, pc: 0 },
      { g: planter, tool: basket, kind: 'plant', row: 37.2, x: 14.8, dir: -1, act: 0, step: 0, seeds: seedlings, n: 13, pc: 0 }
    ];
    spriteOf(life.farmers[0].g, 'person', { body: '#7d8f5a', trim: '#d9c99a', hat: 'cap', capCol: '#c9a45a', outfit: 'overalls', beard: '#6b4a2e' }, 1, (mv) => { const fa = life.farmers[0]; return (fa.lift || 0) > 0.05 ? { pose: 'atk', atk: fa.lift > 0.5 ? 0 : 1, held: 'axe' } : { held: 'axe', pose: mv ? 'walk' : 'idle' }; });
    spriteOf(life.farmers[1].g, 'person', { body: '#b06f4e', trim: '#e8d6a8', hair: '#6b4a2e', hat: 'hair', style: 'bun', outfit: 'apron' }, 0.95, (mv) => (life.farmers[1].bend || 0) > 0.3 ? { pose: 'crouch' } : {});
    makeLife2();
  }
  function ring(x, z, size, dur, op) {
    const r = life.rings.reduce((a, b) => (b.age / b.life > a.age / a.life ? b : a));
    r.m.position.set(x, WY + 0.004, z); r.age = 0; r.life = dur; r.size = size; r.op = op || 0.55; r.m.visible = true;
  }
  function splash(x, z, n, up) {
    ring(x, z, 0.32, 1.1); ring(x, z, 0.18, 0.7, 0.4);
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.3), v = rnd(0.3, 0.8); life.drops.p.push({ x, y: WY, z, vx: Math.cos(a) * v, vy: rnd(0.8, 1.6) * up, vz: Math.sin(a) * v, t: 0 }); }
    if (life.drops.p.length > 24) life.drops.p.splice(0, life.drops.p.length - 24);
  }
  // village life, second pass: flower beds, butterflies, chickens, washing on a line,
  // two kids playing tag, petals on the wind and fireflies at dusk. All visual; nothing here touches the game.
  function makeLife2() {
    const W2 = AB.World, tp = (tx, ty) => [wx(tx * T), wz(ty * T)];
    const offLand = (tx, ty, m) => {
      if (Math.abs(tx - W2.riverX(ty)) < 2.4) return true;
      if (tx > 7.4 && tx < 16.6 && ty > 30.4 && ty < 40.6) return true;
      if (Math.hypot(tx - 27.5, ty - 23.5) < 2) return true;
      return W2.buildings.some(b => tx > b.x / T - m && tx < (b.x + b.w) / T + m && ty > b.y / T - m && ty < (b.y + b.h) / T + m);
    };
    // flowers: instanced heads in five colours on short stems
    const COLS = ['#f28cb4', '#ffd25a', '#f6f1e8', '#b58cf0', '#ff6a5a', '#8fd0ff'], spots = [], clusters = [];
    W2.buildings.forEach(b => { const y = (b.y + b.h) / T + 0.35, x0 = b.x / T + 0.35, x1 = (b.x + b.w) / T - 0.35, mid = (x0 + x1) / 2, c = COLS[Math.floor(Math.random() * COLS.length)];
      for (let x = x0; x <= x1; x += 0.22) if (Math.abs(x - mid) > 0.75) spots.push([x + rnd(-0.05, 0.05), y + rnd(-0.08, 0.08), Math.random() < 0.75 ? c : COLS[Math.floor(Math.random() * COLS.length)]]);
      clusters.push([mid - 1.2, y], [mid + 1.2, y]); });
    for (let n = 0, tries = 0; n < 22 && tries < 400; tries++) {
      const cx = rnd(6, 44), cy = rnd(8, 44); if (offLand(cx, cy, 0.8)) continue; n++; clusters.push([cx, cy]);
      const c = COLS[Math.floor(Math.random() * COLS.length)], k = 6 + Math.floor(Math.random() * 7);
      for (let i = 0; i < k; i++) { const a = rnd(0, 6.3), r = Math.sqrt(Math.random()) * 0.7; spots.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.random() < 0.8 ? c : '#f6f1e8']); }
    }
    // each spot is a Kenney Nature Kit flower (CC0), its petals in the bed's colour
    const fl = [[], [], []];
    spots.forEach((s, i) => { const [x, z] = tp(s[0], s[1]); fl[i % 3].push({ p: [x, 0, z], r: [0, rnd(0, 6.3), 0], s: rnd(0.85, 1.2), c: s[2] }); });
    ['A', 'B', 'C'].forEach((v, i) => AB.M3.instances(land, 'models/nature/kn_flower_red' + v + '.glb', fl[i], { h: 0.17, tint: /^color/, recolor: { grass: '#4f8a3c' }, shadow: false }));
    life.clusters = clusters.map(c => tp(c[0], c[1]));
    // butterflies: two wing planes on a body, flapping; they drift between flower clusters and rest on them
    life.flies = [];
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group(); land.add(g); const col = ['#ffd25a', '#f6f1e8', '#ff9a4a', '#8fd0ff', '#f28cb4'][i % 5];
      H.put(g, new THREE.BoxGeometry(0.02, 0.02, 0.08), '#2a1d1a', [0, 0, 0]);
      const wm = new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, roughness: 0.8, emissive: col, emissiveIntensity: 0.15 });
      const wings = [-1, 1].map(s => { const p = new THREE.Group(); g.add(p); const geo = new THREE.PlaneGeometry(0.1, 0.11); geo.translate(0.05, 0, 0); geo.rotateX(-Math.PI / 2); const m = new THREE.Mesh(geo, wm); m.scale.x = s; p.add(m); return p; });
      const c = life.clusters[Math.floor(Math.random() * life.clusters.length)];
      life.flies.push({ g, wings, x: c[0] + rnd(-0.3, 0.3), z: c[1] + rnd(-0.3, 0.3), y: 0.25, tx: c[0], tz: c[1], rest: rnd(0, 3), ph: rnd(0, 6), hd: 0 });
    }
    // chickens: a little flock pecking in the yard beside the Break house
    life.hens = [];
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group(); land.add(g); const brown = i % 3 === 2, bc = brown ? '#b07a4a' : '#f3efe4';
      const body = H.put(g, new THREE.SphereGeometry(1, 12, 10), bc, [0, 0.07, 0]); body.scale.set(0.075, 0.06, 0.055);
      H.put(g, new THREE.ConeGeometry(0.035, 0.07, 6), bc, [-0.07, 0.1, 0], [0, 0, 1.0]);
      const head = new THREE.Group(); head.position.set(0.055, 0.12, 0); g.add(head);
      H.put(head, new THREE.SphereGeometry(0.03, 10, 8), bc, [0, 0, 0]);
      H.put(head, new THREE.BoxGeometry(0.03, 0.022, 0.008), '#d8323c', [0, 0.03, 0]);
      H.put(head, new THREE.ConeGeometry(0.01, 0.025, 5), '#f0b030', [0.032, -0.004, 0], [0, 0, -Math.PI / 2]);
      for (const s of [-1, 1]) H.put(g, new THREE.BoxGeometry(0.008, 0.04, 0.008), '#f0b030', [0, 0.02, s * 0.022]);
      g.scale.setScalar(2.1);
      const [hx, hz] = tp(26.4 + rnd(-0.6, 0.6), 12.2 + rnd(-0.8, 0.8));
      life.hens.push({ g, head, x: hx, z: hz, hx, hz, tx: hx, tz: hz, hd: rnd(0, 6), wait: rnd(0, 2), peck: 0, run: 0 });
    }
    // washing on a line beside the west house, strung east-west so the camera sees the cloths face on
    { const b = W2.buildings.find(q => q.x / T === 11 && q.y / T === 16) || W2.buildings[3];
      const ty = b.y / T + 2.0, [px0, pz] = tp(b.x / T - 2.6, ty), [px1] = tp(b.x / T - 0.35, ty);
      for (const x of [px0, px1]) H.box(land, 0.04, 0.78, 0.04, PAL.timber, [x, 0.39, pz], 0.01);
      H.put(land, new THREE.BoxGeometry(px1 - px0, 0.008, 0.008), '#e8e1d3', [(px0 + px1) / 2, 0.74, pz]);
      life.wash = [];
      ['#f6f1e8', '#5f8fb0', '#d6464e', '#efd9a0', '#f6f1e8'].forEach((c, i, arr) => {
        const hh = i % 2 ? 0.22 : 0.3, geo = new THREE.PlaneGeometry(0.2, hh); geo.translate(0, -hh / 2, 0);
        const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.9 })); m.castShadow = true;
        m.position.set(px0 + (px1 - px0) * (i + 0.6) / (arr.length + 0.2), 0.735, pz); land.add(m); life.wash.push({ m, ph: i * 0.9 });
      }); }
    // two kids playing tag on the green below the well
    life.kids = [];
    [['#e0a33a', '#7a4a2a', 'hair', 'pigtails', 'dress'], ['#5f9e6e', '#3b2a1e', 'cap', 'short', 'tunic']].forEach(([body, hair, hat, style, outfit], i) => {
      const g = new THREE.Group(); land.add(g); life.kids.push({ g, lag: i * 1.1 });
      spriteOf(g, 'person', { body, hair, hat, style, outfit, trim: '#efe4cf' }, 0.66);
    });
    life.tag = { s: 0, dir: 1, pause: 0, next: 9 };
    // petals on the wind and fireflies for the dusk woods: tiny pixel quads
    const dot = (col, size) => K.canvasTex(4, 4, (ctx) => { ctx.fillStyle = col; ctx.fillRect(1, 0, 2, 4); ctx.fillRect(0, 1, 4, 2); });
    const ft = dot('#ffffff'); ft.magFilter = THREE.NearestFilter; ft.minFilter = THREE.NearestFilter;
    life.petals = []; life.bugs = [];
    for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, color: i % 3 ? '#ffc8dc' : '#fff6e8', transparent: true, depthWrite: false })); s.scale.setScalar(0.045); land.add(s); life.petals.push({ s, x: 0, y: -9, z: 0, vx: 0, vy: 0, ph: rnd(0, 6), age: 99 }); }
    for (let i = 0; i < 34; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, color: '#d8ff7a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.scale.setScalar(0.05); s.visible = false; land.add(s); life.bugs.push({ s, ox: rnd(-4, 4), oz: rnd(-3, 3), oy: rnd(0.15, 0.7), ph: rnd(0, 6), sp: rnd(0.4, 1.1) }); }
  }
  function lifeTick2(t, dt, fx, fz, kx, kz) {
    const W2 = AB.World, kd = (x, z) => kx == null ? 9 : Math.hypot(x - kx, z - kz), dusk = life.dusk || 0;
    // butterflies
    life.flies.forEach(f => {
      if (Math.hypot(f.x - fx, f.z - fz) > 9) return;
      if (f.rest > 0) {
        f.rest -= dt; f.y += (0.19 - f.y) * Math.min(1, dt * 4);
        const op = 0.5 + 0.5 * Math.sin(t * 1.5 + f.ph); f.wings[0].rotation.z = op * 0.9; f.wings[1].rotation.z = -op * 0.9;
        if (kd(f.x, f.z) < 0.5) f.rest = 0;
        if (f.rest <= 0) { const c = life.clusters[Math.floor(Math.random() * life.clusters.length)]; const far = Math.hypot(c[0] - f.x, c[1] - f.z) > 4; f.tx = far ? f.x + rnd(-1.2, 1.2) : c[0] + rnd(-0.25, 0.25); f.tz = far ? f.z + rnd(-1.2, 1.2) : c[1] + rnd(-0.25, 0.25); }
      } else {
        const dx = f.tx - f.x, dz = f.tz - f.z, d = Math.hypot(dx, dz);
        const wob = Math.sin(t * 3.1 + f.ph) * 0.9, sp = 0.45;
        f.hd = Math.atan2(dz, dx) + wob * 0.5;
        f.x += Math.cos(f.hd) * sp * dt; f.z += Math.sin(f.hd) * sp * dt;
        f.y += ((0.38 + 0.16 * Math.sin(t * 2.3 + f.ph)) - f.y) * Math.min(1, dt * 3);
        const fl = Math.sin(t * 26 + f.ph); f.wings[0].rotation.z = 0.2 + fl * 1.0; f.wings[1].rotation.z = -0.2 - fl * 1.0;
        if (d < 0.08) f.rest = rnd(2, 6);
      }
      f.g.position.set(f.x, f.y, f.z); f.g.rotation.y = -f.hd;
    });
    // chickens
    life.hens.forEach(h => {
      const d = kd(h.x, h.z);
      if (d < 0.7 && h.run <= 0) { const a = Math.atan2(h.z - kz, h.x - kx) + rnd(-0.6, 0.6); h.tx = h.x + Math.cos(a) * 0.9; h.tz = h.z + Math.sin(a) * 0.9; h.run = 0.9; h.wait = 0; }
      h.run -= dt;
      if (h.wait > 0) { h.wait -= dt; h.peck = Math.max(0, h.peck - dt); if (h.wait <= 0) { if (Math.random() < 0.55) { h.peck = 0.6; h.wait = rnd(0.6, 1.4); } else { const a = rnd(0, 6.3), r = rnd(0.1, 0.5); h.tx = h.hx + Math.cos(a) * r; h.tz = h.hz + Math.sin(a) * r; } } }
      else {
        const dx = h.tx - h.x, dz = h.tz - h.z, dd = Math.hypot(dx, dz), sp = h.run > 0 ? 1.4 : 0.28;
        if (dd < 0.02) { h.wait = rnd(0.4, 2.5); }
        else { const st = Math.min(dd, sp * dt); h.x += dx / dd * st; h.z += dz / dd * st; let da = Math.atan2(dz, dx) - h.hd; da = Math.atan2(Math.sin(da), Math.cos(da)); h.hd += da * Math.min(1, dt * 10); }
      }
      // drift home if the run took her far
      if (Math.hypot(h.x - h.hx, h.z - h.hz) > 1.6 && h.run <= 0 && h.wait <= 0) { h.tx = h.hx; h.tz = h.hz; }
      const moving = h.wait <= 0, pk = h.peck > 0 ? Math.abs(Math.sin(h.peck * 16)) : 0;
      h.g.position.set(h.x, moving ? Math.abs(Math.sin(t * (h.run > 0 ? 22 : 12) + h.hd)) * 0.02 : 0, h.z); h.g.rotation.set(0, -h.hd, h.run > 0 ? -0.15 : 0);
      h.head.position.set(0.055 + pk * 0.02, 0.12 - pk * 0.07, 0); h.head.rotation.z = -pk * 0.9;
    });
    // washing in the breeze
    life.wash.forEach(w => { w.m.rotation.x = Math.sin(t * 2.1 + w.ph) * 0.22 + Math.sin(t * 5.3 + w.ph * 2) * 0.06 + 0.12; });
    // tag: a figure-eight on the green, swapping who chases now and then
    { const tg = life.tag; if (tg.pause > 0) tg.pause -= dt; else { tg.s += dt * 0.95 * tg.dir; tg.next -= dt; if (tg.next <= 0) { tg.pause = 1.3; tg.dir *= -1; tg.next = rnd(7, 12); } }
      const [cx, cz] = [wx(24.6 * T), wz(26.4 * T)], R = 1.2 * A.U;
      const at = s => [cx + R * Math.sin(s) * 1.4, cz + R * Math.sin(s) * Math.cos(s)];
      life.kids.forEach((k, i) => {
        const s = tg.s - k.lag * tg.dir, [x, z] = at(s), [x2, z2] = at(s + 0.05 * tg.dir);
        const block = kd(x, z) < 0.35;
        if (!block) { k.g.position.set(x, 0, z); k.g.rotation.y = Math.PI / 2 - Math.atan2(z2 - z, x2 - x); }
        else k.g.rotation.y = Math.PI / 2 - Math.atan2(kz - k.g.position.z, kx - k.g.position.x);
      }); }
    // petals blowing across the village by day
    life.petals.forEach(p => {
      p.age += dt;
      if (p.age > 7 || p.y < 0.01) { if (dusk > 0.5) { p.s.visible = false; return; } p.x = fx - 4 + rnd(-1, 1); p.z = fz + rnd(-3, 2.5); p.y = rnd(0.5, 1.3); p.vx = rnd(0.35, 0.6); p.vy = -rnd(0.05, 0.12); p.age = rnd(0, 2); p.s.visible = true; }
      p.x += (p.vx + Math.sin(t * 1.3 + p.ph) * 0.15) * dt; p.y += (p.vy + Math.sin(t * 2.2 + p.ph) * 0.06) * dt; p.z += Math.cos(t * 0.9 + p.ph) * 0.08 * dt;
      p.s.position.set(p.x, p.y, p.z); p.s.material.opacity = Math.min(1, p.age * 2, (7 - p.age));
      p.s.material.rotation = t * 2 + p.ph;
    });
    // fireflies come out as the light goes
    const fk = Math.max(0, Math.min(1, (dusk - 0.25) / 0.5));
    life.bugs.forEach(b => { b.s.visible = fk > 0.02; if (!b.s.visible) return;
      const x = fx + b.ox + Math.sin(t * 0.3 * b.sp + b.ph) * 0.6, z = fz + b.oz + Math.cos(t * 0.27 * b.sp + b.ph) * 0.5, y = b.oy + Math.sin(t * 0.8 * b.sp + b.ph) * 0.12;
      b.s.position.set(x, y, z); b.s.material.opacity = fk * Math.max(0, Math.sin(t * 1.7 * b.sp + b.ph * 3)) ; });
  }
  // where the people and larger animals of the 3D set stand, in game pixels [x, y, radius], so Kayden bumps into
  // them instead of walking through (game.js); villagers, farmers, children, sheep and hens
  R.bodies = function () {
    if (!R.ok || !A || !land) return [];
    const out = [], px = x => (x + A.MW / 2) / A.U * T, pz = z => (z + A.MD / 2) / A.U * T;
    const add = (g, r) => { if (g && g.visible !== false && g.parent) out.push([px(g.position.x), pz(g.position.z), r]); };
    const st = AB.Dress && AB.Dress._st && AB.Dress._st();
    if (st) { (st.people || []).forEach(a => add(a.g, 9)); (st.sheep || []).forEach(q => add(q.g, 9)); (st.hens || []).forEach(q => add(q.g, 4)); }
    if (life) { (life.kids || []).forEach(k => add(k.g, 7)); (life.farmers || []).forEach(f => add(f.g, 9)); (life.hens || []).forEach(h => add(h.g, 4)); }
    return out;
  };
  R._life = () => life; R._npcs = () => npcs; R._sprites = () => sprites; R._dbg = () => ({ land, worldRoot, A, THREE });
  function lifeTick(G, dt, fx, fz, kx, kz) {
    if (!life) return;
    const t = G.t || 0, near = (x, z) => Math.max(0, 1 - Math.hypot(x - fx, z - fz) / 6);
    // rings and droplets
    life.rings.forEach(r => { if (!r.m.visible) return; r.age += dt; const k = r.age / r.life; if (k >= 1) { r.m.visible = false; return; } r.m.scale.setScalar(r.size * (0.3 + k)); r.m.material.opacity = r.op * (1 - k) * (1 - k); });
    const dp = life.drops.p; for (let i = 0; i < 24; i++) {
      const d = dp[i]; if (!d) { K.place(life.drops.m, i, [0, -9, 0], null, 1e-4); continue; }
      d.t += dt; d.vy -= 5 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      K.place(life.drops.m, i, [d.x, d.y, d.z], null, d.y < WY ? 1e-4 : 0.016);
    }
    life.drops.p = dp.filter(d => d.y >= WY - 0.01); life.drops.m.instanceMatrix.needsUpdate = true;
    // fish: every few seconds one leaps somewhere in view
    const f = life.fish;
    if (!life.jump) {
      life.nextJump -= dt;
      if (life.nextJump <= 0) {
        let ty = tyOf(fz) + rnd(-7, 7); if (Math.abs(ty - 21.5) < 1.5) ty += 3; ty = Math.max(1, Math.min(63, ty));
        const [cx, cz] = riverAt(ty), s = rnd(-0.42, 0.42), a = (Math.random() < 0.5 ? 0 : Math.PI) + Math.PI / 2 + rnd(-0.5, 0.5);
        const len = rnd(0.45, 0.75);
        life.jump = { x0: cx + s, z0: cz, dx: Math.cos(a) * len, dz: Math.sin(a) * len, h: rnd(0.3, 0.55), t: 0, dur: rnd(0.75, 1.0), out: false };
        f.rotation.set(0, -a, 0); splash(life.jump.x0, life.jump.z0, 6, 1); AB.Audio && AB.Audio.sfx('splash', 0.35 * near(cx, cz));
      }
    } else {
      const j = life.jump; j.t += dt; const k = j.t / j.dur;
      if (k >= 1) { f.visible = false; splash(j.x0 + j.dx, j.z0 + j.dz, 8, 1.2); AB.Audio && AB.Audio.sfx('splash', 0.45 * near(j.x0, j.z0)); life.jump = null; life.nextJump = rnd(2.5, 6.5); }
      else {
        f.visible = true; const y = WY - 0.04 + 4 * j.h * k * (1 - k);
        f.position.set(j.x0 + j.dx * k, y, j.z0 + j.dz * k);
        const vy = 4 * j.h * (1 - 2 * k) / j.dur, vh = Math.hypot(j.dx, j.dz) / j.dur;
        f.rotation.z = Math.atan2(vy, vh); f.children[1].rotation.y = Math.sin(t * 30) * 0.5;
        if (Math.random() < dt * 30 && k > 0.1 && k < 0.9) life.drops.p.push({ x: f.position.x, y, z: f.position.z, vx: rnd(-0.2, 0.2), vy: 0, vz: rnd(-0.2, 0.2), t: 0 });
      }
    }
    // ducks: drift between spots, sometimes waddle up onto the bank to rest, scatter if Kayden gets close
    life.ducks.forEach(d => {
      const [cx, cz] = riverAt(d.ty), x = cx + d.s, z = cz;
      const scare = kx != null && Math.hypot(kx - x, kz - z) < 0.9;
      if (scare && d.spd < 0.5) { d.ts = Math.max(-0.6, Math.min(0.6, d.s + (x > kx ? 0.6 : -0.6))); d.tty = d.ty + (z > kz ? 2 : -2); d.rest = 0; d.spd = 0.7; d.ph += 2; }
      if (d.rest > 0) d.rest -= dt;
      else {
        const [tx] = riverAt(d.tty), ez = d.tty - d.ty, ex = d.ts - d.s, dist = Math.hypot(ex * 2, ez * A.U);
        if (dist < 0.03) {
          d.spd = 0.22; const r = Math.random();
          if (Math.abs(d.s) > 0.9) { d.ts = Math.sign(d.s) * 0.55; d.tty = d.ty + rnd(-0.6, 0.6); }
          else if (r < 0.22 && Math.abs(d.ty - 21.5) > 1.6) { d.ts = (Math.random() < 0.5 ? -1 : 1) * rnd(1.0, 1.12); d.tty = d.ty + rnd(-0.5, 0.5); }
          else { d.ts = rnd(-0.6, 0.6); d.tty = d.home + rnd(-2.5, 2.5); }
          d.rest = Math.abs(d.s) > 0.9 ? rnd(4, 9) : rnd(0.5, 3);
        } else {
          const st = Math.min(1, d.spd * dt / dist); d.s += ex * st; d.ty += ez * st;
          const want = Math.atan2(ez * A.U, ex); let da = want - d.hd; da = Math.atan2(Math.sin(da), Math.cos(da)); d.hd += da * Math.min(1, dt * 4);
        }
      }
      const onBank = Math.abs(d.s) > 0.86, [nx, nz] = riverAt(d.ty), px = nx + d.s;
      const moving = d.rest <= 0;
      const bob = onBank ? (moving ? Math.abs(Math.sin(t * 10 + d.ph)) * 0.02 : 0) : Math.sin(t * 2.2 + d.ph) * 0.006;
      d.g.position.set(px, (onBank ? 0.075 : WY - 0.01) + bob, nz); const dab = d.rest > 0 && !onBank && Math.sin(t * 0.9 + d.ph) > 0.82;
      d.g.rotation.set(onBank && moving ? Math.sin(t * 10 + d.ph) * 0.12 : 0, -d.hd, dab ? -0.85 : 0);
      d.legs.visible = onBank;
      d.head.rotation.z = dab ? -0.6 : Math.sin(t * 1.7 + d.ph) * 0.08;   // tail up for a dabble now and then
      d.wake.visible = !onBank; d.wake.position.set(px, WY + 0.003, nz);
      const wk = (t * (moving ? 1.4 : 0.5) + d.ph) % 1; d.wake.scale.setScalar(0.12 + wk * (moving ? 0.22 : 0.12)); d.wake.material.opacity = 0.35 * (1 - wk);
    });
    // birds: every so often a flock crosses the view high overhead
    const fl = life.flock;
    if (!fl.g.visible) {
      life.nextBirds -= dt;
      if (life.nextBirds <= 0) {
        const a = rnd(0, 6.3), dir = [Math.cos(a), Math.sin(a)], side = rnd(-3, 3); fl.alt = rnd(3.2, 4.4);
        const cz = fz + fl.alt * 1.1;   // aim the path at the middle of the screen, allowing for height
        fl.from = [fx - dir[0] * 16 - dir[1] * side, cz - dir[1] * 16 + dir[0] * side]; fl.dir = dir; fl.t = 0; fl.dur = 32 / 2.6; fl.g.visible = true;
        fl.g.rotation.set(0, -a, 0);
      }
    } else {
      fl.t += dt; const k = fl.t / fl.dur;
      if (k >= 1) { fl.g.visible = false; life.nextBirds = rnd(14, 28); }
      else {
        fl.g.position.set(fl.from[0] + fl.dir[0] * 32 * k, fl.alt + Math.sin(k * 6) * 0.2, fl.from[1] + fl.dir[1] * 32 * k);
        fl.birds.forEach(b => {
          b.b.position.set(b.off[0], b.off[1] + Math.sin(t * 1.3 + b.ph) * 0.06, b.off[2]);
          const glide = Math.sin(t * 0.7 + b.ph) > 0.4, flap = glide ? 0.12 : Math.sin(t * 11 + b.ph) * 0.65;
          b.wings.forEach(w => w.w.rotation.x = -w.sd * flap);
        });
      }
    }
    // farmers
    life.farmers.forEach(fa => {
      const px = wx(fa.x * T), pz = wz(fa.row * T);
      // step aside for Kayden instead of walking through him
      let ox = 0, oz = 0; if (kx != null) { const ddx = px - kx, ddz = pz - kz, dd = Math.hypot(ddx, ddz); if (dd < 0.42) { ox = ddx / (dd || 1) * (0.42 - dd); oz = ddz / (dd || 1) * (0.42 - dd); } }
      const blocked = kx != null && Math.hypot(px - kx, pz - kz) < 0.6;
      fa.act += dt;
      if (fa.kind === 'hoe') {
        const cyc = 1.3, c = (fa.act % cyc) / cyc;          // raise, chop, pull back, step
        if (!blocked) {
          if (c > 0.75) fa.x += fa.dir * dt * 0.55;
          if (fa.act - fa.step > cyc && c < 0.1) { fa.step = fa.act; }
        }
        const lift = c < 0.4 ? K.smooth(0, 0.4, c) : c < 0.5 ? 1 - K.smooth(0.4, 0.5, c) : 0;
        fa.tool.rotation.x = -0.9 + lift * 1.6; fa.lift = lift;
        const kk = Math.floor(fa.act / cyc - 0.48); if (kk !== fa.pc && !blocked) { AB.Audio && AB.Audio.sfx('pick', 0.12 * near(px, pz)); }
        fa.pc = kk;
        fa.g.position.set(px + ox, 0, pz + oz); fa.g.rotation.set((1 - lift) * 0.15, fa.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
      } else {
        const cyc = 1.8, c = (fa.act % cyc) / cyc, bend = c < 0.5 ? Math.sin(c / 0.5 * Math.PI) : 0; fa.bend = bend;
        if (!blocked && c >= 0.5) fa.x += fa.dir * dt * 0.42;
        const kk = Math.floor(fa.act / cyc - 0.24), crossed = kk !== fa.pc; fa.pc = kk;
        if (crossed && !blocked) {    // a seedling goes in
          const i = fa.n++ % 40; K.place(fa.seeds, i, [px + fa.dir * 0.14, 0.05, pz], [0, rnd(0, 3), 0], 1.2); fa.seeds.instanceMatrix.needsUpdate = true;
        }
        fa.g.position.set(px + ox, -bend * 0.08, pz + oz); fa.g.rotation.set(bend * 0.55, fa.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
      }
      if (blocked) fa.g.rotation.y = Math.PI / 2 - Math.atan2(kz - pz, kx - px);
      // turn round at the end of a row and move to the next furrow
      if (fa.x > 15.2 || fa.x < 8.8) {
        fa.dir *= -1; fa.x = Math.max(8.8, Math.min(15.2, fa.x));
        fa.row += fa.kind === 'hoe' ? 0.9 : -0.9;
        if (fa.row > 39.4) fa.row = 31.6; if (fa.row < 31.6) fa.row = 39.4;
      }
    });
    lifeTick2(t, dt, fx, fz, kx, kz);
  }

  // people --------------------------------------------------------------
  const LOOK = {
    elowen: ['#5f8fb0', 'hair', 1], garrick: ['#5b6676', 'helmet', 1.08], hesk: ['#8a7350', 'cap', 1],
    mira: ['#d98aa8', 'hair', 0.68], miraAdult: ['#b56a8a', 'hair', 0.96], sable: ['#4a3f6b', 'wizard', 1],
    villager: ['#a08a5c', 'cap', 1], bram: ['#5b6676', 'helmet', 1.04], pillar03: ['#8a2a34', 'hood', 1.04],
    nadia: ['#3b6a64', 'hair', 0.98], refugee: ['#7a6e5a', 'cap', 0.96], memoryEcho: ['#e8e1d3', 'hair', 1.0],
  };
  const SLOOK = {
    elowen: { body: '#5f8fb0', trim: '#f0e2c4', hair: '#c79a52', hat: 'hair', style: 'long', outfit: 'apron', bag: '#7a8a4a' },
    garrick: { body: '#7a2a2a', trim: '#e8d6a8', hair: '#3a2416', hat: 'helmet', outfit: 'armor', beard: '#3a2416', cape: '#7a2a2a', pants: '#3e3a44' },
    hesk: { body: '#5f5238', trim: '#b9a27a', hair: '#cfcfcf', hat: 'hood', style: 'bald', outfit: 'coat', beard: '#d8d8d8', pants: '#4a4034' },
    mira: { body: '#d98aa8', trim: '#fff0f4', hair: '#c9a46a', hat: 'hair', style: 'pigtails', outfit: 'dress' },
    miraAdult: { body: '#b56a8a', trim: '#f0e2c4', hair: '#c9a46a', hat: 'hair', style: 'long', outfit: 'tunic', pants: '#3b323e', cape: '#7a2a3e' },
    sable: { body: '#3a3058', trim: '#c8a038', hair: '#18161e', hat: 'wizard', hatCol: '#2b2440', style: 'long', outfit: 'robe', staff: true, skin: '#e6c0a4' },
    villager: { body: '#8a7a58', trim: '#f2eee4', hair: '#4a3a2a', hat: 'cap', capCol: '#efe8d8', outfit: 'overalls', beard: '#4a3a2a' },
    bram: { body: '#4a5563', trim: '#d8c8a8', hair: '#6a4a34', hat: 'helmet', outfit: 'armor', pants: '#383842' },
    pillar03: { body: '#2a161c', trim: '#ff3b45', hair: '#cfcfcf', hat: 'hood', outfit: 'robe', eye: '#ff3b45', skin: '#d8d0d4' },
    nadia: { body: '#3b6a64', trim: '#e8e1d3', hair: '#1c1816', hat: 'hair', style: 'bun', outfit: 'coat', bag: '#c8323c', skin: '#9a684a' },
    refugee: { body: '#7a6e5a', trim: '#d8cfb8', hair: '#5a4a3a', hat: 'cap', capCol: '#5a5042', outfit: 'tunic' },
    memoryEcho: { body: '#d8d2c6', trim: '#e8b04a', hair: '#2a1d14', hat: 'hair', style: 'long', outfit: 'coat' },
  };
  function npcModel(n) {
    let m = npcs.get(n); if (m) return m;
    const [col, hat, sc] = LOOK[n.id] || ['#8d8f9c', 'hair', 1];
    const g = A.villager(land, col, hat === 'wizard' ? 'hair' : hat, sc);
    if (hat === 'helmet') g.children[2].material = H.paint('#9aa3ad', 0.45);
    if (hat === 'wizard') { H.put(g, new THREE.ConeGeometry(0.17, 0.42, 16), '#2b2440', [0, 0.86, 0]); H.put(g, new THREE.CylinderGeometry(0.24, 0.24, 0.025, 20), '#2b2440', [0, 0.66, 0]); H.put(g, new THREE.TorusGeometry(0.16, 0.018, 6, 20), PAL.accent, [0, 0.69, 0], [Math.PI / 2, 0, 0]); }
    spriteOf(g, 'person', SLOOK[n.id] || { body: col, trim: '#efe4cf', hair: '#5a3a26', hat }, sc,
      n.id === 'mira' ? () => ((AB.Ledger.S.chapter || 1) >= 2
        ? { grow: 1.08, backA: 'wood', look: { ageStage: 1, style: 'long', outfit: 'tunic', body: '#c46c8e', trim: '#f6ebd8' } }
        : { grow: 0.96, look: { ageStage: 0 } }) :
      n.id === 'miraAdult' ? () => ({ held: (AB.Ledger.S.chapter || 1) >= 5 ? 'iron' : null, grow: 1.08 }) : null);
    m = { g }; npcs.set(n, m); return m;
  }
  // Rigged Bestiary monsters (Quaternius, see CREDITS.md): the Ash Goblin in three skins and the Ash Imp.
  // Same enemy logic as every other foe; the models are moved by a procedural gait in models3d.js.
  const MON = 'models/monsters/';
  const BEAST3D = {
    ashgoblin: { url: MON + 'bq_Puglin.glb', h: 0.8, bright: 1.6 },
    ashgoblinR: { url: MON + 'bq_Puglin.glb', skin: MON + 'bq_Puglin_red.webp', h: 0.82, bright: 1.5 },
    ashgoblinB: { url: MON + 'bq_Puglin.glb', skin: MON + 'bq_Puglin_blue.webp', h: 0.84, bright: 1.5 },
    ashimp: { url: MON + 'bq_Imp.glb', h: 0.78, bright: 1.45 },
  };
  function foeModel(e) {
    let m = foes.get(e); if (m) return m;
    if (e.d.kind === 'slime') { const s = A.slime(land); s.body.material = s.body.material.clone(); m = { kind: 'slime', ...s }; }
    else if (e.d.kind === 'wisp') { const g = A.villager(land, e.d.color, 'hair', 0.9); m = { kind: 'wisp', g }; }
    else if (e.d.kind === 'stag') { const w = A.wolf(land, true); const mats = []; w.body.traverse(o => { if (o.material && o.material.color && !o.material.emissiveIntensity) { o.material = o.material.clone(); mats.push(o.material); } }); m = { kind: 'stag', mats, ...w }; }
    else if (e.d.kind === 'human') { const g = A.villager(land, e.d.color, 'hair', e.d.boss ? 1.15 : 1.0); m = { kind: 'human', g }; }
    else if (BEAST3D[e.type] && AB.M3) { const c = AB.M3.creature(land, BEAST3D[e.type].url, BEAST3D[e.type]); m = { kind: 'beast3d', g: c.g, c, atkT: 1, wasLunge: false }; }
    else { const w = A.wolf(land, !!e.d.boss); const mats = []; w.body.traverse(o => { if (o.material && o.material.color && !o.material.emissiveIntensity) { o.material = o.material.clone(); mats.push(o.material); } }); m = { kind: 'wolf', mats, ...w }; }

    if (m.kind === 'beast3d') { /* a rigged model: no sprite */ }
    else if (m.kind === 'slime') {
      const sc = e.type === 'golem' ? 1.45 : e.type === 'ashslime' ? 1.12 : 1;
      if (e.type === 'golem') spriteOf(m.g, 'golem', { body: '#6b6572' }, sc, () => ({ flash: e.flash > 0 }));
      else spriteOf(m.g, 'slime', { body: e.type === 'ashslime' ? '#8a7f98' : PAL.slime, ash: e.type === 'ashslime' }, sc, () => ({ sy: m.body.scale.y / 0.9, flash: e.flash > 0 }));
    } else if (m.kind === 'wisp') {
      spriteOf(m.g, 'wisp', { body: e.d.color }, 1.15, (mv, t) => ({ pose: mv ? 'walk' : 'idle', frame: Math.floor(t * 10) % 16, flash: e.flash > 0 }));
    } else if (m.kind === 'stag') {
      spriteOf(m.g, 'stag', { body: e.d.color }, 1.38, (mv, t, a, yaw, wph) => ({ dir: 'side', flip: Math.cos(a) * Math.cos(yaw) - Math.sin(a) * Math.sin(yaw) < 0, pose: e.lunge > 0 ? 'atk' : mv ? 'walk' : 'idle', frame: mv ? Math.floor(wph * 8) % 8 : Math.floor(t * 5) % 16, flash: e.flash > 0 }), (g) => -g.rotation.y);
    } else if (m.kind === 'human') {
      const sc = e.d.boss ? 1.16 : 1.04;
      spriteOf(m.g, 'person', e.d.look || { body: e.d.color, trim: '#c8323c', hat: 'hood', outfit: 'robe' }, sc, (mv) => ({
        held: e.d.ranged ? null : (e.d.boss ? 'steel' : 'iron'),
        pose: e.stunT > 0 ? 'hurt' : e.lunge > 0 ? 'atk' : mv ? 'walk' : 'idle',
        atk: 0.5, flash: e.flash > 0,
      }), (g) => Math.PI / 2 - g.rotation.y);
    } else {
      const boss = !!e.d.boss, bl = e.type === 'blightwolf';
      spriteOf(m.g, 'wolf', bl ? { body: '#3e3648', light: '#8a7a98', eye: '#c07aff', vein: '#b07ae8' } : { body: boss ? '#4f5160' : PAL.wolf, eye: boss ? '#ff3a2a' : '#ffd04a', boss }, boss ? 1.5 : 1, (mv, t, a, yaw, wph) => ({ dir: 'side', flip: Math.cos(a) * Math.cos(yaw) - Math.sin(a) * Math.sin(yaw) < 0, pose: e.lunge > 0 ? 'atk' : mv ? 'walk' : 'idle', frame: mv ? Math.floor(wph * 8) % 8 : Math.floor(t * 4) % 8, flash: e.flash > 0 }), (g) => -g.rotation.y);
    }
    m.yaw = 0; foes.set(e, m); return m;
  }

  // Ledger cards: a flip-sign pops up beside Kayden for every skill-up, level, title and new ability
  function hookLog() {
    const orig = AB.UI.log;
    AB.UI.log = function (text, kind) {
      // System windows (system.js) now announce these; the 3D flip-sign cards are retired.
      try { if (!AB.Sys && R.mode === 'play' && ['skill', 'level', 'title', 'new'].includes(kind)) cardQueue.push(cardFor(text, kind)); } catch (e) {}
      return orig.apply(this, arguments);
    };
  }
  function cardFor(text, kind) {
    let m;
    if (kind === 'skill' && (m = text.match(/^(.*) \+1 → (\d+)/))) return { word: `${m[1].toUpperCase()} +1`, num: m[2] };
    if (kind === 'level' && (m = text.match(/LEVEL (\d+)/))) return { word: 'LEVEL UP', num: m[1] };
    const word = text.replace(/^(New skill|Ability granted|Title earned): /, '').toUpperCase();
    return { word: word.slice(0, 22), num: kind === 'title' ? '!' : '+' };
  }
  function spawnCard(c) {
    const s = H.sign(land, c.word, c.num); s.setHeight(1.35); s.g.scale.setScalar(0.001);
    cards.push({ s, t: 0, slot: cards.length % 2 });
  }
  function disposeTree(o) { o.traverse(x => { if (x.geometry) x.geometry.dispose(); const ms = Array.isArray(x.material) ? x.material : [x.material]; ms.forEach(mm => { if (mm && mm.map) mm.map.dispose(); }); }); }


  // ---------------------------------------------------------------- river water
  // A standard PBR material (so it keeps the sun, sky reflections and tree shadows) with the colour and
  // surface normal replaced: deep teal in the channel, shallow turquoise at the banks, two layers of
  // drifting noise for ripples, bright caustic threads and foam where the water meets the stones.
  function waterMaterial(map, isInk) {
    const m = new THREE.MeshPhysicalMaterial({ map, roughness: 0.07, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.1, ior: 1.33 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = { value: 0 }; waterU = sh.uniforms;
      if (!waterMirror.uMirrorMatrix.value) waterMirror.uMirrorMatrix.value = new THREE.Matrix4();
      Object.assign(sh.uniforms, waterMirror);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uMirrorMatrix; varying vec4 vMirrorCoord;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMirrorCoord = uMirrorMatrix * (modelMatrix * vec4(transformed, 1.0));');
      const lib = `uniform float uTime; uniform sampler2D tMirror; varying vec4 vMirrorCoord;
        float wH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float wN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wH(i),wH(i+vec2(1,0)),f.x),mix(wH(i+vec2(0,1)),wH(i+vec2(1,1)),f.x),f.y);}
        float wF(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*wN(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
        vec2 wP(){return vec2(vMapUv.x, vMapUv.y*1.65);}
        float wHeight(vec2 p){return wF(p*vec2(2.2,3.)+vec2(-uTime*.55,0.))*.6+wF(p*vec2(4.5,5.)+vec2(-uTime*.9,uTime*.12))*.4;}
      `;
      const shallowCol = isInk ? 'vec3(.65,.14,.20)' : 'vec3(.30,.66,.68)';
      const deepCol = isInk ? 'vec3(.20,.02,.05)' : 'vec3(.035,.24,.34)';
      const sandCol = isInk ? 'vec3(.32,.20,.24)' : 'vec3(.78,.74,.60)';
      const foamCol = isInk ? 'vec3(1.,.55,.58)' : 'vec3(.95,.98,1.)';
      const causCol = isInk ? 'vec3(1.,.35,.40)' : 'vec3(.75,.95,1.)';
      sh.fragmentShader = sh.fragmentShader.replace('#include <uv_pars_fragment>', '#include <uv_pars_fragment>\n' + lib)
        .replace('#include <map_fragment>', `
          vec2 wp = wP(); float across = vMapUv.y; float edge = min(across, 1. - across);
          float depth = smoothstep(0.04, 0.5, edge);
          float n1 = wF(wp*vec2(2.2,3.)+vec2(-uTime*.55,0.)), n2 = wF(wp*vec2(4.5,5.)+vec2(-uTime*.9,uTime*.12));
          vec3 shallow = ${shallowCol}, deep = ${deepCol}, sand = ${sandCol};
          vec3 wc = mix(shallow, deep, depth);
          wc = mix(sand, wc, smoothstep(0.0, 0.09, edge));
          wc *= .92 + .16 * n1;
          float foam = smoothstep(.16, .05, edge) * smoothstep(.42, .7, wF(wp*vec2(6.,8.)+vec2(-uTime*.7,0.)));
          foam += smoothstep(.78, .95, n2) * .15 * (1. - depth);
          wc = mix(wc, ${foamCol}, clamp(foam, 0., .85));
          diffuseColor.rgb = wc;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float hh = wHeight(wP());
            vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
            float dhx = dFdx(hh), dhy = dFdy(hh);
            vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
            vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
            normal = normalize(abs(det) * normal - grad * 0.016); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { float c = pow(1. - abs(sin((n1 + n2) * 11.)), 7.); totalEmissiveRadiance += ${causCol} * c * .1 * (.4 + depth); }`)
        .replace('#include <opaque_fragment>', `{
            vec4 mc = vMirrorCoord; mc.xy += vec2(n1 - .5, n2 - .5) * .022 * mc.w;
            vec3 refl = min(texture2DProj(tMirror, mc, 1.2).rgb, vec3(8.));
            float cv = saturate(dot(normalize(vViewPosition), normal));
            float k = (.58 + .35 * pow(1. - cv, 2.)) * (1. - clamp(foam, 0., 1.) * .8) * smoothstep(.0, .06, edge);
            outgoingLight = mix(outgoingLight, refl * vec3(.68,.82,.88), k); }
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => isInk ? 'aetherbound-ink' : 'aetherbound-water';
    return m;
  }

  // ---------------------------------------------------------------- per frame
  // mode: 'title' (the model turns slowly behind the menu) or 'play' (follow Kayden)
  // glitter over each unpicked herb: a bright star and a small one blink for ~0.75 s every few seconds,
  // at a slightly different spot each time, facing the camera. Phases differ per herb so they never pulse together.
  let twq = null;
  function twinkleHerbs(t, Wd) {
    const sp = herbMesh && herbMesh.spark; if (!sp) return;
    if (!twq) twq = { lq: new THREE.Quaternion(), cq: new THREE.Quaternion(), qz: new THREE.Quaternion(), q: new THREE.Quaternion(), z: new THREE.Vector3(0, 0, 1), p: new THREE.Vector3(), s: new THREE.Vector3(), m: new THREE.Matrix4(), c: new THREE.Color() };
    const w = twq, at = herbMesh.sparkAt;
    land.getWorldQuaternion(w.lq).invert(); camera.getWorldQuaternion(w.cq); w.lq.multiply(w.cq);
    const hash = (a) => { const v = Math.sin(a) * 43758.5453; return v - Math.floor(v); };
    Wd.herbs.forEach((h, j) => {
      const a = at[j];
      for (let n = 0; n < 2; n++) {
        const i = j * 2 + n, ph = t + a.off + n * 0.22, cyc = Math.floor(ph / a.per), u = (ph - cyc * a.per) / 0.75;
        const k = h.alive && u < 1 ? Math.sin(Math.PI * u) : 0;
        if (k <= 0) { w.m.makeScale(0, 0, 0); sp.setMatrixAt(i, w.m); sp.setColorAt(i, w.c.setRGB(0, 0, 0)); continue; }
        const seed = cyc * 12.9898 + j * 78.233 + n * 37.719, rx = hash(seed) - 0.5, rz = hash(seed + 1.7) - 0.5;
        w.p.set(a.x + rx * (n ? 0.2 : 0.12), a.y + (n ? 0.05 : 0) + hash(seed + 3.1) * 0.05 + u * 0.03, a.z + rz * (n ? 0.14 : 0.08));
        w.qz.setFromAxisAngle(w.z, t * 1.2 + j); w.q.copy(w.lq).multiply(w.qz);
        const sz = (n ? 0.3 : 0.6) * (0.35 + 0.65 * k); w.s.set(sz, sz, sz);
        w.m.compose(w.p, w.q, w.s); sp.setMatrixAt(i, w.m);
        const b = (n ? 2.4 : 3.4) * k; sp.setColorAt(i, w.c.setRGB(b, b * 0.94, b * 0.72));
      }
    });
    sp.instanceMatrix.needsUpdate = true; if (sp.instanceColor) sp.instanceColor.needsUpdate = true;
  }

  R._stage = () => S; // for the test tools: renderer stats
  R.frame = function (G, dt) {
    if (!R.ok || !S) return;
    const t = G.t || 0, Wd = AB.World, Ls = AB.Ledger.S;
    if (AB.Elements) AB.Elements.tick3d(t);
    cv.style.visibility = R.mode === 'off' ? 'hidden' : 'visible';
    if (R.mode === 'off') return;
    R.titleT = (R.titleT || 0) + dt;
    // ambient life
    if (waterU) waterU.uTime.value += dt;
    if (fire) { const fl = 1 + Math.sin(t * 17) * 0.12 + Math.sin(t * 7.3) * 0.08; fire.f1.scale.set(1, fl, 1); fire.f2.scale.set(1, 2 - fl, 1); fire.light.intensity = 2.2 * fl; }
    let n = 0;
    houses.forEach((h, k) => { if (!h.chimney) return; for (let j = 0; j < 3 && n < 30; j++, n++) { const age = ((t * 0.35 + j / 3 + k * 0.17) % 1); smoke.set(n, h.chimney, age, { size: 0.09, rise: 1.3, drift: 0.45 }); } });
    smoke.mesh.instanceMatrix.needsUpdate = true;
    if (wellWater) wellWater.color.set(Ls.flags.wellClean ? '#4fa8c4' : '#5d7a4a');
    if (herbMesh && Wd.herbs.length) {
      const sig = Wd.herbs.map(h => h.alive ? 1 : 0).join('');
      if (sig !== herbSig) { herbSig = sig; const zero = new THREE.Matrix4().makeScale(0, 0, 0); herbMesh.slots.forEach((sl, j) => { const up = Wd.herbs[j].alive; sl.forEach(([m, i, base]) => m.setMatrixAt(i, up ? base : zero)); }); herbMesh.meshes.forEach(m => m.instanceMatrix.needsUpdate = true); }
      twinkleHerbs(t, Wd);
    }
    deadGroups.forEach(o => { const up = o.d.alive; o.parts.forEach(p => p.visible = up); o.mark.visible = up && !!Ls.flags.hatchet; o.stump.visible = !up; });
    sealMeshes.forEach(o => {
      o.orb.rotation.y = t * 1.6;
      o.orb.position.y = 0.62 + Math.sin(t * 3) * 0.06;
      const col = o.s.broken ? '#7cc6ff' : '#ff3b45';
      o.mat.color.set(col); o.mat.emissive.set(col);
    });
    if (pagesGroup) pagesGroup.tick(t);
    trackMesh.visible = !!Ls.skills.tracking.unlocked;

    let ax, az, dist, el, yaw = 0, depth = 0;
    const portrait = innerWidth / innerHeight;
    if (R.mode === 'title' || R.mode === 'reveal' || !G.player) {
      const a = R.titleT * 0.03;
      // frame the whole tile; on wide screens slide it right of the menu card, on tall ones below it
      const wide = innerWidth >= 980 && portrait >= 1.25;
      const useW = wide ? 0.6 : 0.96, useH = wide ? 0.9 : 0.55;
      const fitW = 30 / (Math.tan(10 * Math.PI / 180) * portrait * useW), fitH = 21 / (Math.tan(10 * Math.PI / 180) * useH);
      ax = Math.sin(a) * 1.2; az = 1; dist = Math.max(fitW, fitH); el = 32; yaw = -12 + Math.sin(a * 0.7) * 9;
      R.viewShift = wide ? [-0.2, 0] : [0, -0.2];
      if (R.mode === 'reveal') {
        // end of the opening: drop from high above the whole tile down onto Thornwick
        const k = K.smooth(0, 1, R.revealK || 0), vx = wx(22 * T), vz = wz(20 * T);
        const far = Math.max(fitW, fitH) * 1.15;
        ax = vx * k; az = 1 + (vz - 1) * k; dist = far + (30 - far) * k; el = 64 - 26 * k; yaw = -48 + 36 * k;
        R.viewShift = null;
      }
      [kay.g].forEach(o => o.visible = false); npcs.forEach(m => m.g.visible = false); pets.forEach(m => m.g.visible = false); foes.forEach(m => m.g.visible = false);
      if (woods) woods.cut(0, -999, 0); lastCut = { x: 1e9, z: 1e9 };
    } else {
      const p = G.player;
      depth = Wd.depth(p.x);
      const tx = wx(p.x), tz = wz(p.y);
      if (!cam.init) { cam.x = tx; cam.z = tz; cam.init = true; }
      const k = 1 - Math.exp(-dt * 5); cam.x += (tx - cam.x) * k; cam.z += (tz - cam.z) * k;
      cam.y = (cam.y == null ? gy(p.x, p.y) : cam.y + (gy(p.x, p.y) - cam.y) * k);
      ax = cam.x; az = cam.z;
      dist = Math.min(44, Math.max(22, 9 / (0.353 * Math.min(1.2, portrait)))); el = 42;
      R.viewShift = null;
      syncPlay(G, dt, t);
      if (woods && Math.hypot(tx - lastCut.x, tz - lastCut.z) > 0.08) { woods.cut(tx, tz, 3.4); lastCut = { x: tx, z: tz }; }
    }
    lifeTick(G, dt, ax, az, G.player && R.mode === 'play' ? wx(G.player.x) : null, G.player ? wz(G.player.y) : null);
    const shake = G.shake > 0 ? G.shake * 0.006 : 0;
    const e = el * Math.PI / 180, y = yaw * Math.PI / 180;
    const pos = [ax + Math.sin(y) * Math.cos(e) * dist + (Math.random() - 0.5) * shake, Math.sin(e) * dist, az + Math.cos(y) * Math.cos(e) * dist + (Math.random() - 0.5) * shake];
    const ay = R.mode === 'play' && cam.y != null ? cam.y : 0; pos[1] += ay;
    K.look(camera, pos, [ax, 0.35 + ay, az], 20);
    if (AB.Dress) AB.Dress.tick(t, dt, ax, az, G.player && R.mode === 'play' ? wx(G.player.x) : null, G.player ? wz(G.player.y) : null, K.smooth(0.15, 0.95, depth));
    syncSprites(dt, t, y);
    if (R.viewShift) camera.setViewOffset(1000 * portrait, 1000, R.viewShift[0] * 1000 * portrait, R.viewShift[1] * 1000, 1000 * portrait, 1000);
    else if (camera.view && camera.view.enabled) camera.clearViewOffset();
    camera.far = Math.max(400, dist * 2.5); camera.updateProjectionMatrix();
    const dusk = K.smooth(0.15, 0.95, depth); if (life) life.dusk = dusk;
    const zp = zonePal();
    const c1 = new THREE.Color(zp.sun1), c2 = new THREE.Color(zp.sun2);
    sun.color.copy(c1.lerp(c2, dusk)); sun.intensity = (Wd.zone === 'archive' ? 2.4 : 3.1) - 0.9 * dusk;
    sky.color.set(zp.sky1).lerp(new THREE.Color(zp.sky2), dusk); sky.intensity = 1.05 - 0.2 * dusk;
    paper.color.set(zp.backdrop).lerp(new THREE.Color(zp.evening), dusk);
    sun.target.position.set(ax, ay, az); sun.position.set(ax - 9, 13 - 4 * dusk, az + 9); sky.target.position.set(ax, 0, az);
    const sz = R.mode === 'title' ? 30 : Math.max(10, dist * 0.42), sc = sun.shadow.camera;
    if (sc.right !== sz) { sc.left = sc.bottom = -sz; sc.right = sc.top = sz; sc.updateProjectionMatrix(); const kc = sky.shadow.camera; kc.left = kc.bottom = -sz; kc.right = kc.top = sz; kc.updateProjectionMatrix(); }
    houses.forEach(h => h.wins.forEach(m => m.emissiveIntensity = 0.9 + 2.0 * dusk));
    lanterns.forEach((L, i) => { const k = 1 + Math.sin(t * 9 + i * 1.7) * 0.08 + Math.sin(t * 23 + i) * 0.05; L.light.intensity = Math.pow(k, 1.3) * (0.7 + 1.8 * dusk); L.glow.material.opacity = 0.55 * k; L.glow.scale.setScalar(0.62 * k); });
    caches.forEach(c => { c.g.visible = !(AB.Ledger.S.flags || {})['cache_' + c.id]; });
    runes.forEach(m => m.emissiveIntensity = 3 * K.smooth(0.75, 1, depth));
    monoliths.forEach(m => m.fissure.emissiveIntensity = 1.6 + Math.sin(t * 3.2) * 0.8);
    // tilt-shift band sits on Kayden (or the village on the title)
    const f = R.project(R.mode === 'play' && G.player ? G.player.x : 22 * T, R.mode === 'play' && G.player ? G.player.y : 20 * T, 0.4);
    tilt.uniforms.focus.value = 1 - f.y / innerHeight; tilt.uniforms.amt.value = R.mode === 'title' ? 0.5 : R.mode === 'reveal' ? 0.8 : 0.3;
    S.seek(0, 1);
  };

  function syncPlay(G, dt, t) {
    const p = G.player, Ls = AB.Ledger.S;
    // Kayden
    const kg = kay.g; kg.visible = !(p.inv > 0 && Math.floor(p.t * 20) % 2 === 0) && G.alive !== false;
    const bob = 0;   // the pixel walk cycle carries its own bob
    kg.position.set(wx(p.x), bob + gy(p.x, p.y), wz(p.y)); kg.rotation.set(0, Math.PI / 2 - p.face, 0);
    if (p.dashT > 0) kg.rotateX(0.35);
    const sw = p.swing > 0 ? p.swing / 0.22 : 0;
    // weapons ride on his back (sword hilt over the right shoulder, hatchet head over the left) and come
    // to hand only while he is using one; the game picks the hatchet when a dead tree is the target
    if (!kay.axe) {
      const ax = new THREE.Group(); kay.g.add(ax);
      H.box(ax, 0.035, 0.36, 0.035, PAL.timber, [0, 0.1, 0], 0.012);
      H.box(ax, 0.13, 0.075, 0.03, '#9aa2aa', [0.045, 0.25, 0], 0.01);
      kay.axe = ax;
    }
    const inHand = p.hold > 0 || sw > 0, tool = p.tool === 'axe' ? kay.axe : kay.sword, other = tool === kay.axe ? kay.sword : kay.axe;
    const toBack = (o) => { if (o === kay.sword) { o.position.set(0.09, 0.47, -0.2); o.rotation.set(0, 0, Math.PI - 0.55); } else { o.position.set(-0.07, 0.26, -0.2); o.rotation.set(0, 0, 0.5); } };
    kay.axe.visible = !!Ls.flags.hatchet;
    if (!inHand) { toBack(kay.sword); toBack(kay.axe); }
    else {
      toBack(other);
      if (sw > 0) { tool.position.set(0.0, 0.42, 0.12); tool.rotation.set(Math.PI / 2, 0, (sw - 0.5) * 2.6); }
      else { tool.position.set(0.12, 0.3, 0.02); tool.rotation.set(0.25, 0, 0); }
    }
    const wt = Math.max(Ls.weaponTier || 0, Ls.flags.swordUp ? 1 : 0);
    kay.sword.children[0].material = H.paint(wt >= 2 ? '#e6eef8' : wt === 1 ? '#c9ccd1' : PAL.kraft);
    glow.position.set(kg.position.x, 1.0, kg.position.z); glow.intensity = 0.6 + 2.2 * K.smooth(0.3, 1, AB.World.depth(p.x));
    // villagers
    npcs.forEach((m, n) => { if (!G.npcs.includes(n)) { land.remove(m.g); disposeTree(m.g); npcs.delete(n); } });
    G.npcs.forEach(n => { const m = npcModel(n); m.g.visible = n.visible !== false; m.g.position.set(wx(n.x), gy(n.x, n.y), wz(n.y)); const a = Math.atan2(p.y - n.y, p.x - n.x); m.g.rotation.set(0, Math.PI / 2 - a, 0); });
    // village pets (js/pets.js): a bare anchor per animal carries its pixel sprite
    { const list = AB.Pets ? AB.Pets.list : [];
      pets.forEach((m, q) => { if (!list.includes(q)) { land.remove(m.g); pets.delete(q); } });
      list.forEach(q => {
        let m = pets.get(q);
        if (!m) {
          const g = new THREE.Group(); land.add(g); m = { g }; pets.set(q, m);
          spriteOf(g, q.kind, q.look, 1, (mv, t, a, yaw, wph) => ({ dir: 'side', flip: Math.cos(a) * Math.cos(yaw) - Math.sin(a) * Math.sin(yaw) < 0,
            pose: q.mode === 'happy' ? 'happy' : q.moving ? 'walk' : q.mode === 'sit' ? 'sit' : 'idle',
            frame: q.mode === 'happy' ? Math.floor(t * 10) % 4 : q.moving ? Math.floor(wph * 8) % 8 : Math.floor((t + q.t * 0.1) * 4) % 8 }), (g) => -g.rotation.y);
        }
        m.g.visible = true; m.g.position.set(wx(q.x), gy(q.x, q.y), wz(q.y)); m.g.rotation.set(0, -q.face, 0);
      }); }
    // enemies
    foes.forEach((m, e) => { if (!G.enemies.includes(e)) { land.remove(m.g); disposeTree(m.g); foes.delete(e); } });
    G.enemies.forEach(e => {
      const m = foeModel(e); m.g.visible = !e.dead; if (e.dead) return;
      const want = e.aware ? Math.atan2(p.y - e.y, p.x - e.x) : Math.atan2(e.wy || 0.0001, e.wx || 0.0001);
      if (m.kind === 'slime') {
        const hop = e.aware ? Math.abs(Math.sin(e.t * 5)) : Math.abs(Math.sin(e.t * 2.5)) * 0.4, sq = 1 + (e.aware ? Math.sin(e.t * 5) * 0.12 : 0);
        m.g.position.set(wx(e.x), hop * 0.28 + gy(e.x, e.y), wz(e.y)); m.g.rotation.set(0, Math.PI / 2 - want, 0); m.body.scale.set(sq, 0.9 / sq, sq);
        m.body.material.emissive.set(e.flash > 0 ? '#ffffff' : '#000000'); m.body.material.emissiveIntensity = e.flash > 0 ? 0.8 : 0;
      } else if (m.kind === 'beast3d') {
        let d = (want - m.yaw); d = Math.atan2(Math.sin(d), Math.cos(d)); m.yaw += d * Math.min(1, dt * 8);
        const x = wx(e.x), z = wz(e.y), sp = m.last ? Math.hypot(x - m.last[0], z - m.last[1]) / Math.max(dt, 1e-3) : 0; m.last = [x, z];
        m.mv = K.clamp((m.mv || 0) + ((sp > 0.15 && sp < 30 ? 1 : 0) - (m.mv || 0)) * Math.min(1, dt * 8));
        if ((e.lunge > 0 && !m.wasLunge) || e.shootCd > (m.lastShot == null ? 99 : m.lastShot) + 0.5) m.atkT = 0;
        m.wasLunge = e.lunge > 0; m.lastShot = e.shootCd; m.atkT += dt;
        m.g.position.set(x, gy(e.x, e.y), z); m.g.rotation.set(0, -m.yaw, 0);
        m.c.pose({ t: e.t, dt, move: m.mv, speed: Math.min(sp, 8), atk: m.atkT < 0.55 ? m.atkT / 0.55 : 0, hurt: e.flash > 0 ? 1 : (e.stunT > 0 ? 0.5 : 0), flash: e.flash > 0 });
      } else if (m.kind === 'wisp' || m.kind === 'human') {
        m.g.position.set(wx(e.x), (m.kind === 'wisp' ? 0.16 + Math.sin(e.t * 4) * 0.08 : 0) + gy(e.x, e.y), wz(e.y));
        m.g.rotation.set(0, Math.PI / 2 - want, 0);
      } else {
        let d = (want - m.yaw); d = Math.atan2(Math.sin(d), Math.cos(d)); m.yaw += d * Math.min(1, dt * 8);
        m.g.position.set(wx(e.x), gy(e.x, e.y), wz(e.y)); m.g.rotation.set(0, -m.yaw, 0);
        const run = e.aware || (e.wx || e.wy) ? Math.sin(e.t * 16) * 0.55 : 0;
        m.legs.forEach((l, i) => l.rotation.z = (i % 2 ? run : -run));
        m.body.rotation.z = e.lunge > 0 ? 0.18 : 0; m.tail.rotation.z = 1.0 + Math.sin(e.t * 9) * 0.2;
        m.mats.forEach(mm => { mm.emissive.set('#ffffff'); mm.emissiveIntensity = e.flash > 0 ? 0.7 : 0; });
      }
    });
    // bolts
    bolts.forEach(b => b.visible = false); boltLight.intensity = 0;
    G.bolts.slice(0, bolts.length).forEach((b, i) => { const m = bolts[i]; m.visible = true; { const el = b.el && b.el !== 'water' ? b.el : 'water'; if (m.userData.el !== el) { m.userData.el = el; const ec = el !== 'water' && AB.Elements ? AB.Elements.col(el) : null; m.material.color.set(ec ? ec.core : '#bfe8ff'); m.material.emissive.set(ec ? ec.glow : PAL.mana); m.scale.setScalar(el === 'earth' ? 1.35 : 1); } if (i === 0) boltLight.color.set(m.material.emissive); } m.position.set(wx(b.x), 0.5 + hAt(b.x, b.y), wz(b.y)); if (i === 0) { boltLight.position.copy(m.position); boltLight.intensity = 3; } });
    enemyBolts.forEach(b => b.visible = false);
    (G.enemyBolts || []).slice(0, enemyBolts.length).forEach((b, i) => {
      const m = enemyBolts[i]; m.visible = true;
      m.position.set(wx(b.x), 0.5 + hAt(b.x, b.y), wz(b.y));
      m.material.color.set(b.color || '#ff3b45');
      m.material.emissive.set(b.color || '#ff3b45');
    });
    // Ledger cards
    if (cardQueue.length && cards.length < 2) spawnCard(cardQueue.shift());
    cards.forEach(c => {
      c.t += dt;
      const pop = K.ease.outBack ? K.ease.outBack(K.clamp(c.t / 0.35)) : K.clamp(c.t / 0.35), out = K.smooth(2.6, 3.0, c.t);
      c.s.g.scale.setScalar(Math.max(0.001, 0.62 * pop * (1 - out)));
      c.s.g.position.set(kg.position.x + 0.6 + c.slot * 0.35, kg.position.y, kg.position.z - 0.3 - c.slot * 1.25);
      c.s.flip.rotation.x = Math.PI * K.smooth(0.35, 0.75, c.t);
    });
    cards = cards.filter(c => { if (c.t > 3.05) { land.remove(c.s.g); disposeTree(c.s.g); return false; } return true; });
  }

  // ---------------------------------------------------------------- screen mapping
  // game pixel position (+ height in model units) -> CSS pixels on screen
  R.project = function (px, py, h = 0) {
    if (!S) return { x: 0, y: 0 };
    const v = new THREE.Vector3(wx(px), h + (R.mode === 'play' ? gy(px, py) : 0), wz(py)); camera.updateMatrixWorld(); v.project(camera);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, behind: v.z > 1 };
  };
  // CSS pixels -> game pixel position on the ground
  R.ground = function (mx, my) {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(mx / innerWidth * 2 - 1, -(my / innerHeight * 2 - 1)), camera);
    const o = ray.ray.origin, d = ray.ray.direction; if (Math.abs(d.y) < 1e-6) return null;
    const G0 = AB.Game, py0 = G0 && G0.player && R.mode === 'play' ? gy(G0.player.x, G0.player.y) : 0;
    const k = (py0 - o.y) / d.y, x = o.x + d.x * k, z = o.z + d.z * k;
    return { x: (x + A.MW / 2) / A.U * T, y: (z + A.MD / 2) / A.U * T };
  };
  // the 2D overlay (particles, floating text, health bars) maps game pixels through this: an affine fit around a point
  R.overlayTransform = function (px, py, h = 0.45) {
    const o = R.project(px, py, h), ex = R.project(px + T, py, h), ey = R.project(px, py + T, h);
    return [(ex.x - o.x) / T, (ex.y - o.y) / T, (ey.x - o.x) / T, (ey.y - o.y) / T, o.x - (ex.x - o.x) / T * px - (ey.x - o.x) / T * py, o.y - (ex.y - o.y) / T * px - (ey.y - o.y) / T * py];
  };
  R.reset = function () { cam.init = false; cam.y = null; cards.forEach(c => { land.remove(c.s.g); disposeTree(c.s.g); }); cards = []; cardQueue = []; };
})();
