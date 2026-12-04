// Aetherbound: player, creatures, NPCs, projectiles, particles.
(function () {
  const W = AB.World, L = AB.Ledger;
  const E = {};

  // ---------- Character drawing (top-down 3/4) ----------
  E.drawChar = function (ctx, x, y, o) {
    const s = o.scale || 1;
    const bob = o.moving ? Math.sin(o.t * 14) * 1.5 : 0;
    ctx.save(); ctx.translate(x, y);
    if (o.flash) ctx.globalAlpha = 0.55;
    ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(0, 2, 11 * s, 4.5 * s, 0, 0, 7); ctx.fill();
    // Legs.
    ctx.fillStyle = '#1a1416';
    const lg = o.moving ? Math.sin(o.t * 14) * 3 : 0;
    ctx.fillRect(-5 * s, -8 * s + lg, 4 * s, 9 * s - lg); ctx.fillRect(1 * s, -8 * s - lg, 4 * s, 9 * s + lg);
    // Body / cloak.
    ctx.fillStyle = o.body;
    ctx.beginPath(); ctx.moveTo(-9 * s, -6 * s + bob); ctx.lineTo(-7 * s, -24 * s + bob); ctx.lineTo(7 * s, -24 * s + bob); ctx.lineTo(9 * s, -6 * s + bob); ctx.closePath(); ctx.fill();
    if (o.trim) { ctx.fillStyle = o.trim; ctx.fillRect(-9 * s, -8 * s + bob, 18 * s, 2 * s); }
    // Head.
    ctx.fillStyle = o.skin || '#d7b48f'; ctx.beginPath(); ctx.arc(0, -30 * s + bob, 8 * s, 0, 7); ctx.fill();
    ctx.fillStyle = o.hair;
    const fx = Math.cos(o.face || 0), fy = Math.sin(o.face || 0);
    ctx.beginPath(); ctx.arc(-fx * 1.5 * s, -32 * s + bob - fy * 1.5 * s, 8.2 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    if (fy > -0.3) { // eyes when facing camera-ish
      ctx.fillStyle = '#1a1410';
      ctx.fillRect(-3.5 * s + fx * 2 * s, -30 * s + bob, 1.6 * s, 2 * s); ctx.fillRect(2 * s + fx * 2 * s, -30 * s + bob, 1.6 * s, 2 * s);
    }
    if (o.extra) o.extra(ctx, s, bob);
    ctx.restore();
  };

  // ---------- Particles and floating text ----------
  // Particle kinds: 'dot' (a small square), 'glow' (soft additive light), 'spark' (a bright streak along its
  // velocity) and 'mote' (drifts upward). Rings are shockwaves on the ground; slashes are sword arcs.
  E.particles = []; E.texts = []; E.fxRings = []; E.slashes = [];
  const MAXP = 520;
  const glowCache = {};
  function glowSprite(color) {
    let c = glowCache[color]; if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.28, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    return (glowCache[color] = c);
  }
  const push = (q) => { if (E.particles.length < MAXP) E.particles.push(q); };
  // Textured sprites (Kenney Particle Pack and Smoke Particles, CC0), white so they can be tinted. One small
  // atlas, fetched the first time an effect needs it; until it arrives the plain effects above carry on alone.
  const FX = { img: null, ok: false, cache: {}, cells: { star: 0, flare: 1, light: 2, slash: 3, smoke: 4, twirl: 5, spark: 6, scorch: 7 } };
  function fxSprite(name, color) {
    if (!FX.img) { FX.img = new Image(); FX.img.onload = () => { FX.ok = true; }; FX.img.src = 'fx/fx.png'; }
    if (!FX.ok) return null;
    const key = name + color; let c = FX.cache[key]; if (c) return c;
    const i = FX.cells[name]; c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); g.drawImage(FX.img, (i % 4) * 128, (i >> 2) * 128, 128, 128, 0, 0, 64, 64);
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.72; g.fillStyle = color; g.fillRect(0, 0, 64, 64);
    return (FX.cache[key] = c);
  }
  // name: atlas cell; r: half size in px; o: extra fields (vx, vy, g, rot, vr spin, grow, add = additive, a = peak alpha, sq = y squash)
  E.tex = function (name, x, y, color, r, life, o) {
    fxSprite(name, color);
    push(Object.assign({ kind: 'tex', name, x, y, vx: 0, vy: 0, g: 0, color, r, life, max: life, rot: Math.random() * 6.28, vr: 0, grow: 0, add: true, a: 1 }, o));
  };
  // soft smoke puffs that rise and spread (deaths, big hits)
  E.smoke = function (x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const lf = 0.7 + Math.random() * 0.5;
      E.tex('smoke', x + (Math.random() - 0.5) * 18, y - Math.random() * 8, color, 12 + Math.random() * 8, lf, { vx: (Math.random() - 0.5) * 28, vy: -(14 + Math.random() * 20), g: -6, vr: (Math.random() - 0.5) * 1.5, grow: 1, add: false, a: 0.6 });
    }
  };
  E.burst = function (x, y, color, n, speed, life) {
    const lf = life || 0.6, sp = speed || 80;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, v = (0.3 + Math.random()) * sp, glow = i % 2 === 1;
      push({ kind: glow ? 'glow' : 'dot', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: lf, max: lf, color, r: glow ? 4 + Math.random() * 4 : 1.5 + Math.random() * 2, g: glow ? 30 : 60 });
    }
    if (n < 5) return;   // trails stay light
    for (let i = 0; i < Math.ceil(n / 3); i++) {
      const a = Math.random() * 6.28, v = (0.8 + Math.random()) * sp * 1.4;
      push({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10, life: lf * 0.45, max: lf * 0.45, color, r: 1.6, g: 20 });
    }
    E.flash(x, y, color, Math.min(34, 8 + sp * 0.12), 0.2);
  };
  E.flash = function (x, y, color, r, life) { push({ kind: 'glow', x, y, vx: 0, vy: 0, life: life || 0.2, max: life || 0.2, color, r, g: 0, grow: 0.6 }); };
  E.ring = function (x, y, color, r, life, w) { if (E.fxRings.length < 24) E.fxRings.push({ x, y, color, r, life: life || 0.4, max: life || 0.4, w: w || 3 }); };
  E.motes = function (x, y, color, n, spread, life) {
    for (let i = 0; i < n; i++) {
      const lf = (life || 1) * (0.6 + Math.random() * 0.6);
      if (i % 3 === 2) { E.tex('spark', x + (Math.random() - 0.5) * (spread || 20), y + (Math.random() - 0.5) * (spread || 20) * 0.5, color, 7 + Math.random() * 5, lf, { vx: (Math.random() - 0.5) * 10, vy: -(25 + Math.random() * 40), g: -10, vr: 2, tw: Math.random() * 6 }); continue; }
      push({ kind: 'mote', x: x + (Math.random() - 0.5) * (spread || 20), y: y + (Math.random() - 0.5) * (spread || 20) * 0.5, vx: (Math.random() - 0.5) * 10, vy: -(25 + Math.random() * 40), life: lf, max: lf, color, r: 3 + Math.random() * 3, g: -10, ph: Math.random() * 6 });
    }
  };
  // an impact: sparks thrown along the blow, a flash and a small ring
  E.hit = function (x, y, ang, color, big) {
    const n = big ? 14 : 8;
    for (let i = 0; i < n; i++) {
      const a = ang + (Math.random() - 0.5) * 1.4, v = (120 + Math.random() * 160) * (big ? 1.3 : 1);
      push({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 0.22, max: 0.22, color: i % 3 ? '#fff4d8' : color, r: big ? 2.2 : 1.6, g: 80 });
    }
    E.flash(x, y, big ? '#ffd27a' : '#fff4d8', big ? 30 : 20, 0.14);
    E.tex('star', x, y, big ? '#ffd27a' : '#fff4d8', big ? 30 : 20, big ? 0.2 : 0.15, { rot: ang + (Math.random() - 0.5) * 0.6, grow: 0.4 });
    if (big) E.tex('scorch', x, y, color, 22, 0.22, { grow: 0.8, a: 0.8 });
    E.ring(x, y, color, big ? 26 : 18, 0.22, 2);
  };
  E.slash = function (x, y, ang, color) { if (E.slashes.length < 6) E.slashes.push({ x, y, ang, color: color || '#fff4d8', life: 0.22, max: 0.22 }); };
  E.float = function (x, y, text, color, big) { E.texts.push({ x, y, text, color: color || '#e8e1d3', life: 1, big }); };
  E.updateFx = function (dt) {
    E.particles = E.particles.filter(p => (p.life -= dt) > 0);
    for (const p of E.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g == null ? 60 : p.g) * dt; p.vx *= 0.96;
      if (p.kind === 'mote') p.x += Math.sin(p.ph + p.life * 6) * 8 * dt;
      if (p.kind === 'spark') { p.vx *= 0.9; p.vy *= 0.9; }
      if (p.kind === 'tex') { p.rot += p.vr * dt; if (p.tw != null) p.x += Math.sin(p.tw + p.life * 6) * 8 * dt; }
    }
    E.fxRings = E.fxRings.filter(r => (r.life -= dt) > 0);
    E.slashes = E.slashes.filter(s => (s.life -= dt) > 0);
    E.texts = E.texts.filter(t => (t.life -= dt) > 0);
    for (const t of E.texts) t.y -= 30 * dt;
  };
  // draws particles, rings and slashes in game coordinates; flat = the ground plane is already foreshortened (3D view)
  E.drawParticles = function (ctx, flat) {
    for (const p of E.particles) {
      if (p.kind === 'glow' || p.kind === 'mote' || p.kind === 'spark' || p.kind === 'tex') continue;
      ctx.globalAlpha = p.life / p.max; ctx.fillStyle = p.color; ctx.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
    }
    drawTex(ctx, flat, false);
    // glows add light; sparks, rings and slashes are drawn solid so they still read on bright daylight ground
    ctx.globalCompositeOperation = 'lighter';
    drawTex(ctx, flat, true);
    for (const p of E.particles) {
      if (p.kind !== 'glow' && p.kind !== 'mote') continue;
      const k = p.life / p.max;
      const r = p.r * (p.grow ? 1 + (1 - k) * p.grow * 2 : 1) * (p.kind === 'mote' ? 0.6 + 0.4 * Math.sin(k * 3.14) : 1);
      ctx.globalAlpha = p.kind === 'mote' ? Math.min(1, k * 2) * 0.9 : k * 0.85;
      ctx.drawImage(glowSprite(p.color), p.x - r, p.y - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'round';
    for (const p of E.particles) {
      if (p.kind !== 'spark') continue;
      ctx.globalAlpha = Math.min(1, p.life / p.max * 1.6); ctx.strokeStyle = p.color; ctx.lineWidth = p.r * 1.4;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); ctx.stroke();
    }
    for (const r of E.fxRings) {
      const k = r.life / r.max, rad = r.r * (1 - k * k * 0.85);
      ctx.globalAlpha = k * 0.9; ctx.strokeStyle = r.color; ctx.lineWidth = r.w * (0.5 + k);
      ctx.beginPath(); ctx.ellipse(r.x, r.y, rad, flat ? rad : rad * 0.7, 0, 0, 7); ctx.stroke();
    }
    for (const s of E.slashes) {
      const k = s.life / s.max, u = 1 - k, a0 = s.ang - 1.25, a1 = a0 + 2.5 * Math.min(1, u * 2.4);
      const sl = fxSprite('slash', '#ffd27a');
      if (sl) {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, k * 1.8) * 0.9;
        ctx.save(); ctx.translate(s.x, s.y); if (!flat) ctx.scale(1, 0.75); ctx.rotate(s.ang - Math.PI / 2 + (u - 0.5) * 0.6);
        ctx.drawImage(sl, -54, -30, 108, 108); ctx.restore(); ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = Math.min(1, k * 1.5) * 0.75; ctx.strokeStyle = '#e8b04a'; ctx.lineWidth = 9 * k + 2;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, 40, flat ? 40 : 30, 0, a0, a1); ctx.stroke();
      ctx.globalAlpha = Math.min(1, k * 1.5); ctx.strokeStyle = s.color; ctx.lineWidth = 5 * k + 1.5;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, 40, flat ? 40 : 30, 0, a0 + 0.15, a1); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  };
  function drawTex(ctx, flat, add) {
    for (const p of E.particles) {
      if (p.kind !== 'tex' || p.add !== add) continue;
      const img = fxSprite(p.name, p.color); if (!img) continue;
      const k = p.life / p.max, r = p.r * (1 + (1 - k) * p.grow);
      ctx.globalAlpha = p.a * Math.min(1, k * 2.2) * (p.tw != null ? 0.65 + 0.35 * Math.sin(p.tw + p.life * 14) : 1);
      ctx.save(); ctx.translate(p.x, p.y); if (!flat && p.sq !== 0) ctx.scale(1, p.sq || 1); ctx.rotate(p.rot);
      ctx.drawImage(img, -r, -r, r * 2, r * 2); ctx.restore();
    }
  }
  E.drawFx = function (ctx) {
    E.drawParticles(ctx, false);
    ctx.textAlign = 'center';
    for (const t of E.texts) {
      ctx.globalAlpha = Math.min(1, t.life * 2);
      ctx.font = (t.big ? '700 16px' : '700 12px') + ' Almendra, Georgia, serif';
      ctx.fillStyle = '#000'; ctx.fillText(t.text, t.x + 1, t.y + 1);
      ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  };

  // ---------- Movement with collision ----------
  function moveBody(b, dx, dy, r) {
    if (dx && !W.solidAt(b.x + dx, b.y, r)) b.x += dx;
    if (dy && !W.solidAt(b.x, b.y + dy, r)) b.y += dy;
  }
  E.moveBody = moveBody;

  // ---------- Player ----------
  E.Player = function (x, y) {
    [x, y] = E.freeSpot(x, y, 9);           // an old save may stand where a wall now is
    Object.assign(this, { x, y, r: 9, face: Math.PI / 2, moving: false, atkCd: 0, castCd: 0, healCd: 0, rewriteCd: 0, swing: 0, inv: 0, still: 0, dashT: 0, dashCd: 0, senseT: 0, senseCd: 0, secondWindUsed: false, t: 0, hurtFlash: 0 });
  };
  E.Player.prototype.draw = function (ctx) {
    const p = this, S = L.S, F = S.flags || {}, ch = S.chapter || 1;
    const sw = p.swing, wt = Math.max(S.weaponTier || 0, F.swordUp ? 1 : 0);
    const body = F.epilogue ? (S.unwritten ? '#4f6d7a' : '#8a3538') : ch >= 5 ? (S.unwritten ? '#3c5a6a' : '#4a1b24') : ch >= 3 ? (F.pact ? '#2c303e' : '#6e272d') : ch >= 2 ? '#b0383a' : '#7a2a2e';
    const trim = ch >= 5 && !F.epilogue ? '#c8323c' : '#e8e1d3';
    const sc = F.epilogue || ch >= 5 ? 0.98 : ch >= 3 ? 0.9 : ch >= 2 ? 0.82 : 0.74;
    E.drawChar(ctx, p.x, p.y, {
      body, trim, hair: '#2a1d14', scale: sc, face: p.face, moving: p.moving, t: p.t, flash: p.inv > 0 && Math.floor(p.t * 20) % 2 === 0,
      extra: (c, s, bob) => {
        const base = p.face + (sw > 0 ? (sw / 0.22 - 0.5) * 2.2 : 0.9);
        c.save(); c.translate(0, -18 * s + bob); c.rotate(base);
        c.fillStyle = wt >= 2 ? '#e6eef8' : wt === 1 ? '#c9ccd1' : '#8a6a44'; c.fillRect(6, -2, 22, 4);
        c.fillStyle = wt >= 2 ? '#c8323c' : '#3a2c20'; c.fillRect(2, -4, 4, 8);
        c.restore();
        if (sw > 0) {
          c.strokeStyle = `rgba(232,225,211,${sw / 0.22 * 0.6})`; c.lineWidth = 3;
          c.beginPath(); c.arc(0, -16 * s, 34, p.face - 1.1, p.face + 1.1); c.stroke();
        }
      },
    });
    if (p.dashT > 0) E.burst(p.x, p.y - 6, 'rgba(124,198,255,0.8)', 2, 30, 0.3);
  };

  // ---------- Enemies ----------
  // Spawn points can land inside a building or wall; walk outward in rings to the nearest open ground.
  E.freeSpot = function (x, y, r) {
    const Wd = AB.World; if (!Wd || !Wd.solidAt || !Wd.solidAt(x, y, r)) return [x, y];
    for (let ring = 1; ring <= 24; ring++) {
      const rad = ring * 8, n = 8 + ring * 2;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
        if (!Wd.solidAt(px, py, r) && !(Wd.inWater && Wd.inWater(px, py))) return [px, py];
      }
    }
    return [x, y];
  };
  E.Enemy = function (type, x, y) {
    const d = AB.ENEMIES[type];
    [x, y] = E.freeSpot(x, y, d.r || 10);
    Object.assign(this, { type, d, x, y, hx: x, hy: y, hp: d.hp, r: d.r, state: 'idle', aware: false, wanderT: Math.random() * 2, wx: 0, wy: 0, atkCd: 0, shootCd: 1.2 + Math.random(), ringCd: 3.2 + Math.random(), lunge: 0, stunT: 0, shield: !!d.shielded, phase: 0, flash: 0, t: Math.random() * 10, kb: { x: 0, y: 0 }, dead: false, respawn: 0, howls: 0, stealthT: 0 });
  };
  E.Enemy.prototype.update = function (dt, g) {
    const e = this, p = g.player;
    e.t += dt;
    if (e.dead) {
      if (e.d.boss || e.noRespawn) return;
      e.respawn -= dt;
      if (e.respawn <= 0 && Math.hypot(p.x - e.hx, p.y - e.hy) > 420) { e.dead = false; e.hp = e.d.hp; e.shield = !!e.d.shielded; e.x = e.hx; e.y = e.hy; e.aware = false; }
      return;
    }
    if (e.flash > 0) e.flash -= dt;
    if (Math.abs(e.kb.x) + Math.abs(e.kb.y) > 1) { moveBody(e, e.kb.x * dt, e.kb.y * dt, e.r * 0.6); e.kb.x *= 0.86; e.kb.y *= 0.86; }
    if (e.stunT > 0) { e.stunT -= dt; return; }
    const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy);
    const aggro = e.d.aggro * (g.aggroMult || 1);
    if (!e.aware && dist < aggro && g.alive) { e.aware = true; if (e.d.kind === 'beast' || e.d.kind === 'stag') AB.Audio.sfx('howl'); }
    if (e.aware && dist > aggro * 2.4 && !e.d.boss) e.aware = false;
    e.atkCd -= dt; e.shootCd -= dt; e.ringCd -= dt;
    let sp = e.d.speed;
    if (!e.aware) {
      e.wanderT -= dt;
      if (e.wanderT <= 0) { e.wanderT = 1.5 + Math.random() * 2.5; const a = Math.random() * 6.28; e.wx = Math.cos(a); e.wy = Math.sin(a); if (Math.random() < 0.4) e.wx = e.wy = 0; }
      if (Math.hypot(e.x - e.hx, e.y - e.hy) > 120) { const a = Math.atan2(e.hy - e.y, e.hx - e.x); e.wx = Math.cos(a); e.wy = Math.sin(a); }
      moveBody(e, e.wx * sp * 0.35 * dt, e.wy * sp * 0.35 * dt, e.r * 0.6);
      return;
    }
    if (e.d.kind === 'slime') {
      const hop = (Math.sin(e.t * 5) + 1) / 2;
      sp *= hop * 1.8;
    }
    if (e.lunge > 0) {
      e.lunge -= dt;
      moveBody(e, e.lx * 330 * dt, e.ly * 330 * dt, e.r * 0.6);
    } else if (dist > (e.d.ranged && !e.d.boss ? 120 : e.r + 12)) {
      moveBody(e, dx / dist * sp * dt, dy / dist * sp * dt, e.r * 0.6);
    }
    // Ranged projectiles for wisps, archivists, and ranged bosses.
    if (e.d.ranged && e.shootCd <= 0 && dist < aggro * 1.2 && dist > 48 && g.alive) {
      const ang = Math.atan2(dy, dx), col = e.d.boltColor || '#ff3b45';
      const spread = (e.type === 'mara1' || e.type === 'mara2' || e.type === 'archmonolith') ? 3 : 1;
      for (let i = 0; i < spread; i++) {
        g.enemyBolts.push(new E.EnemyBolt(e.x, e.y - 12, ang + (i - (spread - 1) / 2) * 0.24, e.d.dmg * 0.85, col));
      }
      e.shootCd = e.d.boss ? 2.1 : 2.5;
      AB.Audio.sfx('cast', 0.4);
    }
    // Boss ground telegraphs (Tomas Lind ash-bombs, High Archivist crimson rings).
    if ((e.type === 'lind' || e.type === 'archmonolith') && e.ringCd <= 0 && dist < 290 && g.alive) {
      e.ringCd = e.type === 'archmonolith' ? 3.4 : 4.0;
      const rx = e.type === 'lind' ? p.x : e.x, ry = e.type === 'lind' ? p.y : e.y;
      g.rings.push(new E.Ring(rx, ry, e.type === 'archmonolith' ? 98 : 68, 1.1, e.d.boltColor || '#ff3b45', e.d.dmg * 1.1, false));
      AB.Audio.sfx('glitch', 0.5);
    }
    if (e.d.kind !== 'slime' && e.d.kind !== 'wisp' && e.atkCd <= 0 && dist < 115 && dist > 30 && e.lunge <= 0 && (!e.d.ranged || e.d.boss)) {
      e.lunge = 0.22; e.lx = dx / dist; e.ly = dy / dist; e.atkCd = e.d.boss ? 1.3 : 1.8;
    }
    if (dist < e.r + p.r + 4 && (e.d.kind === 'slime' || e.d.kind === 'wisp' ? e.atkCd <= 0 : e.lunge > 0 || e.atkCd <= 0)) {
      g.hurtPlayer(e.d.dmg, e);
      e.atkCd = Math.max(e.atkCd, e.d.kind === 'slime' ? 1.2 : 0.9);
      e.lunge = 0;
    }
    // Boss phases.
    if (e.type === 'alpha' && e.howls < 2 && e.hp < e.d.hp * (e.howls === 0 ? 0.6 : 0.3)) {
      e.howls++;
      AB.Audio.sfx('howl');
      AB.UI.log('The Alpha calls its pack.', 'warn');
      for (let i = 0; i < 2; i++) {
        const w = new E.Enemy('wolf', e.x + (i ? 80 : -80), e.y + 60);
        w.aware = true; w.summoned = true; g.enemies.push(w);
      }
    } else if (e.type === 'stag') {
      if (e.phase === 0 && e.hp < e.d.hp * 0.65) {
        e.phase = 1; AB.Audio.sfx('howl'); AB.UI.log('The Hollow Stag exhales Ash Wisps.', 'warn');
        for (let i = 0; i < 2; i++) { const w = new E.Enemy('wisp', e.x + (i ? 70 : -70), e.y + 40); w.aware = true; w.summoned = true; g.enemies.push(w); }
      }
      if (e.phase < 2 && e.hp < e.d.hp * 0.4) {
        e.phase = 2; AB.Chapters && AB.Chapters.onBossPhase && AB.Chapters.onBossPhase(e, 'manaDrain');
      }
    } else if (e.type === 'lind' && e.phase === 0 && e.hp < e.d.hp * 0.5) {
      e.phase = 1; AB.Audio.sfx('glitch'); AB.UI.log('Tomas Lind activates the Ash Constructs.', 'warn');
      for (let i = 0; i < 2; i++) { const w = new E.Enemy('golem', e.x + (i ? 75 : -75), e.y + 45); w.aware = true; w.summoned = true; g.enemies.push(w); }
    } else if ((e.type === 'mara1' || e.type === 'mara2') && e.phase === 0 && e.hp < e.d.hp * 0.5) {
      e.phase = 1; e.shield = true; AB.Audio.sfx('glitch'); AB.Chapters && AB.Chapters.onBossPhase && AB.Chapters.onBossPhase(e, 'shieldUp');
    } else if (e.type === 'archmonolith') {
      if (e.phase === 0 && e.hp < e.d.hp * 0.65) {
        e.phase = 1; AB.Audio.sfx('glitch'); AB.UI.log('The High Archivist summons Archive Redactors.', 'warn');
        for (let i = 0; i < 2; i++) { const w = new E.Enemy('redactor', e.x + (i ? 80 : -80), e.y + 50); w.aware = true; w.summoned = true; g.enemies.push(w); }
      }
      if (e.phase === 1 && e.hp < e.d.hp * 0.35) {
        e.phase = 2; e.shield = true; AB.Audio.sfx('glitch'); AB.UI.log('Root Shield restored. Break it with Reverse-Write [R]!', 'warn');
      }
    }
  };
  E.Enemy.prototype.draw = function (ctx, g) {
    const e = this;
    if (e.dead) return;
    ctx.save(); ctx.translate(e.x, e.y);
    const fl = e.flash > 0;
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(0, 3, e.r * 1.1, e.r * 0.45, 0, 0, 7); ctx.fill();
    if (e.d.kind === 'slime') {
      const sq = 1 + Math.sin(e.t * 5) * 0.12;
      ctx.fillStyle = fl ? '#e8e1d3' : e.d.color;
      ctx.beginPath(); ctx.ellipse(0, -e.r * 0.8 / sq, e.r * sq, e.r * 0.85 / sq, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(-4, -e.r * 1.1, 3, 0, 7); ctx.fill();
      ctx.fillStyle = '#101010'; ctx.fillRect(-4, -e.r * 0.9, 2, 3); ctx.fillRect(2, -e.r * 0.9, 2, 3);
    } else if (e.d.kind === 'wisp') {
      const bob = Math.sin(e.t * 5) * 4;
      ctx.fillStyle = fl ? '#ffffff' : e.d.color;
      ctx.beginPath(); ctx.arc(0, -16 + bob, 10, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff3b45'; ctx.fillRect(-4, -18 + bob, 2, 3); ctx.fillRect(2, -18 + bob, 2, 3);
    } else if (e.d.kind === 'human') {
      const lk = e.d.look || {};
      E.drawChar(ctx, 0, 0, { body: lk.body || e.d.color, trim: lk.trim, hair: lk.hair || '#1a1416', skin: lk.skin, scale: e.d.boss ? 1.1 : 0.96, face: Math.atan2(g.player.y - e.y, g.player.x - e.x), t: e.t, moving: e.aware, flash: fl });
    } else {
      const dir = g.player.x < e.x ? -1 : 1;
      const k = e.r / 13;
      ctx.scale(dir * k, k);
      const run = e.aware ? Math.sin(e.t * 16) * 3 : 0;
      ctx.fillStyle = fl ? '#e8e1d3' : e.d.color;
      ctx.beginPath(); ctx.ellipse(0, -12, 16, 8, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(10, -18); ctx.lineTo(24, -14); ctx.lineTo(22, -8); ctx.lineTo(10, -8); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(12, -18); ctx.lineTo(14, -26); ctx.lineTo(17, -18); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(-26, -20 + run); ctx.lineTo(-14, -10); ctx.fill();
      ctx.fillRect(-10, -6, 3, 6 + run); ctx.fillRect(-4, -6, 3, 6 - run); ctx.fillRect(4, -6, 3, 6 + run); ctx.fillRect(9, -6, 3, 6 - run);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-8, -18, 12, 2);
      ctx.fillStyle = '#ff2a3a'; ctx.fillRect(18, -15, 2.5, 2.5);
      if (e.d.boss) { ctx.fillStyle = 'rgba(255,42,58,0.25)'; ctx.beginPath(); ctx.arc(19, -14, 6, 0, 7); ctx.fill(); }
    }
    if (e.shield) {
      ctx.strokeStyle = 'rgba(255,77,87,0.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, -e.r * 0.7, e.r + 6, e.r + 8, 0, 0, 7); ctx.stroke();
    }
    ctx.restore();
    const showBar = e.hp < e.d.hp || L.has('appraise') || e.d.boss || e.shield;
    if (showBar) {
      const w = e.d.boss ? 60 : 28, y = e.y - e.r * 2 - 14;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(e.x - w / 2 - 1, y - 1, w + 2, 5);
      ctx.fillStyle = e.shield ? '#ff7a82' : '#c8323c'; ctx.fillRect(e.x - w / 2, y, w * Math.max(0, e.hp / e.d.hp), 3);
      if (L.has('appraise') || e.d.boss) {
        ctx.font = '700 10px Almendra, Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#e8e1d3';
        ctx.fillText(`${e.d.name} · Lv ${e.d.lvl}`, e.x, y - 4);
      }
    }
  };

  // ---------- Projectiles & Rings ----------
  E.Bolt = function (x, y, a, dmg) { Object.assign(this, { x, y, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, dmg, life: 0.9, dead: false }); };
  E.Bolt.prototype.update = function (dt, g) {
    const b = this;
    b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
    const ec = b.el && b.el !== 'water' && AB.Elements ? AB.Elements.col(b.el) : null, c1 = ec ? ec.col : '#7cc6ff';
    if (Math.random() < 0.7) E.particles.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.3, max: 0.3, color: ec ? ec.col : 'rgba(124,198,255,0.8)', r: 3 });
    if (E.particles.length < 520) E.particles.push({ kind: 'glow', x: b.x, y: b.y, vx: -b.vx * 0.05, vy: -b.vy * 0.05, life: 0.26, max: 0.26, color: ec ? ec.glow : '#5ab4ff', r: b.el === 'earth' ? 9 : 7, g: 0 });
    if (b.life <= 0) { b.dead = true; return; }
    if (W.solidAt(b.x, b.y + 8, 2, true) && !(W.overGap ? W.overGap(b.x, b.y + 8) : W.inWater(b.x, b.y + 8))) { b.dead = true; E.burst(b.x, b.y, c1, 8, 60); AB.Audio.sfx(ec ? 'hit' : 'splash'); return; }
    for (const e of g.enemies) {
      if (e.dead || (b.hitSet && b.hitSet.includes(e))) continue;
      if (Math.hypot(e.x - b.x, e.y - e.r - b.y) < e.r + 6) {
        if (b.pierce > 0) { b.pierce--; b.hitSet.push(e); } else b.dead = true;
        g.hitEl = b.el || 'water'; g.damageEnemy(e, b.dmg, 'magic', Math.atan2(b.vy, b.vx)); g.hitEl = null;
        if (b.el && AB.Elements) AB.Elements.onHit(b, e, g);
        E.burst(b.x, b.y, c1, 12, 90); E.ring(b.x, b.y, ec ? ec.core : '#9fd8ff', 22, 0.3, 2.5); AB.Audio.sfx(ec ? (b.el === 'earth' ? 'thud' : 'hit') : 'splash');
        if (b.dead) return;
      }
    }
    const d = W.dummy;
    if (d && Math.hypot(d.x - b.x, d.y - 18 - b.y) < 14) { b.dead = true; d.hitFlash = 6; E.burst(b.x, b.y, '#7cc6ff', 8, 60); AB.Audio.sfx('splash'); L.skillXP('water', 2, { target: 1 }); }
  };
  E.Bolt.prototype.draw = function (ctx) {
    const ec = this.el && this.el !== 'water' && AB.Elements ? AB.Elements.col(this.el) : null;
    ctx.globalAlpha = ec ? 0.35 : 1; ctx.fillStyle = ec ? ec.col : 'rgba(124,198,255,0.3)'; ctx.beginPath(); ctx.arc(this.x, this.y, 9, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = ec ? ec.core : '#e6f6ff'; ctx.beginPath(); ctx.arc(this.x, this.y, 4, 0, 7); ctx.fill();
  };

  E.EnemyBolt = function (x, y, a, dmg, color) {
    Object.assign(this, { x, y, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, dmg, color: color || '#ff3b45', life: 1.5, dead: false });
  };
  E.EnemyBolt.prototype.update = function (dt, g) {
    const b = this, p = g.player;
    b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.life <= 0) { b.dead = true; return; }
    if (W.solidAt(b.x, b.y + 8, 2, true) && !(W.overGap ? W.overGap(b.x, b.y + 8) : W.inWater(b.x, b.y + 8))) { b.dead = true; E.burst(b.x, b.y, b.color, 6, 45); return; }
    if (Math.hypot(p.x - b.x, p.y - 12 - b.y) < p.r + 7) {
      b.dead = true; g.hurtPlayer(b.dmg, b); E.burst(b.x, b.y, b.color, 10, 80);
    }
  };
  E.EnemyBolt.prototype.draw = function (ctx) {
    ctx.fillStyle = this.color; ctx.beginPath(); ctx.arc(this.x, this.y, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff4ec'; ctx.beginPath(); ctx.arc(this.x, this.y, 2.5, 0, 7); ctx.fill();
  };

  E.Ring = function (x, y, maxR, dur, color, dmg, friendly) {
    Object.assign(this, { x, y, maxR, dur, t: 0, color: color || '#7cc6ff', dmg: dmg || 0, friendly: !!friendly, hit: false, dead: false });
  };
  E.Ring.prototype.update = function (dt, g) {
    const r = this, p = g.player;
    r.t += dt;
    if (r.friendly && !r.hit) {
      r.hit = true;
      for (const e of g.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x - r.x, e.y - r.y) <= r.maxR + e.r) {
          if (e.shield) { e.shield = false; E.float(e.x, e.y - e.r * 2 - 18, 'UNBOUND', '#7cc6ff', true); g.onShieldBroken && g.onShieldBroken(e); }
          e.stunT = Math.max(e.stunT || 0, 1.4);
          g.damageEnemy(e, r.dmg, 'rewrite', Math.atan2(e.y - r.y, e.x - r.x));
        }
      }
      g.onRewritePulse && g.onRewritePulse(r.x, r.y, r.maxR);
    }
    if (r.t >= r.dur) {
      if (!r.friendly && !r.hit && g.alive && Math.hypot(p.x - r.x, p.y - r.y) <= r.maxR + p.r) {
        g.hurtPlayer(r.dmg, r);
      }
      E.burst(r.x, r.y, r.color, 16, 110, 0.5);
      r.dead = true;
    }
  };

  // ---------- NPCs ----------
  E.NPC = function (def) { Object.assign(this, def, { x: def.x * AB.TILE, y: def.y * AB.TILE, t: Math.random() * 5, visible: true, face: Math.PI / 2 }); };
  E.NPC.prototype.draw = function (ctx, g) {
    if (!this.visible) return;
    this.t += 1 / 60;
    const child = this.id === 'mira';
    const p = g.player;
    this.face = Math.atan2(p.y - this.y, p.x - this.x);
    E.drawChar(ctx, this.x, this.y, {
      body: this.color, hair: this.hair, scale: child ? 0.66 : (this.id === 'garrick' ? 1.08 : 1), face: this.face, t: this.t, moving: false,
      trim: this.id === 'sable' ? '#c8323c' : null,
      extra: this.id === 'sable' ? (c, s) => { c.fillStyle = '#16121f'; c.beginPath(); c.moveTo(-10 * s, -34 * s); c.lineTo(0, -54 * s); c.lineTo(10 * s, -34 * s); c.closePath(); c.fill(); } : null,
    });
    // Quest marker.
    const mark = g.npcMarker(this.id);
    if (mark) {
      const y = this.y - (child ? 40 : 52) + Math.sin(g.t * 4) * 3;
      if (AB.Sys) { AB.Sys.marker(ctx, this.x, y - 12, mark, g.t); return; }
      ctx.font = '800 16px Almendra, Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#000'; ctx.fillText(mark, this.x + 1, y + 1);
      ctx.fillStyle = mark === '!' ? '#e8b04a' : '#c8323c'; ctx.fillText(mark, this.x, y);
    }
  };

  AB.Ent = E;
})();
