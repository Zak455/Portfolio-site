// Aetherbound: elements beyond water. Kayden absorbs an element from a raw source in the world
// (an attunement minigame), switches with X, and each chapter's boss wears an Ash ward that only
// its element can break. Water stays the default bolt.
(function () {
  const T = AB.TILE, W = AB.World, L = AB.Ledger, E = AB.Ent, AU = AB.Audio, U = AB.UI;

  const EL = {
    water:     { name: 'Water',     col: '#7cc6ff', glow: '#5ab4ff', core: '#e6f6ff', bolt: 'Water Bolt' },
    fire:      { name: 'Fire',      col: '#ff8a3a', glow: '#ff5a1a', core: '#fff1c8', bolt: 'Ember Bolt', source: 'Ember Hearth', perk: 'Ember Bolts set foes burning.' },
    lightning: { name: 'Lightning', col: '#ffe066', glow: '#f5c830', core: '#ffffff', bolt: 'Storm Bolt', source: 'Storm Rod', perk: 'Storm Bolts jump to a second foe.' },
    earth:     { name: 'Earth',     col: '#d09a5a', glow: '#a8743a', core: '#f6e2bc', bolt: 'Stone Bolt', source: 'Stone Shrine', perk: 'Stone Bolts are slow, heavy and knock foes back.' },
    wind:      { name: 'Wind',      col: '#8ff0cc', glow: '#5fd8b0', core: '#f0fff8', bolt: 'Gale Bolt', source: 'Gale Stone', perk: 'Gale Bolts fly fast and pierce up to three foes.' },
  };
  const ORDER = ['water', 'fire', 'lightning', 'earth', 'wind'];
  // where each element can be absorbed, and what a save at that chapter must already hold
  const SRC = { '2p2': 'fire', '3': 'lightning', '4': 'earth', '5': 'wind' };
  const PRIOR = { '3': ['fire'], '4': ['fire', 'lightning'], '5': ['fire', 'lightning', 'earth'], '6': ['fire', 'lightning', 'earth', 'wind'] };
  // the Ash ward on each boss: the elements that break it, in order
  const WARD = { stag: ['fire'], mara1: ['lightning'], lind: ['earth'], mara2: ['wind'], archmonolith: ['fire', 'lightning', 'earth', 'wind'] };
  const WARD_HITS = 3;

  const X = { EL, ORDER };
  AB.Elements = X;

  const S = () => L.S;
  function owned() { const s = S(); if (!s.elements) s.elements = { water: true }; s.elements.water = true; return s.elements; }
  X.cur = function () { const s = S(), o = owned(); if (!s.element || !o[s.element]) s.element = 'water'; return s.element; };
  X.col = el => (EL[el] || EL.water);
  X.has = el => !!owned()[el];

  // ---------------------------------------------------------------- the source in the world
  let src = null, src3 = null;
  function chId() { try { return AB.Chapters ? AB.Chapters.currentId() : '1'; } catch (e) { return '1'; } }
  function ensurePrior(id) { const o = owned(); (PRIOR[id] || []).forEach(e => { o[e] = true; }); }
  function freeSpot(cx, cy) {
    for (let r = 7; r <= 13; r += 1) {
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * Math.PI * 2 + r * 0.7, x = cx + Math.cos(a) * r * T, y = cy + Math.sin(a) * r * T;
        if (x < 2 * T || y < 2 * T || (W.W && x > (W.W - 2) * T) || (W.H && y > (W.H - 2) * T)) continue;
        const wet = (qx, qy) => (W.inWater && W.inWater(qx, qy)) || (W.tileAt && W.tileAt(Math.floor(qx / T), Math.floor(qy / T)) === 2);
        if (W.solidAt(x, y, 18) || [[0, 0], [28, 0], [-28, 0], [0, 28], [0, -28]].some(([dx, dy]) => wet(x + dx, y + dy))) continue;
        if (W.props.some(p => Math.hypot(p.x - x, p.y - y) < 48)) continue;
        if (W.buildings && W.buildings.some(b => x > b.x - 24 && x < b.x + b.w + 24 && y > b.y - 96 && y < b.y + b.h + 40)) continue;
        return { x, y };
      }
    }
    return { x: cx + 3 * T, y: cy + 2 * T };
  }
  function place() {
    src = null; src3 = null; X._hud = false;
    const id = chId(); ensurePrior(id);
    const el = SRC[id]; if (!el || S().flags.epilogue) return;
    const h = W.HOME || { x: 20 * T, y: 20 * T }, sp = freeSpot(h.x, h.y);
    src = { el, x: sp.x, y: sp.y }; X._hud = false;
    W.props.push({ type: 'esource', el, x: sp.x, y: sp.y });
    if (W.colliders) W.colliders.push({ type: 'circle', x: sp.x, y: sp.y, r: 10 });
    if (W.rebucket) W.rebucket();
  }
  const loadZone = W.loadZone;
  W.loadZone = function () { const r = loadZone.apply(this, arguments); try { place(); } catch (e) { console.warn('element source', e); } return r; };

  X.source = () => src;
  X.near = function (p) { return src && !X.has(src.el) && Math.hypot(src.x - p.x, src.y - p.y) < 58 ? src : null; };
  X.promptFor = s => `Absorb ${EL[s.el].name.toLowerCase()} from the ${EL[s.el].source}`;

  // 3D model of the source, built by render3d's prop pass
  X.prop = function (land, p, wx, wz) {
    if (p.type !== 'esource') return false;
    const THREE = window.THREE, g = new THREE.Group(); g.position.set(wx(p.x), 0, wz(p.y)); land.add(g);
    const c = EL[p.el], mat = (col, em, ei) => new THREE.MeshStandardMaterial({ color: col, emissive: em || '#000', emissiveIntensity: ei || 0, roughness: 0.7 });
    const put = (geo, m, pos, rot) => { const o = new THREE.Mesh(geo, m); o.position.set(pos[0], pos[1], pos[2]); if (rot) o.rotation.set(rot[0], rot[1], rot[2]); o.castShadow = true; g.add(o); return o; };
    const glow = mat(c.col, c.glow, 2.6), parts = { spin: [], bob: [], glowM: [glow] };
    const stone = mat('#7a7480'), dark = mat('#4a4450');
    if (p.el === 'fire') {
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; put(new THREE.DodecahedronGeometry(0.075), stone, [Math.cos(a) * 0.22, 0.05, Math.sin(a) * 0.22], [i, i * 2, 0]); }
      const f1 = put(new THREE.ConeGeometry(0.13, 0.42, 7), glow, [0, 0.24, 0]);
      const f2 = put(new THREE.ConeGeometry(0.08, 0.3, 6), mat('#fff1c8', '#ffd890', 3), [0.03, 0.2, 0.02]);
      parts.flames = [f1, f2];
    } else if (p.el === 'lightning') {
      put(new THREE.CylinderGeometry(0.16, 0.2, 0.12, 8), dark, [0, 0.06, 0]);
      put(new THREE.CylinderGeometry(0.025, 0.035, 1.3, 6), mat('#5a5e6a', '#000', 0), [0, 0.71, 0]);
      for (const y of [0.5, 0.85]) put(new THREE.TorusGeometry(0.06, 0.012, 6, 12), mat('#b08a3a'), [0, y, 0], [Math.PI / 2, 0, 0]);
      parts.bob.push(put(new THREE.IcosahedronGeometry(0.09, 0), glow, [0, 1.42, 0]));
      parts.arcs = [0, 1, 2].map(i => put(new THREE.BoxGeometry(0.012, 0.22, 0.012), glow, [0, 1.3, 0], [0, 0, i]));
    } else if (p.el === 'earth') {
      put(new THREE.BoxGeometry(0.62, 0.12, 0.5), stone, [0, 0.06, 0]);
      put(new THREE.BoxGeometry(0.44, 0.5, 0.16), mat('#8a8070'), [0, 0.37, -0.08]);
      put(new THREE.BoxGeometry(0.52, 0.08, 0.22), dark, [0, 0.66, -0.08]);
      put(new THREE.PlaneGeometry(0.2, 0.26), glow, [0, 0.38, 0.005]);
      parts.bob = [0, 1, 2].map(i => put(new THREE.DodecahedronGeometry(0.05), mat('#c8a070', c.glow, 0.8), [Math.cos(i * 2.1) * 0.32, 0.5, Math.sin(i * 2.1) * 0.3 + 0.1]));
    } else {
      put(new THREE.CylinderGeometry(0.12, 0.2, 1.1, 6), mat('#8c929c'), [0, 0.55, 0], [0, 0, 0.06]);
      put(new THREE.PlaneGeometry(0.12, 0.3), glow, [0.02, 0.62, 0.15]);
      parts.spin = [0.5, 0.8].map((y, i) => put(new THREE.TorusGeometry(0.34 - i * 0.08, 0.015, 6, 24), glow, [0, y, 0], [Math.PI / 2 + 0.2, 0, 0]));
    }
    const light = new THREE.PointLight(c.glow, 3, 3.2, 2); light.position.set(0, 0.7, 0); g.add(light);
    src3 = { g, parts, light, el: p.el };
    return true;
  };
  X.tick3d = function (t) {
    if (!src3) return;
    const P = src3.parts, done = X.has(src3.el), k = done ? 0.25 : 1;
    src3.light.intensity = (2.6 + Math.sin(t * 5) * 0.6 + (Math.random() < 0.05 ? 1.5 : 0)) * k;
    P.glowM.forEach(m => { m.emissiveIntensity = (2.2 + Math.sin(t * 4) * 0.6) * k; });
    if (P.flames) P.flames.forEach((f, i) => { f.scale.set(1, 1 + Math.sin(t * 11 + i * 2) * 0.18 * k, 1); f.visible = !done || i === 0; });
    P.bob.forEach((b, i) => { b.position.y += (0.5 + (src3.el === 'lightning' ? 0.92 : 0) + Math.sin(t * 2 + i * 2) * 0.05 - b.position.y) * 0.2; b.rotation.y = t * (1 + i * 0.3); });
    P.spin.forEach((s, i) => { s.rotation.z = t * (i ? -2.2 : 1.6) * k; });
    if (P.arcs) P.arcs.forEach((a, i) => { a.visible = !done && Math.random() < 0.45; a.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3); a.position.set(Math.sin(t * 9 + i) * 0.06, 1.3 + Math.cos(t * 7 + i) * 0.06, Math.cos(t * 8 + i) * 0.06); });
  };

  // ---------------------------------------------------------------- attunement minigame
  // A spark circles the ring. Strike while it crosses the lit arc: three clean strikes and the
  // element is yours, three misses and the source throws you off.
  let mg = null, ov = null, cv = null;
  function ensureDom() {
    if (ov) return;
    const st = document.createElement('style');
    st.textContent = `#absorb{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:radial-gradient(circle,rgba(10,8,14,.55),rgba(10,8,14,.82));cursor:pointer}
#absorb[hidden]{display:none}#absorb canvas{width:min(86vw,380px);height:min(86vw,380px)}
#absorb p{position:absolute;bottom:max(7vh,28px);left:0;right:0;text-align:center;margin:0;font:700 15px/1.4 Lora,Georgia,serif;color:#efe6d4;text-shadow:0 2px 6px #000}`;
    document.head.appendChild(st);
    ov = document.createElement('div'); ov.id = 'absorb'; ov.hidden = true;
    cv = document.createElement('canvas'); cv.width = 760; cv.height = 760; ov.appendChild(cv);
    const tip = document.createElement('p'); tip.id = 'absorbTip'; ov.appendChild(tip);
    document.body.appendChild(ov);
    ov.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); strike(); });
  }
  X.open = function (s) {
    ensureDom();
    mg = { el: s.el, a: Math.random() * 6.28, sp: 2.6, dir: 1, tgt: 0, w: 0.46, hits: 0, miss: 0, flash: 0, flashCol: '#fff', done: 0, result: null, t: 0 };
    newTarget();
    ov.hidden = false;
    document.getElementById('absorbTip').textContent = (AB.Input && AB.Input.touch) ? 'Tap when the spark crosses the light.' : 'Press E, Space or click when the spark crosses the light.';
    AU.sfx('open');
  };
  function newTarget() { mg.tgt = mg.a + mg.dir * (1.6 + Math.random() * 2.6); }
  function angDiff(a, b) { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return Math.abs(d); }
  function strike() {
    if (!mg || mg.result) return;
    if (angDiff(mg.a, mg.tgt) < mg.w) {
      mg.hits++; mg.flash = 1; mg.flashCol = EL[mg.el].core; AU.sfx('skill');
      mg.sp += 0.75; mg.dir *= -1; mg.w = Math.max(0.24, mg.w - 0.08); newTarget();
      if (mg.hits >= 3) { mg.result = 'win'; mg.done = 1.6; AU.sfx('level'); }
    } else {
      mg.miss++; mg.flash = 1; mg.flashCol = '#ff3b45'; AU.sfx('glitch');
      if (mg.miss >= 3) { mg.result = 'lose'; mg.done = 1.4; }
    }
  }
  function finish() {
    const r = mg.result, el = mg.el; mg = null; ov.hidden = true;
    const G = AB.Game, p = G.player;
    if (r === 'win') {
      owned()[el] = true; S().element = el; L.save();
      const c = EL[el];
      E.ring(p.x, p.y, c.col, 90, 0.7, 3); E.burst(p.x, p.y - 14, c.col, 26, 120, 0.6); E.flash(p.x, p.y - 14, c.core, 60, 0.35); G.shake = Math.max(G.shake || 0, 4);
      U.banner(`${c.name.toUpperCase()} ABSORBED`, `${c.perk} Press X to switch elements.`, 4200);
      U.log(`Element absorbed: ${c.name}. ${c.bolt} ready. [X] switches.`, 'title');
      if (AB.R3 && AB.R3.card) try { AB.R3.card(c.name + ' absorbed', 'skill'); } catch (e) {}
      setHud();
    } else if (r === 'lose') {
      U.log(`The ${EL[el].source} threw you off. Steady yourself and try again.`, 'warn');
      E.float(p.x, p.y - 44, 'Attunement broken', '#ff7a82');
    }
  }
  function draw() {
    const c = cv.getContext('2d'), w = cv.width, h = cv.height, cx = w / 2, cy = h / 2 - 10, R = 230, col = EL[mg.el];
    c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(14,12,20,0.9)'; c.beginPath(); c.arc(cx, cy, R + 70, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, R + 70, 0, 7); c.stroke();
    // track and lit arc
    c.lineWidth = 26; c.strokeStyle = 'rgba(255,255,255,0.08)'; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
    if (!mg.result) {
      c.save(); c.shadowColor = col.glow; c.shadowBlur = 30; c.strokeStyle = col.col; c.globalAlpha = 0.75 + Math.sin(mg.t * 8) * 0.2;
      c.beginPath(); c.arc(cx, cy, R, mg.tgt - mg.w, mg.tgt + mg.w); c.stroke(); c.restore();
    }
    // the spark
    const sx = cx + Math.cos(mg.a) * R, sy = cy + Math.sin(mg.a) * R;
    c.save(); c.shadowColor = col.core; c.shadowBlur = 26; c.fillStyle = col.core; c.beginPath(); c.arc(sx, sy, 15, 0, 7); c.fill(); c.restore();
    for (let i = 1; i < 8; i++) { const a = mg.a - mg.dir * i * 0.045; c.fillStyle = `rgba(255,255,255,${0.35 - i * 0.04})`; c.beginPath(); c.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 12 - i, 0, 7); c.fill(); }
    // the core swells with each clean strike
    const core = 46 + mg.hits * 22 + (mg.result === 'win' ? (1.6 - mg.done) * 120 : 0);
    const gr = c.createRadialGradient(cx, cy, 4, cx, cy, core); gr.addColorStop(0, col.core); gr.addColorStop(0.4, col.col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = mg.result === 'lose' ? Math.max(0, mg.done / 1.4) : 1; c.fillStyle = gr; c.beginPath(); c.arc(cx, cy, core, 0, 7); c.fill(); c.globalAlpha = 1;
    if (mg.flash > 0) { c.strokeStyle = mg.flashCol; c.globalAlpha = mg.flash; c.lineWidth = 8; c.beginPath(); c.arc(cx, cy, R + 30 + (1 - mg.flash) * 30, 0, 7); c.stroke(); c.globalAlpha = 1; }
    // title, pips
    c.textAlign = 'center'; c.fillStyle = '#f4ead6';
    c.save(); c.shadowColor = '#000'; c.shadowBlur = 10;
    c.font = '700 44px Almendra, Georgia, serif'; c.fillText(mg.result === 'win' ? `${col.name} absorbed` : mg.result === 'lose' ? 'It slips away' : `Absorb ${col.name}`, cx, cy - R * 0.5);
    c.font = '700 22px Lora, Georgia, serif'; c.fillStyle = '#cfc4b0'; c.fillText(`The ${col.source}`, cx, cy - R * 0.5 + 34); c.restore();
    for (let i = 0; i < 3; i++) {
      const x = cx - 60 + i * 60, y = cy + R + 44;
      c.strokeStyle = col.col; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 12, 0, 7); c.stroke();
      if (i < mg.hits) { c.fillStyle = col.col; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); }
    }
    c.fillStyle = '#ff6a72'; c.font = '700 22px Lora, Georgia, serif';
    for (let i = 0; i < mg.miss; i++) c.fillText('✕', cx - 30 + i * 30, 64);
  }

  // ---------------------------------------------------------------- per frame (play state)
  // Returns true while the minigame owns the input.
  X.update = function (dt, G, IN) {
    if (mg) {
      mg.t += dt;
      if (!mg.result) {
        mg.a += mg.sp * mg.dir * dt;
        if (IN.take('use') || IN.take('confirm') || IN.take('dash') || IN.take('attack') || IN.take('cast')) strike();
        if (IN.take('escape')) { mg.result = 'quit'; mg.done = 0.01; }
      }
      mg.flash = Math.max(0, mg.flash - dt * 3);
      if (mg.result) { mg.done -= dt; if (mg.done <= 0) { finish(); return true; } }
      draw();
      return true;
    }
    if (!X._hud) { X._hud = true; setHud(); }
    if (IN.take('element')) cycle();
    wards(dt, G);
    burns(dt, G);
    return false;
  };
  function cycle() {
    const o = owned(), list = ORDER.filter(e => o[e]);
    const p = AB.Game.player;
    if (list.length < 2) { E.float(p.x, p.y - 44, 'Only water, for now', '#9fd8ff'); return; }
    const s = S(); s.element = list[(list.indexOf(X.cur()) + 1) % list.length];
    const c = EL[s.element];
    E.float(p.x, p.y - 44, c.bolt, c.col); E.ring(p.x, p.y, c.col, 30, 0.35, 2); AU.sfx('ui');
    setHud();
  }
  function setHud() {
    const slot = document.querySelector('.slot.s-bolt'); if (!slot) return;
    const c = EL[X.cur()];
    slot.style.color = c.col === '#7cc6ff' ? '' : c.glow; slot.style.borderColor = c.col === '#7cc6ff' ? '' : c.col;
    const b = slot.querySelector('b'); if (b) b.textContent = `${c.bolt}${Object.keys(owned()).length > 1 ? ' · X switches' : ''}`;
    const tb = document.querySelector('.tb[data-act="element"]'); if (tb) { tb.hidden = Object.keys(owned()).length < 2; tb.style.color = c.glow; tb.style.borderColor = c.col; }
  }
  X.setHud = setHud;

  // bolts: tune on cast, effects on hit
  X.tuneBolt = function (b) {
    const el = b.el = X.cur();
    if (el === 'fire') b.dmg *= 1.1;
    else if (el === 'earth') { b.vx *= 0.72; b.vy *= 0.72; b.dmg *= 1.45; b.life *= 1.3; }
    else if (el === 'wind') { b.vx *= 1.35; b.vy *= 1.35; b.dmg *= 0.9; b.pierce = 2; b.hitSet = []; }
  };
  X.onHit = function (b, e, g) {
    const el = b.el;
    if (el === 'fire') { e.burnT = 2.6; e.burnDmg = Math.max(2, b.dmg * 0.18); }
    else if (el === 'lightning') {
      let best = null, bd = 150;
      for (const o of g.enemies) { if (o === e || o.dead) continue; const d = Math.hypot(o.x - e.x, o.y - e.y); if (d < bd) { bd = d; best = o; } }
      if (best) {
        g.hitEl = 'lightning'; g.damageEnemy(best, b.dmg * 0.6, 'magic', Math.atan2(best.y - e.y, best.x - e.x)); g.hitEl = null;
        for (let i = 0; i <= 6; i++) { const k = i / 6; E.particles.push({ kind: 'glow', x: e.x + (best.x - e.x) * k + (Math.random() - 0.5) * 10, y: e.y - e.r + (best.y - best.r - e.y + e.r) * k + (Math.random() - 0.5) * 10, vx: 0, vy: 0, life: 0.25, max: 0.25, color: '#ffe066', r: 6, g: 0 }); }
      }
    } else if (el === 'earth' && !e.d.boss) { const a = Math.atan2(b.vy, b.vx); e.kb.x = Math.cos(a) * 420; e.kb.y = Math.sin(a) * 420; }
  };
  function burns(dt, G) {
    for (const e of G.enemies) {
      if (!(e.burnT > 0) || e.dead) continue;
      e.burnT -= dt; e.burnTick = (e.burnTick || 0) - dt;
      if (Math.random() < 0.5) E.particles.push({ kind: 'glow', x: e.x + (Math.random() - 0.5) * e.r, y: e.y - e.r * 1.2, vx: 0, vy: -30, life: 0.35, max: 0.35, color: '#ff8a3a', r: 5, g: 0 });
      if (e.burnTick <= 0) { e.burnTick = 0.5; const kx = e.kb.x, ky = e.kb.y; G.hitEl = 'fire'; G.damageEnemy(e, e.burnDmg || 3, 'burn', 0); G.hitEl = null; e.kb.x = kx; e.kb.y = ky; }
    }
  }

  // ---------------------------------------------------------------- Ash wards on bosses
  function wardOf(e) {
    if (!e.d || !e.d.boss) return null;
    if (e._ward === undefined) { const w = WARD[e.type]; e._ward = w ? { list: w, i: 0, hp: WARD_HITS, told: false, pulse: 0 } : null; }
    return e._ward;
  }
  function wards(dt, G) {
    for (const e of G.enemies) {
      const w = wardOf(e); if (!w || e.dead) continue;
      if (w.i > 0 && e.hp >= e.d.hp && !e.aware) { w.i = 0; w.hp = WARD_HITS; } // the boss reset after a defeat
      if (w.i >= w.list.length) continue;
      const need = EL[w.list[w.i]];
      w.pulse -= dt; if (w.pulse <= 0) { w.pulse = 0.55; E.ring(e.x, e.y, need.col, e.r + 16, 0.5, 2); }
      if (e.aware && !w.told) {
        w.told = true;
        const have = X.has(w.list[w.i]);
        U.banner(`ASH WARD · ${need.name.toUpperCase()}`, have ? `Only ${need.name.toLowerCase()} breaks it. Press X for ${need.bolt}s.` : `Only ${need.name.toLowerCase()} breaks it. Absorb it from the ${need.source} nearby.`, 3800);
        U.log(`Ash ward: ${need.name}. Other attacks barely scratch it.`, 'warn');
      }
    }
  }
  X.wardLabel = function (e) { const w = e && e._ward; return w && w.i < w.list.length ? EL[w.list[w.i]] : null; };
  const G0 = AB.Game;
  if (G0 && G0.damageEnemy) {
    const dmgFn = G0.damageEnemy;
    G0.damageEnemy = function (e, dmg, src, ang) {
      const w = wardOf(e);
      if (w && w.i < w.list.length) {
        const need = w.list[w.i];
        if (G0.hitEl === need && src === 'magic') {
          w.hp--; E.ring(e.x, e.y, EL[need].col, e.r + 26, 0.4, 3); E.burst(e.x, e.y - e.r, EL[need].col, 14, 110);
          if (w.hp <= 0) {
            w.i++; w.hp = WARD_HITS; G0.shake = Math.max(G0.shake || 0, 6); AU.sfx('glitch');
            if (w.i >= w.list.length) { E.float(e.x, e.y - e.r * 2 - 22, 'WARD BROKEN', EL[need].col, true); U.log('Ash ward broken.', 'title'); }
            else { const nx = EL[w.list[w.i]]; E.float(e.x, e.y - e.r * 2 - 22, `${nx.name.toUpperCase()} WARD`, nx.col, true); U.log(`The ward shifts: ${nx.name}.`, 'warn'); }
          }
        } else {
          dmg = Math.max(1, dmg * 0.15);
          if (!w.hintT || G0.t - w.hintT > 2.5) { w.hintT = G0.t; E.float(e.x, e.y - e.r * 2 - 20, `${EL[need].name} ward`, EL[need].col); }
        }
      }
      return dmgFn.call(this, e, dmg, src, ang);
    };
  }

  X._force = r => { if (mg) { mg.hits = r === 'win' ? 3 : mg.hits; mg.result = r; mg.done = 0.01; } };
  X._mg = () => mg && { a: mg.a, hits: mg.hits, miss: mg.miss, result: mg.result };
  X.statusLine = function () { const o = owned(); return ORDER.filter(e => o[e]).map(e => EL[e].name).join(', '); };
})();
