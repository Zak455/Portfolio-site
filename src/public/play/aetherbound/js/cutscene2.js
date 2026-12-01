// Aetherbound: Chapter 2 opening cutscene (Age 6 to Age 12: Varn's Ford & The Blackwood).
(function () {
  const C = {};
  const END = 23.5;
  let t = 0, done = null, cues = {}, particles = [], flakes = [];

  const display = () => '"Fraunces", "Cormorant Garamond", Georgia, serif';
  const textF = () => '"Cormorant Garamond", Georgia, serif';
  const monoF = () => '"JetBrains Mono", monospace';
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const fadeIn = (x, a, b) => clamp((x - a) / (b - a));
  const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };

  function spaced(ctx, s, x, y, sp) {
    const ch = [...s], ws = ch.map(c => ctx.measureText(c).width);
    const tot = ws.reduce((a, b) => a + b, 0) + sp * (ch.length - 1);
    let px = x - tot / 2;
    const prev = ctx.textAlign; ctx.textAlign = 'left';
    for (let i = 0; i < ch.length; i++) { ctx.fillText(ch[i], px, y); px += ws[i] + sp; }
    ctx.textAlign = prev;
  }

  function wrapText(ctx, s, x, y, mw, lh) {
    const words = s.split(' '); let line = '';
    for (const wd of words) {
      const tst = line ? line + ' ' + wd : wd;
      if (ctx.measureText(tst).width > mw && line) { ctx.fillText(line, x, y); y += lh; line = wd; }
      else line = tst;
    }
    if (line) ctx.fillText(line, x, y);
  }

  function cue(name, at, fn) {
    if (t >= at && !cues[name]) { cues[name] = true; fn(); }
  }

  function finish() {
    const d = done; done = null;
    if (AB.Audio) { AB.Audio.stopVoice(); AB.Audio.ambience(null); }
    if (d) d();
  }

  C.start = function (cb) {
    done = cb; t = 0; cues = {};
    particles = Array.from({ length: 65 }, (_, i) => ({
      x: (i * 0.6180339) % 1,
      y: (i * 0.381966) % 1,
      r: 1 + (i % 3) * 0.8,
      vx: -0.008 - (i % 5) * 0.003,
      vy: 0.015 + (i % 4) * 0.006,
      ph: i * 0.7,
    }));
    flakes = Array.from({ length: 90 }, (_, i) => ({
      x: (i * 0.7548776) % 1,
      y: (i * 0.5698402) % 1,
      s: 0.7 + (i % 4) * 0.45,
      sp: 0.04 + (i % 5) * 0.015,
    }));
    if (AB.Audio) {
      AB.Audio.ambience('void');
      AB.Audio.sfx('strings');
    }
  };

  C.skip = function () { finish(); };
  C.input = function () { if (t > 1.2) finish(); };
  C._seek = function (tt) { t = Math.max(0, tt); };

  C.update = function (dt) {
    t += dt;
    if (AB.Audio) {
      cue('b2', 5.8, () => { AB.Audio.sfx('whoosh'); AB.Audio.ambience('forest'); });
      cue('b3', 11.8, () => AB.Audio.sfx('glitch'));
      cue('b4', 17.6, () => { AB.Audio.sfx('reveal'); AB.Audio.sfx('chorn'); });
      cue('gong', 18.4, () => AB.Audio.sfx('gong'));
    }
    if (t >= END) finish();
  };

  function drawBeat1(ctx, w, h, lt) {
    const gr = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.45, Math.max(w, h) * 0.7);
    gr.addColorStop(0, '#2a1522'); gr.addColorStop(0.55, '#150d17'); gr.addColorStop(1, '#09070d');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);

    // Subtle expanding ledger frost rings around Kayden silhouette emblem
    const al = Math.min(fadeIn(lt, 0.2, 1.2), 1 - fadeIn(lt, 5.0, 5.8));
    ctx.save();
    ctx.globalAlpha = al * 0.45;
    for (let i = 0; i < 4; i++) {
      const rr = ((lt * 32 + i * 55) % 220) + 30;
      ctx.strokeStyle = i % 2 ? 'rgba(124,198,255,0.45)' : 'rgba(200,50,60,0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.42, rr, 0, Math.PI * 2); ctx.stroke();
    }
    // Red ledger quill spark
    ctx.fillStyle = '#e24c5b';
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.42, 7 + Math.sin(lt * 4) * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawBeat2(ctx, w, h, lt) {
    const gr = ctx.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#0f1822'); gr.addColorStop(0.65, '#1c2a3a'); gr.addColorStop(1, '#10141c');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);

    // Drifting snow across a distant pine ridge
    ctx.save();
    ctx.fillStyle = '#090d14';
    ctx.beginPath(); ctx.moveTo(0, h * 0.74);
    for (let x = 0; x <= w; x += Math.max(24, w / 18)) {
      const pineH = 18 + Math.sin(x * 0.04) * 14 + Math.cos(x * 0.11) * 10;
      ctx.lineTo(x, h * 0.74 - pineH);
    }
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();

    ctx.fillStyle = 'rgba(220,238,255,0.55)';
    for (const f of flakes) {
      const fx = ((f.x - lt * 0.025 * f.sp + 2) % 1) * w;
      const fy = ((f.y + lt * f.sp) % 1) * h;
      ctx.beginPath(); ctx.arc(fx, fy, f.s, 0, Math.PI * 2); ctx.fill();
    }

    // Brief flicker of a blue-lit dead glass rectangle (Varn's Ford / modern memory)
    const flick = smooth(1.6, 2.1, lt) * (1 - smooth(3.6, 4.3, lt));
    if (flick > 0.02) {
      ctx.globalAlpha = flick * 0.65;
      const pw = Math.min(82, w * 0.09), ph = pw * 1.65;
      const px = w * 0.5 - pw * 0.5, py = h * 0.36 - ph * 0.5;
      ctx.fillStyle = '#141a24'; ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = '#7cc6ff'; ctx.lineWidth = 2; ctx.strokeRect(px, py, pw, ph);
      ctx.fillStyle = 'rgba(124,198,255,0.22)'; ctx.fillRect(px + 6, py + 10, pw - 12, ph - 24);
      ctx.fillStyle = '#a8dcff'; ctx.font = `600 10px ${monoF()}`; ctx.textAlign = 'center';
      ctx.fillText('0%', w * 0.5, h * 0.36 + 4);
    }
    ctx.restore();
  }

  function drawBeat3(ctx, w, h, lt) {
    const gr = ctx.createRadialGradient(w * 0.5, h * 0.44, 15, w * 0.5, h * 0.44, Math.max(w, h) * 0.72);
    gr.addColorStop(0, '#2a101b'); gr.addColorStop(0.5, '#130b14'); gr.addColorStop(1, '#060508');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);

    // Tall obsidian Black Monolith silhouette rising in East Thornwick
    const pulse = 0.65 + 0.35 * Math.sin(lt * 5.2);
    const mw = Math.min(64, w * 0.07), mh = Math.min(220, h * 0.42);
    const mx = w * 0.5 - mw * 0.5, my = h * 0.58 - mh;
    ctx.save();
    ctx.fillStyle = '#14101b';
    ctx.beginPath();
    ctx.moveTo(mx - 6, my + mh); ctx.lineTo(mx + 4, my + 12); ctx.lineTo(mx + mw * 0.5, my);
    ctx.lineTo(mx + mw - 4, my + 16); ctx.lineTo(mx + mw + 6, my + mh); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = `rgba(220,70,92,${0.45 * pulse})`; ctx.lineWidth = 2; ctx.stroke();

    // Glowing crimson fissure down its center
    ctx.fillStyle = `rgba(235,76,98,${0.8 * pulse})`;
    ctx.fillRect(w * 0.5 - 2.5, my + mh * 0.18, 5, mh * 0.64);
    ctx.shadowColor = '#e24c5b'; ctx.shadowBlur = 18 * pulse;
    ctx.fillRect(w * 0.5 - 1.5, my + mh * 0.22, 3, mh * 0.56);
    ctx.shadowBlur = 0;

    // 2 concentric resonance waves pulsing outward
    for (let i = 0; i < 3; i++) {
      const p = ((lt * 0.75 + i * 0.33) % 1);
      ctx.strokeStyle = `rgba(200,50,60,${(1 - p) * 0.45})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.56, 30 + p * 210, 12 + p * 54, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawBeat4(ctx, w, h, lt) {
    const gr = ctx.createRadialGradient(w * 0.5, h * 0.44, 20, w * 0.5, h * 0.44, Math.max(w, h) * 0.75);
    gr.addColorStop(0, '#241818'); gr.addColorStop(0.55, '#120e12'); gr.addColorStop(1, '#070609');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);

    // Ledger Entry 2 readout panel -> Chapter 2 Youth Title Slam
    ctx.save();
    const cardAlpha = fadeIn(lt, 0.2, 0.9) * (1 - fadeIn(lt, 2.5, 3.1));
    if (cardAlpha > 0.01) {
      ctx.globalAlpha = cardAlpha;
      const pw = Math.min(440, w * 0.8), ph = 136, px = w * 0.5 - pw * 0.5, py = h * 0.44 - ph * 0.5;
      ctx.fillStyle = 'rgba(232,225,211,0.06)'; ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = 'rgba(200,50,60,0.65)'; ctx.lineWidth = 1; ctx.strokeRect(px, py, pw, ph);
      ctx.fillStyle = '#c8323c'; ctx.font = `700 12px ${monoF()}`; ctx.textAlign = 'center';
      spaced(ctx, 'LEDGER · ENTRY 2 · UPDATED', w * 0.5, py + 32, 2);
      ctx.fillStyle = '#efe6d5'; ctx.font = `500 17px ${textF()}`;
      ctx.fillText('Kayden Ashcroft · Age 12 · Apprentice', w * 0.5, py + 68);
      ctx.fillStyle = '#9aa8b8'; ctx.font = `500 12px ${monoF()}`;
      ctx.fillText('AGE +6 YRS   ·   THORNWICK FRONTIER EXPANDED', w * 0.5, py + 102);
    }

    const titleAlpha = fadeIn(lt, 2.7, 3.4) * (1 - fadeIn(t, END - 1.1, END));
    if (titleAlpha > 0.01) {
      ctx.globalAlpha = titleAlpha; ctx.textAlign = 'center';
      const big = Math.max(36, Math.min(82, w / 11)), y = h * 0.45;
      ctx.shadowColor = 'rgba(200,50,60,0.55)'; ctx.shadowBlur = 24;
      ctx.fillStyle = '#fff3de'; ctx.font = `800 ${big}px ${display()}`;
      spaced(ctx, 'CHAPTER 2', w * 0.5, y - 16, big * 0.07 * (1 + (1 - fadeIn(lt, 2.7, 4.4)) * 0.5));
      ctx.fillStyle = '#e8b04a'; ctx.font = `700 ${Math.max(12, Math.min(16, w / 70))}px ${monoF()}`;
      spaced(ctx, 'YOUTH · THE BLACKWOOD', w * 0.5, y + big * 0.36, 4);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#d8d0c4'; ctx.font = `italic 500 ${Math.round(Math.max(17, Math.min(24, w / 44)))}px ${textF()}`;
      ctx.fillText('Something east of the stones has learned to wait.', w * 0.5, y + big * 0.36 + 38);
    }
    ctx.restore();
  }

  C.draw = function (ctx, w, h) {
    ctx.clearRect(0, 0, w, h);
    if (t < 5.8) drawBeat1(ctx, w, h, t);
    else if (t < 11.8) drawBeat2(ctx, w, h, t - 5.8);
    else if (t < 17.6) drawBeat3(ctx, w, h, t - 11.8);
    else drawBeat4(ctx, w, h, t - 17.6);

    // Floating warm ash / red motes across all beats
    ctx.save();
    for (const p of particles) {
      const px = ((p.x + t * p.vx + 2) % 1) * w;
      const py = ((p.y - t * p.vy + 2) % 1) * h;
      const tw = 0.25 + 0.25 * Math.sin(t * 3 + p.ph);
      ctx.fillStyle = (p.ph % 2 > 1) ? `rgba(220,70,80,${tw})` : `rgba(232,200,150,${tw * 0.7})`;
      ctx.beginPath(); ctx.arc(px, py, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    const bh = Math.max(24, Math.round(h * 0.085));
    const lowerBeats = [
      [0, 5.8, 'SIX YEARS LATER', 'The Ledger does not sleep between chapters. Neither did the frontier.'],
      [5.8, 11.8, "VARN'S FORD", 'By twelve, frost dusted the ridge. Somewhere inside me, glass from another life still remembered rain.'],
      [11.8, 17.6, 'THE BLACKWOOD', 'East of the Standing Circle, the bark went slate-black and every stone hummed a single note.'],
    ];
    for (const [s, e, heading, caption] of lowerBeats) {
      if (t >= s && t < e) {
        const lt = t - s, dur = e - s;
        const al = Math.min(1, fadeIn(lt, 0.3, 1.0), (dur - 0.35 - lt) * 2);
        const x = Math.max(24, w * 0.06), y = h - bh - Math.max(70, h * 0.14), big = Math.max(28, Math.min(54, w / 16));
        ctx.save();
        ctx.globalAlpha = Math.max(0, al); ctx.textAlign = 'left';
        const gy = y - big * 1.4, gr = ctx.createLinearGradient(0, gy, 0, h - bh);
        gr.addColorStop(0, 'rgba(6,4,8,0)'); gr.addColorStop(1, 'rgba(6,4,8,0.78)');
        ctx.fillStyle = gr; ctx.fillRect(0, gy, w, h - bh - gy);
        ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 16;
        ctx.fillStyle = '#ffe7b8'; ctx.font = `800 ${big}px ${display()}`;
        ctx.fillText(heading, x + (1 - fadeIn(lt, 0.3, 1.2)) * -18, y);
        ctx.fillStyle = '#c8323c'; ctx.fillRect(x, y + 12, Math.min(260, w * 0.3) * fadeIn(lt, 0.45, 1.4), 2);
        ctx.fillStyle = '#fffaf0'; ctx.shadowBlur = 8; ctx.shadowColor = 'rgba(0,0,0,0.95)';
        ctx.font = `italic 500 ${Math.round(Math.max(17, Math.min(25, w / 42)))}px ${textF()}`;
        wrapText(ctx, caption, x, y + 42, Math.min(680, w - x * 2), Math.max(24, Math.min(34, w / 34)));
        ctx.restore();
      }
    }

    // Cinema letterbox bars + fade to black at END
    ctx.fillStyle = '#070609';
    ctx.fillRect(0, 0, w, bh);
    ctx.fillRect(0, h - bh, w, bh);
    if (t > END - 1.0) {
      ctx.fillStyle = `rgba(0,0,0,${clamp((t - (END - 1.0)) / 1.0)})`;
      ctx.fillRect(0, 0, w, h);
    }
  };

  AB.Cutscene2 = C;
})();
