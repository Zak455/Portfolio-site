// Aetherbound: Chapters 2 Part 2 through 6, Reverse-Write interactions, and the 3 endings.
(function () {
  const T = AB.TILE, W = AB.World, L = AB.Ledger, U = AB.UI, E = AB.Ent, AU = AB.Audio;
  const C = {};
  AB.Chapters = C;

  const S = () => L.S;
  const Q = id => S().quests[id];
  const mmss = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

  C.isManaged = function () {
    const s = S();
    return !!s.flags.epilogue || (s.chapter || 1) >= 3 || ((s.chapter || 1) === 2 && (s.part || 1) >= 2);
  };

  C.currentId = function () {
    const s = S();
    if (s.flags.epilogue) return 'epilogue';
    if ((s.chapter || 1) === 2) return (s.part || 1) >= 2 ? '2p2' : '2p1';
    return String(s.chapter || 1);
  };

  function startQuest(id) {
    if (S().quests[id]) return;
    S().quests[id] = 'active';
    const q = AB.QUESTS.find(x => x.id === id);
    if (q) U.log(`New ${q.kind === 'Directive' ? 'Directive' : 'quest'}: ${q.title}`, q.kind === 'Directive' ? 'warn' : 'new');
    L.save();
  }
  function finishQuest(id) {
    if (S().quests[id] === 'done') return;
    S().quests[id] = 'done';
    const q = AB.QUESTS.find(x => x.id === id);
    if (q) U.log(`Complete: ${q.title}`, 'title');
    if (q && q.kind === 'Directive') {
      S().statPts++;
      U.log('Directive reward: +1 stat point', 'level');
      if (S().debt > 0) { S().debt = 0; U.log('Ledger Debt repaid.', 'new'); }
    }
    AU.sfx('level');
    L.save();
  }

  function applyJumpPreset(chId) {
    const s = S();
    const presets = {
      '2p1': { lvl: 7, pts: 4, wt: 1, sk: 3, sci: 2, abs: ['appraise', 'aquaDash'], flags: { swordUp: true, hatchet: true, wellClean: true } },
      '2p2': { lvl: 10, pts: 3, wt: 1, sk: 5, sci: 2, abs: ['appraise', 'aquaDash', 'keenEdge'], flags: { swordUp: true, hatchet: true, wellClean: true } },
      '3':   { lvl: 14, pts: 4, wt: 2, sk: 7, sci: 3, abs: ['appraise', 'aquaDash', 'keenEdge'], flags: { swordUp: true, hatchet: true, wellClean: true, stagDead: true }, titles: { steelBearer: true } },
      '4':   { lvl: 18, pts: 4, wt: 2, sk: 9, sci: 4, abs: ['appraise', 'aquaDash', 'keenEdge', 'bloodSense'], flags: { swordUp: true, hatchet: true, wellClean: true, stagDead: true, reverseWrite: true, mara1Dead: true }, titles: { steelBearer: true, archiveBreaker: true } },
      '5':   { lvl: 22, pts: 4, wt: 3, sk: 11, sci: 5, abs: ['appraise', 'aquaDash', 'keenEdge', 'bloodSense', 'secondWind'], flags: { swordUp: true, hatchet: true, wellClean: true, stagDead: true, reverseWrite: true, mara1Dead: true, lindDead: true }, titles: { steelBearer: true, archiveBreaker: true, ashWalker: true } },
      '6':   { lvl: 25, pts: 4, wt: 3, sk: 13, sci: 6, abs: ['appraise', 'aquaDash', 'keenEdge', 'bloodSense', 'secondWind', 'splitBolt'], flags: { swordUp: true, hatchet: true, wellClean: true, stagDead: true, reverseWrite: true, mara1Dead: true, lindDead: true, mara2Dead: true }, titles: { steelBearer: true, archiveBreaker: true, ashWalker: true, bridgeKeeper: true } },
    };
    const p = presets[chId];
    if (!p) return;
    s.level = p.lvl; s.statPts = p.pts; s.weaponTier = p.wt;
    s.stats = { str: 3 + Math.floor(p.lvl * 0.4), agi: 3 + Math.floor(p.lvl * 0.25), int: 4 + Math.floor(p.lvl * 0.45), vit: 3 + Math.floor(p.lvl * 0.4) };
    Object.keys(s.skills).forEach(k => {
      s.skills[k].unlocked = true;
      s.skills[k].lvl = k === 'science' ? p.sci : p.sk;
    });
    s.abilities = [...p.abs];
    s.flags = Object.assign({}, p.flags);
    s.titles = Object.assign({ reborn: true, physician: true, wolfbane: true }, p.titles || {});
    s.title = Object.keys(s.titles)[Object.keys(s.titles).length - 1];
    s.quests = {};
    if (chId === '2p1') {
      ['q_walk', 'q_water', 'q_sword', 'q_hesk', 'q_slime', 'q_fever', 'q_mira'].forEach(id => s.quests[id] = 'done');
      s.quests.q2_letter = 'active';
    }
  }

  C.setupChapter = function (chId, opts) {
    opts = opts || {};
    const s = S(), G = AB.Game;
    if (opts.fromJump) {
      const keepUnlock = L.unlockedChapters();
      L.wipe();
      Object.assign(S(), { unlockedCh: keepUnlock });
      applyJumpPreset(chId);
    }
    if (chId === '2p1' && G.beginChapter2Jump) {
      L.unlockChapter('2p1');
      return G.beginChapter2Jump();
    }
    const cur = S();
    if (chId === 'epilogue') {
      cur.chapter = 6; cur.part = 1; cur.age = 24; cur.zone = 'thornwick';
      cur.unwritten = true; cur.ending = 'livingInk'; cur.flags.epilogue = true;
      cur.quests = Object.assign(cur.quests, { q6_monolith: 'done' });
      cur.pos = null; cur.hp = L.maxHp(); cur.mp = L.maxMp();
      W.loadZone('thornwick', { epilogue: true });
      if (AB.R3 && AB.R3.ok) { AB.R3.rebuildZone(); AB.R3.reset(); }
      G.player = new E.Player(W.HOME.x, W.HOME.y);
      G.npcs = (AB.ZONE_NPCS.thornwick_epilogue || []).map(d => new E.NPC(d));
      G.enemies = []; G.bolts = []; G.enemyBolts = []; G.rings = [];
      G.state = 'play'; G.alive = true;
      document.body.classList.add('unwritten');
      document.getElementById('end').hidden = true;
      document.getElementById('title').hidden = true;
      document.getElementById('hud').hidden = false;
      document.getElementById('touch').hidden = false;
      document.getElementById('titleTag').textContent = 'EPILOGUE · UNWRITTEN';
      document.title = 'Aetherbound · Unwritten';
      AU.ambience('forest'); AU.music('epilogue');
      U.updateHud();
      if (AB.Epi) AB.Epi.begin(opts);
      const epLines = () => U.showDialogue([
        { who: 'Kayden', thought: true, text: 'Mother can wait a little. There are people I owe a proper morning.' },
        { who: 'Mira Break', text: 'Kay! Mother says breakfast is when everyone is home. Do not take all day!' },
        { who: 'Kayden', thought: true, text: 'Out of habit I reach for the Ledger. Tab. Only my journal opens now, in my own handwriting.' },
      ]);
      L.save();
      if (!opts.loaded && C.playFilm('ep', () => setTimeout(epLines, 400))) return;
      U.banner('THE LAST MORNING', 'Thornwick, the first morning without the Ledger.', 4800);
      setTimeout(epLines, 1000);
      return;
    }

    const meta = AB.CHAPTERS.find(c => c.id === chId) || AB.CHAPTERS[0];
    cur.chapter = meta.ch; cur.part = meta.part; cur.age = meta.age; cur.zone = meta.zone;
    cur.flags.epilogue = false; cur.unwritten = false;
    document.body.classList.remove('unwritten');
    if (!opts.fromJump && !opts.loaded) {
      cur.statPts += 2;
      if (chId === '2p2') cur.flags.ch2Part2Intro = true;
    }
    // Continue puts you back where you saved, not at the chapter start
    const savedPos = opts.loaded && cur.pos && cur.zone === meta.zone ? cur.pos : null;
    cur.pos = null; cur.hp = L.maxHp(); cur.mp = L.maxMp();
    L.unlockChapter(chId);

    W.loadZone(meta.zone, { siege: chId === '5' });
    if (AB.R3 && AB.R3.ok) { AB.R3.rebuildZone(); AB.R3.reset(); }
    const okPos = savedPos && isFinite(savedPos.x) && isFinite(savedPos.y) && !(W.solidAt && W.solidAt(savedPos.x, savedPos.y, 8));
    G.player = okPos ? new E.Player(savedPos.x, savedPos.y) : new E.Player(W.HOME.x, W.HOME.y);
    C.spawnActors();
    G.bolts = []; G.enemyBolts = []; G.rings = [];
    G.state = 'play'; G.alive = true;
    document.getElementById('end').hidden = true;
    document.getElementById('title').hidden = true;
    document.getElementById('hud').hidden = false;
    document.getElementById('touch').hidden = false;
    document.getElementById('titleTag').textContent = meta.tag;
    document.title = `Aetherbound · ${meta.title}`;
    AU.ambience(meta.zone === 'archive' ? 'void' : 'forest'); AU.music(AU.musicFor(chId, meta.zone));
    initChapterQuests(chId);
    U.updateHud();
    L.save();
    const film = { '2p2': 'c2p2', '3': 'c3', '4': 'c4', '5': 'c5', '6': 'c6' }[chId];
    if (film && !opts.loaded && C.playFilm(film, () => showChapterIntro(chId, true))) return;
    showChapterIntro(chId);
  };

  // Plays a chapter film in the same 3D cinematic style as the opening, then hands back to play.
  // Returns false (and does nothing) when there is no film for that id.
  C.playFilm = function (id, after) {
    const G = AB.Game, F = AB.Film;
    if (!F || !F.has(id)) return false;
    const el = (x) => document.getElementById(x);
    el('hud').hidden = true; el('touch').hidden = true; el('btnSkip').hidden = false;
    G.state = 'cutscene2';
    F.play(id, () => {
      el('btnSkip').hidden = true; el('hud').hidden = false; el('touch').hidden = false;
      G.state = 'play';
      after && after();
    });
    return true;
  };

  function initChapterQuests(chId) {
    if (chId === '2p2' && !Q('q2_fort')) S().quests.q2_fort = 'active';
    if (chId === '3' && !Q('q3_ostrel')) S().quests.q3_ostrel = 'active';
    if (chId === '4' && !Q('q4_nadia')) S().quests.q4_nadia = 'active';
    if (chId === '5' && !Q('q5_siege')) S().quests.q5_siege = 'active';
    if (chId === '6' && !Q('q6_echo')) S().quests.q6_echo = 'active';
  }

  function showChapterIntro(chId, afterFilm) {
    const banner = afterFilm ? () => {} : U.banner;
    const delay = afterFilm ? 400 : 800;
    if (chId === '2p2') {
      banner('GREYHOLLOW · AGE 12', 'The north march fort and the blighted mines', 4200);
      setTimeout(() => U.showDialogue([
        { who: 'Kayden', thought: true, text: 'Ash falls with the snow up here. You cannot tell which is which until it lands on your tongue.' },
        { who: 'Kayden', thought: true, text: 'Father rode ahead to the fort. He will want a report, not a hug.' },
      ]), delay);
    } else if (chId === '3') {
      banner('OSTREL · AGE 15', 'Three years after Greyhollow', 4200);
      setTimeout(() => U.showDialogue([
        { who: 'Kayden', thought: true, text: 'Three years carrying Father\'s sword. When I am away too long, people start forgetting Mira. Even Mother pauses before she says her name.' },
        { who: 'Kayden', thought: true, text: 'Sable\'s bookshop is in the West Alley, just off the plaza. Nine years since she left. I came, like she asked.' },
      ]), delay);
    } else if (chId === '4') {
      banner('THE ASH ROADS · AGE 18', 'Six years since Thornwick. The march is fraying.', 4200);
      setTimeout(() => U.showDialogue([
        { who: 'Kayden', thought: true, text: 'Since Ostrel I can feel the Ledger under everything, like stitches under skin.' },
        { who: 'Kayden', thought: true, text: 'Her camp is to the southwest. If she was on that bus, she saw what I did.' },
      ]), delay);
    } else if (chId === '5') {
      banner('THE PRUNING · AGE 21', 'Thornwick under ash-crimson skies', 4400);
      setTimeout(() => U.showDialogue([
        { who: 'Kayden', thought: true, text: 'Red script rains over the eastern woods. The Order marches under it, and they are marching on my home.' },
        { who: 'Mira Break', text: 'Kay! You are late! Hold the bridge with me, then we push them all the way back to the Stone Circle!' },
      ]), delay);
    } else if (chId === '6') {
      banner('THE ROOT ARCHIVE · AGE 24', 'Inside the void of floating pages', 4600);
      setTimeout(() => U.showDialogue([
        { who: 'Kayden', thought: true, text: 'Twenty-four years ago, between one life and the next, I floated here. I was too scared to look down.' },
        { who: 'Sable Vorne', text: 'Your first page is just ahead, on the bridge path. Read it, Kayden. Then help me rewrite the three Root Seals.' },
      ]), delay);
    }
  }

  C.spawnActors = function () {
    const G = AB.Game, id = C.currentId();
    if (id === 'epilogue') {
      G.npcs = (AB.ZONE_NPCS.thornwick_epilogue || []).map(d => new E.NPC(d));
      G.enemies = [];
      return;
    }
    if (id === '2p2') {
      G.npcs = AB.ZONE_NPCS.greyhollow.map(d => new E.NPC(d));
      G.enemies = [
        ['miner', 35, 14], ['wisp', 41, 13], ['miner', 44, 15], ['wisp', 47, 14],
        ['miner', 50, 10], ['wisp', 57, 15], ['blightwolf', 64, 32],
      ].map(([t, x, y]) => new E.Enemy(t, (x + 0.5) * T, (y + 0.5) * T));
    } else if (id === '3') {
      G.npcs = AB.ZONE_NPCS.ostrel.map(d => new E.NPC(d));
      G.enemies = [
        ['warden', 46, 27], ['warden', 52, 30], ['archivist', 62, 28], ['warden', 66, 34],
        ['archivist', 72, 40], ['warden', 78, 30],
      ].map(([t, x, y]) => new E.Enemy(t, (x + 0.5) * T, (y + 0.5) * T));
    } else if (id === '4') {
      G.npcs = AB.ZONE_NPCS.ashroads.map(d => new E.NPC(d));
      G.enemies = [
        ['enforcer', 60, 27], ['enforcer', 63, 19], ['golem', 66, 32], ['enforcer', 72, 38], ['golem', 78, 30],
      ].map(([t, x, y]) => new E.Enemy(t, (x + 0.5) * T, (y + 0.5) * T));
    } else if (id === '5') {
      G.npcs = AB.ZONE_NPCS.thornwick_siege.map(d => new E.NPC(d));
      G.enemies = [
        ['warden', 50, 20], ['blightwolf', 52, 23], ['archivist', 55, 21], ['warden', 58, 27],
        ['blightwolf', 62, 31], ['warden', 65, 35], ['archivist', 69, 39],
      ].map(([t, x, y]) => new E.Enemy(t, (x + 0.5) * T, (y + 0.5) * T));
    } else if (id === '6') {
      G.npcs = AB.ZONE_NPCS.archive.map(d => new E.NPC(d));
      G.enemies = [
        ['redactor', 39, 16], ['redactor', 41, 48], ['redactor', 58, 30], ['redactor', 63, 13],
      ].map(([t, x, y]) => new E.Enemy(t, (x + 0.5) * T, (y + 0.5) * T));
    }
  };

  C.npcMarker = function (id) {
    const cur = C.currentId(), f = S().flags;
    if (cur === '2p2') {
      if (id === 'garrick' && (Q('q2_fort') === 'active' || (Q('q2_mines') === 'active' && (f.mineKills || 0) >= 5))) return Q('q2_fort') === 'active' ? '!' : '?';
    } else if (cur === '3') {
      if (id === 'sable' && Q('q3_ostrel') === 'active') return '!';
      if (id === 'pillar03' && Q('q3_vault') === 'active') return '!';
    } else if (cur === '4') {
      if (id === 'nadia' && Q('q4_nadia') === 'active') return '!';
      if (id === 'sable' && Q('q4_anchor') === 'active') return '?';
    } else if (cur === '5') {
      if (id === 'miraAdult' && Q('q5_siege') === 'active' && (f.siegeKills || 0) >= 6) return '?';
    } else if (cur === '6') {
      if (id === 'memoryEcho' && Q('q6_echo') === 'active') return '!';
      if (id === 'sable' && Q('q6_anchors') === 'active' && (f.rootSeals || 0) >= 3) return '?';
    }
    return null;
  };

  C.questProgress = function (id) {
    const f = S().flags;
    if (id === 'q2_fort') return 'Talk to Garrick Break at the fort.';
    if (id === 'q2_mines') { const n = Math.min(5, f.mineKills || 0); return n >= 5 ? 'Done. Report back to Garrick.' : `Mine approaches cleared: ${n} / 5`; }
    if (id === 'q2_stag') return 'Cross the east bridge into the blighted wood and slay the Hollow Stag.';
    if (id === 'q3_ostrel') return 'Talk to Sable Vorne in Ostrel West Alley.';
    if (id === 'q3_dir') { const n = Math.min(4, f.calKills || 0); return `Order Wardens engaged: ${n} / 4 · ${mmss(f.dirLeft)} left`; }
    if (id === 'q3_vault') return 'Reach the Under-Vault (southeast) and inspect Frozen Pillar 2026-Delta-03.';
    if (id === 'q3_write') return `Reverse-Write [R] shields/seals broken: ${Math.min(3, f.writeCount || 0)} / 3`;
    if (id === 'q3_mara') return 'Defeat Mara Solis near the Under-Vault gate.';
    if (id === 'q4_nadia') return 'Speak with Nadia Okafor at the southwest camp.';
    if (id === 'q4_dir') return 'Resolve the Order confiscation Directive.';
    if (id === 'q4_lind') return 'Cross the canyon and defeat Tomas Lind at the Ash Refinery.';
    if (id === 'q4_anchor') return 'Return to Sable Vorne to make the anchor that keeps Mira\'s name from fading.';
    if (id === 'q5_siege') { const n = Math.min(6, f.siegeKills || 0); return n >= 6 ? 'Bridge held! Talk to Mira Break.' : `Vanguard defeated: ${n} / 6`; }
    if (id === 'q5_directive') return 'Go to the Stone Circle to answer the Final Pruning Directive.';
    if (id === 'q5_mara2') return 'Defeat Mara Solis, Near-Pillar, in the Stone Circle.';
    if (id === 'q6_echo') return 'Inspect ENTRY 2026-Delta-00 on the western Void path.';
    if (id === 'q6_anchors') { const n = Math.min(3, f.rootSeals || 0); return n >= 3 ? 'All 3 Root Seals rewritten! Talk to Sable Vorne.' : `Root Pillar Seals rewritten [R]: ${n} / 3`; }
    if (id === 'q6_monolith') return 'Enter the Root Monolith (southeast) and defeat the High Archivist.';
    return null;
  };

  C.currentQuest = function () {
    const order = ['q2_fort', 'q2_mines', 'q2_stag', 'q3_dir', 'q3_ostrel', 'q3_vault', 'q3_write', 'q3_mara', 'q4_nadia', 'q4_dir', 'q4_lind', 'q4_anchor', 'q5_siege', 'q5_directive', 'q5_mara2', 'q6_echo', 'q6_anchors', 'q6_monolith'];
    for (const id of order) {
      if (Q(id) === 'active') {
        const q = AB.QUESTS.find(x => x.id === id);
        return Object.assign({}, q, { progress: C.questProgress(id) || q.text });
      }
    }
    return null;
  };

  C.questTarget = function () {
    const G = AB.Game, cur = C.currentId();
    if (cur === 'epilogue') return null;
    const n = G.npcs.find(x => C.npcMarker(x.id));
    if (n) return n;
    if (Q('q2_mines') === 'active') return { x: 44 * T, y: 13 * T };
    if (Q('q2_stag') === 'active') return W.CIRCLE;
    if (Q('q3_dir') === 'active') return { x: 50 * T, y: 28 * T };
    if (Q('q3_vault') === 'active') return W.CIRCLE;
    if (Q('q3_write') === 'active') { const s = W.seals.find(x => !x.broken); return s || W.CIRCLE; }
    if (Q('q3_mara') === 'active') return W.CIRCLE;
    if (Q('q4_lind') === 'active') return W.CIRCLE;
    if (Q('q5_siege') === 'active') return { x: 52 * T, y: 21 * T };
    if (Q('q5_directive') === 'active' || Q('q5_mara2') === 'active') return W.CIRCLE;
    if (Q('q6_anchors') === 'active') { const s = W.seals.find(x => !x.broken); return s || W.CIRCLE; }
    if (Q('q6_monolith') === 'active') return W.CIRCLE;
    return null;
  };

  // ---------- Dialogue ----------
  C.talk = function (n, say, K, N) {
    const s = S(), f = s.flags, cur = C.currentId(), LED = text => ({ who: 'LEDGER', text });
    if (cur === 'epilogue') {
      const lines = {
        elowen: 'Look at you. Twenty-four years old, and for the first time your eyes look entirely your own.',
        miraAdult: 'The black trees went quiet this morning, Kay. The river sounds like a river again.',
        hesk: 'Heh. Told you the Ashwood would blink first if we outlasted it.',
        sable: 'No monoliths. No sealed pages. Just ink that lives as long as people remember one another.',
        nadia: 'You pulled that kid off the crosswalk, Kayden. Everything after was survival. You can put the debt down now.',
        villager: 'Strange mornings lately, young Break. Feel like we woke up from a very long ledger.',
      };
      return say([N(lines[n.id] || 'Good morning, Kayden.')]);
    }

    if (n.id === 'garrick' && cur === '2p2') {
      if (Q('q2_fort') === 'active') return say([
        N('You made good time. The blight is rising out of the lower galleries like smoke from a chimney.'),
        N('Clear the approaches past the gorge bridge. Five of whatever crawls out of those shafts. Steel and water both.'),
        K('He fought here before I was born. He has never said one word about it.', true),
      ], () => { finishQuest('q2_fort'); startQuest('q2_mines'); });
      if (Q('q2_mines') === 'active' && (f.mineKills || 0) >= 5) return say([
        N('Good. Now listen. Something older than any wolf climbed out of the quarry last night.'),
        N('The Hollow Stag. If it breaks past the quarry stone ring, it hits the fort and Thornwick behind it.'),
        N('Remember what I told you, boy. Mana runs out. Steel does not.'),
        LED('[DIRECTIVE] Slay the Hollow Stag in the deep quarry. Failure: ???'),
      ], () => { finishQuest('q2_mines'); startQuest('q2_stag'); });
      return say([N('Keep your guard high in the shafts. Ash Wisps strike from range.')]);
    }
    if (n.id === 'bram') return say([N('Half the shift went into the lower drift and came back grey-eyed. Thank the stars your father brought steel.')]);

    if (n.id === 'sable' && cur === '3') {
      if (Q('q3_ostrel') === 'active') return say([
        N('Fifteen, and carrying your father\'s blade. I heard what happened at Greyhollow, Kayden. I am sorry.'),
        K('His sword was the only thing that did not run dry.', true),
        N('You want answers. The Order keeps them under the Citadel, across the east canal. They call it a Pillar.'),
        N('Go look at Entry 2026-Delta-03. See with your own eyes what the Ledger writes when it "completes" a person.'),
        N('Keep your head down crossing the bridge. The Ledger watches Ostrel closer than Thornwick.'),
      ], () => { finishQuest('q3_ostrel'); startQuest('q3_vault'); });
      return say([N('Press [R] to Reverse-Write once you learn the syntax inside the Under-Vault. It strips Order shields cleanly.')]);
    }
    if (n.id === 'pillar03') {
      if (Q('q3_vault') === 'active') return say([
        { who: 'Kayden', thought: true, text: 'A man stands inside the crystal lattice. Red script runs across his skin like veins. He is still breathing.' },
        { who: 'Kayden', thought: true, text: 'His eyes track me, awake and screaming behind glass, while his hands hold up the mountain stone.' },
        LED('[ENTRY 2026-Δ-03] STATUS: Complete. Free will: 0%. Regional integrity: +14%.'),
        K('A leash with write access. Wait. My own status window has a trait like that. Ledger-Marked. No effect.', true),
        K('No effect... because I arrived as a blank page. The link runs both ways. If it can write me, I can write it.', true),
        LED('[EARTHBORN] Archive Literacy unlocked. Reverse-Write [R] bound to Ledger-Marked.'),
      ], () => {
        finishQuest('q3_vault');
        f.reverseWrite = true;
        L.unlockSkill('science');
        L.skillXP('science', 80, { key: 'pillar03' });
        U.updateHud();
        startQuest('q3_write');
      });
      return say([K('Never again. Nobody else gets turned into furniture for this world.', true)]);
    }

    if (n.id === 'nadia' && cur === '4') {
      if (Q('q4_nadia') === 'active') return say([
        N('Hold still. Let me see your eyes. ...Red glint. You are one of us. Keep your voice down. These people have been through enough.'),
        K('You were on the bus. Wednesday night. 23:47. I can still see the clock.'),
        N('Night-shift paramedic, going home. Headlights, glass, and then a ditch in another world, still in my scrubs.'),
        K('I pushed that kid off the crosswalk. The bus swerved because of me. Seven people died because I...'),
        N('Stop. I was at the window, kid. I saw all of it. That driver had half a second, and he swerved for the child you saved. That was not you.'),
        N('Seven deaths is a tragedy. It is not your sentence. Now pick up that water and help me keep these people breathing.'),
        LED('[DIRECTIVE] Confiscate Anomaly Aid. Seize camp rations for Order logistics. Reward: +2 stat points.'),
      ], () => {
        finishQuest('q4_nadia');
        offerDirective4();
      });
      return say([N('Tomas Lind built his refinery east across the canyon. He is stripping ash-ore faster than the land can heal.')]);
    }
    if (n.id === 'sable' && cur === '4') {
      if (Q('q4_anchor') === 'active') return say([
        N('The refinery is silent, and Nadia sent the blood-ink. Give me your hand, Kayden. This will sting.'),
        K('I write Mira\'s name in the margin. Not as a Pillar. Not as property. Just as someone who is loved, and seen.', true),
        LED('[EARTHBORN] Unindexed kin temporarily anchored. Pruning delayed.'),
        N('It will hold her until we get home. Take this blade too, forged in Ostrel. Thornwick is running out of time.'),
      ], () => {
        finishQuest('q4_anchor');
        L.grantTitle('ashWalker');
        s.weaponTier = Math.max(s.weaponTier || 0, 3);
        L.unlockChapter('5');
        showEndScreen('CHAPTER 4 COMPLETE', 'THE ASH ROADS', 'Nadia helped Kayden lay down the ghost of 2026, Tomas Lind\'s refinery is shut, and Mira\'s name holds a temporary anchor. Ahead lies Thornwick, and the war.', 'Chapter 5: The Pruning. Thornwick Under Siege.', '5');
      });
      return say([N('Meet with Nadia first, then shut down Tomas Lind east of the canyon.')]);
    }
    if (n.id === 'refugee') return say([N('The nurse kept half our village alive on boiled water and sheer stubbornness.')]);

    if (cur === '5') {
      if (n.id === 'miraAdult' && Q('q5_siege') === 'active' && (f.siegeKills || 0) >= 6) return say([
        N('The bridge is clear! Look at the Stone Circle, Kay. The sky above it is bleeding red script.'),
        K('It is coming for her. A Pruning. Stay behind me, Mira.'),
      ], () => { finishQuest('q5_siege'); startQuest('q5_directive'); });
      const lines5 = {
        elowen: 'You hold his sword the way he did. Bring your sister home, Kayden. And bring yourself home too.',
        hesk: 'Forty years I have hunted these woods. No Order is taking them from an old man.',
        sable: 'The Stone Circle is where it breaks open. Mara will be waiting there. She always is.',
        nadia: 'Hold the line! We will keep the wounded breathing behind the mill.',
        miraAdult: 'I am not nine anymore, Kay. I do not need saving. I need a partner.',
      };
      return say([N(lines5[n.id] || 'Hold Thornwick!')]);
    }

    if (cur === '6') {
      if (n.id === 'memoryEcho' && Q('q6_echo') === 'active') return say([
        { who: 'Kayden', thought: true, text: 'My page from 2026. My phone, still glowing. Mom\'s last text: "Call me back when you can." I never did.' },
        { who: 'Kayden', thought: true, text: 'The child from the crosswalk grew up. Safe. Every November my mother left flowers at the crossing. In the end, she found peace.' },
        LED('[EARTHBORN] Earth record reconciled. Science +.'),
        K('Thirty-four wasted years, and one second that counted. This life will count for more.', true),
      ], () => {
        finishQuest('q6_echo');
        L.skillXP('science', 120, { key: 'echo2026' });
        startQuest('q6_anchors');
      });
      if (n.id === 'sable' && Q('q6_anchors') === 'active' && (f.rootSeals || 0) >= 3) return say([
        N('All three seals carry your hand now. One thing stands between us and the end: the High Archivist, at the Root Monolith.'),
        K('No more Pillars. No more harvests. Let us finish it.', true),
      ], () => { finishQuest('q6_anchors'); startQuest('q6_monolith'); });
      if (n.id === 'miraAdult') return say([N('Every page in here is someone\'s life. Let us give them back to them.')]);
      if (n.id === 'sable') return say([N('Use Reverse-Write [R] beside each of the three eastern Root Seals, then push to the Monolith.')]);
    }
  };

  // ---------- Directives & Choices ----------
  function offerDirective3() {
    S().flags.dir3Offered = true;
    AU.sfx('glitch');
    U.showDialogue([
      { who: 'LEDGER', text: '[DIRECTIVE] Ostrel test. Defeat 4 Order Wardens within 2:30, or let the Order scan you.' },
      { who: 'LEDGER', text: 'Obey and you grow stronger. Refuse, and the Ledger writes that down too.' },
    ], () => U.showChoice('[LEDGER] Directive', 'Submit or refuse?', 'Complying earns stat power while tightening the Ledger\'s hold.', [
      { key: 'accept', type: 'Comply', name: 'Accept Calibration', desc: 'Hunt 4 Wardens on the Ledger\'s terms (+1 stat point, +1 Compliance).' },
      { key: 'refuse', type: 'Refuse', name: 'Reject Calibration', desc: 'Refuse the Directive (+1 Refusal, your page stays your own).' },
    ], k => {
      if (k === 'accept') {
        S().compliance = (S().compliance || 0) + 1;
        S().flags.calKills = 0; S().flags.dirLeft = 150;
        startQuest('q3_dir');
      } else {
        S().refusals = (S().refusals || 0) + 1;
        S().quests.q3_dir = 'refused';
        U.log('Directive refused. Free will preserved.', 'new');
        L.save();
      }
    }));
  }

  function offerDirective4() {
    U.showChoice('[LEDGER] Directive', 'Confiscate Anomaly Aid?', 'The Ledger orders you to seize Nadia\'s refugee supplies.', [
      { key: 'accept', type: 'Comply', name: 'Confiscate Supplies', desc: 'Seize the triage rations (+2 stat points, +2 Compliance).' },
      { key: 'refuse', type: 'Refuse', name: 'Defend the Camp', desc: 'Refuse the order (+1 Refusal, earn Nadia\'s full trust).' },
    ], k => {
      if (k === 'accept') {
        S().compliance = (S().compliance || 0) + 2;
        S().statPts += 2;
        S().quests.q4_dir = 'done';
        U.log('Supplies seized. +2 stat points. Nadia stares in silence.', 'warn');
      } else {
        S().refusals = (S().refusals || 0) + 1;
        S().quests.q4_dir = 'refused';
        U.log('Directive refused. Nadia nods.', 'new');
      }
      startQuest('q4_lind');
      L.save();
    });
  }

  function triggerFinalDirective() {
    S().flags.finalDirShown = true;
    AU.sfx('glitch');
    U.showDialogue([
      { who: 'LEDGER', text: '[FINAL DIRECTIVE] This land is about to fall. Hand over Mira Break to be erased, and become Pillar 2026-Delta-00 yourself.' },
      { who: 'Kayden', thought: true, text: 'A clean trade. Thornwick spared. Mira erased. And me, a statue holding up the sky forever.' },
    ], () => U.showChoice('[LEDGER] Final Directive', 'Your last choice in Thornwick', 'Accepting seals the Finished Page ending. Refusing forces a battle with Mara Solis.', [
      { key: 'accept', type: 'Comply', name: 'The Finished Page', desc: 'Give in and become a Pillar. Thornwick is saved at once, but Mira is erased.' },
      { key: 'refuse', type: 'Refuse', name: 'Refuse and Break the Gate', desc: 'Fight Mara Solis, keep Mira, and tear open the Root Archive.' },
    ], k => {
      if (k === 'accept') {
        S().compliance = (S().compliance || 0) + 2;
        S().ending = 'finishedPage';
        L.save();
        showEndScreen('ENDING 1 · THE FINISHED PAGE', 'STATUS: COMPLETE', 'Thornwick stands untouched inside gilded red script. Mira lives, safe and watched. High in Ostrel\'s tower, Kayden Break breathes silently behind glass, his free will overwritten to zero.', 'Dark Alternate Ending · Rewind to Stone Circle to defy the Ledger.', 'rewind5');
      } else {
        S().refusals = (S().refusals || 0) + 1;
        finishQuest('q5_directive');
        startQuest('q5_mara2');
        const G = AB.Game;
        const m = new E.Enemy('mara2', W.CIRCLE.x - 30, W.CIRCLE.y + 20);
        m.aware = true; G.enemies.push(m);
        AU.sfx('howl'); U.banner('MARA SOLIS, NEAR-PILLAR', '2026-Delta-01 · Break her shield with [R]', 3200);
      }
    }));
  }

  function triggerRootEndingChoice() {
    const canLivingInk = S().skills.science.lvl >= 4 || (S().flags.rootSeals || 0) >= 3;
    const opts = [];
    if (canLivingInk) {
      opts.push({ key: 'living', type: 'Archive Literacy', name: 'Write with Living Ink (True Ending)', desc: 'Spread the Archive into living memory. Mira is saved, the harvests end, and you become Unwritten.' });
    }
    opts.push({ key: 'shatter', type: 'Force', name: 'Shatter the Monolith', desc: 'Smash the Root Monolith without rewriting it. The Ledger then starts erasing people on its own.' });
    U.showChoice('THE ROOT MONOLITH', 'Rewrite or Shatter?', canLivingInk ? 'Your Science (Archive Literacy) unlocked Living Ink.' : 'You lack Archive Literacy to safely rewrite the schema.', opts, k => {
      if (k === 'living') {
        finishQuest('q6_monolith');
        L.grantTitle('unwritten');
        S().title = 'unwritten';
        S().unwritten = true;
        S().ending = 'livingInk';
        L.save();
        showEndScreen('TRUE ENDING · LIVING INK', 'UNWRITTEN', 'The monolith dissolves into ten thousand living voices. Reality holds, anchored by memory instead of captive Pillars. Mira breathes free, Earth harvests end forever, and Kayden\'s System page wipes clean.', 'Walk Thornwick free of the Ledger.', 'epilogue');
      } else {
        S().ending = 'reconciled';
        L.save();
        showEndScreen('ENDING 2 · RECONCILED', 'UNWRITTEN BY FORCE', 'Without a schema rewrite, shattering the Monolith triggers automatic pruning across orphaned lines. The Ledger dies, the world survives scarred, and Mira Break vanishes into silent ash.', 'Dark Alternate Ending · Retry Chapter 6 to unlock Living Ink.', 'rewind6');
      }
    });
  }

  function showEndScreen(tag, h, p, next, nextActionId) {
    const G = AB.Game, s = S();
    G.state = 'end';
    C._nextAction = nextActionId;
    const sk = Object.keys(s.skills).filter(k => s.skills[k].unlocked).map(k => `${AB.SKILLS[k].name} ${s.skills[k].lvl}`).join(' · ');
    const kills = Object.values(s.bestiary || {}).reduce((a, b) => a + b, 0);
    document.getElementById('endTag').textContent = tag;
    document.getElementById('endH').textContent = h;
    document.getElementById('endP').textContent = p;
    document.getElementById('endNext').textContent = next;
    const btn = document.getElementById('btnCh2');
    const labels = {
      '2p2': 'Begin Chapter 2 · Part 2: Greyhollow',
      '3':   'Begin Chapter 3: Ostrel',
      '4':   'Begin Chapter 4: The Ash Roads',
      '5':   'Begin Chapter 5: The Pruning',
      '6':   'Begin Chapter 6: Unwritten',
      'epilogue': 'Wake in Thornwick (Epilogue)',
      'rewind5': 'Rewind to Stone Circle (Ch 5)',
      'rewind6': 'Retry Chapter 6 (Root Archive)',
    };
    btn.textContent = labels[nextActionId] || 'Continue';
    btn.hidden = !nextActionId;
    document.getElementById('endStats').innerHTML = `
      <div><b>${s.level}</b><span>Level</span></div><div><b>${kills}</b><span>Creatures slain</span></div>
      <div><b>${Object.keys(s.titles).length}</b><span>Titles</span></div><div><b>${s.counts.deaths}</b><span>Deaths</span></div>`;
    document.getElementById('endSkills').textContent = sk;
    document.getElementById('endAbilities').textContent = s.abilities.map(a => AB.ABILITIES[a].name).join(' · ') || 'None';
    document.getElementById('end').hidden = false;
    document.getElementById('hud').hidden = true;
    document.getElementById('touch').hidden = true;
  }

  C.nextAction = function () {
    const id = C._nextAction;
    if (!id) return C.setupChapter('2p2');
    if (id === 'rewind5') {
      S().quests.q5_directive = 'active'; S().flags.finalDirShown = false; S().ending = null;
      return C.setupChapter('5');
    }
    if (id === 'rewind6') {
      S().ending = null; S().quests.q6_monolith = 'active';
      return C.setupChapter('6');
    }
    C.setupChapter(id);
  };

  // ---------- Frame Updates & Boss Events ----------
  C.update = function (dt, G) {
    const s = S(), f = s.flags, p = G.player, cur = C.currentId();
    if (cur === '2p2') {
      if (Q('q2_stag') === 'active' && !f.stagDead && !G.enemies.some(e => e.type === 'stag') && Math.hypot(p.x - W.CIRCLE.x, p.y - W.CIRCLE.y) < 330) {
        const st = new E.Enemy('stag', W.CIRCLE.x - 30, W.CIRCLE.y + 20); st.aware = true; G.enemies.push(st);
        AU.sfx('howl'); U.banner('THE HOLLOW STAG', 'Level 14 · Lord of the blighted wood', 3200); G.shake = 10;
      }
    } else if (cur === '3') {
      if (!f.dir3Offered && Q('q3_ostrel') === 'done' && p.x / T > W.riverX(p.y / T) + 3) offerDirective3();
      if (Q('q3_dir') === 'active') {
        f.dirLeft -= dt;
        if (f.dirLeft <= 0) { s.quests.q3_dir = 'failed'; s.debt = 1; AU.sfx('glitch'); U.log('Directive failed: Ledger Debt.', 'warn'); }
      }
      if (Q('q3_mara') === 'active' && !f.mara1Dead && !G.enemies.some(e => e.type === 'mara1') && Math.hypot(p.x - W.CIRCLE.x, p.y - W.CIRCLE.y) < 340) {
        const m = new E.Enemy('mara1', W.CIRCLE.x - 40, W.CIRCLE.y - 40); m.aware = true; G.enemies.push(m);
        AU.sfx('howl'); U.banner('MARA SOLIS (2026-Δ-01)', 'Break her Archive Shield with [R]', 3200);
      }
    } else if (cur === '4') {
      if (Q('q4_lind') === 'active' && !f.lindDead && !G.enemies.some(e => e.type === 'lind') && Math.hypot(p.x - W.CIRCLE.x, p.y - W.CIRCLE.y) < 340) {
        const ln = new E.Enemy('lind', W.CIRCLE.x - 30, W.CIRCLE.y + 20); ln.aware = true; G.enemies.push(ln);
        AU.sfx('glitch'); U.banner('TOMAS LIND (2026-Δ-04)', 'Refinery Chief · break his shield with [R], dodge the ash bombs', 3200);
      }
    } else if (cur === '5') {
      if (Q('q5_directive') === 'active' && !f.finalDirShown && Math.hypot(p.x - W.CIRCLE.x, p.y - W.CIRCLE.y) < 280) {
        triggerFinalDirective();
      }
    } else if (cur === '6') {
      if (Q('q6_monolith') === 'active' && !f.monolithDead && !G.enemies.some(e => e.type === 'archmonolith') && Math.hypot(p.x - W.CIRCLE.x, p.y - W.CIRCLE.y) < 340) {
        const ar = new E.Enemy('archmonolith', W.CIRCLE.x - 30, W.CIRCLE.y + 20); ar.aware = true; G.enemies.push(ar);
        AU.sfx('glitch'); U.banner('THE HIGH ARCHIVIST', 'Level 28 · Guardian of the Root Monolith', 3400); G.shake = 10;
      }
    }
  };

  C.onBossPhase = function (e, phase) {
    if (phase === 'manaDrain') {
      S().mp = 0;
      U.log('The Hollow Stag drains the air of mana!', 'warn');
      U.showDialogue([
        { who: 'Garrick Break', text: 'Mana is gone! Steel, Kayden! Hold the line with steel!' },
        { who: 'Kayden', thought: true, text: 'He is right beside me. One more push!' },
      ]);
    } else if (phase === 'shieldUp') {
      U.log(`${e.d.name} raises an Archive Shield! Shatter it with [R].`, 'warn');
    }
  };

  C.onShieldBroken = function () {
    const f = S().flags;
    if (Q('q3_write') === 'active') {
      f.writeCount = (f.writeCount || 0) + 1;
      U.log(`Margin-Write progress: ${f.writeCount} / 3`, 'skill');
      if (f.writeCount >= 3) completeWriteQuest();
    }
  };

  C.onRewritePulse = function (x, y, maxR) {
    const f = S().flags;
    for (const sl of W.seals) {
      if (sl.broken) continue;
      if (Math.hypot(sl.x - x, sl.y - y) <= maxR + 36) {
        sl.broken = true;
        AU.sfx('level');
        E.burst(sl.x, sl.y - 16, '#7cc6ff', 18, 120, 0.7);
        E.float(sl.x, sl.y - 36, `${sl.label} rewritten`, '#7cc6ff', true);
        L.skillXP('science', 40, { key: 'seal:' + sl.id });
        if (Q('q3_write') === 'active') {
          f.writeCount = (f.writeCount || 0) + 1;
          U.log(`Margin-Write progress: ${f.writeCount} / 3`, 'skill');
          if (f.writeCount >= 3) completeWriteQuest();
        }
        if (Q('q6_anchors') === 'active') {
          f.rootSeals = (f.rootSeals || 0) + 1;
          U.log(`Root Pillar Seals rewritten: ${f.rootSeals} / 3`, 'skill');
          if (f.rootSeals >= 3) U.log('All 3 Root Seals rewritten! Return to Sable Vorne.', 'new');
        }
      }
    }
  };

  function completeWriteQuest() {
    finishQuest('q3_write');
    L.grantTitle('archiveBreaker');
    startQuest('q3_mara');
    U.showDialogue([
      { who: 'Kayden', thought: true, text: 'The Citadel seals flickered blue instead of red. I am actually editing the Archive.' },
      { who: 'Mara Solis', text: 'Stop right there, Delta-Zero. You do not get to scribble over what keeps this world alive.' },
    ]);
  }

  C.onKill = function (e) {
    const f = S().flags, s = S();
    if (Q('q2_mines') === 'active') {
      f.mineKills = (f.mineKills || 0) + 1;
      if (f.mineKills <= 5) U.log(`Mine approaches: ${f.mineKills} / 5`, 'skill');
      if (f.mineKills === 5) U.log('Mine approaches cleared. Report to Garrick.', 'new');
    }
    if (Q('q3_dir') === 'active' && (e.type === 'warden' || e.type === 'archivist')) {
      f.calKills = (f.calKills || 0) + 1;
      if (f.calKills >= 4) finishQuest('q3_dir');
    }
    if (Q('q5_siege') === 'active' && !e.d.boss) {
      f.siegeKills = (f.siegeKills || 0) + 1;
      if (f.siegeKills <= 6) U.log(`Vanguard defeated: ${f.siegeKills} / 6`, 'skill');
      if (f.siegeKills === 6) U.log('Thornwick Bridge held! Speak with Mira.', 'new');
    }

    if (e.type === 'stag') {
      f.stagDead = true;
      finishQuest('q2_stag');
      L.grantTitle('steelBearer');
      s.weaponTier = Math.max(s.weaponTier || 0, 2);
      L.unlockChapter('3');
      U.showDialogue([
        { who: 'Garrick Break', text: 'Got it... right through the hollow ribs. Good swing, son.' },
        { who: 'Kayden', text: 'Father! Hold still, I have Healing Magic, my mana is coming back-' },
        { who: 'Garrick Break', text: 'Save it, son. Mana runs out... I told you... Keep the blade. Look after your mother. And Mira...' },
        { who: 'LEDGER', text: '[ENTRY] Asset lost: Garrick Break. Tactical objective met.' },
        { who: 'Kayden', thought: true, text: '"Asset lost." It does not even know how to grieve.' },
        { who: 'Kayden', thought: true, text: 'A letter from Mother: the miller asked her who the girl in our herb garden was. Mira is fading. Sable said Ostrel. I am going.' },
      ], () => showEndScreen('CHAPTER 2 · PART 2 COMPLETE', 'GREYHOLLOW', 'The Hollow Stag lies dead in the quarry. Garrick Break held the line one last time and left his sword to his son. Back home, Mira\'s name is slipping from people\'s minds.', 'Chapter 3: The Ink and the Order. Ostrel, Age 15.', '3'));
    } else if (e.type === 'mara1') {
      f.mara1Dead = true;
      finishQuest('q3_mara');
      L.unlockChapter('4');
      U.showDialogue([
        { who: 'Mara Solis', text: 'You got a cradle and a mother out of that crash, Kayden. I woke up grown, in blood and frost, and the Order found me first!' },
        { who: 'Kayden', text: 'I never asked for the trade, Mara. And I will not let the Order turn either of us into stone.' },
        { who: 'Sable Vorne', text: 'More Wardens incoming! North gate, Kayden! Ride for the Ash Roads!' },
      ], () => showEndScreen('CHAPTER 3 COMPLETE', 'THE INK AND THE ORDER', 'Kayden saw what the Ledger does to the people it completes. He learned to write back, and broke out of Ostrel past Mara Solis.', 'Chapter 4: The Ash Roads. Age 18.', '4'));
    } else if (e.type === 'lind') {
      f.lindDead = true;
      finishQuest('q4_lind');
      U.showDialogue([
        { who: 'Tomas Lind', text: 'You think boiling wells saves a continent? The blight eats everything. I was only trying to eat faster!' },
        { who: 'Kayden', text: 'You were feeding it, Tomas. It is over. The refinery is shut.' },
      ], () => startQuest('q4_anchor'));
    } else if (e.type === 'mara2') {
      f.mara2Dead = true;
      finishQuest('q5_mara2');
      L.grantTitle('bridgeKeeper');
      L.unlockChapter('6');
      U.showDialogue([
        { who: 'Mara Solis', text: 'If you open the Root Archive... the whole sky falls...' },
        { who: 'Kayden', text: 'Then we rewrite the roof before it hits the ground.' },
        { who: 'LEDGER', text: '[ALERT] Root breach at Thornwick Stone Circle. Subject 2026-Delta-00 ascending.' },
      ], () => showEndScreen('CHAPTER 5 COMPLETE', 'THE PRUNING', 'Thornwick held, the Final Directive was refused, and the Stone Circle cracked open a stair straight into the void of floating pages.', 'Chapter 6: Unwritten. The Root Archive, Age 24.', '6'));
    } else if (e.type === 'archmonolith') {
      f.monolithDead = true;
      triggerRootEndingChoice();
    }
  };
})();
