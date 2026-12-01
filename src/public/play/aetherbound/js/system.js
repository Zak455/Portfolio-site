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
.sysw{--c:${CY};--cg:rgba(99,220,255,.35);position:relative;min-width:min(380px,92vw);max-width:min(460px,92vw);padding:14px 22px 16px;
  background:linear-gradient(180deg,rgba(10,22,40,.88),rgba(6,12,26,.92));border:1px solid var(--c);
  box-shadow:0 0 0 1px rgba(0,0,0,.6),0 0 24px var(--cg),inset 0 0 28px rgba(99,220,255,.10);
  font-family:"JetBrains Mono",ui-monospace,monospace;color:#e8f7ff;text-align:center;overflow:hidden;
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
.sysw .hd{display:inline-flex;align-items:center;gap:8px;font-size:11px;letter-spacing:.32em;color:var(--c);
  padding:3px 14px;border:1px solid var(--c);background:rgba(0,0,0,.35);text-shadow:0 0 8px var(--c)}
.sysw .hd b{display:inline-block;width:14px;height:14px;line-height:12px;border:1px solid var(--c);border-radius:50%;font-size:10px;letter-spacing:0}
.sysw .sti{margin:12px 0 4px;font-family:"Nunito Sans",system-ui,sans-serif;font-weight:700;font-size:clamp(16px,2.4vw,20px);letter-spacing:.04em;text-shadow:0 0 12px var(--cg)}
.sysw .ln{font-size:12px;line-height:1.7;color:#b9d6e6}
.sysw .ln em{font-style:normal;color:var(--c)}
.sysw .rule{height:1px;margin:10px auto 8px;width:70%;background:linear-gradient(90deg,transparent,var(--c),transparent)}
.sysw.out{animation:sysClose .32s ease-in both}
@keyframes sysOpen{0%{transform:scale(.6,.02);opacity:0;filter:brightness(3)}45%{transform:scale(1.02,.04);opacity:1}
  70%{transform:scale(1,1.04)}85%{opacity:.75}100%{transform:none;opacity:1;filter:none}}
@keyframes sysClose{0%{transform:none;opacity:1}60%{transform:scale(1,.04);opacity:1}100%{transform:scale(.2,.02);opacity:0}}
@keyframes sysSweep{to{left:120%}}
/* slim toasts replace the old LEDGER log strips */
#log .entry{position:relative;background:linear-gradient(90deg,rgba(10,22,40,.9),rgba(6,12,26,.75))!important;border:1px solid rgba(99,220,255,.55)!important;
  border-left:3px solid ${CY}!important;color:#dff4ff;font-family:"JetBrains Mono",ui-monospace,monospace;font-size:10.5px!important;
  box-shadow:0 0 12px rgba(99,220,255,.18);clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,0 100%)}
#log .entry span{color:${CY}!important;letter-spacing:.2em!important;text-shadow:0 0 6px rgba(99,220,255,.7)}
#log .entry.warn{border-color:rgba(255,74,90,.6)!important;border-left-color:${RED}!important;box-shadow:0 0 12px rgba(255,74,90,.2)}
#log .entry.warn span{color:${RED}!important;text-shadow:0 0 6px rgba(255,74,90,.7)}
#log .entry.sys-hidden{display:none}
/* quest tracker as a System panel */
#quest{position:relative;background:linear-gradient(180deg,rgba(10,22,40,.86),rgba(6,12,26,.8))!important;border:1px solid rgba(99,220,255,.5)!important;
  border-left:1px solid rgba(99,220,255,.5)!important;box-shadow:0 0 14px rgba(99,220,255,.16);font-family:"JetBrains Mono",ui-monospace,monospace}
#quest::before,#quest::after{content:"";position:absolute;width:9px;height:9px;border:2px solid ${CY};filter:drop-shadow(0 0 3px ${CY})}
#quest::before{left:-1px;top:-1px;border-right:0;border-bottom:0}#quest::after{right:-1px;bottom:-1px;border-left:0;border-top:0}
#quest .qk{color:${CY}!important;letter-spacing:.28em!important;text-shadow:0 0 6px rgba(99,220,255,.6)}
#quest .qk::before{content:"◇ "}
#quest .qt{font-family:"Nunito Sans",system-ui,sans-serif;color:#eaf8ff}
#quest .qx{color:#9fc3d6!important}
#quest.directive{border-color:rgba(255,74,90,.55)!important}
#quest.directive::before,#quest.directive::after{border-color:${RED};filter:drop-shadow(0 0 3px ${RED})}
#quest.directive .qk{color:${RED}!important;text-shadow:0 0 6px rgba(255,74,90,.6)}
@media (prefers-reduced-motion:reduce){.sysw,.sysw.out{animation:none}.sysw::after{display:none}}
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

  // Turn LEDGER log lines into System windows. Returns true when the line became a window.
  function route(text, kind) {
    let m;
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
    ctx.fillStyle = col; ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(mark, x, y + 1);
    ctx.restore();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => Sys.install()); else setTimeout(() => Sys.install(), 0);
})();
