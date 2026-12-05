// Aetherbound: chapter films. Every chapter opens on a short voiced film shot the same way as the opening
// (intro3d.js + intro.js): its own WebGL stage with the filmic look, depth of field, letterbox and grain,
// diorama sets, pixel-sprite actors, and the opening's type on top (subtitles on plates, the Ledger's notice
// window, slugs and the chapter card). Each film is data: a set builder, camera shots, timed lines and cues.
(function () {
  const F = { ok: false };
  AB.Film = F;
  let THREE, K, A, H, PAL, S = null, cv = null, scene, camera, fx, built = false;
  let film = null, t = 0, done = null, cues = {}, root = null, set = null, lights = [], actors = [], clk = 0;
  let sway = [], chimneys = [], smoke = [], air = null, birds = null, shotI = -1, cutT = -9, snap = null, snapOk = false, leakT = -9;

  // ---------------------------------------------------------------- looks (match the village sprites)
  const LOOK = {
    kay6: { ageStage: 0, body: '#c8323c', trim: '#f1e6cf', hair: '#3b2a1e', hat: 'hair', style: 'messy', outfit: 'tunic', pants: '#4a4038', bag: '#8a6240' },
    kay12: { ageStage: 1, body: '#b0383a', trim: '#efe2c8', hair: '#37261b', hat: 'hair', style: 'messy', outfit: 'tunic', pants: '#453b34', scarf: '#c8484c', bag: '#8a6240' },
    kay15: { ageStage: 2, body: '#6e272d', trim: '#e8d8be', hair: '#312219', hat: 'hair', style: 'messy', outfit: 'tunic', pants: '#3a343d', scarf: '#a83a44', bag: '#7a5638', redGlint: true },
    kay18: { ageStage: 2, body: '#6e272d', trim: '#e8d8be', hair: '#312219', hat: 'hair', style: 'messy', outfit: 'coat', pants: '#3a343d', scarf: '#a83a44', bag: '#7a5638', redGlint: true },
    kay21: { ageStage: 3, body: '#4a1b24', trim: '#c8323c', hair: '#2a1c14', hat: 'hair', style: 'messy', outfit: 'coat', pants: '#2c2732', cape: '#7a1c26', bag: '#6a4a30', redGlint: true },
    kay24: { ageStage: 3, body: '#4a1b24', trim: '#c8323c', hair: '#2a1c14', hat: 'hair', style: 'messy', outfit: 'coat', pants: '#2c2732', cape: '#7a1c26', bag: '#6a4a30', redGlint: true },
    kayFree: { ageStage: 3, body: '#4f6d7a', trim: '#efe4cf', hair: '#2e2017', hat: 'hair', style: 'short', outfit: 'coat', pants: '#36323c', scarf: '#d8b45a', cape: '#483b3a', bag: '#8a6240' },
    garrick: { body: '#7a2a2a', trim: '#e8d6a8', hair: '#3a2416', hat: 'helmet', outfit: 'armor', beard: '#3a2416', cape: '#7a2a2a', pants: '#3e3a44' },
    elowen: { body: '#5f8fb0', trim: '#f0e2c4', hair: '#c79a52', hat: 'hair', style: 'long', outfit: 'apron', bag: '#7a8a4a' },
    hesk: { body: '#8a7350', trim: '#e8dcc0', hair: '#e8e4dc', hat: 'hood', beard: '#efeae2', outfit: 'coat', pants: '#4a4034' },
    mira9: { ageStage: 1, body: '#c46c8e', trim: '#f6ebd8', hair: '#c9a46a', hat: 'hair', style: 'long', outfit: 'tunic' },
    miraAdult: { body: '#b56a8a', trim: '#f0e2c4', hair: '#c9a46a', hat: 'hair', style: 'long', outfit: 'tunic', pants: '#3b323e', cape: '#7a2a3e' },
    sable: { body: '#3a3058', trim: '#c8a038', hair: '#18161e', hat: 'wizard', hatCol: '#2b2440', style: 'long', outfit: 'robe', staff: true, skin: '#e6c0a4' },
    soldier: { body: '#4a5563', trim: '#d8c8a8', hair: '#6a4a34', hat: 'helmet', outfit: 'armor', pants: '#383842' },
    warden: { body: '#2d2430', trim: '#c8323c', hair: '#2a1d1a', hat: 'helmet', outfit: 'armor', cape: '#7a1f28', pants: '#242028', eye: '#ff3b45' },
    refugee: { body: '#7a6e5a', trim: '#d8cfb8', hair: '#5a4a3a', hat: 'cap', capCol: '#5a5042', outfit: 'tunic' },
    refugee2: { body: '#5d5a6a', trim: '#cfc6b4', hair: '#2a2420', hat: 'hair', style: 'long', outfit: 'robe' },
    nadia: { body: '#3b6a64', trim: '#e8e1d3', hair: '#1c1816', hat: 'hair', style: 'bun', outfit: 'coat', bag: '#c8323c', skin: '#9a684a' },
  };

  // ---------------------------------------------------------------- stage
  function init() {
    if (built) return F.ok;
    built = true;
    try {
      THREE = window.THREE; K = window.K; A = window.AetherDiorama;
      if (!THREE || !K || !A || !AB.Sprites) return false;
      const test = document.createElement('canvas');
      if (!(test.getContext('webgl2') || test.getContext('webgl'))) return false;
      PAL = A.PAL; H = A.helpers;
      cv = document.createElement('canvas'); cv.id = 'gl-film'; cv.setAttribute('aria-hidden', 'true');
      cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;visibility:hidden';
      const game = document.getElementById('game'); game.parentNode.insertBefore(cv, game);
      const mobile = Math.min(innerWidth, innerHeight) < 600, budget = mobile ? 0.8e6 : 1.5e6, dpr = Math.min(1.5, devicePixelRatio || 1);
      const w = innerWidth * dpr, h = innerHeight * dpr, k = Math.min(1, Math.sqrt(budget / (w * h)));
      S = K.createStage(cv, { id: 'aetherbound-film', duration: 1e9, fonts: [], render: { samples: 1, shutter: 0, tone: 'filmic', exposure: 1.0, bloom: 0.6, bloomThreshold: 0.85, bloomRadius: 1.2, vignette: 0.5, grain: 0.045, ca: 0.012, saturation: 1.05, contrast: 1.08, fov: 30, near: 0.1, far: 700, background: '#05070c' } }, { samples: 1, width: Math.round(w * k), height: Math.round(h * k) });
      scene = S.scene; camera = S.camera;
      S.setApi({ update() {} });
      // the same lens as the opening: focus pull (band or radial), warm grade, white flash, fade and letterbox
      // plus light shafts streaming from the sun (a radial blur of the bright parts of the frame towards the
      // sun's spot on screen), a split-tone grade (cool shadows, warm highlights) and a soft breathing vignette
      fx = S.addFilter(`uniform float focus, amt, radial, flash, fade, bars, warm, cold, shafts, tone, leak;
        uniform vec2 sunP; uniform vec3 shaftCol;
        void main(){
          vec2 uv = vUv; float d = radial > 0.5 ? length((uv - vec2(0.5, focus)) * vec2(res.x / res.y, 1.0)) * 0.8 : abs(uv.y - focus);
          float r = amt * smoothstep(0.04, 0.5, d) * 10.0 * res.y / 900.0;
          vec3 c = texture2D(tex, uv).rgb;
          if (r > 0.35) { vec3 acc = c; float wt = 1.0;
            for (int i = 0; i < 22; i++) { float a = float(i) * 2.39996; float rr = sqrt((float(i) + 0.5) / 22.0) * r; acc += texture2D(tex, uv + vec2(cos(a), sin(a)) * rr / res).rgb; wt += 1.0; }
            c = acc / wt; }
          if (shafts > 0.01) {
            vec2 dl = (uv - sunP) * (0.85 / 26.0); vec2 sp = uv; float il = 1.0; vec3 sh = vec3(0.0);
            float jit = fract(sin(dot(uv * res, vec2(12.9898, 78.233))) * 43758.5453);
            sp -= dl * jit;
            for (int i = 0; i < 26; i++) { sp -= dl; vec3 s = texture2D(tex, clamp(sp, 0.001, 0.999)).rgb; float l = max(0.0, dot(s, vec3(0.3, 0.59, 0.11)) - 0.78); sh += s * l * il; il *= 0.93; }
            c += sh * shaftCol * shafts * 0.22;
          }
          float lum = dot(c, vec3(0.3, 0.59, 0.11));
          c = mix(c, c * mix(vec3(0.9, 0.98, 1.1), vec3(1.07, 1.0, 0.9), smoothstep(0.12, 0.8, lum)), tone);
          c = mix(c, c * vec3(1.06, 0.98, 0.86), warm);
          c = mix(c, c * vec3(0.86, 0.95, 1.08), cold);
          // a warm light leak drifting across the frame on a cut
          if (leak > 0.001) { float lx = uv.x - (leak * 1.6 - 0.3); c += vec3(1.0, 0.55, 0.25) * exp(-lx * lx * 9.0) * (1.0 - abs(uv.y - 0.4)) * sin(leak * 3.14159) * 0.35; }
          c = mix(c, vec3(1.0), flash); c *= 1.0 - fade;
          float bb = bars + 0.0015 * sin(time * 0.0);
          if (uv.y < bb || uv.y > 1.0 - bb) c = vec3(0.0);
          gl_FragColor = vec4(c, 1.0);
        }`, { focus: { value: 0.5 }, amt: { value: 0 }, radial: { value: 0 }, flash: { value: 0 }, fade: { value: 0 }, bars: { value: 0.1 }, warm: { value: 0 }, cold: { value: 0 },
              shafts: { value: 0 }, tone: { value: 0.5 }, leak: { value: 0 }, sunP: { value: new THREE.Vector2(0.5, 0.8) }, shaftCol: { value: new THREE.Vector3(1, 0.9, 0.75) } });
      K.env(S, { top: '#101833', horizon: '#1a2236', bottom: '#06070a', intensity: 0.25 });
      F.ok = true;
    } catch (e) { console.warn('3D films unavailable', e); F.ok = false; }
    return F.ok;
  }
  F.show = function (on) { if (cv) cv.style.visibility = on ? 'visible' : 'hidden'; };

  // ---------------------------------------------------------------- helpers
  const ease = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const lerp = (a, b, k) => a + (b - a) * k;
  const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const seg = (x, a, b) => ease(clamp((x - a) / (b - a)));
  function glow(hex, k) { return new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false }); }
  function pointLight(parent, col, power, dist, p) { const l = new THREE.PointLight(col, power, dist, 2); l.position.set(p[0], p[1], p[2]); parent.add(l); return l; }
  function sun(o) { const l = K.sun(S, o); lights.push(l, l.target); return l; }

  // a person on a pixel card. pos is [x, z]; face is the turn (radians) like a peg's rotation.y
  function actor(look, scale, pos, face, state) {
    const sp = AB.Sprites.make(THREE, 'person', look, scale);
    root.add(sp.mesh);
    const mt = sp.mesh.material; mt.emissive = new THREE.Color('#ffffff'); mt.emissiveMap = mt.map; mt.emissiveIntensity = 0.3;
    mt.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = min(outgoingLight, diffuseColor.rgb * 0.85 + totalEmissiveRadiance);\n#include <opaque_fragment>'); };
    mt.customProgramCacheKey = () => 'ab-sprite-film';
    const a = { sp, x: pos[0], y: 0, z: pos[1], face: face || 0, state, visible: true, last: null, moveT: 0 };
    actors.push(a); return a;
  }
  // move an actor along a path of [x, z] points between two times; faces the way it walks
  function walk(a, tt, t0, t1, pts) {
    if (tt < t0) { a.x = pts[0][0]; a.z = pts[0][1]; return; }
    const k = clamp((tt - t0) / (t1 - t0)), n = pts.length - 1, f = k * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
    const p0 = pts[i], p1 = pts[i + 1];
    a.x = lerp(p0[0], p1[0], u); a.z = lerp(p0[1], p1[1], u);
    if (k < 1) a.face = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]);
  }
  function syncActors(dt) {
    clk += dt; const cp = camera.position;
    actors.forEach(a => {
      const m = a.sp.mesh; m.visible = a.visible; if (!a.visible) { a.last = null; return; }
      let moving = false;
      if (a.last) { const sp = Math.hypot(a.x - a.last[0], a.z - a.last[1]) / Math.max(dt, 1e-3); a.moveT = sp > 0.2 ? 0.12 : Math.max(0, a.moveT - dt); moving = a.moveT > 0; }
      a.last = [a.x, a.z];
      const yaw = Math.atan2(cp.x - a.x, cp.z - a.z), v = AB.Sprites.view(Math.PI / 2 - a.face, yaw);
      const st = Object.assign({ dir: v.dir, flip: v.flip, pose: moving ? 'walk' : 'idle', frame: moving ? Math.floor(clk * 12) % 8 : Math.floor(clk * 5) % 16 }, a.state ? a.state(clk, t) : {});
      a.sp.set(st); m.material.color.setScalar(Math.min(1, 0.72 / S.R.exposure));
      const pitch = Math.max(0, Math.atan2(cp.y - a.y - 0.4, Math.hypot(cp.x - a.x, cp.z - a.z)));
      m.position.set(a.x, a.y, a.z); m.rotation.set(-pitch * 0.45, yaw, 0);
    });
  }
  // falling motes: snow, ash, embers or petals as small pixel quads that always face the lens
  function motes(n, col, o) {
    o = o || {};
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(o.glow || 1), transparent: true, opacity: o.opacity || 0.9, depthWrite: false, toneMapped: !o.glow, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending });
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(o.size || 0.05, o.size || 0.05), mat, n); m.frustumCulled = false; root.add(m);
    const rr = K.rng(o.seed || 3), w = o.w || 14, d = o.d || 10, hgt = o.h || 6, fall = o.fall == null ? 0.5 : o.fall, cx = o.cx || 0, cz = o.cz || 0;
    const ps = Array.from({ length: n }, () => [rr.range(-w / 2, w / 2), rr.range(0, hgt), rr.range(-d / 2, d / 2), rr.range(0.6, 1.4), rr.range(0, 6.3)]);
    return (tt) => {
      ps.forEach((p, i) => {
        const y = (((p[1] - tt * fall * p[3]) % hgt) + hgt) % hgt;
        K.place(m, i, [cx + p[0] + Math.sin(tt * 0.7 + p[4]) * 0.25 + (o.drift || 0) * tt, y + (o.y0 || 0), cz + p[2] + Math.cos(tt * 0.5 + p[4]) * 0.2], [0, Math.atan2(camera.position.x - p[0], camera.position.z - p[2]), 0], 1);
      });
      m.instanceMatrix.needsUpdate = true;
    };
  }
  function ground(w, d, col, dots) {
    const land = H.tile(root, { w, d, r: 0.8, grassCol: col });
    if (dots) { const tx = K.canvasTex(256, 256, (ctx) => { ctx.fillStyle = col; ctx.fillRect(0, 0, 256, 256); ctx.fillStyle = dots; for (let i = 0; i < 70; i++) ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4); });
      H.put(land, new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.95 }), [0, 0.004, 0], [-Math.PI / 2, 0, 0], false); }
    return land;
  }
  function house(parent, x, z, w, d, name, rot, roof) {
    const c = A.cottage(parent, { x: 0, y: 0, w: w * 32, h: d * 32, name: name || 'Cottage', roof: roof || '#5e3a4a' }, K.rng(Math.round(x * 7 + z * 13)));
    c.g.position.set(x, 0, z); c.g.rotation.y = rot || 0; chimneys.push([parent, x + w * 0.12, z - d * 0.04, w]); return c;
  }
  function trees(parent, list, kind, tint) {
    list.forEach(([x, z, s]) => { const g = H.tree(parent, x, z, s || 1.2, kind || 'round'); if (g) sway.push({ g, ph: x * 1.7 + z * 0.9, k: 1 / (s || 1.2), r0: g.rotation.z, x0: g.rotation.x }); if (tint) g.traverse(o => { if (o.isMesh && o.material && o.position.y > 0.4) { o.material = o.material.clone(); o.material.color.set(tint); } }); });
  }
  function brazier(parent, p, s) { const c = A.campfire(parent, { x: 0, y: 0 }); c.g.position.set(p[0], p[1] || 0, p[2]); c.g.scale.setScalar(s || 1); c.light.power = 40; c.light.distance = 8; return c; }
  function river(parent, x0, x1, z, wdt, col) {
    const m = new THREE.MeshPhysicalMaterial({ color: col || '#4f7f97', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.1 });
    return H.put(parent, new THREE.BoxGeometry(x1 - x0, 0.06, wdt), m, [(x0 + x1) / 2, 0.02, z], null, false);
  }
  function pagesField(n, spread, seed) {
    const tex = K.canvasTex(256, 340, (ctx, W, Hh) => { ctx.fillStyle = '#efe6d2'; ctx.fillRect(0, 0, W, Hh); ctx.fillStyle = 'rgba(40,40,50,0.55)'; for (let i = 0; i < 16; i++) ctx.fillRect(26, 36 + i * 17, 140 + ((i * 53) % 70), 5); ctx.fillStyle = '#c8323c'; ctx.fillRect(26, 310, 90, 8); });
    const pm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: '#f3e8cf', emissiveIntensity: 0.25, emissiveMap: tex, side: THREE.DoubleSide });
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.6, 0.8), pm, n); m.frustumCulled = false; root.add(m);
    const rr = K.rng(seed || 5), data = [];
    for (let i = 0; i < n; i++) { const a = rr() * 6.283, r = 1.8 + Math.pow(rr(), 0.7) * spread; data.push([Math.cos(a) * r, Math.sin(a) * r * 0.75 + 1, -rr() * 80 + 20, rr() * 6, rr() * 6, (rr() - 0.5) * 0.6, 0.6 + rr() * 0.8]); }
    return (tt) => { data.forEach((p, i) => K.place(m, i, [p[0], p[1] + Math.sin(tt * 0.3 + p[3]) * 0.3, p[2]], [p[3] + tt * p[5], p[4] + tt * p[5] * 0.7, 0], p[6])); m.instanceMatrix.needsUpdate = true; };
  }
  function pageTex(title, rows, written) {
    return K.canvasTex(512, 680, (ctx, W, Hh) => {
      ctx.fillStyle = '#f6eed9'; ctx.fillRect(0, 0, W, Hh);
      ctx.strokeStyle = '#c8323c'; ctx.lineWidth = 10; ctx.strokeRect(14, 14, W - 28, Hh - 28);
      ctx.fillStyle = '#c8323c'; ctx.font = '700 30px Almendra, Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(title, W / 2, 80);
      for (let i = 0; i < 15; i++) { const full = i < rows; ctx.fillStyle = full ? (written ? 'rgba(40,40,50,0.62)' : 'rgba(40,40,50,0.6)') : 'rgba(40,40,50,0.12)'; ctx.fillRect(60, 130 + i * 34, full ? 250 + ((i * 71) % 140) : 390, full ? 9 : 2); }
    });
  }
  // a stone fort wall with crenels, a gate and two towers
  function fort(parent, x, z, w) {
    const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
    const stone = '#8d8f9c', dark = '#6e7181';
    H.box(g, w, 1.5, 0.5, stone, [0, 0.75, 0], 0.05);
    for (let i = -w / 2 + 0.2; i <= w / 2 - 0.1; i += 0.42) H.box(g, 0.24, 0.26, 0.52, stone, [i, 1.62, 0], 0.03);
    H.box(g, 1.0, 1.1, 0.56, '#2a2420', [0, 0.55, 0.02], 0.04);
    H.box(g, 1.2, 0.18, 0.6, dark, [0, 1.16, 0.02], 0.03);
    for (const s of [-1, 1]) {
      const tx = s * (w / 2 + 0.2);
      H.put(g, new THREE.CylinderGeometry(0.62, 0.7, 2.6, 12), stone, [tx, 1.3, 0]);
      H.put(g, new THREE.ConeGeometry(0.78, 0.9, 12), '#44718a', [tx, 3.05, 0]);
      brazier(g, [tx, 2.6, 0.75], 0.8);
    }
    return g;
  }
  function spire(parent, x, z, w, hgt, col, roof) {
    H.box(parent, w, hgt, w, col, [x, hgt / 2, z], 0.06);
    H.put(parent, new THREE.ConeGeometry(w * 0.78, w * 1.6, 4), roof || '#2a2430', [x, hgt + w * 0.8, z], [0, Math.PI / 4, 0]);
    const lit = glow('#ffc98a', 1.4);
    for (let y = 0.8; y < hgt - 0.4; y += 0.7) if (Math.random() < 0.6) H.put(parent, new THREE.PlaneGeometry(0.16, 0.24), lit, [x + (Math.random() - 0.5) * w * 0.5, y, z + w / 2 + 0.01], null, false);
  }
  function monolith(parent, x, z, s, tilt) {
    const m = A.blackMonolith(parent, { x: 0, y: 0 }); m.g.position.set(x, 0, z); m.g.scale.setScalar(s); if (tilt) m.g.rotation.z = tilt;
    const l = pointLight(m.g, '#ff3a48', 6, 6, [0, 1.0, 0.5]); return { g: m.g, fissure: m.fissure, light: l };
  }

  // ---------------------------------------------------------------- the films
  // Each: { len, amb, build() -> s, tick(s, t, dt), shots: [{ a, b, cam: [[pos],[pos]], tgt: [[..],[..]], fov, dof, focus, radial, warm, cold, exposure, bg, fog }], subs: [[a, b, text, voiceId, who]], ledger, slugs, card }
  const FILMS = {};

  // Chapter 2 · Youth: six years pass in Thornwick
  FILMS.c2 = {
    len: 28, amb: 'forest',
    build() {
      const s = {};
      const land = ground(12, 8, '#9fc47c', '#b3d38f');
      house(land, -2.6, -2.2, 4, 3, 'Break house');
      house(land, 3.4, -2.8, 3, 2, 'Cottage', -0.2);
      const dm = A.dummy(land, { x: 0, y: 0 }); dm.position.set(1.0, 0, 0.2);
      trees(land, [[5.0, -0.6, 1.4], [-5.2, 1.2, 1.3], [4.6, 2.2, 1.1]], 'round');
      for (let i = 0; i < 9; i++) H.box(land, 0.08, 0.5, 0.08, PAL.timber, [-5 + i * 1.0, 0.25, 2.6], 0.02);
      H.box(land, 8.2, 0.06, 0.06, PAL.timber, [-1, 0.42, 2.6], 0.02);
      river(land, -6, 6, 3.4, 0.9, '#4f7f97');
      // the north road Sable leaves by: a dirt track out through the east gate, a signpost and a lantern
      H.put(land, new THREE.PlaneGeometry(7.2, 0.7), new THREE.MeshStandardMaterial({ color: '#9a8466', roughness: 1 }), [2.6, 0.012, 1.55], [-Math.PI / 2, 0, -0.14], false);
      for (const gz of [0.95, 2.25]) H.box(land, 0.14, 1.3, 0.14, PAL.timber, [5.7, 0.65, gz], 0.02);
      H.box(land, 0.16, 0.14, 1.6, PAL.timber, [5.7, 1.32, 1.6], 0.02);
      H.box(land, 0.06, 0.9, 0.06, PAL.timber, [4.9, 0.45, 0.8], 0.01); H.box(land, 0.7, 0.2, 0.04, '#c9a26a', [4.9, 0.82, 0.8], 0.01);
      H.put(land, new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf8a').multiplyScalar(3), toneMapped: false }), [5.7, 1.18, 0.82], null, false);
      // the ash has reached the river: a grey crust on the far bank, dead grey trunks at the water, ash scum riding the current
      H.put(land, new THREE.PlaneGeometry(16, 4.2), new THREE.MeshStandardMaterial({ color: '#9a969c', roughness: 1, emissive: '#7c7980', emissiveIntensity: 0.55 }), [0, 0.008, 5.95], [-Math.PI / 2, 0, 0], false);
      for (let i = 0; i < 26; i++) H.put(land, new THREE.CircleGeometry(0.12 + (i % 4) * 0.08, 7), new THREE.MeshStandardMaterial({ color: i % 3 ? '#b4b0b6' : '#77737a', roughness: 1, emissive: '#77737a', emissiveIntensity: 0.4 }), [-6.5 + i * 0.52, 0.012, 3.95 + (i * 37 % 10) * 0.08], [-Math.PI / 2, 0, 0], false);
      [[-3.4, 3.95], [-1.2, 4.05], [1.9, 3.98], [4.2, 4.1]].forEach(([x, z], i) => { H.box(land, 0.09, 0.9 + i * 0.12, 0.09, '#4a464e', [x, 0.45 + i * 0.06, z], 0.02); H.box(land, 0.32, 0.05, 0.05, '#4a464e', [x + 0.12, 0.7 + i * 0.1, z], 0.01, [0, 0, 0.6]); });
      s.scum = [];
      for (let i = 0; i < 14; i++) { const m = H.box(land, 0.22 + (i % 3) * 0.08, 0.012, 0.1 + (i % 2) * 0.06, '#9c98a0', [0, 0.058, 3.1 + (i * 29 % 7) * 0.09], 0.004); s.scum.push([m, -6 + i * 0.9]); }
      // across the river, the black trees
      const far = new THREE.Group(); far.position.set(0, 0, 6.4); land.add(far);
      trees(far, [[-4, 0, 1.0], [-2.2, 0.4, 1.2], [-0.4, -0.1, 1.05], [1.6, 0.3, 1.25], [3.4, 0, 1.0], [5, 0.4, 1.1]], 'fir', '#2e2a34');
      s.garrick = actor(LOOK.garrick, 1.08, [-0.6, -0.3], 0.9);
      s.kid = actor(LOOK.kay6, 0.72, [0.4, 0.5], 1.4, (c) => ({ pose: 'atk', atk: (c * 1.6) % 1, held: 'wood' }));
      s.sable = actor(LOOK.sable, 1.0, [-1.2, 0.6], 0);
      s.kay = actor(LOOK.kay12, 0.86, [0.2, 2.75], Math.PI);
      s.mira = actor(LOOK.mira9, 0.72, [-4.5, 1.6], 1.2, () => ({ backA: 'wood' }));
      s.sun = sun({ pos: [-8, 9, 6], target: [0, 0, 0], color: '#ffc995', power: 3.0, size: 9, mapSize: 1024 });
      s.ash = motes(160, '#cfc8c4', { w: 16, d: 12, h: 6, fall: 0.35, size: 0.045, opacity: 0.75 });
      return s;
    },
    tick(s, tt) {
      const day = tt < 7, dawn = tt >= 7 && tt < 13;
      s.garrick.visible = day; s.kid.visible = day;
      s.sable.visible = dawn; walk(s.sable, tt, 7.3, 13, [[-1.2, 0.6], [1.6, 1.4], [4.6, 1.8], [6.4, 2.0]]);
      s.kay.visible = tt >= 13; s.mira.visible = tt >= 19.5;
      walk(s.mira, tt, 19.6, 22.2, [[-4.5, 1.6], [-2.2, 2.1], [-0.6, 2.4]]);
      if (tt > 22.2) s.mira.face = 1.6;
      s.kay.face = tt > 20.4 ? -1.4 : tt < 20 ? 0 : Math.PI;   // back to us, looking over the river at the ash
      s.sun.intensity = day ? 3.0 : dawn ? 1.2 : 1.6; s.sun.color.set(day ? '#ffc995' : dawn ? '#9fb8ff' : '#e0a088');
      if (tt >= 13) s.ash(tt);
      s.scum.forEach(([m, x0]) => { m.visible = tt >= 13; m.position.x = ((x0 + tt * 0.35 + 6) % 12) - 6; });
    },
    shots: [
      { a: 0, b: 7, cam: [[-6, 4.4, 9], [-2.6, 2.0, 5.6]], tgt: [[0, 0.6, 0], [0.2, 0.6, 0.2]], fov: 30, dof: 1.2, focus: 0.55, warm: 0.6, bg: '#e8b98f', exposure: 1.05 },
      { a: 7, b: 13, cam: [[-2.4, 0.7, 4.2], [-2.0, 0.8, 3.8]], tgt: [[2.4, 0.7, 1.2], [5.0, 0.7, 1.8]], fov: 34, dof: 1.6, focus: 0.5, cold: 0.5, bg: '#4a5878', exposure: 0.95, fadeIn: 0.8 },
      { a: 13, b: 20, cam: [[1.8, 2.1, 0.5], [1.4, 1.9, 1.0]], tgt: [[-0.4, 0.2, 4.8], [-0.5, 0.2, 5.0]], fov: 36, dof: 1.2, focus: 0.5, radial: 1, bg: '#8a8088', exposure: 1.0, fadeIn: 1.2, fog: ['#8a8088', 0.06] },
      { a: 20, b: 28, cam: [[2.6, 2.0, -0.8], [3.6, 3.2, -3.6]], tgt: [[-1.0, 0.6, 2.3], [-0.8, 0.6, 2.0]], fov: 32, dof: 1.0, focus: 0.58, warm: 0.3, bg: '#c49a86', exposure: 1.05 },
    ],
    slugs: [[1.2, 6.2, 'THORNWICK', 'THE SUMMER AFTER THE ALPHA'], [13.4, 18.6, 'SIX YEARS LATER', 'AGE 12']],
    subs: [
      [1.0, 7.1, 'After the Alpha, the village called me lucky. Father called me reckless.', 'c2_01'],
      [7.4, 13.4, 'Sable left before the first frost. All she left me was: come and find me.', 'c2_02'],
      [14.4, 19.4, 'Six years. The ash reached the river before I did.', 'c2_03'],
      [20.4, 24.0, 'Kay! Race you to the stone circle!', 'c2_04', 'Mira'],
    ],
    ledger: { a: 9.0, b: 12.8, title: 'LEDGER · NOTICE', lines: [[0.3, '[ENTRY 0412] Tutor departed.'], [1.6, 'Reason: unrecorded.']] },
    card: { a: 23.2, big: 'THORNWICK', small: 'AGE 12 · CHAPTER 2 · YOUTH', line: 'The ash has reached the river.' },
  };

  // Chapter 2 · Part 2: the north road to Greyhollow
  FILMS.c2p2 = {
    len: 27, amb: 'forest',
    build() {
      const s = {};
      const land = ground(14, 10, '#dfe6ee', '#ffffff');
      H.put(land, new THREE.PlaneGeometry(1.4, 10), new THREE.MeshStandardMaterial({ color: '#8f7a64', roughness: 1 }), [0, 0.01, 0.5], [-Math.PI / 2, 0, 0.1], false);
      const snowFir = [[-3, 2, 1.3], [-4.4, -0.6, 1.6], [-2.6, -2.6, 1.4], [3.0, 2.6, 1.4], [4.2, 0.2, 1.7], [2.8, -1.8, 1.3], [-5.6, 3.4, 1.2], [5.6, 3.6, 1.3], [-6, -3, 1.5], [6.2, -3.2, 1.6]];
      trees(land, snowFir, 'fir', '#3f5a52');
      snowFir.forEach(([x, z, sc]) => H.put(land, new THREE.ConeGeometry(0.34 * sc, 0.5 * sc, 12), '#f4f8fc', [x, 1.55 * sc, z]));
      s.fort = fort(land, 0, -3.9, 5.2);
      const mine = new THREE.Group(); mine.position.set(4.6, 0, -2.6); land.add(mine);
      H.box(mine, 1.6, 1.2, 1.0, '#6e7181', [0, 0.6, 0], 0.08); H.box(mine, 0.8, 0.8, 0.1, '#140f18', [0, 0.42, 0.51], 0.04);
      for (const sx of [-0.45, 0.45]) H.box(mine, 0.1, 0.9, 0.12, PAL.timber, [sx, 0.45, 0.56], 0.02);
      H.box(mine, 1.0, 0.1, 0.14, PAL.timber, [0, 0.9, 0.56], 0.02);
      s.mineLight = pointLight(mine, '#b06aff', 8, 4, [0, 0.5, 0.9]);
      s.garrick = actor(LOOK.garrick, 1.08, [0.2, 4.6], Math.PI);
      s.kay = actor(LOOK.kay12, 0.86, [-0.3, 4.9], Math.PI);
      s.sol1 = actor(LOOK.soldier, 1.0, [0.3, 5.8], Math.PI);
      s.sol2 = actor(LOOK.soldier, 1.0, [-0.3, 6.2], Math.PI);
      s.sun = sun({ pos: [-6, 8, 8], target: [0, 0, 0], color: '#c8d8f0', power: 2.2, size: 10, mapSize: 1024 });
      s.snow = motes(260, '#ffffff', { w: 16, d: 14, h: 7, fall: 0.6, size: 0.05, opacity: 0.9 });
      return s;
    },
    tick(s, tt) {
      const path = (o) => [[o[0], 4.6 + o[1]], [o[0] + 0.1, 1.6 + o[1]], [o[0], -1.2 + o[1]]];
      walk(s.garrick, tt, 0, 20, path([0.2, 0])); walk(s.kay, tt, 0, 20, path([-0.3, 0.3]));
      walk(s.sol1, tt, 0, 20, path([0.3, 1.2])); walk(s.sol2, tt, 0, 20, path([-0.3, 1.6]));
      s.mineLight.intensity = 6 + Math.sin(tt * 3) * 2;
      s.snow(tt);
    },
    shots: [
      { a: 0, b: 8, cam: [[7, 7, 12], [4, 5, 9]], tgt: [[0, 0.5, 2], [0, 0.6, 1.4]], fov: 30, dof: 1.0, focus: 0.55, cold: 0.6, bg: '#aebccc', exposure: 1.05, fog: ['#c8d2dc', 0.035] },
      { a: 8, b: 15, cam: [[2.3, 1.35, 0.2], [2.1, 1.35, -0.9]], tgt: [[0, 0.8, 3.4], [0, 0.8, 2.2]], fov: 36, dof: 1.8, focus: 0.5, radial: 1, cold: 0.5, bg: '#aebccc', exposure: 1.0, fog: ['#c8d2dc', 0.05] },
      { a: 15, b: 21, cam: [[1.9, 2.3, 3.6], [2.4, 3.2, 4.8]], tgt: [[0, 1.0, -2.8], [0, 0.9, -3.0]], fov: 32, dof: 0.8, focus: 0.5, cold: 0.4, bg: '#7e8ca0', exposure: 1.0, fog: ['#a8b4c4', 0.04] },
      { a: 21, b: 27, cam: [[-6, 5, 7], [-8, 7, 10]], tgt: [[0, 0.8, -2], [0, 0.8, -2]], fov: 30, dof: 0.9, focus: 0.56, cold: 0.5, bg: '#7e8ca0', exposure: 1.0, fog: ['#a8b4c4', 0.03] },
    ],
    slugs: [[1.2, 6.6, 'THE NORTH ROAD', 'THREE DAYS FROM THORNWICK']],
    subs: [
      [1.0, 6.4, 'First frost came early on the north road.', 'c2p2_01'],
      [8.4, 13.8, 'Eyes on the treeline, not the snow. Ash hides in white.', 'c2p2_02', 'Garrick'],
      [16.0, 21.2, 'Greyhollow. Father fought here once. He never talked about it.', 'c2p2_03'],
    ],
    ledger: { a: 16.4, b: 20.8, title: 'LEDGER · DIRECTIVE', lines: [[0.3, '[DIRECTIVE] Reach Greyhollow.'], [1.4, 'Status: complete.'], [2.6, 'Blight detected: mine shafts 1-4.']] },
    card: { a: 21.6, big: 'GREYHOLLOW', small: 'AGE 12 · CHAPTER 2 · PART 2', line: 'The north march fort and the blighted mines.' },
  };

  // Chapter 3 · The Ink & The Order: a grave in the snow, then Ostrel
  FILMS.c3 = {
    len: 29, amb: 'void',
    build() {
      const s = {};
      // the grave on the hill (left), the city (right, far)
      const hill = ground(8, 6, '#dfe6ee', '#ffffff');
      const cairn = new THREE.Group(); hill.add(cairn);
      for (let i = 0; i < 9; i++) H.put(cairn, new THREE.SphereGeometry(0.16 + (i % 3) * 0.03, 10, 8), PAL.stone[i % 3], [Math.cos(i) * 0.25, 0.08 + Math.floor(i / 4) * 0.16, Math.sin(i) * 0.2]);
      H.box(cairn, 0.05, 1.0, 0.05, PAL.timber, [0, 0.5, 0], 0.01);
      s.cape = H.put(cairn, new THREE.PlaneGeometry(0.35, 0.5, 6, 6), new THREE.MeshStandardMaterial({ color: '#7a2a2a', side: THREE.DoubleSide, roughness: 0.9 }), [0.18, 0.78, 0], null, false);
      s.capeBase = s.cape.geometry.attributes.position.array.slice();
      trees(hill, [[-2.6, -1.6, 1.4], [2.8, -1.8, 1.2], [-3.2, 1.2, 1.1]], 'fir', '#3f5a52');
      s.kay = actor(LOOK.kay15, 0.95, [-0.2, 0.9], Math.PI);
      s.elowen = actor(LOOK.elowen, 1.0, [-0.9, 1.1], Math.PI + 0.3);
      s.snow = motes(140, '#ffffff', { w: 10, d: 8, h: 6, fall: 0.4, size: 0.045 });
      // Ostrel, built 60 units east so the two places never share a frame
      const city = new THREE.Group(); city.position.set(60, 0, 0); root.add(city); s.city = city;
      const plaza = H.tile(city, { w: 16, d: 12, r: 0.8, grassCol: '#7c7f8e' });
      const rr = K.rng(21);
      for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, r = 4.2 + rr() * 2; spire(plaza, Math.cos(a) * r, Math.sin(a) * r * 0.7 - 1, 0.8 + rr() * 0.6, 2 + rr() * 3.5, ['#4a4552', '#5a5060', '#3e3a48'][i % 3], i % 4 ? '#2a2430' : '#7a1f28'); }
      s.mono = monolith(plaza, 0, -1.6, 3.2);
      const shop = house(plaza, -2.2, 2.0, 2, 1.6, 'Sable Books');
      if (shop.wins) shop.wins.forEach(m => m.emissiveIntensity = 1.6);
      s.sable = actor(LOOK.sable, 1.0, [62 - 60 - 4.2 + 60, 0], 0);
      s.sable.x = 60 - 2.2; s.sable.z = 2.9; s.sable.face = 0.4;
      s.kay2 = actor(LOOK.kay15, 0.95, [60 + 1.6, 5.2], Math.PI);
      s.city.add(pointLight(new THREE.Group(), '#000', 0, 1, [0, 0, 0]));
      s.sun = sun({ pos: [-6, 8, 6], target: [0, 0, 0], color: '#dfe6f4', power: 2.0, size: 8, mapSize: 1024 });
      s.citySun = sun({ pos: [60 + 8, 6, 8], target: [60, 0, 0], color: '#ff9a6a', power: 0, size: 12, mapSize: 1024 });
      return s;
    },
    tick(s, tt) {
      const p = s.cape.geometry.attributes.position, b = s.capeBase;
      for (let i = 0; i < p.count; i++) { const x = b[i * 3]; p.array[i * 3 + 2] = Math.sin(tt * 4 + x * 9) * 0.05 * (x + 0.18) * 4; }
      p.needsUpdate = true;
      const inCity = tt >= 9;
      s.kay.visible = s.elowen.visible = !inCity; s.sable.visible = s.kay2.visible = inCity;
      walk(s.kay2, tt, 14, 18.4, [[61.6, 5.2], [60.4, 4.0], [59.6, 3.4]]);
      if (tt > 18.4) s.kay2.face = -0.9;
      s.sun.intensity = inCity ? 0 : 2.0; s.citySun.intensity = inCity ? 2.4 : 0;
      s.mono.light.intensity = 8 + Math.sin(tt * 2.4) * 4; s.mono.fissure.emissiveIntensity = 2 + Math.sin(tt * 2.4);
      if (!inCity) s.snow(tt);
    },
    shots: [
      { a: 0, b: 9, cam: [[2.8, 1.3, 4.8], [2.0, 1.1, 3.8]], tgt: [[-0.3, 0.6, 0.4], [-0.2, 0.6, 0.3]], fov: 32, dof: 1.6, focus: 0.5, radial: 1, cold: 0.6, bg: '#b8c4d2', exposure: 1.0, fog: ['#c8d2dc', 0.06] },
      { a: 9, b: 14, cam: [[60 + 3.2, 2.4, 12], [60 + 2.4, 4.6, 13.5]], tgt: [[60, 0.5, 1.4], [60, 0.4, 1.4]], fov: 34, dof: 0.6, focus: 0.5, warm: 0.4, bg: '#5a3a48', exposure: 1.45, fadeIn: 1.0, fog: ['#3a2430', 0.03] },
      { a: 14, b: 21, cam: [[60 + 0.8, 1.2, 6.2], [60 + 0.2, 1.1, 5.4]], tgt: [[60 - 2.0, 0.8, 2.8], [60 - 2.2, 0.8, 2.8]], fov: 34, dof: 1.4, focus: 0.5, radial: 1, warm: 0.4, bg: '#5a3a48', exposure: 1.45, fog: ['#3a2430', 0.03] },
      { a: 21, b: 29, cam: [[60 + 1, 7, 10], [60 + 2, 9, 13]], tgt: [[60, 0.8, 0.6], [60, 0.6, 0.4]], fov: 32, dof: 0.8, focus: 0.55, warm: 0.3, bg: '#3e2a36', exposure: 1.5, fog: ['#3a2430', 0.025] },
    ],
    slugs: [[9.4, 13.8, 'THREE YEARS LATER', 'OSTREL · SEAT OF THE ORDER']],
    subs: [
      [0.6, 5.3, 'The Ledger gave my father one line. Held the line.', 'c3_01'],
      [5.35, 9.4, 'I gave him the rest of my life.', 'c3_02'],
      [9.6, 15.0, 'Ostrel. Where the Order keeps its ink, and its prisoners.', 'c3_03'],
      [15.0, 19.8, 'You\'ve grown, Kayden. And the red in your eyes grew with you.', 'c3_04', 'Sable'],
    ],
    ledger: { a: 2.0, b: 8.8, title: 'LEDGER · ENTRY CLOSED', lines: [[0.3, '[ENTRY] Garrick Break.'], [1.4, 'Cause: held the line.'], [2.8, 'Status: closed.']] },
    ledger2: { a: 19.8, b: 22.8, title: 'LEDGER · NOTICE', lines: [[0.3, 'Subject 2026-Δ-00 entered Ostrel.'], [1.5, 'Jurisdiction: Order of the Bind.']] },
    card: { a: 22.8, big: 'OSTREL', small: 'AGE 15 · CHAPTER 3 · THE INK & THE ORDER', line: 'Three years after Greyhollow.' },
  };

  // Chapter 4 · The Ash Roads
  FILMS.c4 = {
    len: 27, amb: 'forest',
    build() {
      const s = {};
      const land = ground(14, 10, '#8c8a88', '#a6a29e');
      H.put(land, new THREE.PlaneGeometry(1.6, 10), new THREE.MeshStandardMaterial({ color: '#6e6258', roughness: 1 }), [0, 0.01, 0], [-Math.PI / 2, 0, -0.15], false);
      trees(land, [[-3.6, -2.6, 1.4], [-4.8, 1.4, 1.6], [3.6, -3, 1.5], [4.6, 2.2, 1.4], [-5.8, -1, 1.2], [5.8, 0, 1.3]], 'fir', '#2a2628');
      s.pillar = monolith(land, 2.6, -1.4, 2.0, 0.32);
      for (let i = 0; i < 6; i++) H.put(land, K.roundedBox(0.3, 0.2, 0.24, 0.05, 3), '#17131f', [2.0 + Math.cos(i) * 0.9, 0.1, -0.6 + Math.sin(i * 1.7) * 0.6], [i, i * 0.6, 0]);
      s.smoke = H.puffs(land, 18);
      // a cart
      const cart = new THREE.Group(); land.add(cart); s.cart = cart;
      H.box(cart, 0.9, 0.35, 0.55, '#7a5238', [0, 0.38, 0], 0.03); H.box(cart, 0.8, 0.3, 0.5, '#cfc6b4', [0, 0.65, 0], 0.08);
      for (const [x, z] of [[-0.3, 0.3], [0.3, 0.3], [-0.3, -0.3], [0.3, -0.3]]) H.put(cart, new THREE.CylinderGeometry(0.16, 0.16, 0.05, 14), '#4a3626', [x, 0.16, z], [Math.PI / 2, 0, 0]);
      s.ref1 = actor(LOOK.refugee, 1.0, [0, 4], Math.PI); s.ref2 = actor(LOOK.refugee2, 0.95, [0, 4], Math.PI);
      s.kay = actor(LOOK.kay18, 0.98, [-0.4, 3.6], Math.PI); s.mira = actor(LOOK.miraAdult, 0.96, [0.4, 3.8], Math.PI);
      // the triage camp, far down the road
      const camp = new THREE.Group(); camp.position.set(0, 0, -40); root.add(camp); s.camp = camp;
      const cl = H.tile(camp, { w: 9, d: 7, r: 0.8, grassCol: '#8c8a88' });
      for (const [x, z] of [[-2, -1], [1.8, -1.4], [-0.4, -2.2]]) { H.put(cl, new THREE.ConeGeometry(0.9, 1.2, 4), '#d8cfb8', [x, 0.6, z], [0, 0.7, 0]); H.put(cl, new THREE.BoxGeometry(0.06, 0.06, 1.3), '#c8323c', [x, 0.9, z], [0, 0.7, 0]); }
      s.fire = brazier(cl, [0, 0, 0.6], 1.2);
      s.nadia = actor(LOOK.nadia, 1.0, [0.9, -40 + 0.9], -0.6);
      s.sun = sun({ pos: [-6, 8, 6], target: [0, 0, 0], color: '#d8c0a0', power: 1.8, size: 10, mapSize: 1024 });
      s.ash = motes(220, '#b8b0aa', { w: 16, d: 14, h: 6, fall: 0.3, size: 0.05, opacity: 0.8, drift: 0.05 });
      s.ash2 = motes(80, '#b8b0aa', { w: 10, d: 8, h: 5, fall: 0.3, size: 0.045, opacity: 0.7, cz: -40 });
      return s;
    },
    tick(s, tt) {
      const k = clamp(tt / 8);
      s.cart.position.set(lerp(-0.3, -0.2, k), 0, lerp(2.6, -3.6, k)); s.cart.rotation.y = -0.15;
      walk(s.ref1, tt, 0, 8, [[0.4, 3.6], [0.4, -2.6]]); walk(s.ref2, tt, 0, 8, [[-0.2, 4.4], [-0.1, -2.0]]);
      walk(s.kay, tt, 6, 15, [[-0.4, 4.2], [-0.3, 0.4]]); walk(s.mira, tt, 6, 15, [[0.3, 4.4], [0.4, 0.6]]);
      s.kay.visible = s.mira.visible = tt >= 6 && tt < 15;
      s.ref1.visible = s.ref2.visible = tt < 8.2;
      for (let n = 0; n < 18; n++) { const age = (tt * 0.22 + n / 18) % 1; s.smoke.set(n, [2.6 + Math.sin(n) * 0.2, 1.6, -1.4], age, { size: 0.28, rise: 2.4, drift: 0.8 }); }
      s.smoke.mesh.instanceMatrix.needsUpdate = true;
      s.pillar.light.intensity = 2 + Math.random() * 2 * (Math.random() < 0.2 ? 1 : 0.2);
      s.fire.f1.scale.y = 1 + Math.sin(tt * 9) * 0.12;
      s.ash(tt); s.ash2(tt);
    },
    shots: [
      { a: 0, b: 8, cam: [[-6, 4, 7], [-4.4, 2.6, 5]], tgt: [[1.4, 0.8, -1], [2.0, 1.0, -1.2]], fov: 32, dof: 1.0, focus: 0.55, bg: '#8a807a', exposure: 1.05, fog: ['#8a807a', 0.05] },
      { a: 8, b: 15, cam: [[-1.5, 1.9, -1.8], [-1.2, 1.8, -2.6]], tgt: [[0, 0.6, 2.6], [0, 0.6, 1.4]], fov: 36, dof: 1.8, focus: 0.5, radial: 1, bg: '#8a807a', exposure: 1.0, fog: ['#8a807a', 0.06] },
      { a: 15, b: 21, cam: [[3, 1.8, -40 + 5], [1.8, 1.4, -40 + 3.6]], tgt: [[0, 0.6, -40], [0.4, 0.7, -40 + 0.4]], fov: 32, dof: 1.2, focus: 0.52, warm: 0.5, bg: '#5a4a44', exposure: 1.0, fadeIn: 0.8, fog: ['#5a4a44', 0.05] },
      { a: 21, b: 27, cam: [[6, 5, 8], [8, 7, 11]], tgt: [[1, 0.8, -1], [1, 0.8, -1]], fov: 30, dof: 0.9, focus: 0.56, bg: '#7a706a', exposure: 1.0, fadeIn: 0.6, fog: ['#7a706a', 0.04] },
    ],
    slugs: [[1.2, 6.6, 'THE ASH ROADS', 'THE CONTINENTAL MARCH']],
    subs: [
      [1.0, 6.6, 'Every broken Pillar leaves a scar. This road is made of them.', 'c4_01'],
      [8.6, 12.4, 'They don\'t even look back anymore, Kay.', 'c4_02', 'Mira'],
      [12.6, 15.0, 'Then we look back for them.', 'c4_03', 'Kayden'],
      [15.6, 21.35, 'Another survivor from the bus. A healer named Nadia. Entry six.', 'c4_04'],
    ],
    ledger: { a: 3.6, b: 7.8, title: 'LEDGER · PILLAR 14', lines: [[0.3, 'Integrity: 0%.'], [1.3, 'Region un-writing: 3.2 km.'], [2.5, 'Replacement required.']] },
    card: { a: 21.4, big: 'THE ASH ROADS', small: 'AGE 18 · CHAPTER 4', line: 'Six years since Thornwick. The march is fraying.' },
  };

  // Chapter 5 · The Pruning: Thornwick under a torn crimson sky
  FILMS.c5 = {
    len: 27, amb: 'forest',
    build() {
      const s = {};
      const land = ground(14, 10, '#5a6a52', '#6a7a5e');
      house(land, -3.4, -2.6, 4, 3, 'Break house'); house(land, 1.2, -3.2, 3, 2, 'Cottage', -0.2); house(land, 4.6, -2.0, 2, 2, 'Cottage', 0.3);
      river(land, -7, 7, 1.4, 1.0, '#3a3a52');
      H.box(land, 1.2, 0.12, 1.5, PAL.timber, [0, 0.16, 1.4], 0.03);
      for (const sx of [-0.56, 0.56]) H.box(land, 0.06, 0.3, 1.5, PAL.timber, [sx, 0.32, 1.4], 0.02);
      trees(land, [[-5, 3.6, 1.6], [-3, 4.2, 1.7], [-1, 4.4, 1.5], [1.2, 4.2, 1.8], [3.2, 4.4, 1.6], [5.4, 3.8, 1.5]], 'fir', '#3a2830');
      s.wardens = [];
      for (let i = 0; i < 6; i++) { const a = actor(LOOK.warden, 1.0, [-3 + i * 1.2, 6.5], Math.PI, (c) => ({ held: 'iron' })); a.light = pointLight(root, '#ff8a3a', 0, 3, [0, 0.8, 0]); s.wardens.push(a); }
      s.mira = actor(LOOK.miraAdult, 1.0, [0.3, 1.2], 0, () => ({ held: 'iron' }));
      s.kay = actor(LOOK.kay21, 1.02, [-0.35, 1.3], 0, () => ({ held: 'iron' }));
      s.sun = sun({ pos: [6, 6, 8], target: [0, 0, 0], color: '#ff5a4a', power: 1.6, size: 10, mapSize: 1024 });
      s.embers = motes(160, '#ff7a3a', { w: 16, d: 12, h: 6, fall: -0.25, size: 0.04, glow: 2.2, add: true, opacity: 0.9 });
      return s;
    },
    tick(s, tt) {
      s.wardens.forEach((a, i) => { walk(a, tt, 0, 26, [[-3 + i * 1.2, 6.8], [-2.6 + i * 1.04, 3.0]]); a.face = Math.PI; a.light.position.set(a.x + 0.2, 0.9, a.z); a.light.intensity = 4 + Math.sin(tt * 11 + i) * 1.2; });
      s.embers(tt);
    },
    shots: [
      { a: 0, b: 7, cam: [[-5, 3.6, -1.0], [-3.8, 2.8, -0.4]], tgt: [[0.5, 0.6, 3.6], [0.5, 0.6, 3.9]], fov: 32, dof: 0.9, focus: 0.55, bg: '#5a1a22', exposure: 1.35, fadeIn: 1.0, fog: ['#3a1018', 0.04] },
      { a: 7, b: 13, cam: [[1.8, 0.7, 1.8], [1.2, 0.8, 2.4]], tgt: [[-0.4, 0.8, 5.6], [-0.4, 0.8, 4.6]], fov: 34, dof: 1.6, focus: 0.5, radial: 1, bg: '#3a1018', exposure: 1.3, fog: ['#3a1018', 0.05] },
      { a: 13, b: 20, cam: [[1.6, 1.2, -2.2], [1.2, 1.1, -1.6]], tgt: [[-0.1, 0.8, 1.6], [-0.1, 0.85, 1.8]], fov: 36, dof: 1.0, focus: 0.5, radial: 1, bg: '#5a1a22', exposure: 1.35, fog: ['#3a1018', 0.04] },
      { a: 20, b: 27, cam: [[6, 4, -6], [8, 6, -9]], tgt: [[0, 0.8, 2], [0, 0.8, 2]], fov: 30, dof: 0.8, focus: 0.56, bg: '#5a1a22', exposure: 1.1, fog: ['#3a1018', 0.03] },
    ],
    slugs: [[1.4, 6.6, 'THORNWICK', 'THE NIGHT THE SKY TORE']],
    subs: [
      [2.0, 6.6, 'We came home just as the sky tore open.', 'c5_01'],
      [7.4, 12.6, 'The Order came to cut my sister out of the world. Like a typo.', 'c5_02'],
      [13.6, 18.4, 'Hold the bridge first. Then we push them back to the Stone Circle.', 'c5_03', 'Mira'],
    ],
    ledger: { a: 0.6, b: 6.8, title: 'LEDGER · DIRECTIVE', lines: [[0.4, '[DIRECTIVE] The Pruning.'], [1.6, 'Reconcile anomalies: 1.'], [2.8, 'Mira Break: unindexed.'], [4.0, 'Action: remove.']] },
    card: { a: 20.6, big: 'THE PRUNING', small: 'AGE 21 · CHAPTER 5', line: 'Thornwick under ash-crimson skies.' },
  };

  // Chapter 6 · The Root Archive: back in the void of pages, now from the inside
  FILMS.c6 = {
    len: 27, amb: 'void',
    build() {
      const s = {};
      s.pages = pagesField(700, 9, 8);
      // a bridge of pages laid end to end
      const bridge = new THREE.Group(); root.add(bridge);
      const pm = new THREE.MeshStandardMaterial({ color: '#efe6d2', emissive: '#c8323c', emissiveIntensity: 0.12, roughness: 0.85, side: THREE.DoubleSide });
      for (let i = 0; i < 30; i++) H.put(bridge, new THREE.BoxGeometry(0.62, 0.03, 0.82), pm, [Math.sin(i * 0.4) * 0.05, -0.02, 6 - i * 0.84], [0, Math.sin(i) * 0.08, 0], false);
      s.big = H.put(root, new THREE.PlaneGeometry(2.4, 3.2), new THREE.MeshStandardMaterial({ map: pageTex('ENTRY 2026-Δ-00', 13, true), emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.7, side: THREE.DoubleSide }), [0, 2.0, -20], null, false);
      s.big.material.emissiveMap = s.big.material.map;
      s.bigLight = pointLight(root, '#ff4a50', 6, 10, [0, 2, -18.6]);
      pointLight(root, '#8fa6ff', 3, 60, [0, 6, 0]);
      s.kay = actor(LOOK.kay24, 1.02, [0, 4.6], Math.PI);
      s.sable = actor(LOOK.sable, 1.0, [0.6, 5.4], Math.PI);
      s.sun = sun({ pos: [4, 8, 10], target: [0, 0, 0], color: '#b8c8ff', power: 1.2, size: 10, mapSize: 1024 });
      return s;
    },
    tick(s, tt) {
      s.pages(tt);
      walk(s.kay, tt, 0, 20, [[0, 4.6], [0, -14]]); walk(s.sable, tt, 0, 20, [[0.6, 5.4], [0.55, -13.2]]);
      if (tt > 20) { s.kay.face = s.sable.face = Math.PI; }
      s.bigLight.intensity = 6 + Math.sin(tt * 2) * 2;
    },
    shots: [
      { a: 0, b: 8, cam: [[0, 1.4, 14], [0, 1.2, 8]], tgt: [[0, 1.2, 0], [0, 1.0, 2]], fov: 40, dof: 2.2, focus: 0.55, radial: 1, bg: '#05070c', exposure: 1.2, fadeIn: 1.4, fog: ['#05070c', 0.03] },
      { a: 8, b: 15, cam: [[1.0, 1.6, -9], [0.4, 1.8, -13]], tgt: [[0, 2.0, -20], [0, 2.0, -20]], fov: 34, dof: 1.2, focus: 0.45, radial: 1, bg: '#05070c', exposure: 1.2, fog: ['#05070c', 0.025] },
      { a: 15, b: 21, cam: [[1.4, 1.1, -11], [1.1, 1.1, -12.4]], tgt: [[0.2, 0.8, -14], [0.2, 0.8, -14.4]], fov: 36, dof: 1.8, focus: 0.5, radial: 1, bg: '#05070c', exposure: 1.2, fog: ['#05070c', 0.03] },
      { a: 21, b: 27, cam: [[0, 2.4, -4], [0, 3.6, 2]], tgt: [[0, 1.6, -18], [0, 1.6, -18]], fov: 34, dof: 1.0, focus: 0.5, radial: 1, bg: '#05070c', exposure: 1.2, fog: ['#05070c', 0.02] },
    ],
    subs: [
      [1.4, 5.4, 'I remember this dark.', 'c6_01'],
      [5.6, 9.8, 'Two lives ago, I stood here looking at a blank page.', 'c6_02'],
      [12.0, 15.0, 'It isn\'t blank anymore.', 'c6_03'],
      [15.6, 20.4, 'Read your first page, Kayden. Then we rewrite the Root Seals.', 'c6_04', 'Sable'],
    ],
    ledger: { a: 8.6, b: 14.6, title: 'LEDGER · RECORD REVIEW', lines: [[0.3, 'ENTRY 2026-Δ-00'], [1.4, 'Record review: 24 years.'], [2.6, 'Mostly blank: FALSE.'], [3.8, 'Pillar candidate: ready.']] },
    card: { a: 21.4, big: 'THE ROOT ARCHIVE', small: 'AGE 24 · CHAPTER 6 · UNWRITTEN', line: 'Inside the void of floating pages.' },
  };

  // Epilogue: Thornwick in the morning, and nothing in the corner of his eye
  FILMS.ep = {
    len: 26, amb: 'forest',
    build() {
      const s = {};
      const land = ground(12, 8, '#a8cc84', '#c2dc9a');
      house(land, -2.6, -2.2, 4, 3, 'Break house'); house(land, 3.4, -2.8, 3, 2, 'Cottage', -0.2);
      trees(land, [[5.0, -0.6, 1.4], [-5.2, 1.2, 1.3], [4.6, 2.2, 1.1], [-4.4, -3.2, 1.2]], 'round');
      river(land, -6, 6, 3.4, 0.9, '#6fa8c0');
      for (let i = 0; i < 9; i++) H.box(land, 0.08, 0.5, 0.08, PAL.timber, [-5 + i * 1.0, 0.25, 2.6], 0.02);
      H.box(land, 8.2, 0.06, 0.06, PAL.timber, [-1, 0.42, 2.6], 0.02);
      s.kay = actor(LOOK.kayFree, 1.02, [0.6, 2.0], Math.PI);
      s.mira = actor(LOOK.miraAdult, 0.98, [-2.2, -0.4], 0.6);
      s.elowen = actor(LOOK.elowen, 1.0, [-2.6, -0.6], 0.3);
      s.hesk = actor(LOOK.hesk, 1.0, [2.6, 0.2], -1.2);
      s.sun = sun({ pos: [-8, 8, 6], target: [0, 0, 0], color: '#fff0d6', power: 3.2, size: 9, mapSize: 1024 });
      s.petals = motes(70, '#ffd6e4', { w: 14, d: 10, h: 5, fall: 0.25, size: 0.04, opacity: 0.85, drift: 0.08 });
      return s;
    },
    tick(s, tt) {
      walk(s.mira, tt, 9.6, 12.2, [[-2.2, -0.4], [-0.6, 1.0], [0.0, 1.5]]);
      s.kay.face = tt > 11 ? -2.2 : Math.PI;
      s.petals(tt);
    },
    shots: [
      { a: 0, b: 9.6, cam: [[1.9, 1.0, -0.9], [1.75, 1.0, -0.65]], tgt: [[0.6, 0.95, 2.2], [0.6, 1.0, 2.3]], fov: 38, dof: 1.4, focus: 0.45, radial: 1, warm: 0.5, bg: '#f2d6b0', exposure: 1.05, fadeIn: 1.6 },
      { a: 9.6, b: 17.8, cam: [[-2.6, 1.2, 4.0], [-2.0, 1.2, 3.6]], tgt: [[0.2, 0.8, 1.4], [0.3, 0.8, 1.6]], fov: 34, dof: 1.4, focus: 0.5, radial: 1, warm: 0.5, bg: '#f2d6b0', exposure: 1.05 },
      { a: 17.8, b: 26, cam: [[-6, 4.4, 9], [-8, 6.5, 12]], tgt: [[0, 0.6, 0], [0, 0.6, 0]], fov: 30, dof: 0.9, focus: 0.56, warm: 0.6, bg: '#f2d6b0', exposure: 1.05 },
    ],
    subs: [
      [1.6, 5.8, 'No red text in the corner of my eye.', 'ep_01'],
      [6.0, 9.75, 'Just cold river air, and bread from the mill.', 'ep_02'],
      [9.8, 15.6, 'Kay! Stop staring at the sky. Breakfast is getting cold!', 'ep_03', 'Mira'],
      [15.7, 18.15, 'Coming. Right behind you.', 'ep_04', 'Kayden'],
    ],
    ledger: { a: 3.0, b: 5.6, title: 'LEDGER', glitch: true, lines: [[0.2, '[LEDGER] ...'], [1.0, 'Entry not found.']] },
    card: { a: 18.2, big: 'EPILOGUE', small: 'AGE 24 · UNWRITTEN', line: 'No System. Only the people who know your name.' },
  };

  F.has = (id) => !!FILMS[id];
  F.voiceIds = () => { const o = {}; Object.keys(FILMS).forEach(k => { o[k] = FILMS[k].subs.map(s => s[3]); }); return o; };

  // ---------------------------------------------------------------- play
  F.play = function (id, cb) {
    film = FILMS[id]; done = cb; t = 0; cues = {}; clk = 0;
    if (!film) { const d = done; done = null; if (d) d(); return; }
    if (AB.Audio) { AB.Audio.stopVoice(); if (AB.Audio.holdMusic) AB.Audio.holdMusic(true); AB.Audio.ambience(film.amb || 'void'); if (AB.Audio.preloadVoices) AB.Audio.preloadVoices(film.subs.map(s => s[3])); }
    if (init()) {
      clearSet();
      root = new THREE.Group(); scene.add(root); actors = []; lights = [];
      try { set = film.build(); lensSetup(); AB.Sprites.pixelize(THREE, root, 18); }
      catch (e) { console.warn('film build failed', e); set = null; }
    }
    F.show(F.ok && !!set);
  };
  function clearSet() {
    if (root) {
      scene.remove(root);
      root.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      root = null;
    }
    lights.forEach(l => { if (l.parent) l.parent.remove(l); });
    lights = []; actors = []; set = null; lensClear();
  }
  function finish() {
    const d = done; done = null; film = null;
    if (AB.Audio) { AB.Audio.stopVoice(); if (AB.Audio.holdMusic) AB.Audio.holdMusic(false); }
    F.show(false); if (F.ok) clearSet();
    if (d) d();
  }
  F.skip = function () { if (film) finish(); };
  // a tap moves to the next shot; Skip ends the whole film
  F.input = function () {
    if (!film) return;
    const nx = film.shots.map(sh => sh.a).filter(a => a > t + 0.05).sort((a, b) => a - b)[0];
    const end = film.card ? film.card.a : film.len;
    if (nx == null || nx >= film.len) { if (t < end - 0.05 && film.card) { jumpTo(end); } else finish(); return; }
    jumpTo(nx);
  };
  function jumpTo(tt) {
    if (AB.Audio) AB.Audio.stopVoice();
    t = tt; film.subs.forEach(sb => { if (sb[0] < tt - 0.01) cues['v' + sb[3]] = true; });
    if (film.card && tt > film.card.a + 0.01) cues.card = true;
  }
  F.active = () => !!film;
  F._dbg = () => ({ smoke: smoke.length, chim: chimneys.length, s0: smoke[0] && [smoke[0].sp.position.toArray(), smoke[0].sp.material.opacity, smoke[0].sp.visible, smoke[0].sp.parent && smoke[0].sp.parent.type], sway: sway.length, cam: camera && camera.position.toArray() });
  F._len = () => film ? film.len : 0;
  F._seek = function (tt) { t = tt; snapOk = false; cutT = -9; shotI = -1; cues = {}; film && film.subs.forEach(s => { if (s[0] < tt) cues['v' + s[3]] = true; }); };

  F.update = function (dt) {
    if (!film) return;
    t += dt;
    for (const s of film.subs) if (t >= s[0] && !cues['v' + s[3]]) { cues['v' + s[3]] = true; if (AB.Audio) AB.Audio.voice(s[3]); }
    if (film.card && t >= film.card.a && !cues.card) { cues.card = true; if (AB.Audio) AB.Audio.sfx('reveal'); }
    for (const L of [film.ledger, film.ledger2]) if (L && t >= L.a && !cues['l' + L.a]) { cues['l' + L.a] = true; if (AB.Audio) AB.Audio.sfx('glitch'); }
    if (F.ok && set) render(dt);
    if (t >= film.len) finish();
  };

  // ---------------------------------------------------------------- the lens and the air
  // Shared by every film so they all move and breathe the same way:
  //  * camera moves glide on an arc round what they look at (a crane or orbit, not a straight slide) and never
  //    quite stop, with a slow hand-held drift and a touch of roll;
  //  * each new shot opens with a short focus pull, and shots cross-dissolve instead of hard cutting;
  //  * light shafts stream from the sun, trees sway in the wind, clouds pass over the sun, out-of-focus dust
  //    drifts close to the lens and birds cross the sky in the open-air films;
  //  * the letterbox closes in at the start and out at the end like a curtain.
  const noise = (x) => Math.sin(x) * 0.5 + Math.sin(x * 2.31 + 1.3) * 0.3 + Math.sin(x * 4.77 + 2.1) * 0.2;
  function softDot() {
    return K.canvasTex(64, 64, (ctx) => { const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64); });
  }
  // dust and pollen hanging in the light right in front of the lens: big, soft and out of focus
  function makeAir(col) {
    const n = 34, mat = new THREE.MeshBasicMaterial({ map: softDot(), color: new THREE.Color(col), transparent: true, opacity: 0.22, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, n); m.frustumCulled = false; m.renderOrder = 20; scene.add(m);
    const rr = K.rng(11), ps = Array.from({ length: n }, () => ({ x: rr.range(-1, 1), y: rr.range(-0.6, 0.6), z: rr.range(0.25, 1), s: rr.range(0.5, 1.4), ph: rr.range(0, 6.3), sp: rr.range(0.3, 1) }));
    const v = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), mtx = new THREE.Matrix4();
    return {
      m, tick(tt) {
        const asp = camera.aspect, tf = Math.tan(camera.fov * Math.PI / 360);
        q.copy(camera.quaternion);
        ps.forEach((p, i) => {
          const dist = 0.9 + p.z * 5.5, hw = dist * tf * asp, hh = dist * tf;
          const x = ((p.x + tt * 0.012 * p.sp + noise(tt * 0.2 + p.ph) * 0.05 + 3) % 2) - 1, y = ((p.y + Math.sin(tt * 0.3 * p.sp + p.ph) * 0.08 + tt * 0.008 * p.sp + 3.6) % 1.2) - 0.6;
          v.set(x * hw * 1.1, y * hh * 2, -dist).applyQuaternion(camera.quaternion).add(camera.position);
          const near = 1 - p.z, size = (0.02 + near * near * 0.16) * p.s * (dist / 3);
          sc.setScalar(size * (0.85 + Math.sin(tt * 1.3 + p.ph) * 0.15)); mtx.compose(v, q, sc); m.setMatrixAt(i, mtx);
        });
        m.instanceMatrix.needsUpdate = true;
      },
    };
  }
  // a loose flock crossing the sky, re-launched at the start of every wide shot
  function makeBirds(col) {
    const n = 9, mat = new THREE.MeshBasicMaterial({ color: col || '#2a2630', side: THREE.DoubleSide, fog: false });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.06, -0.16, 0.02, 0, 0, 0, -0.04, 0, 0, 0.06, 0.16, 0.02, 0, 0, 0, -0.04], 3));
    const list = Array.from({ length: n }, (_, i) => { const g = new THREE.Mesh(geo, mat); g.visible = false; root.add(g); return { g, ox: (i % 3) * 0.5 + Math.random() * 0.3, oy: Math.floor(i / 3) * 0.25 + Math.random() * 0.2, oz: Math.random() * 0.6, ph: Math.random() * 6 }; });
    let o = null, d = null, t0 = 0;
    return {
      launch(tt, cam, tgt) {
        const fwd = new THREE.Vector3(tgt[0] - cam[0], 0, tgt[2] - cam[2]).normalize(), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
        const dist = Math.hypot(tgt[0] - cam[0], tgt[2] - cam[2]) + 5;
        o = new THREE.Vector3(cam[0], cam[1] + 2.6 + Math.random(), cam[2]).addScaledVector(fwd, dist).addScaledVector(right, -dist * 0.9);
        d = right.multiplyScalar(1.6).addScaledVector(fwd, 0.2); t0 = tt;
      },
      tick(tt) {
        list.forEach(b => {
          if (!o) { b.g.visible = false; return; }
          const lt = tt - t0; b.g.visible = lt < 14;
          b.g.position.copy(o).addScaledVector(d, lt).add(new THREE.Vector3(-b.ox, b.oy + Math.sin(lt * 1.2 + b.ph) * 0.08, b.oz));
          b.g.rotation.set(0, Math.atan2(d.x, d.z), 0); b.g.scale.set(1.4, 1 + Math.sin(tt * 11 + b.ph) * 0.9, 1.4);
        });
      },
    };
  }
  function lensSetup() {
    shotI = -1; cutT = -9; leakT = -9; snapOk = false;
    const id = Object.keys(FILMS).find(k => FILMS[k] === film);
    const look = { c2: ['#ffe2b8', 1], c2p2: ['#dfe9ff', 1], c3: ['#e8eeff', 0], c4: ['#ffd8b0', 1], c5: ['#ff9a6a', 0], c6: ['#ff8a96', 0], ep: ['#fff0c8', 1] }[id] || ['#ffe8c8', 0];
    air = makeAir(look[0]);
    // a thread of smoke from every chimney, curling off downwind
    const dot = softDot(); smoke = [];
    chimneys.forEach(([parent, x, z, w], ci) => {
      parent.updateMatrixWorld(true);
      const base = parent.localToWorld(new THREE.Vector3(x, w > 3.5 ? 1.75 : 1.45, z));
      for (let i = 0; i < 9; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: id === 'c5' ? '#3a2a2c' : '#b4aea8', transparent: true, opacity: 0, depthWrite: false })); root.add(sp); smoke.push({ sp, base, ph: i / 9, ci }); }
    }); birds = look[1] ? makeBirds(id === 'c4' ? '#1c1a1e' : '#2a2630') : null;
  }
  function lensClear() {
    if (air) { scene.remove(air.m); air.m.geometry.dispose(); air.m.material.map.dispose(); air.m.material.dispose(); air = null; }
    birds = null; sway.length = 0; chimneys.length = 0; smoke = [];
  }
  // camera at shot progress k: an arc round the subject when the subject holds still, a straight track when
  // the camera pans to follow something
  // a graded sky behind every set instead of a flat colour: deeper at the top, a lit haze at the horizon
  const skies = {};
  function skyTex(hex) {
    if (skies[hex]) return skies[hex];
    const c = new THREE.Color(hex), top = c.clone().multiplyScalar(0.5), hz = c.clone().lerp(new THREE.Color('#fff1dc'), 0.28);
    const tx = K.canvasTex(8, 256, (ctx) => { const g = ctx.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#' + top.getHexString()); g.addColorStop(0.55, '#' + c.getHexString()); g.addColorStop(0.78, '#' + hz.getHexString()); g.addColorStop(1, '#' + c.clone().multiplyScalar(0.8).getHexString()); ctx.fillStyle = g; ctx.fillRect(0, 0, 8, 256); });
    tx.colorSpace = THREE.SRGBColorSpace; skies[hex] = tx; return tx;
  }
  let _a = null, _b = null, _sp = null;
  function shotCam(sh, k) {
    if (!_a) { _a = new THREE.Vector3(); _b = new THREE.Vector3(); _sp = new THREE.Vector3(); }
    const t0 = sh.tgt[0], t1 = sh.tgt[1], tgt = lerp3(t0, t1, k);
    _a.set(sh.cam[0][0] - t0[0], sh.cam[0][1] - t0[1], sh.cam[0][2] - t0[2]); _b.set(sh.cam[1][0] - t1[0], sh.cam[1][1] - t1[1], sh.cam[1][2] - t1[2]);
    const tMove = Math.hypot(t1[0] - t0[0], t1[1] - t0[1], t1[2] - t0[2]);
    if (tMove > 0.3 * Math.min(_a.length(), _b.length())) return { pos: lerp3(sh.cam[0], sh.cam[1], k), tgt };
    const r0 = _a.length(), r1 = _b.length(), az0 = Math.atan2(_a.x, _a.z), az1 = Math.atan2(_b.x, _b.z);
    let da = az1 - az0; da = Math.atan2(Math.sin(da), Math.cos(da));
    const el0 = Math.asin(_a.y / r0), el1 = Math.asin(_b.y / r1), r = lerp(r0, r1, k), az = az0 + da * k, el = lerp(el0, el1, k);
    return { pos: [tgt[0] + Math.sin(az) * Math.cos(el) * r, tgt[1] + Math.sin(el) * r, tgt[2] + Math.cos(az) * Math.cos(el) * r], tgt };
  }
  function render(dt) {
    const R = S.R, u = fx.uniforms;
    const sh = film.shots.find(s => t >= s.a && t < s.b) || film.shots[film.shots.length - 1];
    // a new shot: keep the last frame of the old one to dissolve from, and launch the birds over wide shots
    if (sh !== film.shots[shotI]) {
      const first = shotI < 0; shotI = film.shots.indexOf(sh);
      if (!first && !sh.fadeIn && !sh.cut && cv.width) {
        if (!snap) snap = document.createElement('canvas');
        if (snap.width !== cv.width || snap.height !== cv.height) { snap.width = cv.width; snap.height = cv.height; }
        try { const sc = snap.getContext('2d'); sc.drawImage(cv, 0, 0); snapOk = true; cutT = t; } catch (e) { snapOk = false; }
      }
      if (!first && (sh.warm || 0) > 0.2) leakT = t;
      if (birds && sh.cam && Math.hypot(sh.cam[0][0] - sh.tgt[0][0], sh.cam[0][2] - sh.tgt[0][2]) > 4 && Math.random() < 0.85) birds.launch(t, sh.cam[0], sh.tgt[0]);
    }
    const x = clamp((t - sh.a) / (sh.b - sh.a)), k = x * 0.55 + ease(x) * 0.45;       // never fully at rest
    const asp = innerWidth / innerHeight, barT = asp > 1.2 ? Math.max(0, Math.min(0.12, (1 - asp / 2.39) / 2)) : 0.05;
    // the letterbox opens like a curtain at the start and closes at the very end
    u.bars.value = lerp(0.5, barT, seg(t, 0.1, 1.9)) + (0.5 - barT) * seg(t, film.len - 0.9, film.len);
    u.flash.value = 0; u.radial.value = sh.radial ? 1 : 0; u.focus.value = sh.focus || 0.5;
    // focus pull: every shot opens soft and racks into focus
    const dof = sh.dof == null ? 0.8 : sh.dof;
    u.amt.value = lerp(Math.max(dof * 2.6, 2.4), dof, seg(t, sh.a, sh.a + 1.1));
    u.warm.value = sh.warm || 0; u.cold.value = sh.cold || 0; u.tone.value = sh.tone == null ? 0.55 : sh.tone;
    u.leak.value = t - leakT < 1.4 ? (t - leakT) / 1.4 : 0;
    // dip from black at the start, at shots that ask for it, and out at the end
    let fade = 1 - clamp(t / 1.2);
    if (sh.fadeIn) fade = Math.max(fade, 1 - clamp((t - sh.a) / sh.fadeIn));
    const nx = film.shots.find(s => s.a > sh.a);
    if (nx && nx.fadeIn) fade = Math.max(fade, clamp((t - (sh.b - 0.5)) / 0.5));
    fade = Math.max(fade, clamp((t - (film.len - 1.2)) / 1.0));
    u.fade.value = fade;
    R.exposure = (sh.exposure || 1) * (1 + noise(t * 0.35) * 0.015); R.vignette = 0.6 + noise(t * 0.2 + 4) * 0.04; R.saturation = 1.08; R.contrast = 1.12; R.bloom = 0.8; R.grain = 0.05; R.ca = 0.014;
    scene.background = skyTex(sh.bg || '#05070c'); scene.environmentIntensity = 0.45;
    scene.fog = sh.fog ? new THREE.FogExp2(sh.fog[0], sh.fog[1]) : null;
    if (film.tick) film.tick(set, t, dt);
    // clouds drifting over the sun, and the trees moving in the same wind
    const cloud = 1 - Math.max(0, noise(t * 0.18 + 2)) * 0.22, wind = 0.6 + Math.max(0, noise(t * 0.25)) * 0.8;
    let sunL = null;
    lights.forEach(l => { if (!l.isDirectionalLight) return; sunL = sunL || l; const ud = l.userData; if (ud.set !== l.intensity) ud.base = l.intensity; l.intensity = ud.base * cloud; ud.set = l.intensity; });
    sway.forEach(w => { w.g.rotation.z = w.r0 + (Math.sin(t * 0.9 + w.ph) * 0.022 + Math.sin(t * 2.3 + w.ph * 1.7) * 0.006) * wind * w.k; w.g.rotation.x = w.x0 + Math.sin(t * 0.7 + w.ph * 0.6) * 0.012 * wind * w.k; });
    // the camera: arc or track, a breathing hand-held drift, a hint of roll
    const c = shotCam(sh, k), dist = Math.hypot(c.pos[0] - c.tgt[0], c.pos[1] - c.tgt[1], c.pos[2] - c.tgt[2]), hh = 0.006 * dist + 0.01;
    const pos = [c.pos[0] + noise(t * 0.53) * hh, c.pos[1] + noise(t * 0.61 + 7) * hh * 0.7, c.pos[2] + noise(t * 0.47 + 3) * hh];
    const tgt = [c.tgt[0] + noise(t * 0.41 + 5) * hh * 0.5, c.tgt[1] + noise(t * 0.37 + 9) * hh * 0.4, c.tgt[2]];
    K.look(camera, pos, tgt, (sh.fov || 30) - x * 0.8, (sh.roll || 0) + noise(t * 0.29 + 11) * 0.006);
    camera.updateMatrixWorld();
    // light shafts from wherever the sun sits on screen (fading out as it leaves the frame or goes behind us)
    if (sunL) {
      _sp.copy(sunL.position).sub(sunL.target.position).normalize().multiplyScalar(60).add(camera.position).project(camera);
      const sx = _sp.x * 0.5 + 0.5, sy = _sp.y * 0.5 + 0.5, behind = _sp.z > 1, off = Math.max(0, Math.hypot(sx - 0.5, sy - 0.5) - 0.55);
      u.sunP.value.set(clamp(sx, -0.6, 1.6), clamp(sy, -0.6, 1.6));
      const sc = sunL.color; u.shaftCol.value.set(0.6 + sc.r * 0.5, 0.55 + sc.g * 0.45, 0.45 + sc.b * 0.4);
      u.shafts.value = behind ? 0 : (sh.shafts == null ? 1 : sh.shafts) * Math.max(0, 1 - off * 1.4) * cloud * Math.min(1.2, sunL.intensity / 2.2);
    } else u.shafts.value = 0;
    syncActors(dt);
    if (air) air.tick(t);
    smoke.forEach(p => { const k = (t * 0.16 + p.ph + p.ci * 0.37) % 1; p.sp.position.set(p.base.x + k * 0.9 * wind + Math.sin(k * 6 + p.ci) * 0.08, p.base.y + k * 1.1, p.base.z - k * 0.2); p.sp.scale.setScalar(0.16 + k * 0.5); p.sp.material.opacity = Math.sin(k * Math.PI) * 0.5; });
    if (birds) birds.tick(t);
    S.seek(0, 1);
  }

  // ---------------------------------------------------------------- the type on top (same as the opening)
  let dispFont = null, textFont = null;
  function display() { if (!dispFont) { try { dispFont = getComputedStyle(document.documentElement).getPropertyValue('--display').trim(); } catch (e) {} dispFont = dispFont || 'Almendra, Georgia, serif'; } return dispFont; }
  function textF() { if (!textFont) { try { textFont = getComputedStyle(document.documentElement).getPropertyValue('--text').trim(); } catch (e) {} textFont = textFont || 'Georgia, serif'; } return textFont; }
  function barH(w, h) { const asp = w / h; return (asp > 1.2 ? Math.max(0, Math.min(0.12, (1 - asp / 2.39) / 2)) : 0.05) * h; }
  const fadeIn = (x, a, b) => clamp((x - a) / (b - a));
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function spaced(ctx, s, x, y, sp) {
    let tw = 0; for (const ch of s) tw += ctx.measureText(ch).width + sp; tw -= sp;
    let cx = x - tw / 2; const al = ctx.textAlign; ctx.textAlign = 'left';
    for (const ch of s) { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + sp; }
    ctx.textAlign = al;
  }
  function plate(ctx, x, y, w, h) {
    ctx.save(); ctx.fillStyle = 'rgba(12,9,14,0.82)'; rr(ctx, x, y, w, h, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(224,177,90,0.55)'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
  }
  function wrapLines(ctx, s, mw) {
    const words = s.split(' '), out = []; let line = '';
    for (const wd of words) { const tst = line ? line + ' ' + wd : wd; if (ctx.measureText(tst).width > mw && line) { out.push(line); line = wd; } else line = tst; }
    if (line) out.push(line); return out;
  }
  // subtitles: narration in cream, a spoken line with the speaker's name in gold above it
  function filmSub(ctx, w, h, s, al, who) {
    const bh = barH(w, h), fs = Math.round(Math.max(17, Math.min(27, w / 44)));
    ctx.save(); ctx.globalAlpha = Math.max(0, al);
    ctx.font = `700 ${fs}px ${textF()}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lines = wrapLines(ctx, s, Math.min(w - 60, fs * 34)), lh = fs * 1.3;
    const inBar = bh > fs * 2.2 && lines.length === 1 && !who;
    const y = inBar ? h - bh / 2 : h - Math.max(60, h * 0.1) - (lines.length - 1) * lh;
    const tw = Math.max(...lines.map(l => ctx.measureText(l).width));
    if (!inBar) plate(ctx, w / 2 - tw / 2 - 18, y - fs * 0.95 - (who ? fs * 0.9 : 0), tw + 36, fs * 1.9 + (lines.length - 1) * lh + (who ? fs * 0.9 : 0));
    if (who) { ctx.fillStyle = '#e0b15a'; ctx.font = `700 ${Math.round(fs * 0.55)}px Almendra, Georgia, serif`; spaced(ctx, who.toUpperCase(), w / 2, y - fs * 0.78, 2); ctx.font = `700 ${fs}px ${textF()}`; }
    ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 1;
    ctx.fillStyle = who === 'Kayden' ? '#fffaf0' : who ? '#fff1dc' : '#fffaf0';
    lines.forEach((l, i) => ctx.fillText(l, w / 2, y + i * lh + (who ? fs * 0.12 : 0), w - 40));
    ctx.restore();
  }
  function slug(ctx, w, h, a, b, l1, l2) {
    const sa = Math.min(fadeIn(t, a, a + 0.8), 1 - fadeIn(t, b - 1, b));
    if (sa <= 0) return;
    const bh = barH(w, h);
    ctx.save(); ctx.globalAlpha = sa; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#e8e1d3';
    const fs = Math.max(11, Math.min(14, w / 90)), x = Math.max(20, w * 0.05), y = bh + Math.max(34, h * 0.07);
    ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 6;
    ctx.font = `600 ${fs}px Almendra, Georgia, serif`; ctx.fillText(l1, x, y);
    ctx.fillStyle = '#c9c2b4'; ctx.fillText(l2, x, y + fs * 1.6);
    ctx.fillStyle = '#c8323c'; ctx.fillRect(x, y + fs * 2.4, 34, 2);
    ctx.restore();
  }
  function ledgerWin(ctx, w, h, L) {
    if (!L || t < L.a || t > L.b + 1) return;
    const lt = t - L.a, wide = w / h > 1.15, bh = barH(w, h), fs = Math.round(Math.max(14, Math.min(19, w / 64))), lh = fs * 1.75;
    const pw = Math.min(w - 32, fs * 18), x = wide ? Math.max(20, w * 0.055) : w / 2 - pw / 2, y0 = wide ? h * 0.3 : bh + 16;
    const shown = L.lines.filter(l => lt >= l[0]).length; if (!shown) return;
    ctx.save(); ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = Math.min(fadeIn(lt, 0, 0.3), 1 - fadeIn(t, L.b, L.b + 0.8));
    ctx.fillStyle = 'rgba(10,6,10,0.86)'; rr(ctx, x, y0, pw, lh * (shown + 1.4), 6); ctx.fill();
    ctx.strokeStyle = 'rgba(255,77,87,0.8)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#c8323c'; ctx.fillRect(x, y0, pw, lh * 0.9);
    ctx.fillStyle = '#fff2ea'; ctx.font = `700 ${Math.round(fs * 0.8)}px Almendra, Georgia, serif`; ctx.textAlign = 'left';
    ctx.fillText(L.title, x + 12, y0 + lh * 0.62);
    let y = y0 + lh * 1.75;
    for (const [at, s] of L.lines) {
      if (lt < at) continue;
      const n = Math.min(s.length, Math.floor((lt - at) * 28)), gl = (L.glitch && Math.random() < 0.25) || Math.random() < 0.04;
      ctx.font = `700 ${fs}px Almendra, Georgia, serif`; ctx.shadowColor = 'rgba(255,60,70,0.6)'; ctx.shadowBlur = 8;
      ctx.fillStyle = s[0] === '[' || gl ? '#ff6b73' : '#fff4ec';
      ctx.fillText(s.slice(0, n) + (n < s.length ? '█' : ''), x + 14 + (gl ? (Math.random() - 0.5) * 6 : 0), y, pw - 24);
      y += lh;
    }
    ctx.restore();
  }
  // the chapter card: the same reveal as THORNWICK at the end of the opening
  function card(ctx, w, h, C) {
    if (!C || t < C.a) return;
    const lt = t - C.a, al = Math.min(fadeIn(lt, 0.2, 1.4), 1 - fadeIn(t, film.len - 1.4, film.len - 0.4));
    if (al <= 0) return;
    ctx.save(); ctx.globalAlpha = al; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const big = Math.max(36, Math.min(96, w / (C.big.length > 10 ? 13 : 10))), y = h * 0.3;
    const sh = ctx.createRadialGradient(w / 2, y, 0, w / 2, y, Math.max(w * 0.42, big * 4));
    sh.addColorStop(0, 'rgba(20,14,8,0.55)'); sh.addColorStop(1, 'rgba(20,14,8,0)');
    ctx.save(); ctx.translate(w / 2, y); ctx.scale(1, 0.45); ctx.translate(-w / 2, -y); ctx.fillStyle = sh; ctx.fillRect(0, y - w, w, w * 2); ctx.restore();
    ctx.shadowColor = 'rgba(40,20,10,0.7)'; ctx.shadowBlur = 24;
    ctx.fillStyle = '#fff4dc'; ctx.font = `800 ${big}px ${display()}`;
    spaced(ctx, C.big, w / 2, y, big * 0.08 * (1 + (1 - fadeIn(lt, 0.2, 3)) * 0.6));
    ctx.fillStyle = '#e0b15a'; ctx.fillRect(w / 2 - big * 2 * fadeIn(lt, 0.5, 1.4), y + big * 0.22, big * 4 * fadeIn(lt, 0.5, 1.4), 2);
    ctx.fillStyle = '#ffe7b8'; ctx.font = `700 ${Math.max(11, Math.min(14, w / 80))}px Almendra, Georgia, serif`;
    spaced(ctx, C.small, w / 2, y + big * 0.55, 3);
    ctx.fillStyle = '#fff8ec'; ctx.font = `700 ${Math.round(Math.max(18, Math.min(28, w / 40)))}px ${textF()}`;
    ctx.fillText(C.line, w / 2, y + big * 0.55 + 34, w - 40);
    ctx.restore();
  }

  F.draw = function (ctx, w, h) {
    ctx.clearRect(0, 0, w, h);
    if (!film) return;
    if (!F.ok || !set) {
      // no WebGL: the same film as type over black, still voiced
      ctx.fillStyle = '#05070c'; ctx.fillRect(0, 0, w, h);
      const bh = barH(w, h); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, bh); ctx.fillRect(0, h - bh, w, bh);
    }
    // cross-dissolve: the last frame of the previous shot fades out over the new one
    if (F.ok && set && snapOk && t - cutT < 0.9 && t >= cutT) { ctx.save(); ctx.globalAlpha = 1 - ease(clamp((t - cutT) / 0.9)); ctx.drawImage(snap, 0, 0, w, h); ctx.restore(); }
    (film.slugs || []).forEach(s => slug(ctx, w, h, s[0], s[1], s[2], s[3]));
    ledgerWin(ctx, w, h, film.ledger); ledgerWin(ctx, w, h, film.ledger2);
    for (const s of film.subs) if (t >= s[0] && t <= s[1]) filmSub(ctx, w, h, s[2], Math.min(1, (t - s[0]) * 2, (s[1] - t) * 2), s[4]);
    card(ctx, w, h, film.card);
    if (!F.ok || !set) { const f = Math.max(1 - clamp(t / 1.2), clamp((t - (film.len - 1.2)) / 1.0)); if (f > 0) { ctx.fillStyle = `rgba(0,0,0,${f})`; ctx.fillRect(0, 0, w, h); } }
  };

  // the old Chapter 2 hook in game.js now plays the Chapter 2 film
  AB.Cutscene2 = { start: (cb) => F.play('c2', cb), input: () => F.input(), skip: () => F.skip(), update: (dt) => F.update(dt), draw: (c, w, h) => F.draw(c, w, h) };
})();
