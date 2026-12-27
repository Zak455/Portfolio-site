// System windows: the Ledger speaks through floating holographic panels instead of signposts.
// Quest accepted / complete, level up, skills, titles and directives each open a glass window
// at the top of the screen (one at a time, queued). Smaller updates become slim System toasts.
// Also exports AB.Sys.marker(ctx, x, y, mark, t) for the floating quest markers over NPCs.
(function () {
  const AB = window.AB = window.AB || {};
  const Sys = AB.Sys = {};
  const CY = '#63dcff', GOLD = '#ffcf6a', RED = '#ff4a5a';

  const css = `
#sysLayer{position:fixed;left:0;right:0;top:12%;display:flex;justify-content:center;pointer-events:none;z-index:24;padding:0 16px}
.sysw{--c:${CY};--cg:rgba(99,220,255,.35);position:relative;min-width:min(480px,92vw);max-width:min(640px,94vw);padding:20px 34px 22px;
  background:linear-gradient(180deg,rgba(10,22,40,.88),rgba(6,12,26,.92));border:1px solid var(--c);
  box-shadow:0 0 0 1px rgba(0,0,0,.6),0 0 24px var(--cg),inset 0 0 28px rgba(99,220,255,.10);
  font-family:Almendra, Georgia, serif;color:#e8f7ff;text-align:center;overflow:hidden;
  transform-origin:center;animation:sysOpen .42s cubic-bezier(.2,.9,.2,1) both}
.sysw.gold{--c:${GOLD};--cg:rgba(255,207,106,.35)}
.sysw.red{--c:${RED};--cg:rgba(255,74,90,.4)}
.sysw::before{content:"";position:absolute;inset:0;pointer-events:none;
  background:repeating-linear-gradient(180deg,rgba(255,255,255,.035) 0 1px,transparent 1px 3px);mix-blend-mode:screen}
.sysw::after{content:"";position:absolute;left:-40%;top:0;bottom:0;width:30%;pointer-events:none;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,.10),transparent);animation:sysSweep 1.6s .3s ease-out both}
.sysw i.k{position:absolute;width:12px;height:12px;border:2px solid var(--c);filter:drop-shadow(0 0 4px var(--c))}
.sysw i.k.a{left:-1px;top:-1px;border-right:0;border-bottom:0}.sysw i.k.b{right:-1px;top:-1px;border-left:0;border-bottom:0}
.sysw i.k.c{left:-1px;bottom:-1px;border-right:0;border-top:0}.sysw i.k.d{right:-1px;bottom:-1px;border-left:0;border-top:0}
.sysw .hd{display:inline-flex;align-items:center;gap:10px;font-size:14px;letter-spacing:.32em;color:var(--c);
  padding:4px 18px;border:1px solid var(--c);background:rgba(0,0,0,.35);text-shadow:0 0 8px var(--c)}
.sysw .hd b{display:inline-block;width:18px;height:18px;line-height:16px;border:1px solid var(--c);border-radius:50%;font-size:12px;letter-spacing:0}
.sysw .sti{margin:14px 0 6px;font-family:Almendra, Georgia, serif;font-weight:700;font-size:clamp(24px,3.4vw,38px);letter-spacing:.04em;text-shadow:0 0 12px var(--cg)}
.sysw .ln{font-size:clamp(14px,1.5vw,17px);line-height:1.6;color:#c4dfee}
.sysw .ln em{font-style:normal;color:var(--c)}
.sysw .rule{height:1px;margin:10px auto 8px;width:70%;background:linear-gradient(90deg,transparent,var(--c),transparent)}
.sysw.out{animation:sysClose .32s ease-in both}
@keyframes sysOpen{0%{transform:scale(.6,.02);opacity:0;filter:brightness(3)}45%{transform:scale(1.02,.04);opacity:1}
  70%{transform:scale(1,1.04)}85%{opacity:.75}100%{transform:none;opacity:1;filter:none}}
@keyframes sysClose{0%{transform:none;opacity:1}60%{transform:scale(1,.04);opacity:1}100%{transform:scale(.2,.02);opacity:0}}
@keyframes sysSweep{to{left:120%}}
/* slim toasts replace the old LEDGER log strips */
#log .entry{position:relative;background:linear-gradient(90deg,rgba(10,22,40,.9),rgba(6,12,26,.75))!important;border:1px solid rgba(99,220,255,.55)!important;
  border-left:3px solid ${CY}!important;color:#dff4ff;font-family:Almendra, Georgia, serif;font-size:15px!important;line-height:1.35!important;padding:9px 14px 10px 36px!important;
  box-shadow:0 0 12px rgba(99,220,255,.18);clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,0 100%)}
#log .entry span{color:${CY}!important;font-size:11px!important;letter-spacing:.2em!important;text-shadow:0 0 6px rgba(99,220,255,.7)}
#log{width:min(360px,44vw)!important}
#log .entry::before{top:10px!important;font-size:15px!important}
#log .entry.warn{border-color:rgba(255,74,90,.6)!important;border-left-color:${RED}!important;box-shadow:0 0 12px rgba(255,74,90,.2)}
#log .entry.warn span{color:${RED}!important;text-shadow:0 0 6px rgba(255,74,90,.7)}
#log .entry.sys-hidden{display:none}
/* quest tracker as a System panel */
#quest{position:relative;background:linear-gradient(180deg,rgba(10,22,40,.86),rgba(6,12,26,.8))!important;border:1px solid rgba(99,220,255,.5)!important;
  border-left:1px solid rgba(99,220,255,.5)!important;box-shadow:0 0 14px rgba(99,220,255,.16);font-family:Almendra, Georgia, serif}
#quest::before,#quest::after{content:"";position:absolute;width:9px;height:9px;border:2px solid ${CY};filter:drop-shadow(0 0 3px ${CY})}
#quest::before{left:-1px;top:-1px;border-right:0;border-bottom:0}#quest::after{right:-1px;bottom:-1px;border-left:0;border-top:0}
/* on phones the tracker leaves the minimap column (index.html places it); keep that, it used to sit on top of the map */
@media (max-width:760px){#quest{position:fixed}}
#quest .qk{color:${CY}!important;letter-spacing:.28em!important;text-shadow:0 0 6px rgba(99,220,255,.6)}
#quest .qk::before{content:"◇ "}
#quest .qt{font-family:Almendra, Georgia, serif;color:#eaf8ff}
#quest .qx{color:#9fc3d6!important}
#quest.directive{border-color:rgba(255,74,90,.55)!important}
#quest.directive::before,#quest.directive::after{border-color:${RED};filter:drop-shadow(0 0 3px ${RED})}
#quest.directive .qk{color:${RED}!important;text-shadow:0 0 6px rgba(255,74,90,.6)}
/* skill increase: a large banner in the upper middle of the screen with a bar towards the next rank */
#sysSkill{position:fixed;left:50%;top:13%;transform:translateX(-50%);z-index:23;pointer-events:none;text-align:center;
  font-family:Almendra, Georgia, serif;color:#f4ead2;opacity:0;transition:opacity .45s ease;width:min(720px,92vw)}
#sysSkill.on{opacity:1}
#sysSkill .sk-n{font-size:clamp(30px,4.6vw,54px);font-weight:700;letter-spacing:.14em;text-transform:uppercase;line-height:1.05;
  text-shadow:0 2px 0 rgba(0,0,0,.85),0 0 18px rgba(0,0,0,.7),0 0 30px rgba(255,207,106,.35)}
#sysSkill .sk-v{margin-top:6px;font-size:clamp(17px,2vw,24px);letter-spacing:.06em;color:#ffe3a0;text-shadow:0 2px 0 rgba(0,0,0,.85),0 0 12px rgba(0,0,0,.7)}
#sysSkill .sk-v b{font-size:1.35em;color:#fff4d0}
#sysSkill .sk-bar{position:relative;margin:12px auto 0;width:min(420px,70vw);height:10px;border:1px solid rgba(255,207,106,.8);
  background:rgba(10,8,6,.72);box-shadow:0 0 10px rgba(0,0,0,.6)}
#sysSkill .sk-bar i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#b8862e,${GOLD});box-shadow:0 0 10px rgba(255,207,106,.6);transition:width .9s cubic-bezier(.2,.9,.2,1)}
#sysSkill .sk-bar::before,#sysSkill .sk-bar::after{content:"◆";position:absolute;top:50%;transform:translateY(-50%);color:${GOLD};font-size:16px;text-shadow:0 0 6px rgba(0,0,0,.8)}
#sysSkill .sk-bar::before{left:-18px}#sysSkill .sk-bar::after{right:-18px}
#sysSkill.pop .sk-n{animation:skPop .5s cubic-bezier(.2,.9,.2,1)}
@keyframes skPop{0%{transform:scale(1.25);filter:brightness(1.8)}100%{transform:none;filter:none}}
@media (max-width:700px){#sysSkill{top:15%}}
@media (prefers-reduced-motion:reduce){.sysw,.sysw.out{animation:none}.sysw::after{display:none}#sysSkill.pop .sk-n{animation:none}}
`;
  function injectCss() { const s = document.createElement('style'); s.id = 'sysCss'; s.textContent = css; document.head.appendChild(s); }

  let layer, queue = [], showing = null;
  function ensure() {
    if (layer) return layer;
    layer = document.createElement('div'); layer.id = 'sysLayer'; layer.setAttribute('aria-live', 'polite');
    document.body.appendChild(layer); return layer;
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // w: {tone: 'cyan'|'gold'|'red', head, title, lines: [html-safe strings], ms}
  Sys._clear = () => { queue = []; showing = null; if (layer) layer.innerHTML = ''; };
  Sys.pop = function (w) { queue.push(w); if (!showing) next(); };
  function next() {
    const w = queue.shift(); if (!w) { showing = null; return; }
    ensure();
    const d = document.createElement('div');
    d.className = 'sysw ' + (w.tone === 'gold' ? 'gold' : w.tone === 'red' ? 'red' : '');
    d.innerHTML = '<i class="k a"></i><i class="k b"></i><i class="k c"></i><i class="k d"></i>' +
      `<div class="hd"><b>${w.tone === 'red' ? '!' : 'i'}</b>${esc(w.head)}</div>` +
      (w.title ? `<div class="sti">${esc(w.title)}</div>` : '') +
      (w.lines && w.lines.length ? '<div class="rule"></div>' + w.lines.map(l => `<div class="ln">${l}</div>`).join('') : '');
    layer.appendChild(d); showing = d;
    try { AB.Audio && AB.Audio.sfx && AB.Audio.sfx(w.tone === 'red' ? 'glitch' : 'system'); } catch (e) {}
    const ms = Math.max(1600, (w.ms || 2600) - Math.min(1200, queue.length * 500));
    setTimeout(() => { d.classList.add('out'); setTimeout(() => { d.remove(); next(); }, 330); }, ms * (Sys.hold || 1));
  }

  // Skill increase banner: "WATER MAGIC / increased to 4" in large type over the scene, with a bar that fills
  // towards the next rank. A burst of increases updates the same banner instead of stacking up.
  // It shares the top of the screen with the System windows, so while one is open it waits its turn.
  let skEl = null, skT = 0, skWait = 0;
  Sys.skill = function (name, lvl) {
    if (showing || queue.length) { clearTimeout(skWait); skWait = setTimeout(() => Sys.skill(name, lvl), 350); return; }
    if (!skEl) {
      skEl = document.createElement('div'); skEl.id = 'sysSkill'; skEl.setAttribute('aria-live', 'polite');
      skEl.innerHTML = '<div class="sk-n"></div><div class="sk-v"></div><div class="sk-bar"><i></i></div>';
      document.body.appendChild(skEl);
    }
    const L = AB.Ledger, id = Object.keys(AB.SKILLS || {}).find(k => AB.SKILLS[k].name === name), sk = id && L && L.S && L.S.skills ? L.S.skills[id] : null;
    const frac = sk && L.skillNeed ? Math.max(0, Math.min(1, sk.xp / L.skillNeed(sk.lvl))) : 0;
    skEl.querySelector('.sk-n').textContent = name;
    skEl.querySelector('.sk-v').innerHTML = `increased to <b>${lvl | 0}</b>`;
    const bar = skEl.querySelector('.sk-bar i'); bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth; bar.style.transition = ''; bar.style.width = (frac * 100).toFixed(1) + '%';
    skEl.classList.remove('pop'); void skEl.offsetWidth; skEl.classList.add('on', 'pop');
    clearTimeout(skT); skT = setTimeout(() => skEl.classList.remove('on'), 3200 * (Sys.hold || 1));
  };

  // Turn LEDGER log lines into System windows. Returns true when the line became a window.
  function route(text, kind) {
    let m;
    if (kind === 'skill' && (m = text.match(/^(.*) \+1 → (\d+)$/))) { Sys.skill(m[1], +m[2]); return true; }
    if ((m = text.match(/^New quest: (.*)$/))) { Sys.pop({ head: 'QUEST', title: m[1], lines: ['A new quest has been registered.', '<em>[ ACCEPTED ]</em>'] }); return true; }
    if ((m = text.match(/^New Directive: (.*)$/))) { Sys.pop({ tone: 'red', head: 'DIRECTIVE', title: m[1], lines: ['Issued by the Ledger.', 'Failure will incur <em>Ledger Debt</em>.'], ms: 3200 }); return true; }
    if ((m = text.match(/^Complete: (.*)$/))) { Sys.pop({ tone: 'gold', head: 'QUEST COMPLETE', title: m[1], lines: ['Rewards have been recorded.'], ms: 2800 }); return true; }
    if (kind === 'level' && (m = text.match(/LEVEL (\d+)/i))) { Sys.pop({ tone: 'gold', head: 'LEVEL UP', title: `Level ${m[1]}`, lines: ['You have leveled up.', 'Stat points available: <em>+1</em>'], ms: 2800 }); return true; }
    if ((m = text.match(/^Title earned: (.*)$/))) { Sys.pop({ tone: 'gold', head: 'TITLE ACQUIRED', title: `[ ${m[1]} ]`, lines: ['A new title has been inscribed.'] }); return true; }
    if ((m = text.match(/^(Ability granted|New skill): (.*)$/))) { Sys.pop({ head: m[1] === 'New skill' ? 'SKILL ACQUIRED' : 'ABILITY GRANTED', title: m[2], lines: ['Check your status window for details.'] }); return true; }
    return false;
  }

  Sys.install = function () {
    injectCss();
    const U = AB.UI; if (!U || !U.log || U.log._sys) return;
    const orig = U.log;
    const wrapped = function (text, kind) {
      const r = orig.apply(this, arguments);
      try {
        if (route(String(text), kind)) { const e = U.el && U.el.log && U.el.log.firstChild; if (e) e.classList.add('sys-hidden'); }
        else if (U.el && U.el.log && U.el.log.firstChild) { const sp = U.el.log.firstChild.querySelector('span'); if (sp) sp.textContent = (kind === 'warn' ? '[!] ALERT' : '[SYSTEM]'); }
      } catch (e) {}
      return r;
    };
    wrapped._sys = true; U.log = wrapped;
  };

  // Floating holographic quest marker. '!' = quest available (cyan), '?' = ready to turn in (gold).
  Sys.marker = function (ctx, x, y, mark, t) {
    const col = mark === '?' ? GOLD : CY, s = 11, bob = Math.sin(t * 3) * 2.5;
    y += bob;
    ctx.save();
    // beam down to the head
    const g = ctx.createLinearGradient(x, y + s, x, y + s + 16);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.strokeStyle = g; ctx.globalAlpha = 0.7; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, y + s + 2); ctx.lineTo(x, y + s + 16); ctx.stroke();
    ctx.globalAlpha = 1;
    // glowing diamond
    ctx.shadowColor = col; ctx.shadowBlur = 14;
    ctx.fillStyle = 'rgba(8,18,34,0.88)'; ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    // rotating outer ring ticks
    ctx.shadowBlur = 6; ctx.lineWidth = 1.2; ctx.globalAlpha = 0.75;
    const r = s + 6, a0 = t * 1.6;
    for (let i = 0; i < 4; i++) { const a = a0 + i * Math.PI / 2; ctx.beginPath(); ctx.arc(x, y, r, a, a + 0.6); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.shadowBlur = 8;
    ctx.fillStyle = col; ctx.font = '700 13px Almendra, Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(mark, x, y + 1);
    ctx.restore();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => Sys.install()); else setTimeout(() => Sys.install(), 0);
})();
