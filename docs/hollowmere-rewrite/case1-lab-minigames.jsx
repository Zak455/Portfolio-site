// Hollowmere Case 01 hands-on forensics. Injected into the game bundle; uses the
// bundle's React (tt) and jsx runtime (E). All styling is inline (Tailwind is precompiled).
const hmH = (t, p, ...c) => {
  const props = { ...(p || {}) };
  const kids = c.flat().filter((x) => x !== null && x !== undefined && x !== false);
  if (kids.length === 1) props.children = kids[0];
  else if (kids.length > 1) props.children = kids;
  const key = props.key;
  delete props.key;
  return E.jsx(t, props, key);
};
const hmF = (p) => p.children;
const { useState: hmUS, useRef: hmUR, useEffect: hmUE } = tt;

const HM_C = {
  bg: "#06080D", panel: "#0B0F17", line: "#1C2333", green: "#10B981", greenT: "#6EE7B7",
  violet: "#A855F7", violetT: "#D8B4FE", amber: "#F59E0B", red: "#F87171", text: "#CBD5E1", dim: "#64748B",
};
const HM_MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

function hmPt(e, el) {
  const r = el.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * 400, y: ((e.clientY - r.top) / r.height) * 260, r };
}

// ---------- 1. Spectrometer (hearth) ----------
const HM_GASES = [
  { id: "smoke", name: "Wood smoke", peaks: [70, 230] },
  { id: "co", name: "Carbon monoxide", peaks: [150, 300] },
  { id: "cyan", name: "Cyanide", peaks: [110, 260, 340] },
  { id: "arsenic", name: "Arsenic", peaks: [200] },
];
function hmCurve(peaks, w = 400, h = 120, jitter = 0) {
  let d = "";
  for (let x = 0; x <= w; x += 4) {
    let y = 0;
    peaks.forEach((p) => (y += Math.exp(-((x - p) ** 2) / 260)));
    y += jitter * Math.sin(x * 0.37) * 0.06;
    d += (x ? "L" : "M") + x + " " + (h - 10 - Math.min(1, y) * (h - 25)).toFixed(1);
  }
  return d;
}
function HmSpectro({ sfx, onWin }) {
  const [i, setI] = hmUS(0);
  const [tries, setTries] = hmUS(0);
  const [msg, setMsg] = hmUS("Turn the dial. Find the reference that lines up with the blood sample.");
  const [won, setWon] = hmUS(false);
  const g = HM_GASES[i];
  const lock = () => {
    if (won) return;
    if (g.id === "co") { setWon(true); sfx("scanDone"); setMsg("MATCH: carbon monoxide. The gas from a blocked fire."); setTimeout(() => onWin(tries === 0), 900); }
    else { setTries(tries + 1); sfx("fail"); setMsg(`${g.name} doesn't line up. Look at where the peaks sit.`); }
  };
  return hmH("div", null,
    hmH("svg", { viewBox: "0 0 400 120", style: { width: "100%", background: "#030508", borderRadius: 8, border: `1px solid ${HM_C.line}` } },
      [50, 100, 150, 200, 250, 300, 350].map((x) => hmH("line", { key: x, x1: x, x2: x, y1: 0, y2: 120, stroke: "#111827" })),
      hmH("path", { d: hmCurve([150, 300], 400, 120, 1), fill: "none", stroke: HM_C.red, strokeWidth: 2.5 }),
      hmH("path", { d: hmCurve(g.peaks), fill: "none", stroke: won ? HM_C.green : HM_C.greenT, strokeWidth: 1.8, strokeDasharray: won ? "" : "5 4", style: { transition: "all .3s" } }),
      hmH("text", { x: 8, y: 14, fill: HM_C.red, fontSize: 10, fontFamily: HM_MONO }, "VANE · BLOOD SAMPLE"),
      hmH("text", { x: 8, y: 27, fill: HM_C.greenT, fontSize: 10, fontFamily: HM_MONO }, "REFERENCE · " + g.name.toUpperCase())),
    hmH("div", { style: { display: "flex", gap: 8, alignItems: "center", marginTop: 12 } },
      hmH("button", { onClick: () => { setI((i + 3) % 4); sfx("tick"); }, style: hmBtn() }, "◀"),
      hmH("div", { style: { flex: 1, textAlign: "center", fontFamily: HM_MONO, color: HM_C.greenT, fontSize: 13 } }, g.name),
      hmH("button", { onClick: () => { setI((i + 1) % 4); sfx("tick"); }, style: hmBtn() }, "▶"),
      hmH("button", { onClick: lock, style: hmBtn(true) }, "LOCK MATCH")),
    hmH(HmMsg, { won }, msg));
}

// ---------- 2. EMF sweep (salt circle) ----------
function HmEmf({ sfx, onWin }) {
  const ref = hmUR(null);
  const [p, setP] = hmUS({ x: 60, y: 210 });
  const [hold, setHold] = hmUS(0);
  const [ring, setRing] = hmUS(() => new Set());
  const [won, setWon] = hmUS(false);
  const chair = { x: 250, y: 120 }, center = { x: 200, y: 130 };
  const d = Math.hypot(p.x - chair.x, p.y - chair.y);
  const lvl = Math.max(0, Math.min(100, 100 - d * 0.75 + Math.sin(Date.now() / 90) * 3));
  hmUE(() => {
    if (won) return;
    if (lvl > 88) {
      const t = setTimeout(() => setHold((h) => h + 1), 120);
      return () => clearTimeout(t);
    } else if (hold) setHold(0);
  }, [p, hold, won]);
  const need = ring.size >= 6;
  hmUE(() => {
    if (!won && hold >= 9 && need) { setWon(true); sfx("scanDone"); setTimeout(() => onWin(true), 900); }
  }, [hold, need, won]);
  const move = (e) => {
    if (!ref.current || won) return;
    const q = hmPt(e, ref.current);
    setP({ x: q.x, y: q.y });
    const rd = Math.hypot(q.x - center.x, q.y - center.y);
    if (Math.abs(rd - 95) < 16) {
      const seg = Math.floor(((Math.atan2(q.y - center.y, q.x - center.x) + Math.PI) / (2 * Math.PI)) * 8);
      if (!ring.has(seg)) { const n = new Set(ring); n.add(seg); setRing(n); sfx("tick"); }
    }
    if (Math.random() < lvl / 900) sfx("static", 0.15);
  };
  return hmH("div", null,
    hmH("svg", { ref, viewBox: "0 0 400 260", onPointerMove: move, onPointerDown: move, style: { width: "100%", touchAction: "none", background: "#05070B", borderRadius: 8, border: `1px solid ${HM_C.line}`, cursor: "crosshair" } },
      hmH("rect", { x: 10, y: 10, width: 380, height: 240, fill: "none", stroke: "#1f2937" }),
      hmH("rect", { x: 20, y: 18, width: 70, height: 28, fill: "#111827", stroke: "#374151" }),
      hmH("text", { x: 28, y: 36, fill: HM_C.dim, fontSize: 9, fontFamily: HM_MONO }, "FIREPLACE"),
      Array.from({ length: 8 }, (_, s) => {
        const a0 = (s / 8) * 2 * Math.PI - Math.PI, a1 = ((s + 1) / 8) * 2 * Math.PI - Math.PI;
        const pt = (a) => `${center.x + 95 * Math.cos(a)} ${center.y + 95 * Math.sin(a)}`;
        return hmH("path", { key: s, d: `M${pt(a0)} A95 95 0 0 1 ${pt(a1)}`, fill: "none", stroke: ring.has(s) ? HM_C.greenT : "#E5E7EB", strokeWidth: ring.has(s) ? 5 : 3, strokeDasharray: "2 3", opacity: ring.has(s) ? 1 : 0.55 });
      }),
      hmH("rect", { x: 135, y: 110, width: 36, height: 36, rx: 4, fill: "#3f2a1d", stroke: "#78350f" }),
      hmH("text", { x: 133, y: 160, fill: HM_C.dim, fontSize: 9, fontFamily: HM_MONO }, "VANE"),
      hmH("rect", { x: chair.x - 18, y: chair.y - 18, width: 36, height: 36, rx: 4, fill: "#1f2937", stroke: lvl > 88 ? HM_C.violet : "#4b5563" }),
      hmH("text", { x: chair.x - 26, y: chair.y + 32, fill: HM_C.dim, fontSize: 9, fontFamily: HM_MONO }, "EMPTY CHAIR"),
      lvl > 70 && hmH("circle", { cx: chair.x, cy: chair.y, r: 20 + (lvl - 70), fill: "none", stroke: HM_C.violet, opacity: (lvl - 70) / 40 }),
      hmH("g", { transform: `translate(${p.x} ${p.y})` },
        hmH("circle", { r: 10, fill: "none", stroke: HM_C.green, strokeWidth: 2 }),
        hmH("line", { x1: -14, x2: 14, y1: 0, y2: 0, stroke: HM_C.green }),
        hmH("line", { y1: -14, y2: 14, x1: 0, x2: 0, stroke: HM_C.green }))),
    hmH("div", { style: { display: "flex", gap: 10, alignItems: "center", marginTop: 10, fontFamily: HM_MONO, fontSize: 12 } },
      hmH("span", { style: { color: HM_C.dim } }, "EMF"),
      hmH("div", { style: { flex: 1, height: 10, background: HM_C.line, borderRadius: 5, overflow: "hidden" } },
        hmH("div", { style: { width: lvl + "%", height: "100%", background: lvl > 88 ? HM_C.violet : HM_C.green, transition: "width .1s" } })),
      hmH("span", { style: { color: HM_C.greenT, width: 74, textAlign: "right" } }, `RING ${ring.size}/8`)),
    hmH(HmMsg, { won }, won ? "Energy pulses around the EMPTY chair. The salt ring has no gap anywhere." : need ? "Ring checked: no gaps. Now find the strongest reading and hold the probe there." : "Drag the probe along the salt ring to check it for gaps. Then hunt for the strongest reading."));
}

// ---------- 3. Tape (recorder) ----------
const HM_TAPE = [
  { t: 0.06, k: 0, cap: "00:12 · fire crackles" },
  { t: 0.2, k: 1, cap: "01:31 · SCRAPING inside the chimney wall", key: true },
  { t: 0.27, k: 1, cap: '01:35 · knocking. "Uncle? It\'s Julian."', key: true },
  { t: 0.38, k: 0, cap: "01:58 · clock chimes" },
  { t: 0.47, k: 1, cap: '02:14 · Vane, slurring: "Eleanor? My head..."', key: true },
  { t: 0.53, k: 0, cap: "02:20 · glass smashes" },
  { t: 0.6, k: 2, cap: '02:26 · a whisper. Nobody else is in the room: "Look up."', key: true },
  { t: 0.74, k: 0, cap: "03:40 · wind in the eaves" },
  { t: 0.9, k: 1, cap: "04:41 · SCRAPING in the chimney again", key: true },
];
function HmTape({ sfx, onWin }) {
  const [found, setFound] = hmUS(() => new Set());
  const [cap, setCap] = hmUS("Tap the spikes on the tape to listen. Find every sound a PERSON made.");
  const [won, setWon] = hmUS(false);
  const keys = HM_TAPE.filter((x) => x.key).length;
  const nf = HM_TAPE.filter((x, i) => x.key && found.has(i)).length;
  const hit = (i) => {
    if (won) return;
    const s = HM_TAPE[i];
    setCap(s.cap);
    sfx(s.k === 2 ? "whisper" : s.k === 1 ? "evp" : "tick", 0.5);
    const n = new Set(found); n.add(i); setFound(n);
    const c = HM_TAPE.filter((x, j) => x.key && n.has(j)).length;
    if (c === keys) { setWon(true); setTimeout(() => onWin(n.size <= keys + 2), 1200); }
  };
  return hmH("div", null,
    hmH("svg", { viewBox: "0 0 400 120", style: { width: "100%", background: "#030508", borderRadius: 8, border: `1px solid ${HM_C.line}` } },
      hmH("line", { x1: 0, x2: 400, y1: 60, y2: 60, stroke: "#1f2937" }),
      Array.from({ length: 100 }, (_, j) => hmH("line", { key: "n" + j, x1: j * 4 + 2, x2: j * 4 + 2, y1: 60 - 3 - (j * 7) % 5, y2: 60 + 3 + (j * 3) % 5, stroke: "#334155" })),
      HM_TAPE.map((s, i) => {
        const x = s.t * 400, h = s.k === 2 ? 22 : 18 + (i % 3) * 6;
        const on = found.has(i);
        const col = !on ? HM_C.greenT : s.k === 2 ? HM_C.violet : s.key ? HM_C.amber : HM_C.dim;
        return hmH("g", { key: i, onClick: () => hit(i), style: { cursor: "pointer" } },
          hmH("rect", { x: x - 12, y: 10, width: 24, height: 100, fill: "transparent" }),
          [-6, -3, 0, 3, 6].map((o, m) => hmH("line", { key: m, x1: x + o, x2: x + o, y1: 60 - h * (1 - Math.abs(o) / 9), y2: 60 + h * (1 - Math.abs(o) / 9), stroke: col, strokeWidth: 2 })));
      })),
    hmH("div", { style: { marginTop: 8, fontFamily: HM_MONO, fontSize: 11, color: HM_C.dim } }, `PEOPLE FOUND ${nf}/${keys}`),
    hmH(HmMsg, { won }, won ? "All five found. Someone was in the chimney at 01:31 and again at 04:41." : cap));
}

// ---------- 4/5. Scratch reveal (journal) ----------
function HmScratch({ sfx, onWin, under, label, color }) {
  const cv = hmUR(null);
  const [pct, setPct] = hmUS(0);
  const [won, setWon] = hmUS(false);
  const down = hmUR(false);
  hmUE(() => {
    const c = cv.current, x = c.getContext("2d");
    c.width = 400; c.height = 260;
    x.fillStyle = color || "#d6cfbf"; x.fillRect(0, 0, 400, 260);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; x.fillRect(Math.random() * 400, Math.random() * 260, 2, 2); }
    for (let y = 30; y < 260; y += 22) { x.strokeStyle = "rgba(80,110,160,.25)"; x.beginPath(); x.moveTo(0, y); x.lineTo(400, y); x.stroke(); }
  }, []);
  const rub = (e) => {
    if (!down.current || won) return;
    const c = cv.current, q = hmPt(e, c), x = c.getContext("2d");
    x.globalCompositeOperation = "destination-out"; x.fillStyle = "#000";
    x.beginPath(); x.arc(q.x, q.y, 20, 0, Math.PI * 2); x.fill();
    if (Math.random() < 0.25) {
      const data = x.getImageData(0, 0, 400, 260).data;
      let clear = 0;
      for (let i = 3; i < data.length; i += 64) if (data[i] < 40) clear++;
      const p = clear / (data.length / 64);
      setPct(p);
      if (Math.random() < 0.3) sfx("scrape", 0.08);
      if (p > 0.55) { setWon(true); sfx("scanDone"); c.style.transition = "opacity .8s"; c.style.opacity = 0; setTimeout(() => onWin(true), 1400); }
    }
  };
  return hmH("div", null,
    hmH("div", { style: { position: "relative", borderRadius: 8, overflow: "hidden", border: `1px solid ${HM_C.line}`, aspectRatio: "400/260" } },
      hmH("div", { style: { position: "absolute", inset: 0 } }, under),
      hmH("canvas", { ref: cv, onPointerDown: (e) => { down.current = true; rub(e); }, onPointerUp: () => (down.current = false), onPointerLeave: () => (down.current = false), onPointerMove: rub, style: { position: "absolute", inset: 0, width: "100%", height: "100%", touchAction: "none", cursor: "grab" } })),
    hmH("div", { style: { marginTop: 8, fontFamily: HM_MONO, fontSize: 11, color: HM_C.dim } }, `${label} ${Math.min(100, Math.round(pct * 180))}%`),
    hmH(HmMsg, { won }, won ? "The hidden writing is clear now." : "Hold and drag to rub graphite across the page. The pressed letters will show through."));
}
const HmJournalUnder = () => hmH("div", { style: { width: "100%", height: "100%", background: "#2b2b2b", padding: "6% 7%", boxSizing: "border-box", color: "#f5f5f4", fontFamily: "'Segoe Script','Bradley Hand',cursive", fontSize: "clamp(11px,3.1vw,16px)", lineHeight: 1.55 } },
  hmH("div", null, "Dec 21."),
  hmH("div", null, "Lionel's famous ghost tapes are ", hmH("b", { style: { color: "#fca5a5" } }, "FAKE"), "."),
  hmH("div", null, "I told him after dinner. He begged me. No."),
  hmH("div", null, "And not just the tapes: all ", hmH("b", { style: { color: "#fca5a5" } }, "seven of us"), " at the millpond."),
  hmH("div", null, "I tell the Society at ", hmH("b", { style: { color: "#fca5a5" } }, "noon"), "."));

// ---------- 6/7. UV torch ----------
function HmUV({ sfx, onWin, base, glow, targets, done }) {
  const ref = hmUR(null);
  const [p, setP] = hmUS({ x: -100, y: -100 });
  const [got, setGot] = hmUS(() => new Set());
  const [won, setWon] = hmUS(false);
  const [note, setNote] = hmUS("Drag the UV torch over the glass. Tap anything that glows.");
  const move = (e) => { if (ref.current) { const q = hmPt(e, ref.current); setP(q); } };
  const tap = (e) => {
    move(e);
    if (won || !ref.current) return;
    const q = hmPt(e, ref.current);
    const i = targets.findIndex((t) => Math.hypot(q.x - t.x, q.y - t.y) < t.r);
    if (i < 0) { sfx("tick"); return; }
    if (got.has(i)) return;
    const n = new Set(got); n.add(i); setGot(n); setNote(targets[i].note); sfx("chime");
    if (n.size === targets.length) { setWon(true); setTimeout(() => onWin(true), 1500); }
  };
  const mask = `radial-gradient(circle 70px at ${(p.x / 400) * 100}% ${(p.y / 260) * 100}%, #000 55%, transparent 100%)`;
  return hmH("div", null,
    hmH("div", { ref, onPointerMove: move, onPointerDown: tap, style: { position: "relative", aspectRatio: "400/260", borderRadius: 8, overflow: "hidden", border: `1px solid ${HM_C.line}`, touchAction: "none", cursor: "none", background: "#020306" } },
      hmH("svg", { viewBox: "0 0 400 260", style: { position: "absolute", inset: 0, width: "100%", height: "100%", filter: "brightness(.55)" } }, base),
      hmH("svg", { viewBox: "0 0 400 260", style: { position: "absolute", inset: 0, width: "100%", height: "100%", WebkitMaskImage: mask, maskImage: mask, mixBlendMode: "screen" } },
        hmH("rect", { width: 400, height: 260, fill: "rgba(120,40,255,.18)" }), glow),
      hmH("svg", { viewBox: "0 0 400 260", style: { position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" } },
        targets.map((t, i) => got.has(i) && hmH("g", { key: i }, hmH("circle", { cx: t.x, cy: t.y, r: t.r, fill: "none", stroke: HM_C.greenT, strokeWidth: 2, strokeDasharray: "4 3" }), hmH("text", { x: t.x + t.r + 4, y: t.y + 4, fill: HM_C.greenT, fontSize: 10, fontFamily: HM_MONO }, t.tag))),
        hmH("circle", { cx: p.x, cy: p.y, r: 9, fill: "none", stroke: HM_C.violetT, strokeWidth: 1.5 }))),
    hmH("div", { style: { marginTop: 8, fontFamily: HM_MONO, fontSize: 11, color: HM_C.dim } }, `FOUND ${got.size}/${targets.length}`),
    hmH(HmMsg, { won }, won ? done : note));
}
const hmHand = (x, y, s = 1) => hmH("g", { transform: `translate(${x} ${y}) scale(${s})` },
  hmH("ellipse", { cx: 0, cy: 10, rx: 16, ry: 19 }),
  [[-14, -14, -20], [-6, -22, -6], [3, -24, 4], [11, -20, 14], [19, -2, 38]].map(([dx, dy, rot], i) =>
    hmH("rect", { key: i, x: dx - 3.5, y: dy - 12, width: 7, height: 24, rx: 3.5, transform: `rotate(${rot} ${dx} ${dy})` })));
const HM_MIRROR_BASE = hmH(hmF, null,
  hmH("rect", { x: 120, y: 12, width: 160, height: 236, rx: 70, fill: "#3b2f1a", stroke: "#a16207", strokeWidth: 6 }),
  hmH("rect", { x: 132, y: 24, width: 136, height: 212, rx: 62, fill: "#1e293b" }),
  [[200, 120, 140, 60], [200, 120, 260, 80], [200, 120, 150, 200], [200, 120, 250, 190], [200, 120, 205, 30], [200, 120, 200, 228]].map(([a, b, c, d], i) => hmH("line", { key: i, x1: a, y1: b, x2: c, y2: d, stroke: "#94a3b8", strokeWidth: 1.2 })));
const HM_MIRROR_GLOW = hmH(hmF, null,
  hmH("g", { fill: "#a3e635", opacity: 0.9 }, hmHand(165, 165, 1)),
  hmH("g", { fill: "#fb7185" }, [[204, 118, 4], [210, 124, 3], [198, 127, 2.5], [214, 112, 2], [207, 131, 2]].map(([x, y, r], i) => hmH("circle", { key: i, cx: x, cy: y, r }))));
const HM_CLOSET_BASE = hmH(hmF, null,
  hmH("rect", { x: 110, y: 10, width: 180, height: 240, fill: "#2a1d14", stroke: "#57361f", strokeWidth: 4 }),
  hmH("line", { x1: 200, y1: 10, x2: 200, y2: 250, stroke: "#1a110b", strokeWidth: 3 }),
  hmH("circle", { cx: 200, cy: 130, r: 14, fill: "#7f1d1d", stroke: "#450a0a", strokeWidth: 3 }),
  hmH("text", { x: 188, y: 134, fill: "#fecaca", fontSize: 9, fontFamily: HM_MONO }, "1887"));
const HM_CLOSET_GLOW = hmH(hmF, null,
  hmH("path", { d: "M188 120 Q200 112 212 120 Q218 132 210 142 Q200 148 190 142 Q182 132 188 120", fill: "none", stroke: "#fde047", strokeWidth: 3 }),
  hmH("g", { fill: "#a3e635", opacity: 0.85 }, hmHand(150, 205, 0.8), hmHand(255, 60, 0.75)),
  hmH("path", { d: "M262 214 C 280 160, 240 120, 268 30", fill: "none", stroke: "#e0f2fe", strokeWidth: 1.5 }));

// ---------- 8. Fuse box ----------
const HM_FUSES = Array.from({ length: 16 }, (_, i) => ({
  n: i + 1,
  label: ["HALL", "KITCHEN", "LIBRARY", "PANTRY", "EAST GUEST", "WEST GUEST", "LANDING", "SPARE", "CELLAR", "SCULLERY", "LAUNDRY", "BOILER", "GARDEN", "STUDY GAS ALARM", "STUDY LIGHTS", "ATTIC"][i],
  off: i === 13, spare: i === 7,
}));
function HmFuse({ sfx, onWin }) {
  const [probed, setProbed] = hmUS(() => new Set());
  const [log, setLog] = hmUS("Probe the switches. Find the circuit that is dead.");
  const [won, setWon] = hmUS(false);
  const probe = (i) => {
    if (won) return;
    const f = HM_FUSES[i];
    const n = new Set(probed); n.add(i); setProbed(n);
    if (f.off) {
      sfx("scanDone"); setWon(true);
      setLog("SWITCH 14 · STUDY GAS ALARM · OFF\nLOG: switched OFF by hand at 01:24\nThe box door has been wiped clean of prints.");
      setTimeout(() => onWin(n.size <= 6), 1800);
    } else { sfx(f.spare ? "tick" : "static", 0.12); setLog(`Switch ${f.n} · ${f.label} · ${f.spare ? "no load (unused)" : "LIVE 230V"}`); }
  };
  return hmH("div", null,
    hmH("div", { style: { display: "grid", gridTemplateColumns: "repeat(8,1fr)", gap: 6, background: "#0b0d12", padding: 10, borderRadius: 8, border: `1px solid ${HM_C.line}` } },
      HM_FUSES.map((f, i) => {
        const on = probed.has(i);
        return hmH("button", { key: i, onClick: () => probe(i), style: { aspectRatio: "1/1.7", borderRadius: 4, border: `1px solid ${on ? (f.off ? HM_C.red : HM_C.green) : "#374151"}`, background: "#111827", position: "relative", cursor: "pointer", padding: 0 } },
          hmH("div", { style: { position: "absolute", left: "25%", right: "25%", top: f.off ? "58%" : "12%", height: "30%", background: f.off ? "#7f1d1d" : "#9ca3af", borderRadius: 2 } }),
          hmH("div", { style: { position: "absolute", bottom: 2, left: 0, right: 0, fontSize: 8, color: HM_C.dim, fontFamily: HM_MONO } }, f.n));
      })),
    hmH(HmMsg, { won }, log));
}

// ---------- 9. Fingerprint compare (attic) ----------
function hmPrint(kind, scar, seed) {
  const els = [];
  if (kind === "whorl") for (let r = 5; r < 44; r += 3.6) els.push(hmH("ellipse", { key: r, cx: 50, cy: 55, rx: r * 0.82, ry: r, fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeDasharray: `${18 + ((r * seed) % 9)} 2.5` }));
  if (kind === "loop") for (let k = 0; k < 11; k++) { const w = 6 + k * 3.6; els.push(hmH("path", { key: k, d: `M${42 - w} 100 L${42 - w} ${52 - k * 0.6} A${w} ${w} 0 0 1 ${42 + w} ${52 - k * 0.6} L${42 + w} ${70 + k * 2}`, fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeDasharray: `${22 + ((k * seed) % 7)} 2` })); }
  if (kind === "arch") for (let k = 0; k < 12; k++) els.push(hmH("path", { key: k, d: `M6 ${92 - k * 6.5} Q50 ${70 - k * 7.5} 94 ${92 - k * 6.5}`, fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeDasharray: `${26 + ((k * seed) % 8)} 2` }));
  if (scar) els.push(hmH("line", { key: "s", x1: 22, y1: 28, x2: 74, y2: 80, stroke: "#0b0f17", strokeWidth: 4 }));
  return hmH("svg", { viewBox: "0 0 100 110", style: { width: "100%", display: "block" } },
    hmH("defs", null, hmH("clipPath", { id: "hmTip" + seed }, hmH("ellipse", { cx: 50, cy: 55, rx: 42, ry: 52 }))),
    hmH("g", { clipPath: `url(#hmTip${seed})` }, els));
}
const HM_PRINTS = [
  { id: "marsh", name: "Cordelia Marsh", kind: "loop", scar: false },
  { id: "julian", name: "Julian Vane", kind: "whorl", scar: false },
  { id: "crane", name: "Dr. Lionel Crane", kind: "whorl", scar: true },
  { id: "pell", name: "Agnes Pell", kind: "arch", scar: false },
];
function HmPrints({ sfx, onWin }) {
  const [wrong, setWrong] = hmUS(0);
  const [pick, setPick] = hmUS(null);
  const [msg, setMsg] = hmUS("A sooty thumbprint from the third step of the attic ladder. Compare the pattern AND any marks. Who left it?");
  const [won, setWon] = hmUS(false);
  const choose = (p) => {
    if (won) return;
    setPick(p.id);
    if (p.id === "crane") { setWon(true); sfx("scanDone"); setMsg("MATCH: Dr. Lionel Crane. Same whorl, same old scar across the ridges. The pillowcase in the bundle is stitched EAST GUEST: his room."); setTimeout(() => onWin(wrong === 0), 1800); }
    else { setWrong(wrong + 1); sfx("fail"); setMsg(p.kind === "whorl" ? "Close: same whorl. But look again. The ladder print has a scar." : "Wrong pattern family. Look at the shape of the ridges."); }
  };
  return hmH("div", null,
    hmH("div", { style: { display: "grid", gridTemplateColumns: "1.1fr 2fr", gap: 10, alignItems: "start" } },
      hmH("div", { style: { background: "#d6d3d1", borderRadius: 8, padding: 8, color: "#111", textAlign: "center" } },
        hmH("div", { style: { filter: "blur(.4px)", opacity: 0.88 } }, hmPrint("whorl", true, 3)),
        hmH("div", { style: { fontFamily: HM_MONO, fontSize: 10, marginTop: 4 } }, "LADDER · STEP 3")),
      hmH("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 } },
        HM_PRINTS.map((p, i) => hmH("button", { key: p.id, onClick: () => choose(p), style: { background: "#e7e5e4", borderRadius: 8, padding: 6, border: `2px solid ${pick === p.id ? (won ? HM_C.green : HM_C.red) : "transparent"}`, color: "#111", cursor: "pointer", textAlign: "center" } },
          hmPrint(p.kind, p.scar, 5 + i * 2),
          hmH("div", { style: { fontFamily: HM_MONO, fontSize: 9, marginTop: 3 } }, p.name.toUpperCase()))))),
    hmH(HmMsg, { won }, msg));
}

// ---------- shared bits ----------
function hmBtn(primary) {
  return { fontFamily: HM_MONO, fontSize: 12, letterSpacing: ".08em", padding: "8px 12px", borderRadius: 8, cursor: "pointer", border: `1px solid ${primary ? HM_C.green : "#334155"}`, background: primary ? "rgba(16,185,129,.12)" : "#0f141d", color: primary ? HM_C.greenT : HM_C.text };
}
function HmMsg({ won, children }) {
  return hmH("div", { style: { marginTop: 10, minHeight: 40, whiteSpace: "pre-line", fontFamily: HM_MONO, fontSize: 12.5, lineHeight: 1.5, color: won ? HM_C.greenT : HM_C.text } }, children);
}

const HM_LAB = {
  hearth: { kicker: "TOX LAB", task: "Match the gas in Vane's blood.", game: HmSpectro,
    finds: ["Vane's blood holds deadly carbon monoxide. So does the canary's.", "Fresh soot lies ON TOP of the cold ash."],
    q: "Fresh soot sits on top of the cold ash. What does that tell you?",
    opts: ["The fire was still burning at dawn", "Something was pulled up the chimney after the fire died", "The canary knocked soot down"], ans: 1,
    why: "Soot falls when something moves inside the flue. It landed after the fire went out, so the chimney was blocked, then cleared from above." },
  circle: { kicker: "FIELD SCAN", task: "Check the salt ring, then find the source of the cold.", game: HmEmf,
    finds: ["Strange energy hangs around the EMPTY chair.", "The salt ring is whole. Nothing crossed it."],
    q: "Nothing crossed the salt. What does that rule out?",
    opts: ["Anyone touching Vane with their hands", "Poison", "Something in the air of the room"], ans: 0,
    why: "Whatever killed him did not need to step into the circle. Look at the air, not at hands." },
  recorder: { kicker: "SOUND LAB", task: "Find every sound a person made on Vane's tape.", game: HmTape,
    finds: ["Chimney scraping at 01:31 and again at 04:41.", "Julian knocked at 01:35. Vane was confused by 02:14.", 'At 02:26 a voice nobody made: "Look up."'],
    q: "Scraping in the chimney at 01:31 and 04:41. What happened?",
    opts: ["Rats were nesting all night", "The wind moved the flue cap", "Someone blocked the chimney, then came back to clear it"], ans: 2,
    why: "Two scrapes, three hours apart, match the soot on the ash: blocked at 01:31, cleared at 04:41." },
  journal: { kicker: "DOCUMENT LAB", task: "Lift the writing pressed into the page below.", game: (p) => hmH(HmScratch, { ...p, label: "PAGE LIFTED", under: hmH(HmJournalUnder) }),
    finds: ["Crane's famous ghost tapes are fake.", "Vane planned to expose them, and all seven at the millpond, at noon."],
    q: "Who loses the most if Vane speaks at noon?",
    opts: ["Crane, whose tapes are fake", "Julian, who wants the house", "Agnes, who loses her job"], ans: 0,
    why: "The noon confession would end Crane's career and drag up the millpond. That's a motive with a deadline." },
  mirror: { kicker: "UV LAB", task: "Sweep the cracked mirror with UV light.", game: (p) => hmH(HmUV, { ...p, base: HM_MIRROR_BASE, glow: HM_MIRROR_GLOW, done: "The blood on the glass is Vane's own. The 'ghost hand' glows as paint.",
      targets: [{ x: 165, y: 165, r: 32, tag: "PAINTED HAND", note: "The ghost hand glows green. Glow-in-the-dark paint." }, { x: 205, y: 122, r: 18, tag: "BLOOD", note: "Blood at the centre of the crack. It matches cuts on Vane's right hand." }] }),
    finds: ["Vane hit the mirror himself, from the front.", "The ghostly hand is glow-in-the-dark paint."],
    q: "Vane punched a mirror with a painted hand on it. Why?",
    opts: ["The Widow forced his fist", "He was trying to escape through it", "The fumes confused him and he saw the hand as a ghost"], ans: 2,
    why: "Carbon monoxide causes confusion and visions. A painted trick plus poisoned air made a ghost." },
  closet: { kicker: "UV LAB", task: "Search the 'sealed' closet under UV.", game: (p) => hmH(HmUV, { ...p, base: HM_CLOSET_BASE, glow: HM_CLOSET_GLOW, done: "The 1887 seal was cut and pressed again. Inside: painted gloves and fishing line for a séance.",
      targets: [{ x: 200, y: 130, r: 22, tag: "NEW WAX", note: "A bright seam: the old seal was cut and pressed again with craft wax." }, { x: 150, y: 205, r: 26, tag: "GLOVES", note: "Glowing glove prints, the same paint as the mirror hand." }, { x: 262, y: 120, r: 22, tag: "LINE", note: "Fishing line, tied off to the chandelier." }] }),
    finds: ["The seal was re-pressed with modern wax.", "Painted gloves, fishing line, bellows and a knocker were hidden inside."],
    q: "The séance was faked from inside the closet. What does that prove?",
    opts: ["Cordelia lied about the séance", "Cordelia killed Vane", "The Widow is real after all"], ans: 0,
    why: "Trickery proves a liar, not a murderer. Everyone left the study at 23:30, and Vane died hours later." },
  breaker: { kicker: "ELECTRONICS", task: "Find the dead circuit in the fuse box.", game: HmFuse,
    finds: ["Switch 14, the study gas alarm, was switched OFF by hand at 01:24.", "The fuse box door was wiped clean."],
    q: "The gas alarm went off at 01:24. The chimney scraping began at 01:31. So...",
    opts: ["A power cut hit the house", "Agnes turned it off for the night", "The killer silenced the alarm before blocking the chimney"], ans: 2,
    why: "Seven minutes apart, and wiped clean. Someone planned for the fumes and made sure nothing would warn Vane." },
  attic: { kicker: "PRINT LAB", task: "Match the sooty print on the attic ladder.", game: HmPrints,
    finds: ["The chimney was stuffed with a pillowcase from the East Guest Room.", "Dr. Crane's thumbprint is on the attic ladder."],
    q: "Crane says his bad knee stops him climbing ladders. The print says...",
    opts: ["He lied: he climbed to the chimney", "He is telling the truth", "Someone planted his print"], ans: 0,
    why: "His room, his pillowcase, his thumbprint in soot. The bad knee was a story." },
};

function HmLab({ id, ev, sfx, onDone, onClose }) {
  const cfg = HM_LAB[id];
  const [phase, setPhase] = hmUS("play");
  const [clean, setClean] = hmUS(true);
  const [pick, setPick] = hmUS(null);
  const snd = (n, ...a) => { try { sfx(n, ...a); } catch (e) {} };
  hmUE(() => {
    const k = (e) => { if (e.key === "Escape") onClose(); e.stopPropagation(); };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, []);
  const Game = cfg.game;
  const right = pick === cfg.ans;
  return hmH("div", { role: "dialog", "aria-label": cfg.kicker, style: { position: "fixed", inset: 0, zIndex: 90, background: "rgba(2,3,6,.88)", display: "flex", alignItems: "center", justifyContent: "center", padding: 12, overflowY: "auto" } },
    hmH("style", null, "@keyframes hmIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}"),
    hmH("div", { style: { width: "100%", maxWidth: 560, background: HM_C.panel, border: `1px solid ${HM_C.line}`, borderRadius: 14, padding: 16, color: HM_C.text, animation: "hmIn .25s ease-out", userSelect: "none", WebkitUserSelect: "none", boxShadow: "0 0 40px rgba(16,185,129,.08)" } },
      hmH("div", { style: { display: "flex", alignItems: "center", gap: 8 } },
        hmH("span", { style: { fontFamily: HM_MONO, fontSize: 10, letterSpacing: ".2em", color: HM_C.green } }, cfg.kicker + " · " + ev.method.toUpperCase()),
        hmH("button", { onClick: onClose, "aria-label": "Close", style: { marginLeft: "auto", background: "none", border: "none", color: HM_C.dim, fontSize: 20, cursor: "pointer" } }, "×")),
      hmH("div", { style: { fontSize: 18, fontWeight: 600, color: "#fff", marginTop: 2 } }, ev.name),
      hmH("div", { style: { fontSize: 13, color: HM_C.dim, margin: "2px 0 12px" } }, phase === "play" ? cfg.task : "What does it mean?"),
      phase === "play" && hmH(Game, { sfx: snd, onWin: (first) => { if (!first) setClean(false); setPhase("deduce"); } }),
      phase === "play" && hmH("button", { onClick: () => onDone({ skipped: true }), style: { ...hmBtn(), marginTop: 10, fontSize: 10, opacity: 0.7 } }, "SKIP · QUICK SCAN"),
      phase !== "play" && hmH("div", { style: { animation: "hmIn .3s ease-out" } },
        hmH("div", { style: { border: `1px solid rgba(16,185,129,.3)`, background: "rgba(16,185,129,.05)", borderRadius: 10, padding: 10, marginBottom: 12 } },
          hmH("div", { style: { fontFamily: HM_MONO, fontSize: 10, letterSpacing: ".2em", color: HM_C.green, marginBottom: 4 } }, "FINDINGS"),
          cfg.finds.map((f, i) => hmH("div", { key: i, style: { fontSize: 13.5, lineHeight: 1.5 } }, "▸ " + f))),
        hmH("div", { style: { fontSize: 15, color: "#fff", fontWeight: 600, marginBottom: 8 } }, cfg.q),
        cfg.opts.map((o, i) => {
          const done = pick !== null;
          const col = !done ? "#334155" : i === cfg.ans ? HM_C.green : i === pick ? HM_C.red : "#1f2937";
          return hmH("button", { key: i, disabled: done, onClick: () => { setPick(i); snd(i === cfg.ans ? "chime" : "fail"); }, style: { display: "block", width: "100%", textAlign: "left", marginBottom: 6, padding: "10px 12px", borderRadius: 8, border: `1px solid ${col}`, background: done && i === cfg.ans ? "rgba(16,185,129,.1)" : "#0f141d", color: done && i !== cfg.ans && i !== pick ? HM_C.dim : HM_C.text, fontSize: 14, cursor: done ? "default" : "pointer" } }, `${i + 1}. ${o}`);
        }),
        pick !== null && hmH("div", { style: { marginTop: 8, animation: "hmIn .3s ease-out" } },
          hmH("div", { style: { fontFamily: HM_MONO, fontSize: 12, color: right ? HM_C.greenT : HM_C.red } }, right ? (clean ? "SHARP. +4% SANITY" : "CORRECT. +2% SANITY") : "WRONG CALL. −3% SANITY"),
          hmH("div", { style: { fontSize: 13.5, lineHeight: 1.5, marginTop: 4 } }, cfg.why),
          hmH("button", { onClick: () => onDone({ right, clean }), style: { ...hmBtn(true), marginTop: 10 } }, "LOG EVIDENCE ▸")))));
}
