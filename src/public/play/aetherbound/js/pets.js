// Aetherbound: village pets. Dogs and cats roam the towns and quiet corners of every chapter, near the
// villagers and away from monsters. Walk up and press the talk key (E, or tap USE) to pet one: hearts, a wag
// or a purr, a soft sound, and the animal trots after you for a little while before wandering home again.
// Pets are not solid and never stop the player; they steer round walls with the same collision as everyone else.
// Everything hooks in from here (placing them, the prompt, the use key), so no chapter or combat code changes.
(function () {
  const AB = window.AB;
  const LOOKS = {
    dog: [
      { name: 'dog', look: { body: '#b07a48', light: '#f0dcc0' } },
      { name: 'dog', look: { body: '#3a3236', light: '#f0ece4', spot: '#f0ece4' } },
      { name: 'dog', look: { body: '#d8b47a', light: '#fbf0dc', ear: '#9a6a3a' } },
      { name: 'dog', look: { body: '#6a4a36', light: '#c8a07a' } },
    ],
    cat: [
      { name: 'cat', look: { body: '#d8894a', stripe: '#a85a2a' } },
      { name: 'cat', look: { body: '#7a7a84', stripe: '#55555e' } },
      { name: 'cat', look: { body: '#2e2a30', light: '#e8e4dc' } },
      { name: 'cat', look: { body: '#efe6d6', stripe: '#c89a6a', light: '#ffffff' } },
    ],
  };
  // no pets beside the frozen pillar, the memory echo or the dying (they are not people you'd find a dog with)
  const SKIP = new Set(['pillar03', 'memoryEcho', 'mara', 'kaydenFrozen']);
  const SPEED = { dog: 64, cat: 46 }, HOME_R = 90, PET_R = 42;
  const P = { list: [], LOOKS };
  let seed = 1;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  // ------------------------------------------------------------ spawning
  function spawn() {
    const C = AB.Chapters, G = AB.Game, E = AB.Ent, W = AB.World;
    P.list = [];
    if (!C || !G || !E || !G.npcs) return;
    const id = String(C.currentId && C.currentId());
    seed = 7 + [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 0) % 9973; const base = seed;
    const foes = G.enemies || [];
    // safe villagers: visible, and well clear of every monster at the start of the chapter
    const safe = G.npcs.filter(n => n.visible !== false && !SKIP.has(n.id) && foes.every(e => Math.hypot(e.x - n.x, e.y - n.y) > 300));
    const anchors = [];
    for (const n of safe) { if (anchors.every(a => Math.hypot(a.x - n.x, a.y - n.y) > 120)) anchors.push(n); if (anchors.length >= 4) break; }
    // few or no villagers about (the first chapter, the Ostrel alleys): the town well and the start of the zone
    // are always quiet ground
    if (anchors.length < 3 && W) [W.well, W.HOME].forEach(o => {
      if (o && anchors.length < 3 && foes.every(e => Math.hypot(e.x - o.x, e.y - o.y) > 300) && anchors.every(a => Math.hypot(a.x - o.x, a.y - o.y) > 120)) anchors.push({ id: o === W.well ? 'well' : 'home', x: o.x, y: o.y });
    });
    anchors.forEach((n, i) => {
      const kind = (i + base) % 2 ? 'dog' : 'cat', L = LOOKS[kind][Math.floor(rnd() * LOOKS[kind].length)];
      const a = rnd() * Math.PI * 2;
      let x = n.x + Math.cos(a) * 44, y = n.y + Math.sin(a) * 44;
      if (E.freeSpot) [x, y] = E.freeSpot(x, y, 8);
      if (W && W.inWater && W.inWater(x, y)) return;
      P.list.push({ kind, name: L.name, look: L.look, x, y, hx: x, hy: y, tx: x, ty: y, face: rnd() < 0.5 ? 0 : Math.PI,
        mode: 'idle', modeT: 0.5 + rnd() * 2, lookT: 1 + rnd() * 2, happyT: 0, followT: 0, t: rnd() * 9, moving: false, npc: n.id, id: id + ':' + i });
    });
  }

  // ------------------------------------------------------------ behaviour
  function nearPet(px, py) {
    let best = null, bd = PET_R;
    for (const q of P.list) { const d = Math.hypot(q.x - px, q.y - py); if (d < bd) { bd = d; best = q; } }
    return best;
  }
  function pickTarget(q) {
    for (let k = 0; k < 6; k++) {
      const a = rnd() * Math.PI * 2, r = 20 + rnd() * HOME_R;
      const x = q.hx + Math.cos(a) * r, y = q.hy + Math.sin(a) * r, W = AB.World;
      if (W && W.solidAt && W.solidAt(x, y, 8)) continue;
      if (W && W.inWater && W.inWater(x, y)) continue;
      q.tx = x; q.ty = y; return true;
    }
    return false;
  }
  // which way is open: a pet that comes to rest turns its back on any wall right in front of its nose
  function openFace(q) {
    const W = AB.World; if (!W || !W.solidAt) return;
    if (W.solidAt(q.x + Math.cos(q.face) * 14, q.y + Math.sin(q.face) * 14, 4)) q.face += Math.PI;
  }
  function rest(q) {
    q.mode = rnd() < (q.kind === 'cat' ? 0.55 : 0.4) ? 'sit' : 'idle';
    q.modeT = q.mode === 'sit' ? 4 + rnd() * 6 : 1.5 + rnd() * 3; q.lookT = 0.8 + rnd() * 2; openFace(q);
  }
  function step(q, dt, p) {
    const E = AB.Ent;
    q.t += dt; q.moving = false;
    if (q.happyT > 0) { q.happyT -= dt; if (q.happyT <= 0) { q.mode = 'follow'; q.followT = 6; } return; }
    const pd = Math.hypot(p.x - q.x, p.y - q.y);
    let tx = q.tx, ty = q.ty, sp = SPEED[q.kind];
    if (q.mode === 'follow' || q.mode === 'greet') {
      q.followT -= dt;
      if (q.followT <= 0 || pd > 260) { q.mode = 'walk'; q.tx = q.hx; q.ty = q.hy; q.modeT = 0; }
      else if (pd < 34) { q.face = Math.atan2(p.y - q.y, p.x - q.x); if (q.mode === 'greet') { q.mode = 'idle'; q.modeT = 3; } return; }
      else { tx = p.x - (p.x - q.x) / pd * 26; ty = p.y - (p.y - q.y) / pd * 26; sp *= pd > 90 ? 1.9 : 1.3; }
    } else {
      q.modeT -= dt;
      if (q.mode === 'walk') {
        if (Math.hypot(q.tx - q.x, q.ty - q.y) < 6 || q.modeT < -6) rest(q);
      } else {
        // resting: watch the player when they're close, otherwise glance about now and then
        q.lookT = (q.lookT || 0) - dt;
        if (pd < 130) q.face = Math.atan2(p.y - q.y, p.x - q.x);
        else if (q.lookT <= 0) { q.face += Math.PI; openFace(q); q.lookT = 1.5 + rnd() * 3; }
        // a dog that notices you standing nearby sometimes trots over to say hello (once in a while)
        if (q.kind === 'dog' && pd < 150 && pd > 50 && (q.greetCd || 0) <= q.t && rnd() < dt * 0.35) { q.mode = 'greet'; q.followT = 4; q.greetCd = q.t + 20; return; }
        if (q.modeT <= 0) { if (pickTarget(q)) { q.mode = 'walk'; q.modeT = 0; } else q.modeT = 1; }
      }
      if (q.mode !== 'walk') return;
    }
    const dx = tx - q.x, dy = ty - q.y, d = Math.hypot(dx, dy);
    if (d < 2) return;
    const v = Math.min(d, sp * dt), ox = q.x, oy = q.y;
    E.moveBody(q, dx / d * v, dy / d * v, 6);
    if (Math.hypot(q.x - ox, q.y - oy) < v * 0.3 && q.mode === 'walk') q.modeT -= dt * 4;   // stuck on a wall: give up sooner
    q.face = Math.atan2(dy, dx); q.moving = Math.hypot(q.x - ox, q.y - oy) > 0.01;
  }


  function pet(q) {
    const E = AB.Ent, AU = AB.Audio;
    q.mode = 'happy'; q.happyT = 1.6; q.followT = 0; q.tx = q.x; q.ty = q.y;
    const p = AB.Game.player; if (p) q.face = Math.atan2(p.y - q.y, p.x - q.x);
    if (E) {
      [0, 0.25, 0.5].forEach((dl, i) => setTimeout(() => E.float(q.x + (i - 1) * 8, q.y - 22 - i * 4, '♥', '#ff7a9a'), dl * 1000));
      if (E.burst) E.burst(q.x, q.y - 10, 'rgba(255,140,170,0.85)', 8, 40, 0.6);
    }
    if (AU && AU.sfx) AU.sfx(q.kind === 'dog' ? 'pop' : 'pick', 0.35);
  }

  function playing() {
    const G = AB.Game, U = AB.UI;
    return G && G.state === 'play' && !G.paused && G.player && !(U.dialogueActive && U.dialogueActive()) && !(U.ledgerOpen && U.ledgerOpen()) && !(U.offerOpen && U.offerOpen());
  }
  // pets keep the game's own clock (G.t), so they pause with it, slow with hit-stop and keep pace on a slow machine
  let lastT = null;
  function loop() {
    requestAnimationFrame(loop);
    watch();
    const G = AB.Game, gt = G ? G.t || 0 : 0, dt = lastT == null ? 0 : Math.min(0.1, Math.max(0, gt - lastT)); lastT = gt;
    if (!playing() || !dt) return;
    const p = AB.Game.player;
    P.list.forEach(q => step(q, dt, p));
  }
  // every way into a chapter (new game, chapter picker, a saved game, the epilogue) hands the game a fresh
  // villager list; a new list means a new place, so the pets are placed again
  let lastNpcs = null;
  function watch() {
    const G = AB.Game, W = AB.World; if (!G || !G.npcs || !G.player) return;
    const key = [G.npcs, W && W.colliders];
    if (lastNpcs && key.every((k, i) => k === lastNpcs[i])) return;
    lastNpcs = key; try { spawn(); } catch (e) { console.warn('pets', e); }
  }
  requestAnimationFrame(loop);

  // ------------------------------------------------------------ hooks: the prompt and the use key
  // The game shows its own prompt for villagers, herbs and caches and passes null when nothing is near; only
  // then does a nearby pet take the prompt and the use key, so talking and gathering always come first.
  let petPrompt = false;
  function hook() {
    const U = AB.UI, I = AB.Input;
    if (U && U.prompt && !U.prompt._pets) {
      const orig = U.prompt;
      U.prompt = function (t) {
        petPrompt = false;
        if (!t && playing()) {
          const p = AB.Game.player, q = nearPet(p.x, p.y);
          if (q && q.happyT <= 0) { petPrompt = true; return orig.call(this, `${I && I.touch ? 'Tap USE' : 'E'} · Pet the ${q.name}`); }
        }
        return orig.apply(this, arguments);
      };
      U.prompt._pets = true;
    }
    if (I && I.take && !I.take._pets) {
      const orig = I.take;
      I.take = function (a) {
        const v = orig.apply(this, arguments);
        if (v && a === 'use' && petPrompt && playing()) {
          const p = AB.Game.player, q = nearPet(p.x, p.y);
          if (q) { petPrompt = false; pet(q); return false; }
        }
        return v;
      };
      I.take._pets = true;
    }
  }
  hook();
  Object.assign(P, { spawn, pet, hook, nearPet });
  AB.Pets = P;
})();
