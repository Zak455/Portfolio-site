// Aetherbound: Epilogue "The Last Morning". No System: Tab opens Kayden's journal, HUD bars fade,
// no XP, numbers or System windows. Six small goals close each person's story, then breakfast and credits.
(function () {
  const T = AB.TILE, L = AB.Ledger, U = AB.UI, E = AB.Ent, AU = AB.Audio, C = AB.Chapters, W = AB.World;
  const Epi = {};
  AB.Epi = Epi;

  const S = () => L.S;
  const on = () => !!(S() && S().flags && S().flags.epilogue);
  const G = () => AB.Game;
  const st = () => {
    const f = S().flags;
    if (!f.ep) { const c = S().counts; f.ep = { mira: 0, bren: 0, herbs: 1, hesk: 0, sable: 0, nadia: 0, base: { chops: c.chops || 0, herbs: c.herbs || 0, dummy: c.dummy || 0 } }; }
    return f.ep;
  };
  const npc = id => (G().npcs || []).find(n => n.id === id);
  const DUMMY_HITS = 5, LOGS = 2, HERBS = 3;

  // ---------- Goals (written in Kayden's words) ----------
  function goals() {
    const e = st(), c = S().counts, b = e.base;
    const logs = Math.min(LOGS, (c.chops || 0) - (b.chops || 0));
    const herbs = Math.min(HERBS, (c.herbs || 0) - (b.herbs || 0));
    const hits = Math.min(DUMMY_HITS, (c.dummy || 0) - (b.dummy || 0));
    return [
      { id: 'mira', done: e.mira >= 2, text: 'Say good morning to Mira. Properly, this time.', who: 'miraAdult' },
      { id: 'herbs', done: e.herbs >= 2, text: `Pick herbs for Mother's tea (${herbs} / ${HERBS}).`, where: 'herb' },
      { id: 'bren', done: e.bren >= 3, who: 'villager',
        text: e.bren === 0 ? 'Bren looked worried about the mill. Ask him what is wrong.'
          : e.bren === 1 ? `Fell dead trees for Bren's mill wheel (${logs} / ${LOGS}).`
          : 'Take the logs to Bren.', where: e.bren === 1 ? 'tree' : null },
      { id: 'hesk', done: e.hesk >= 3, who: 'hesk',
        text: e.hesk === 0 ? 'Old Hesk is up early. He always wants something.'
          : e.hesk === 1 ? `Five clean strikes on the old dummy (${hits} / ${DUMMY_HITS}).`
          : 'Tell Hesk I am done.', where: e.hesk === 1 ? 'dummy' : null },
      { id: 'sable', done: e.sable >= 2, who: 'sable',
        text: e.sable === 0 ? 'Find Sable. She has been quiet since the Archive.' : 'Meet Sable at the stone circle.' },
      { id: 'nadia', done: e.nadia >= 2, who: 'nadia', text: 'Thank Nadia. I never did.' },
    ];
  }
  const allDone = () => goals().every(g => g.done);
  Epi.goals = goals;

  // ---------- Setup ----------
  Epi.begin = function (opts) {
    const f = S().flags;
    if (!opts || !opts.loaded || !f.ep) {
      f.ep = null; st();
    }
    f.hatchet = true;
    S().offers = [];
    placeNpcs(true);
    quiet(true);
    wrapLog();
  };

  function quiet(v) {
    document.body.classList.toggle('ep-quiet', !!v);
    const b = document.getElementById('btnLedger'); if (b) b.textContent = v ? 'Journal · Tab' : 'Ledger · Tab';
    const tb = document.querySelector('#touch .tb.l'); if (tb) tb.textContent = v ? 'JOURNAL' : 'LEDGER';
  }

  // Where each person stands for the current state of their goal. NPCs walk there.
  function spots() {
    const e = st(), out = {};
    if (e.hesk === 1 || e.hesk === 2) out.hesk = { x: 19.2 * T, y: 23.6 * T };
    if (e.sable >= 1 && W.CIRCLE) out.sable = { x: W.CIRCLE.x - 1.2 * T, y: W.CIRCLE.y + 0.4 * T };
    if (e.final) Object.assign(out, {
      elowen: { x: 23.5 * T, y: 17.5 * T }, miraAdult: { x: 22.2 * T, y: 18.4 * T }, hesk: { x: 25.0 * T, y: 18.6 * T },
      sable: { x: 24.6 * T, y: 16.6 * T }, nadia: { x: 21.8 * T, y: 16.8 * T }, villager: { x: 26.4 * T, y: 17.8 * T },
    });
    return out;
  }
  function placeNpcs(snap) {
    const sp = spots();
    (G().npcs || []).forEach(n => {
      const t = sp[n.id]; if (!t) { n.tx = n.ty = undefined; return; }
      n.tx = t.x; n.ty = t.y;
      if (snap) { n.x = t.x; n.y = t.y; }
    });
  }

  // ---------- Frame update ----------
  let lastNpcs = null;
  Epi.update = function (dt) {
    const g = G();
    if (g.npcs !== lastNpcs) { lastNpcs = g.npcs; placeNpcs(true); }
    if (!document.body.classList.contains('ep-quiet')) quiet(true);
    wrapLog();
    (g.npcs || []).forEach(n => {
      if (n.tx === undefined) return;
      const dx = n.tx - n.x, dy = n.ty - n.y, d = Math.hypot(dx, dy);
      if (d < 2) return;
      const s = Math.min(d, (d > 12 * T ? 260 : 95) * dt);
      n.x += dx / d * s; n.y += dy / d * s;
    });
    const e = st(), c = S().counts, b = e.base;
    if (e.herbs < 2 && (c.herbs || 0) - (b.herbs || 0) >= HERBS) { e.herbs = 2; note('Enough for Mother\'s tea. She likes the bitter ones best.'); L.save(); }
    if (e.bren === 1 && (c.chops || 0) - (b.chops || 0) >= LOGS) { e.bren = 2; note('Two good logs. Bren will be glad.'); L.save(); }
    if (e.hesk === 1 && (c.dummy || 0) - (b.dummy || 0) >= DUMMY_HITS) { e.hesk = 2; note('My arm remembers every lesson. So does the dummy.'); L.save(); }
    if (!e.homeNoted && allDone()) { e.homeNoted = true; note('That is everyone. Time to go home.'); L.save(); }
  };

  // ---------- Conversations ----------
  Epi.talk = function (n, say, K, N) {
    const e = st();
    const P = (who, text) => ({ who, text });
    const done = () => { L.save(); placeNpcs(false); };
    if (e.final) return say([N('Sit, sit. Eat while it is warm.')]);

    if (n.id === 'miraAdult') {
      if (e.mira < 2) return say([
        K('Morning, Mira.'),
        N('Morning? That is it? You crossed a dead world for me and all I get is "morning"?'),
        K('Good morning, Mira. I am very glad you exist.'),
        N('...Better. Much better.'),
        N('I keep checking my hands. I thought they would feel like ink. They just feel like hands.'),
        K('She used to fade at the edges. Now she is sharp as a thorn. I will never get tired of that.', true),
        N('Go do your rounds, Kay. Everyone wants to see you without that red glow in your eyes. I will save you a seat.'),
      ], () => { e.mira = 2; done(); });
      return say([N('My seat is the one by the window. Yours is next to Father\'s. Mother kept it clear.')]);
    }

    if (n.id === 'villager') {
      if (e.bren === 0) return say([
        N('Young Break! Just the man. The mill wheel split a paddle in the night. Felt like the whole world cracked.'),
        N('I would go myself, but my knees are older than that river. The dead trees past the east fields are dry as bone.'),
        N('Two logs would see me through. Hesk left a hatchet on your belt, I see.'),
        K('Strike near a dead tree and I swing the hatchet instead of the sword.', true),
      ], () => { e.bren = 1; done(); });
      if (e.bren === 1) return say([N('Dead trees grow out east and up north. Grey bark, no leaves. Two logs, lad.')]);
      if (e.bren === 2) return say([
        K('Two logs, as promised.'),
        N('Bless you. Dry and straight. The wheel will turn by noon.'),
        N('Strange, is it not? For years I dreamt in numbers. Sacks counted, debts counted. Last night I dreamt of my wife\'s laugh.'),
        K('Everyone counted for something. Now they just count.', true),
      ], () => { e.bren = 3; done(); });
      return say([N('Hear that? The wheel is turning already in my head. Off to breakfast with you.')]);
    }

    if (n.id === 'hesk') {
      if (e.hesk === 0) return say([
        N('Up before the sun, same as me. Good.'),
        N('No more System telling you how strong you are, eh? Then you will have to find out the old way.'),
        N('Meet me by the training dummy. Five clean strikes. Sword on J, or a click. I want to see your feet, not your numbers.'),
      ], () => { e.hesk = 1; done(); });
      if (e.hesk === 1) return say([N('The dummy will not hit itself, boy. Five strikes.')]);
      if (e.hesk === 2) return say([
        N('Hm. Your left foot still drifts. Your father\'s did too.'),
        K('Is that a compliment?'),
        N('It is the only one you are getting today.'),
        N('He would have liked this morning, Kayden. A quiet one. He never got enough of them.'),
        N('Go on. I will put the dummy away. It has earned a rest, same as you.'),
      ], () => { e.hesk = 3; done(); });
      return say([N('Eat something. You fight like a man who skipped breakfast.')]);
    }

    if (n.id === 'sable') {
      if (e.sable === 0) return say([
        N('Kayden. I was going to find you, then I lost my nerve.'),
        N('Walk to the stone circle with me? There is something I need to see with someone beside me.'),
        K('The circle is east, at the end of the old trail. She is already walking.', true),
      ], () => { e.sable = 1; done(); });
      const far = Math.hypot(G().player.x - W.CIRCLE.x, G().player.y - W.CIRCLE.y) > 8 * T || Math.hypot(n.x - n.tx, n.y - n.ty) > 2 * T;
      if (e.sable === 1 && far) return say([N('The stone circle, Kayden. East, along the old trail.')]);
      if (e.sable === 1) return say([
        N('Twenty years I served the Archive. I wrote people into stone and called it order.'),
        N('I came here every night this week, waiting for the stones to glow red again. They never do.'),
        K('They are just stones now.'),
        N('Just stones. Moss and rain and lovers carving their names. That is the most beautiful thing I have ever seen.'),
        N('I do not know who I am without a ledger to keep, Kayden.'),
        K('Nobody does. That is the point. You get to find out.'),
        N('...Then I will start by eating breakfast. I am told it is a family tradition.'),
      ], () => { e.sable = 2; done(); });
      return say([N('Go on ahead. I will follow when I am ready. Not long.')]);
    }

    if (n.id === 'nadia') {
      if (e.nadia < 2) return say([
        N('You look like a man with something stuck in his throat.'),
        K('Nadia. In the camp, when I wanted to give up, you sat with me all night. I never thanked you.'),
        N('You pulled a stranger\'s kid off a crosswalk once, in a city neither of us will see again. I think we are even.'),
        N('I opened a little apothecary by the well. Real medicine. Boiled water. Your idea, I hear.'),
        K('Two people from 2026, running a shop in Thornwick. Mother will think we are mad.'),
        N('Your mother already thinks I am mad. She also already invited me to breakfast. Go on.'),
      ], () => { e.nadia = 2; done(); });
      return say([N('I will be along. I am bringing honey. Do not tell Hesk.')]);
    }

    if (n.id === 'elowen') {
      if (!allDone()) {
        const left = goals().filter(g => !g.done).length;
        return say([
          N('Breakfast is when everyone is home, love. Not before.'),
          K(left === 1 ? 'One more thing to do. My journal says so.' : `I still have ${left} things in my journal.`, true),
        ]);
      }
      return breakfast(n, say, K, N);
    }
    return say([N('Good morning, Kayden.')]);
  };

  // ---------- The ending ----------
  function breakfast(n, say, K, N) {
    const e = st();
    e.final = true; L.save();
    fade(true);
    setTimeout(() => {
      placeNpcs(true);
      const p = G().player; p.x = 24.2 * T; p.y = 19.6 * T; p.face = -Math.PI / 2;
      fade(false);
      say([
        { who: 'Kayden', thought: true, text: 'Every chair is full but one. Mother still sets it. His sword hangs on the wall above it.' },
        { who: 'Elowen Break', text: 'I made the tea with the herbs you picked. Bitter, the way I like it. You remembered.' },
        { who: 'Mira Break', text: 'Kay, pass the bread before Hesk eats all of it.' },
        { who: 'Old Hesk', text: 'A man of my age needs his strength.' },
        { who: 'Nadia Okafor', text: 'A man of your age needs less honey. I am confiscating it.' },
        { who: 'Sable Vorne', text: 'Is it always this loud?' },
        { who: 'Elowen Break', text: 'Always. You will get used to it.' },
        { who: 'Elowen Break', text: 'Garrick would have said grace. Something short and gruff.' },
        { who: 'Kayden', text: 'Then I will say it. For the ones who held the line. And for the mornings they gave us.' },
        { who: 'Mira Break', text: '...That was not short or gruff.' },
        { who: 'Kayden', text: 'I am still learning.' },
        { who: 'Kayden', thought: true, text: 'I died once, on a cold street, with an unanswered text from my mother in my pocket. I was reborn into a world that wanted to write me down.' },
        { who: 'Kayden', thought: true, text: 'Nobody writes me now. I just get to live here. With them.' },
        { who: 'Kayden', thought: true, text: 'It is enough. It is more than enough.' },
      ], () => {
        S().flags.gameComplete = true;
        L.unlockChapter('epilogue');
        L.save();
        setTimeout(credits, 600);
      });
    }, 900);
  }

  function fade(v) {
    let f = document.getElementById('epFade');
    if (!f) { f = document.createElement('div'); f.id = 'epFade'; document.body.appendChild(f); }
    f.classList.toggle('on', !!v);
  }

  const CAST = [
    ['Kayden Break', 'who lived twice'], ['Elowen Break', 'healer, mother'], ['Garrick Break', 'who held the line'],
    ['Mira Break', 'unwritten, and here'], ['Old Hesk', 'hunter, retainer'], ['Sable Vorne', 'scholar, free'],
    ['Nadia Okafor', 'apothecary of Thornwick'], ['Bren the Miller', 'whose wheel turns by noon'],
  ];
  function credits() {
    const g = G(); g.state = 'end';
    document.getElementById('hud').hidden = true;
    document.getElementById('touch').hidden = true;
    let el = document.getElementById('epCredits');
    if (!el) { el = document.createElement('div'); el.id = 'epCredits'; document.body.appendChild(el); }
    el.innerHTML = `<div class="roll">
      <div class="big">AETHERBOUND</div>
      <div class="sub">The End</div>
      <div class="gap"></div>
      ${CAST.map(([a, b]) => `<div class="row"><b>${a}</b><span>${b}</span></div>`).join('')}
      <div class="gap"></div>
      <p>Thornwick, the first morning without the Ledger.</p>
      <p class="small">Cutscene voices, baby cry and lullaby: ElevenLabs (AI text-to-speech and sound effects)</p>
      <p class="small">Models and interface art: Quaternius and Kenney (CC0)</p>
      <p>Thank you for playing.</p>
    </div>
    <div class="menu"><button class="btn" id="epStay">Keep walking Thornwick</button><button class="btn ghost" id="epTitle">Back to title</button></div>`;
    el.hidden = false;
    AU.ambience && AU.ambience('forest');
    setTimeout(() => el.classList.add('show'), 30);
    el.querySelector('#epStay').onclick = () => {
      el.hidden = true; el.classList.remove('show');
      g.state = 'play';
      document.getElementById('hud').hidden = false;
      document.getElementById('touch').hidden = !AB.Input.touch;
      note('Nothing left in my journal. Just the morning.');
    };
    el.querySelector('#epTitle').onclick = () => location.reload();
  }
  Epi.credits = credits;

  // ---------- Journal (replaces the Ledger) ----------
  function journalEl() {
    let el = document.getElementById('journal');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'journal'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Journal');
    document.body.appendChild(el);
    el.addEventListener('click', ev => { if (ev.target.id === 'jClose' || ev.target === el) closeJournal(); });
    return el;
  }
  function renderJournal() {
    const el = journalEl(), gs = goals(), e = st(), home = allDone();
    const items = gs.map(g => `<li class="${g.done ? 'done' : ''}">${esc(g.text)}</li>`).join('')
      + `<li class="${e.final ? 'done' : home ? 'next' : 'later'}">${home ? 'Go home. Breakfast. Mother is waiting.' : 'Then home for breakfast.'}</li>`;
    el.innerHTML = `<div class="page">
      <header><h2>Kayden's Journal</h2><button id="jClose">Close [Tab]</button></header>
      <p class="date">The first morning after.</p>
      <p class="entry">No status window. No level. When I press the old key out of habit, this is all that opens now. My own handwriting.</p>
      <p class="entry">A few things I want to do before breakfast:</p>
      <ul>${items}</ul>
      <p class="sig">K.B.</p>
    </div>`;
  }
  function openJournal() { renderJournal(); journalEl().hidden = false; AU.sfx('open'); }
  function closeJournal() { const el = document.getElementById('journal'); if (el && !el.hidden) { el.hidden = true; AU.sfx('ui'); } }
  const journalOpen = () => { const el = document.getElementById('journal'); return !!(el && !el.hidden); };
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  // A soft handwritten note instead of a System window.
  function note(text) {
    let box = document.getElementById('epNotes');
    if (!box) { box = document.createElement('div'); box.id = 'epNotes'; document.getElementById('hud').appendChild(box); }
    const d = document.createElement('div'); d.className = 'n'; d.textContent = text; box.prepend(d);
    while (box.children.length > 3) box.lastChild.remove();
    setTimeout(() => d.classList.add('out'), 4200); setTimeout(() => d.remove(), 5200);
    AU.sfx('pick');
  }
  Epi.note = note;

  // ---------- Hooks ----------
  const origOpen = U.openLedger, origClose = U.closeLedger, origIsOpen = U.ledgerOpen;
  U.openLedger = function () { if (on()) return openJournal(); return origOpen.apply(this, arguments); };
  U.closeLedger = function () { if (journalOpen()) return closeJournal(); return origClose.apply(this, arguments); };
  U.ledgerOpen = function () { return journalOpen() || origIsOpen.apply(this, arguments); };

  const origSetQuest = U.setQuest;
  U.setQuest = function (q) {
    if (!on()) { U.el.quest.classList.remove('journal'); return origSetQuest.apply(this, arguments); }
    const e = st(), next = goals().find(g => !g.done);
    const text = e.final ? 'Nothing left to do. Just the morning.' : next ? next.text : 'Go home. Breakfast. Mother is waiting.';
    U.el.quest.hidden = false;
    U.el.quest.classList.remove('directive'); U.el.quest.classList.add('journal');
    U.el.quest.innerHTML = `<div class="qk">JOURNAL · TAB</div><div class="qx">${esc(text)}</div>`;
  };

  // No XP, levels, numbers or System windows in the epilogue.
  ['skillXP', 'charXP'].forEach(k => { const o = L[k]; if (o) L[k] = function () { if (on()) return; return o.apply(this, arguments); }; });
  const origFloat = E.float; E.float = function () { if (on()) return; return origFloat.apply(this, arguments); };
  function wrapLog() {
    const o = U.log; if (o._ep) return;
    const w = function () { if (on()) return; return o.apply(this, arguments); };
    w._ep = true; w._sys = o._sys; U.log = w;
  }
  setTimeout(wrapLog, 0);
  document.addEventListener('DOMContentLoaded', () => setTimeout(wrapLog, 0));

  const oTalk = C.talk, oMarker = C.npcMarker, oTarget = C.questTarget, oUpdate = C.update, oSetup = C.setupChapter;
  C.talk = function (n, say, K, N) { if (C.currentId() === 'epilogue') return Epi.talk(n, say, K, N); return oTalk.apply(this, arguments); };
  C.npcMarker = function (id) { if (C.currentId() === 'epilogue') return null; return oMarker.apply(this, arguments); };
  C.questTarget = function () {
    if (C.currentId() !== 'epilogue') return oTarget.apply(this, arguments);
    const e = st(); if (e.final) return null;
    const next = goals().find(g => !g.done);
    if (!next) return npc('elowen') || null;
    if (next.where === 'dummy') return W.dummy;
    if (next.id === 'sable' && e.sable === 1) return W.CIRCLE;
    if (next.where === 'tree') { const p = G().player; let best = null, bd = 1e12; W.deadTrees.forEach(d => { if (!d.alive) return; const dd = Math.hypot(d.x - p.x, d.y - p.y); if (dd < bd) { bd = dd; best = d; } }); return best; }
    if (next.where === 'herb') { const p = G().player; let best = null, bd = 1e12; W.herbs.forEach(h => { if (!h.alive) return; const dd = Math.hypot(h.x - p.x, h.y - p.y); if (dd < bd) { bd = dd; best = h; } }); return best; }
    return next.who ? npc(next.who) : null;
  };
  C.update = function (dt, g) { if (C.currentId() === 'epilogue') return Epi.update(dt); return oUpdate.apply(this, arguments); };
  C.setupChapter = function (chId) {
    if (chId !== 'epilogue') { quiet(false); const el = document.getElementById('journal'); if (el) el.hidden = true; }
    return oSetup.apply(this, arguments);
  };

  // ---------- Styles ----------
  const css = `
  body.ep-quiet .hud-tl .bars,body.ep-quiet .hud-tl .portrait b,body.ep-quiet #hotbar,body.ep-quiet #badge,body.ep-quiet #log,
  body.ep-quiet #touch .tb.c,body.ep-quiet #touch .tb.h,body.ep-quiet #touch .tb.w,body.ep-quiet #touch .tb.d{opacity:0;pointer-events:none;transition:opacity 2.4s ease}
  body.ep-quiet .hud-tl{transition:background 2s}
  #quest.journal{background:#f6eedb!important;color:#3a2c1e;border:0!important;border-left:3px solid #a8823e!important;box-shadow:0 3px 10px rgba(0,0,0,.25)!important;transform:rotate(-.6deg);clip-path:none!important}
  #quest.journal::before,#quest.journal::after{display:none!important}
  #quest.journal .qk{color:#8a6a3a!important;letter-spacing:.14em!important;text-shadow:none!important}
  #quest.journal .qk::before{content:""!important}
  #quest.journal .qx{color:#3a2c1e!important;font-size:13px;line-height:1.45;font-weight:700}
  #journal{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(20,14,10,.55);padding:16px}
  #journal[hidden]{display:none}
  #journal .page{width:min(520px,100%);max-height:88vh;overflow:auto;background:#f6eedb;color:#3a2c1e;border-radius:6px;padding:22px 26px 18px;
    box-shadow:0 18px 50px rgba(0,0,0,.45),inset 0 0 0 1px #d9c9a6;background-image:repeating-linear-gradient(#f6eedb 0 27px,#e6d8b8 27px 28px);font-family:var(--text);font-weight:700}
  #journal header{display:flex;align-items:center;justify-content:space-between;gap:10px;border-bottom:2px solid #a8823e;padding-bottom:6px;margin-bottom:8px}
  #journal h2{margin:0;font-family:var(--display);font-size:26px;color:#5a3c1e}
  #journal #jClose{background:none;border:1px solid #a8823e;color:#5a3c1e;border-radius:4px;padding:4px 10px;font:inherit;font-size:12px;cursor:pointer}
  #journal .date{color:#8a6a3a;margin:4px 0 8px;font-size:14px}
  #journal .entry{margin:0 0 6px;font-size:15px;line-height:1.75}
  #journal ul{list-style:none;padding:0;margin:8px 0 10px}
  #journal li{position:relative;padding-left:26px;font-size:15px;line-height:1.75}
  #journal li::before{content:'';position:absolute;left:4px;top:7px;width:12px;height:12px;border:2px solid #7a5a32;border-radius:2px}
  #journal li.done{color:#8a7a62;text-decoration:line-through;text-decoration-thickness:2px}
  #journal li.done::after{content:'';position:absolute;left:8px;top:4px;width:6px;height:11px;border:solid #2f6b3a;border-width:0 3px 3px 0;transform:rotate(40deg)}
  #journal li.later{color:#8a7a62}
  #journal li.next{color:#8a3a1e}
  #journal .sig{text-align:right;margin:0;color:#8a6a3a;font-family:var(--display);font-size:20px}
  #epNotes{position:absolute;left:50%;top:84px;transform:translateX(-50%);display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none;z-index:5}
  #epNotes .n{background:#f6eedb;color:#3a2c1e;font-family:var(--text);font-weight:700;font-size:14px;padding:8px 14px;border-radius:4px;border-left:3px solid #a8823e;
    box-shadow:0 4px 12px rgba(0,0,0,.25);max-width:min(420px,86vw);animation:epIn .5s ease both;transition:opacity .9s}
  #epNotes .n.out{opacity:0}
  @keyframes epIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
  #epFade{position:fixed;inset:0;background:#fff4dc;opacity:0;pointer-events:none;transition:opacity .9s;z-index:55}
  #epFade.on{opacity:1}
  #epCredits{position:fixed;inset:0;z-index:70;background:radial-gradient(circle at 50% 30%,#3a2c22,#120d0b);color:#f4ecd8;display:flex;flex-direction:column;align-items:center;justify-content:center;
    gap:18px;padding:24px 16px;opacity:0;transition:opacity 1.6s;overflow:hidden;text-align:center}
  #epCredits[hidden]{display:none}
  #epCredits.show{opacity:1}
  #epCredits .roll{max-width:520px;width:100%;animation:epRoll 2.4s ease both}
  #epCredits .big{font-family:var(--display);font-size:clamp(34px,8vw,56px);color:#e0b15a;letter-spacing:.06em}
  #epCredits .sub{font-family:var(--display);font-size:22px;color:#cbbd98}
  #epCredits .gap{height:18px}
  #epCredits .row{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid rgba(224,177,90,.2);padding:6px 0;font-family:var(--text);font-weight:700;font-size:15px}
  #epCredits .row span{color:#cbbd98;text-align:right}
  #epCredits p{font-family:var(--text);font-weight:700;color:#cbbd98;margin:6px 0}
  #epCredits .menu{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
  @keyframes epRoll{from{opacity:0;transform:translateY(30px)}to{opacity:1;transform:none}}`;
  const tag = document.createElement('style'); tag.textContent = css; document.head.appendChild(tag);
})();
