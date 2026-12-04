// Aetherbound: new creatures added on top of each chapter's own cast, without touching the chapter scripts.
// The Ash Goblin (green, red and blue skins) roams from chapter 3 on; the Ash Imp, a small fire caster that keeps
// its distance, from chapter 4 on. Both are drawn with rigged Bestiary models (see render3d.js, CREDITS.md).
(function () {
  const AB = window.AB;
  const goblin = { name: 'Ash Goblin', lvl: 13, hp: 118, dmg: 16, speed: 98, aggro: 205, xp: 30, color: '#6b7a3a', r: 14, kind: 'goblin' };
  Object.assign(AB.ENEMIES, {
    ashgoblin: goblin,
    ashgoblinR: Object.assign({}, goblin, { lvl: 17, hp: 165, dmg: 21, speed: 102, xp: 42, color: '#8a3a32' }),
    ashgoblinB: Object.assign({}, goblin, { lvl: 22, hp: 210, dmg: 26, speed: 106, xp: 56, color: '#33557a' }),
    ashimp: { name: 'Ash Imp', lvl: 17, hp: 120, dmg: 19, speed: 108, aggro: 235, xp: 44, color: '#a8402e', r: 13, kind: 'imp', ranged: true, boltColor: '#ff8a3a' },
  });

  // small groups per chapter, in tiles; each spot is nudged onto open ground when placed
  const GROUPS = {
    3: [['ashgoblin', 55, 33], ['ashgoblin', 57, 34], ['ashgoblin', 70, 33], ['ashgoblin', 71, 35], ['ashgoblin', 69, 36]],
    4: [['ashgoblinR', 64, 24], ['ashgoblinR', 66, 25], ['ashgoblin', 65, 27], ['ashimp', 74, 33], ['ashimp', 70, 37]],
    5: [['ashgoblinR', 56, 30], ['ashgoblinB', 58, 31], ['ashimp', 66, 38], ['ashgoblinR', 60, 24]],
    6: [['ashgoblinB', 45, 30], ['ashgoblinB', 47, 32], ['ashimp', 52, 28], ['ashimp', 60, 20]],
  };

  function addGroups() {
    const C = AB.Chapters, G = AB.Game, E = AB.Ent, T = 32;
    if (!C || !G || !E || !E.Enemy || !G.enemies) return;
    const id = String(C.currentId && C.currentId());
    (GROUPS[id] || []).forEach(([t, x, y]) => {
      let px = (x + 0.5) * T, py = (y + 0.5) * T;
      if (E.freeSpot) [px, py] = E.freeSpot(px, py, AB.ENEMIES[t].r);
      G.enemies.push(new E.Enemy(t, px, py));
    });
  }

  function hook() {
    const C = AB.Chapters; if (!C || !C.spawnActors || C.spawnActors._creatures) return;
    const orig = C.spawnActors;
    C.spawnActors = function () { const r = orig.apply(this, arguments); try { addGroups(); } catch (e) { console.warn('creatures', e); } return r; };
    C.spawnActors._creatures = true;
  }
  hook();
  AB.Creatures = { GROUPS, hook };
})();
