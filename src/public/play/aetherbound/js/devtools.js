// Aetherbound: Dev tools panel (Dev Mode only). Pick any abilities and spells, toggle cheats, quick actions.
(function () {
  const G = AB.Game, L = AB.Ledger, E = AB.Ent, U = AB.UI, AU = AB.Audio;
  const KEY = 'aetherbound_dev_cheats';
  const CHEATS = [
    ['god', 'Invincible', 'Take no damage; HP stays full.'],
    ['noclip', 'Walk through walls', 'Ignore walls, water, cliffs and trees.'],
    ['mana', 'Infinite mana', 'Mana never runs out.'],
    ['onehit', 'One-hit kills', 'Every hit kills, bosses included.'],
    ['speed', 'Double speed', 'Move twice as fast.'],
    ['noCd', 'No cooldowns', 'Attack, cast, heal, dash and Rewrite with no wait.'],
    ['xp', 'Triple skill XP', 'Skills and levels grow three times faster.'],
  ];
  let on = {};
  try { on = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { on = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(on)); } catch (e) {} };
  G.cheatOn = k => !!(on[k] && G.isDevMode && G.isDevMode());
  { const sx = L.skillXP, cx = L.charXP;
    L.skillXP = function (id, base, opt) { return sx.call(this, id, base * (G.cheatOn('xp') ? 3 : 1), opt); };
    L.charXP = function (n, quiet) { return cx.call(this, n * (G.cheatOn('xp') ? 3 : 1), quiet); }; }

  const css = `
#devPanel{position:fixed;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(10,8,12,.72);backdrop-filter:blur(4px)}
#devPanel[hidden]{display:none!important}
#devPanel .dp{width:min(720px,100%);max-height:calc(100vh - 32px);overflow:auto;background:rgba(18,14,20,.97);border:1px solid var(--gold);border-radius:8px;padding:18px 20px 20px;color:#fffaf0;box-shadow:0 16px 40px rgba(0,0,0,.5)}
#devPanel h2{margin:0;font-size:24px;letter-spacing:.06em;color:#ffe7b8}
#devPanel .top{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:4px}
#devPanel h3{margin:16px 0 8px;font-size:13px;letter-spacing:.2em;color:var(--gold)}
#devPanel .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}
#devPanel label.tg{display:flex;gap:10px;align-items:flex-start;padding:9px 10px;border:1px solid #3a3440;border-radius:6px;cursor:pointer;background:rgba(255,255,255,.03)}
#devPanel label.tg.on{border-color:var(--gold);background:rgba(224,177,90,.14)}
#devPanel label.tg input{margin-top:3px;accent-color:#e0b15a;width:16px;height:16px;flex:none}
#devPanel label.tg b{display:block;font-size:15px}
#devPanel label.tg small{display:block;font-size:12px;color:#cdbfa6;line-height:1.35;margin-top:2px}
#devPanel .row{display:flex;flex-wrap:wrap;gap:8px}
#devPanel .btn{min-height:38px;font-size:13px;padding:8px 12px}
#devPanel .note{font-size:12px;color:#cdbfa6;margin-top:4px}
#devPanel label.tg b,#devPanel label.tg small,#devPanel .note{font-family:Lora,Georgia,serif!important;font-weight:700!important}
`;
  function el(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  let panel;
  function build() {
    const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    panel = el(`<div id="devPanel" hidden role="dialog" aria-label="Dev tools"><div class="dp">
      <div class="top"><h2>Dev Tools</h2><button class="btn ghost" id="dpClose">Close</button></div>
      <div class="note">Only active while Dev Mode is on. Open with F2 or from the pause menu.</div>
      <h3>CHEATS</h3><div class="grid" id="dpCheats"></div>
      <h3>ABILITIES</h3><div class="row" style="margin-bottom:8px"><button class="btn ghost" id="dpAbAll">Select all</button><button class="btn ghost" id="dpAbNone">Clear all</button></div><div class="grid" id="dpAbil"></div>
      <h3>SPELLS AND GEAR</h3><div class="grid" id="dpSpells"></div>
      <h3>QUICK ACTIONS</h3><div class="row" id="dpActs"></div>
    </div></div>`);
    document.body.appendChild(panel);
    panel.addEventListener('click', e => { if (e.target.id === 'devPanel') close(); });
    panel.querySelector('#dpClose').addEventListener('click', close);
    panel.querySelector('#dpAbAll').addEventListener('click', () => { const S = L.S; Object.keys(AB.ABILITIES).forEach(a => { if (!S.abilities.includes(a)) S.abilities.push(a); }); L.save(); render(); });
    panel.querySelector('#dpAbNone').addEventListener('click', () => { L.S.abilities.length = 0; L.save(); render(); });
  }
  function tg(id, name, desc, checked) {
    return `<label class="tg${checked ? ' on' : ''}"><input type="checkbox" data-id="${id}"${checked ? ' checked' : ''}><span><b>${name}</b><small>${desc}</small></span></label>`;
  }
  const SPELLS = [
    ['healing', 'Healing Magic [H]', 'Heal yourself with mana.', S => S.skills.healing.unlocked, (S, v) => { S.skills.healing.unlocked = v; }],
    ['reverseWrite', 'Reverse-Write [R]', 'Shockwave that breaks Ledger shields.', S => !!S.flags.reverseWrite, (S, v) => { S.flags.reverseWrite = v; }],
    ['hatchet', 'Hatchet', 'Chop marked dead trees.', S => !!S.flags.hatchet, (S, v) => { S.flags.hatchet = v; }],
    ['allSkills', 'All skills unlocked', 'Unlock every skill in the Ledger.', S => Object.keys(S.skills).every(k => S.skills[k].unlocked), (S, v) => { if (v) Object.keys(S.skills).forEach(k => { S.skills[k].unlocked = true; }); }],
  ];
  function render() {
    if (!panel) return;
    const S = L.S;
    const c = panel.querySelector('#dpCheats');
    c.innerHTML = CHEATS.map(([k, n, d]) => tg(k, n, d, !!on[k])).join('');
    c.querySelectorAll('input').forEach(i => i.addEventListener('change', () => { on[i.dataset.id] = i.checked; save(); render(); }));
    const a = panel.querySelector('#dpAbil');
    a.innerHTML = Object.keys(AB.ABILITIES).map(k => tg(k, AB.ABILITIES[k].name + ' · ' + AB.ABILITIES[k].type, AB.ABILITIES[k].desc, S.abilities.includes(k))).join('');
    a.querySelectorAll('input').forEach(i => i.addEventListener('change', () => {
      const id = i.dataset.id, ix = S.abilities.indexOf(id);
      if (i.checked && ix < 0) S.abilities.push(id); else if (!i.checked && ix >= 0) S.abilities.splice(ix, 1);
      L.save(); render();
    }));
    const sp = panel.querySelector('#dpSpells');
    sp.innerHTML = SPELLS.map(([k, n, d, get]) => tg(k, n, d, get(S))).join('');
    sp.querySelectorAll('input').forEach(i => i.addEventListener('change', () => { const r = SPELLS.find(x => x[0] === i.dataset.id); r[4](S, i.checked); L.save(); render(); }));
    const acts = [
      ['Full heal', () => { S.hp = L.maxHp(); S.mp = L.maxMp(); }],
      ['+1 level', () => { L.charXP(L.levelNeed(S.level) + 1, true); }],
      ['+5 levels', () => { for (let n = 0; n < 5; n++) L.charXP(L.levelNeed(S.level) + 1, true); }],
      ['+5 stat points', () => { S.statPts = (S.statPts || 0) + 5; }],
      ['+5 all skill levels', () => { Object.keys(S.skills).forEach(k => { if (S.skills[k].unlocked) S.skills[k].lvl += 5; }); }],
      ['Best weapon', () => { S.weaponTier = Math.max(S.weaponTier || 0, 3); }],
      ['Kill all enemies', () => { (G.enemies || []).forEach(e => { if (!e.dead && G.damageEnemy) G.damageEnemy(e, 1e6, 'dev', 0); }); }],
    ];
    const ac = panel.querySelector('#dpActs');
    ac.innerHTML = acts.map((x, i) => `<button class="btn ghost" data-i="${i}">${x[0]}</button>`).join('');
    ac.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      try { acts[+b.dataset.i][1](); L.save(); } catch (e) { console.warn(e); }
      try { AU.sfx('skill'); } catch (e) {}
      render();
    }));
  }
  function open() {
    if (!G.isDevMode || !G.isDevMode()) return;
    if (!panel) build();
    if (G.state === 'play' && !G.paused) G.setPaused(true);
    render(); panel.hidden = false;
  }
  function close() { if (panel) panel.hidden = true; }
  G.openDevTools = open;

  // Per-frame effects that are simplest to apply here.
  G.devTick = function (p, S) {
    if (!G.isDevMode || !G.isDevMode()) return;
    if (on.god) { S.hp = L.maxHp(); p.inv = Math.max(p.inv || 0, 0.05); }
    if (on.mana) S.mp = L.maxMp();
    if (on.noCd) { p.atkCd = Math.min(p.atkCd, 0); p.castCd = Math.min(p.castCd, 0); p.healCd = Math.min(p.healCd, 0); p.rewriteCd = Math.min(p.rewriteCd, 0); p.dashCd = Math.min(p.dashCd, 0); p.senseCd = Math.min(p.senseCd, 0); }
  };

  addEventListener('load', () => {
    const b = document.getElementById('btnPDevTools');
    if (b) b.addEventListener('click', open);
    document.addEventListener('keydown', e => {
      if (e.key === 'F2') { e.preventDefault(); if (panel && !panel.hidden) close(); else open(); }
      else if (e.key === 'Escape' && panel && !panel.hidden) { e.preventDefault(); e.stopImmediatePropagation(); close(); }
    }, true);
  });
})();
