// Hollowmere full-game hands-on forensics (Case 01 + Case 02 Chapters 1-5: 48/48 clues).
// Injected into the game bundle; uses React (tt) and jsx runtime (E). Inline styles only.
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
  bg: "#06080D",
  panel: "#0B0F17",
  line: "#1C2333",
  green: "#10B981",
  greenT: "#6EE7B7",
  violet: "#A855F7",
  violetT: "#D8B4FE",
  amber: "#F59E0B",
  red: "#F87171",
  text: "#CBD5E1",
  dim: "#64748B",
};
const HM_MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

function hmPt(e, el) {
  const r = el.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * 400,
    y: ((e.clientY - r.top) / r.height) * 260,
    r,
  };
}

// ---------- 1. Spectrometer / Chemical & Burn Curve Match ----------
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
function HmSpectro({
  sfx,
  onWin,
  refs = HM_GASES,
  sampleLabel = "VANE · BLOOD SAMPLE",
  targetId = "co",
  targetPeaks = [150, 300],
  prompt = "Turn the dial. Find the reference that lines up with the sample.",
  winMsg = "MATCH: carbon monoxide. The gas from a blocked fire.",
}) {
  const [i, setI] = hmUS(0);
  const [tries, setTries] = hmUS(0);
  const [msg, setMsg] = hmUS(prompt);
  const [won, setWon] = hmUS(false);
  const g = refs[i % refs.length];
  const lock = () => {
    if (won) return;
    if (g.id === targetId) {
      setWon(true);
      sfx("scanDone");
      setMsg(winMsg);
      setTimeout(() => onWin(tries === 0), 900);
    } else {
      setTries(tries + 1);
      sfx("fail");
      setMsg(`${g.name} doesn't line up. Look closely at where the spikes sit.`);
    }
  };
  return hmH(
    "div",
    null,
    hmH(
      "svg",
      {
        viewBox: "0 0 400 120",
        style: {
          width: "100%",
          background: "#030508",
          borderRadius: 8,
          border: `1px solid ${HM_C.line}`,
        },
      },
      [50, 100, 150, 200, 250, 300, 350].map((x) =>
        hmH("line", { key: x, x1: x, x2: x, y1: 0, y2: 120, stroke: "#111827" }),
      ),
      hmH("path", {
        d: hmCurve(targetPeaks, 400, 120, 1),
        fill: "none",
        stroke: HM_C.red,
        strokeWidth: 2.5,
      }),
      hmH("path", {
        d: hmCurve(g.peaks),
        fill: "none",
        stroke: won ? HM_C.green : HM_C.greenT,
        strokeWidth: 1.8,
        strokeDasharray: won ? "" : "5 4",
        style: { transition: "all .3s" },
      }),
      hmH("text", { x: 8, y: 14, fill: HM_C.red, fontSize: 10, fontFamily: HM_MONO }, sampleLabel),
      hmH(
        "text",
        { x: 8, y: 27, fill: HM_C.greenT, fontSize: 10, fontFamily: HM_MONO },
        "REFERENCE · " + g.name.toUpperCase(),
      ),
    ),
    hmH(
      "div",
      { style: { display: "flex", gap: 8, alignItems: "center", marginTop: 12 } },
      hmH(
        "button",
        {
          onClick: () => {
            setI((i + refs.length - 1) % refs.length);
            sfx("tick");
          },
          style: hmBtn(),
        },
        "◀",
      ),
      hmH(
        "div",
        {
          style: {
            flex: 1,
            textAlign: "center",
            fontFamily: HM_MONO,
            color: HM_C.greenT,
            fontSize: 13,
          },
        },
        g.name,
      ),
      hmH(
        "button",
        {
          onClick: () => {
            setI((i + 1) % refs.length);
            sfx("tick");
          },
          style: hmBtn(),
        },
        "▶",
      ),
      hmH("button", { onClick: lock, style: hmBtn(true) }, "LOCK MATCH"),
    ),
    hmH(HmMsg, { won }, msg),
  );
}

// ---------- 2. EMF Sweep (Case 01 salt circle) & Parameterized Field Probe Grid ----------
function HmEmf({ sfx, onWin }) {
  const ref = hmUR(null);
  const [p, setP] = hmUS({ x: 60, y: 210 });
  const [hold, setHold] = hmUS(0);
  const [ring, setRing] = hmUS(() => new Set());
  const [won, setWon] = hmUS(false);
  const chair = { x: 250, y: 120 },
    center = { x: 200, y: 130 };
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
    if (!won && hold >= 9 && need) {
      setWon(true);
      sfx("scanDone");
      setTimeout(() => onWin(true), 900);
    }
  }, [hold, need, won]);
  const move = (e) => {
    if (!ref.current || won) return;
    const q = hmPt(e, ref.current);
    setP({ x: q.x, y: q.y });
    const rd = Math.hypot(q.x - center.x, q.y - center.y);
    if (Math.abs(rd - 95) < 16) {
      const seg = Math.floor(
        ((Math.atan2(q.y - center.y, q.x - center.x) + Math.PI) / (2 * Math.PI)) * 8,
      );
      if (!ring.has(seg)) {
        const n = new Set(ring);
        n.add(seg);
        setRing(n);
        sfx("tick");
      }
    }
    if (Math.random() < lvl / 900) sfx("static", 0.15);
  };
  return hmH(
    "div",
    null,
    hmH(
      "svg",
      {
        ref,
        viewBox: "0 0 400 260",
        onPointerMove: move,
        onPointerDown: move,
        style: {
          width: "100%",
          touchAction: "none",
          background: "#05070B",
          borderRadius: 8,
          border: `1px solid ${HM_C.line}`,
          cursor: "crosshair",
        },
      },
      hmH("rect", { x: 10, y: 10, width: 380, height: 240, fill: "none", stroke: "#1f2937" }),
      hmH("rect", { x: 20, y: 18, width: 70, height: 28, fill: "#111827", stroke: "#374151" }),
      hmH("text", { x: 28, y: 36, fill: HM_C.dim, fontSize: 9, fontFamily: HM_MONO }, "FIREPLACE"),
      Array.from({ length: 8 }, (_, s) => {
        const a0 = (s / 8) * 2 * Math.PI - Math.PI,
          a1 = ((s + 1) / 8) * 2 * Math.PI - Math.PI;
        const pt = (a) => `${center.x + 95 * Math.cos(a)} ${center.y + 95 * Math.sin(a)}`;
        return hmH("path", {
          key: s,
          d: `M${pt(a0)} A95 95 0 0 1 ${pt(a1)}`,
          fill: "none",
          stroke: ring.has(s) ? HM_C.greenT : "#E5E7EB",
          strokeWidth: ring.has(s) ? 5 : 3,
          strokeDasharray: "2 3",
          opacity: ring.has(s) ? 1 : 0.55,
        });
      }),
      hmH("rect", { x: 135, y: 110, width: 36, height: 36, rx: 4, fill: "#3f2a1d", stroke: "#78350f" }),
      hmH("text", { x: 133, y: 160, fill: HM_C.dim, fontSize: 9, fontFamily: HM_MONO }, "VANE"),
      hmH("rect", {
        x: chair.x - 18,
        y: chair.y - 18,
        width: 36,
        height: 36,
        rx: 4,
        fill: "#1f2937",
        stroke: lvl > 88 ? HM_C.violet : "#4b5563",
      }),
      hmH("text", { x: chair.x - 26, y: chair.y + 32, fill: HM_C.dim, fontSize: 9, fontFamily: HM_MONO }, "EMPTY CHAIR"),
      lvl > 70 &&
        hmH("circle", {
          cx: chair.x,
          cy: chair.y,
          r: 20 + (lvl - 70),
          fill: "none",
          stroke: HM_C.violet,
          opacity: (lvl - 70) / 40,
        }),
      hmH(
        "g",
        { transform: `translate(${p.x} ${p.y})` },
        hmH("circle", { r: 10, fill: "none", stroke: HM_C.green, strokeWidth: 2 }),
        hmH("line", { x1: -14, x2: 14, y1: 0, y2: 0, stroke: HM_C.green }),
        hmH("line", { y1: -14, y2: 14, x1: 0, x2: 0, stroke: HM_C.green }),
      ),
    ),
    hmH(
      "div",
      { style: { display: "flex", gap: 10, alignItems: "center", marginTop: 10, fontFamily: HM_MONO, fontSize: 12 } },
      hmH("span", { style: { color: HM_C.dim } }, "EMF"),
      hmH(
        "div",
        { style: { flex: 1, height: 10, background: HM_C.line, borderRadius: 5, overflow: "hidden" } },
        hmH("div", {
          style: {
            width: lvl + "%",
            height: "100%",
            background: lvl > 88 ? HM_C.violet : HM_C.green,
            transition: "width .1s",
          },
        }),
      ),
      hmH("span", { style: { color: HM_C.greenT, width: 74, textAlign: "right" } }, `RING ${ring.size}/8`),
    ),
    hmH(
      HmMsg,
      { won },
      won
        ? "Energy pulses around the EMPTY chair. The salt ring has no gap anywhere."
        : need
          ? "Ring checked: no gaps. Now find the strongest reading and hold the probe there."
          : "Drag the probe along the salt ring to check it for gaps. Then hunt for the strongest reading.",
    ),
  );
}

function HmProbeGrid({
  sfx,
  onWin,
  roomShapes,
  targets,
  meterLabel = "SIGNAL",
  prompt = "Sweep the probe across the layout. Tap each spike to lock it.",
  doneMsg = "All hidden traces located.",
}) {
  const ref = hmUR(null);
  const [p, setP] = hmUS({ x: 40, y: 220 });
  const [got, setGot] = hmUS(() => new Set());
  const [note, setNote] = hmUS(prompt);
  const [won, setWon] = hmUS(false);
  let best = 0;
  targets.forEach((t, i) => {
    if (got.has(i)) return;
    const d = Math.hypot(p.x - t.x, p.y - t.y);
    best = Math.max(best, Math.max(0, 100 - d * 0.8));
  });
  const scanAt = (e, click) => {
    if (!ref.current || won) return;
    const q = hmPt(e, ref.current);
    setP(q);
    if (!click && Math.random() < best / 850) sfx("static", 0.1);
    if (click) {
      const idx = targets.findIndex((t, i) => !got.has(i) && Math.hypot(q.x - t.x, q.y - t.y) <= (t.r || 24));
      if (idx < 0) {
        sfx("tick");
        return;
      }
      const n = new Set(got);
      n.add(idx);
      setGot(n);
      setNote(targets[idx].note);
      sfx("chime");
      if (n.size === targets.length) {
        setWon(true);
        sfx("scanDone");
        setTimeout(() => onWin(true), 1200);
      }
    }
  };
  return hmH(
    "div",
    null,
    hmH(
      "svg",
      {
        ref,
        viewBox: "0 0 400 260",
        onPointerMove: (e) => scanAt(e, false),
        onPointerDown: (e) => scanAt(e, true),
        style: {
          width: "100%",
          touchAction: "none",
          background: "#05070B",
          borderRadius: 8,
          border: `1px solid ${HM_C.line}`,
          cursor: "crosshair",
        },
      },
      roomShapes,
      targets.map((t, i) => {
        const locked = got.has(i);
        const near = Math.hypot(p.x - t.x, p.y - t.y) < 55;
        return hmH(
          "g",
          { key: i },
          (locked || near) &&
            hmH("circle", {
              cx: t.x,
              cy: t.y,
              r: locked ? t.r || 20 : 12,
              fill: locked ? "rgba(16,185,129,.12)" : "rgba(168,85,247,.12)",
              stroke: locked ? HM_C.greenT : HM_C.violet,
              strokeWidth: locked ? 2 : 1.3,
              strokeDasharray: locked ? "" : "3 3",
            }),
          locked &&
            hmH(
              "text",
              {
                x: Math.min(315, Math.max(12, t.x - 18)),
                y: t.y + (t.y > 220 ? -24 : 28),
                fill: HM_C.greenT,
                fontSize: 9.5,
                fontFamily: HM_MONO,
              },
              t.tag,
            ),
        );
      }),
      hmH(
        "g",
        { transform: `translate(${p.x} ${p.y})`, pointerEvents: "none" },
        hmH("circle", { r: 10, fill: "none", stroke: best > 78 ? HM_C.amber : HM_C.green, strokeWidth: 2 }),
        hmH("line", { x1: -14, x2: 14, y1: 0, y2: 0, stroke: HM_C.green }),
        hmH("line", { y1: -14, y2: 14, x1: 0, x2: 0, stroke: HM_C.green }),
      ),
    ),
    hmH(
      "div",
      { style: { display: "flex", gap: 10, alignItems: "center", marginTop: 10, fontFamily: HM_MONO, fontSize: 11 } },
      hmH("span", { style: { color: HM_C.dim } }, meterLabel),
      hmH(
        "div",
        { style: { flex: 1, height: 8, background: HM_C.line, borderRadius: 4, overflow: "hidden" } },
        hmH("div", {
          style: {
            width: Math.round(best) + "%",
            height: "100%",
            background: best > 78 ? HM_C.amber : HM_C.green,
            transition: "width .1s",
          },
        }),
      ),
      hmH("span", { style: { color: HM_C.greenT } }, `LOCKED ${got.size}/${targets.length}`),
    ),
    hmH(HmMsg, { won }, won ? doneMsg : note),
  );
}

// ---------- 3. Tape Scrubbing (Case 01 + Case 02 EVP / Radio) ----------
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
function HmTape({
  sfx,
  onWin,
  clips = HM_TAPE,
  prompt = "Tap the spikes on the tape to listen. Find every sound a PERSON made.",
  counterLabel = "PEOPLE FOUND",
  doneMsg = "All five found. Someone was in the chimney at 01:31 and again at 04:41.",
}) {
  const [found, setFound] = hmUS(() => new Set());
  const [cap, setCap] = hmUS(prompt);
  const [won, setWon] = hmUS(false);
  const keys = clips.filter((x) => x.key).length;
  const nf = clips.filter((x, i) => x.key && found.has(i)).length;
  const hit = (i) => {
    if (won) return;
    const s = clips[i];
    setCap(s.cap);
    sfx(s.k === 2 ? "whisper" : s.k === 1 ? "evp" : "tick", 0.5);
    const n = new Set(found);
    n.add(i);
    setFound(n);
    const c = clips.filter((x, j) => x.key && n.has(j)).length;
    if (c === keys) {
      setWon(true);
      setTimeout(() => onWin(n.size <= keys + 2), 1200);
    }
  };
  return hmH(
    "div",
    null,
    hmH(
      "svg",
      {
        viewBox: "0 0 400 120",
        style: {
          width: "100%",
          background: "#030508",
          borderRadius: 8,
          border: `1px solid ${HM_C.line}`,
        },
      },
      hmH("line", { x1: 0, x2: 400, y1: 60, y2: 60, stroke: "#1f2937" }),
      Array.from({ length: 100 }, (_, j) =>
        hmH("line", {
          key: "n" + j,
          x1: j * 4 + 2,
          x2: j * 4 + 2,
          y1: 60 - 3 - ((j * 7) % 5),
          y2: 60 + 3 + ((j * 3) % 5),
          stroke: "#334155",
        }),
      ),
      clips.map((s, i) => {
        const x = s.t * 400,
          h = s.k === 2 ? 22 : 18 + (i % 3) * 6;
        const on = found.has(i);
        const col = !on ? HM_C.greenT : s.k === 2 ? HM_C.violet : s.key ? HM_C.amber : HM_C.dim;
        return hmH(
          "g",
          { key: i, onClick: () => hit(i), style: { cursor: "pointer" } },
          hmH("rect", { x: x - 12, y: 10, width: 24, height: 100, fill: "transparent" }),
          [-6, -3, 0, 3, 6].map((o, m) =>
            hmH("line", {
              key: m,
              x1: x + o,
              x2: x + o,
              y1: 60 - h * (1 - Math.abs(o) / 9),
              y2: 60 + h * (1 - Math.abs(o) / 9),
              stroke: col,
              strokeWidth: 2,
            }),
          ),
        );
      }),
    ),
    hmH(
      "div",
      { style: { marginTop: 8, fontFamily: HM_MONO, fontSize: 11, color: HM_C.dim } },
      `${counterLabel} ${nf}/${keys}`,
    ),
    hmH(HmMsg, { won }, won ? doneMsg : cap),
  );
}

// ---------- 4. Scratch Reveal (Graphite Lift / Redaction / Dust Brush) ----------
function HmScratch({
  sfx,
  onWin,
  under,
  label = "PAGE LIFTED",
  color = "#d6cfbf",
  prompt = "Hold and drag to rub graphite across the surface. The hidden text will show through.",
  doneMsg = "The hidden writing is clear now.",
}) {
  const cv = hmUR(null);
  const [pct, setPct] = hmUS(0);
  const [won, setWon] = hmUS(false);
  const down = hmUR(false);
  const lastPt = hmUR(null);
  const strokeDist = hmUR(0);
  const lastSfx = hmUR(0);
  hmUE(() => {
    const c = cv.current,
      x = c.getContext("2d");
    c.width = 400;
    c.height = 260;
    x.fillStyle = color;
    x.fillRect(0, 0, 400, 260);
    for (let i = 0; i < 900; i++) {
      x.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`;
      x.fillRect(Math.random() * 400, Math.random() * 260, 2, 2);
    }
    for (let y = 30; y < 260; y += 22) {
      x.strokeStyle = "rgba(80,110,160,.22)";
      x.beginPath();
      x.moveTo(0, y);
      x.lineTo(400, y);
      x.stroke();
    }
  }, []);
  const rub = (e) => {
    if (!down.current || won) return;
    const c = cv.current,
      q = hmPt(e, c),
      x = c.getContext("2d");
    const step = lastPt.current ? Math.hypot(q.x - lastPt.current.x, q.y - lastPt.current.y) : 14;
    lastPt.current = q;
    strokeDist.current += step;
    x.globalCompositeOperation = "destination-out";
    x.fillStyle = "#000";
    x.beginPath();
    x.arc(q.x, q.y, 22, 0, Math.PI * 2);
    x.fill();
    const now = Date.now();
    if (strokeDist.current >= 14 && now - lastSfx.current >= 55) {
      const speed = Math.min(1, 0.45 + strokeDist.current / 55);
      strokeDist.current = 0;
      lastSfx.current = now;
      sfx("brush", speed);
    }
    if (Math.random() < 0.28) {
      const data = x.getImageData(0, 0, 400, 260).data;
      let clear = 0;
      for (let i = 3; i < data.length; i += 64) if (data[i] < 40) clear++;
      const p = clear / (data.length / 64);
      setPct(p);
      if (p > 0.52) {
        setWon(true);
        sfx("scanDone");
        c.style.transition = "opacity .8s";
        c.style.opacity = 0;
        setTimeout(() => onWin(true), 1200);
      }
    }
  };
  return hmH(
    "div",
    null,
    hmH(
      "div",
      {
        style: {
          position: "relative",
          borderRadius: 8,
          overflow: "hidden",
          border: `1px solid ${HM_C.line}`,
          aspectRatio: "400/260",
        },
      },
      hmH("div", { style: { position: "absolute", inset: 0 } }, under),
      hmH("canvas", {
        ref: cv,
        onPointerDown: (e) => {
          down.current = true;
          lastPt.current = null;
          strokeDist.current = 18;
          rub(e);
        },
        onPointerUp: () => {
          down.current = false;
          lastPt.current = null;
          strokeDist.current = 0;
        },
        onPointerLeave: () => {
          down.current = false;
          lastPt.current = null;
          strokeDist.current = 0;
        },
        onPointerMove: rub,
        style: {
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          touchAction: "none",
          cursor: "grab",
        },
      }),
    ),
    hmH(
      "div",
      { style: { marginTop: 8, fontFamily: HM_MONO, fontSize: 11, color: HM_C.dim } },
      `${label} ${Math.min(100, Math.round(pct * 190))}%`,
    ),
    hmH(HmMsg, { won }, won ? doneMsg : prompt),
  );
}
const HmJournalUnder = () =>
  hmH(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        background: "#2b2b2b",
        padding: "6% 7%",
        boxSizing: "border-box",
        color: "#f5f5f4",
        fontFamily: "'Segoe Script','Bradley Hand',cursive",
        fontSize: "clamp(11px,3.1vw,16px)",
        lineHeight: 1.55,
      },
    },
    hmH("div", null, "Dec 21."),
    hmH("div", null, "Lionel's famous ghost tapes are ", hmH("b", { style: { color: "#fca5a5" } }, "FAKE"), "."),
    hmH("div", null, "I told him after dinner. He begged me. No."),
    hmH("div", null, "And not just the tapes: all ", hmH("b", { style: { color: "#fca5a5" } }, "seven of us"), " at the millpond."),
    hmH("div", null, "I tell the Society at ", hmH("b", { style: { color: "#fca5a5" } }, "noon"), "."),
  );

// ---------- 5. UV Torch Inspection ----------
function HmUV({
  sfx,
  onWin,
  base,
  glow,
  targets,
  done,
  prompt = "Drag the UV torch over the exhibit. Tap anything that glows.",
}) {
  const ref = hmUR(null);
  const [p, setP] = hmUS({ x: -100, y: -100 });
  const [got, setGot] = hmUS(() => new Set());
  const [won, setWon] = hmUS(false);
  const [note, setNote] = hmUS(prompt);
  const move = (e) => {
    if (ref.current) {
      const q = hmPt(e, ref.current);
      setP(q);
    }
  };
  const tap = (e) => {
    move(e);
    if (won || !ref.current) return;
    const q = hmPt(e, ref.current);
    const i = targets.findIndex((t) => Math.hypot(q.x - t.x, q.y - t.y) < t.r);
    if (i < 0) {
      sfx("tick");
      return;
    }
    if (got.has(i)) return;
    const n = new Set(got);
    n.add(i);
    setGot(n);
    setNote(targets[i].note);
    sfx("chime");
    if (n.size === targets.length) {
      setWon(true);
      setTimeout(() => onWin(true), 1300);
    }
  };
  const mask = `radial-gradient(circle 72px at ${(p.x / 400) * 100}% ${(p.y / 260) * 100}%, #000 55%, transparent 100%)`;
  return hmH(
    "div",
    null,
    hmH(
      "div",
      {
        ref,
        onPointerMove: move,
        onPointerDown: tap,
        style: {
          position: "relative",
          aspectRatio: "400/260",
          borderRadius: 8,
          overflow: "hidden",
          border: `1px solid ${HM_C.line}`,
          touchAction: "none",
          cursor: "none",
          background: "#020306",
        },
      },
      hmH("svg", { viewBox: "0 0 400 260", style: { position: "absolute", inset: 0, width: "100%", height: "100%", filter: "brightness(.55)" } }, base),
      hmH(
        "svg",
        {
          viewBox: "0 0 400 260",
          style: {
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            WebkitMaskImage: mask,
            maskImage: mask,
            mixBlendMode: "screen",
          },
        },
        hmH("rect", { width: 400, height: 260, fill: "rgba(120,40,255,.18)" }),
        glow,
      ),
      hmH(
        "svg",
        { viewBox: "0 0 400 260", style: { position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" } },
        targets.map(
          (t, i) =>
            got.has(i) &&
            hmH(
              "g",
              { key: i },
              hmH("circle", { cx: t.x, cy: t.y, r: t.r, fill: "none", stroke: HM_C.greenT, strokeWidth: 2, strokeDasharray: "4 3" }),
              hmH("text", { x: Math.min(310, t.x + t.r + 4), y: t.y + 4, fill: HM_C.greenT, fontSize: 10, fontFamily: HM_MONO }, t.tag),
            ),
        ),
        hmH("circle", { cx: p.x, cy: p.y, r: 9, fill: "none", stroke: HM_C.violetT, strokeWidth: 1.5 }),
      ),
    ),
    hmH("div", { style: { marginTop: 8, fontFamily: HM_MONO, fontSize: 11, color: HM_C.dim } }, `FOUND ${got.size}/${targets.length}`),
    hmH(HmMsg, { won }, won ? done : note),
  );
}
const hmHand = (x, y, s = 1) =>
  hmH(
    "g",
    { transform: `translate(${x} ${y}) scale(${s})` },
    hmH("ellipse", { cx: 0, cy: 10, rx: 16, ry: 19 }),
    [
      [-14, -14, -20],
      [-6, -22, -6],
      [3, -24, 4],
      [11, -20, 14],
      [19, -2, 38],
    ].map(([dx, dy, rot], i) =>
      hmH("rect", { key: i, x: dx - 3.5, y: dy - 12, width: 7, height: 24, rx: 3.5, transform: `rotate(${rot} ${dx} ${dy})` }),
    ),
  );
const HM_MIRROR_BASE = hmH(
  hmF,
  null,
  hmH("rect", { x: 120, y: 12, width: 160, height: 236, rx: 70, fill: "#3b2f1a", stroke: "#a16207", strokeWidth: 6 }),
  hmH("rect", { x: 132, y: 24, width: 136, height: 212, rx: 62, fill: "#1e293b" }),
  [
    [200, 120, 140, 60],
    [200, 120, 260, 80],
    [200, 120, 150, 200],
    [200, 120, 250, 190],
    [200, 120, 205, 30],
    [200, 120, 200, 228],
  ].map(([a, b, c, d], i) => hmH("line", { key: i, x1: a, y1: b, x2: c, y2: d, stroke: "#94a3b8", strokeWidth: 1.2 })),
);
const HM_MIRROR_GLOW = hmH(
  hmF,
  null,
  hmH("g", { fill: "#a3e635", opacity: 0.9 }, hmHand(165, 165, 1)),
  hmH(
    "g",
    { fill: "#fb7185" },
    [
      [204, 118, 4],
      [210, 124, 3],
      [198, 127, 2.5],
      [214, 112, 2],
      [207, 131, 2],
    ].map(([x, y, r], i) => hmH("circle", { key: i, cx: x, cy: y, r })),
  ),
);
const HM_CLOSET_BASE = hmH(
  hmF,
  null,
  hmH("rect", { x: 110, y: 10, width: 180, height: 240, fill: "#2a1d14", stroke: "#57361f", strokeWidth: 4 }),
  hmH("line", { x1: 200, y1: 10, x2: 200, y2: 250, stroke: "#1a110b", strokeWidth: 3 }),
  hmH("circle", { cx: 200, cy: 130, r: 14, fill: "#7f1d1d", stroke: "#450a0a", strokeWidth: 3 }),
  hmH("text", { x: 188, y: 134, fill: "#fecaca", fontSize: 9, fontFamily: HM_MONO }, "1887"),
);
const HM_CLOSET_GLOW = hmH(
  hmF,
  null,
  hmH("path", { d: "M188 120 Q200 112 212 120 Q218 132 210 142 Q200 148 190 142 Q182 132 188 120", fill: "none", stroke: "#fde047", strokeWidth: 3 }),
  hmH("g", { fill: "#a3e635", opacity: 0.85 }, hmHand(150, 205, 0.8), hmHand(255, 60, 0.75)),
  hmH("path", { d: "M262 214 C 280 160, 240 120, 268 30", fill: "none", stroke: "#e0f2fe", strokeWidth: 1.5 }),
);

// ---------- 6. Fuse / Switch / Terminal Box Probing ----------
const HM_FUSES = Array.from({ length: 16 }, (_, i) => ({
  n: i + 1,
  label: [
    "HALL", "KITCHEN", "LIBRARY", "PANTRY", "EAST GUEST", "WEST GUEST", "LANDING", "SPARE",
    "CELLAR", "SCULLERY", "LAUNDRY", "BOILER", "GARDEN", "STUDY GAS ALARM", "STUDY LIGHTS", "ATTIC",
  ][i],
  off: i === 13,
  spare: i === 7,
}));
function HmFuse({
  sfx,
  onWin,
  fuses = HM_FUSES,
  cols = 8,
  prompt = "Probe the switches. Find the circuit that is dead or tampered with.",
  hitLog = "SWITCH 14 · STUDY GAS ALARM · OFF\nLOG: switched OFF by hand at 01:24\nThe box door has been wiped clean of prints.",
}) {
  const [probed, setProbed] = hmUS(() => new Set());
  const [log, setLog] = hmUS(prompt);
  const [won, setWon] = hmUS(false);
  const probe = (i) => {
    if (won) return;
    const f = fuses[i];
    const n = new Set(probed);
    n.add(i);
    setProbed(n);
    if (f.off) {
      sfx("scanDone");
      setWon(true);
      setLog(f.hitLog || hitLog);
      setTimeout(() => onWin(n.size <= Math.max(4, Math.ceil(fuses.length * 0.4))), 1400);
    } else {
      sfx(f.spare ? "tick" : "static", 0.12);
      setLog(`Switch ${f.n} · ${f.label} · ${f.spare ? "no load (unused)" : f.okNote || "LIVE 230V"}`);
    }
  };
  return hmH(
    "div",
    null,
    hmH(
      "div",
      {
        style: {
          display: "grid",
          gridTemplateColumns: `repeat(${cols},1fr)`,
          gap: 6,
          background: "#0b0d12",
          padding: 10,
          borderRadius: 8,
          border: `1px solid ${HM_C.line}`,
        },
      },
      fuses.map((f, i) => {
        const on = probed.has(i);
        return hmH(
          "button",
          {
            key: i,
            onClick: () => probe(i),
            style: {
              aspectRatio: "1/1.7",
              borderRadius: 4,
              border: `1px solid ${on ? (f.off ? HM_C.red : HM_C.green) : "#374151"}`,
              background: "#111827",
              position: "relative",
              cursor: "pointer",
              padding: 0,
            },
          },
          hmH("div", {
            style: {
              position: "absolute",
              left: "25%",
              right: "25%",
              top: f.off ? "58%" : "12%",
              height: "30%",
              background: f.off ? "#7f1d1d" : "#9ca3af",
              borderRadius: 2,
            },
          }),
          hmH(
            "div",
            { style: { position: "absolute", bottom: 2, left: 0, right: 0, fontSize: 8, color: HM_C.dim, fontFamily: HM_MONO } },
            f.n,
          ),
        );
      }),
    ),
    hmH(HmMsg, { won }, log),
  );
}

// ---------- 7. Print / Ridge / Ink Comparison ----------
function hmPrint(kind, scar, seed) {
  const els = [];
  if (kind === "whorl")
    for (let r = 5; r < 44; r += 3.6)
      els.push(
        hmH("ellipse", {
          key: r,
          cx: 50,
          cy: 55,
          rx: r * 0.82,
          ry: r,
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 1.6,
          strokeDasharray: `${18 + ((r * seed) % 9)} 2.5`,
        }),
      );
  if (kind === "loop")
    for (let k = 0; k < 11; k++) {
      const w = 6 + k * 3.6;
      els.push(
        hmH("path", {
          key: k,
          d: `M${42 - w} 100 L${42 - w} ${52 - k * 0.6} A${w} ${w} 0 0 1 ${42 + w} ${52 - k * 0.6} L${42 + w} ${70 + k * 2}`,
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 1.6,
          strokeDasharray: `${22 + ((k * seed) % 7)} 2`,
        }),
      );
    }
  if (kind === "arch")
    for (let k = 0; k < 12; k++)
      els.push(
        hmH("path", {
          key: k,
          d: `M6 ${92 - k * 6.5} Q50 ${70 - k * 7.5} 94 ${92 - k * 6.5}`,
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 1.6,
          strokeDasharray: `${26 + ((k * seed) % 8)} 2`,
        }),
      );
  if (scar) els.push(hmH("line", { key: "s", x1: 22, y1: 28, x2: 74, y2: 80, stroke: "#0b0f17", strokeWidth: 4 }));
  return hmH(
    "svg",
    { viewBox: "0 0 100 110", style: { width: "100%", display: "block" } },
    hmH("defs", null, hmH("clipPath", { id: "hmTip" + seed }, hmH("ellipse", { cx: 50, cy: 55, rx: 42, ry: 52 }))),
    hmH("g", { clipPath: `url(#hmTip${seed})` }, els),
  );
}
const HM_PRINTS = [
  { id: "marsh", name: "Cordelia Marsh", kind: "loop", scar: false },
  { id: "julian", name: "Julian Vane", kind: "whorl", scar: false },
  { id: "crane", name: "Dr. Lionel Crane", kind: "whorl", scar: true },
  { id: "pell", name: "Agnes Pell", kind: "arch", scar: false },
];
function HmPrints({
  sfx,
  onWin,
  sampleLabel = "LADDER · STEP 3",
  sampleKind = "whorl",
  sampleScar = true,
  cards = HM_PRINTS,
  targetId = "crane",
  prompt = "A sooty thumbprint from the third step of the attic ladder. Compare the pattern AND any marks. Who left it?",
  winMsg = "MATCH: Dr. Lionel Crane. Same whorl, same old scar across the ridges. The pillowcase in the bundle is stitched EAST GUEST: his room.",
  closeMsg = "Close: same ridge pattern. Check again for the exact mark or detail.",
  wrongMsg = "Wrong pattern family. Look at the shape of the ridges.",
}) {
  const [wrong, setWrong] = hmUS(0);
  const [pick, setPick] = hmUS(null);
  const [msg, setMsg] = hmUS(prompt);
  const [won, setWon] = hmUS(false);
  const choose = (p) => {
    if (won) return;
    setPick(p.id);
    if (p.id === targetId) {
      setWon(true);
      sfx("scanDone");
      setMsg(winMsg);
      setTimeout(() => onWin(wrong === 0), 1400);
    } else {
      setWrong(wrong + 1);
      sfx("fail");
      setMsg(p.kind === sampleKind ? closeMsg : wrongMsg);
    }
  };
  return hmH(
    "div",
    null,
    hmH(
      "div",
      { style: { display: "grid", gridTemplateColumns: "1.1fr 2fr", gap: 10, alignItems: "start" } },
      hmH(
        "div",
        { style: { background: "#d6d3d1", borderRadius: 8, padding: 8, color: "#111", textAlign: "center" } },
        hmH("div", { style: { filter: "blur(.4px)", opacity: 0.88 } }, hmPrint(sampleKind, sampleScar, 3)),
        hmH("div", { style: { fontFamily: HM_MONO, fontSize: 10, marginTop: 4 } }, sampleLabel),
      ),
      hmH(
        "div",
        { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 } },
        cards.map((p, i) =>
          hmH(
            "button",
            {
              key: p.id,
              onClick: () => choose(p),
              style: {
                background: "#e7e5e4",
                borderRadius: 8,
                padding: 6,
                border: `2px solid ${pick === p.id ? (won ? HM_C.green : HM_C.red) : "transparent"}`,
                color: "#111",
                cursor: "pointer",
                textAlign: "center",
              },
            },
            hmPrint(p.kind, p.scar, 5 + i * 2),
            hmH("div", { style: { fontFamily: HM_MONO, fontSize: 9, marginTop: 3 } }, p.name.toUpperCase()),
          ),
        ),
      ),
    ),
    hmH(HmMsg, { won }, msg),
  );
}

// ---------- 8. Forensic Log / Phone / Ledger Auditor ----------
function HmLogAudit({
  sfx,
  onWin,
  title = "SECURITY LOG",
  rows = [],
  prompt = "Tap every suspicious line in the log to flag it.",
  doneMsg = "Timeline anomalies flagged.",
}) {
  const [picked, setPicked] = hmUS(() => new Set());
  const [wrong, setWrong] = hmUS(0);
  const [msg, setMsg] = hmUS(prompt);
  const [won, setWon] = hmUS(false);
  const keyTotal = rows.filter((r) => r.key).length;
  const keyDone = rows.filter((r, i) => r.key && picked.has(i)).length;
  const tap = (i) => {
    if (won || picked.has(i)) return;
    const r = rows[i];
    const n = new Set(picked);
    n.add(i);
    setPicked(n);
    if (r.key) {
      sfx("chime");
      setMsg(r.note);
      const count = rows.filter((row, idx) => row.key && n.has(idx)).length;
      if (count === keyTotal) {
        setWon(true);
        sfx("scanDone");
        setTimeout(() => onWin(wrong <= 1), 1100);
      }
    } else {
      setWrong(wrong + 1);
      sfx("tick");
      setMsg(r.note || "Routine entry. Nothing out of place.");
    }
  };
  return hmH(
    "div",
    null,
    hmH(
      "div",
      {
        style: {
          background: "#05070B",
          border: `1px solid ${HM_C.line}`,
          borderRadius: 8,
          padding: 10,
          fontFamily: HM_MONO,
        },
      },
      hmH(
        "div",
        {
          style: {
            display: "flex",
            justifyContent: "space-between",
            fontSize: 10,
            color: HM_C.dim,
            marginBottom: 8,
            letterSpacing: ".12em",
          },
        },
        hmH("span", null, title),
        hmH("span", { style: { color: HM_C.greenT } }, `FLAGGED ${keyDone}/${keyTotal}`),
      ),
      rows.map((r, i) => {
        const on = picked.has(i);
        const bg = !on ? "#0f141d" : r.key ? "rgba(16,185,129,.12)" : "#0b0f17";
        const br = !on ? "#334155" : r.key ? HM_C.green : "#1f2937";
        const col = !on ? HM_C.text : r.key ? HM_C.greenT : HM_C.dim;
        return hmH(
          "button",
          {
            key: i,
            onClick: () => tap(i),
            style: {
              display: "flex",
              gap: 8,
              alignItems: "center",
              width: "100%",
              textAlign: "left",
              marginBottom: 5,
              padding: "8px 10px",
              borderRadius: 6,
              border: `1px solid ${br}`,
              background: bg,
              color: col,
              fontSize: 11.5,
              cursor: on ? "default" : "pointer",
            },
          },
          hmH("span", { style: { color: r.key && on ? HM_C.amber : HM_C.dim, minWidth: 46 } }, r.time),
          hmH("span", { style: { flex: 1 } }, r.text),
          on && hmH("span", { style: { fontSize: 10 } }, r.key ? "FLAG" : "OK"),
        );
      }),
    ),
    hmH(HmMsg, { won }, won ? doneMsg : msg),
  );
}

// ---------- shared UI helpers ----------
function hmBtn(primary) {
  return {
    fontFamily: HM_MONO,
    fontSize: 12,
    letterSpacing: ".08em",
    padding: "8px 12px",
    borderRadius: 8,
    cursor: "pointer",
    border: `1px solid ${primary ? HM_C.green : "#334155"}`,
    background: primary ? "rgba(16,185,129,.12)" : "#0f141d",
    color: primary ? HM_C.greenT : HM_C.text,
  };
}
function HmMsg({ won, children }) {
  return hmH(
    "div",
    {
      style: {
        marginTop: 10,
        minHeight: 40,
        whiteSpace: "pre-line",
        fontFamily: HM_MONO,
        fontSize: 12.5,
        lineHeight: 1.5,
        color: won ? HM_C.greenT : HM_C.text,
      },
    },
    children,
  );
}

const HM_LAB = {
  // ======================== CASE 01 (8 CLUES) ========================
  hearth: {
    kicker: "TOX LAB",
    task: "Match the gas in Vane's blood.",
    game: HmSpectro,
    finds: [
      "Vane's blood holds deadly carbon monoxide. So does the canary's.",
      "Fresh soot lies ON TOP of the cold ash.",
    ],
    q: "Fresh soot sits on top of the cold ash. What does that tell you?",
    opts: [
      "The fire was still burning at dawn",
      "Something was pulled up the chimney after the fire died",
      "The canary knocked soot down",
    ],
    ans: 1,
    why: "Soot falls when something moves inside the flue. It landed after the fire went out, so the chimney was blocked, then cleared from above.",
  },
  circle: {
    kicker: "FIELD SCAN",
    task: "Check the salt ring, then find the source of the cold.",
    game: HmEmf,
    finds: [
      "Strange energy hangs around the EMPTY chair.",
      "The salt ring is whole. Nothing crossed it.",
    ],
    q: "Nothing crossed the salt. What does that rule out?",
    opts: ["Anyone touching Vane with their hands", "Poison", "Something in the air of the room"],
    ans: 0,
    why: "Whatever killed him did not need to step into the circle. Look at the air, not at hands.",
  },
  recorder: {
    kicker: "SOUND LAB",
    task: "Find every sound a person made on Vane's tape.",
    game: HmTape,
    finds: [
      "Chimney scraping at 01:31 and again at 04:41.",
      "Julian knocked at 01:35. Vane was confused by 02:14.",
      'At 02:26 a voice nobody made: "Look up."',
    ],
    q: "Scraping in the chimney at 01:31 and 04:41. What happened?",
    opts: [
      "Rats were nesting all night",
      "The wind moved the flue cap",
      "Someone blocked the chimney, then came back to clear it",
    ],
    ans: 2,
    why: "Two scrapes, three hours apart, match the soot on the ash: blocked at 01:31, cleared at 04:41.",
  },
  journal: {
    kicker: "DOCUMENT LAB",
    task: "Lift the writing pressed into the page below.",
    game: (p) => hmH(HmScratch, { ...p, label: "PAGE LIFTED", under: hmH(HmJournalUnder) }),
    finds: [
      "Crane's famous ghost tapes are fake.",
      "Vane planned to expose them, and all seven at the millpond, at noon.",
    ],
    q: "Who loses the most if Vane speaks at noon?",
    opts: ["Crane, whose tapes are fake", "Julian, who wants the house", "Agnes, who loses her job"],
    ans: 0,
    why: "The noon confession would end Crane's career and drag up the millpond. That's a motive with a deadline.",
  },
  mirror: {
    kicker: "UV LAB",
    task: "Sweep the cracked mirror with UV light.",
    game: (p) =>
      hmH(HmUV, {
        ...p,
        base: HM_MIRROR_BASE,
        glow: HM_MIRROR_GLOW,
        done: "The blood on the glass is Vane's own. The 'ghost hand' glows as paint.",
        targets: [
          { x: 165, y: 165, r: 32, tag: "PAINTED HAND", note: "The ghost hand glows green. Glow-in-the-dark paint." },
          { x: 205, y: 122, r: 18, tag: "BLOOD", note: "Blood at the centre of the crack. It matches cuts on Vane's right hand." },
        ],
      }),
    finds: [
      "Vane hit the mirror himself, from the front.",
      "The ghostly hand is glow-in-the-dark paint.",
    ],
    q: "Vane punched a mirror with a painted hand on it. Why?",
    opts: [
      "The Widow forced his fist",
      "He was trying to escape through it",
      "The fumes confused him and he saw the hand as a ghost",
    ],
    ans: 2,
    why: "Carbon monoxide causes confusion and visions. A painted trick plus poisoned air made a ghost.",
  },
  closet: {
    kicker: "UV LAB",
    task: "Search the 'sealed' closet under UV.",
    game: (p) =>
      hmH(HmUV, {
        ...p,
        base: HM_CLOSET_BASE,
        glow: HM_CLOSET_GLOW,
        done: "The 1887 seal was cut and pressed again. Inside: painted gloves and fishing line for a seance.",
        targets: [
          { x: 200, y: 130, r: 22, tag: "NEW WAX", note: "A bright seam: the old seal was cut and pressed again with craft wax." },
          { x: 150, y: 205, r: 26, tag: "GLOVES", note: "Glowing glove prints, the same paint as the mirror hand." },
          { x: 262, y: 120, r: 22, tag: "LINE", note: "Fishing line, tied off to the chandelier." },
        ],
      }),
    finds: [
      "The seal was re-pressed with modern wax.",
      "Painted gloves, fishing line, bellows and a knocker were hidden inside.",
    ],
    q: "The seance was faked from inside the closet. What does that prove?",
    opts: ["Cordelia lied about the seance", "Cordelia killed Vane", "The Widow is real after all"],
    ans: 0,
    why: "Trickery proves a liar, not a murderer. Everyone left the study at 23:30, and Vane died hours later.",
  },
  breaker: {
    kicker: "ELECTRONICS",
    task: "Find the dead circuit in the fuse box.",
    game: HmFuse,
    finds: [
      "Switch 14, the study gas alarm, was switched OFF by hand at 01:24.",
      "The fuse box door was wiped clean.",
    ],
    q: "The gas alarm went off at 01:24. The chimney scraping began at 01:31. So...",
    opts: [
      "A power cut hit the house",
      "Agnes turned it off for the night",
      "The killer silenced the alarm before blocking the chimney",
    ],
    ans: 2,
    why: "Seven minutes apart, and wiped clean. Someone planned for the fumes and made sure nothing would warn Vane.",
  },
  attic: {
    kicker: "PRINT LAB",
    task: "Match the sooty print on the attic ladder.",
    game: HmPrints,
    finds: [
      "The chimney was stuffed with a pillowcase from the East Guest Room.",
      "Dr. Crane's thumbprint is on the attic ladder.",
    ],
    q: "Crane says his bad knee stops him climbing ladders. The print says...",
    opts: ["He lied: he climbed to the chimney", "He is telling the truth", "Someone planted his print"],
    ans: 0,
    why: "His room, his pillowcase, his thumbprint in soot. The bad knee was a story.",
  },

  // ======================== CASE 02 CH 1: f1 THE KEENING (8 CLUES) ========================
  "f1:body": {
    kicker: "TOX LAB",
    task: "Match the toxin found in Dr. Crane's blood.",
    game: (p) =>
      hmH(HmSpectro, {
        ...p,
        sampleLabel: "CRANE · BLOOD SAMPLE",
        targetId: "aconite",
        targetPeaks: [120, 265],
        refs: [
          { id: "co", name: "Carbon monoxide", peaks: [150, 300] },
          { id: "aconite", name: "Monkshood (aconite)", peaks: [120, 265] },
          { id: "cyan", name: "Cyanide", peaks: [90, 210, 340] },
          { id: "chloro", name: "Chloroform", peaks: [195, 315] },
        ],
        prompt: "Turn the dial to match the toxin in Crane's blood.",
        winMsg: "MATCH: monkshood (aconite). Slow-acting heart toxin swallowed around 21:00.",
      }),
    finds: [
      "Monkshood stopped Crane's heart at about 03:50.",
      "The only thing he ate after supper was a communion wafer at 21:00.",
    ],
    q: "Monkshood takes hours to kill. The last thing Crane swallowed was at 21:00. So what held the poison?",
    opts: ["The communion wafer", "Prison tap water", "Air blowing through the cell vent"],
    ans: 0,
    why: "He did not die of fright from the wailing. Whoever handed him that wafer at 21:00 poisoned him.",
  },
  "f1:comb": {
    kicker: "UV LAB",
    task: "Scan the silver comb on Crane's pillow under UV.",
    game: (p) =>
      hmH(HmUV, {
        ...p,
        prompt: "Sweep the UV torch across the silver comb. Tap what glows.",
        done: "Synthetic wig hair, a lantern-in-ring wax seal, and 'St. B.' scratched in the silver.",
        base: hmH(
          hmF,
          null,
          hmH("rect", { x: 55, y: 80, width: 290, height: 110, rx: 14, fill: "#1e293b", stroke: "#475569", strokeWidth: 3 }),
          hmH("rect", { x: 75, y: 105, width: 250, height: 22, rx: 4, fill: "#94a3b8" }),
          Array.from({ length: 14 }, (_, i) =>
            hmH("rect", { key: i, x: 86 + i * 16.5, y: 127, width: 5, height: 48, rx: 2, fill: "#cbd5e1" }),
          ),
        ),
        glow: hmH(
          hmF,
          null,
          hmH("path", { d: "M108 118 C 120 155, 138 148, 152 178", fill: "none", stroke: "#a3e635", strokeWidth: 2.5 }),
          hmH("circle", { cx: 210, cy: 116, r: 12, fill: "none", stroke: "#fde047", strokeWidth: 2.5 }),
          hmH("text", { x: 268, y: 120, fill: "#38bdf8", fontSize: 13, fontFamily: HM_MONO }, "St. B."),
        ),
        targets: [
          { x: 130, y: 148, r: 24, tag: "WIG HAIR", note: "Synthetic costume hair caught in the teeth. Wiped clean of prints." },
          { x: 210, y: 116, r: 22, tag: "LANTERN SEAL", note: "A tiny wax mark: a lantern inside a ring." },
          { x: 288, y: 116, r: 24, tag: "St. B.", note: "Two initials scratched under the spine: 'St. B.'" },
        ],
      }),
    finds: [
      "The silver comb has a hair from a costume wig, not a real woman.",
      "A wax seal shows a lantern inside a ring, scratched with 'St. B.'",
    ],
    q: "Why did the killer leave a silver comb with a synthetic wig hair on Crane's pillow?",
    opts: [
      "A guard dropped her hairbrush",
      "To stage a Banshee omen and hide a poisoning",
      "Crane kept it as a prison heirloom",
    ],
    ans: 1,
    why: "Irish folklore says a silver comb means the Banshee came. The costume hair gives away the staging.",
  },
  "f1:vent": {
    kicker: "SOUND LAB",
    task: "Inspect the spikes on the cell-vent recording.",
    game: (p) =>
      hmH(HmTape, {
        ...p,
        prompt: "Tap each spike in the vent playback. Find every human voice or clue.",
        counterLabel: "CLUES HEARD",
        doneMsg: "47-second loop x 146. Underneath it: a child's four-note hum.",
        clips: [
          { t: 0.1, k: 0, cap: "01:40 · cell block radiators clank" },
          { t: 0.25, k: 1, cap: "02:00 · wailing starts. Exact 47s loop, played 146 times", key: true },
          { t: 0.42, k: 0, cap: "02:20 · heavy boots check the yard gate" },
          { t: 0.62, k: 1, cap: '03:12 · Crane sobbing: "Ivy, I\'m sorry. Get off the ice."', key: true },
          { t: 0.84, k: 2, cap: "02:44 · ANOMALY: a child hums four notes of a lullaby under the loop", key: true },
        ],
      }),
    finds: [
      "The banshee scream is one 47-second track repeated 146 times.",
      "Crane begged someone named Ivy: 'Get off the ice.'",
      "A little girl's four-note hum sits inside the track, though no child was in Blackwater.",
    ],
    q: "What proves the wailing in C-Wing was a man-made trick, not a banshee?",
    opts: [
      "The exact 47-second audio loop repeating 146 times",
      "Officer Rusk heard it from the yard",
      "Cell 14 was locked from the outside",
    ],
    ans: 0,
    why: "Every scream starts at the exact same millisecond on a 47-second loop. Someone played a file down the vent.",
  },
  "f1:letter": {
    kicker: "DOCUMENT LAB",
    task: "Rub graphite over the torn pad from under Crane's mattress.",
    game: (p) =>
      hmH(HmScratch, {
        ...p,
        label: "NOTE LIFTED",
        color: "#cfc8b4",
        prompt: "Hold and drag across the mattress slip to lift Crane's hidden writing.",
        doneMsg: "Crane knew what was coming: 'Seven of us. Start with the ice.'",
        under: hmH(
          "div",
          {
            style: {
              width: "100%",
              height: "100%",
              background: "#262626",
              padding: "8%",
              boxSizing: "border-box",
              color: "#f5f5f4",
              fontFamily: HM_MONO,
              fontSize: "clamp(11px,3vw,15px)",
              lineHeight: 1.6,
            },
          },
          hmH("div", null, "I know who you are, and why."),
          hmH("div", { style: { color: "#fca5a5", marginTop: 6 } }, "LANTERN NIGHT was not my idea."),
          hmH("div", null, "There were SEVEN of us."),
          hmH("div", { style: { color: "#6ee7b7", marginTop: 6 } }, "Start with the ICE.   - L.C."),
        ),
      }),
    finds: [
      "Crane wrote that 'LANTERN NIGHT' involved seven people.",
      "He named 'the ice' just before he died.",
    ],
    q: "Crane wrote this note before he died. Who was he warning?",
    opts: [
      "The boy from Lantern Night who came to Blackwater",
      "Ray Tully in Cell 13",
      "The prison governor",
    ],
    ans: 0,
    why: "He knew his killer's reason reached back to Lantern Night on the ice.",
  },
  "f1:keysafe": {
    kicker: "LOG AUDIT",
    task: "Audit the C-Wing key-safe log for unusual movements.",
    game: (p) =>
      hmH(HmLogAudit, {
        ...p,
        title: "C-WING KEY SAFE · NIGHT SHIFT",
        prompt: "Tap the three log lines that break procedure.",
        doneMsg: "Wing gate stayed locked. Gray kept the prayer room key all night.",
        rows: [
          { time: "20:45", text: "Night count complete. Wing gate locked.", key: false, note: "Standard lock-up check." },
          { time: "21:02", text: "Fr. Gray signs out PRAYER ROOM key.", key: true, note: "Flagged: two minutes after visiting Cell 14." },
          { time: "21:40", text: "Fr. Gray exits C-Wing. Key NOT logged back.", key: true, note: "Flagged: he left the wing without returning the key!" },
          { time: "02:02", text: "Officer Rusk takes YARD key (back 02:24).", key: false, note: "Smoke break. Returned after 22 minutes." },
          { time: "05:50", text: "Prayer room key posted back through letterbox.", key: true, note: "Flagged: returned before dawn by someone outside." },
        ],
      }),
    finds: [
      "The wing gate stayed bolted all night.",
      "Father Gray kept the prayer room key from 21:02 until 05:50.",
    ],
    q: "How could a speaker in the prayer room start playing at 02:00 if Gray left at 21:40?",
    opts: [
      "He crept back past the yard gate",
      "He planted a timed speaker inside the prayer room vent at 21:02",
      "Ray Tully passed it through the wall",
    ],
    ans: 1,
    why: "He never re-entered the wing. Leaving the speaker on a 02:00 timer let him establish an alibi elsewhere.",
  },
  "f1:visitor": {
    kicker: "PRINT LAB",
    task: "Compare the inked forgery and left-handed smudge against wing records.",
    game: (p) =>
      hmH(HmPrints, {
        ...p,
        sampleLabel: "FORGED DIOCESE SEAL",
        sampleKind: "arch",
        sampleScar: true,
        targetId: "gray",
        prompt: "Compare the gloved print edge & left-handed ink smudge from the visiting letter.",
        winMsg: "MATCH: 'Father Lucan Gray'. Gloved smudge, left-handed slant, fake diocese letter.",
        closeMsg: "Right ridge group, but look at the left-handed smudge scar across the pad.",
        wrongMsg: "Doesn't match the letter forgery smudge.",
        cards: [
          { id: "rusk", name: "Officer D. Rusk", kind: "loop", scar: false },
          { id: "tully", name: "Ray Tully", kind: "whorl", scar: false },
          { id: "gray", name: "Fr. Lucan Gray", kind: "arch", scar: true },
          { id: "crane", name: "Dr. Lionel Crane", kind: "whorl", scar: true },
        ],
      }),
    finds: [
      "No priest called Lucan Gray exists in the diocese.",
      "The writer wore gloves and signed left-handed.",
    ],
    q: "What does the fake diocese letter prove about 'Father Gray'?",
    opts: [
      "The prison clerk lost the real letter",
      "He invented a priest identity just to reach Crane",
      "Officer Rusk forged it as a prank",
    ],
    ans: 1,
    why: "A left-handed intruder faked his credentials on 30 December specifically to gain unescorted access to Cell 14.",
  },
  "f1:ductspeaker": {
    kicker: "FIELD SCAN",
    task: "Trace the ventilation duct behind the prayer room wall.",
    game: (p) =>
      hmH(HmProbeGrid, {
        ...p,
        meterLabel: "SIGNAL",
        prompt: "Sweep behind the prayer room wall to find the hidden electronics.",
        doneMsg: "Speaker and 02:00 timer wired inside the duct directly behind Cell 14.",
        roomShapes: hmH(
          hmF,
          null,
          hmH("rect", { x: 20, y: 20, width: 170, height: 220, fill: "#0b111c", stroke: "#334155" }),
          hmH("rect", { x: 190, y: 20, width: 190, height: 220, fill: "#0d1320", stroke: "#334155" }),
          hmH("rect", { x: 184, y: 55, width: 12, height: 150, fill: "#1e293b" }),
          hmH("text", { x: 35, y: 42, fill: HM_C.dim, fontSize: 10, fontFamily: HM_MONO }, "CELL 14"),
          hmH("text", { x: 210, y: 42, fill: HM_C.dim, fontSize: 10, fontFamily: HM_MONO }, "PRAYER ROOM"),
        ),
        targets: [
          { x: 215, y: 125, r: 26, tag: "BT SPEAKER", note: "Battery speaker wedged in the grate facing Cell 14." },
          { x: 295, y: 155, r: 24, tag: "02:00 TIMER", note: "Timer module programmed for 02:00 playback." },
        ],
      }),
    finds: [
      "A small battery speaker and 02:00 timer sit inside the prayer room duct.",
      "That duct opens directly behind Crane's bunk in Cell 14.",
    ],
    q: "Why place the speaker inside the prayer room duct rather than Cell 14?",
    opts: [
      "The acoustics sounded louder on the whole wing",
      "Guard searches check cells, not the prayer room vent",
      "The cell had no electricity",
    ],
    ans: 1,
    why: "And it matches the key Gray signed out at 21:02 and kept all night.",
  },
  "f1:pyx": {
    kicker: "TOX LAB",
    task: "Test the communion wafers inside the chaplaincy pyx.",
    game: (p) =>
      hmH(HmSpectro, {
        ...p,
        sampleLabel: "WAFER · RESIDUE",
        targetId: "monks",
        targetPeaks: [120, 265],
        refs: [
          { id: "flour", name: "Plain wheat host", peaks: [85, 220] },
          { id: "sugar", name: "Sugar glaze", peaks: [160, 295] },
          { id: "monks", name: "Monkshood soak", peaks: [120, 265] },
          { id: "bell", name: "Belladonna", peaks: [100, 190, 325] },
        ],
        prompt: "Compare the chemical peaks on the chaplain's wafers.",
        winMsg: "MATCH: the exact same monkshood toxin. Inside the lid: lantern + '1'.",
      }),
    finds: [
      "Both remaining wafers in the chaplain's box are soaked in monkshood.",
      "Scratched inside the lid: a lantern in a ring and the number 1.",
    ],
    q: "What does the number '1' inside the poisoned wafer box mean?",
    opts: [
      "Batch number from the bakery",
      "Crane is the first target on a list",
      "The chaplain's room number",
    ],
    ans: 1,
    why: "One lantern, number 1, and six more adults from Lantern Night still out there.",
  },

  // ======================== CASE 02 CH 2: f5 THREE TIMES IN THE GLASS (8 CLUES) ========================
  "f5:body": {
    kicker: "UV LAB",
    task: "Examine Margot Kestle's body and palms under UV.",
    game: (p) =>
      hmH(HmUV, {
        ...p,
        prompt: "Sweep the UV beam across Margot's hands and face. Tap what glows.",
        done: "230V tap burns on her palms. Fake stage blood smeared across her eyes by a LEFT hand.",
        base: hmH(
          hmF,
          null,
          hmH("circle", { cx: 200, cy: 85, r: 42, fill: "#1e293b", stroke: "#475569", strokeWidth: 2 }),
          hmH("path", { d: "M130 245 Q200 135 270 245", fill: "#111827", stroke: "#334155", strokeWidth: 2 }),
          hmH("g", { fill: "#334155" }, hmHand(125, 195, 0.8), hmHand(275, 195, 0.8)),
        ),
        glow: hmH(
          hmF,
          null,
          hmH("path", { d: "M183 82 L183 114 M217 82 L217 114", stroke: "#fb7185", strokeWidth: 5, strokeLinecap: "round" }),
          hmH("circle", { cx: 125, cy: 195, r: 16, fill: "#fde047", opacity: 0.75 }),
          hmH("circle", { cx: 275, cy: 195, r: 16, fill: "#fde047", opacity: 0.75 }),
        ),
        targets: [
          { x: 200, y: 96, r: 28, tag: "FAKE TEARS", note: "Stage corn-syrup dye smeared from top-left after her heart stopped." },
          { x: 125, y: 195, r: 24, tag: "230V BURN", note: "Arc burns across both palms where she gripped the brass basin taps." },
        ],
      }),
    finds: [
      "Electric shock through the brass taps killed her at 02:58.",
      "The 'Bloody Mary' red tears are fake dye added AFTER death by a left hand.",
    ],
    q: "Why smear fake blood tears onto Margot after she was already electrocuted?",
    opts: [
      "To make a wired murder look like the Bloody Mary curse",
      "Because Margot rubbed lipstick on her face while falling",
      "Saffron did it during her 22:20 livestream",
    ],
    ans: 0,
    why: "Stage blood was wiped on post-mortem by a left hand to sell a ghost story.",
  },
  "f5:mirror": {
    kicker: "UV LAB",
    task: "Inspect the cracked gilt mirror under 365nm UV.",
    game: (p) =>
      hmH(HmUV, {
        ...p,
        prompt: "Sweep the mirror face and silvering for writing, backing seams, and impact marks.",
        done: "Right-handed MARY at 22:20. Two-way mirror with rear wall void. Impact came from BEHIND.",
        base: hmH(
          hmF,
          null,
          hmH("rect", { x: 90, y: 16, width: 220, height: 228, rx: 14, fill: "#3b2f1a", stroke: "#a16207", strokeWidth: 5 }),
          hmH("rect", { x: 104, y: 30, width: 192, height: 200, rx: 8, fill: "#0f172a" }),
          hmH("path", { d: "M240 165 L175 110 M240 165 L285 95 M240 165 L210 220", stroke: "#94a3b8", strokeWidth: 1.5 }),
        ),
        glow: hmH(
          hmF,
          null,
          hmH("text", { x: 132, y: 84, fill: "#fb7185", fontSize: 18, fontFamily: HM_MONO }, "MARY MARY MARY"),
          hmH("rect", { x: 112, y: 38, width: 176, height: 184, fill: "none", stroke: "#38bdf8", strokeWidth: 2, strokeDasharray: "6 4" }),
          hmH("circle", { cx: 240, cy: 165, r: 16, fill: "rgba(163,230,53,.4)", stroke: "#a3e635", strokeWidth: 2 }),
        ),
        targets: [
          { x: 195, y: 78, r: 30, tag: "MARY x3", note: "Written at 22:20 by a young, right-handed woman in stage dye." },
          { x: 240, y: 165, r: 22, tag: "REAR CRACK", note: "Concentric bevel shows the strike came from BEHIND the glass." },
          { x: 140, y: 175, r: 24, tag: "2-WAY GLASS", note: "Semi-transparent film: anyone behind the wall can watch the basin." },
        ],
      }),
    finds: [
      "MARY was written four hours earlier by a right-handed young woman.",
      "The glass is two-way and was cracked from BEHIND, inside the wall cavity.",
    ],
    q: "Since the crack radiates from behind the glass, what does that prove?",
    opts: [
      "Margot smashed it from the bathroom",
      "Someone stood inside the wall behind the mirror and struck the glass",
      "Steam heat split the frame",
    ],
    ans: 1,
    why: "Someone waited on the hidden side watching Margot turn on the basin taps.",
  },
  "f5:light": {
    kicker: "WIRING LAB",
    task: "Test the terminals in the timer box beneath the basin.",
    game: (p) =>
      hmH(HmFuse, {
        ...p,
        cols: 4,
        fuses: [
          { n: "L1", label: "VANITY BULBS", okNote: "12V transformer, safe" },
          { n: "L2", label: "EXTRACTOR FAN", okNote: "Normal 230V fan circuit" },
          { n: "N1", label: "NEUTRAL BUS", okNote: "Standard return" },
          { n: "E1", label: "EARTH BOND", okNote: "Disconnected from basin" },
          { n: "T1", label: "TIMER RELAY", okNote: "Fitted Feb 9 by R. Lowe (22:00 lights)" },
          {
            n: "S6",
            label: "TAP BRIDGE (230V)",
            off: true,
            hitLog: "TERMINAL S6 · ILLEGAL BRIDGE TO BRASS TAPS\nWindow: ACTIVE 02:55 to 03:05 ONLY\nInsulation stripped with a LEFT-HANDED blade.",
          },
          { n: "T2", label: "CLOCK SYNC", okNote: "Quartz crystal timer" },
          { n: "SP", label: "SPARE LUG", spare: true },
        ],
        prompt: "Probe the 8 terminals under the sink to locate the lethal splice.",
      }),
    finds: [
      "Rowan Lowe installed a harmless timer box on 9 February.",
      "Someone left-handed later spliced 230V into the brass taps for 02:55 to 03:05.",
    ],
    q: "Rowan Lowe fitted the timer on 9 February. Does that make him the killer?",
    opts: [
      "Yes, he owns the electrical tools",
      "No: the lethal 230V tap bridge was added later by a left-handed person",
      "Yes, nobody else works with glass",
    ],
    ans: 1,
    why: "Lowe is right-handed and installed an ordinary light timer. Someone else weaponized it for 02:55-03:05.",
  },
  "f5:candle": {
    kicker: "UV LAB",
    task: "Inspect the melted black candle and matchbook on the sill.",
    game: (p) =>
      hmH(HmUV, {
        ...p,
        prompt: "Run UV over the melted wax and matchbook cover.",
        done: "Candle went out at 01:30. Matchbook reads: 'BM challenge 10pm!! dont tell mum'.",
        base: hmH(
          hmF,
          null,
          hmH("rect", { x: 85, y: 70, width: 60, height: 145, rx: 6, fill: "#18181b", stroke: "#52525b" }),
          hmH("line", { x1: 115, y1: 52, x2: 115, y2: 70, stroke: "#71717a", strokeWidth: 3 }),
          hmH("rect", { x: 205, y: 95, width: 130, height: 95, rx: 6, fill: "#27272a", stroke: "#52525b" }),
        ),
        glow: hmH(
          hmF,
          null,
          hmH("circle", { cx: 115, cy: 74, r: 22, fill: "none", stroke: "#fde047", strokeWidth: 2 }),
          hmH("text", { x: 215, y: 135, fill: "#fb7185", fontSize: 12, fontFamily: HM_MONO }, "BM challenge"),
          hmH("text", { x: 215, y: 155, fill: "#fb7185", fontSize: 12, fontFamily: HM_MONO }, "10pm!! dont"),
          hmH("text", { x: 215, y: 175, fill: "#fb7185", fontSize: 12, fontFamily: HM_MONO }, "tell mum"),
        ),
        targets: [
          { x: 115, y: 78, r: 26, tag: "01:30 POOL", note: "Wax solidified at 01:30, nearly 90 minutes before the murder." },
          { x: 270, y: 145, r: 34, tag: "LIPSTICK NOTE", note: "'BM challenge 10pm!! dont tell mum' written in Saffron's lipstick." },
        ],
      }),
    finds: [
      "The candle burned from 22:05 until 01:30, long before Margot died.",
      "The matchbook carries a lipstick note about a 10pm challenge.",
    ],
    q: "What do the candle and matchbook actually explain?",
    opts: [
      "Saffron's 10pm Bloody Mary prank, unrelated to the 02:58 killing",
      "The exact minute Margot woke up",
      "How the taps were electrified",
    ],
    ans: 0,
    why: "Saffron's stunt ended hours earlier. Someone used her prop mess to disguise a premeditated murder.",
  },
  "f5:camera": {
    kicker: "FIELD SCAN",
    task: "Inspect the hidden camera angle inside the airing cupboard.",
    game: (p) =>
      hmH(HmProbeGrid, {
        ...p,
        meterLabel: "FOCUS",
        prompt: "Sweep the airing-cupboard camera frame to lock both timestamp clues.",
        doneMsg: "At 02:57, a 6 ft 1 reflection behind the glass wears a brass LANTERN PIN.",
        roomShapes: hmH(
          hmF,
          null,
          hmH("rect", { x: 25, y: 20, width: 350, height: 220, fill: "#070b12", stroke: "#334155" }),
          hmH("rect", { x: 130, y: 45, width: 140, height: 150, fill: "#0f172a", stroke: "#475569" }),
          hmH("text", { x: 35, y: 38, fill: HM_C.dim, fontSize: 9, fontFamily: HM_MONO }, "BEHIND GLASS · CAM 02:57"),
        ),
        targets: [
          { x: 92, y: 118, r: 24, tag: "6 FT 1 FRAME", note: "Window reflection: a tall man (approx 6 ft 1) waiting inside the void." },
          { x: 282, y: 142, r: 24, tag: "LANTERN PIN", note: "On his coat lapel: a small brass lantern pin." },
        ],
      }),
    finds: [
      "At 22:00 Saffron filmed a challenge and left.",
      "At 02:57 a tall man (6 ft 1) with a brass lantern pin stood behind the mirror.",
    ],
    q: "Which clue links this killer to the dead prisoner in Case 01 (Blackwater)?",
    opts: [
      "The crack in the wall cavity",
      "The brass lantern pin on his lapel",
      "Saffron's livestream viewers",
    ],
    ans: 1,
    why: "A brass lantern seal appeared inside Father Gray's poisoned wafer box too. Same man, taller than all three suspects here?",
  },
  "f5:tape": {
    kicker: "SOUND LAB",
    task: "Scrub the remaining tail end in Margot's edit deck.",
    game: (p) =>
      hmH(HmTape, {
        ...p,
        prompt: "Tap the spikes in the 1999 reel tail. Find every audible trace.",
        counterLabel: "VOICES FOUND",
        doneMsg: "1999 footage: Margot shouting to keep filming. Plus a child's humming added AFTER.",
        clips: [
          { t: 0.14, k: 0, cap: "00:02 · winter wind across millpond reeds" },
          { t: 0.34, k: 1, cap: '00:08 · Margot, behind lens: "Keep rolling! Stay on the kids!"', key: true },
          { t: 0.56, k: 1, cap: '00:12 · a small girl: "Wait for me! It\'s thin here!"', key: true },
          { t: 0.78, k: 2, cap: "00:16 · ANOMALY: a child hums four notes (absent on 1999 master)", key: true },
        ],
      }),
    finds: [
      "Someone stole the full Lantern Night reel, leaving the last seconds.",
      "Margot ordered the camera to keep rolling while a child warned the ice was thin.",
      "A four-note hum was captured recently that wasn't on the 1999 master.",
    ],
    q: "Why did Margot really die twenty-seven years after filming that reel?",
    opts: [
      "Dennis wanted her edit suite equipment",
      "She filmed seven adults letting a child drown on Lantern Night, and wouldn't surrender the tape",
      "She cheated Saffron out of viewer money",
    ],
    ans: 1,
    why: "Blackwater had the same four-note hum and Lantern symbol. Whoever lost someone on that ice wants the witnesses silent.",
  },
  "f5:letter": {
    kicker: "DOCUMENT LAB",
    task: "Brush dust off the folded note on Margot's editing desk.",
    game: (p) =>
      hmH(HmScratch, {
        ...p,
        label: "LETTER CLEARED",
        color: "#b7afa0",
        prompt: "Rub across the soot-smudged letter to read Vane's final warning to Margot.",
        doneMsg: "Vane warned her: 'He has been in the police archive. It's the boy.'",
        under: hmH(
          "div",
          {
            style: {
              width: "100%",
              height: "100%",
              background: "#262320",
              padding: "7%",
              boxSizing: "border-box",
              color: "#f5f5f4",
              fontFamily: "'Segoe Script','Bradley Hand',cursive",
              fontSize: "clamp(10.5px,2.8vw,14px)",
              lineHeight: 1.5,
            },
          },
          hmH("div", null, "Margot -"),
          hmH("div", null, "I am going to tell the police everything."),
          hmH("div", { style: { color: "#fde047" } }, "Give them the uncut tape before he finds you."),
          hmH("div", { style: { color: "#fca5a5" } }, "He has been in the police archive."),
          hmH("div", { style: { color: "#6ee7b7", marginTop: 4 } }, "It's the boy. The one who stood and watched."),
        ),
      }),
    finds: [
      "A week before Vane died, he warned Margot to hand over the 1998 tape.",
      "He wrote: 'He has been in the police archive. It's the boy.'",
    ],
    q: "Who is 'the boy' Vane meant in this letter?",
    opts: [
      "Dennis Raine, the camera sound man",
      "The boy who watched from the bank on Lantern Night, now grown and inside the police archive",
      "Rowan Lowe, the lighting boy",
    ],
    ans: 1,
    why: "Pay close attention to the height (6 ft 1) and 'police archive'. Someone inside OCU knows where you're looking.",
  },
  "f5:ringlight": {
    kicker: "PRINT LAB",
    task: "Match the prints lifted from the landing ring-light.",
    game: (p) =>
      hmH(HmPrints, {
        ...p,
        sampleLabel: "RING-LIGHT TRIPOD",
        sampleKind: "loop",
        sampleScar: false,
        targetId: "saffron",
        prompt: "Compare the right-handed print on the streaming tripod against today's suspects.",
        winMsg: "MATCH: Saffron Kestle. Matches the MARY glass writing and 22:00 livestream.",
        closeMsg: "Close loop pattern, check the cleaner young ridge spacing.",
        wrongMsg: "Wrong pattern family.",
        cards: [
          { id: "saffron", name: "Saffron Kestle", kind: "loop", scar: false },
          { id: "dennis", name: "Dennis Raine", kind: "whorl", scar: false },
          { id: "lowe", name: "Rowan Lowe", kind: "arch", scar: false },
          { id: "margot", name: "Margot Kestle", kind: "loop", scar: true },
        ],
      }),
    finds: [
      "Saffron Kestle filmed the 22:00 Bloody Mary challenge for 31,000 viewers.",
      "Her prints match the glass writing, not the 02:58 wiring or fake blood.",
    ],
    q: "Why does Saffron's tripod confirm she is not the killer?",
    opts: [
      "Her challenge ended at 22:40 and all her traces are right-handed",
      "She was using a cheaper ring-light",
      "Dennis Raine unplugged it",
    ],
    ans: 0,
    why: "Timing and handedness separate Saffron's prank from the left-handed killer behind the mirror at 02:58.",
  },

  // ======================== CASE 02 CH 3: f4 THE WEEPING WOMAN (8 CLUES) ========================
  "f4:body": {
    kicker: "TOX LAB",
    task: "Compare the fluid in Ines's lungs against reservoir samples.",
    game: (p) =>
      hmH(HmSpectro, {
        ...p,
        sampleLabel: "LUNG FLUID · INES",
        targetId: "bath",
        targetPeaks: [105, 250, 325],
        refs: [
          { id: "res", name: "Reservoir peat water", peaks: [80, 190] },
          { id: "rain", name: "Storm runoff", peaks: [145, 290] },
          { id: "bath", name: "Chlorinated tap + lavender oil", peaks: [105, 250, 325] },
          { id: "sea", name: "Salt tidal water", peaks: [65, 210, 345] },
        ],
        prompt: "Match the water chemistry recovered from Ines's lungs.",
        winMsg: "MATCH: chlorinated tap water + lavender bath oil. She did NOT drown in the reservoir.",
      }),
    finds: [
      "Ines drowned at about 00:40 in scented domestic tap water, not reservoir water.",
      "Bruises on her neck show a left hand held her down.",
    ],
    q: "Since her lungs hold scented tap water, why was her body found in Lowmoor Reservoir?",
    opts: [
      "Wind washed bathwater down the drain into the lake",
      "Someone drowned her indoors, dressed her, and dumped her in the shallows",
      "She swam after midnight wearing bath perfume",
    ],
    ans: 1,
    why: "Lowmoor's drowned spire was the stage set. The real crime scene was her own bathtub.",
  },
  "f4:lace": {
    kicker: "UV LAB",
    task: "Inspect the black lace mantilla and gown under UV light.",
    game: (p) =>
      hmH(HmUV, {
        ...p,
        prompt: "Sweep the black lace dress for fluorescent salts and stitching.",
        done: "Brand new seams (not 1998 costume) glowing with lavender bath salts along the hem.",
        base: hmH(
          hmF,
          null,
          hmH("path", { d: "M160 30 L240 30 L275 235 L125 235 Z", fill: "#111827", stroke: "#374151", strokeWidth: 2 }),
          hmH("ellipse", { cx: 200, cy: 52, rx: 34, ry: 22, fill: "#1f2937", stroke: "#475569" }),
        ),
        glow: hmH(
          hmF,
          null,
          hmH("line", { x1: 162, y1: 60, x2: 145, y2: 200, stroke: "#38bdf8", strokeWidth: 2, strokeDasharray: "4 3" }),
          hmH("ellipse", { cx: 200, cy: 220, rx: 62, ry: 12, fill: "#c084fc", opacity: 0.7 }),
        ),
        targets: [
          { x: 155, y: 130, r: 24, tag: "NEW SEAM", note: "Modern factory stitching, NOT the 1998 film costume." },
          { x: 200, y: 218, r: 28, tag: "BATH SALTS", note: "Crystalline lavender bath salts soaked into the inside hem." },
        ],
      }),
    finds: [
      "The La Llorona gown is brand new, bought to match the 1998 film.",
      "Lavender bathwater soaked into the hem from dressing a wet body.",
    ],
    q: "What does a brand-new replica dress tell us about the drowning?",
    opts: [
      "Ffion lent Ines an old theatre dress",
      "The killer brought a fresh costume specifically to stage a legend",
      "Ines wore it for an evening concert",
    ],
    ans: 1,
    why: "Nobody goes to a midnight swim in a crisp replica costume; the killer brought it to pose her as La Llorona.",
  },
  "f4:speaker": {
    kicker: "SOUND LAB",
    task: "Isolate the audio inside the child's lifejacket in the reeds.",
    game: (p) =>
      hmH(HmTape, {
        ...p,
        prompt: "Tap the playback spikes from the waterproof speaker in the reeds.",
        counterLabel: "SEGMENTS LOGGED",
        doneMsg: "23:58 Bluetooth handshake to 'LANTERN'. Plays Ines's own 1998 sobbing on loop.",
        clips: [
          { t: 0.18, k: 1, cap: "23:58 · Bluetooth paired: device ID 'LANTERN'", key: true },
          { t: 0.42, k: 0, cap: "00:05 · reedbed splashes near jetty" },
          { t: 0.62, k: 1, cap: '00:15 · Ines\'s own 1998 voice: "Ay, mis hijos..." on loop', key: true },
          { t: 0.85, k: 2, cap: "00:22 · ANOMALY: a faint child hums four notes underneath", key: true },
        ],
      }),
    finds: [
      "A waterproof speaker inside the child's lifejacket looped Ines's 1998 soundtrack.",
      "It paired at 23:58 to a device named 'LANTERN'.",
    ],
    q: "Why did locals swear they heard the Weeping Woman over the water at midnight?",
    opts: [
      "A wireless speaker in a child's lifejacket looped Ines's own 1998 recording",
      "Echoes from the 1951 church bell",
      "Ffion sang from the dam",
    ],
    ans: 0,
    why: "Device name 'LANTERN' paired right before she died, hiding another staged killing behind folklore.",
  },
  "f4:launch": {
    kicker: "LOG AUDIT",
    task: "Check the water company launch logbook and bilge swabs.",
    game: (p) =>
      hmH(HmLogAudit, {
        ...p,
        title: "LOWMOOR JETTY · LAUNCH LOGBOOK",
        prompt: "Flag the anomalies tying the boat to the murder.",
        doneMsg: "Ashby logged the boat out at 01:10 left-handed. Bilge holds lavender bathwater & black lace.",
        rows: [
          { time: "17:00", text: "Day inspector returns launch. Fuel 80%.", key: false, note: "Normal daytime sign-in." },
          { time: "01:10", text: "OUT: T. ASHBY (left-handed ink slant).", key: true, note: "Flagged: unauthorized 01:10 launch signed left-handed!" },
          { time: "02:20", text: "IN: T. ASHBY · Mooring cable wet.", key: true, note: "Flagged: aligns with the 01:41 oars on the spire mic." },
          { time: "BILGE", text: "Swab: tap water + lavender + black lace thread.", key: true, note: "Flagged: proves the boat carried Ines's body from shore." },
          { time: "06:30", text: "Morning crew arrives for dam gauge check.", key: false, note: "Standard morning arrival." },
        ],
      }),
    finds: [
      "The boat bilge holds lavender bathwater and black lace threads.",
      "T. Ashby signed the boat out from 01:10 to 02:20 in left-handed handwriting.",
    ],
    q: "If Ines died in her cottage at 00:40, how did she reach the drowned spire shallows?",
    opts: [
      "Carried out on the water company launch between 01:10 and 02:20",
      "Washed out by the morning dam release",
      "Walked out along the sunken wall",
    ],
    ans: 0,
    why: "Lavender bathwater and torn lace inside the launch bilge link the cottage straight to the shallows.",
  },
  "f4:bath": {
    kicker: "FIELD SCAN",
    task: "Scan Ines's lakeside bathroom for entry and boot traces.",
    game: (p) =>
      hmH(HmProbeGrid, {
        ...p,
        meterLabel: "TRACE",
        prompt: "Sweep the cottage bathroom to inspect the lock, tub, and floor.",
        doneMsg: "No forced entry. Size-11 water company boot beside lavender bath.",
        roomShapes: hmH(
          hmF,
          null,
          hmH("rect", { x: 25, y: 20, width: 350, height: 220, fill: "#070b12", stroke: "#334155" }),
          hmH("rect", { x: 45, y: 40, width: 130, height: 180, rx: 18, fill: "#0f172a", stroke: "#475569" }),
          hmH("text", { x: 75, y: 135, fill: HM_C.dim, fontSize: 10, fontFamily: HM_MONO }, "BATH"),
          hmH("rect", { x: 355, y: 95, width: 20, height: 65, fill: "#1e293b" }),
        ),
        targets: [
          { x: 110, y: 105, r: 24, tag: "LAVENDER TUB", note: "Warm soapy water matches her lungs; traces of neck struggle." },
          { x: 250, y: 180, r: 24, tag: "SIZE 11 BOOT", note: "Wet size-11 water-board work boot beside her bare heel." },
          { x: 355, y: 128, r: 22, tag: "INTACT LOCK", note: "Door bolt undamaged. She opened the door to someone she trusted." },
        ],
      }),
    finds: [
      "Size-11 water-board boot prints stand beside the tub.",
      "No forced entry: Ines unlocked the door herself.",
    ],
    q: "Why did Ines unlock her cottage door after midnight without calling for help?",
    opts: [
      "The lock was picked quietly",
      "The visitor showed a familiar face or water-board uniform she didn't fear",
      "She expected Rafael to arrive by boat",
    ],
    ans: 1,
    why: "No forced lock and size-11 work boots mean she let 'Tom Ashby' or an acquaintance inside.",
  },
  "f4:spire": {
    kicker: "SOUND LAB",
    task: "Inspect the submerged spire hydrophone recording.",
    game: (p) =>
      hmH(HmTape, {
        ...p,
        prompt: "Tap each acoustic spike recorded near the drowned spire.",
        counterLabel: "SOUNDS ISOLATED",
        doneMsg: "01:42 killer speaks. 03:10 child hums inside sunken nave. 03:11 phantom bell rings.",
        clips: [
          { t: 0.16, k: 1, cap: "01:41 · wooden oars feathering, then heavy splash off bow", key: true },
          { t: 0.38, k: 1, cap: '01:42 · man: "She laughed while we ran. Now she can watch the water."', key: true },
          { t: 0.64, k: 2, cap: "03:10 · ANOMALY: from INSIDE the drowned nave, a child hums four notes", key: true },
          { t: 0.86, k: 2, cap: "03:11 · ANOMALY: iron church bell tolls (bell removed in 1951)", key: true },
        ],
      }),
    finds: [
      "At 01:42 the killer said: 'She laughed while we ran. Now she can watch the water.'",
      "At 03:10 a child hummed inside the sunken spire, followed by a bell removed in 1951.",
    ],
    q: "'She laughed while we ran.' What did Ines Calloway actually do at the millpond?",
    opts: [
      "She directed the film crew on the jetty",
      "She mocked the drowning child and fled with the other adults",
      "She alerted the coastguard",
    ],
    ans: 1,
    why: "Vane wrote the story; Margot kept the camera rolling; Ines laughed and ran. The killer is striking off each sin.",
  },
  "f4:locker": {
    kicker: "UV LAB",
    task: "Check the contents of Ashby's staff locker under UV.",
    game: (p) =>
      hmH(HmUV, {
        ...p,
        prompt: "Sweep the locker interior to examine all three hidden keepsakes.",
        done: "1998 Boys' Dorm badge, Lantern Night photo of all Seven, and an OCU BLACK ARCHIVE page.",
        base: hmH(
          hmF,
          null,
          hmH("rect", { x: 80, y: 15, width: 240, height: 230, rx: 6, fill: "#111827", stroke: "#374151", strokeWidth: 3 }),
          hmH("line", { x1: 80, y1: 95, x2: 320, y2: 95, stroke: "#334155" }),
          hmH("line", { x1: 80, y1: 170, x2: 320, y2: 170, stroke: "#334155" }),
        ),
        glow: hmH(
          hmF,
          null,
          hmH("circle", { cx: 140, cy: 56, r: 22, fill: "#38bdf8", opacity: 0.65 }),
          hmH("rect", { x: 155, y: 108, width: 120, height: 50, fill: "#fde047", opacity: 0.5 }),
          hmH("rect", { x: 105, y: 185, width: 175, height: 42, fill: "#c084fc", opacity: 0.65 }),
        ),
        targets: [
          { x: 140, y: 56, r: 24, tag: "1998 BADGE", note: "'ST. BRIGID'S HOME · BOYS' DORM · 1998'." },
          { x: 215, y: 133, r: 26, tag: "THE SEVEN", note: "Photo: 'Vane, Crane, Kestle, Calloway, Marlowe, Sallow, Marsh.'" },
          { x: 192, y: 206, r: 28, tag: "ARCHIVE STAMP", note: "Book scrap stamped OCCULT CRIMES UNIT · BLACK ARCHIVE." },
        ],
      }),
    finds: [
      "A 1998 St. Brigid's Boys' Dorm badge.",
      "A photo naming all Seven: Vane, Crane, Kestle, Calloway, Marlowe, Sallow, Marsh.",
      "A torn book page stamped by your own unit's Black Archive.",
    ],
    q: "How could 'Tom Ashby' hold an original page stamped by the OCU Black Archive?",
    opts: [
      "The water board subscribes to police archives",
      "The killer works inside OCU and stole it from your basement",
      "Ines gave it to him on set",
    ],
    ans: 1,
    why: "Nobody outside the basement has Black Archive stamp access except your own archivist.",
  },
  "f4:phone": {
    kicker: "LOG AUDIT",
    task: "Audit Ines's phone call and message log from last night.",
    game: (p) =>
      hmH(HmLogAudit, {
        ...p,
        title: "CALLOWAY MOBILE · EXTRACTION",
        prompt: "Flag the crucial calls and texts right before she died.",
        doneMsg: "11-minute call to Rafael, then 23:50 stranger text: 'Sing it for me one more time.'",
        rows: [
          { time: "19:12", text: "Weather alert SMS (reservoir gale warning).", key: false, note: "Automated forecast." },
          { time: "23:31", text: "OUTGOING 11m 04s -> Rafael Medina.", key: true, note: "Flagged: long late-night call with her husband." },
          { time: "23:50", text: 'SMS [HIDDEN]: "Sing it for me one more time, Miss Calloway."', key: true, note: "Flagged: killer texted minutes before knocking!" },
          { time: "23:52", text: 'REPLY (Ines): "Who is this? Are you outside?"', key: true, note: "Flagged: she went to the door right after." },
          { time: "00:15", text: "Voicemail reminder (unanswered).", key: false, note: "Auto-sync log." },
        ],
      }),
    finds: [
      "She had an 11-minute call with Rafael at 23:31.",
      "At 23:50 a hidden number texted: 'Sing it for me one more time, Miss Calloway.'",
    ],
    q: "What proves the text came from someone hunting her over the 1998 night, not Rafael?",
    opts: [
      "She was still married to Rafael",
      "She asked 'Who is this? Are you outside?' from a hidden number",
      "The phone battery stayed charged",
    ],
    ans: 1,
    why: "She didn't recognize the number, heard a knock or noise, and stepped straight into an ambush.",
  },

  // ======================== CASE 02 CH 4: f7 BLACK DOG (8 CLUES) ========================
  "f7:body": {
    kicker: "UV LAB",
    task: "Inspect Gideon Marlowe's post-mortem trauma under UV.",
    game: (p) =>
      hmH(HmUV, {
        ...p,
        prompt: "Scan the body chart for claws, teeth, and shoulder bruising.",
        done: "Dog claw scratches on calves, ZERO bite marks. Two-hand push bruise on back (left stronger).",
        base: hmH(
          hmF,
          null,
          hmH("rect", { x: 165, y: 24, width: 70, height: 210, rx: 24, fill: "#1e293b", stroke: "#475569", strokeWidth: 2 }),
          hmH("circle", { cx: 200, cy: 48, r: 22, fill: "#1e293b", stroke: "#475569", strokeWidth: 2 }),
        ),
        glow: hmH(
          hmF,
          null,
          hmH("ellipse", { cx: 185, cy: 96, r: 16, rx: 14, ry: 18, fill: "#fb7185", opacity: 0.78 }),
          hmH("ellipse", { cx: 215, cy: 98, rx: 12, ry: 16, fill: "#fb7185", opacity: 0.45 }),
          hmH("path", { d: "M176 180 L192 215 M184 180 L200 215", stroke: "#a3e635", strokeWidth: 3 }),
        ),
        targets: [
          { x: 192, y: 96, r: 26, tag: "LEFT SHOVE", note: "Bruise from two hands pushing his back off the drop, left palm heavier." },
          { x: 188, y: 196, r: 24, tag: "CLAW NO BITE", note: "Claw scrapes on calves, ZERO bite punctures. A trained herd dog." },
        ],
      }),
    finds: [
      "Marlowe died from a four-metre fall at about 01:20.",
      "Two hands pushed his back off the sea wall, the left hand pressing harder.",
      "Dog claw scratches on his legs have ZERO bite marks.",
    ],
    q: "No bite wounds, plus two hands pushing his back. How did Marlowe go off the sea wall?",
    opts: [
      "A phantom hound dragged him over by the throat",
      "A dog chased him to the drop, and a left-handed person pushed him off",
      "He slipped on icy shingle alone",
    ],
    ans: 1,
    why: "Not a demon: a chased victim and a deliberate shove from behind.",
  },
  "f7:door": {
    kicker: "TOX LAB",
    task: "Match the scorch geometry on St. Botolph's north oak door.",
    game: (p) =>
      hmH(HmSpectro, {
        ...p,
        sampleLabel: "NORTH DOOR · SCORCH PITCH",
        targetId: "rake4",
        targetPeaks: [95, 165, 235, 305],
        refs: [
          { id: "claw", name: "Three-claw canine span", peaks: [120, 210, 300] },
          { id: "rake4", name: "4-prong boiler rake (2.4cm)", peaks: [95, 165, 235, 305] },
          { id: "iron", name: "Single branding bar", peaks: [195] },
          { id: "torch", name: "Open gas nozzle flare", peaks: [80, 315] },
        ],
        prompt: "Match the spacing peaks of the four scorch marks on the church door.",
        winMsg: "MATCH: 4-prong iron rake, 2.4 cm spacing. St. Brigid's Home boiler house.",
      }),
    finds: [
      "The scorch marks were burned at 01:00 using a gas torch and a hot iron.",
      "Four prongs spaced 2.4 cm apart match a St. Brigid's Home coal rake.",
    ],
    q: "Why burn four claw marks into the church door at 01:00?",
    opts: [
      "The vicar tried to frame the coastguard",
      "To stage the 'Black Shuck' legend twenty minutes before pushing Marlowe",
      "Gas leaked from the vestry",
    ],
    ans: 1,
    why: "Black Shuck lore always opens with scorched church doors. Using St. Brigid's boiler rake makes it personal.",
  },
  "f7:prints": {
    kicker: "UV LAB",
    task: "Examine the sea-wall tracks and rail hair under UV.",
    game: (p) =>
      hmH(HmUV, {
        ...p,
        prompt: "Sweep the sea-wall coping stone and iron railing under UV.",
        done: "80 kg Great Dane coat hairs + paw prints ending at the drop. Size-11 boots walk calmly away beside the dog.",
        base: hmH(
          hmF,
          null,
          hmH("rect", { x: 25, y: 55, width: 350, height: 150, fill: "#1f2937", stroke: "#475569" }),
          hmH("line", { x1: 25, y1: 130, x2: 375, y2: 130, stroke: "#334155", strokeDasharray: "6 4" }),
        ),
        glow: hmH(
          hmF,
          null,
          hmH("g", { fill: "#a3e635" }, hmH("circle", { cx: 110, cy: 100, r: 10 }), hmH("circle", { cx: 165, cy: 96, r: 10 }), hmH("circle", { cx: 220, cy: 102, r: 10 })),
          hmH("path", { d: "M78 165 h28 v12 h-28 z M150 165 h28 v12 h-28 z M240 165 h28 v12 h-28 z", fill: "#38bdf8" }),
          hmH("path", { d: "M295 70 Q312 62 325 76", stroke: "#fde047", strokeWidth: 3, fill: "none" }),
        ),
        targets: [
          { x: 165, y: 98, r: 26, tag: "80KG PAWS", note: "Real dog, approx 80 kg, running fast then halting on command." },
          { x: 205, y: 170, r: 28, tag: "SIZE 11 BOOTS", note: "Steady size-11 strides walking away WITH the dog." },
          { x: 310, y: 72, r: 22, tag: "BLACK HAIR", note: "Short coarse coat hair snagged on the sea-wall iron rail." },
        ],
      }),
    finds: [
      "An 80 kg black dog ran beside Marlowe, then walked calmly off.",
      "Size-11 boots walked behind them both.",
    ],
    q: "If the dog and the boots walked off calmly side by side, what does that mean?",
    opts: [
      "The dog obeyed the man in the size-11 boots",
      "The boots belong to the vicar searching the wall",
      "It was a stray wild hound",
    ],
    ans: 0,
    why: "Just like the bathroom in Ch 3: same size-11 boots, working in cool coordination with a hired dog.",
  },
  "f7:kennel": {
    kicker: "FIELD SCAN",
    task: "Inspect the kennel collar GPS track and hire clipboard.",
    game: (p) =>
      hmH(HmProbeGrid, {
        ...p,
        meterLabel: "GPS PING",
        prompt: "Scan the Dunsmere kennel log and GPS track along the sea wall.",
        doneMsg: "Brutus (82 kg black Great Dane) pinged 00:55-01:25. Cash hire £400 by D. HYTHE.",
        roomShapes: hmH(
          hmF,
          null,
          hmH("rect", { x: 25, y: 20, width: 350, height: 220, fill: "#070b12", stroke: "#334155" }),
          hmH("path", { d: "M40 160 Q175 110 340 90", fill: "none", stroke: "#1e3a8a", strokeWidth: 8 }),
          hmH("text", { x: 40, y: 38, fill: HM_C.dim, fontSize: 9, fontFamily: HM_MONO }, "KENNEL GPS · BRUTUS #04"),
        ),
        targets: [
          { x: 235, y: 105, r: 26, tag: "00:55-01:25 PING", note: "Brutus (82 kg film Dane, trained never to bite) on the sea wall." },
          { x: 115, y: 190, r: 26, tag: "CLIENT: HYTHE", note: "Clipboard: 'Night shoot, coast. Cash £400. Client: D. HYTHE.'" },
        ],
      }),
    finds: [
      "Brutus is an 82 kg trained film dog who chases on whistle command and never bites.",
      "Collar GPS puts him on the wall 00:55-01:25, hired for cash by D. Hythe.",
    ],
    q: "Why hire an 82 kg trained film dog that doesn't bite?",
    opts: [
      "Mags Doyle wanted free publicity",
      "To terrify Marlowe to the wall drop while leaving a clean 'Black Shuck' legend",
      "Marlowe asked for security on the cliffs",
    ],
    ans: 1,
    why: "Zero bites keep the hound myth intact, while the handler handles the fatal push.",
  },
  "f7:hut": {
    kicker: "UV LAB",
    task: "Search the coastguard lookout locker and patrol book.",
    game: (p) =>
      hmH(HmUV, {
        ...p,
        prompt: "Sweep the lookout locker shelf and patrol log under UV.",
        done: "Burned 4-prong coal rake, gas torch, dog lead, whistle, and left-handed D. HYTHE log.",
        base: hmH(
          hmF,
          null,
          hmH("rect", { x: 75, y: 18, width: 250, height: 224, rx: 6, fill: "#111827", stroke: "#374151", strokeWidth: 3 }),
          hmH("line", { x1: 75, y1: 120, x2: 325, y2: 120, stroke: "#334155" }),
        ),
        glow: hmH(
          hmF,
          null,
          hmH("path", { d: "M110 85 L185 85 M175 68 L188 68 M175 78 L188 78 M175 90 L188 90 M175 100 L188 100", stroke: "#fb7185", strokeWidth: 3 }),
          hmH("circle", { cx: 260, cy: 75, r: 18, fill: "#fde047", opacity: 0.7 }),
          hmH("rect", { x: 120, y: 148, width: 155, height: 60, fill: "#a3e635", opacity: 0.55 }),
        ),
        targets: [
          { x: 155, y: 84, r: 28, tag: "COAL RAKE", note: "Hot 4-prong iron rake matching the burned door + gas torch." },
          { x: 260, y: 75, r: 22, tag: "DOG WHISTLE", note: "Brutus's leather lead and silent brass whistle." },
          { x: 198, y: 178, r: 30, tag: "LEFT-HAND LOG", note: "Logbook: 'D. HYTHE. Patrolled 00:30 to 02:00. Nothing to report.'" },
        ],
      }),
    finds: [
      "The locker holds the gas torch, four-pronged coal rake, Brutus's lead and silent whistle.",
      "Hythe signed the patrol logbook left-handed with 'Nothing to report.'",
    ],
    q: "Why does the coastguard hut point straight back to the same killer as Blackwater, Wexcombe, and Lowmoor?",
    opts: [
      "Because all four doors were unlocked",
      "Same left-handed ink slant, size-11 boots, and St. Brigid's relic inside a false identity",
      "Because Thorley stole a silver cup",
    ],
    ans: 1,
    why: "Father Gray, Rowan Lowe, Tom Ashby, Daniel Hythe: four masks over the same left-handed insider.",
  },
  "f7:register": {
    kicker: "DOCUMENT LAB",
    task: "Brush soot off the hidden spine notes in the St. Brigid's register.",
    game: (p) =>
      hmH(HmScratch, {
        ...p,
        label: "SPINE NOTE LIFTED",
        color: "#cfc5b2",
        prompt: "Rub graphite over the cut binding to read Warden Marlowe's hidden entries.",
        doneMsg: "Ivy Ashdown (8) & Silas Ashdown (11). Inner circle: Vane, Marlowe, Sallow.",
        under: hmH(
          "div",
          {
            style: {
              width: "100%",
              height: "100%",
              background: "#23201d",
              padding: "6%",
              boxSizing: "border-box",
              color: "#f5f5f4",
              fontFamily: HM_MONO,
              fontSize: "clamp(10px,2.7vw,13.5px)",
              lineHeight: 1.55,
            },
          },
          hmH("div", null, "OCT 1997: ASHDOWN, Ivy (8) & Silas (11). Keep together."),
          hmH("div", { style: { color: "#fca5a5" } }, "IVY: Died 23.12.98. Accident (pond)."),
          hmH("div", { style: { color: "#fde047" } }, "SILAS: See Page 211 (PAGE CUT OUT)."),
          hmH("div", { style: { color: "#6ee7b7", marginTop: 6 } }, "Inner circle: Vane, Marlowe, Sallow."),
        ),
      }),
    finds: [
      "Ivy (8) and her older brother Silas Ashdown (11) entered St. Brigid's together in 1997.",
      "Ivy died on 23 Dec 1998; Page 211 detailing Silas is cut out.",
      "Vane, Marlowe, and Sallow formed the inner circle.",
    ],
    q: "Why did someone cut out Page 211 for Silas Ashdown?",
    opts: [
      "Because Silas drowned with Ivy",
      "To hide what name Silas Ashdown took after leaving St. Brigid's",
      "Marlowe ran out of paper",
    ],
    ans: 1,
    why: "Silas survived Lantern Night, grew up, and erased Page 211 so you wouldn't recognize his adult name.",
  },
  "f7:radio": {
    kicker: "SOUND LAB",
    task: "Scrub the Dunsmere lifeboat VHF recording.",
    game: (p) =>
      hmH(HmTape, {
        ...p,
        prompt: "Tap the VHF transmission spikes from 01:18 to 01:33.",
        counterLabel: "CLIPS LOGGED",
        doneMsg: "01:18 Marlowe panicked ('I only held him back!'). 01:33 dead radio: 'Let him go.'",
        clips: [
          { t: 0.14, k: 0, cap: "01:05 · Channel 16 static and surf roar" },
          { t: 0.34, k: 1, cap: '01:18 · Marlowe, breathless: "Get it away from me! I held him back, I only held him back!"', key: true },
          { t: 0.56, k: 1, cap: "01:20 · one sharp bark. Heavy thud on shingle.", key: true },
          { t: 0.82, k: 2, cap: '01:33 · ANOMALY (radio OFF): a child hums four notes. "Let him go."', key: true },
        ],
      }),
    finds: [
      "Marlowe shouted: 'I held him back, I only held him back!'",
      "At 01:33, with power switched off, a child told someone: 'Let him go.'",
    ],
    q: "Who did Gideon Marlowe hold back on Lantern Night in 1998?",
    opts: [
      "Dr. Sallow from driving away",
      "Eleven-year-old Silas, stopping him from saving his sister Ivy on the ice",
      "Dr. Crane from dropping his recorder",
    ],
    ans: 1,
    why: "Vane wrote a ghost story; Margot filmed; Ines laughed; Marlowe held the boy back while his sister drowned.",
  },
  "f7:silver": {
    kicker: "PRINT LAB",
    task: "Compare the prints from St. Botolph's silver cupboard.",
    game: (p) =>
      hmH(HmPrints, {
        ...p,
        sampleLabel: "VESTRY CUPBOARD · 00:50",
        sampleKind: "whorl",
        sampleScar: false,
        targetId: "thorley",
        prompt: "Match the print left on the vestry lock at 00:50 against local suspects.",
        winMsg: "MATCH: Rev. Andrew Thorley. He stole the communion silver over missing parish funds.",
        closeMsg: "Same family, look closer at the ridge spacing.",
        wrongMsg: "Doesn't match the vestry key print.",
        cards: [
          { id: "thorley", name: "Rev. A. Thorley", kind: "whorl", scar: false },
          { id: "mags", name: "Mags Doyle", kind: "loop", scar: false },
          { id: "hythe", name: "Daniel Hythe", kind: "arch", scar: true },
          { id: "marlowe", name: "Gideon Marlowe", kind: "loop", scar: true },
        ],
      }),
    finds: [
      "The silver cupboard was opened at 00:50 by Rev. Andrew Thorley.",
      "The missing chalice turned up in the boot of Thorley's car.",
    ],
    q: "What does the vicar's 00:50 theft tell you about Marlowe's death?",
    opts: [
      "Thorley had a motive for embezzlement, NOT for the fake hound or St. Brigid's rake",
      "Thorley hired Brutus from Mags",
      "The church silver paid off Silas",
    ],
    ans: 0,
    why: "Separate the local thief from the killer carrying St. Brigid's boiler rake.",
  },

  // ======================== CASE 02 CH 5: f9 THE REAPER'S HOUR (8 CLUES) ========================
  "f9:body": {
    kicker: "TOX LAB",
    task: "Identify the lethal spike in Dr. Edwin Sallow's IV toxicology.",
    game: (p) =>
      hmH(HmSpectro, {
        ...p,
        sampleLabel: "SALLOW · IV DRIP & BLOOD",
        targetId: "kcl",
        targetPeaks: [130, 285],
        refs: [
          { id: "morph", name: "Prescribed morphine", peaks: [95, 220] },
          { id: "kcl", name: "Injected potassium (KCl)", peaks: [130, 285] },
          { id: "ins", name: "Insulin overdose", peaks: [75, 185, 330] },
          { id: "acon", name: "Monkshood", peaks: [120, 265] },
        ],
        prompt: "Align the reference curve with the spike injected into Sallow's IV line at 02:58.",
        winMsg: "MATCH: concentrated potassium chloride. Forced cardiac arrest at 02:58.",
      }),
    finds: [
      "Dr. Sallow still had weeks to live from illness.",
      "Someone pushed concentrated potassium into his drip at 02:58.",
    ],
    q: "What does the potassium spike prove about Dr. Sallow's death?",
    opts: [
      "His natural heart failure simply arrived at 03:00",
      "It was a swift, deliberate bedside murder dressed up as 'the hour of death'",
      "Priya accidentally doubled his morphine",
    ],
    ans: 1,
    why: "Potassium stops a beating heart within minutes while leaving the room peaceful.",
  },
  "f9:hourglass": {
    kicker: "PRINT LAB",
    task: "Lift and match the left thumbprint inside the St. Brigid's hourglass.",
    game: (p) =>
      hmH(HmPrints, {
        ...p,
        sampleLabel: "ST. BRIGID'S HOURGLASS",
        sampleKind: "arch",
        sampleScar: true,
        targetId: "hollis",
        prompt: "Engraved: 'ST. BRIGID'S HOME · SICK ROOM'. Compare the left thumbprint on the base.",
        winMsg: "MATCH: 'Rev. Adam Hollis'. Same left-handed thumbprint we tracked across four crimes.",
        closeMsg: "Close ridge flow, check for the distinct left-hand ridge crease.",
        wrongMsg: "Wrong print pattern.",
        cards: [
          { id: "priya", name: "Nurse Priya Lal", kind: "loop", scar: false },
          { id: "julian2", name: "Julian Sallow", kind: "whorl", scar: false },
          { id: "hollis", name: "Rev. Adam Hollis", kind: "arch", scar: true },
          { id: "sallow", name: "Dr. Edwin Sallow", kind: "loop", scar: true },
        ],
      }),
    finds: [
      "Turned at 02:28 for a thirty-minute countdown ending at 02:58.",
      "Engraved: 'ST. BRIGID'S HOME · SICK ROOM', with a left thumbprint.",
    ],
    q: "Why turn an antique thirty-minute hourglass at 02:28?",
    opts: [
      "To time Nurse Priya's break",
      "So the sand ran out on 02:58 just as the potassium stopped Sallow's heart",
      "Because the hospice clocks were broken",
    ],
    ans: 1,
    why: "Every victim's death matches their role. For the hospice doctor who falsified Ivy's certificate, an hourglass and stopped clocks.",
  },
  "f9:clocks": {
    kicker: "ELECTRONICS",
    task: "Check the master corridor fuse board to see how every clock stopped at 03:00.",
    game: (p) =>
      hmH(HmFuse, {
        ...p,
        cols: 6,
        fuses: [
          { n: 1, label: "WARD LIGHTS", okNote: "230V Live" },
          { n: 2, label: "RECEPTION", okNote: "230V Live" },
          { n: 3, label: "CALL BELLS", okNote: "24V Live" },
          { n: 4, label: "HEATING PUMP", okNote: "230V Live" },
          { n: 5, label: "LIFT MOTOR", okNote: "400V Live" },
          { n: 6, label: "SLUICE ROOM", okNote: "230V Live" },
          { n: 7, label: "PHARMACY", okNote: "Battery backup OK" },
          { n: 8, label: "KITCHEN", okNote: "230V Live" },
          {
            n: 9,
            label: "MASTER CLOCK",
            off: true,
            hitLog: "SWITCH 9 · MASTER CLOCK BUS · PULLED AT 03:00\nInside door: strong CAMPHOR moth-ball scent.\nCabinet backs directly onto the chapel wall.",
          },
          { n: 10, label: "CHAPEL ORGAN", okNote: "Switched off normally" },
          { n: 11, label: "CAR PARK BARRIER", okNote: "ANPR online" },
          { n: 12, label: "SPARE", spare: true },
        ],
        prompt: "Probe the 12 corridor breakers to find which circuit halted the clocks at 03:00.",
      }),
    finds: [
      "Master Clock Switch 9 was pulled by hand at 03:00.",
      "The fuse cupboard smells of camphor and sits beside the hospice chapel.",
    ],
    q: "What does the camphor smell inside the master clock cupboard link to?",
    opts: [
      "The outdoor car park barrier",
      "The antique cloak hanging in the chapel vestry next door",
      "Julian Sallow's coat",
    ],
    ans: 1,
    why: "The killer walked two steps from the chapel to kill the corridor clocks at 03:00.",
  },
  "f9:chapel": {
    kicker: "UV LAB",
    task: "Search the hooded cloak and watch rota inside the chapel vestry.",
    game: (p) =>
      hmH(HmUV, {
        ...p,
        prompt: "Sweep UV over the vestry cloak and duty ledger.",
        done: "6 ft 1 camphor cloak, potassium syringe in pocket, and left-handed HOLLIS duty signature.",
        base: hmH(
          hmF,
          null,
          hmH("path", { d: "M125 25 L205 25 L235 240 L95 240 Z", fill: "#18181b", stroke: "#3f3f46", strokeWidth: 3 }),
          hmH("rect", { x: 250, y: 120, width: 120, height: 105, fill: "#1e293b", stroke: "#475569" }),
        ),
        glow: hmH(
          hmF,
          null,
          hmH("ellipse", { cx: 165, cy: 70, rx: 28, ry: 22, fill: "#c084fc", opacity: 0.55 }),
          hmH("line", { x1: 145, y1: 165, x2: 185, y2: 165, stroke: "#38bdf8", strokeWidth: 6 }),
          hmH("text", { x: 258, y: 162, fill: "#fde047", fontSize: 11, fontFamily: HM_MONO }, "A. HOLLIS"),
          hmH("text", { x: 258, y: 180, fill: "#fde047", fontSize: 10, fontFamily: HM_MONO }, "02:00-04:00"),
        ),
        targets: [
          { x: 165, y: 70, r: 24, tag: "CAMPHOR 6'1", note: "Fits a man ~6 ft 1; saturated with camphor moth repellent." },
          { x: 165, y: 165, r: 24, tag: "KCl SYRINGE", note: "Used syringe smelling of potassium chloride inside right pocket." },
          { x: 305, y: 170, r: 28, tag: "HOLLIS ROTA", note: "Signed left-handed: 'Chaplain A. HOLLIS · Night watch 02-04'." },
        ],
      }),
    finds: [
      "A 6 ft 1 camphor-scented cloak hides a potassium syringe in the pocket.",
      "'Chaplain A. Hollis' signed the 02:00-04:00 night watch left-handed.",
    ],
    q: "What ties Gray, Lowe, Ashby, Hythe, and Hollis into one single suspect?",
    opts: [
      "All five were real local priests and workers",
      "Same 6 ft 1 height, left hand, St. Brigid's relics, and false credentials",
      "All five worked at St. Jude's Hospice",
    ],
    ans: 1,
    why: "And remember who in OCU is 6 ft 1, left-handed, and holds every file key.",
  },
  "f9:pharmacy": {
    kicker: "LOG AUDIT",
    task: "Audit the nurses' station drug cabinet access log.",
    game: (p) =>
      hmH(HmLogAudit, {
        ...p,
        title: "DRUG CABINET · ELECTRONIC AUDIT",
        prompt: "Flag the lines revealing how the potassium was stolen.",
        doneMsg: "Priya's code used at 02:40 while the nurses' desk stood empty.",
        rows: [
          { time: "22:00", text: "Night shift check: all KCl vials locked.", key: false, note: "Stock verified at shift start." },
          { time: "02:30", text: "Priya Lal called away to Ward B emergency. Desk EMPTY.", key: true, note: "Flagged: nurses' desk left empty 02:30-03:05." },
          { time: "02:40", text: "KCl vial dispensed using code [P. LAL].", key: true, note: "Flagged: accessed during empty-desk window!" },
          { time: "03:05", text: "Priya Lal returns from Ward B.", key: false, note: "Witnesses confirm she was in Ward B." },
        ],
      }),
    finds: [
      "Potassium was taken at 02:40 under Nurse Priya Lal's keypad code.",
      "But witnesses put Priya across the wing in Ward B from 02:30 to 03:05.",
    ],
    q: "If Priya was in Ward B at 02:40, how was her code used on the cabinet?",
    opts: [
      "Someone shoulder-surfed or copied her code while her desk was empty",
      "She sprinted back between rounds",
      "The cabinet clock is wrong",
    ],
    ans: 0,
    why: "With her desk empty for 35 minutes, 'Chaplain Hollis' could frame Priya effortlessly.",
  },
  "f9:ticket": {
    kicker: "LOG AUDIT",
    task: "Check the car park barrier ANPR and cell tower call log.",
    game: (p) =>
      hmH(HmLogAudit, {
        ...p,
        title: "CAR PARK BARRIER · JULIAN SALLOW",
        prompt: "Flag the barrier and phone records establishing Julian Sallow's whereabouts.",
        doneMsg: "Julian drove out at 02:20 and stayed outside calling a Swiss clinic.",
        rows: [
          { time: "01:45", text: "ANPR IN: Julian Sallow arrives at St. Jude's.", key: false, note: "Visited father briefly." },
          { time: "02:20", text: "ANPR EXIT: Julian Sallow's car leaves barrier.", key: true, note: "Flagged: left 38 minutes before the murder." },
          { time: "02:28", text: "Four outgoing calls to Dignitas-linked clinic, Zurich.", key: true, note: "Flagged: parked off-site making assisted-dying calls." },
          { time: "03:15", text: "No re-entry logged for Julian's plate until police arrival.", key: true, note: "Flagged: confirms he never came back inside." },
        ],
      }),
    finds: [
      "Julian Sallow drove out at 02:20 and never re-entered before dawn.",
      "He spent the hour phoning a Swiss clinic.",
    ],
    q: "Does Julian Sallow have the means or opportunity for the 02:58 killing?",
    opts: [
      "Yes, he crept back past ANPR cameras",
      "No: barrier logs prove he left at 02:20 and never re-entered",
      "Yes, the Zurich call was an alibi bot",
    ],
    ans: 1,
    why: "Both Julian and Priya have solid alibis, leaving only the new night chaplain.",
  },
  "f9:file": {
    kicker: "DOCUMENT LAB",
    task: "Rub graphite over the sealed folder under Dr. Sallow's bed.",
    game: (p) =>
      hmH(HmScratch, {
        ...p,
        label: "DOSSIER EXPOSED",
        color: "#cbbba0",
        prompt: "Brush away the carbon seal over the 1999 adoption paper inside Sallow's box.",
        doneMsg: "ADOPTION MARCH 1999: Silas Ashdown, age 12 -> ELLIOT SILAS QUILL.",
        under: hmH(
          "div",
          {
            style: {
              width: "100%",
              height: "100%",
              background: "#1c1917",
              padding: "6%",
              boxSizing: "border-box",
              color: "#f5f5f4",
              fontFamily: HM_MONO,
              fontSize: "clamp(10px,2.7vw,13.5px)",
              lineHeight: 1.55,
            },
          },
          hmH("div", { style: { color: "#94a3b8" } }, "CERT: Ivy Ashdown, 9. Accidental drowning (requested by Society)."),
          hmH("div", { style: { color: "#fde047", marginTop: 6 } }, "ADOPTION MARCH 1999 · Arranged by DI M. HALE:"),
          hmH("div", { style: { color: "#fca5a5" } }, "Silas Ashdown (12) -> ELLIOT SILAS QUILL"),
          hmH("div", { style: { color: "#6ee7b7", marginTop: 6 } }, "2013: New OCU Archivist: Mr. E. Quill."),
        ),
      }),
    finds: [
      "Sallow signed Ivy Ashdown's fake 'accidental' death certificate for the Society.",
      "DI M. Hale arranged the 1999 adoption renaming Silas Ashdown to ELLIOT SILAS QUILL.",
      "Elliot Quill became the Black Archive archivist in your own basement.",
    ],
    q: "Who is behind Gray, Lowe, Ashby, Hythe, and Hollis?",
    opts: [
      "Dr. Sallow's lawyer son Julian",
      "Elliot Silas Quill, your own Black Archive archivist",
      "Commander Hale himself",
    ],
    ans: 1,
    why: "Five crimes, five costumes, one man with every file key in the OCU basement: Silas Ashdown.",
  },
  "f9:monitor": {
    kicker: "SOUND LAB",
    task: "Isolate the last transmission on Room 9's call button.",
    game: (p) =>
      hmH(HmTape, {
        ...p,
        prompt: "Tap the spikes captured on Sallow's bedside call intercom.",
        counterLabel: "VOICES LOGGED",
        doneMsg: "'You signed her name.' Then a child: 'One more, Silas. Then come home. I'll leave the lights on.'",
        clips: [
          { t: 0.16, k: 1, cap: '02:56 · Sallow, weak: "Is that you? Have you come for me at last?"', key: true },
          { t: 0.48, k: 1, cap: '02:57 · Quill, softly: "Not me, Doctor. You signed her name. Watch her before you go."', key: true },
          { t: 0.82, k: 2, cap: '03:02 · ANOMALY: a girl hums: "One more, Silas. Then come home. I\'ll leave the lights on."', key: true },
        ],
      }),
    finds: [
      "Quill told Sallow: 'You signed her name. I thought you should see her before you go.'",
      "At 03:02 a child spoke: 'One more, Silas. Then come home. I'll leave the lights on.'",
    ],
    q: "Who is the 'one more' remaining from the seven adults at St. Brigid's Pond?",
    opts: ["Cordelia Marsh", "Julian Vane", "Priya Lal"],
    ans: 0,
    why: "Six names are dead or crossed off. Only Cordelia Marsh remains, heading back to St. Brigid's millpond.",
  },
};

const HM_LAB_CASES = new Set(["c1", "f1", "f5", "f4", "f7", "f9"]);
function hmLabCfg(caseId, id) {
  return HM_LAB[`${caseId}:${id}`] || (caseId === "c1" ? HM_LAB[id] : null);
}

function HmLab({ caseId, id, ev, sfx, onDone, onClose }) {
  const cfg = hmLabCfg(caseId, id);
  if (!cfg) return null;
  const [phase, setPhase] = hmUS("play");
  const [clean, setClean] = hmUS(true);
  const [pick, setPick] = hmUS(null);
  const snd = (n, ...a) => {
    try {
      sfx(n, ...a);
    } catch (e) {}
  };
  hmUE(() => {
    const k = (e) => {
      if (e.key === "Escape") onClose();
      e.stopPropagation();
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, []);
  const Game = cfg.game;
  const right = pick === cfg.ans;
  return hmH(
    "div",
    {
      role: "dialog",
      "aria-label": cfg.kicker,
      style: {
        position: "fixed",
        inset: 0,
        zIndex: 90,
        background: "rgba(2,3,6,.88)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 12,
        overflowY: "auto",
      },
    },
    hmH("style", null, "@keyframes hmIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}"),
    hmH(
      "div",
      {
        style: {
          width: "100%",
          maxWidth: 560,
          background: HM_C.panel,
          border: `1px solid ${HM_C.line}`,
          borderRadius: 14,
          padding: 16,
          color: HM_C.text,
          animation: "hmIn .25s ease-out",
          userSelect: "none",
          WebkitUserSelect: "none",
          boxShadow: "0 0 40px rgba(16,185,129,.08)",
        },
      },
      hmH(
        "div",
        { style: { display: "flex", alignItems: "center", gap: 8 } },
        hmH(
          "span",
          { style: { fontFamily: HM_MONO, fontSize: 10, letterSpacing: ".2em", color: HM_C.green } },
          cfg.kicker + " · " + ev.method.toUpperCase(),
        ),
        hmH(
          "button",
          {
            onClick: onClose,
            "aria-label": "Close",
            style: { marginLeft: "auto", background: "none", border: "none", color: HM_C.dim, fontSize: 20, cursor: "pointer" },
          },
          "×",
        ),
      ),
      hmH("div", { style: { fontSize: 18, fontWeight: 600, color: "#fff", marginTop: 2 } }, ev.name),
      hmH("div", { style: { fontSize: 13, color: HM_C.dim, margin: "2px 0 12px" } }, phase === "play" ? cfg.task : "What does it mean?"),
      phase === "play" &&
        hmH(Game, {
          sfx: snd,
          onWin: (first) => {
            if (!first) setClean(false);
            setPhase("deduce");
          },
        }),
      phase === "play" &&
        hmH(
          "button",
          { onClick: () => onDone({ skipped: true }), style: { ...hmBtn(), marginTop: 10, fontSize: 10, opacity: 0.7 } },
          "SKIP · QUICK SCAN",
        ),
      phase !== "play" &&
        hmH(
          "div",
          { style: { animation: "hmIn .3s ease-out" } },
          hmH(
            "div",
            {
              style: {
                border: "1px solid rgba(16,185,129,.3)",
                background: "rgba(16,185,129,.05)",
                borderRadius: 10,
                padding: 10,
                marginBottom: 12,
              },
            },
            hmH("div", { style: { fontFamily: HM_MONO, fontSize: 10, letterSpacing: ".2em", color: HM_C.green, marginBottom: 4 } }, "FINDINGS"),
            cfg.finds.map((f, i) => hmH("div", { key: i, style: { fontSize: 13.5, lineHeight: 1.5 } }, "▸ " + f)),
          ),
          hmH("div", { style: { fontSize: 15, color: "#fff", fontWeight: 600, marginBottom: 8 } }, cfg.q),
          cfg.opts.map((o, i) => {
            const done = pick !== null;
            const col = !done ? "#334155" : i === cfg.ans ? HM_C.green : i === pick ? HM_C.red : "#1f2937";
            return hmH(
              "button",
              {
                key: i,
                disabled: done,
                onClick: () => {
                  setPick(i);
                  snd(i === cfg.ans ? "chime" : "fail");
                },
                style: {
                  display: "block",
                  width: "100%",
                  textAlign: "left",
                  marginBottom: 6,
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: `1px solid ${col}`,
                  background: done && i === cfg.ans ? "rgba(16,185,129,.1)" : "#0f141d",
                  color: done && i !== cfg.ans && i !== pick ? HM_C.dim : HM_C.text,
                  fontSize: 14,
                  cursor: done ? "default" : "pointer",
                },
              },
              `${i + 1}. ${o}`,
            );
          }),
          pick !== null &&
            hmH(
              "div",
              { style: { marginTop: 8, animation: "hmIn .3s ease-out" } },
              hmH(
                "div",
                { style: { fontFamily: HM_MONO, fontSize: 12, color: right ? HM_C.greenT : HM_C.red } },
                right ? (clean ? "SHARP. +4% SANITY" : "CORRECT. +2% SANITY") : "WRONG CALL. -3% SANITY",
              ),
              hmH("div", { style: { fontSize: 13.5, lineHeight: 1.5, marginTop: 4 } }, cfg.why),
              hmH("button", { onClick: () => onDone({ right, clean }), style: { ...hmBtn(true), marginTop: 10 } }, "LOG EVIDENCE ▸"),
            ),
        ),
    ),
  );
}
