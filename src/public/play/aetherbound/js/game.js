// Aetherbound: main loop, combat, quests and story for Chapter 1 (Childhood).
(function () {
  const T = AB.TILE, W = AB.World, L = AB.Ledger, U = AB.UI, E = AB.Ent, IN = AB.Input, AU = AB.Audio;
  const G = { state: 'title', t: 0, enemies: [], npcs: [], bolts: [], enemyBolts: [], rings: [], cam: { x: 0, y: 0 }, scale: 1, senseT: 0, alive: true, hurtT: 9, fadeA: 0 };
  AB.Game = G;
  const DEV_KEY = 'aetherbound_dev_mode';
  const DEV_SALT = 'ab-dev-v1:';
  const DEV_HASH = '3986556a6bc79b55a924f12fe619e83094c7b1a49f94e8b254bed328e2d53013';
  let canvas, ctx, vw = 0, vh = 0, dpr = 1, last = 0, saveT = 0, titleT = 0, devMode = false;
  // Demo build (game portals, store demos): Chapter 1 only, ending on a thank-you card.
  // Turned on by window.AB_DEMO (set by the packaging script) or ?demo=1. window.AB_FULL_URL is where
  // the end card's "full game" button points; leave it empty to hide the button.
  const DEMO = !!window.AB_DEMO || new URLSearchParams(location.search).get('demo') === '1';
  const FULL_URL = typeof window.AB_FULL_URL === 'string' ? window.AB_FULL_URL : 'https://fuzailgfx.vercel.app/play/aetherbound/';
  G.DEMO = DEMO;

  function sha256Fallback(str) {
    const bytes = new TextEncoder().encode(str);
    const l = bytes.length;
    const words = [];
    for (let i = 0; i < l; i++) words[i >> 2] |= bytes[i] << (24 - (i & 3) * 8);
    words[l >> 2] |= 0x80 << (24 - (l & 3) * 8);
    words[(((l + 8) >> 6) + 1) * 16 - 1] = l * 8;
    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    let H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const r = (x, n) => (x >>> n) | (x << (32 - n));
    const w = new Array(64);
    for (let i = 0; i < words.length; i += 16) {
      let [a, b, c, d, e, f, g, h] = H;
      for (let j = 0; j < 64; j++) {
        w[j] = j < 16 ? (words[i + j] | 0) : (((r(w[j - 2], 17) ^ r(w[j - 2], 19) ^ (w[j - 2] >>> 10)) + w[j - 7] + (r(w[j - 15], 7) ^ r(w[j - 15], 18) ^ (w[j - 15] >>> 3)) + w[j - 16]) | 0);
        const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[j] + w[j]) | 0;
        const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H = [(H[0] + a) | 0, (H[1] + b) | 0, (H[2] + c) | 0, (H[3] + d) | 0, (H[4] + e) | 0, (H[5] + f) | 0, (H[6] + g) | 0, (H[7] + h) | 0];
    }
    return H.map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
  }
  async function sha256Hex(str) {
    if (window.crypto && window.crypto.subtle) {
      const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
      return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return sha256Fallback(str);
  }
  function loadDevMode() {
    try {
      const dq = new URLSearchParams(location.search).get('dev');
      if (dq === '0') { localStorage.setItem(DEV_KEY, '0'); return false; }
      return localStorage.getItem(DEV_KEY) === '1';
    } catch (e) { return false; }
  }
  function setDevMode(on) {
    devMode = !!on && !DEMO;
    try { localStorage.setItem(DEV_KEY, devMode ? '1' : '0'); } catch (e) {}
    document.body.classList.toggle('dev-mode', devMode);
    for (const id of ['btnDevTitle', 'btnPDev', 'btnDevModal']) {
      const b = document.getElementById(id);
      if (!b) continue;
      b.textContent = devMode ? 'Dev Mode: ON' : 'Dev Mode: OFF';
      b.classList.toggle('on', devMode);
      b.setAttribute('aria-pressed', devMode ? 'true' : 'false');
    }
    const hudCh = document.getElementById('btnHudChapters'); if (hudCh) hudCh.hidden = !devMode;
    const pCh = document.getElementById('btnPChapters'); if (pCh) pCh.hidden = !devMode;
    const pDt = document.getElementById('btnPDevTools'); if (pDt) pDt.hidden = !devMode;
    const chModal = document.getElementById('chapters');
    if (chModal && !chModal.hidden) renderChapterPicker();
  }
  function openDevAuth() {
    const auth = document.getElementById('devAuth'), pwd = document.getElementById('devPwd'), err = document.getElementById('devErr');
    if (!auth) return;
    if (err) err.textContent = '';
    if (pwd) pwd.value = '';
    auth.hidden = false;
    setTimeout(() => { if (pwd) pwd.focus(); }, 20);
  }
  function closeDevAuth() {
    const auth = document.getElementById('devAuth'), pwd = document.getElementById('devPwd'), err = document.getElementById('devErr');
    if (pwd) pwd.value = '';
    if (err) err.textContent = '';
    if (auth) auth.hidden = true;
  }
  G.isDevMode = () => devMode;

  // ---------- Setup ----------
  G.boot = function () {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    W.init();
    U.init();
    if (AB.R3) AB.R3.init();
    IN.bindCanvas(canvas);
    IN.bindTouch(document.getElementById('touch'));
    addEventListener('resize', resize); resize();
    document.getElementById('btnNew').addEventListener('click', () => newGame());
    const cont = document.getElementById('btnContinue');
    cont.hidden = !L.hasSave();
    if (cont.hidden) document.getElementById('btnNew').classList.remove('ghost');
    cont.addEventListener('click', () => continueGame());
    document.getElementById('btnSkip').addEventListener('click', () => {
      if (G.state === 'cutscene2' && AB.Cutscene2) AB.Cutscene2.skip();
      else AB.Intro.skip();
    });
    document.getElementById('btnRestart').addEventListener('click', () => { L.wipe(); location.reload(); });
    document.getElementById('btnCh2').addEventListener('click', () => {
      if (AB.Chapters && AB.Chapters._nextAction) return AB.Chapters.nextAction();
      beginChapter2();
    });
    document.getElementById('btnChapters').addEventListener('click', () => openChapterPicker());
    document.getElementById('btnChClose').addEventListener('click', () => { document.getElementById('chapters').hidden = true; });
    for (const id of ['btnDevTitle', 'btnDevModal', 'btnPDev']) {
      const b = document.getElementById(id);
      if (b) b.addEventListener('click', () => {
        if (devMode) setDevMode(false);
        else openDevAuth();
      });
    }
    const devForm = document.getElementById('devAuthForm');
    if (devForm) devForm.addEventListener('submit', async e => {
      e.preventDefault();
      const pwd = document.getElementById('devPwd'), err = document.getElementById('devErr');
      const digest = await sha256Hex(DEV_SALT + (pwd ? pwd.value : ''));
      if (digest === DEV_HASH) {
        closeDevAuth();
        setDevMode(true);
        try { AU.sfx('level'); } catch (er) {}
      } else {
        if (err) err.textContent = 'Incorrect password.';
        if (pwd) { pwd.focus(); pwd.select(); }
        try { AU.sfx('glitch'); } catch (er) {}
      }
    });
    const devCancel = document.getElementById('btnDevCancel');
    if (devCancel) devCancel.addEventListener('click', closeDevAuth);
    const devAuthEl = document.getElementById('devAuth');
    if (devAuthEl) devAuthEl.addEventListener('click', e => { if (e.target.id === 'devAuth') closeDevAuth(); });
    for (const id of ['btnHudChapters', 'btnPChapters']) {
      const b = document.getElementById(id);
      if (b) b.addEventListener('click', () => { if (G.paused) G.setPaused(false); openChapterPicker(); });
    }
    document.getElementById('chapters').addEventListener('click', e => { if (e.target.id === 'chapters') document.getElementById('chapters').hidden = true; });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      const da = document.getElementById('devAuth');
      if (da && !da.hidden) { e.preventDefault(); closeDevAuth(); return; }
      if (G.state !== 'play') {
        const cm = document.getElementById('chapters');
        if (cm && !cm.hidden) cm.hidden = true;
      }
    });
    setDevMode(loadDevMode());
    if (DEMO) setupDemoTitle();
    // a save past Chapter 1 continues into its saved chapter tag on the title card
    const pk = L.peek();
    if (pk && !DEMO) {
      const m = (pk.chapter || 1) === 2 && (pk.part || 1) >= 2 ? AB.CHAPTERS.find(c => c.id === '2p2')
        : (pk.chapter || 1) >= 3 ? AB.CHAPTERS.find(c => c.id === String(pk.chapter))
        : ((pk.chapter || 1) >= 2 || (pk.quests && pk.quests.q_mira === 'done')) ? AB.CHAPTERS.find(c => c.id === '2p1') : null;
      if (m) { document.getElementById('titleTag').textContent = m.tag; document.title = `Aetherbound · ${m.title}`; }
    }
    // a tap anywhere (but on a button or a panel) moves a cutscene to its next scene, whichever canvas is on top
    window.addEventListener('pointerdown', (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest('button, a, input, #offer, #ledger, #dialogue, #pause, .sysw')) return;
      if (G.state === 'intro') AB.Intro.input();
      else if (G.state === 'cutscene2' && AB.Cutscene2) AB.Cutscene2.input();
    });
    // Debug/screenshot/chapter hooks: ?scene=play|intro|cutscene2&lvl=n&ch=id
    const q = new URLSearchParams(location.search);
    if (q.get('scene') === 'play') {
      const ch = q.get('ch');
      if (ch && ch !== '1' && AB.Chapters) setTimeout(() => { AU.init(); AB.Chapters.setupChapter(ch, { fromJump: true }); }, 50);
      else setTimeout(() => startPlay(true, q), 50);
    }
    if (q.get('scene') === 'intro') setTimeout(() => newGame(), 50);
    if (q.get('scene') === 'cutscene2') setTimeout(() => {
      AU.init();
      const S = L.S;
      if ((S.chapter || 1) < 2) { S.chapter = 2; S.part = 1; S.age = 12; }
      playChapter2Cutscene();
    }, 50);
    requestAnimationFrame(loop);
  };

  function openChapterPicker() { renderChapterPicker(); document.getElementById('chapters').hidden = false; }
  function renderChapterPicker() {
    const list = document.getElementById('chList'), unlocked = L.unlockedChapters();
    const ep = { id: 'epilogue', tag: 'EPILOGUE · THE LAST MORNING', title: 'Epilogue: The Last Morning', sub: 'Thornwick, free of the Ledger · Age 24' + (L.S.flags && L.S.flags.gameComplete ? ' · Complete' : '') };
    const rows = devMode ? [
      AB.CHAPTERS[0],
      { id: '1_play', title: 'Chapter 1: Childhood (Skip Intro)', sub: 'Direct spawn in Thornwick · Age 6 · Dev', devOnly: true },
      { id: 'cutscene2', title: 'Chapter 2: Opening Cutscene', sub: 'Play 4-beat transition into expanded Ch 2 · Dev', devOnly: true },
      ...AB.CHAPTERS.slice(1),
      ep,
    ] : [...AB.CHAPTERS, ep];
    list.innerHTML = rows.map(c => {
      const ok = devMode || unlocked.includes(c.id);
      return `<button class="btn ghost chbtn${ok ? '' : ' locked'}${c.devOnly ? ' dev-only' : ''}" ${ok ? '' : 'disabled'} data-ch="${c.id}"><span><b>${c.title}</b><small>${c.sub}</small></span><span>${ok ? 'Play' : 'Locked'}</span></button>`;
    }).join('');
    list.querySelectorAll('[data-ch]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.ch;
      document.getElementById('chapters').hidden = true;
      G.setPaused(false);
      if (U.ledgerOpen && U.ledgerOpen()) U.closeLedger();
      document.getElementById('dialogue').hidden = true;
      document.body.classList.remove('dlg');
      document.getElementById('offer').hidden = true;
      document.getElementById('end').hidden = true;
      document.getElementById('btnSkip').hidden = true;
      G.alive = true;
      AU.init();
      if (id === '1') return newGame();
      if (id === '1_play') {
        const keep = L.unlockedChapters();
        L.wipe(); L.S.unlockedCh = keep;
        document.body.classList.remove('unwritten');
        G.player = null;
        W.loadZone('thornwick');
        if (AB.R3 && AB.R3.ok) { AB.R3.rebuildZone(); AB.R3.reset(); }
        document.getElementById('titleTag').textContent = 'CHAPTER 1 · CHILDHOOD';
        document.title = 'Aetherbound · Chapter 1: Childhood';
        return startPlay(false, null, true);
      }
      if (id === 'cutscene2') {
        const keep = L.unlockedChapters();
        L.wipe(); L.S.unlockedCh = keep;
        document.body.classList.remove('unwritten');
        const S = L.S;
        S.chapter = 2; S.part = 1; S.age = 12; S.zone = 'thornwick'; S.pos = null;
        S.level = 7; S.statPts = 4; S.weaponTier = 1;
        S.flags = { swordUp: true, hatchet: true, wellClean: true, ch2Intro: false };
        S.hp = L.maxHp(); S.mp = L.maxMp();
        G.player = null;
        return playChapter2Cutscene();
      }
      const keep = L.unlockedChapters();
      let extBefore = null;
      try { extBefore = (window.AB_STORE || localStorage).getItem('aetherbound.unlocked.v1'); } catch (e) {}
      AB.Chapters.setupChapter(id, { fromJump: true });
      if (devMode) {
        L.S.unlockedCh = keep;
        try {
          if (extBefore === null) (window.AB_STORE || localStorage).removeItem('aetherbound.unlocked.v1');
          else (window.AB_STORE || localStorage).setItem('aetherbound.unlocked.v1', extBefore);
          L.save();
        } catch (e) {}
      }
    }));
  }

  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    vw = innerWidth; vh = innerHeight;
    canvas.width = vw * dpr; canvas.height = vh * dpr;
    canvas.style.width = vw + 'px'; canvas.style.height = vh + 'px';
    G.scale = Math.max(1, Math.min(2, Math.min(vw / 760, vh / 470)));
  }

  function newGame() {
    AU.init();
    L.wipe();
    document.body.classList.remove('unwritten');
    if (W.zone !== 'thornwick' || W.theme !== 'normal') {
      W.loadZone('thornwick');
      if (AB.R3 && AB.R3.ok) AB.R3.rebuildZone();
    }
    document.getElementById('title').hidden = true;
    document.getElementById('btnSkip').hidden = false;
    G.state = 'intro';
    AB.Intro.start(() => { document.getElementById('btnSkip').hidden = true; startPlay(false); });
  }
  function continueGame() {
    AU.init();
    L.load();
    document.getElementById('title').hidden = true;
    if (DEMO && (L.S.quests.q_mira === 'done' || (L.S.chapter || 1) >= 2)) return showDemoEnd();
    if (AB.Chapters && AB.Chapters.isManaged()) return AB.Chapters.setupChapter(AB.Chapters.currentId(), { loaded: true });
    if (L.S.quests.q_mira === 'done' && (L.S.chapter || 1) < 2) return beginChapter2();
    startPlay(false, null, true);
  }

  function playChapter2Cutscene() {
    document.getElementById('end').hidden = true;
    document.getElementById('title').hidden = true;
    document.getElementById('hud').hidden = true;
    document.getElementById('touch').hidden = true;
    document.getElementById('btnSkip').hidden = false;
    document.getElementById('titleTag').textContent = 'CHAPTER 2 · YOUTH'; document.title = 'Aetherbound · Chapter 2: Youth';
    const enterCh2 = () => {
      document.getElementById('btnSkip').hidden = true;
      W.loadZone('thornwick', { expanded: true });
      if (AB.R3 && AB.R3.ok) { AB.R3.rebuildZone(); AB.R3.reset(); }
      startPlay(false, null, true);
    };
    if (AB.Cutscene2) { G.state = 'cutscene2'; AB.Cutscene2.start(enterCh2); }
    else enterCh2();
  }

  // ---------- Chapter 2 · Youth ----------
  // Six years pass. Level, skills, abilities and titles carry over; the body grows (+2 stat points).
  function beginChapter2() {
    AU.init();
    const S = L.S;
    S.chapter = 2; S.part = 1; S.age = 12; S.zone = 'thornwick'; S.pos = null; S.statPts += 2;
    S.flags.ch2Intro = false; S.debt = 0;
    S.hp = L.maxHp(); S.mp = L.maxMp();
    L.unlockChapter('2p1');
    G.player = null;
    L.save();
    playChapter2Cutscene();
  }
  G.beginChapter2Jump = function () {
    const S = L.S;
    S.chapter = 2; S.part = 1; S.age = 12; S.zone = 'thornwick'; S.pos = null;
    S.flags.ch2Intro = false; S.debt = 0;
    S.hp = L.maxHp(); S.mp = L.maxMp();
    G.player = null;
    W.loadZone('thornwick', { expanded: true });
    if (AB.R3 && AB.R3.ok) { AB.R3.rebuildZone(); AB.R3.reset(); }
    document.getElementById('end').hidden = true;
    document.getElementById('title').hidden = true;
    document.getElementById('titleTag').textContent = 'CHAPTER 2 · YOUTH'; document.title = 'Aetherbound · Chapter 2: Youth';
    startPlay(false, null, true);
  };
  const ch2 = () => (L.S.chapter || 1) >= 2;

  // game portal hooks (window.AB_PORTAL), no-ops on the website
  function portal(ev) { try { const P = window.AB_PORTAL; if (P && P[ev]) P[ev](); } catch (e) {} }

  function startPlay(debug, q, loaded) {
    document.getElementById('title').hidden = true;
    const S = L.S;
    if (W.zone === 'thornwick' && ch2() && !W.expanded && !(AB.Chapters && AB.Chapters.isManaged()) && !S.flags.epilogue) {
      W.loadZone('thornwick', { expanded: true });
      if (AB.R3 && AB.R3.ok) { AB.R3.rebuildZone(); AB.R3.reset(); }
    }
    if (debug) {
      AU.init();
      const lvl = +(q.get('lvl') || 1);
      for (let i = 1; i < lvl; i++) { S.level++; S.statPts++; }
      if (q.get('ab')) q.get('ab').split(',').forEach(a => S.abilities.push(a));
      ['q_walk', 'q_water', 'q_sword', 'q_hesk', 'q_slime', 'q_fever'].slice(0, +(q.get('done') || 0)).forEach(id => S.quests[id] = 'done');
      if (S.quests.q_water === 'done') S.skills.healing.unlocked = true;
      if (S.quests.q_hesk === 'done') { S.skills.tracking.unlocked = true; S.flags.hatchet = true; }
      if (S.quests.q_sword === 'done') S.flags.swordUp = true;
      if (q.get('sk')) Object.keys(S.skills).forEach(k => { if (S.skills[k].unlocked) S.skills[k].lvl = +q.get('sk'); });
      S.hp = L.maxHp(); S.mp = L.maxMp();
      if (q.get('x')) S.pos = { x: +q.get('x') * T, y: +q.get('y') * T };
    }
    G.player = new E.Player(S.pos ? S.pos.x : W.HOME.x, S.pos ? S.pos.y : W.HOME.y);
    if (!loaded && !debug) { S.hp = L.maxHp(); S.mp = L.maxMp(); }
    G.npcs = AB.NPCS.map(d => new E.NPC(d));
    spawnEnemies();
    W.herbs.forEach(h => { if (!h.alive) h.regrow = 40; });
    W.deadTrees.forEach(d => { if (!d.alive) d.regrow = 120; });
    if (!S.quests.q_walk) S.quests.q_walk = 'active';
    if (ch2()) { if (!S.quests.q2_letter) S.quests.q2_letter = 'active'; const sb = G.npcs.find(n => n.id === 'sable'); if (sb) sb.visible = false; }
    placeMira();
    G.state = 'play'; if (AB.R3 && AB.R3.ok) AB.R3.reset();
    portal('gameplayStart');
    document.getElementById('hud').hidden = false;
    document.getElementById('touch').hidden = false;
    AU.ambience('forest'); AU.music('thornwick');
    U.updateHud();
    if (!loaded && !debug) {
      U.banner('THORNWICK', 'Age 6 · the edge of the Ashwood', 4200);
      setTimeout(() => U.showDialogue([
        { who: 'Kayden', thought: true, text: 'Six years in this body. Some mornings my hand still reaches for a phone that is not there.' },
        { who: 'Kayden', thought: true, text: 'And the Ledger never sleeps. Every step, every spell, every herb I pick, it writes down. As if it is waiting for me to add up to something.' },
        { who: 'LEDGER', text: '[DIRECTIVE] Stand on your own feet. Walk to your mother in the garden.' },
        { who: 'Kayden', thought: true, text: 'WASD or arrow keys to move. E to talk and gather. Tab opens the Ledger.' },
      ]), 900);
    } else if (ch2() && !S.flags.ch2Intro) {
      S.flags.ch2Intro = true; L.save();
      U.banner('CHAPTER 2 · YOUTH', 'Thornwick · Age 12 · six years later', 4600);
      setTimeout(() => U.showDialogue([
        { who: 'Kayden', thought: true, text: 'Six more years. I can swing a real sword now. Mira can beat me to the river, and she never lets me forget it.' },
        { who: 'Kayden', thought: true, text: 'Sable never came back. Not one letter. Only her last words in the stone circle: come and find me.' },
        { who: 'LEDGER', text: '[ENTRY 2] Subject: Kayden Break. Age 12. Projections revised.' },
        { who: 'LEDGER', text: 'Directives will now carry a time limit. Directives may be refused. Refusal is also recorded.' },
        { who: 'Kayden', thought: true, text: 'Twelve years, and this is the first time it has offered me a choice. That frightens me more than any order.' },
        { who: 'LEDGER', text: 'Six years of growth: +2 stat points. Open the Ledger with Tab to spend them.' },
      ]), 1200);
    } else if (loaded) U.banner(ch2() ? 'THORNWICK · AGE 12' : 'THORNWICK', 'The Ledger remembers', 2600);
  }

  function spawnEnemies() {
    G.enemies = [];
    const slimes = [[51, 9], [53, 14], [50, 27], [55, 31], [52, 36], [57, 24], [58, 9], [54, 40], [17, 45], [12, 46]];
    // Chapter 2: the ash has reached the east bank; most of the bog slimes there have greyed into Ashen Slimes
    const ash = ch2() ? [[51, 9], [53, 14], [50, 27], [55, 31], [57, 24], [58, 9], [54, 40], [56, 17]] : [];
    slimes.forEach(([x, y]) => { if (!ash.some(([a, b]) => a === x && b === y)) G.enemies.push(new E.Enemy('slime', (x + 0.5) * T, (y + 0.5) * T)); });
    ash.forEach(([x, y]) => G.enemies.push(new E.Enemy('ashslime', (x + 0.5) * T, (y + 0.5) * T)));
    const wolves = [[66, 20], [70, 28], [68, 48], [74, 33], [80, 26], [63, 41], [83, 50]];
    if (ch2() && W.expanded) {
      [[62, 57], [90, 48], [97, 53]].forEach(([x, y]) => G.enemies.push(new E.Enemy('ashslime', (x + 0.5) * T, (y + 0.5) * T)));
      wolves.push([88, 36], [94, 48], [104, 43]);
    }
    wolves.forEach(([x, y], i) => G.enemies.push(new E.Enemy(ch2() && i % 2 === 0 ? 'blightwolf' : 'wolf', (x + 0.5) * T, (y + 0.5) * T)));
  }

  function placeMira() {
    const S = L.S, mira = G.npcs.find(n => n.id === 'mira');
    if (ch2()) { const out = S.quests.q2_dusk === 'active' && !S.flags.miraFound2; mira.x = (out ? DUSK.x : 22.5) * T; mira.y = (out ? DUSK.y : 18.8) * T; return; }
    if (S.quests.q_mira === 'active' && !S.flags.alphaDead) { mira.x = W.CIRCLE.x + 20; mira.y = W.CIRCLE.y - 10; }
    else if (S.flags.alphaDead) { mira.x = 22.5 * T; mira.y = 18.8 * T; }
  }

  // ---------- Quests ----------
  const Q = id => L.S.quests[id];
  function startQuest(id) { if (!L.S.quests[id]) { L.S.quests[id] = 'active'; const q = AB.QUESTS.find(x => x.id === id); U.log(`New ${q.kind === 'Directive' ? 'Directive' : 'quest'}: ${q.title}`, q.kind === 'Directive' ? 'warn' : 'new'); setBase(id); L.save(); } }
  function finishQuest(id) {
    if (L.S.quests[id] === 'done') return;
    L.S.quests[id] = 'done';
    const q = AB.QUESTS.find(x => x.id === id);
    U.log(`Complete: ${q.title}`, 'title');
    if (q.kind === 'Directive') {
      L.S.statPts++; U.log('Directive reward: +1 stat point', 'level');
      if (L.S.debt > 0) { L.S.debt = 0; U.log('Ledger Debt repaid.', 'new'); }
    }
    AU.sfx('level');
    L.save();
  }
  function setBase(id) {
    const c = L.S.counts, f = L.S.flags;
    if (id === 'q_water') f.castBase = c.casts;
    if (id === 'q_sword') f.dummyBase = c.dummy;
    if (id === 'q_hesk') { f.herbBase = c.herbs; f.chopBase = c.chops; }
    if (id === 'q_slime') f.slimeBase = c.slimes;
    if (id === 'q2_ash') { f.ashBase = c.ash || 0; f.dirLeft = DIR_TIME; }
    if (id === 'q2_steel') f.steelKills = 0;
  }
  const DIR_TIME = 150, DUSK = { x: 84.5, y: 42.5 };
  const mmss = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
  G.questProgress = function (id) {
    if (AB.Chapters && AB.Chapters.isManaged()) return AB.Chapters.questProgress(id);
    const c = L.S.counts, f = L.S.flags;
    if (id === 'q_water') return `Cast Water Bolt: ${Math.min(10, c.casts - (f.castBase || 0))} / 10`;
    if (id === 'q_sword') return `Dummy hits: ${Math.min(20, c.dummy - (f.dummyBase || 0))} / 20`;
    if (id === 'q_hesk') return `Herbs ${Math.min(6, c.herbs - (f.herbBase || 0))} / 6 · Dead trees ${Math.min(3, c.chops - (f.chopBase || 0))} / 3`;
    if (id === 'q_slime') return `Slimes east of the river: ${Math.min(6, c.slimes - (f.slimeBase || 0))} / 6`;
    if (id === 'q_fever') return f.wellSeen ? 'Tell your mother what you found at the well.' : 'Ask around, then look at the village well.';
    if (id === 'q_mira') return f.alphaDead ? 'Bring Mira home.' : 'Follow the red tracks east to the stone circle.';
    if (id === 'q_walk') return 'Walk to your mother in the garden.';
    if (id === 'q2_letter') return 'Talk to your mother at the house.';
    if (id === 'q2_steel') return `Sword kills east of the river: ${Math.min(4, f.steelKills || 0)} / 4 · no magic`;
    if (id === 'q2_ash') return `Ashen Slimes: ${Math.min(6, (c.ash || 0) - (f.ashBase || 0))} / 6 · ${mmss(f.dirLeft)} left`;
    if (id === 'q2_dusk') return f.miraFound2 ? 'Mira is home. Talk to your father.' : f.duskWolfDead ? 'Talk to Mira.' : 'Search the Ashwood edge, east of the bridge.';
    return null;
  };
  function ready(id) {
    const c = L.S.counts, f = L.S.flags;
    if (Q(id) !== 'active') return false;
    if (id === 'q_water') return c.casts - f.castBase >= 10;
    if (id === 'q_sword') return c.dummy - f.dummyBase >= 20;
    if (id === 'q_hesk') return c.herbs - f.herbBase >= 6 && c.chops - f.chopBase >= 3;
    if (id === 'q_slime') return c.slimes - f.slimeBase >= 6;
    if (id === 'q_fever') return !!f.wellSeen;
    if (id === 'q2_steel') return (f.steelKills || 0) >= 4;
    if (id === 'q2_ash') return (c.ash || 0) - (f.ashBase || 0) >= 6;
    return false;
  }

  G.npcMarker = function (id) {
    if (AB.Chapters && AB.Chapters.isManaged()) return AB.Chapters.npcMarker(id);
    const done = x => Q(x) === 'done';
    if (ch2()) {
      const f = L.S.flags;
      if (id === 'elowen' && Q('q2_letter') === 'active') return '!';
      if (id === 'garrick') { if (done('q2_letter') && !Q('q2_steel')) return '!'; if (ready('q2_steel')) return '?'; if (Q('q2_dusk') === 'active' && f.miraFound2) return '!'; }
      if (id === 'mira' && Q('q2_dusk') === 'active' && f.duskWolfDead && !f.miraFound2) return '?';
      return null;
    }
    if (id === 'elowen') { if (Q('q_walk') === 'active') return '!'; if (ready('q_water') || ready('q_fever')) return '?'; }
    if (id === 'garrick') { if (done('q_water') && !Q('q_sword')) return '!'; if (ready('q_sword')) return '?'; }
    if (id === 'hesk') { if (done('q_water') && !Q('q_hesk')) return '!'; if (ready('q_hesk')) return '?'; }
    if (id === 'villager') { if (done('q_water') && !Q('q_fever')) return '!'; }
    if (id === 'sable') { if (done('q_sword') && done('q_hesk') && !Q('q_slime')) return '!'; if (ready('q_slime')) return '?'; }
    if (id === 'mira') { if (Q('q_mira') === 'active' && L.S.flags.alphaDead) return '?'; }
    return null;
  };

  // The quest shown in the tracker, and where it points.
  G.currentQuest = function () {
    if (AB.Chapters && AB.Chapters.isManaged()) return AB.Chapters.currentQuest();
    const order = ['q2_ash', 'q2_dusk', 'q2_letter', 'q2_steel', 'q_mira', 'q_walk', 'q_water', 'q_slime', 'q_sword', 'q_hesk', 'q_fever'];
    for (const id of order) if (Q(id) === 'active') { const q = AB.QUESTS.find(x => x.id === id); return Object.assign({}, q, { progress: ready(id) ? 'Done. Report back.' : G.questProgress(id) }); }
    const avail = G.npcs.find(n => G.npcMarker(n.id) === '!');
    if (avail) return { kind: 'World', title: 'Someone needs you', progress: `Talk to ${avail.name} (marked !)` };
    return null;
  };
  G.questTarget = function () {
    if (AB.Chapters && AB.Chapters.isManaged()) return AB.Chapters.questTarget();
    const n = G.npcs.find(n => G.npcMarker(n.id));
    if (ch2()) {
      const f = L.S.flags;
      if (Q('q2_dusk') === 'active' && !f.duskWolfDead) return { x: DUSK.x * T, y: DUSK.y * T };
      if (n) return n;
      if (Q('q2_ash') === 'active' || Q('q2_steel') === 'active') return { x: 54 * T, y: 22 * T };
      return null;
    }
    if (Q('q_mira') === 'active' && !L.S.flags.alphaDead) return W.CIRCLE;
    if (n) return n;
    if (Q('q_slime') === 'active') return { x: 54 * T, y: 22 * T };
    if (Q('q_fever') === 'active' && !L.S.flags.wellSeen) return W.well;
    // drills and errands used to leave the quest arrow blank: point at the dummy, then the nearest herb or dead tree
    if (Q('q_sword') === 'active' && !ready('q_sword') && W.dummy) return W.dummy;
    if (Q('q_hesk') === 'active' && !ready('q_hesk')) {
      const c = L.S.counts, f = L.S.flags, p = G.player;
      const list = c.herbs - (f.herbBase || 0) < 6 ? W.herbs : (L.S.flags.hatchet ? W.deadTrees : []);
      let best = null, bd = 1e9;
      for (const o of list) { if (!o.alive) continue; const d = p ? Math.hypot(o.x - p.x, o.y - p.y) : 0; if (d < bd) { bd = d; best = o; } }
      if (best) return best;
    }
    return null;
  };

  // ---------- Talking ----------
  function talk(n) {
    const S = L.S, f = S.flags, say = (lines, done) => U.showDialogue(lines, done);
    const K = (text, thought) => ({ who: 'Kayden', text, thought });
    const N = text => ({ who: n.name, text });
    if (AB.Chapters && AB.Chapters.isManaged()) return AB.Chapters.talk(n, say, K, N);
    if (ch2()) return talk2(n, say, K, N);
    if (n.id === 'elowen') {
      if (Q('q_walk') === 'active') return say([
        N('Look at you. All the way here on your own feet, and not one seedling flattened. Your father owes me a copper.'),
        K('Thirty-four years of practice, in another life. I let her win the bet anyway.', true),
        N('I saw you behind the barn yesterday. Water floating over your palms, as if it was listening to you. Six-year-olds cannot do that, love.'),
        N('So we do it properly, before you drown the chickens. Gather it, aim it, let it go. Ten times. I am watching.'),
        { who: 'LEDGER', text: 'Water Bolt: K or right-click. Casting costs mana. Mana returns faster while you stand still.' },
      ], () => { finishQuest('q_walk'); startQuest('q_water'); });
      if (ready('q_water')) return say([
        N('Ten clean bolts. Your father will grunt about it at supper. That grunt means he is proud.'),
        N('One more thing, and this one matters most. Water that can cut can also close. Hold the warmth in your palm, like this. Gently.'),
        { who: 'LEDGER', text: 'New skill: Healing Magic. Heal with H. XP comes from real wounds you close.' },
        N('Now go. Your father is pacing the yard, and Old Hesk has been asking for you since dawn.'),
      ], () => { finishQuest('q_water'); L.unlockSkill('healing'); });
      if (ready('q_fever')) return say([
        K('Mother, the well. The water is green and still, and everyone drinks it raw. That is what is making them sick.'),
        N('Green water has always been green water, Kayden. My mother drank it. Her mother drank it.'),
        K('And how many of their children lived? Boil it first. The heat kills what is in it. Tiny things, too small to see.'),
        N('...Sometimes you look at me like an old man, Kayden. Fine. I will try it with the miller\'s family. If the fever breaks, all of Thornwick boils.'),
        { who: 'LEDGER', text: '[EARTHBORN] Earth knowledge used. Science +. Fewer people in this village will die now. Recalculating.' },
      ], () => { finishQuest('q_fever'); L.unlockSkill('science'); L.skillXP('science', 60, { key: 'boil' }); f.wellClean = true; L.grantTitle('physician'); });
      return say([N(pick(['Mind the slimes by the river. They sting worse than nettles.', 'Mira follows you like a shadow. Give her something worth copying.', 'Rest when you are hurt. A healer who will not rest is just a patient waiting to happen.']))]);
    }
    if (n.id === 'garrick') {
      if (Q('q_water') === 'done' && !Q('q_sword')) return say([
        { who: n.name, text: 'Your mother says you are a prodigy. Good. Prodigies bleed the same as everyone else.' },
        { who: n.name, text: 'Steel first, spells second. Twenty strikes on that dummy. Feet apart. Swing from the hips, not the shoulder.' },
        { who: 'LEDGER', text: 'Attack: J or left-click. The dummy can only teach the basics. Real enemies teach more.' },
      ], () => startQuest('q_sword'));
      if (ready('q_sword')) return say([
        { who: n.name, text: 'Hah. Not bad. Not good, mind you. But not bad.' },
        { who: n.name, text: 'Here. My first sword, cut down for small hands. Real iron. It kept me alive once. Now it is your turn.' },
        { who: 'LEDGER', text: 'Weapon upgraded: Cut-down Iron Sword (+3 damage).' },
      ], () => { finishQuest('q_sword'); f.swordUp = true; });
      return say([{ who: n.name, text: pick(['The dummy will not hit back. Wolves will.', 'Keep your guard up. And keep your sister away from the river.', 'East of the bridge is the Ashwood. You are not ready for the deep part.']) }]);
    }
    if (n.id === 'hesk') {
      if (Q('q_water') === 'done' && !Q('q_hesk')) return say([
        { who: n.name, text: 'Eh? Young master! Come to save an old man\'s knees?' },
        { who: n.name, text: 'Six herbs for your mother\'s salves. Silverleaf, duskberry, bellcap. They shine a little, if you look at them sideways.' },
        { who: n.name, text: 'And three dead trees for firewood. You say you see red boxes around them? Strange child. Take my hatchet before you tell me more.' },
        { who: 'LEDGER', text: 'Gather with E. Chop dead trees by attacking them.' },
      ], () => { startQuest('q_hesk'); f.hatchet = true; });
      if (ready('q_hesk')) return say([
        { who: n.name, text: 'Good haul! Now, a lesson for free. A hunter reads the ground before he reads the sky.' },
        { who: n.name, text: 'Four toes, one pad, claws in front. Wolf. Follow the fresh ones and they lead you home. Their home, not yours.' },
        { who: 'LEDGER', text: 'New skill: Tracking. Fresh tracks now show in red. Walk along them to learn.' },
      ], () => { finishQuest('q_hesk'); L.unlockSkill('tracking'); });
      return say([{ who: n.name, text: pick(['Eh? Speak up!', 'Ash wolves came closer this year. Something is driving them.', 'Your grandfather could track a deer across stone. You have his eyes.']) }]);
    }
    if (n.id === 'villager') {
      if (Q('q_water') === 'done' && !Q('q_fever')) return say([
        { who: n.name, text: 'Young Break. Half the village is burning with fever. My wife. The smith\'s boys. This morning, the baker.' },
        { who: n.name, text: 'Your mother breaks it, and a week later it comes back. Folk are starting to whisper about curses.' },
        K('Not a curse. A whole village, sick again and again... It has to be something they all share. Something they all drink.', true),
      ], () => startQuest('q_fever'));
      return say([{ who: n.name, text: f.wellClean ? 'Boiled water! Who would have thought. The fever is gone. Bless you, boy.' : 'Mind how you go.' }]);
    }
    if (n.id === 'sable') {
      if (Q('q_sword') === 'done' && Q('q_hesk') === 'done' && !Q('q_slime')) return say([
        { who: n.name, text: 'So you are the Break child. Your mother wrote to me. Six years old, and casting without a single word.' },
        { who: n.name, text: 'I do not teach with straw dummies. I teach with things that fight back. The bog slimes east of the bridge will do.' },
        { who: n.name, text: 'Six of them. Use magic, steel, whatever you have. And Kayden...' },
        { who: n.name, text: 'Do you ever see words hanging in the air? Red ones?' },
        K('Nobody has ever asked me that. Nobody else can see them.', true),
        { who: 'LEDGER', text: '[DIRECTIVE] Cull the bog. Kill 6 slimes. Reward: +1 stat point. Failure: ???' },
      ], () => startQuest('q_slime'));
      if (ready('q_slime')) return say([
        { who: n.name, text: 'Six. Clean. You learn faster than anyone I have ever taught. Faster than is natural.' },
        { who: n.name, text: 'Do you know why they call it the Ashwood? Grey ash falls there out of a clear sky. Where it settles, the grass dies and the trees turn black.' },
        { who: n.name, text: 'Wolves that drink from the ash pools come back wrong. Bigger. Hungrier. That is what an Ash Wolf is. Every year the ash creeps closer to the river, and Thornwick is on this side of it.' },
        { who: n.name, text: 'And you. The old books have a word for children like you. Aetherbound. A soul the aether carried in from somewhere else, and bound to a new life.' },
        K('Aetherbound. So I am not the first.', true),
        { who: n.name, text: 'Listen to me. Whatever is writing about you has not finished. And when it finishes a page, child, nothing human is left on it.' },
      ], () => { finishQuest('q_slime'); triggerMira(); });
      return say([{ who: n.name, text: pick(['Magic is a muscle. Use it until it aches.', 'Mana returns faster when you are still. Breathe.', 'Do not trust anything that offers you power for free. I have seen what a finished entry looks like.']) }]);
    }
    if (n.id === 'mira') {
      if (Q('q_mira') === 'active' && f.alphaDead) return endChapter();
      return say([{ who: n.name, text: pick(['Kay! Show me the water trick again!', 'Hesk says there are wolves as big as horses. Is that true?', 'When I grow up I am going to be a knight AND a mage.']) }]);
    }
  }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  // Chapter 2 conversations. Same people, six years older.
  function talk2(n, say, K, N) {
    const f = L.S.flags, LED = text => ({ who: 'LEDGER', text });
    if (n.id === 'elowen') {
      if (Q('q2_letter') === 'active') return say([
        N('Kayden. The salt trader brought this. Your name, in very neat handwriting. Nobody in Thornwick writes that neatly.'),
        K('Sable.', true),
        { who: 'Sable Vorne', text: 'Kayden. Six years. I hope you have grown into that old head of yours.' },
        { who: 'Sable Vorne', text: 'Last winter, at Varn\'s Ford, they pulled a grown man from a wrecked wagon. His clothes were a cloth no loom here can weave. As if the world had spat him out whole.' },
        { who: 'Sable Vorne', text: 'He kept asking for his "phone". And for someone called "Dispatch". There were red marks in his eyes. Like the ones in yours, when you think nobody is looking.' },
        { who: 'Sable Vorne', text: 'He died before I reached him. The Order took the body before it was cold. You are not the only one who came through, Kayden. But you are the only one who came through as a child. Tell no one.' },
        { who: 'Sable Vorne', text: 'Come to Ostrel when you are fifteen. Bring your questions. I will try to have answers. S.V.' },
        K('Phone. Dispatch. Someone from the bus. He arrived a grown man, broken and alone. I got a mother and a cradle.', true),
        LED('[EARTHBORN] Cross-reference: batch 2026-Δ. 7 secondary entries logged. Access denied.'),
        N('You have gone white as flour. Is it bad news?'),
        K('Just Sable being Sable. Is Father in the yard?'),
        N('Where else? He has been waiting all morning to hit you with something. Lovingly.'),
      ], () => finishQuest('q2_letter'));
      return say([N(pick(['Mira copies everything you do, Kayden. Everything.', 'The river slimes have gone grey. Wash your hands when you come in.', 'You were a strange baby. You are a stranger boy. I would not trade either.']))]);
    }
    if (n.id === 'garrick') {
      if (Q('q2_letter') === 'done' && !Q('q2_steel')) return say([
        N('Twelve, and your mother says you can empty a pond with a flick. Fine. Show me what you do when the pond is dry.'),
        N('Past the bridge, the slimes have gone grey with ash. Kill four of anything out there. Blade only. Not one spell.'),
        N('Mana runs out. Steel does not. I have buried men who forgot that.'),
        K('He still thinks magic is a trick I lean on. Maybe he is right.', true),
        LED('Trial: four sword kills east of the river. Casting Water Bolt resets the count.'),
      ], () => startQuest('q2_steel'));
      if (ready('q2_steel')) return say([
        N('Four, with steel. Good. You fight like a mage who has been told he cannot cheat. That is a compliment.'),
        N('Keep the habit. One day the water will run dry, and I will not be there to remind you.'),
        LED('One-Handed Sword: trial complete. Bonus experience.'),
      ], () => { finishQuest('q2_steel'); L.skillXP('oneHand', 40, { key: 'steelTrial' }); });
      if (Q('q2_dusk') === 'active' && f.miraFound2) return endPart1();
      return say([N(pick(['Feet apart. Swing from the hips. Still.', 'Your sister has been "borrowing" your old wooden sword. Have a word.', 'There is more ash on the wind every week. I do not like it.']))]);
    }
    if (n.id === 'hesk') return say([N(pick([
      'Eh? Young master! You have grown! Or I have shrunk. Both, probably.',
      'Those grey slimes taste of ash. Do not ask me how I know.',
      'My knees predict rain. My nose predicts trouble. Both are twitching.',
      'Hunted forty years and never saw a black tree. Saw one last week. Did not like it. Went home.',
    ]))]);
    if (n.id === 'villager') return say([N(pick(['Six years, and the well water is still boiled every morning. Thank you, boy.', 'The trader says the north road is full of soldiers. Never a good sign.']))]);
    if (n.id === 'mira') {
      if (Q('q2_dusk') === 'active' && f.duskWolfDead && !f.miraFound2) return say([
        N('Kay! Did you see? I hit it! Twice! ...Then it hit me back.'),
        K('You took a wooden sword into the Ashwood. At dusk. Alone.'),
        N('You did it when you were six! Everyone tells that story. The Alpha, the stone circle, all of it.'),
        K('She has grown up inside my legend. That part is my fault.', true),
        N('Kay... the trees past the stone circle are black now. At night I hear them humming. They hum my name.'),
        LED('[ENTRY] Kin: Mira Break. Index mismatch. Risk: rising. This entry is sealed.'),
        K('Index mismatch. I know that kind of language. That is not a prophecy. It is a filing error. And systems fix errors by deleting them.', true),
        N('Do not tell Father. Please? I will go straight home. I promise. Probably.'),
      ], () => { f.miraFound2 = true; placeMira(); U.log('Mira is home. Talk to your father.', 'new'); L.save(); });
      return say([N(pick(['Kay! Spar with me! Wood swords, no water. Father\'s rules!', 'I am nine and three quarters. That is basically ten.', 'Hesk says the Alpha was as big as a house. Was it? Was it bigger?']))]);
    }
  }

  // Chapter 2, part 1 ends: the ash is not only in Thornwick's forest, and the family is called north
  function endPart1() {
    U.showDialogue([
      { who: 'Garrick Break', text: 'She is home. A scraped knee and a big mouth. Like someone else I know.' },
      { who: 'Garrick Break', text: 'The ash on the slimes. The black trees. It is not only our forest. A rider came from Greyhollow today. The blight is in their mines, and the march needs swords.' },
      { who: 'Garrick Break', text: 'My company rides north at first frost. I want you with me. Steel first. But bring the water too. I have seen what it does.' },
      { who: 'Kayden', thought: true, text: 'Steel and water, both. Twelve years, and that is the first time he has said it.' },
      { who: 'LEDGER', text: '[DIRECTIVE] Reach Greyhollow before the snow. Failure: ???' },
      { who: 'Kayden', thought: true, text: 'Greyhollow. And somewhere past it, a man who asked for a phone.' },
    ], () => {
      finishQuest('q2_dusk'); L.S.flags.ch2Part1 = true; L.unlockChapter('2p2'); L.save();
      if (AB.Chapters) AB.Chapters._nextAction = '2p2';
      showEnd('CHAPTER 2 · PART 1 COMPLETE', 'YOUTH', 'Mira is home, for now. The ash is on the river, the Ledger has sealed an entry, and somewhere out there another Earthborn died asking for a phone.', 'Part 2: Greyhollow, on the north road. Where steel meets the Hollow Stag.', true);
      document.getElementById('btnCh2').textContent = 'Begin Chapter 2 · Part 2: Greyhollow';
    });
  }

  // the Ledger interrupts with the first refusable Directive the first time Kayden crosses the river
  function offerDirective() {
    L.S.flags.dirOffered = true;
    AU.sfx('glitch');
    U.showDialogue([
      { who: 'LEDGER', text: '[DIRECTIVE] Purge the ash. Kill 6 Ashen Slimes in 2:30.' },
      { who: 'LEDGER', text: 'Reward: +1 stat point. Failure: ???' },
      { who: 'Kayden', thought: true, text: 'Six in under three minutes. Faster with Water Bolt. And Father said no magic.' },
    ], () => U.showChoice('[LEDGER] Directive', 'Accept or refuse.', 'Accepted Directives are timed. Refusing is allowed. Both are recorded.', [
      { key: 'accept', type: 'Accept', name: 'Purge the ash', desc: 'Kill 6 Ashen Slimes in 2:30. Reward: +1 stat point. Failure: ???' },
      { key: 'refuse', type: 'Refuse', name: 'Not today', desc: 'Ignore the Directive. The Ledger will remember that you said no.' },
    ], k => {
      if (k === 'accept') { startQuest('q2_ash'); U.banner('DIRECTIVE ACCEPTED', 'Purge the ash · 2:30', 2400); }
      else {
        L.S.quests.q2_ash = 'refused'; L.S.flags.refusedDirective = (L.S.flags.refusedDirective || 0) + 1;
        U.showDialogue([
          { who: 'LEDGER', text: 'Refusal recorded. Subject retains free will.' },
          { who: 'LEDGER', text: 'For now.' },
          { who: 'Kayden', thought: true, text: 'For now. Of course.' },
        ]);
        L.save();
      }
    }));
  }
  function failDirective() {
    const S = L.S;
    S.quests.q2_ash = 'failed'; S.debt = 1; AU.sfx('glitch');
    U.showDialogue([
      { who: 'LEDGER', text: '[DIRECTIVE FAILED] Purge the ash.' },
      { who: 'LEDGER', text: 'Failure: Ledger Debt. Skills earn 10% less experience until a Directive is completed.' },
      { who: 'Kayden', thought: true, text: 'So that is what the question marks were hiding. A fine, not a death sentence. This time.' },
    ]);
    L.save();
  }
  // dusk: once Garrick's trial is done and the Directive is settled either way, Mira is missing
  function triggerDusk() {
    setTimeout(() => {
      U.showDialogue([
        { who: 'Elowen Break', text: 'Kayden! Is Mira with you? She took your old wooden sword after lunch. It is nearly dark.' },
        { who: 'Kayden', thought: true, text: 'The Ashwood edge. She has talked about nothing else for weeks.' },
        { who: 'LEDGER', text: '[ENTRY] Kin: Mira Break. Location: outside safe radius.' },
      ], () => { startQuest('q2_dusk'); placeMira(); });
    }, 500);
  }

  // shared end card: Chapter 1 complete, or a part of Chapter 2
  function showEnd(tag, h, p, next, ch2Button) {
    G.state = 'end';
    const S = L.S;
    const sk = Object.keys(S.skills).filter(k => S.skills[k].unlocked).map(k => `${AB.SKILLS[k].name} ${S.skills[k].lvl}`).join(' · ');
    const kills = S.counts.slimes + S.counts.wolves + (S.counts.ash || 0) + (S.counts.blight || 0) + (S.flags.alphaDead ? 1 : 0);
    document.getElementById('endTag').textContent = tag; document.getElementById('endH').textContent = h;
    document.getElementById('endP').textContent = p; document.getElementById('endNext').textContent = next;
    document.getElementById('btnCh2').hidden = !ch2Button;
    document.getElementById('endStats').innerHTML = `
        <div><b>${S.level}</b><span>Level</span></div><div><b>${kills}</b><span>Creatures slain</span></div>
        <div><b>${Object.keys(S.titles).length}</b><span>Titles</span></div><div><b>${S.counts.deaths}</b><span>Deaths</span></div>`;
    document.getElementById('endSkills').textContent = sk;
    document.getElementById('endAbilities').textContent = S.abilities.map(a => AB.ABILITIES[a].name).join(' · ') || 'None';
    document.getElementById('end').hidden = false;
    document.getElementById('hud').hidden = true;
    document.getElementById('touch').hidden = true;
  }

  function setupDemoTitle() {
    document.body.classList.add('demo');
    document.getElementById('titleTag').textContent = 'FREE DEMO · CHAPTER 1 · CHILDHOOD';
    document.title = 'Aetherbound · Demo';
    const ch = document.getElementById('btnChapters');
    if (ch) ch.hidden = true;
  }

  function showDemoEnd() {
    portal('gameplayStop');
    showEnd('DEMO COMPLETE', 'THANK YOU FOR PLAYING',
      'Mira is home. Sable is gone. And the Ledger has started writing about Kayden Break with something like interest.',
      'The full game follows Kayden through five more chapters and an epilogue: the Greyhollow mines, the Ostrel Citadel, the Ash Roads, the siege of Thornwick and the Root Archive.', false);
    const full = document.getElementById('btnFull');
    if (full) { full.hidden = !FULL_URL; full.href = FULL_URL || '#'; }
    const rs = document.getElementById('btnRestart');
    if (rs) rs.textContent = 'Play the demo again';
  }

  function triggerMira() {
    setTimeout(() => {
      AU.sfx('howl');
      U.showDialogue([
        { who: 'Old Hesk', text: 'Young master! Mira! She went after a wolf pup, east, past the bridge! I could not keep up!' },
        { who: 'LEDGER', text: '[DIRECTIVE] Find Mira. Follow the tracks to the stone circle. Failure: kin lost.' },
        { who: 'Kayden', thought: true, text: 'I never answered my mother\'s last message. I will not lose another family.' },
      ], () => { startQuest('q_mira'); placeMira(); });
    }, 600);
  }

  function endChapter() {
    U.showDialogue([
      { who: 'Mira Break', text: 'Kay... you came. The big one, it was going to... and you... the water...' },
      { who: 'Kayden', text: 'I have you. Hold on to me. We are going home.' },
      { who: 'LEDGER', text: '[ENTRY] Subject risked his own life to save his sister. Unexpected. Revising projections.' },
      { who: 'Sable Vorne', text: 'Six years old, and an Alpha dead at your feet. The Ledger will be watching you very closely now.' },
      { who: 'Sable Vorne', text: 'I am leaving Thornwick, child. When you are older, come and find me. I have questions. So will you.' },
    ], () => {
      finishQuest('q_mira');
      if (DEMO) { L.save(); return showDemoEnd(); }
      L.unlockChapter('2p1');
      if (AB.Chapters) AB.Chapters._nextAction = null;
      document.getElementById('btnCh2').textContent = 'Begin Chapter 2';
      L.save();
      showEnd('CHAPTER 1 COMPLETE', 'CHILDHOOD', 'Mira is home. Sable is gone. And the Ledger has started writing about Kayden Break with something like interest.', 'Chapter 2: Youth. Six years later.', true);
    });
  }

  // Kayden's own walk: walls and props as for everyone (E.moveBody), and he can't walk through people or animals
  // either. A step is only refused when it brings him closer to someone, so nobody can ever pin him in place.
  function bodiesNear(p) {
    const out = [];
    for (const n of G.npcs) if (n.visible && Math.abs(n.x - p.x) < 80 && Math.abs(n.y - p.y) < 80) out.push([n.x, n.y, 10]);
    if (AB.Pets && AB.Pets.list) for (const q of AB.Pets.list) if (Math.abs(q.x - p.x) < 80 && Math.abs(q.y - p.y) < 80) out.push([q.x, q.y, 6]);
    if (AB.R3 && AB.R3.bodies) for (const b of AB.R3.bodies()) if (Math.abs(b[0] - p.x) < 80 && Math.abs(b[1] - p.y) < 80) out.push(b);
    return out;
  }
  function bumps(list, x, y, r, ox, oy) {
    for (const [bx, by, br] of list) { const d = Math.hypot(x - bx, y - by); if (d < br + r && d < Math.hypot(ox - bx, oy - by)) return true; }
    return false;
  }
  function moveSolid(p, dx, dy) {
    const list = bodiesNear(p), r = p.r * 0.8;
    if (dx && !W.solidAt(p.x + dx, p.y, p.r) && !bumps(list, p.x + dx, p.y, r, p.x, p.y)) p.x += dx;
    if (dy && !W.solidAt(p.x, p.y + dy, p.r) && !bumps(list, p.x, p.y + dy, r, p.x, p.y)) p.y += dy;
  }

  // ---------- Combat ----------
  G.hurtPlayer = function (dmg, src) {
    const p = G.player, S = L.S;
    if (p.inv > 0 || !G.alive) return;
    if (G.cheatOn && G.cheatOn('god')) return;
    let d = dmg * (L.has('ironSkin') ? 0.75 : 1) * (1 - Math.min(0.3, S.stats.vit * 0.015));
    S.hp -= d; p.inv = 0.7; G.hurtT = 0; p.hurtFlash = 0.25;
    const a = Math.atan2(p.y - src.y, p.x - src.x);
    E.moveBody(p, Math.cos(a) * 18, Math.sin(a) * 18, p.r);
    E.float(p.x, p.y - 40, '-' + Math.round(d), '#ff6a6a');
    E.hit(p.x, p.y - 14, a, '#ff6a6a', false);
    AU.sfx('hurt'); G.shake = 6;
    if (S.hp <= 0) {
      if (L.has('secondWind') && !p.secondWindUsed) { p.secondWindUsed = true; S.hp = 1; U.log('Second Wind. Not yet.', 'warn'); return; }
      die();
    }
  };

  function die() {
    const S = L.S;
    G.alive = false; S.hp = 0; S.counts.deaths++;
    AU.sfx('die');
    U.log('Subject expired. Again.', 'warn');
    setTimeout(() => {
      S.debt = 1; S.hp = L.maxHp(); S.mp = L.maxMp();
      G.player.x = W.HOME.x; G.player.y = W.HOME.y; G.player.secondWindUsed = false;
      G.enemies.filter(e => e.d.boss && !e.dead).forEach(b => { b.hp = b.d.hp; b.howls = 0; b.phase = 0; b.shield = !!b.d.shielded; b.aware = false; b.x = b.hx; b.y = b.hy; });
      G.enemies = G.enemies.filter(e => !e.summoned);
      G.enemyBolts = []; G.rings = [];
      G.alive = true;
      U.banner('LEDGER DEBT', 'You woke in your bed. Skills earn 10% less XP until you finish a Directive.', 4200);
    }, 1600);
  }

  G.onShieldBroken = function (e) { if (AB.Chapters && AB.Chapters.onShieldBroken) AB.Chapters.onShieldBroken(e); };
  G.onRewritePulse = function (x, y, maxR) { if (AB.Chapters && AB.Chapters.onRewritePulse) AB.Chapters.onRewritePulse(x, y, maxR, G); };

  G.damageEnemy = function (e, dmg, src, ang) {
    const S = L.S;
    let crit = false;
    if (src === 'sword' && L.has('keenEdge') && Math.random() < 0.2) { dmg *= 2; crit = true; }
    if (S.title === 'slimeBane' && e.type === 'slime') dmg *= 1.15;
    if (S.title === 'wolfbane' && e.d.kind === 'beast') dmg *= 1.1;
    if (e.shield && src !== 'rewrite') dmg = Math.max(1, dmg * 0.5);
    if (G.cheatOn && G.cheatOn('onehit')) dmg = Math.max(dmg, (e.hp || 0) + 1, 9999);
    dmg = Math.round(dmg);
    e.hp -= dmg; e.flash = 0.12; e.aware = true; e.lastSrc = src;
    if (e.d.kind === 'slime') AU.sfx('squelch');
    e.kb.x = Math.cos(ang) * (e.d.boss ? 60 : 260); e.kb.y = Math.sin(ang) * (e.d.boss ? 60 : 260);
    E.hit(e.x, e.y - e.r, ang, src === 'sword' ? '#ffd890' : src === 'rewrite' ? '#7cc6ff' : '#9fd8ff', crit || !!e.d.boss);
    if (src === 'sword') { G.hitStop = crit ? 0.09 : 0.05; G.shake = Math.max(G.shake || 0, crit ? 5 : 2.5); }
    E.float(e.x, e.y - e.r * 2 - 4, (crit ? 'CRIT ' : '') + dmg, crit ? '#e8b04a' : src === 'rewrite' ? '#7cc6ff' : '#ffffff', crit);
    if (src === 'sword') L.skillXP('oneHand', 5, { target: e.d.lvl, key: 'sword:' + e.type });
    else if (src === 'rewrite') L.skillXP('science', 8, { target: e.d.lvl, key: 'rw:' + e.type });
    else L.skillXP('water', 6, { target: e.d.lvl, key: 'bolt:' + e.type });
    if (e.hp <= 0) killEnemy(e);
  };

  function killEnemy(e) {
    const S = L.S;
    e.dead = true; e.respawn = e.d.kind === 'slime' ? 35 : 55;
    const kc = e.type === 'slime' ? '#7ab85a' : e.type === 'ashslime' ? '#a89cb8' : e.type === 'blightwolf' ? '#6a5a7e' : '#55555e';
    E.burst(e.x, e.y - e.r, kc, 20, 120, 0.8);
    E.smoke(e.x, e.y - e.r * 0.6, e.type === 'slime' ? '#c8e0b0' : '#b8b0c0', e.d.boss ? 9 : 4);
    E.ring(e.x, e.y, '#fff1c8', e.d.boss ? 90 : 42, e.d.boss ? 0.7 : 0.45, 3); E.motes(e.x, e.y - e.r, '#ffe6a0', e.d.boss ? 22 : 8, e.r * 2, 1.1);
    if (e.d.boss) { G.shake = Math.max(G.shake || 0, 9); G.hitStop = 0.14; E.flash(e.x, e.y - e.r, '#fff1c8', 70, 0.4); }
    if (e.type === 'ashslime') S.counts.ash = (S.counts.ash || 0) + 1;
    if (e.type === 'blightwolf') S.counts.blight = (S.counts.blight || 0) + 1;
    if (Q('q2_steel') === 'active' && e.lastSrc === 'sword' && e.x / T > W.riverX(e.y / T) + 2) { S.flags.steelKills = (S.flags.steelKills || 0) + 1; if (S.flags.steelKills <= 4) U.log(`Steel, not water: ${S.flags.steelKills} / 4`, 'skill'); }
    if (e.dusk) { S.flags.duskWolfDead = true; U.log('The wolf is down. Talk to Mira.', 'warn'); }
    S.bestiary[e.type] = (S.bestiary[e.type] || 0) + 1;
    if (S.bestiary[e.type] === 1) U.log(`Bestiary: ${e.d.name} recorded`, 'new');
    if (e.type === 'slime') S.counts.slimes++;
    if (e.type === 'wolf') S.counts.wolves++;
    L.charXP(e.d.xp);
    if (e.summoned) G.enemies = G.enemies.filter(x => x !== e);
    if (e.type === 'alpha') {
      S.flags.alphaDead = true;
      L.grantTitle('wolfbane');
      U.banner('ASH WOLF ALPHA', 'Slain', 3000);
      U.log('Directive update: bring Mira home. (Talk to her)', 'warn');
      G.enemies.filter(x => x.summoned).forEach(x => { x.dead = true; });
    }
    L.checkTitles();
    if (AB.Chapters && AB.Chapters.isManaged()) AB.Chapters.onKill(e, G);
  }

  function aimAngle() {
    const p = G.player;
    if (IN.mouse.used && !IN.touch && AB.R3 && AB.R3.ok) {
      const gp = AB.R3.ground(IN.mouse.x, IN.mouse.y);
      if (gp) return Math.atan2(gp.y - p.y, gp.x - p.x);
    }
    if (IN.mouse.used && !IN.touch) {
      const sx = (p.x - G.cam.x) * G.scale, sy = (p.y - 14 - G.cam.y) * G.scale;
      return Math.atan2(IN.mouse.y - sy, IN.mouse.x - sx);
    }
    let best = null, bd = 280;
    for (const e of G.enemies) { if (e.dead) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < bd) { bd = d; best = e; } }
    if (best) return Math.atan2(best.y - best.r - (p.y - 14), best.x - p.x);
    return p.face;
  }

  function attack() {
    const p = G.player, S = L.S;
    if (p.atkCd > 0) return;
    // pick the right tool: the hatchet when a dead tree is the closest thing in reach, else the sword
    let tree = null, td = 1e9, ed = 1e9;
    for (const d of W.deadTrees) { if (!d.alive) continue; const dist = Math.hypot(d.x - p.x, d.y - p.y); if (dist <= 54 && dist < td) { tree = d; td = dist; } }
    for (const e of G.enemies) { if (!e.dead) ed = Math.min(ed, Math.hypot(e.x - p.x, e.y - p.y) - e.r); }
    const axe = !!(tree && S.flags.hatchet && td < ed);
    p.tool = axe ? 'axe' : 'sword'; p.hold = 1.6;
    p.atkCd = 0.38; p.swing = 0.22;
    if (axe) p.face = Math.atan2(tree.y - p.y, tree.x - p.x); else p.face = aimAngle();
    AU.sfx('swing');
    if (axe) { chopTree(tree); return; }
    E.slash(p.x, p.y - 12, p.face, '#fff1d0');
    const reach = 50, dmg = L.swordDmg();
    let hit = false;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x, dy = (e.y - e.r * 0.6) - (p.y - 12), d = Math.hypot(dx, dy);
      if (d > reach + e.r) continue;
      let da = Math.atan2(dy, dx) - p.face; da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) > 1.15 && d > e.r + 8) continue;
      G.damageEnemy(e, dmg, 'sword', Math.atan2(dy, dx)); hit = true;
    }
    if (hit) AU.sfx('hit');
    // Dummy.
    const dm = W.dummy, dd = dm ? Math.hypot(dm.x - p.x, dm.y - p.y) : 1e9;
    if (dm && dd < 52) {
      let da = Math.atan2(dm.y - p.y, dm.x - p.x) - p.face; da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) < 1.3 || dd < 24) {
        dm.hitFlash = 6; AU.sfx('thud'); S.counts.dummy++;
        E.burst(dm.x, dm.y - 20, '#b09060', 5, 60);
        L.skillXP('oneHand', 4, { target: 1 });
      }
    }
    // Dead trees need the hatchet.
    if (tree && !S.flags.hatchet && !G._noHatchet) { G._noHatchet = true; U.log('Too thick for a sword. Old Hesk has a hatchet.', 'warn'); }
  }
  function chopTree(d) {
    const S = L.S;
    {
      d.hp--; AU.sfx('chop'); E.burst(d.x, d.y - 20, '#6a5040', 8, 70); E.hit(d.x, d.y - 20, Math.atan2(d.y - G.player.y, d.x - G.player.x), '#c8a070', false);
      L.skillXP('woodcutting', 5, { key: 'chop' });
      if (d.hp <= 0) {
        d.alive = false; d.regrow = 150; d.hp = 3; S.counts.chops++; AU.sfx('treefall');
        L.skillXP('woodcutting', 10, { key: 'fell' });
        E.float(d.x, d.y - 40, '+1 firewood', '#e8b04a');
      }
    }
  }

  function cast() {
    const p = G.player, S = L.S;
    if (p.castCd > 0) return;
    if (S.mp < 5) { if (!G._oom || G.t - G._oom > 2) { G._oom = G.t; E.float(p.x, p.y - 44, 'No mana', '#7cc6ff'); } return; }
    S.mp -= 5; p.castCd = 0.32;
    if (Q('q2_steel') === 'active' && (S.flags.steelKills || 0) > 0 && (S.flags.steelKills || 0) < 4) { S.flags.steelKills = 0; U.log("Garrick's trial: magic used. Count reset.", 'warn'); }
    const a = aimAngle(); p.face = a;
    const n = L.has('splitBolt') ? 3 : 1;
    for (let i = 0; i < n; i++) { const b = new E.Bolt(p.x + Math.cos(a) * 14, p.y - 16 + Math.sin(a) * 14, a + (i - (n - 1) / 2) * 0.22, L.boltDmg()); if (AB.Elements) AB.Elements.tuneBolt(b); G.bolts.push(b); }
    E.flash(p.x + Math.cos(a) * 14, p.y - 16 + Math.sin(a) * 14, AB.Elements ? AB.Elements.col(AB.Elements.cur()).col : '#7cc6ff', 16, 0.16);
    AU.sfx('cast');
    S.counts.casts++;
    L.skillXP('water', 1.5, { key: 'cast' });
    L.skillXP('manaSense', 0.8, {});
    L.checkTitles();
  }

  function heal(tap) {
    const p = G.player, S = L.S;
    if (!S.skills.healing.unlocked || p.healCd > 0) return;
    const cost = L.healCost();
    if (S.mp < cost) { if (tap) E.float(p.x, p.y - 44, 'No mana', '#7cc6ff'); return; }
    const missing = L.maxHp() - S.hp;
    if (missing < 1) { if (tap) E.float(p.x, p.y - 44, 'Not hurt', '#e8e1d3'); return; }
    S.mp -= cost; p.healCd = 0.8;
    const amt = Math.min(missing, L.healAmt());
    S.hp += amt; S.counts.healed += amt;
    E.float(p.x, p.y - 44, '+' + Math.round(amt), '#8fe08f');
    E.burst(p.x, p.y - 16, '#8fe08f', 14, 50);
    E.ring(p.x, p.y, '#8fe08f', 34, 0.5, 3); E.motes(p.x, p.y - 8, '#b8f5a8', 12, 26, 1.1);
    AU.sfx('heal');
    L.skillXP('healing', amt * 0.6, { key: 'heal' });
    L.skillXP('manaSense', 0.8, {});
    L.checkTitles();
  }

  function rewrite(tap) {
    const p = G.player, S = L.S;
    if (!S.flags.reverseWrite || S.unwritten || p.rewriteCd > 0) return;
    const cost = L.rewriteCost();
    if (S.mp < cost) { if (tap) E.float(p.x, p.y - 44, 'No mana', '#7cc6ff'); return; }
    S.mp -= cost; p.rewriteCd = 1.4;
    S.counts.rewrites = (S.counts.rewrites || 0) + 1;
    G.rings.push(new E.Ring(p.x, p.y, 125, 0.45, '#7cc6ff', L.rewriteDmg(), true));
    E.burst(p.x, p.y - 14, '#7cc6ff', 18, 120, 0.5);
    E.flash(p.x, p.y - 14, '#bfe6ff', 44, 0.25); E.ring(p.x, p.y, '#ffffff', 125, 0.5, 2); for (let i = 0; i < 3; i++) E.tex('twirl', p.x, p.y - 8, '#9fd4ff', 46 + i * 14, 0.55, { rot: i * 2.1, vr: 7 - i, grow: 1.1 }); G.shake = Math.max(G.shake || 0, 3);
    AU.sfx('glitch'); AU.sfx('skill');
    L.skillXP('science', 6, { key: 'rwPulse' });
    L.skillXP('manaSense', 1.2, {});
  }

  // ---------- Update ----------
  function update(dt) {
    G.t += dt;
    const S = L.S, p = G.player;
    U.tickDialogue(dt);
    // Modal states first.
    if (IN.take('escape')) { if (U.ledgerOpen()) U.closeLedger(); }
    if (IN.take('mute')) document.getElementById('btnMute').click();
    if (U.offerOpen()) return;
    if (S.offers.length && !U.dialogueActive()) { const o = S.offers.shift(); U.showOffer(o, a => L.takeAbility(a)); return; }
    if (IN.take('ledger')) { if (U.ledgerOpen()) U.closeLedger(); else U.openLedger(); }
    if (U.ledgerOpen()) return;
    if (U.dialogueActive()) {
      U.prompt(null);
      if (IN.take('use') || IN.take('confirm') || IN.take('attack') || IN.take('dash')) U.advance();
      return;
    }
    if (!G.alive) return;
    if (AB.Elements && AB.Elements.update(dt, G, IN)) { U.prompt(null); return; }

    // Movement.
    const ax = IN.axis();
    const sp = L.speed() * (p.dashT > 0 ? 3.2 : 1) * (G.cheatOn && G.cheatOn('speed') ? 2 : 1);
    const ghost = G.cheatOn && G.cheatOn('noclip');
    const mv = (dx, dy) => { if (ghost) { p.x += dx; p.y += dy; } else moveSolid(p, dx, dy); };
    p.moving = ax.x !== 0 || ax.y !== 0;
    if (p.moving) { p.face = Math.atan2(ax.y, ax.x); p.still = 0; } else p.still += dt;
    if (p.dashT > 0) { p.dashT -= dt; mv(Math.cos(p.face) * sp * dt, Math.sin(p.face) * sp * dt); }
    else mv(ax.x * sp * dt, ax.y * sp * dt);
    if (ghost && W.W && W.H) { p.x = Math.max(T, Math.min((W.W - 1) * T, p.x)); p.y = Math.max(T, Math.min((W.H - 1) * T, p.y)); }
    p.t += dt;
    // soft footsteps (Kenney Impact Sounds): grass, snow in Greyhollow, boards on bridges; none in water or the Archive
    if (p.moving && p.dashT <= 0 && W.zone !== 'archive') {
      p.stepT = (p.stepT || 0) - dt;
      if (p.stepT <= 0) {
        p.stepT = 0.34;
        const tile = W.tileAt(Math.floor(p.x / T), Math.floor(p.y / T));
        if (tile !== 2) AU.sfx(tile === 3 ? 'stepwood' : W.zone === 'greyhollow' ? 'stepsnow' : 'step', 0.6);
      }
    } else p.stepT = 0.12;
    p.atkCd -= dt; p.castCd -= dt; p.healCd -= dt; p.rewriteCd -= dt; p.inv -= dt; p.dashCd -= dt; p.senseCd -= dt;
    if (p.swing > 0) p.swing -= dt;
    if (p.hold > 0) p.hold -= dt;
    G.hurtT += dt;

    // Actions.
    // Hold a key, mouse button or touch button to keep repeating the action (cooldowns set the pace).
    const hold = a => IN.take(a) || IN.held(a);
    if (hold('attack')) attack();
    if (hold('cast')) cast();
    { const tap = IN.take('heal'); if (tap || IN.held('heal')) heal(tap); }
    { const tap = IN.take('rewrite'); if (tap || IN.held('rewrite')) rewrite(tap); }
    if (G.devTick) G.devTick(p, S);
    if (hold('dash') && L.has('aquaDash') && p.dashCd <= 0 && S.mp >= 8) { S.mp -= 8; p.dashT = 0.16; p.dashCd = 0.6; E.ring(p.x, p.y, '#7cc6ff', 22, 0.3, 2); E.flash(p.x, p.y - 6, '#7cc6ff', 18, 0.18); AU.sfx('splash'); L.skillXP('water', 1, { key: 'dash' }); }
    if (hold('ability') && L.has('bloodSense') && p.senseCd <= 0) { G.senseT = 6; p.senseCd = 14; AU.sfx('heartbeat'); U.log('Blood Sense: the forest pulses red.', 'skill'); }
    if (G.senseT > 0) G.senseT -= dt;
    { const tx = p.x / T, ty = p.y / T, rx = W.riverX(ty); AU.ambDepth((tx - rx - 3) / 30, 1 - Math.abs(tx - rx) / 9); }

    // Regen + meditation.
    const regen = (1.4 + S.stats.int * 0.2) * (L.has('manaFont') ? 1.6 : 1) * (p.still > 1 ? 2 : 1);
    if (S.mp < L.maxMp()) {
      S.mp = Math.min(L.maxMp(), S.mp + regen * dt);
      if (p.still > 1.2) { G._med = (G._med || 0) + dt; if (G._med > 1) { G._med = 0; L.skillXP('manaSense', 1.6, { key: 'meditate' }); } }
    }
    if (G.hurtT > 5 && S.hp < L.maxHp()) S.hp = Math.min(L.maxHp(), S.hp + 0.6 * dt);

    // Interaction prompt.
    let near = null, nd = 56;
    for (const n of G.npcs) { if (!n.visible) continue; const d = Math.hypot(n.x - p.x, n.y - p.y); if (d < nd) { nd = d; near = { type: 'npc', o: n }; } }
    for (const h of W.herbs) { if (!h.alive) continue; const d = Math.hypot(h.x - p.x, h.y - p.y); if (d < Math.min(nd, 36)) { nd = d; near = { type: 'herb', o: h }; } }
    if (W.well && Math.hypot(W.well.x - p.x, W.well.y - p.y) < 66 && Q('q_fever') === 'active' && !S.flags.wellSeen) near = { type: 'well' };
    if (!near && W.blackMonolith && Math.hypot(W.blackMonolith.x - p.x, W.blackMonolith.y - p.y) < 58) near = { type: 'monolith' };
    { const es = AB.Elements && AB.Elements.near(p); if (es) { nd = 0; near = { type: 'esource', o: es }; } }
    for (const c of (W.caches || [])) { if (S.flags['cache_' + c.id]) continue; const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < Math.min(nd, 46)) { nd = d; near = { type: 'cache', o: c }; } }
    const verb = IN.touch ? 'Tap USE' : 'E';
    U.prompt(near ? (near.type === 'npc' ? `${verb} · Talk to ${near.o.name}` : near.type === 'herb' ? `${verb} · Gather ${near.o.kind}` : near.type === 'monolith' ? `${verb} · Listen to the Black Monolith` : near.type === 'cache' ? `${verb} · Open the hidden cache` : near.type === 'esource' ? `${verb} · ${AB.Elements.promptFor(near.o)}` : `${verb} · Look into the well`) : null);
    if (IN.take('use') && near) {
      if (near.type === 'esource') { AB.Elements.open(near.o); return; }
      if (near.type === 'npc') { AU.sfx('ui'); talk(near.o); }
      else if (near.type === 'herb') {
        const h = near.o; h.alive = false; h.regrow = 50;
        const y = L.has('herbalist') ? 2 : 1;
        S.counts.herbs += y; AU.sfx('pick');
        E.float(h.x, h.y - 20, `+${y} ${h.kind}`, '#b8e0a0'); E.burst(h.x, h.y - 6, '#b8e0a0', 8, 50);
        L.skillXP('foraging', 7, { key: 'herb:' + h.k });
      } else if (near.type === 'well') {
        S.flags.wellSeen = true;
        U.showDialogue([
          { who: 'Kayden', thought: true, text: 'Green scum. Dead leaves. A rat, maybe, down there. And everyone drinks it straight.' },
          { who: 'Kayden', thought: true, text: 'Thirty-four years of a wasted life, and one lesson from school still sticks. Boil your water.' },
          { who: 'LEDGER', text: '[EARTHBORN] Modern knowledge detected. Tell your mother.' },
        ]);
      } else if (near.type === 'cache') {
        const c = near.o; S.flags['cache_' + c.id] = true;
        S.counts.herbs += c.herbs || 3; L.charXP(c.xp || 60, true); AU.sfx('pick');
        E.burst(c.x, c.y - 10, '#f2c94c', 16, 80); E.float(c.x, c.y - 26, `+${c.xp || 60} XP`, '#f2c94c');
        U.log(`Hidden cache found: ${c.label}. +${c.xp || 60} XP, +${c.herbs || 3} herbs`, 'new');
        L.save();
      } else if (near.type === 'monolith') {
        AU.sfx('glitch');
        if (!S.flags.monolithSeen) {
          S.flags.monolithSeen = true;
          L.skillXP('science', 25, { key: 'blackMonolith' });
          L.save();
          U.showDialogue([
            { who: 'Kayden', thought: true, text: 'Cold glass, not stone. No chisel marks. Something is vibrating right at the edge of hearing.' },
            { who: 'Kayden', thought: true, text: 'Like a transformer box humming behind concrete at three in the morning.' },
            { who: 'LEDGER', text: '[EARTHBORN] Resonance logged. +25 Science XP. East Blackwood perimeter active.' },
          ]);
        } else {
          U.showDialogue([
            { who: 'Kayden', thought: true, text: 'The fissure still pulses. Whatever buried this under the Blackwood is awake.' },
          ]);
        }
      }
    }

    // Enemies, bolts, rings.
    for (const e of G.enemies) e.update(dt, G);
    G.bolts.forEach(b => b.update(dt, G)); G.bolts = G.bolts.filter(b => !b.dead);
    G.enemyBolts.forEach(b => b.update(dt, G)); G.enemyBolts = G.enemyBolts.filter(b => !b.dead);
    G.rings.forEach(r => r.update(dt, G)); G.rings = G.rings.filter(r => !r.dead);

    // Stealth: moving close to creatures that have not noticed you.
    G.aggroMult = 1 - Math.min(0.45, S.skills.stealth.lvl * 0.02);
    for (const e of G.enemies) {
      if (e.dead || e.aware) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < e.d.aggro * 1.5 && p.moving) { e.stealthT += dt; if (e.stealthT > 1) { e.stealthT = 0; L.skillXP('stealth', 2, { target: e.d.lvl }); } }
    }

    // Tracking.
    if (S.skills.tracking.unlocked) {
      for (const tr of W.tracks) {
        if (tr.seen) { tr.seenT = (tr.seenT || 0) + dt; if (tr.seenT > 90) { tr.seen = false; tr.seenT = 0; } continue; }
        if (Math.hypot(tr.x - p.x, tr.y - p.y) < 26) { tr.seen = true; L.skillXP('tracking', 3, { target: 3 }); }
      }
    }

    // Regrowth.
    W.herbs.forEach(h => { if (!h.alive) { h.regrow -= dt; if (h.regrow <= 0 && Math.hypot(h.x - p.x, h.y - p.y) > 200) h.alive = true; } });
    W.deadTrees.forEach(d => { if (!d.alive) { d.regrow -= dt; if (d.regrow <= 0 && Math.hypot(d.x - p.x, d.y - p.y) > 260) d.alive = true; } });

    // Alpha spawns when you reach the circle.
    if (Q('q_mira') === 'active' && !S.flags.alphaDead && !G.enemies.some(e => e.d.boss) && Math.hypot(p.x - W.CIRCLE.x, p.y - W.CIRCLE.y) < 330) {
      const a = new E.Enemy('alpha', W.CIRCLE.x - 40, W.CIRCLE.y + 30); a.aware = true; G.enemies.push(a);
      AU.sfx('howl'); U.banner('ASH WOLF ALPHA', 'Level 9 · it stands over Mira', 3000); G.shake = 10;
    }

    // Chapter 2 Part 1 (Thornwick): Directive offer, timer, and Mira going missing at dusk.
    if (ch2() && !(AB.Chapters && AB.Chapters.isManaged()) && !U.dialogueActive()) {
      const f = S.flags;
      if (Q('q2_letter') === 'done' && !f.dirOffered && p.x / T > W.riverX(p.y / T) + 3) offerDirective();
      if (Q('q2_ash') === 'active') {
        if (ready('q2_ash')) { finishQuest('q2_ash'); U.banner('DIRECTIVE COMPLETE', 'Purge the ash · +1 stat point', 2600); }
        else { f.dirLeft -= dt; if (f.dirLeft <= 0) failDirective(); }
      }
      const settled = ['done', 'failed', 'refused'].includes(Q('q2_ash'));
      if (Q('q2_steel') === 'done' && settled && !Q('q2_dusk') && !f.duskCalled) { f.duskCalled = true; triggerDusk(); }
      if (Q('q2_dusk') === 'active' && !f.duskWolfDead && !G.enemies.some(e => e.dusk) && Math.hypot(p.x - DUSK.x * T, p.y - DUSK.y * T) < 300) {
        const w = new E.Enemy('blightwolf', (DUSK.x + 2.5) * T, (DUSK.y + 1) * T); w.aware = true; w.summoned = true; w.dusk = true; G.enemies.push(w);
        AU.sfx('howl'); U.banner('BLIGHTED WOLF', 'It has Mira cornered', 2600); G.shake = 6;
      }
    }
    if (AB.Chapters && AB.Chapters.isManaged() && !U.dialogueActive()) AB.Chapters.update(dt, G);

    // Quest readiness pings.
    for (const id of ['q_water', 'q_sword', 'q_hesk', 'q_slime', 'q2_steel']) if (ready(id) && !S.flags['ping_' + id]) { S.flags['ping_' + id] = true; U.log('Objective complete. Report back.', 'new'); }

    E.updateFx(dt);
    if (G.shake > 0) G.shake -= dt * 30;
    saveT += dt; if (saveT > 15) { saveT = 0; L.save(); }
    S.time += dt;
  }

  G.fx = { levelUp() { const p = G.player; if (!p) return; E.burst(p.x, p.y - 20, '#e8b04a', 30, 140, 1); E.ring(p.x, p.y, '#ffd27a', 60, 0.7, 4); E.ring(p.x, p.y, '#fff4d8', 36, 0.5, 2); E.motes(p.x, p.y - 10, '#ffd27a', 26, 22, 1.5); E.flash(p.x, p.y - 20, '#ffe6a0', 36, 0.35); E.float(p.x, p.y - 56, 'LEVEL UP', '#e8b04a', true); } };

  // ---------- Draw ----------
  function draw(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    const R3 = AB.R3 && AB.R3.ok ? AB.R3 : null;
    if (R3) {
      const rk = G.state === 'intro' && AB.Intro.revealK ? AB.Intro.revealK() : -1;
      R3.revealK = rk;
      R3.mode = G.state === 'title' ? 'title' : G.state === 'intro' ? (rk >= 0 ? 'reveal' : 'off') : G.state === 'cutscene2' ? 'off' : 'play';
      R3.frame(G, dt || 1 / 60);
      if (G.state === 'title') { ctx.clearRect(0, 0, vw, vh); return; }
      if (G.state !== 'intro' && G.state !== 'cutscene2') return drawOverlay3d(R3);
    }
    if (G.state === 'title') return drawTitle();
    if (G.state === 'intro') { AB.Intro.draw(ctx, vw, vh); return; }
    if (G.state === 'cutscene2' && AB.Cutscene2) { AB.Cutscene2.draw(ctx, vw, vh); return; }
    const s = G.scale, p = G.player;
    const sw = vw / s, sh = vh / s;
    G.cam.x = Math.max(0, Math.min(W.W * T - sw, p.x - sw / 2));
    G.cam.y = Math.max(0, Math.min(W.H * T - sh, p.y - 20 - sh / 2));
    const shx = G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0, shy = G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0;
    ctx.setTransform(dpr * s, 0, 0, dpr * s, shx * dpr, shy * dpr);
    const cam = { x: Math.round(G.cam.x * s) / s, y: Math.round(G.cam.y * s) / s };
    W.drawGround(ctx, cam, Math.ceil(sw) + 1, Math.ceil(sh) + 1, G.t);
    ctx.translate(-cam.x, -cam.y);
    const st = { t: G.t, cam, vw: sw, vh: sh, px: p.x, py: p.y, fadeNear: true, ledgerMarks: !!L.S.flags.hatchet, tracksVisible: L.S.skills.tracking.unlocked, wellClean: !!L.S.flags.wellClean, cacheOpen: (id) => !!L.S.flags['cache_' + id] };
    W.drawTracks(ctx, st);
    W.drawHerbs(ctx, st);
    const list = W.sortables(cam, sw, sh);
    list.push({ y: p.y, draw: c => p.draw(c) });
    G.npcs.forEach(n => list.push({ y: n.y, draw: c => n.draw(c, G) }));
    G.enemies.forEach(e => { if (!e.dead) list.push({ y: e.y, draw: c => e.draw(c, G) }); });
    list.sort((a, b) => a.y - b.y);
    for (const it of list) it.draw(ctx, it.o, st);
    G.bolts.forEach(b => b.draw(ctx));
    G.enemyBolts.forEach(b => b.draw(ctx));
    for (const r of G.rings) {
      const u = Math.min(1, r.t / r.dur);
      ctx.strokeStyle = r.color; ctx.lineWidth = r.friendly ? 3 : 2;
      ctx.globalAlpha = r.friendly ? 1 - u : 0.4 + 0.5 * u;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.maxR * (r.friendly ? u : 1), 0, 7); ctx.stroke();
      if (!r.friendly) { ctx.beginPath(); ctx.arc(r.x, r.y, r.maxR * u, 0, 7); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    // Blood Sense outlines through trees.
    if (G.senseT > 0) {
      ctx.strokeStyle = `rgba(255,42,58,${Math.min(1, G.senseT) * 0.8})`; ctx.lineWidth = 2;
      G.enemies.forEach(e => { if (!e.dead) { ctx.beginPath(); ctx.arc(e.x, e.y - e.r, e.r + 6 + Math.sin(G.t * 8) * 2, 0, 7); ctx.stroke(); } });
    }
    E.drawFx(ctx);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Forest darkness + vignette.
    const depth = W.depth(p.x);
    const sx = (p.x - cam.x) * s, sy = (p.y - 16 - cam.y) * s;
    const g = ctx.createRadialGradient(sx, sy, 60 * s, sx, sy, Math.max(vw, vh) * 0.75);
    g.addColorStop(0, 'rgba(4,4,10,0)');
    g.addColorStop(1, `rgba(4,4,10,${0.45 + depth * 0.45})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh);
    ctx.fillStyle = `rgba(40,20,30,${0.08 + depth * 0.12})`; ctx.fillRect(0, 0, vw, vh);
    if (p.hurtFlash > 0) { p.hurtFlash -= 1 / 60; ctx.fillStyle = `rgba(200,30,40,${p.hurtFlash})`; ctx.fillRect(0, 0, vw, vh); }
    if (!G.alive) { ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0, 0, vw, vh); ctx.fillStyle = '#c8323c'; ctx.font = '800 28px Almendra, Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('SUBJECT EXPIRED', vw / 2, vh / 2); }
  }

  // 3D mode: the model is drawn by AB.R3; this canvas only carries particles, numbers, health bars and markers.
  function drawOverlay3d(R3) {
    const p = G.player;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    if (!p) return;
    // particles: an affine fit of the ground plane around Kayden
    const m = R3.overlayTransform(p.x, p.y, 0.45);
    ctx.setTransform(dpr * m[0], dpr * m[1], dpr * m[2], dpr * m[3], dpr * m[4], dpr * m[5]);
    E.drawParticles(ctx, true);
    const k = Math.hypot(m[0], m[1]);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = 'center';
    // Blood Sense & Reverse-Write / Boss telegraph rings in 3D overlay
    for (const r of G.rings) {
      const u = Math.min(1, r.t / r.dur), s = R3.project(r.x, r.y, 0.08);
      const rad = r.maxR * (r.friendly ? u : 1) * k;
      ctx.strokeStyle = r.color; ctx.lineWidth = r.friendly ? 3 : 2;
      ctx.globalAlpha = r.friendly ? Math.max(0, 1 - u) : 0.45 + 0.5 * u;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, rad, rad * 0.72, 0, 0, 7); ctx.stroke();
      if (!r.friendly) {
        const inner = r.maxR * u * k;
        ctx.beginPath(); ctx.ellipse(s.x, s.y, inner, inner * 0.72, 0, 0, 7); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (G.senseT > 0) {
      ctx.strokeStyle = `rgba(200,50,60,${Math.min(1, G.senseT) * 0.9})`; ctx.lineWidth = 2.5;
      G.enemies.forEach(e => { if (e.dead) return; const s = R3.project(e.x, e.y, 0.05); const r = (e.r + 8 + Math.sin(G.t * 8) * 2) * k; ctx.beginPath(); ctx.ellipse(s.x, s.y, r, r * 0.7, 0, 0, 7); ctx.stroke(); });
    }
    // enemy health bars and appraise labels
    G.enemies.forEach(e => {
      if (e.dead) return;
      const showBar = e.hp < e.d.hp || L.has('appraise') || e.d.boss || e.shield;
      if (!showBar) return;
      const s = R3.project(e.x, e.y, e.type === 'slime' ? 0.55 : (e.d.boss ? 1.25 : 0.95));
      const w = e.d.boss ? 64 : 34, y = s.y - 8;
      ctx.fillStyle = 'rgba(246,241,231,0.95)'; roundRect(s.x - w / 2 - 2, y - 2, w + 4, 8, 4); ctx.fill();
      ctx.fillStyle = e.shield ? '#ff7a82' : '#c8323c'; roundRect(s.x - w / 2, y, Math.max(2, w * Math.max(0, e.hp / e.d.hp)), 4, 2); ctx.fill();
      if (e.shield) { ctx.strokeStyle = '#ff3b45'; ctx.lineWidth = 1.5; roundRect(s.x - w / 2 - 3, y - 3, w + 6, 10, 5); ctx.stroke(); }
      if (L.has('appraise') || e.d.boss) {
        ctx.font = '600 12px Almendra, Georgia, serif'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(246,241,231,0.95)'; ctx.fillStyle = '#1d2530';
        const txt = `${e.d.name} · Lv ${e.d.lvl}`; ctx.strokeText(txt, s.x, y - 6); ctx.fillText(txt, s.x, y - 6);
      }
    });
    // quest markers over villagers
    G.npcs.forEach(n => {
      if (n.visible === false) return; const mark = G.npcMarker(n.id); if (!mark) return;
      const s = R3.project(n.x, n.y, n.id === 'mira' ? 1.05 : 1.5);
      if (AB.Sys) AB.Sys.marker(ctx, s.x, s.y - 22, mark, G.t);
    });
    // floating numbers and words
    for (const t of E.texts) {
      const s = R3.project(t.x, t.y, 0.6);
      ctx.globalAlpha = Math.min(1, t.life * 2);
      ctx.font = (t.big ? '600 20px' : '600 15px') + ' Almendra, Georgia, serif';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(29,37,48,0.85)'; ctx.strokeText(t.text, s.x, s.y);
      ctx.fillStyle = t.color; ctx.fillText(t.text, s.x, s.y);
    }
    ctx.globalAlpha = 1;
    if (p.hurtFlash > 0) { p.hurtFlash -= 1 / 60; const g = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.3, vw / 2, vh / 2, Math.max(vw, vh) * 0.75); g.addColorStop(0, 'rgba(200,50,60,0)'); g.addColorStop(1, `rgba(200,50,60,${Math.min(0.7, p.hurtFlash * 1.4)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh); }
    if (!G.alive) { ctx.fillStyle = 'rgba(29,37,48,0.55)'; ctx.fillRect(0, 0, vw, vh); ctx.fillStyle = '#f6f1e7'; ctx.font = '600 34px Almendra, Georgia, serif'; ctx.fillText('SUBJECT EXPIRED', vw / 2, vh / 2); }
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }

  // Title backdrop: drifting ledger pages and embers.
  const tpages = Array.from({ length: 34 }, (_, i) => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random(), r: Math.random() - 0.5, id: i }));
  function drawTitle() {
    titleT += 1 / 60;
    ctx.fillStyle = '#060608'; ctx.fillRect(0, 0, vw, vh);
    const g = ctx.createRadialGradient(vw / 2, vh * 0.6, 10, vw / 2, vh * 0.6, Math.max(vw, vh) * 0.7);
    g.addColorStop(0, 'rgba(120,30,40,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh);
    for (const p of tpages) {
      const x = p.x * vw + Math.sin(titleT * 0.3 + p.id) * 20, y = ((p.y - titleT * 0.015 * p.z) % 1 + 1) % 1 * vh;
      ctx.save(); ctx.translate(x, y); ctx.rotate(p.r + titleT * 0.05 * (p.id % 2 ? 1 : -1)); ctx.scale(p.z, p.z);
      ctx.globalAlpha = 0.12 + p.z * 0.12;
      ctx.fillStyle = '#e8e1d3'; ctx.fillRect(-26, -34, 52, 68);
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; for (let i = 0; i < 8; i++) ctx.fillRect(-18, -24 + i * 7, 26 + (i * 7) % 10, 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 40; i++) {
      const x = (i * 97.3 % 1) * vw + Math.sin(titleT + i) * 12, y = vh - ((titleT * (20 + i % 7 * 8) + i * 53) % (vh + 40));
      ctx.fillStyle = `rgba(232,${120 + i % 5 * 20},70,${0.3 + (i % 3) * 0.2})`; ctx.fillRect(x, y, 2, 2);
    }
  }

  // ---------- Loop ----------
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (G.state === 'intro') {
      if (IN.take('dash') || IN.take('confirm') || IN.take('attack') || IN.take('use')) AB.Intro.input();
      if (IN.take('escape')) AB.Intro.skip();
      if (!AB.UI.offerOpen()) AB.Intro.update(dt);
    } else if (G.state === 'cutscene2' && AB.Cutscene2) {
      if (IN.take('dash') || IN.take('confirm') || IN.take('attack') || IN.take('use')) AB.Cutscene2.input();
      if (IN.take('escape')) AB.Cutscene2.skip();
      AB.Cutscene2.update(dt);
    } else if (G.state === 'play') {
      if (IN.take('escape') || IN.take('pause')) {
        const da = document.getElementById('devAuth');
        const cm = document.getElementById('chapters');
        if (da && !da.hidden) closeDevAuth();
        else if (cm && !cm.hidden) cm.hidden = true;
        else if (U.ledgerOpen()) U.closeLedger();
        else if (!U.offerOpen()) G.setPaused(!G.paused);
      }
      // hit-stop: a few frames of near-freeze on a solid blow (timers barely move, input still reads)
      if (!G.paused) { if (G.hitStop > 0) { G.hitStop -= dt; update(dt * 0.08); } else update(dt); }
      if (Math.floor(G.t * 10) !== Math.floor((G.t - dt) * 10)) { U.updateHud(); U.setQuest(G.currentQuest()); U.drawMinimap(G); }
    }
    if (G.state === 'play' && !G.paused) U.cooldowns(G.player);
    draw(dt);
    IN.endFrame();
    requestAnimationFrame(loop);
  }

  // ---------- Pause (Esc, the pause button, or leaving the tab) ----------
  G.paused = false;
  G.setPaused = function (on) {
    if (G.state !== 'play') on = false;
    if (on === G.paused) return;
    G.paused = on;
    portal(on ? 'gameplayStop' : 'gameplayStart');
    document.getElementById('pause').hidden = !on;
    document.body.classList.toggle('paused', on);
    AU.duck(on);
    if (on) { AU.sfx('open'); setTimeout(() => { const b = document.getElementById('btnResume'); if (b) b.focus(); }, 30); }
    else AU.sfx('ui');
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') G.setPaused(true); });
  addEventListener('load', () => {
    const $ = id => document.getElementById(id);
    $('btnPause').addEventListener('click', () => G.setPaused(true));
    $('btnResume').addEventListener('click', () => G.setPaused(false));
    $('btnPLedger').addEventListener('click', () => { G.setPaused(false); U.openLedger(); });
    const snd = () => { $('btnPSound').textContent = AB.Audio.muted ? 'Sound: off' : 'Sound: on'; };
    $('btnPSound').addEventListener('click', () => { $('btnMute').click(); snd(); });
    $('btnMute').addEventListener('click', () => setTimeout(snd, 0));
    $('btnPTitle').addEventListener('click', () => { try { L.save(); } catch (e) {} location.reload(); });
    $('pause').addEventListener('click', e => { if (e.target.id === 'pause') G.setPaused(false); });
    snd();
  });
  // a game portal SDK can hold the boot until it is ready (window.AB_READY)
  addEventListener('load', () => Promise.resolve(window.AB_READY).then(G.boot, G.boot));
})();
