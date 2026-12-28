// Every sound is made here, live, from oscillators and noise. No recordings.
const noise = (c, secs, brown) => { const b = c.createBuffer(1, c.sampleRate * secs, c.sampleRate), d = b.getChannelData(0); let y = 0; for (let i = 0; i < d.length; i++) { const x = Math.random() * 2 - 1; if (brown) { y = y * 0.985 + x * 0.12; d[i] = y; } else d[i] = x * 0.7; } return b; };
// rain on a hood: single drops, no two the same
const patter = (c, secs) => { const b = c.createBuffer(1, c.sampleRate * secs, c.sampleRate), d = b.getChannelData(0); for (let n = 0; n < secs * 150; n++) { const at = Math.floor(Math.random() * (d.length - 900)), a = 0.15 + 0.85 * Math.random() ** 3, k = 60 + 220 * Math.random(), f = 0.10 + 0.32 * Math.random(); for (let i = 0; i < 900; i++) d[at + i] += a * Math.exp(-i / k) * Math.sin(i * f); } return b; };
export class Sound {
  constructor() { this.on = false; this.muted = false; this.next = 0; this.creak = 12; this.chop = 0; this.air = 0; this.bub = 0; this.was = 1; }
  // browsers only allow this after a press
  start() {
    if (this.c) { this.c.resume(); this.on = true; return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A(); this.on = true;
    this.m = c.createGain(); this.m.gain.value = 0; const lim = c.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 7; this.m.connect(lim); lim.connect(c.destination);
    this.water = c.createBiquadFilter(); this.water.type = 'lowpass'; this.water.frequency.value = 18000; this.water.connect(this.m); this.bus = c.createGain(); this.bus.connect(this.water); // everything above the surface goes through "water"
    this.white = noise(c, 2.5, false); this.brown = noise(c, 5, true); this.drops = patter(c, 4);
    // a big empty space for the far voices
    const n = c.sampleRate * 4.5, ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let lp = 0; for (let i = 0; i < n; i++) { const q = i / n; lp += (Math.random() * 2 - 1 - lp) * (0.35 - 0.3 * q); d[i] = lp * Math.pow(1 - q, 2.6); } } const hall = c.createConvolver(); hall.buffer = ir; this.far = c.createGain(); this.far.connect(hall); hall.connect(this.m); const dry = c.createGain(); dry.gain.value = 0.35; this.far.connect(dry); dry.connect(this.m);
    const loop = (buf, type, f, q, to) => { const s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; s.connect(k); k.connect(g); g.connect(to); s.start(0, Math.random() * 2); return { s, k, g: g.gain, f: k.frequency }; };
    this.wash = loop(this.white, 'bandpass', 900, 0.5, this.bus); this.wind = loop(this.brown, 'bandpass', 420, 0.8, this.bus); this.rainN = loop(this.white, 'highpass', 3800, 0.3, this.bus); this.deep = loop(this.brown, 'lowpass', 120, 0.6, this.m); this.hood = loop(this.drops, 'bandpass', 1900, 0.6, this.bus); this.jet = loop(this.white, 'bandpass', 2300, 1.6, this.bus);
    // engine: uneven pulses through a pipe, and the thin whine of the pump on top
    const pipe = c.createBiquadFilter(), lid = c.createBiquadFilter(), sh = c.createWaveShaper(), eg = c.createGain(); sh.curve = Float32Array.from({ length: 129 }, (_, i) => Math.tanh((i / 64 - 1) * 2.4)); pipe.type = 'peaking'; pipe.frequency.value = 210; pipe.gain.value = 9; pipe.Q.value = 1.3; lid.type = 'lowpass'; lid.frequency.value = 600; eg.gain.value = 0; this.eng = { o: [[1, 'sawtooth', 0.5], [0.5, 'square', 0.35], [1.507, 'triangle', 0.4], [2.98, 'sawtooth', 0.10], [7.03, 'sine', 0.05]].map(([k, type, a]) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = 50 * k; g.gain.value = a; o.connect(g); g.connect(sh); o.start(); return [o, k]; }), g: eg.gain, f: lid.frequency }; sh.connect(pipe); pipe.connect(lid); lid.connect(eg); eg.connect(this.bus);
    // the drone under it all: two close low notes that beat against each other
    this.dr = c.createGain(); this.dr.gain.value = 0; const dl = c.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 190; dl.connect(this.dr); this.dr.connect(this.m); this.dl = dl; for (const [f, a] of [[36.7, 0.6], [37.3, 0.6], [55.4, 0.25], [77.8, 0.12]]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; g.gain.value = a; o.connect(g); g.connect(dl); o.start(); }
  }
  mute(x) { this.muted = x; }
  pause(x) { if (this.c) x ? this.c.suspend() : this.c.resume(); }
  // s: speed 0..1, gas 0..1, rev, wet, dig (how hard the bow meets the water), fear, rain, under, ride (0 on the title)
  update(dt, s) {
    if (!this.on || this.c.state !== 'running') return;
    const t = this.c.currentTime, to = (p, v, k = 0.12) => p.setTargetAtTime(v, t, k), air = 1 - s.wet, hush = 1 - 0.45 * s.quiet, live = s.dead ? 0 : 1;
    to(this.m.gain, this.muted ? 0 : 0.6, 0.15); to(this.water.frequency, s.under ? 320 : 18000, s.under ? 0.03 : 0.12);
    // the engine follows its real speed: it races the moment the jet leaves the water and bogs down when it bites again
    const f = 38 + 84 * s.rev; for (const [o, k] of this.eng.o) to(o.frequency, f * k, 0.045); to(this.eng.g, live * (0.10 + 0.12 * s.gas) * hush * (0.4 + 0.6 * s.ride)); to(this.eng.f, 300 + 900 * s.rev * s.gas + 900 * air);
    to(this.jet.g, live * 0.05 * s.gas * s.wet * hush); to(this.jet.f, 1500 + 1500 * s.rev); to(this.wash.g, 0.32 * s.speed * s.wet * hush); to(this.wash.f, 500 + 1100 * s.speed);
    to(this.wind.g, (0.20 + 0.55 * s.speed) * hush); to(this.wind.f, 260 + 420 * s.speed); to(this.rainN.g, 0.06 * s.rain); to(this.hood.g, s.under ? 0 : 0.30 * s.rain); to(this.deep.g, 0.25 + 0.8 * s.fear + (s.under ? 0.8 : 0)); to(this.dr.gain, 0.05 + 0.26 * s.fear * s.fear + 0.10 * s.quiet, 0.8); to(this.dl.frequency, 110 + 240 * s.fear, 0.8);
    // the hull knocks on the chop, harder where the bow digs in
    if (live && s.speed > 0.25 && s.wet > 0.05 && (this.chop -= dt * (0.4 + s.speed)) < 0) { const k = Math.min(1, s.dig / 9) * s.speed * hush; this.chop = 0.07 + 0.22 * Math.random(); if (k > 0.05) { this.burst('lowpass', 700 + 1500 * k, 260, 0.10 + 0.10 * k, 0.05 + 0.24 * k); if (k > 0.45) this.thump(96, 0.12 * k, 0.09); } }
    if (this.was < 0.1 && s.wet > 0.3 && live) this.burst('bandpass', 420, 1300, 0.22, 0.22, 1.4); this.was = s.wet;
    if (s.fear > 0.42 && (this.next -= dt) < 0) { this.next = 1.25 - 0.65 * s.fear; this.beat(0.55 * (s.fear - 0.3)); }
    if (live && !s.under && s.fear > 0.5 && (this.air -= dt) < 0) { this.air = 2.7 - 1.3 * s.fear; this.breath(0.12 + 0.40 * (s.fear - 0.5)); }
    if (s.under && (this.bub -= dt) < 0) { this.bub = 0.03 + 0.10 * Math.random(); this.bubble(); }
    if ((this.creak -= dt * (0.4 + s.fear)) < 0) { this.creak = 9 + Math.random() * 12; Math.random() < 0.5 ? this.moan(0.25 + 0.3 * s.fear) : this.groan(0.5); }
  }
  // your own breath inside the hood: in, and out a little lower
  breath(v) { for (const [from, to, at, k] of [[900, 1500, 0, 0.7], [1000, 520, 0.72, 1]]) this.burst('bandpass', from, to, 0.62, v * k, 1.3, this.white, at); }
  bubble() { const c = this.c, t = c.currentTime, f = 180 + 700 * Math.random() ** 2, d = 0.05 + 0.08 * Math.random(), o = new OscillatorNode(c, { frequency: f }), g = c.createGain(); o.frequency.exponentialRampToValueAtTime(f * 1.8, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.10 + 0.10 * Math.random(), t + d * 0.2); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(this.m); o.start(t); o.stop(t + d + 0.02); }
  // lightning, then the time its sound needs to reach you. Near ones crack first; all of them roll on for seconds
  thunder(i, k) {
    if (!this.on) return; const c = this.c, late = [0.55, 1.1, 0.25][i] + 0.5 * Math.random(), t = c.currentTime + late, d = 4.5 + 2.5 * Math.random(), src = new AudioBufferSourceNode(c, { buffer: this.brown, loop: true, playbackRate: 0.8 + 0.3 * Math.random() }), low = new BiquadFilterNode(c, { type: 'lowpass', frequency: 1400, Q: 0.4 }), g = c.createGain();
    low.frequency.setValueAtTime(1500, t); low.frequency.exponentialRampToValueAtTime(110, t + d * 0.7); g.gain.setValueAtTime(0, t); let a = 0; for (let x = 0.03, n = 0; x < d; n++) { a = (n ? 0.25 + 0.75 * Math.random() : 1) * Math.exp(-2.6 * x / d) * 0.95 * k; g.gain.linearRampToValueAtTime(a, t + x); x += 0.05 + 0.28 * Math.random(); } g.gain.linearRampToValueAtTime(0, t + d + 0.3);
    src.connect(low).connect(g).connect(this.m); g.connect(this.far); src.start(t, Math.random() * 3); src.stop(t + d + 0.4); if (i !== 1) for (let n = 0; n < 4; n++) this.burst('highpass', 2600, 900, 0.10 + 0.05 * n, 0.55 * k * Math.exp(-n * 0.4), 0.5, this.white, late + n * (0.03 + 0.05 * Math.random()));
  }
  // something the size of a ship goes by below. You feel it in the seat before you hear it
  leviathan(v) {
    if (!this.on) return; const c = this.c, t = c.currentTime, d = 6.5, g = c.createGain(), low = new BiquadFilterNode(c, { type: 'lowpass', frequency: 160, Q: 2.5 }), rough = c.createWaveShaper(); rough.curve = Float32Array.from({ length: 129 }, (_, i) => Math.tanh((i / 64 - 1) * 3)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.42 * v, t + d * 0.4); g.gain.linearRampToValueAtTime(0, t + d); low.frequency.setValueAtTime(70, t); low.frequency.linearRampToValueAtTime(260, t + d * 0.45); low.frequency.linearRampToValueAtTime(60, t + d);
    rough.connect(low).connect(g); g.connect(this.m); g.connect(this.far); for (const [f, a] of [[27.5, 0.9], [28.3, 0.8], [41.6, 0.45], [83.7, 0.2]]) { const o = new OscillatorNode(c, { type: 'sawtooth', frequency: f }), h = new GainNode(c, { gain: a }); o.frequency.setValueAtTime(f * 1.18, t); o.frequency.linearRampToValueAtTime(f * 0.78, t + d); o.connect(h).connect(rough); o.start(t); o.stop(t + d + 0.05); }
    for (const x of [1.2, 2.6, 3.9]) setTimeout(() => this.groan(0.55 * v), x * 1000);
  }
  // a whole street of lamps loses its power: a switch, and a hum that sags away
  dunk(v) {
    if (!this.on) return; const c = this.c, t = c.currentTime, g = c.createGain(); this.thump(58, 1.3 * v, 0.30); this.burst('bandpass', 1900, 700, 0.05, 1.1 * v, 2); g.gain.setValueAtTime(0.4 * v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 1.1); g.connect(this.far); for (const f of [50, 100, 150]) { const o = new OscillatorNode(c, { type: 'sawtooth', frequency: f }), h = new GainNode(c, { gain: 30 / f }); o.frequency.exponentialRampToValueAtTime(f * 0.42, t + 1.1); o.connect(h).connect(g); o.start(t); o.stop(t + 1.15); }
  }
  // one short sound: `src` through `tail`, up fast and then dying away
  hit(src, tail, peak, at, attack, fade, stop) {
    const env = this.c.createGain(); env.gain.value = 0; env.gain.setValueAtTime(0, at); env.gain.linearRampToValueAtTime(peak, at + attack); env.gain.setTargetAtTime(0, at + attack * 1.2, fade);
    [src, ...tail, env, this.bus].reduce((from, to) => from.connect(to)); src.start(at); src.stop(at + stop);
  }
  // a puff of filtered noise that slides from one pitch to another
  burst(type, from, to, secs, loud, Q = 0.7, buffer = this.white, wait = 0) {
    if (!this.on) return; const at = this.c.currentTime + wait, src = new AudioBufferSourceNode(this.c, { buffer, loop: true, playbackRate: 0.94 + Math.random() * 0.12 }), pipe = new BiquadFilterNode(this.c, { type, Q, frequency: from });
    pipe.frequency.setValueAtTime(from, at); pipe.frequency.exponentialRampToValueAtTime(to, at + secs); this.hit(src, [pipe], loud, at, 0.012 + secs * 0.05, secs * 0.28, secs * 1.5 + 0.1);
  }
  // a low knock
  thump(hz, loud, secs) {
    if (!this.on) return; const at = this.c.currentTime, src = new OscillatorNode(this.c, { frequency: hz * 1.15 }); src.frequency.setTargetAtTime(hz * 0.45, at, secs * 0.35); this.hit(src, [], loud, at, 0.004, secs * 0.3, secs * 2);
  }
  slap(k) { this.thump(88, 0.25 + 0.5 * k, 0.2); this.burst('lowpass', 2600, 500, 0.35 + 0.4 * k, 0.15 + 0.45 * k); }
  whoosh() { this.burst('bandpass', 380, 1500, 0.35, 0.35, 1.1); }
  crash() { this.thump(120, 1, 0.35); this.burst('lowpass', 3200, 200, 0.5, 0.9); this.burst('lowpass', 900, 140, 1.8, 0.8, 0.5, this.brown, 0.3); }
  // metal bending somewhere in the dark
  groan(v) { if (!this.on) return; const c = this.c, t = c.currentTime, d = 1.6 + Math.random() * 1.8, f = 90 + Math.random() * 120, o = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); for (let i = 1; i <= 8; i++) o.frequency.linearRampToValueAtTime(f * (0.8 + 0.5 * Math.random()), t + (d * i) / 8); b.type = 'bandpass'; b.Q.value = 9; b.frequency.setValueAtTime(f * 5, t); b.frequency.linearRampToValueAtTime(f * 3, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.1 * v, t + d * 0.4); g.gain.linearRampToValueAtTime(0, t + d); o.connect(b).connect(g).connect(this.far); o.start(t); o.stop(t + d + 0.05); }
  bell(k = 0) { if (!this.on) return; const c = this.c, t = c.currentTime, f = 392 * Math.pow(2, k / 12); for (const [m, a, d] of [[1, 0.30, 2.6], [2.76, 0.14, 1.4], [5.4, 0.06, 0.7], [0.5, 0.12, 3.2]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.005); g.gain.setTargetAtTime(0, t + 0.01, d * 0.3); o.connect(g).connect(this.far); o.start(t); o.stop(t + d * 2); } }
  ping(v = 0.05) { if (!this.on) return; const c = this.c, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.value = 1240; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.setTargetAtTime(0, t + 0.05, 0.09); o.connect(g).connect(this.far); o.start(t); o.stop(t + 0.8); }
  horn() { if (!this.on) return; const c = this.c, t = c.currentTime + 0.2, d = 3.4; for (const f of [73.4, 74.1, 110]) { const o = c.createOscillator(), k = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; k.type = 'lowpass'; k.frequency.value = 420; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 0.25); g.gain.setValueAtTime(0.22, t + d - 0.5); g.gain.linearRampToValueAtTime(0, t + d); o.connect(k).connect(g).connect(this.far); o.start(t); o.stop(t + d + 0.1); } }
  // a throat: rough low tone through three moving formants, with breath over it
  roar(kind, v) {
    if (!this.on) return; const c = this.c, t = c.currentTime, d = [1.7, 1.5, 2.6][kind], f = [74, 48, 36][kind], out = c.createGain(), sh = c.createWaveShaper(); sh.curve = Float32Array.from({ length: 256 }, (_, i) => Math.tanh((i / 128 - 1) * 5)); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.75 * v, t + 0.12); out.gain.setValueAtTime(0.75 * v, t + d * 0.45); out.gain.exponentialRampToValueAtTime(0.0001, t + d); out.connect(this.bus);
    for (const [k, q, a] of [[5.2, 3, 0.9], [11, 5, 0.55], [23, 6, 0.28]]) { const b = c.createBiquadFilter(), g = c.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f * k * 0.7, t); b.frequency.linearRampToValueAtTime(f * k * 1.35, t + d * 0.3); b.frequency.linearRampToValueAtTime(f * k * 0.55, t + d); g.gain.value = a; sh.connect(b); b.connect(g); g.connect(out); }
    for (const k of [1, 1.013, 0.502]) { const o = c.createOscillator(), m = c.createOscillator(), a = c.createGain(), p = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * k * 0.8, t); o.frequency.linearRampToValueAtTime(f * k * 1.5, t + d * 0.28); o.frequency.linearRampToValueAtTime(f * k * 0.6, t + d); m.frequency.value = 27 + 6 * k; a.gain.value = f * 0.35; m.connect(a); a.connect(o.frequency); p.gain.value = 0.4; o.connect(p); p.connect(sh); for (const x of [o, m]) { x.start(t); x.stop(t + d + 0.05); } }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.brown; s.loop = true; g.gain.value = 0.55; s.connect(g); g.connect(sh); s.start(t, Math.random() * 3); s.stop(t + d + 0.05);
  }
  // a heart; something very large and far away; something large and near
  beat(v) { const c = this.c, t = c.currentTime; for (const [d, k] of [[0, 1], [0.17, 0.6]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(62, t + d); o.frequency.exponentialRampToValueAtTime(34, t + d + 0.14); g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(v * k, t + d + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2); o.connect(g); g.connect(this.m); o.start(t + d); o.stop(t + d + 0.25); } }
  moan(v) { if (!this.on) return; const c = this.c, t = c.currentTime + 0.1, d = 3.2 + Math.random() * 1.6, f = 62 + Math.random() * 34, g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.42 * v, t + d * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + d); lp.connect(g); g.connect(this.far); for (const [k, a] of [[1, 0.8], [2.01, 0.35], [3.02, 0.12]]) { const o = c.createOscillator(), h = c.createGain(), lf = c.createOscillator(), lg = c.createGain(); h.gain.value = a; lf.frequency.value = 4.6; lg.gain.value = 1.6 * k; lf.connect(lg); lg.connect(o.frequency); o.frequency.setValueAtTime(f * k * 1.25, t); o.frequency.exponentialRampToValueAtTime(f * k * 0.72, t + d * 0.6); o.frequency.exponentialRampToValueAtTime(f * k * 0.95, t + d); o.connect(h); h.connect(lp); for (const x of [o, lf]) { x.start(t); x.stop(t + d + 0.05); } } }
  rumble() { if (!this.on) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.brown; s.loop = true; k.type = 'lowpass'; k.frequency.value = 95; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1.7, t + 0.8); g.gain.linearRampToValueAtTime(0.0001, t + 2.6); s.connect(k); k.connect(g); g.connect(this.m); s.start(t, Math.random() * 2); s.stop(t + 2.7); }
  snap() { this.thump(180, 0.8, 0.10); this.burst('bandpass', 2400, 900, 0.10, 0.9, 1.2); }
}
