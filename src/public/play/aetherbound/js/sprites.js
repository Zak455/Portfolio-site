// Aetherbound: hand-drawn pixel sprites that stand in the 3D diorama (the "2.5D pixel art" look).
// Each character owns a tiny canvas that is redrawn only when its drawing changes (pose, frame, facing,
// tool). The canvas is shown on a camera-facing card that is lit by the scene and casts a real shadow.
// Sprites step (walk 8 frames timed to the distance walked, idle 16 with a breath, a blink and a glance, a five-key
// sword swing, and animated cast, heal, dash and hurt poses; slimes hop, wolves gallop, wisps flicker, the stag strides).
(function () {
  const AB = window.AB = window.AB || {};
  const SP = AB.Sprites = {};
  const INK = [42, 29, 26];
  const hex = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const css = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  // a three-step ramp per colour: shadow, body, light
  const ramp = (h) => { const c = hex(h); return [css(mix(c, INK, 0.38)), css(c), css(mix(c, [255, 250, 235], 0.32))]; };

  function card(THREE, w, h, pw, ph) {
    const cv = document.createElement('canvas'); cv.width = pw; cv.height = ph;
    const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.imageSmoothingEnabled = false; // the outline pass reads pixels on every redraw
    const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0);
    const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1, metalness: 0 });
    // keep a sprite from burning out under strong light: cap it near its own drawn colour
    mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = min(outgoingLight, diffuseColor.rgb * 1.45 + totalEmissiveRadiance);\n#include <opaque_fragment>'); };
    mat.customProgramCacheKey = () => 'ab-sprite';
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = false;
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5, side: THREE.DoubleSide });
    mesh.rotation.order = 'YXZ';
    return { cv, ctx, tex, mesh, key: '' };
  }

  // 1 px "selout" outline: every empty pixel touching the drawing takes its neighbour's colour pushed to ink
  function outline(ctx, w, h) {
    const im = ctx.getImageData(0, 0, w, h), d = im.data, src = new Uint8ClampedArray(d);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4; if (src[i + 3] > 0) continue;
      let n = -1;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = (Y * w + X) * 4; if (src[j + 3] > 0) { n = j; break; } }
      if (n < 0) continue;
      d[i] = src[n] * 0.3 + INK[0] * 0.7; d[i + 1] = src[n + 1] * 0.3 + INK[1] * 0.7; d[i + 2] = src[n + 2] * 0.3 + INK[2] * 0.7; d[i + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  }

  // drawing helpers shared by every sprite: a pixel rect, a Bresenham line with a square brush, a filled ellipse
  function pen(g) {
    const P = (x, y, w, h, col) => { if (w <= 0 || h <= 0) return; g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const line = (x0, y0, x1, y1, col, wd = 1) => {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, o = (wd - 1) >> 1;
      let e = dx + dy; g.fillStyle = col;
      for (let n = 0; n < 200; n++) { g.fillRect(x0 - o, y0 - o, wd, wd); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
    };
    const ell = (cx, cy, rx, ry, col) => { for (let y = -ry; y <= ry; y++) { const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.5)) ** 2))); P(cx - hw, cy + y, hw * 2 + 1, 1, col); } };
    return { P, line, ell };
  }
  const tint = (g, w, h, col) => { g.globalCompositeOperation = 'source-atop'; g.fillStyle = col; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; };

  // ------------------------------------------------------------------ people (32 x 48 px)
  // look: { body, trim, hair, skin, pants, boots, belt, eye,
  //         hat: 'hair'|'cap'|'helmet'|'wizard'|'hood'  (old 'long' still means long hair),
  //         style: 'short'|'messy'|'long'|'pigtails'|'bun'|'bald',
  //         outfit: 'tunic'|'dress'|'apron'|'robe'|'armor'|'overalls'|'coat',
  //         beard, cape, bag, staff, capCol, hatCol }
  // state: { dir: 'front'|'side'|'back', flip, frame, pose: 'idle'|'walk'|'atk'|'crouch'|'cast'|'heal'|'dash'|'hurt',
  //          atk (0 wind-up .. 1 follow-through), held: 'wood'|'iron'|'axe', backA, backB, carry, flash }
  const PW = 32, PH = 48, FY = 42;              // FY: bottom row of the boots
  // walk: 8 frames, contact - down - passing - up for each foot. a / b are the two legs: foot offset forward
  // (side view) and how far the foot is lifted; the body dips on each contact and rises as the legs pass
  const WALK = {
    ax: [4, 2, 0, -2, -4, -2, 0, 2], al: [0, 0, 0, 0, 1, 2, 3, 1],
    bx: [-4, -2, 0, 2, 4, 2, 0, -2], bl: [1, 2, 3, 1, 0, 0, 0, 0],
    bob: [1, 1, 0, -1, 1, 1, 0, -1], arm: [-3, -2, 0, 2, 3, 2, 0, -2],
  };
  // frames per cycle, shared with render3d so every caller loops the same counts
  SP.FR = { walk: 8, idle: 16, act: 8, slime: 8, wolf: 8, stag: 8, wisp: 16, dog: 8, cat: 8, golem: 8 };
  // how far (in sprite heights) a character travels per walk cycle, so feet plant instead of sliding
  SP.STRIDE = { person: 1.15, slime: 1.1, wolf: 1.9, stag: 0.9, wisp: 1, dog: 1.6, cat: 1.5, golem: 0.9 };
  const STEEL = ramp('#a3acb6'), GOLD = '#d8b45a', BLUSH = '#e99a8c', MOUTH = '#8a4a3a', RIB = '#e0587a';

  function drawPerson(c, look, st) {
    const g = c.ctx; g.clearRect(0, 0, PW, PH);
    const { P, line } = pen(g), fx = [];
    const B = ramp(look.body), T = ramp(look.trim || '#e8e1d3'), Hh = ramp(look.hair || '#5a3a26'), S = ramp(look.skin || '#f2c8a2');
    const outfit = look.outfit || 'tunic', style = look.style || (look.hat === 'long' ? 'long' : 'short');
    const PN = outfit === 'overalls' ? B : ramp(look.pants || '#5b4a3e'), BOOT = ramp(look.boots || '#4a3428'), BELT = ramp(look.belt || '#6b4a30');
    const EYE = look.eye || '#2a1d1a';
    const dir = st.dir || 'front', side = dir === 'side', back = dir === 'back', front = dir === 'front';
    const pose = st.pose || 'idle', f = st.frame | 0, walk = pose === 'walk', atk = pose === 'atk', crouch = pose === 'crouch';
    const wf = walk ? f % 8 : 0, idf = f % 16, af = f % 8;
    // idle: a slow breath (shoulders lift, head settles), a blink, and now and then a glance aside
    const breath = pose === 'idle' && idf >= 5 && idf < 12 ? 1 : 0;
    const bob = walk ? WALK.bob[wf] : pose === 'idle' ? breath : crouch ? 5 : pose === 'dash' ? 2 : pose === 'hurt' ? 1 + (af % 2) : 0;
    const blink = (pose === 'idle' && idf === 14) || pose === 'heal';
    const glance = pose === 'idle' && idf >= 1 && idf < 4 ? 1 : 0;
    // swing: five keys, wind-up, cocked, strike, follow-through, recover (st.atk steps 0 .. 1 by quarters)
    const q5 = atk ? Math.max(0, Math.min(4, Math.round((st.atk || 0) * 4))) : -1;
    const q = atk ? (q5 <= 1 ? 0 : q5 === 2 ? 1 : 2) : -1;
    const shake = pose === 'hurt' ? (af % 2 ? 1 : -1) : 0;
    const age = look.ageStage;
    const baseOy = age == null ? 7 : (age <= 0 ? 9 : age === 1 ? 7 : age === 2 ? 5 : 4);
    const th = age === 0 ? 10 : age >= 2 ? 13 : 12;
    const oy = baseOy + bob, ty = oy + 15, hip = ty + th;                                   // head top, torso top, hip
    const lean = side ? (pose === 'dash' ? 2 : pose === 'hurt' ? -1 : pose === 'cast' ? 1 : atk ? [-1, -1, 2, 1, 0][q5] : walk ? (wf % 4 === 3 ? 1 : 0) : 0) : 0;  // upper body lean (side view)
    const armSw = walk ? WALK.arm[wf] : 0;
    const longSkirt = outfit === 'robe', skirt = outfit === 'dress' || outfit === 'apron' || longSkirt;

    // ---- pieces
    const weapon = (kind, hx, hy, tx, tyy) => {
      const L = Math.hypot(tx - hx, tyy - hy) || 1, ux = (tx - hx) / L, uy = (tyy - hy) / L, nx = -uy, ny = ux;
      if (kind === 'axe') {
        line(hx - ux * 2, hy - uy * 2, tx, tyy, '#7a5238', 1);
        const ax = tx - ux * 2, ay = tyy - uy * 2;
        line(ax + nx, ay + ny, ax + nx * 4, ay + ny * 4, STEEL[1], 3); line(ax + nx * 5 - ux, ay + ny * 5 - uy, ax + nx * 5 + ux * 2, ay + ny * 5 + uy * 2, '#e4e8ec', 1);
      } else {
        const bl = kind === 'steel' ? ['#f5f8fc', '#7a8a9c'] : kind === 'iron' ? ['#eef1f4', '#959ca4'] : ['#dcae72', '#a07648'];
        const gx = hx + ux * 2, gy = hy + uy * 2;
        line(gx + nx, gy + ny, tx + nx * 0.4 - ux, tyy + ny * 0.4 - uy, bl[1], 1); line(gx, gy, tx, tyy, bl[0], 1);
        line(gx - nx * 2, gy - ny * 2, gx + nx * 2, gy + ny * 2, kind === 'steel' ? '#c8323c' : kind === 'iron' ? GOLD : '#7a5238', 1);
        line(hx - ux, hy - uy, hx, hy, '#5a3a26', 1);
      }
    };
    const hand = (x, y) => P(x - 1, y - 1, 3, 3, S[1]);
    const arm = (sx, sy, hx, hy, col) => { line(sx, sy, hx, hy, col, 3); hand(hx, hy); };
    const backItem = (tool) => {
      if (!tool) return;
      if (tool === 'axe') {
        if (front) { line(25, ty - 4, 24, ty + 8, '#7a5238', 1); P(25, ty - 5, 3, 3, STEEL[1]); }
        else if (side) { line(9, ty + 1, 11, ty + 13, '#7a5238', 1); P(7, ty, 3, 3, STEEL[1]); }
        else { line(9, ty - 3, 12, ty + 11, '#7a5238', 1); P(7, ty - 4, 3, 3, STEEL[1]); }
        return;
      }
      const sh = ['#7a5238', '#5a3a26'];
      const guardCol = tool === 'steel' ? '#c8323c' : tool === 'iron' ? GOLD : '#7a5238';
      if (front) { line(8, ty - 3, 9, ty + 1, sh[1], 2); P(7, ty - 4, 4, 1, guardCol); }
      else if (side) { line(10, ty - 2, 8, ty + 12, sh[0], 2); P(9, ty - 3, 3, 1, guardCol); }
      else { line(23, ty - 3, 11, ty + 13, sh[0], 2); line(24, ty - 2, 12, ty + 14, sh[1], 1); P(22, ty - 4, 4, 1, guardCol); }
    };
    const cape = (behind) => {
      if (!look.cape) return;
      const C = ramp(look.cape), fl = walk ? (wf % 3 === 0 ? 0 : 1) : 0;
      if (back && !behind) { P(8, ty - 1, 16, 17 - fl, C[1]); P(8, ty - 1, 16, 1, C[2]); for (const x of [11, 16, 20]) P(x, ty + 3, 1, 12 - fl, C[0]); P(8, ty + 15 - fl, 16, 1, C[0]); }
      else if (front && behind) { P(7, ty, 2, 15, C[0]); P(23, ty, 2, 15, C[0]); }
      else if (side && behind) { P(7 - fl, ty, 4, 15, C[1]); P(7 - fl, ty, 1, 15, C[0]); P(7 - fl, ty + 14, 4, 1, C[0]); }
    };

    const legs = () => {
      if (longSkirt) { // only boot tips show under a robe
        if (side) { const s = walk ? WALK.ax[wf] : 0; P(14 + s, FY - 1, 5, 2, BOOT[1]); P(14 - s, FY - 1, 4, 2, BOOT[0]); }
        else { const l = walk ? WALK.al[wf] : 0, r = walk ? WALK.bl[wf] : 0; P(11, FY - 1 - l, 4, 2, BOOT[1]); P(17, FY - 1 - r, 4, 2, BOOT[1]); }
        return;
      }
      if (crouch) {
        if (side) { line(14, hip, 19, hip, PN[1], 3); line(19, hip, 18, FY - 2, PN[1], 3); P(17, FY - 2, 5, 3, BOOT[1]); P(12, FY - 2, 5, 3, BOOT[0]); }
        else { P(8, hip - 1, 6, FY - 2 - hip + 1, PN[1]); P(18, hip - 1, 6, FY - 2 - hip + 1, PN[1]); P(8, FY - 2, 6, 3, BOOT[1]); P(18, FY - 2, 6, 3, BOOT[1]); }
        return;
      }
      if (side) {
        let ax = walk ? WALK.ax[wf] : 0, bx = walk ? WALK.bx[wf] : 0, al = walk ? WALK.al[wf] : 0, bl = walk ? WALK.bl[wf] : 0;
        if (pose === 'dash') { ax = -5; bx = 4; al = 1; bl = 2; }
        else if (atk) { const k = [[-2, 2], [-3, 3], [4, -4], [4, -3], [2, -2]][q5]; ax = k[0]; bx = k[1]; }
        else if (pose === 'cast') { ax = 3; bx = -3; }
        else if (pose === 'hurt') { ax = 2; bx = -1; }
        // thigh and shin: a lifted leg bends its knee forward, a planted one stays nearly straight
        const leg = (dx, lift, col, bc) => {
          const bot = FY - 3 - lift, x0 = 14, ky = Math.round((hip + bot) / 2) + 1;
          const kx = x0 + Math.round(dx * 0.45) + (lift > 0 ? Math.min(3, lift + 1) : 0);
          for (let y = hip; y <= bot; y++) {
            const x = y <= ky ? x0 + (kx - x0) * (y - hip) / Math.max(1, ky - hip) : kx + (x0 + dx - kx) * (y - ky) / Math.max(1, bot - ky);
            P(Math.round(x), y, 3, 1, col);
          }
          if (lift >= 2) { P(x0 + dx - 1, bot + 1, 4, 3, bc); P(x0 + dx + 3, bot + 2, 1, 2, bc); P(x0 + dx - 1, bot + 1, 4, 1, BOOT[2]); }   // toe drops while the foot swings
          else { P(x0 + dx - 1, bot + 1, 5, 3, bc); P(x0 + dx + 4, bot + 3, 1, 1, bc); P(x0 + dx - 1, bot + 1, 5, 1, BOOT[2]); }
        };
        leg(bx, bl, PN[0], BOOT[0]); leg(ax, al, PN[1], BOOT[1]);
      } else {
        // front / back: a stepping foot lifts and tucks in a pixel; the planted one takes the weight
        const l = walk ? WALK.al[wf] : 0, r = walk ? WALK.bl[wf] : 0;
        const spread = (atk && q5 >= 2) || pose === 'hurt' || pose === 'dash' ? 1 : 0;
        const lx = 11 - spread + (l >= 2 ? 1 : 0), rx = 17 + spread - (r >= 2 ? 1 : 0);
        P(lx, hip, 4, FY - 2 - hip - l, PN[1]); P(lx, hip, 1, FY - 2 - hip - l, PN[0]);
        P(rx, hip, 4, FY - 2 - hip - r, PN[1]); P(rx + 3, hip, 1, FY - 2 - hip - r, PN[0]);
        if (l >= 2) P(lx, FY - 4 - l, 4, 1, PN[0]);   // knee crease on the lifted leg
        if (r >= 2) P(rx, FY - 4 - r, 4, 1, PN[0]);
        P(lx - 1, FY - 2 - l, 5, 3, BOOT[1]); P(lx - 1, FY - 2 - l, 5, 1, BOOT[2]);
        P(rx, FY - 2 - r, 5, 3, BOOT[1]); P(rx, FY - 2 - r, 5, 1, BOOT[2]);
      }
    };

    const torso = () => {
      const tx = side ? 11 : 10, tw = side ? 10 : 12;
      // skirts and robes flare from the waist (or chest, for a robe) over the legs
      if (skirt) {
        const top = longSkirt ? ty + 2 : ty + 8, bot = longSkirt ? FY - 1 : FY - 4, sway = walk ? Math.sign(WALK.ax[wf]) : 0;
        for (let y = top; y <= bot; y++) {
          const k = Math.floor((y - top) / (longSkirt ? 4 : 3)), x0 = tx - k + (y > bot - 3 ? sway : 0), w = tw + 2 * k;
          P(x0, y, w, 1, B[1]); P(x0, y, 1, 1, B[0]); P(x0 + w - 1, y, 1, 1, B[0]);
          if (!side && (y - top) % 4 === 2) { P(x0 + 3, y, 1, 1, B[0]); P(x0 + w - 4, y, 1, 1, B[0]); }
        }
        const kb = Math.floor((bot - top) / (longSkirt ? 4 : 3));
        P(tx - kb + sway, bot, tw + 2 * kb, 1, T[1]);
        if (longSkirt && front) P(15, ty + 3, 2, bot - ty - 3, T[1]);
      }
      P(tx, ty, tw, th, B[1]); P(tx + 1, ty - 1, tw - 2, 1, B[1]);
      if (age >= 3 && !side) { P(tx - 1, ty + 1, 1, 5, B[0]); P(tx + tw, ty + 1, 1, 5, B[0]); }
      if (side) { P(tx, ty, 1, th, B[0]); P(tx + tw - 1, ty + 1, 1, Math.min(6, th - 2), B[2]); }
      else { P(tx, ty, 1, th, B[0]); P(tx + tw - 1, ty, 1, th, B[0]); if (front) P(tx + 2, ty + 1, 2, Math.min(6, th - 2), B[2]); }
      if (outfit === 'armor') {
        if (back) { P(tx + 1, ty, tw - 2, 8, STEEL[1]); P(tx + 1, ty, tw - 2, 1, STEEL[2]); }
        else {
          P(tx + 1, ty, tw - 2, 8, STEEL[1]); P(tx + 2, ty + 1, 2, 5, STEEL[2]); P(tx + 1, ty + 7, tw - 2, 1, STEEL[0]);
          if (front) { P(14, ty + 1, 4, 10, B[1]); P(14, ty + 1, 4, 1, T[1]); P(15, ty + 3, 2, 2, GOLD); }
        }
        P(tx, ty + 9, tw, 3, STEEL[0]); for (let x = tx; x < tx + tw; x += 2) P(x, ty + 10, 1, 1, STEEL[1]);
        if (!side) { P(tx - 3, ty - 1, 5, 4, STEEL[1]); P(tx - 3, ty - 1, 5, 1, STEEL[2]); P(tx + tw - 2, ty - 1, 5, 4, STEEL[1]); P(tx + tw - 2, ty - 1, 5, 1, STEEL[2]); }
        else { P(tx + 2, ty - 1, 6, 4, STEEL[1]); P(tx + 2, ty - 1, 6, 1, STEEL[2]); }
      } else if (outfit === 'overalls') {
        const Sh = T; P(tx, ty, tw, 4, Sh[1]); if (side) P(tx, ty, 1, 4, Sh[0]); else { P(tx, ty, 1, 4, Sh[0]); P(tx + tw - 1, ty, 1, 4, Sh[0]); }
        if (front) { P(tx + 2, ty, 1, 4, B[0]); P(tx + tw - 3, ty, 1, 4, B[0]); P(tx + 3, ty + 4, tw - 6, 3, B[2]); P(tx + 3, ty + 4, 1, 1, GOLD); P(tx + tw - 4, ty + 4, 1, 1, GOLD); }
        else if (back) { line(tx + 2, ty, tx + tw - 3, ty + 4, B[0]); line(tx + tw - 3, ty, tx + 2, ty + 4, B[0]); }
      } else {
        // collar, belt, hem
        if (front) { P(14, ty, 4, 1, T[1]); P(15, ty, 2, 2, S[0]); P(13, ty + 1, 1, 1, T[1]); P(18, ty + 1, 1, 1, T[1]); }
        if (outfit === 'coat') { P(tx, ty, tw, 2, T[0]); if (front) { P(15, ty + 2, 2, th - 2, B[0]); P(14, ty + 4, 1, 1, GOLD); P(14, ty + 7, 1, 1, GOLD); } }
        if (!skirt || outfit === 'apron' || outfit === 'dress') {
          if (outfit !== 'coat' && !longSkirt) { const by = ty + th - 5; P(tx, by, tw, 2, BELT[1]); P(tx, by, tw, 1, BELT[2]); if (front) P(15, by, 2, 2, GOLD); }
        }
        if (!skirt) P(tx, ty + th - 1, tw, 1, T[1]);
        if (outfit === 'coat') P(tx, ty + th - 1, tw, 3, B[1]), P(tx, ty + th + 1, tw, 1, B[0]);
      }
      if (look.scarf) {
        const SC = ramp(look.scarf);
        P(tx - (side ? 0 : 1), ty, tw + (side ? 1 : 2), 2, SC[1]);
        P(front ? 12 : side ? 12 : 17, ty + 2, 2, 4, SC[0]);
      }
      if (look.redGlint) {
        P(front ? 12 : side ? 16 : 15, ty + 3, 2, 1, '#c8323c');
        P(side ? 18 : 20, ty + 2, 1, 2, '#e85060');
      }
      if (outfit === 'apron' && !back) {
        if (front) { P(12, ty + 2, 8, 5, T[1]); P(13, ty + 9, 6, FY - 6 - ty - 9, T[1]); P(13, ty + 9, 1, FY - 6 - ty - 9, T[0]); P(12, ty + 2, 8, 1, T[2]); }
        else P(tx + tw - 2, ty + 3, 3, FY - 6 - ty - 3, T[1]);
      }
      if (look.bag) {
        const Bg = ramp(look.bag);
        if (front) { line(11, ty, 20, ty + 8, Bg[0], 1); P(18, ty + 8, 5, 4, Bg[1]); P(18, ty + 8, 5, 1, Bg[2]); P(20, ty + 9, 1, 1, GOLD); }
        else if (side) { P(12, ty + 7, 4, 4, Bg[1]); P(12, ty + 7, 4, 1, Bg[2]); line(13, ty, 15, ty + 7, Bg[0], 1); }
        else line(20, ty, 11, ty + 8, Bg[0], 1);
      }
      if (!back) P(side ? 15 : 14, ty - 1, side ? 3 : 4, 1, S[0]);   // neck
    };

    // arms (and anything held) for the current pose; `near` false draws the far arm in side view
    const arms = (near) => {
      const held = st.held, Bc = B, sl = outfit === 'robe' ? 4 : 3;
      if (side) {
        const sx = 16, sy = ty + 1;
        if (!near) { // far arm, mostly hidden behind the body
          if (pose === 'heal') arm(sx - 1, sy, sx - 3, ty - 6, Bc[0]);
          else if (atk || pose === 'cast' || pose === 'dash') arm(sx - 1, sy, sx - 4, ty + 7, Bc[0]);
          else arm(sx - 1, sy, sx - 1 - armSw, ty + 8 - (Math.abs(armSw) >= 3 ? 1 : 0), Bc[0]);
          return;
        }
        if (atk) {
          const H = [[12, ty - 4, 8, ty - 15], [10, ty - 5, 4, ty - 14], [24, ty + 3, 31, ty + 1], [23, ty + 9, 30, ty + 15], [20, ty + 9, 25, ty + 16]][q5];
          arm(sx, sy, H[0], H[1], Bc[1]);
          if (held) weapon(held, H[0], H[1], held === 'axe' ? H[0] + (H[2] - H[0]) * 0.8 : H[2], held === 'axe' ? H[1] + (H[3] - H[1]) * 0.8 : H[3]);
          if (q5 === 2 && held) fx.push(() => { arc(sx, sy, 15, -2.2, 0.5, '#f4f8ff', '#bfd8ff'); arc(sx, sy, 13, -1.6, 0.3, '#bfd8ff', null); });
          if (q5 === 3 && held) fx.push(() => arc(sx, sy, 15, -0.3, 1.0, '#dfe9ff', null));
          return;
        }
        if (pose === 'cast') { arm(sx, sy, 25, ty + 3, Bc[1]); fx.push(() => orb(27, ty + 3, '#e8f7ff', '#7cc6ff')); return; }
        if (pose === 'heal') { arm(sx, sy, 19, ty - 7, Bc[1]); fx.push(() => sparkles([[19, ty - 9], [22, ty - 5], [16, ty - 12], [24, ty - 10]], '#d8ffc0', '#7fd36a')); return; }
        if (pose === 'hurt') { arm(sx, sy, 11, ty + 4, Bc[1]); return; }
        if (pose === 'dash') { arm(sx, sy, 10, ty + 7, Bc[1]); fx.push(() => { [[ty + 1, 6], [ty + 6, 8], [ty + 11, 5], [oy + 5, 4], [FY - 2, 5]].forEach(([y, l], i) => { const o = (af * 2 + i * 3) % 5; P(o - 1, y, l - (o >> 1), 1, i % 2 ? '#e8f7ff' : '#bfe8ff'); }); P(4 - (af % 3), FY, 2, 1, '#d8ccb0'); P(1 - (af % 3), FY - 1, 2, 1, '#d8ccb0'); }); return; }
        if (crouch) { arm(sx, sy, 21, ty + 11, Bc[1]); return; }
        if (st.carry === 'baby') { arm(sx, sy, 21, ty + 6, Bc[1]); const Pk = ramp('#f2a7c0'); P(16, ty + 3, 8, 5, Pk[1]); P(16, ty + 3, 8, 1, Pk[2]); P(21, ty + 3, 3, 3, S[1]); return; }
        if (st.carry === 'phone') { arm(sx, sy, 21, ty + 5, Bc[1]); P(21, ty + 2, 3, 5, '#2a2f3a'); P(22, ty + 3, 2, 3, '#eef8ff'); return; }
        if (st.carry === 'umbrella') { arm(sx, sy, 21, ty + 3, Bc[1]); return; }
        if (look.staff) { arm(sx, sy, 22, ty + 6, Bc[1]); staff(23, ty + 6); return; }   // planted out in front, clear of the face
        const hx = sx + armSw, hy = ty + 8 - (Math.abs(armSw) >= 3 ? 1 : 0) - breath;
        arm(sx, sy, hx, hy, Bc[1]);
        if (held) weapon(held, hx, hy, hx + 6, hy + 6);
        return;
      }
      // front / back: two arms
      const L = [8, ty + 1], R = [23, ty + 1], mir = back ? -1 : 1;
      const both = (lx, ly, rx, ry) => { arm(L[0], L[1], lx, ly, Bc[back ? 1 : 0]); arm(R[0], R[1], rx, ry, Bc[back ? 0 : 1]); };
      if (atk) {
        const Hs = front ? [[25, ty - 4, 27, ty - 15], [26, ty - 6, 29, ty - 15], [20, ty + 6, 9, ty + 13], [16, ty + 9, 7, ty + 17], [18, ty + 10, 13, ty + 18]]
          : [[24, ty - 4, 24, ty - 15], [25, ty - 6, 26, ty - 15], [16, ty - 4, 6, ty - 10], [9, ty + 5, 3, ty + 13], [11, ty + 8, 6, ty + 15]];
        const H = Hs[q5]; arm(L[0], L[1], q5 === 2 ? 6 : 8, ty + 9, Bc[0]); arm(R[0], R[1], H[0], H[1], Bc[1]);
        if (held) weapon(held, H[0], H[1], held === 'axe' ? H[0] + (H[2] - H[0]) * 0.8 : H[2], held === 'axe' ? H[1] + (H[3] - H[1]) * 0.8 : H[3]);
        if (q5 === 2 && held) fx.push(() => front ? arc(R[0], R[1], 13, -1.25, 2.5, '#f4f8ff', '#bfd8ff') : arc(16, ty + 2, 13, -0.3, -2.9, '#f4f8ff', '#bfd8ff'));
        if (q5 === 3 && held) fx.push(() => front ? arc(R[0], R[1], 13, 1.0, 2.6, '#dfe9ff', null) : arc(16, ty + 2, 13, -1.8, -3.0, '#dfe9ff', null));
        return;
      }
      if (pose === 'cast') { arm(L[0], L[1], 8, ty + 9, Bc[0]); arm(R[0], R[1], 20, ty + 7, Bc[1]); fx.push(() => orb(back ? 21 : 20, back ? ty + 2 : ty + 6, '#e8f7ff', '#7cc6ff')); return; }
      if (pose === 'heal') { both(5, ty - 6, 26, ty - 6); fx.push(() => sparkles([[5, ty - 9], [26, ty - 9], [3, ty - 3], [28, ty - 2], [16, oy - 3]], '#d8ffc0', '#7fd36a')); return; }
      if (pose === 'hurt') { both(4, ty + 3, 27, ty + 3); return; }
      if (crouch) { both(8, ty + 10, 23, ty + 10); return; }
      if (st.carry === 'baby' && front) { both(11, ty + 7, 20, ty + 7); const Pk = ramp('#f2a7c0'); P(11, ty + 4, 10, 5, Pk[1]); P(11, ty + 4, 10, 1, Pk[2]); P(11, ty + 8, 10, 1, Pk[0]); P(13, ty + 4, 4, 3, S[1]); return; }
      if (st.carry === 'phone' && front) { both(14, ty + 7, 18, ty + 7); P(14, ty + 3, 4, 6, '#2a2f3a'); P(15, ty + 4, 2, 4, '#eef8ff'); return; }
      if (st.carry === 'umbrella') { arm(L[0], L[1], 8, ty + 9, Bc[back ? 1 : 0]); arm(R[0], R[1], 23, ty + 3, Bc[back ? 0 : 1]); return; }
      void mir;
      // arms swing against the legs: the forward hand comes in front of the body and rides up, the back one trails out
      const ls = back ? -armSw : armSw, rs = -ls;
      const swingArm = (S0, s, col, dark, side) => {
        const fwd = s > 0 ? s : 0, bk = s < 0 ? -s : 0, hx = S0[0] - side * Math.round(fwd * 0.7) + side * (bk >= 3 ? 1 : 0), hy = S0[1] + 9 - Math.round(fwd * 0.6) - breath;
        for (let y = S0[1]; y < hy; y++) { const k = (y - S0[1]) / Math.max(1, hy - S0[1]), x = Math.round(S0[0] + (hx - S0[0]) * k); P(x - 1, y, sl, 1, col); P(side < 0 ? x - 1 : x + 1, y, 1, 1, dark); }
        hand(hx, hy); return [hx, hy];
      };
      const lh = swingArm(L, ls, Bc[0], Bc[0], -1), rh = swingArm(R, rs, Bc[1], Bc[0], 1);
      const rw = rh[1] - R[1] - 9;
      if (st.held && !back) weapon(st.held, rh[0], rh[1] + 1, rh[0] + 3, rh[1] + 10);
      void lh; void rw;
      if (st.held && back) weapon(st.held, L[0], L[1] + 10, L[0] - 3, L[1] + 19);
      if (look.staff) staff(back ? L[0] - 2 : R[0] + 2, R[1] + 9);
    };
    const staff = (x, hy) => { line(x, hy - 18, x, FY, '#6b4a2e', 1); P(x - 1, hy - 21, 3, 3, '#9fd8ff'); fx.push(() => { P(x, hy - 22, 1, 1, '#ffffff'); }); };
    const arc = (cx, cy, r, a0, a1, c0, c1) => { const n = Math.ceil(Math.abs(a1 - a0) * r * 1.5); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, k = i / n; P(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1, 1, c0); if (c1 && k > 0.25) P(cx + Math.cos(a) * (r - 1), cy + Math.sin(a) * (r - 1), 1, 1, c1); } };
    // the mana orb swells and shrinks, with two motes circling it
    const orb = (x, y, c0, c1) => {
      const big = af % 4 === 1 || af % 4 === 2;
      if (big) { P(x - 2, y - 3, 5, 7, c1); P(x - 3, y - 2, 7, 5, c1); P(x - 1, y - 2, 3, 5, c0); P(x - 2, y - 1, 5, 3, c0); }
      else { P(x - 1, y - 2, 3, 5, c1); P(x - 2, y - 1, 5, 3, c1); P(x - 1, y - 1, 3, 3, c0); }
      for (const o of [0, Math.PI]) { const a = af / 8 * 6.283 + o; P(x + Math.round(Math.cos(a) * 5), y + Math.round(Math.sin(a) * 3), 1, 1, o ? c1 : c0); }
    };
    // healing sparkles drift upward and twinkle in turn
    const sparkles = (pts, c0, c1) => pts.forEach(([x, y], i) => {
      const yy = y - ((af + i * 3) % 6), on = (af + i) % 3 !== 0;
      if (on) { P(x, yy - 1, 1, 3, c1); P(x - 1, yy, 3, 1, c1); P(x, yy, 1, 1, c0); } else P(x, yy, 1, 1, c1);
    });

    // ---- head
    const head = () => {
      const R = look.beard ? ramp(look.beard) : null;
      if (back) {
        const bald = style === 'bald';
        P(10, oy, 12, 14, bald ? S[1] : Hh[1]); P(9, oy + 1, 14, 12, bald ? S[1] : Hh[1]);
        if (bald) { P(9, oy + 6, 14, 6, Hh[1]); P(12, oy + 1, 4, 1, S[2]); }
        else { P(11, oy, 6, 1, Hh[2]); P(10, oy + 12, 12, 2, Hh[0]); for (const x of [12, 16, 19]) P(x, oy + 3, 1, 7, Hh[0]); }
        P(8, oy + 7, 1, 3, S[0]); P(23, oy + 7, 1, 3, S[0]);
        if (style === 'long') { P(9, oy + 12, 14, 9, Hh[1]); P(9, oy + 20, 14, 1, Hh[0]); P(13, oy + 13, 1, 7, Hh[0]); P(18, oy + 13, 1, 7, Hh[0]); }
        if (style === 'pigtails') { for (const x of [5, 24]) { P(x, oy + 6, 3, 10, Hh[1]); P(x, oy + 15, 3, 1, Hh[0]); P(x, oy + 5, 3, 2, RIB); } }
        if (style === 'bun') { P(13, oy - 3, 6, 4, Hh[1]); P(14, oy - 3, 3, 1, Hh[2]); }
        if (R) { P(9, oy + 11, 2, 3, R[1]); P(21, oy + 11, 2, 3, R[1]); }
        return;
      }
      if (side) {
        P(10, oy, 12, 14, S[1]); P(9, oy + 1, 14, 12, S[1]); P(10, oy + 13, 11, 1, S[0]);
        P(23, oy + 7, 1, 2, S[1]); P(23, oy + 8, 1, 1, S[0]);
        eyes([18]);
        P(19, oy + 10, 2, 1, BLUSH);
        P(20, oy + 11, 2, pose === 'hurt' || q === 1 ? 2 : 1, MOUTH);
        if (R) { P(16, oy + 9, 7, 4, R[1]); P(15, oy + 12, 7, 3, R[1]); P(17, oy + 14, 4, 2, R[0]); P(19, oy + 9, 4, 1, R[2]); P(21, oy + 11, 2, 1, R[0]); }
        // hair: crown and back of the head
        if (style !== 'bald') {
          P(9, oy - 1, 13, 5, Hh[1]); P(9, oy, 7, 10, Hh[1]); P(18, oy + 4, 4, 1, Hh[1]); P(11, oy - 1, 6, 1, Hh[2]); P(9, oy + 9, 7, 1, Hh[0]); P(12, oy + 2, 1, 5, Hh[0]);
          if (style === 'messy') { P(11, oy - 2, 2, 1, Hh[1]); P(15, oy - 3, 2, 2, Hh[1]); P(19, oy - 2, 2, 1, Hh[1]); P(20, oy + 4, 2, 2, Hh[1]); P(8, oy + 3, 1, 3, Hh[1]); }
          if (style === 'long') { P(8, oy + 2, 7, 18, Hh[1]); P(8, oy + 19, 7, 1, Hh[0]); P(11, oy + 10, 1, 8, Hh[0]); }
          if (style === 'pigtails') { P(6, oy + 6, 3, 10, Hh[1]); P(6, oy + 15, 3, 1, Hh[0]); P(6, oy + 5, 3, 2, RIB); }
          if (style === 'bun') { P(8, oy - 3, 6, 5, Hh[1]); P(9, oy - 3, 3, 1, Hh[2]); }
        } else { P(9, oy + 5, 6, 5, Hh[1]); P(13, oy + 1, 4, 1, S[2]); }
        P(14, oy + 6, 2, 3, S[0]); P(14, oy + 6, 1, 3, S[1]);    // ear
        return;
      }
      // front
      P(10, oy, 12, 14, S[1]); P(9, oy + 1, 14, 12, S[1]); P(10, oy + 13, 12, 1, S[0]); P(9, oy + 12, 1, 1, S[0]); P(22, oy + 12, 1, 1, S[0]);
      P(8, oy + 7, 1, 3, S[0]); P(23, oy + 7, 1, 3, S[0]);
      eyes([12, 17]);
      P(10, oy + 10, 2, 1, BLUSH); P(20, oy + 10, 2, 1, BLUSH);
      P(15, oy + 11, 2, pose === 'hurt' || q === 1 ? 2 : 1, MOUTH);
      if (R) { P(9, oy + 9, 14, 4, R[1]); P(10, oy + 13, 12, 2, R[1]); P(12, oy + 15, 8, 1, R[0]); P(12, oy + 10, 8, 1, R[2]); P(15, oy + 11, 2, 1, R[0]); P(9, oy + 9, 1, 4, R[0]); P(22, oy + 9, 1, 4, R[0]); }
      if (style === 'bald') { P(8, oy + 4, 2, 5, Hh[1]); P(22, oy + 4, 2, 5, Hh[1]); P(12, oy + 1, 4, 1, S[2]); return; }
      P(10, oy - 1, 12, 1, Hh[1]); P(9, oy, 14, 4, Hh[1]); P(12, oy - 1, 5, 1, Hh[2]); P(11, oy, 3, 1, Hh[2]);
      P(9, oy + 4, 2, 4, Hh[1]); P(21, oy + 4, 2, 4, Hh[1]);
      if (style === 'messy') {
        P(10, oy - 2, 2, 1, Hh[1]); P(14, oy - 3, 2, 2, Hh[1]); P(19, oy - 2, 2, 1, Hh[1]); P(21, oy - 1, 2, 1, Hh[1]);
        P(11, oy + 4, 2, 2, Hh[1]); P(14, oy + 4, 1, 1, Hh[1]); P(16, oy + 4, 2, 2, Hh[1]); P(19, oy + 4, 2, 1, Hh[1]); P(8, oy + 2, 1, 3, Hh[1]); P(23, oy + 2, 1, 3, Hh[1]);
      } else if (style === 'long') {
        P(9, oy + 4, 4, 1, Hh[1]); P(19, oy + 4, 4, 1, Hh[1]); P(15, oy, 1, 4, Hh[0]);
        P(7, oy + 2, 3, 19, Hh[1]); P(22, oy + 2, 3, 19, Hh[1]); P(9, oy + 4, 1, 17, Hh[0]); P(22, oy + 4, 1, 17, Hh[0]); P(7, oy + 20, 3, 1, Hh[0]); P(22, oy + 20, 3, 1, Hh[0]);
      } else {
        P(10, oy + 4, 3, 1, Hh[1]); P(14, oy + 4, 2, 1, Hh[1]); P(18, oy + 4, 4, 1, Hh[1]); P(9, oy + 3, 14, 1, Hh[0]);
        if (style === 'pigtails') { for (const x of [5, 24]) { P(x, oy + 6, 3, 10, Hh[1]); P(x, oy + 15, 3, 1, Hh[0]); P(x + 1, oy + 8, 1, 6, Hh[2]); P(x, oy + 5, 3, 2, RIB); } }
        if (style === 'bun') { P(13, oy - 4, 6, 4, Hh[1]); P(14, oy - 4, 3, 1, Hh[2]); }
      }
    };
    // eyes at x (one for side view, two for front); blink, hurt squint, determined brows on attack
    const eyes = (xs) => {
      xs.forEach((x, i) => {
        const browY = oy + 5, mirror = xs.length === 2 && i === 1;
        if (pose === 'hurt') { const a = mirror ? 2 : 0, b = mirror ? 0 : 2; P(x + a, oy + 7, 1, 1, EYE); P(x + 1, oy + 8, 1, 1, EYE); P(x + a, oy + 9, 1, 1, EYE); void b; }
        else if (blink) P(x, oy + 9, 3, 1, EYE);
        else { const gx = xs.length === 2 ? x + glance : x; P(gx, oy + 7, 3, 3, EYE); P(mirror ? gx + 1 : gx, oy + 7, 1, 1, '#ffffff'); P(mirror ? gx : gx + 2, oy + 9, 1, 1, '#4a3a38'); }
        if (atk || pose === 'cast') { P(x, browY + (mirror ? 1 : 0), 2, 1, Hh[0]); P(x + 2, browY + (mirror ? 0 : 1), 1, 1, Hh[0]); }
        else P(x, browY, 3, 1, style === 'bald' && look.beard ? ramp(look.beard)[0] : Hh[0]);
      });
    };
    const hat = () => {
      const h = look.hat;
      if (h === 'cap') {
        const C = ramp(look.capCol || look.body);
        P(9, oy - 2, 14, 5, C[1]); P(10, oy - 3, 12, 1, C[1]); P(11, oy - 3, 6, 1, C[2]); P(9, oy + 2, 14, 1, C[0]);
        if (front) P(8, oy + 3, 16, 1, C[0]); else if (side) P(19, oy + 2, 6, 2, C[0]);
      } else if (h === 'helmet') {
        P(9, oy - 2, 14, 6, STEEL[1]); P(10, oy - 3, 12, 1, STEEL[2]); P(11, oy - 2, 4, 1, STEEL[2]); P(8, oy + 3, 16, 1, STEEL[0]);
        if (front) P(15, oy + 4, 2, 4, STEEL[1]); else if (side) P(21, oy + 3, 2, 4, STEEL[1]);
        const pl = look.cape || '#b23a3a'; if (side) P(9, oy - 6, 6, 4, pl); else P(14, oy - 7, 4, 5, pl);
      } else if (h === 'wizard') {
        const W = ramp(look.hatCol || look.body);
        P(5, oy + 1, 22, 2, W[0]); P(8, oy - 1, 16, 2, W[1]);
        if (side) { P(9, oy - 3, 11, 2, W[1]); P(8, oy - 5, 8, 2, W[1]); P(6, oy - 7, 6, 2, W[1]); P(4, oy - 7, 2, 1, W[2]); }
        else { P(10, oy - 3, 12, 2, W[1]); P(12, oy - 5, 9, 2, W[1]); P(15, oy - 7, 6, 2, W[1]); P(19, oy - 7, 3, 1, W[2]); P(12, oy - 4, 2, 1, W[2]); }
        P(8, oy, 16, 1, GOLD); if (!back) P(side ? 12 : 17, oy - 3, 1, 1, GOLD);
      } else if (h === 'hood') {
        P(8, oy - 2, 16, 6, B[0]); P(9, oy - 3, 14, 1, B[0]);
        if (front) { P(7, oy + 1, 3, 13, B[0]); P(22, oy + 1, 3, 13, B[0]); P(9, oy + 3, 14, 1, B[1]); }
        else if (side) { P(7, oy, 8, 14, B[0]); P(18, oy + 3, 5, 1, B[1]); }
        else P(8, oy, 16, 15, B[0]);
      }
    };

    // ---- compose, back to front
    if (shake) g.translate(shake, 0);
    if (side) g.translate(lean, 0);
    cape(true);
    if (!back) { backItem(st.backA); backItem(st.backB); }
    if (side) arms(false);
    if (side) g.translate(-lean, 0);
    legs();
    if (side) g.translate(lean, 0);
    torso();
    if (back) { cape(false); backItem(st.backA); backItem(st.backB); }
    head(); hat();
    arms(true);
    if (side) g.translate(-lean, 0);
    if (st.flash) tint(g, PW, PH, 'rgba(255,255,255,0.75)');
    if (pose === 'hurt') tint(g, PW, PH, af % 2 ? 'rgba(255,80,80,0.32)' : 'rgba(255,80,80,0.16)');
    outline(g, PW, PH);
    if (side) g.translate(lean, 0);
    fx.forEach(fn => fn());
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ------------------------------------------------------------------ slime (32 x 24 px)
  // a glossy blob of gel with a darker rim, a lit core, drifting specks and a wet highlight.
  // moving, it hops in 8 frames: squat, spring up tall and thin, hang at the top, drop, splat wide, settle.
  // sitting, it jiggles in a slow wave, a bubble rises through it, the shine slides, and it blinks (16 frames)
  const HOP = { w: [5, -4, -3, -1, -2, 7, 3, 0], h: [-4, 3, 2, 0, 1, -5, -2, 0], lift: [0, 1, 4, 5, 3, 0, 0, 0] };
  function drawSlime(c, look, st) {
    const g = c.ctx, w = 32, h = 24; g.clearRect(0, 0, w, h);
    const { P, ell } = pen(g);
    const base0 = hex(look.body || '#7cc46a');
    const D = css(mix(base0, INK, 0.62)), G = ramp(look.body || '#7cc46a'), M = css(mix(base0, [255, 250, 235], 0.14)), Hi = css(mix(base0, [255, 255, 255], 0.62));
    const f = st.frame | 0, mv = st.pose === 'walk', hf = f % 8, idf = f % 16;
    const wave = [0, 0, 1, 1, 2, 1, 1, 0, 0, -1, -1, -1, 0, 0, 0, 0][idf];
    const dw = mv ? HOP.w[hf] : wave, dh = mv ? HOP.h[hf] : -wave, lift = mv ? HOP.lift[hf] : 0;
    const base = 22 - lift, wd = 25 + dw, ht = 16 + dh, cx = 16, top = base - ht;
    const lean = mv ? [0, 0, 1, 1, 0, -1, 0, 0][hf] : 0;   // the top trails the hop a little
    // body, row by row: dark rim at the sides and bottom, body colour inside, a mid band toward the light
    for (let y = top; y <= base; y++) {
      const t = (base - y) / ht, hw = Math.max(2, Math.round((wd / 2) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.3)))));
      const x0 = cx - hw + Math.round(lean * t);
      P(x0, y, hw * 2, 1, y >= base - 1 ? G[0] : G[1]);
      P(x0, y, 1, 1, D); P(x0 + 1, y, 1, 1, G[0]); P(x0 + hw * 2 - 1, y, 1, 1, G[0]);
      if (t > 0.35 && t < 0.92) P(x0 + 2, y, Math.max(1, Math.round(hw * 0.7)), 1, M);
    }
    P(cx - wd / 2 + 1, base - 1, wd - 2, 1, G[0]); P(cx - wd / 2 + 3, base, wd - 6, 1, D);
    if (lift === 0) P(cx - wd / 2 - 1, base + 1, wd + 2, 1, G[0]);                                // puddle lip on the ground
    else { P(cx - 5, base + 1, 2, 1, G[0]); P(cx + 4, base + 1, 2, 2, G[0]); P(cx + 4, base + 3, 1, 1, G[0]); }   // drips in the air
    if (mv && hf === 5) { P(0, 22, 3, 1, G[1]); P(29, 22, 3, 1, G[1]); P(2, 20, 1, 1, G[2]); P(29, 20, 1, 1, G[2]); P(5, 21, 1, 1, M); P(26, 21, 1, 1, M); }
    // lit core and drifting specks inside the gel
    ell(cx + 2 + lean, top + Math.round(ht * 0.58), Math.max(2, Math.round(wd * 0.27)), Math.max(2, Math.round(ht * 0.24)), G[2]);
    for (let i = 0; i < 3; i++) { const k = (idf + i * 5) % 16, sx = cx - 6 + i * 6 + (k >> 3), sy = base - 3 - ((k * ht / 22) | 0); if (sy > top + 3) P(sx, sy, 1, 1, G[0]); }
    // wet shine: a big highlight and a small one, sliding a pixel as it breathes
    const sh = mv ? 0 : (idf >> 2) % 2;
    P(cx - 8 + sh + lean, top + 3, 4, 2, Hi); P(cx - 9 + sh + lean, top + 5, 1, 3, Hi); P(cx - 7 + sh + lean, top + 2, 2, 1, '#ffffff'); P(cx - 4 + sh + lean, top + 2, 1, 1, Hi);
    P(cx + 7 + lean, top + 5, 1, 1, Hi);
    if (!mv) { const by = base - 3 - Math.floor(idf * ht / 17); if (by > top + 3) { P(cx + 5, by, 2, 2, G[2]); P(cx + 5, by, 1, 1, '#ffffff'); } }
    if (st.dir !== 'back') {
      const ex = st.dir === 'side' ? Math.min(2, Math.max(0, Math.floor(wd / 2) - 10)) : 0, ey = top + Math.round(ht * 0.42) - (mv && lift >= 4 ? 1 : 0) + lean, shut = (!mv && idf === 15) || (mv && hf === 5);
      for (const x of [cx - 6 + ex + lean, cx + 2 + ex + lean]) {
        if (shut) { P(x, ey + 2, 4, 1, '#1d2530'); }
        else { P(x, ey, 4, 5, '#ffffff'); P(x + 1, ey + 1, 3, 4, '#1d2530'); P(x + 1, ey + 1, 1, 1, '#ffffff'); P(x + 2, ey + 3, 1, 1, '#4a5a70'); }
      }
      const mx = cx - 1 + ex + lean, my = ey + 6;
      if (mv && lift >= 4) { P(mx, my, 3, 2, D); P(mx + 1, my + 1, 1, 1, '#e07a8a'); }                // "wheee" at the top of the hop
      else { P(mx, my, 3, 1, D); P(mx - 1, my - 1, 1, 1, D); P(mx + 3, my - 1, 1, 1, D); }            // a small smile
      if (wd >= 22) { P(cx - 9 + ex + lean, ey + 5, 2, 1, BLUSH); P(cx + 7 + ex + lean, ey + 5, 2, 1, BLUSH); }
    }
    // ash slimes wear a cracked grey crust with embers in it, and smoke a little
    if (look.ash) {
      for (let y = top; y < top + Math.max(3, Math.round(ht * 0.3)); y++) { const t = (base - y) / ht, hw = Math.max(2, Math.round((wd / 2) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.3))))) - 1, x0 = cx - hw + Math.round(lean * t); P(x0, y, hw * 2, 1, (y + x0) % 3 ? '#4e4852' : '#5c5660'); }
      const emb = (idf >> 1) % 4;
      [[-5, 1], [1, 2], [6, 1], [-2, 3]].forEach(([ox, oy], i) => P(cx + ox + lean, top + oy, 1, 1, i === emb ? '#ffd06a' : '#e0682a'));
      P(cx - 3 + lean, top + 2, 3, 1, '#2e2a32'); P(cx + 3 + lean, top + 1, 1, 2, '#2e2a32');
    }
    if (st.flash) tint(g, w, h, 'rgba(255,255,255,0.75)');
    outline(g, w, h);
    if (look.ash) for (let i = 0; i < 2; i++) { const k = (idf + i * 8) % 16, sx = cx - 2 + i * 5 + (k % 3 === 0 ? 1 : 0), sy = top - 1 - (k >> 1); if (sy > 0) P(sx, sy, 1, 1, k < 6 ? '#8a8090' : '#5c5660'); }
  }

  // ------------------------------------------------------------------ wolf, side view facing right (52 x 34 px)
  // a lean grey wolf with a darker saddle, a pale ruff and belly, a bushy tail and a long muzzle.
  // gallop in 8 frames: the spine bunches and stretches, the legs (three joints each) reach and gather in pairs,
  // the head dips and the tail streams; idle it breathes, pants, wags, glances and flicks an ear; the lunge is a
  // full leap with the jaws open. look.boss adds a heavy mane, a scar and a red stare; look.vein adds blight cracks.
  function drawWolf(c, look, st) {
    const g = c.ctx, w = 52, h = 34; g.clearRect(0, 0, w, h);
    const { P, line, ell } = pen(g);
    const b0 = hex(look.body || '#6d6f7c');
    const Wc = ramp(look.body || '#6d6f7c'), Lc = ramp(look.light || '#c9cad3'), Dk = css(mix(b0, INK, 0.62));
    const f = st.frame | 0, run = st.pose === 'walk', lunge = st.pose === 'atk', boss = !!look.boss, gf = f % 8, idf = f % 8;
    const ph = gf / 8 * Math.PI * 2, GY = 32;
    const stretch = run ? Math.round(Math.cos(ph) * 2) : lunge ? 3 : 0;
    const lift = run ? -Math.round(Math.max(0, Math.sin(ph)) * 2) : lunge ? -3 : 0;
    const breathe = !run && !lunge && idf >= 4 ? 1 : 0;
    const pitch = run ? Math.round(Math.sin(ph + 0.6)) : lunge ? -1 : 0;           // chest up / down against the hips
    const hipX = 15 - stretch, hipY = 19 + lift - pitch, shX = 35 + stretch, shY = 19 + lift + pitch;
    // a leg in three joints: upper from the body, lower, and a short paw; angles in radians from straight down
    const leg = (x, y, a, bend, hind, col, paw) => {
      const l1 = hind ? 6 : 5, l2 = hind ? 5 : 5;
      const k1 = hind ? a + 0.5 : a, kx = x + Math.sin(k1) * l1, ky = y + Math.cos(k1) * l1;
      const k2 = hind ? a - 0.6 - bend : a - bend, fx = kx + Math.sin(k2) * l2, fy = Math.min(GY - 1, ky + Math.cos(k2) * l2);
      line(x, y, kx, ky, col, hind ? 3 : 2); line(kx, ky, fx, fy, col, 2);
      const lifted = fy < GY - 2;
      P(Math.round(fx) - 1, Math.round(fy) + 1, 3, 1, paw); if (!lifted) P(Math.round(fx) + 1, Math.round(fy) + 1, 1, 1, paw);
    };
    const swing = (o) => run ? Math.sin(ph + o) * 0.85 : 0;
    const bendOf = (o) => run ? Math.max(0, Math.cos(ph + o)) * 1.2 : 0;
    const legA = (k) => lunge ? { fa: 1.0, fb: 0.8, ba: -1.0, bb: -0.8 }[k] : swing({ fa: 0, fb: -0.55, ba: Math.PI, bb: Math.PI - 0.55 }[k]);
    const legB = (k) => lunge ? 0.2 : bendOf({ fa: 0, fb: -0.55, ba: Math.PI, bb: Math.PI - 0.55 }[k]);
    // tail: a bushy plume in three puffs, streaming at a run, wagging when still
    const wag = run ? Math.round(-Math.cos(ph) * 2) : lunge ? -3 : [0, -1, -2, -1, 0, 1, 2, 1][idf];
    const tx = hipX - 4, ty = hipY - 5;
    ell(tx - 2, ty - 1 + Math.round(wag / 2), 3, 2, Wc[1]); ell(tx - 6, ty - 1 + wag, 3, 2, Wc[1]); ell(tx - 9, ty + wag, 2, 2, Wc[1]);
    P(tx - 11, ty + wag, 2, 2, Lc[1]); P(tx - 7, ty - 3 + wag, 3, 1, Wc[2]); P(tx - 3, ty - 3, 2, 1, Wc[2]);
    // far legs (shadowed)
    leg(hipX + 1, hipY + 2, legA('bb'), legB('bb'), true, Wc[0], Dk); leg(shX - 1, shY + 2, legA('fb'), legB('fb'), false, Wc[0], Dk);
    // body: haunch, barrel and deep chest; a darker saddle on the back, a pale belly underneath
    ell(hipX, hipY - 1, 6, 6, Wc[1]);
    for (let x = hipX; x <= shX; x++) { const t = (x - hipX) / Math.max(1, shX - hipX), cy = Math.round(hipY + (shY - hipY) * t) - 1, ry = 5 + Math.round(Math.sin(t * Math.PI) * 0.6) - (t > 0.4 && t < 0.75 ? 1 : 0); P(x, cy - ry, 1, ry * 2 + 1, Wc[1]); P(x, cy - ry, 1, 2, Dk); P(x, cy - ry + 2, 1, 1, Wc[0]); P(x, cy + ry - 1, 1, 2, Lc[0]); }
    ell(shX, shY - 1, 6, 6 + breathe, Wc[1]);
    ell(shX + 1, shY + 1, 4, 4 + breathe, Lc[1]); P(shX - 1, shY + 3, 3, 2, Lc[2]);                     // pale ruff on the chest
    P(hipX - 3, hipY - 6, 7, 1, Wc[2]); P(hipX + 4, hipY - 7, (shX - hipX) - 6, 1, Wc[2]);              // lit back line
    for (let i = 0; i < 4; i++) P(hipX + 5 + i * 4, hipY - 5 + (i % 2), 2, 1, Wc[0]);                    // fur breaks in the saddle
    P(hipX - 5, hipY - 2, 1, 4, Wc[0]); P(hipX - 1, hipY + 3, 2, 1, Wc[0]);
    if (boss) { ell(shX - 1, shY - 4, 6, 7, Dk); for (let i = 0; i < 5; i++) P(shX - 6 + i * 2, shY - 11 + (i % 2), 1, 2, Dk); ell(shX, shY - 3, 4, 5, Wc[0]); }
    if (look.vein) { line(hipX + 2, hipY - 3, hipX + 8, hipY + 1, look.vein, 1); line(hipX + 8, hipY + 1, hipX + 12, hipY - 2, look.vein, 1); line(shX - 4, shY - 3, shX - 1, shY + 2, look.vein, 1); }
    // neck and head: the head dips on each reach and comes up as the legs gather; it glances when idle
    const glance = !run && !lunge && (idf === 2 || idf === 3) ? -1 : 0;
    const hx = shX + 4, hy = shY - 8 + (lunge ? 2 : 0) + (run ? Math.round(Math.max(0, Math.sin(ph)) * 1.5) : 0) + glance;
    line(shX, shY - 3, hx + 1, hy + 2, Wc[1], 6); P(shX + 1, shY - 7, 3, 1, Wc[2]);
    ell(hx + 2, hy, 4, 4, Wc[1]); P(hx, hy - 3, 5, 1, Wc[2]);
    // long muzzle with a pale underjaw and a dark nose
    P(hx + 5, hy - 1, 6, 3, Wc[1]); P(hx + 5, hy - 1, 6, 1, Wc[2]); P(hx + 5, hy + 2, 5, 1, Lc[1]); P(hx + 11, hy - 1, 2, 2, '#1d2530');
    P(hx + 1, hy + 2, 4, 2, Lc[1]);
    // ears: laid back at a run, pricked when still, one flicks now and then
    const earBack = run || lunge, flick = !run && !lunge && idf === 6 ? 1 : 0;
    if (earBack) { P(hx - 2, hy - 5, 4, 2, Wc[1]); P(hx - 3, hy - 5, 1, 1, Wc[1]); P(hx - 1, hy - 4, 2, 1, '#8a6a6a'); }
    else { P(hx - 1, hy - 7 + flick, 3, 4, Wc[1]); P(hx, hy - 8 + flick, 1, 1, Wc[1]); P(hx, hy - 6 + flick, 1, 2, '#8a6a6a'); P(hx + 3, hy - 6, 2, 3, Wc[0]); P(hx + 3, hy - 7, 1, 1, Wc[0]); }
    // eye with a brow ridge and a glint
    P(hx + 3, hy - 2, 3, 1, Wc[0]); P(hx + 4, hy - 1, 2, 1, look.eye || '#ffd04a'); P(hx + 5, hy - 1, 1, 1, '#1d2530');
    if (boss) { P(hx + 3, hy - 4, 1, 5, '#d8b0b0'); P(hx + 4, hy - 3, 1, 1, '#d8b0b0'); P(hx + 2, hy + 1, 1, 1, '#d8b0b0'); }
    if (lunge) {
      P(hx + 5, hy + 2, 7, 1, '#5a1e22'); P(hx + 5, hy + 3, 6, 2, Wc[1]); P(hx + 5, hy + 3, 6, 1, '#5a1e22');
      for (const tt of [6, 8, 10]) { P(hx + tt, hy + 2, 1, 1, '#ffffff'); P(hx + tt - 1, hy + 4, 1, 1, '#ffffff'); }
    } else if (!run) { P(hx + 6, hy + 2, 4, 1, '#6a2a2a'); P(hx + 7, hy + 3, 2, 1 + (idf % 2), '#d8707a'); }   // panting
    else if (gf % 4 === 1) P(hx + 8, hy + 2, 3, 1, '#6a2a2a');
    // near legs
    leg(hipX - 1, hipY + 2, legA('ba'), legB('ba'), true, Wc[1], Wc[0]); leg(shX + 1, shY + 2, legA('fa'), legB('fa'), false, Wc[1], Wc[0]);
    if (run && (gf === 3 || gf === 7)) { P(3, 31, 2, 1, '#b8ac90'); P(6, 30, 1, 1, '#c8bca0'); P(1, 30, 1, 1, '#c8bca0'); }   // kicked-up dust
    if (st.flash) tint(g, w, h, 'rgba(255,255,255,0.75)');
    outline(g, w, h);
    if (boss) { P(hx + 4, hy - 1, 2, 1, look.eye || '#ff3a2a'); P(hx + 6, hy - 1, 1, 1, 'rgba(255,90,60,0.8)'); }   // the stare burns over the outline
    if (look.vein && idf % 4 < 2) P(hipX + 8, hipY + 1, 1, 1, '#ffffff');
  }

  // ------------------------------------------------------------------ wisp (26 x 26 px)
  // a flame with a face: its tip licks side to side, wisps trail and curl underneath, the core pulses,
  // sparks lift off it and it blinks (16 frames)
  // ------------------------------------------------------------------ marsh wisp (32 x 32 px)
  // a teardrop of cold flame: three nested glows round a white heart, the tip licking and bending as it drifts,
  // a curling tail of smoke underneath, hollow eyes with a red pin of light, and motes circling it (16 frames)
  function drawWisp(c, look, st) {
    const g = c.ctx, w = 32, h = 32; g.clearRect(0, 0, w, h);
    const { P } = pen(g);
    const Wc = ramp(look.body || '#b7a6d6'), base = hex(look.body || '#b7a6d6'), Pale = css(mix(base, [255, 255, 255], 0.7));
    const f = st.frame | 0, ff = f % 16, ph = ff / 16 * Math.PI * 2;
    const bob = Math.round(Math.sin(ph) * 1.5), cx = 16, cy = 18 + bob, sway = Math.sin(ph * 2) * 2.2, lick = [0, 1, 2, 1, 0, -1, -2, -1][ff % 8];
    // one flame layer: rows from the tip down to the round bottom, the upper part bending with the sway
    const layer = (r, up, dn, col) => {
      for (let y = cy - up; y <= cy + dn; y++) {
        let hw, off = 0;
        if (y < cy) { const k = (cy - y) / up; hw = r * Math.pow(1 - k, 0.75); off = sway * k * k + lick * k * k * k; }
        else { const k = (y - cy) / (dn + 0.5); hw = r * Math.sqrt(Math.max(0, 1 - k * k)); }
        hw = Math.round(hw); if (hw < 1 && y < cy - up + 2) hw = 1; if (hw < 1) continue;
        P(cx - hw + Math.round(off), y, hw * 2, 1, col);
      }
    };
    // smoke tail, curling under the body in two strands
    for (let i = 0; i < 7; i++) { const k = i / 6, tx = cx - 1 + Math.round(Math.sin(ph + k * 3) * (1 + k * 3)), ty = cy + 6 + i; if (ty < h) P(tx, ty, i < 4 ? 2 : 1, 1, i < 3 ? Wc[1] : Wc[0]); }
    for (let i = 0; i < 4; i++) { const tx = cx + 3 + Math.round(Math.cos(ph + i) * 1.5), ty = cy + 6 + i; P(tx, ty, 1, 1, Wc[0]); }
    layer(8, 15, 6, Wc[0]); layer(6.5, 13, 5, Wc[1]); layer(4.5, 9, 4, Wc[2]); layer(2.5, 4, 2, Pale);
    P(cx - 1 + Math.round(sway * 0.2), cy, 2, 2, '#ffffff');
    // hollow eyes with a red pin of light; they squeeze shut now and then
    const shut = ff === 15 || ff === 7, ey = cy - 3;
    for (const ex of [cx - 4, cx + 2]) {
      if (shut) P(ex, ey + 1, 3, 1, '#1d1624');
      else { P(ex, ey - 1, 3, 4, '#1d1624'); P(ex + 1, ey, 1, 1, '#ff4d57'); P(ex + 1, ey - 1, 1, 1, '#ffb0b4'); }
    }
    if (st.pose === 'atk' || ff % 8 === 3) { P(cx - 1, ey + 4, 2, 2, '#1d1624'); }      // a little gasp
    if (st.flash) tint(g, w, h, 'rgba(255,255,255,0.75)');
    outline(g, w, h);
    // motes circling it (after the outline so they float free)
    for (let i = 0; i < 4; i++) {
      const a = ph + i * Math.PI / 2, mx = cx + Math.round(Math.cos(a) * 12), my = cy - 2 + Math.round(Math.sin(a) * 5);
      if (mx >= 0 && mx < w && my >= 0) P(mx, my, 1, 1, Math.sin(a) > 0 ? Wc[2] : Wc[1]);
    }
    for (let i = 0; i < 2; i++) { const k = (ff + i * 8) % 16, sx = cx - 3 + i * 6 + Math.round(Math.sin(k) * 1), sy = cy - 14 - (k >> 1); if (sy > 0) P(sx, sy, 1, 1, k < 8 ? Pale : Wc[1]); }
  }

  // ------------------------------------------------------------------ hollow stag (64 x 70 px)
  // a gaunt, ragged stag with a bony spine, a ribcage burst open round a throbbing violet core, a bare skull with
  // burning sockets and towering antlers hung with dead moss. It walks on long jointed legs in diagonal pairs (8
  // frames), breathes, glows and smokes when standing (16), and lowers its antlers to charge.
  function drawStag(c, look, st) {
    const g = c.ctx, w = 64, h = 70; g.clearRect(0, 0, w, h);
    g.save(); g.translate(0, 14);                   // the body is laid out on a 56 px frame; the top 14 px are antler room
    const { P, line, ell } = pen(g);
    // the coat is lifted well above the look colour: under the forest canopy a dark stag reads as a black hole
    const Sc = ramp('#' + mix(hex(look.body || '#463f52'), [200, 190, 215], 0.32).map(v => (v | 0).toString(16).padStart(2, '0')).join('')), Ac = ramp('#dcd6c8'), Dk = '#1a1422', MOSS = '#5e6e4a', MOSS2 = '#7d8c5e';
    const f = st.frame | 0, run = st.pose === 'walk', atk = st.pose === 'atk', gf = f % 8, idf = f % 16;
    const ph = gf / 8 * Math.PI * 2, lift = run ? -Math.round(Math.abs(Math.sin(ph)) * 1.5) : 0;
    const breathe = !run && !atk && idf >= 6 && idf < 13 ? 1 : 0, GY = 53;
    // a leg: hind legs bend back at the hock, front legs straight with a knee; the one swinging forward lifts
    const leg = (x, p, col, hind) => {
      const s = run ? Math.sin(ph + p) : 0, dx = Math.round(4 * s), up = run && Math.cos(ph + p) > 0.3 ? 3 : 0, top = 30 + lift;
      if (hind) {
        const kx = x + 3 + Math.round(dx * 0.3), ky = 38 + lift - Math.round(up / 2), hx = x - 2 + Math.round(dx * 0.7), hy = 45 - up;
        line(x, top, kx, ky, col, 3); line(kx, ky, hx, hy, col, 2); line(hx, hy, x + dx, GY - up, col, 2);
      } else {
        const kx = x + Math.round(dx * 0.5) + (up ? 2 : 0), ky = 43 - up;
        line(x, top, kx, ky, col, 2); line(kx, ky, x + dx, GY - up, col, 2); P(kx - 1, ky - 1, 3, 2, col);
      }
      P(x + dx - 1, GY - up, 3, 2, '#141018'); P(x + dx, GY - up, 1, 1, '#2a2430');
    };
    leg(18, Math.PI, Sc[0], true); leg(44, 0, Sc[0], false);
    // tail tuft
    P(9, 22 + lift, 3, 2, Sc[1]); P(8, 23 + lift, 2, 3, Ac[0]);
    // torso: haunch, belly and a deep chest
    ell(20, 27 + lift, 9, 7 + breathe, Sc[1]); ell(31, 28 + lift, 12, 6 + breathe, Sc[1]); ell(42, 27 + lift, 7, 8 + breathe, Sc[1]);
    P(14, 21 + lift, 30, 2, Sc[2]); ell(19, 24 + lift, 4, 2, Sc[2]);
    // ragged fur hanging off the belly
    for (let x = 14; x < 48; x += 2) { const dl = (x * 7 + (run ? gf : 0)) % 3; P(x, 33 + lift + breathe, 1, 1 + dl, Sc[0]); }
    // bony spine: knuckles of vertebrae along the back
    for (let x = 15; x <= 43; x += 3) P(x, 20 + lift - (x > 24 && x < 36 ? 0 : 0), 2, 1, Ac[0]);
    // the burst ribcage and its core
    ell(38, 28 + lift, 6, 6 + breathe, Dk);
    const pulse = run ? gf % 4 < 2 : idf % 8 < 4;
    if (pulse) { ell(38, 28 + lift, 3, 3, '#6a34a8'); ell(38, 28 + lift, 2, 2, '#a35af0'); } else ell(38, 28 + lift, 2, 2, '#7a40c0');
    P(37, 27 + lift, 2, 2, '#e8c8ff'); P(38, 28 + lift, 1, 1, '#ffffff');
    for (const [rx, bend] of [[34, -1], [37, 0], [40, 1], [43, 1]]) { line(rx, 22 + lift, rx + bend, 26 + lift, Ac[2], 1); line(rx + bend, 26 + lift, rx + bend - 1, 33 + lift + breathe, Ac[1], 1); }
    // neck, a mane of dark fur down its back
    const nod = run ? Math.round(Math.sin(ph * 2)) : -breathe;
    const hx = atk ? 52 : 49, hy = (atk ? 23 : 12) + lift + nod;
    line(44, 24 + lift, hx, hy + 3, Sc[1], 6); line(43, 22 + lift, hx - 2, hy + 1, Sc[2], 1);
    for (let i = 0; i < 5; i++) { const t = i / 4, mx = Math.round(42 + (hx - 44) * t) - 2, my = Math.round(22 + lift + (hy - 22 - lift) * t); P(mx, my, 2, 2 + (i % 2), Sc[0]); }
    // the skull: brow, long bare snout, dark nostril, sockets with a red ember, a cracked jaw
    ell(hx + 2, hy + 1, 5, 4, Ac[1]); P(hx + 4, hy + 1, 8, 3, Ac[1]); P(hx + 5, hy + 1, 7, 1, Ac[2]); P(hx + 11, hy + 2, 2, 2, Ac[0]);
    P(hx + 11, hy + 1, 1, 1, Dk); P(hx + 4, hy + 4, 7, 1, Ac[0]);
    P(hx + 1, hy - 1, 4, 3, Dk); P(hx + 2, hy, 2, 1, '#ff3b45'); P(hx + 2, hy - 1, 1, 1, '#ffb0a0');
    P(hx + 6, hy + 2, 1, 1, Ac[0]); P(hx - 1, hy + 3, 2, 1, Ac[0]);
    if (atk) { P(hx + 5, hy + 5, 6, 1, Dk); P(hx + 4, hy + 6, 6, 1, Ac[0]); }
    // antlers: two great beams with three tines each, tipped forward when it charges; dead moss hangs and sways
    const tilt = atk ? 6 : 0, sw = run ? Math.round(Math.sin(ph)) : (idf >> 2) % 2;
    const beam = (bx, by, dir, col, tine) => {
      const ex = bx + dir * 6 + tilt * 1.5, ey = by - 21 + tilt;
      line(bx, by, bx + dir * 3 + tilt * 0.5, by - 9 + tilt * 0.5, col, 2); line(bx + dir * 3 + tilt * 0.5, by - 9 + tilt * 0.5, ex, ey, col, 2);
      const pts = [[0.3, -6, -4], [0.55, dir * 8, -5], [0.8, -7, -4]];
      pts.forEach(([t, ox, oy], i) => { const px = Math.round(bx + (ex - bx) * t), py = Math.round(by + (ey - by) * t); line(px, py, px + ox + tilt, py + oy, tine, 1);
        if (i !== 1) { P(px + Math.round(ox / 2) + tilt, py + Math.round(oy / 2) + 1, 1, 2 + ((i + sw) % 2), MOSS); P(px + Math.round(ox / 2) + tilt, py + Math.round(oy / 2) + 3 + ((i + sw) % 2), 1, 1, MOSS2); } });
      line(ex, ey, ex + dir * 2, ey - 3, tine, 1);
    };
    beam(hx + 1, hy - 3, -1, Ac[0], Ac[1]); beam(hx + 4, hy - 3, 1, Ac[1], Ac[2]);
    // near legs
    leg(16, 0, Sc[1], true); leg(42, Math.PI, Sc[1], false);
    g.restore();
    if (st.flash) tint(g, w, h, 'rgba(255,255,255,0.75)');
    outline(g, w, h);
    g.save(); g.translate(0, 14);
    // violet smoke out of the ribs, and a glint rising from the sockets (loose pixels after the outline)
    for (let i = 0; i < 4; i++) { const k = ((run ? gf * 2 : idf) + i * 4) % 16, sx = 38 + Math.round(Math.sin(k * 0.7 + i) * 2.5), sy = 23 + lift - k; if (sy > 1 && k > 1) P(sx, sy, k < 8 ? 2 : 1, 1, k < 6 ? '#b48ae0' : '#7a5a9a'); }
    if (idf % 8 < 2) P(hx + 2, hy - 3, 1, 1, '#ff6a50');
    g.restore();
  }

  // ------------------------------------------------------------------ ash golem, from the front (44 x 34 px)
  // a hunched heap of fused stone with moss on its shoulders, molten seams that pulse, a small head sunk between
  // huge fists, and a slow stomping walk (8 frames) where the fists swing and the ground takes the weight
  function drawGolem(c, look, st) {
    const g = c.ctx, w = 44, h = 34; g.clearRect(0, 0, w, h);
    const { P, line, ell } = pen(g);
    const R = ramp(look.body || '#6b6572'), Rd = css(mix(hex(look.body || '#6b6572'), INK, 0.6));
    const f = st.frame | 0, mv = st.pose === 'walk', gf = f % 8, idf = f % 16, GY = 32;
    const step = mv ? [0, 1, 2, 1, 0, 1, 2, 1][gf] : 0, side = mv ? (gf < 4 ? 1 : -1) : 0, bob = mv ? -[0, 1, 1, 0, 0, 1, 1, 0][gf] : (idf >= 8 && idf < 14 ? 1 : 0);
    const glow = mv ? gf % 4 < 2 : idf % 8 < 5, LAVA = glow ? '#ffb04a' : '#e0682a', LAVA2 = glow ? '#fff0a0' : '#ffb04a';
    // legs: two short pillars, the stepping one lifted
    const legL = side > 0 ? step : 0, legR = side < 0 ? step : 0;
    P(13, 24 + bob - legL, 7, 8, R[0]); P(13, GY - legL, 8, 2, Rd); P(24, 24 + bob - legR, 7, 8, R[0]); P(23, GY - legR, 8, 2, Rd);
    P(14, 26 + bob - legL, 2, 4, R[1]); P(25, 26 + bob - legR, 2, 4, R[1]);
    // body: a big boulder, lit from the top left
    const by = 15 + bob;
    ell(22, by, 13, 10, R[1]); ell(19, by - 3, 9, 6, R[2]); ell(26, by + 4, 10, 5, R[0]);
    P(10, by + 6, 24, 2, R[0]);
    // molten seams
    line(18, by - 4, 21, by + 1, LAVA, 1); line(21, by + 1, 19, by + 6, LAVA, 1); line(21, by + 1, 26, by + 3, LAVA, 1); P(21, by + 1, 1, 1, LAVA2);
    line(29, by - 5, 31, by - 1, LAVA, 1);
    // moss on the shoulders
    P(11, by - 6, 6, 2, '#5e7e44'); P(12, by - 7, 3, 1, '#86a85a'); P(29, by - 7, 5, 2, '#5e7e44'); P(30, by - 8, 2, 1, '#86a85a'); P(15, by - 5, 1, 2, '#5e7e44');
    // head: a stone sunk between the shoulders, a dark brow slit and two ember eyes
    ell(22, by - 8, 5, 4, R[1]); P(18, by - 11, 8, 2, R[2]); P(18, by - 8, 9, 3, Rd);
    const blink = !mv && idf === 15;
    if (blink) { P(19, by - 7, 2, 1, LAVA); P(24, by - 7, 2, 1, LAVA); }
    else { P(19, by - 8, 2, 2, LAVA); P(24, by - 8, 2, 2, LAVA); P(19, by - 8, 1, 1, LAVA2); P(24, by - 8, 1, 1, LAVA2); }
    // arms: heavy fists that swing as it walks
    const sw = mv ? [0, 1, 2, 1, 0, -1, -2, -1][gf] : 0;
    const arm = (sx, dir, lean) => {
      const fx = sx + dir * 3, fy = 25 + bob + lean;
      line(sx, by - 3, fx, fy - 4, R[0], 5); ell(fx, fy, 4, 4, R[1]); P(fx - 3, fy - 2, 3, 2, R[2]); P(fx - 2, fy + 2, 5, 1, R[0]);
      P(fx + dir * 2, fy - 1, 1, 2, LAVA);
    };
    arm(8, -1, sw); arm(36, 1, -sw);
    if (st.flash) tint(g, w, h, 'rgba(255,255,255,0.75)');
    outline(g, w, h);
    // ash and sparks lifting from the seams
    for (let i = 0; i < 3; i++) { const k = ((mv ? gf * 2 : idf) + i * 5) % 16, sx = 18 + i * 5 + (k % 2), sy = by - 9 - k; if (sy > 0 && k > 2) P(sx, sy, 1, 1, k < 7 ? '#ffb04a' : '#8a8090'); }
    if (mv && (gf === 0 || gf === 4)) { P(side > 0 ? 9 : 32, GY + 1, 3, 1, '#9a8f84'); P(side > 0 ? 7 : 35, GY, 2, 1, '#9a8f84'); }   // dust off the stomp
  }

  // ------------------------------------------------------------------ village dog, side view facing right (32 x 24 px)
  // pose: 'idle' (stands, slow wag, ear twitch, blink), 'walk' (8 frame trot), 'sit', 'happy' (sits up, eyes shut,
  // tongue out, tail going like mad, a little bounce). look: { body, light, ear, spot }
  function drawDog(c, look, st) {
    const g = c.ctx, w = 32, h = 24; g.clearRect(0, 0, w, h);
    const { P, line, ell } = pen(g);
    const B = ramp(look.body || '#b07a48'), L = ramp(look.light || '#f0dcc0'), Ec = look.ear || css(mix(hex(look.body || '#b07a48'), INK, 0.35));
    const f = st.frame | 0, pose = st.pose || 'idle', walk = pose === 'walk', sit = pose === 'sit' || pose === 'happy', happy = pose === 'happy';
    const GY = 22, ph = (f % 8) / 8 * Math.PI * 2;
    const bob = walk ? -Math.round(Math.abs(Math.sin(ph))) : happy ? -(f % 2) : 0;
    const wag = happy ? [3, -3][f % 2] : walk ? Math.round(Math.sin(ph * 2) * 2) : [0, 1, 2, 1, 0, -1, -2, -1][f % 8] >> (pose === 'idle' ? 0 : 1);
    if (!sit) {
      // tail, far legs, body, near legs
      line(7, 12 + bob, 4, 8 + bob - wag, B[1], 2); P(3, 7 + bob - wag, 2, 2, L[1]);
      const sw = (o) => walk ? Math.round(Math.sin(ph + o) * 2) : 0, up = (o) => walk && Math.cos(ph + o) > 0.4 ? 1 : 0;
      line(10, 16 + bob, 10 + sw(Math.PI), GY - up(Math.PI), B[0], 2); line(20, 16 + bob, 20 + sw(0.4), GY - up(0.4), B[0], 2);
      ell(9, 14 + bob, 4, 4, B[1]); ell(15, 14 + bob, 8, 4, B[1]); ell(21, 14 + bob, 4, 4, B[1]);
      P(8, 10 + bob, 12, 1, B[2]); ell(20, 16 + bob, 3, 2, L[1]); P(11, 17 + bob, 8, 1, L[0]);
      if (look.spot) { ell(13, 12 + bob, 3, 2, look.spot); }
      line(8, 16 + bob, 8 + sw(0), GY - up(0), B[1], 2); line(18, 16 + bob, 18 + sw(Math.PI + 0.4), GY - up(Math.PI + 0.4), B[1], 2);
      P(7 + sw(0), GY, 3, 1, B[0]); P(17 + sw(Math.PI + 0.4), GY, 3, 1, B[0]);
      // head
      const hx = 24, hy = 9 + bob;
      line(20, 12 + bob, hx, hy + 1, B[1], 4);
      ell(hx, hy, 4, 3, B[1]); P(hx + 2, hy, 5, 3, B[1]); P(hx + 2, hy + 2, 5, 1, L[1]); P(hx - 2, hy - 3, 4, 1, B[2]); P(hx + 6, hy, 2, 2, '#1d2530');
      const tw = pose === 'idle' && f % 8 === 5 ? 1 : 0;
      P(hx - 3, hy - 2 + tw, 2, 5, Ec); P(hx - 2, hy - 3 + tw, 2, 1, Ec);
      if (pose === 'idle' && f % 8 === 7) P(hx + 1, hy - 1, 2, 1, '#1d2530'); else { P(hx + 1, hy - 2, 2, 2, '#1d2530'); P(hx + 1, hy - 2, 1, 1, '#ffffff'); }
      if (walk && f % 4 < 2) P(hx + 3, hy + 3, 2, 2, '#e07a8a');
    } else {
      // sitting: haunch down, chest up, front legs straight; happy bounces and wags
      line(6, 18 + bob, 2, 16 + bob - wag, B[1], 2); P(1, 15 + bob - wag, 2, 2, L[1]);
      ell(10, 17 + bob, 5, 4, B[1]); ell(15, 13 + bob, 4, 5, B[1]); ell(16, 14 + bob, 2, 3, L[1]); P(9, 13 + bob, 3, 1, B[2]);
      if (look.spot) ell(10, 15 + bob, 2, 2, look.spot);
      line(15, 17 + bob, 15, GY, B[0], 2); line(18, 16 + bob, 18, GY, B[1], 2); P(17, GY, 3, 1, B[0]); P(7, GY - 1, 5, 2, B[0]);
      const hx = 19, hy = 6 + bob - (happy ? 1 : 0);
      ell(hx, hy, 4, 3, B[1]); P(hx + 2, hy + (happy ? -1 : 0), 5, 3, B[1]); P(hx + 2, hy + 2 + (happy ? -1 : 0), 5, 1, L[1]); P(hx + 6, hy + (happy ? -1 : 0), 2, 2, '#1d2530');
      P(hx - 2, hy - 3, 4, 1, B[2]);
      const flop = happy ? f % 2 : 0;
      P(hx - 3, hy - 2 - flop, 2, 5, Ec); P(hx - 2, hy - 3 - flop, 2, 1, Ec);
      if (happy) { P(hx, hy - 2, 1, 1, '#1d2530'); P(hx + 1, hy - 3, 1, 1, '#1d2530'); P(hx + 2, hy - 2, 1, 1, '#1d2530'); P(hx + 3, hy + 2, 2, 3, '#e07a8a'); P(hx - 1, hy, 2, 1, BLUSH); }
      else { P(hx + 1, hy - 2, 2, 2, '#1d2530'); P(hx + 1, hy - 2, 1, 1, '#ffffff'); }
    }
    if (st.flash) tint(g, w, h, 'rgba(255,255,255,0.6)');
    outline(g, w, h);
  }

  // ------------------------------------------------------------------ village cat, side view facing right (24 x 18 px)
  // pose: 'idle' (stands, tail sways, blink), 'walk' (8 frame prowl), 'sit' (tail curled round its feet),
  // 'happy' (sits, eyes shut, tail straight up with a twitching tip, purring shiver). look: { body, stripe, light }
  function drawCat(c, look, st) {
    const g = c.ctx, w = 24, h = 18; g.clearRect(0, 0, w, h);
    const { P, line, ell } = pen(g);
    const B = ramp(look.body || '#d8894a'), L = ramp(look.light || '#f4e4cc'), S = look.stripe || null;
    const f = st.frame | 0, pose = st.pose || 'idle', walk = pose === 'walk', sit = pose === 'sit' || pose === 'happy', happy = pose === 'happy';
    const GY = 17, ph = (f % 8) / 8 * Math.PI * 2, purr = happy ? f % 2 : 0;
    if (!sit) {
      const sway = walk ? Math.round(Math.sin(ph) * 1) : [0, 0, 1, 1, 1, 0, 0, -1][f % 8];
      line(5, 10, 3, 6 + sway, B[1], 2); line(3, 6 + sway, 4, 2 + sway, B[1], 2); P(4, 1 + sway, 2, 1, S || B[0]);
      const sw = (o) => walk ? Math.round(Math.sin(ph + o) * 1.6) : 0;
      line(7, 12, 7 + sw(Math.PI), GY - 1, B[0], 1); line(15, 12, 15 + sw(0.5), GY - 1, B[0], 1);
      ell(11, 11, 6, 3, B[1]); P(6, 8, 10, 1, B[2]); P(8, 13, 7, 1, L[1]);
      if (S) for (const x of [8, 11, 14]) P(x, 8, 1, 3, S);
      line(6, 12, 6 + sw(0), GY - 1, B[1], 2); line(14, 12, 14 + sw(Math.PI + 0.5), GY - 1, B[1], 2);
      const hx = 18, hy = 7;
      ell(hx, hy, 3, 3, B[1]); P(hx + 2, hy + 1, 2, 2, L[1]); P(hx + 3, hy, 1, 1, '#e08a9a');
      P(hx - 2, hy - 4, 2, 2, B[1]); P(hx - 2, hy - 5, 1, 1, B[1]); P(hx + 1, hy - 4, 2, 2, B[1]); P(hx + 2, hy - 5, 1, 1, B[1]); P(hx - 1, hy - 3, 1, 1, '#e08a9a');
      if (S) P(hx - 1, hy - 2, 3, 1, S);
      if (!walk && f % 8 === 7) P(hx, hy, 2, 1, '#1d2530'); else { P(hx, hy - 1, 2, 2, '#9ad86a'); P(hx + 1, hy - 1, 1, 2, '#1d2530'); }
    } else {
      const x0 = purr;
      if (happy) { const tip = f % 4 < 2 ? 1 : 0; line(6 + x0, 14, 4 + x0, 6, B[1], 2); line(4 + x0, 6, 4 + x0, 2, B[1], 2); P(5 + x0, 1 - tip, 2, 1, S || B[0]); }
      else { line(6, 16, 12, 16, B[1], 2); P(13, 15, 2, 1, S || B[0]); }
      ell(9 + x0, 12, 4, 5, B[1]); ell(11 + x0, 12, 2, 3, L[1]); P(6 + x0, 8, 3, 1, B[2]);
      if (S) for (const y of [10, 13]) P(6 + x0, y, 3, 1, S);
      line(11 + x0, 14, 11 + x0, GY - 1, B[1], 2); P(7 + x0, GY - 1, 4, 1, B[0]);
      const hx = 13 + x0, hy = 5;
      ell(hx, hy, 3, 3, B[1]); P(hx + 2, hy + 1, 2, 2, L[1]); P(hx + 3, hy, 1, 1, '#e08a9a');
      P(hx - 2, hy - 4, 2, 2, B[1]); P(hx - 2, hy - 5, 1, 1, B[1]); P(hx + 1, hy - 4, 2, 2, B[1]); P(hx + 2, hy - 5, 1, 1, B[1]); P(hx - 1, hy - 3, 1, 1, '#e08a9a');
      if (S) P(hx - 1, hy - 2, 3, 1, S);
      if (happy) { P(hx - 1, hy - 1, 1, 1, '#1d2530'); P(hx, hy - 2, 1, 1, '#1d2530'); P(hx + 1, hy - 1, 1, 1, '#1d2530'); P(hx - 2, hy + 1, 2, 1, BLUSH); }
      else if (f % 8 === 7) P(hx, hy, 2, 1, '#1d2530'); else { P(hx, hy - 1, 2, 2, '#9ad86a'); P(hx + 1, hy - 1, 1, 2, '#1d2530'); }
    }
    if (st.flash) tint(g, w, h, 'rgba(255,255,255,0.6)');
    outline(g, w, h);
  }

  // ------------------------------------------------------------------ village dog, side view facing right (32 x 24 px)
  // pose: 'idle' (stands, slow wag, ear twitch, blink), 'walk' (8 frame trot), 'sit', 'happy' (sits up, eyes shut,
  // tongue out, tail going like mad, a little bounce). look: { body, light, ear, spot }
  function drawDog(c, look, st) {
    const g = c.ctx, w = 32, h = 24; g.clearRect(0, 0, w, h);
    const { P, line, ell } = pen(g);
    const B = ramp(look.body || '#b07a48'), L = ramp(look.light || '#f0dcc0'), Ec = look.ear || css(mix(hex(look.body || '#b07a48'), INK, 0.35));
    const f = st.frame | 0, pose = st.pose || 'idle', walk = pose === 'walk', sit = pose === 'sit' || pose === 'happy', happy = pose === 'happy';
    const GY = 22, ph = (f % 8) / 8 * Math.PI * 2;
    const bob = walk ? -Math.round(Math.abs(Math.sin(ph))) : happy ? -(f % 2) : 0;
    const wag = happy ? [3, -3][f % 2] : walk ? Math.round(Math.sin(ph * 2) * 2) : [0, 1, 2, 1, 0, -1, -2, -1][f % 8] >> (pose === 'idle' ? 0 : 1);
    if (!sit) {
      // tail, far legs, body, near legs
      line(7, 12 + bob, 4, 8 + bob - wag, B[1], 2); P(3, 7 + bob - wag, 2, 2, L[1]);
      const sw = (o) => walk ? Math.round(Math.sin(ph + o) * 2) : 0, up = (o) => walk && Math.cos(ph + o) > 0.4 ? 1 : 0;
      line(10, 16 + bob, 10 + sw(Math.PI), GY - up(Math.PI), B[0], 2); line(20, 16 + bob, 20 + sw(0.4), GY - up(0.4), B[0], 2);
      ell(9, 14 + bob, 4, 4, B[1]); ell(15, 14 + bob, 8, 4, B[1]); ell(21, 14 + bob, 4, 4, B[1]);
      P(8, 10 + bob, 12, 1, B[2]); ell(20, 16 + bob, 3, 2, L[1]); P(11, 17 + bob, 8, 1, L[0]);
      if (look.spot) { ell(13, 12 + bob, 3, 2, look.spot); }
      line(8, 16 + bob, 8 + sw(0), GY - up(0), B[1], 2); line(18, 16 + bob, 18 + sw(Math.PI + 0.4), GY - up(Math.PI + 0.4), B[1], 2);
      P(7 + sw(0), GY, 3, 1, B[0]); P(17 + sw(Math.PI + 0.4), GY, 3, 1, B[0]);
      // head
      const hx = 24, hy = 9 + bob;
      line(20, 12 + bob, hx, hy + 1, B[1], 4);
      ell(hx, hy, 4, 3, B[1]); P(hx + 2, hy, 5, 3, B[1]); P(hx + 2, hy + 2, 5, 1, L[1]); P(hx - 2, hy - 3, 4, 1, B[2]); P(hx + 6, hy, 2, 2, '#1d2530');
      const tw = pose === 'idle' && f % 8 === 5 ? 1 : 0;
      P(hx - 3, hy - 2 + tw, 2, 5, Ec); P(hx - 2, hy - 3 + tw, 2, 1, Ec);
      if (pose === 'idle' && f % 8 === 7) P(hx + 1, hy - 1, 2, 1, '#1d2530'); else { P(hx + 1, hy - 2, 2, 2, '#1d2530'); P(hx + 1, hy - 2, 1, 1, '#ffffff'); }
      if (walk && f % 4 < 2) P(hx + 3, hy + 3, 2, 2, '#e07a8a');
    } else {
      // sitting: haunch down, chest up, front legs straight; happy bounces and wags
      line(6, 18 + bob, 2, 16 + bob - wag, B[1], 2); P(1, 15 + bob - wag, 2, 2, L[1]);
      ell(10, 17 + bob, 5, 4, B[1]); ell(15, 13 + bob, 4, 5, B[1]); ell(16, 14 + bob, 2, 3, L[1]); P(9, 13 + bob, 3, 1, B[2]);
      if (look.spot) ell(10, 15 + bob, 2, 2, look.spot);
      line(15, 17 + bob, 15, GY, B[0], 2); line(18, 16 + bob, 18, GY, B[1], 2); P(17, GY, 3, 1, B[0]); P(7, GY - 1, 5, 2, B[0]);
      const hx = 19, hy = 6 + bob - (happy ? 1 : 0);
      ell(hx, hy, 4, 3, B[1]); P(hx + 2, hy + (happy ? -1 : 0), 5, 3, B[1]); P(hx + 2, hy + 2 + (happy ? -1 : 0), 5, 1, L[1]); P(hx + 6, hy + (happy ? -1 : 0), 2, 2, '#1d2530');
      P(hx - 2, hy - 3, 4, 1, B[2]);
      const flop = happy ? f % 2 : 0;
      P(hx - 3, hy - 2 - flop, 2, 5, Ec); P(hx - 2, hy - 3 - flop, 2, 1, Ec);
      if (happy) { P(hx, hy - 2, 1, 1, '#1d2530'); P(hx + 1, hy - 3, 1, 1, '#1d2530'); P(hx + 2, hy - 2, 1, 1, '#1d2530'); P(hx + 3, hy + 2, 2, 3, '#e07a8a'); P(hx - 1, hy, 2, 1, BLUSH); }
      else { P(hx + 1, hy - 2, 2, 2, '#1d2530'); P(hx + 1, hy - 2, 1, 1, '#ffffff'); }
    }
    if (st.flash) tint(g, w, h, 'rgba(255,255,255,0.6)');
    outline(g, w, h);
  }

  // ------------------------------------------------------------------ village cat, side view facing right (24 x 18 px)
  // pose: 'idle' (stands, tail sways, blink), 'walk' (8 frame prowl), 'sit' (tail curled round its feet),
  // 'happy' (sits, eyes shut, tail straight up with a twitching tip, purring shiver). look: { body, stripe, light }
  function drawCat(c, look, st) {
    const g = c.ctx, w = 24, h = 18; g.clearRect(0, 0, w, h);
    const { P, line, ell } = pen(g);
    const B = ramp(look.body || '#d8894a'), L = ramp(look.light || '#f4e4cc'), S = look.stripe || null;
    const f = st.frame | 0, pose = st.pose || 'idle', walk = pose === 'walk', sit = pose === 'sit' || pose === 'happy', happy = pose === 'happy';
    const GY = 17, ph = (f % 8) / 8 * Math.PI * 2, purr = happy ? f % 2 : 0;
    if (!sit) {
      const sway = walk ? Math.round(Math.sin(ph) * 1) : [0, 0, 1, 1, 1, 0, 0, -1][f % 8];
      line(5, 10, 3, 6 + sway, B[1], 2); line(3, 6 + sway, 4, 2 + sway, B[1], 2); P(4, 1 + sway, 2, 1, S || B[0]);
      const sw = (o) => walk ? Math.round(Math.sin(ph + o) * 1.6) : 0;
      line(7, 12, 7 + sw(Math.PI), GY - 1, B[0], 1); line(15, 12, 15 + sw(0.5), GY - 1, B[0], 1);
      ell(11, 11, 6, 3, B[1]); P(6, 8, 10, 1, B[2]); P(8, 13, 7, 1, L[1]);
      if (S) for (const x of [8, 11, 14]) P(x, 8, 1, 3, S);
      line(6, 12, 6 + sw(0), GY - 1, B[1], 2); line(14, 12, 14 + sw(Math.PI + 0.5), GY - 1, B[1], 2);
      const hx = 18, hy = 7;
      ell(hx, hy, 3, 3, B[1]); P(hx + 2, hy + 1, 2, 2, L[1]); P(hx + 3, hy, 1, 1, '#e08a9a');
      P(hx - 2, hy - 4, 2, 2, B[1]); P(hx - 2, hy - 5, 1, 1, B[1]); P(hx + 1, hy - 4, 2, 2, B[1]); P(hx + 2, hy - 5, 1, 1, B[1]); P(hx - 1, hy - 3, 1, 1, '#e08a9a');
      if (S) P(hx - 1, hy - 2, 3, 1, S);
      if (!walk && f % 8 === 7) P(hx, hy, 2, 1, '#1d2530'); else { P(hx, hy - 1, 2, 2, '#9ad86a'); P(hx + 1, hy - 1, 1, 2, '#1d2530'); }
    } else {
      const x0 = purr;
      if (happy) { const tip = f % 4 < 2 ? 1 : 0; line(6 + x0, 14, 4 + x0, 6, B[1], 2); line(4 + x0, 6, 4 + x0, 2, B[1], 2); P(5 + x0, 1 - tip, 2, 1, S || B[0]); }
      else { line(6, 16, 12, 16, B[1], 2); P(13, 15, 2, 1, S || B[0]); }
      ell(9 + x0, 12, 4, 5, B[1]); ell(11 + x0, 12, 2, 3, L[1]); P(6 + x0, 8, 3, 1, B[2]);
      if (S) for (const y of [10, 13]) P(6 + x0, y, 3, 1, S);
      line(11 + x0, 14, 11 + x0, GY - 1, B[1], 2); P(7 + x0, GY - 1, 4, 1, B[0]);
      const hx = 13 + x0, hy = 5;
      ell(hx, hy, 3, 3, B[1]); P(hx + 2, hy + 1, 2, 2, L[1]); P(hx + 3, hy, 1, 1, '#e08a9a');
      P(hx - 2, hy - 4, 2, 2, B[1]); P(hx - 2, hy - 5, 1, 1, B[1]); P(hx + 1, hy - 4, 2, 2, B[1]); P(hx + 2, hy - 5, 1, 1, B[1]); P(hx - 1, hy - 3, 1, 1, '#e08a9a');
      if (S) P(hx - 1, hy - 2, 3, 1, S);
      if (happy) { P(hx - 1, hy - 1, 1, 1, '#1d2530'); P(hx, hy - 2, 1, 1, '#1d2530'); P(hx + 1, hy - 1, 1, 1, '#1d2530'); P(hx - 2, hy + 1, 2, 1, BLUSH); }
      else if (f % 8 === 7) P(hx, hy, 2, 1, '#1d2530'); else { P(hx, hy - 1, 2, 2, '#9ad86a'); P(hx + 1, hy - 1, 1, 2, '#1d2530'); }
    }
    if (st.flash) tint(g, w, h, 'rgba(255,255,255,0.6)');
    outline(g, w, h);
  }

  const KINDS = {
    person: { pw: PW, ph: PH, w: 0.72, h: 1.08, draw: drawPerson },
    slime: { pw: 32, ph: 24, w: 0.78, h: 0.6, draw: drawSlime },
    wolf: { pw: 52, ph: 34, w: 1.3, h: 0.84, draw: drawWolf },
    wisp: { pw: 32, ph: 32, w: 0.8, h: 0.8, draw: drawWisp },
    golem: { pw: 44, ph: 34, w: 1.07, h: 0.83, draw: drawGolem },
    stag: { pw: 64, ph: 70, w: 1.89, h: 2.06, draw: drawStag },
    dog: { pw: 32, ph: 24, w: 0.8, h: 0.6, draw: drawDog },
    cat: { pw: 24, ph: 18, w: 0.6, h: 0.45, draw: drawCat },
  };

  // SP.make(THREE, kind, look, scale) -> { mesh, set(state) }
  SP.make = function (THREE, kind, look, scale = 1) {
    const K = KINDS[kind], c = card(THREE, K.w * scale, K.h * scale, K.pw, K.ph);
    c.kind = kind; c.look = look || {};
    c.set = function (st) {
      const key = JSON.stringify(st);
      if (key === c.key) return;
      c.key = key;
      const lk = st.look ? Object.assign({}, c.look, st.look) : c.look;
      K.draw(c, lk, st);
      // a side view facing left is the same drawing mirrored
      c.tex.repeat.x = st.flip ? -1 : 1; c.tex.offset.x = st.flip ? 1 : 0;
      c.tex.needsUpdate = true;
    };
    return c;
  };

  // which drawing to use for a character facing `a` (game angle) seen by a camera at yaw `yaw`
  // pixel-art surfaces: every lit material is shaded in a short brightness ramp, picked through a 4x4 Bayer
  // dither on a world-space texel grid (cells per metre, 22 in the village), plus a faint per-texel grain
  SP.pixelize = function (THREE, root, cells) {
    const CELLS = (cells || 22).toFixed(1);
    const seen = new Set();
    root.traverse(o => {
      if (!o.isMesh) return;
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
        if (!m || seen.has(m) || !(m.isMeshStandardMaterial) || Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') || m.transparent) return;
        seen.add(m);
        m.onBeforeCompile = (sh) => {
          sh.vertexShader = 'varying vec3 vAbW, vAbN;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
            vec4 abW = vec4(transformed, 1.0); vec3 abN = objectNormal;
            #ifdef USE_INSTANCING
              abW = instanceMatrix * abW; abN = mat3(instanceMatrix) * abN;
            #endif
            vAbW = (modelMatrix * abW).xyz; vAbN = normalize(mat3(modelMatrix) * abN);`);
          sh.fragmentShader = 'varying vec3 vAbW, vAbN;\nfloat abB2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }\nfloat abB4(vec2 a){ return abB2(0.5 * a) * 0.25 + abB2(a); }\n' +
            sh.fragmentShader.replace('#include <opaque_fragment>', `{
              vec3 an = abs(vAbN);
              vec2 q = an.y > max(an.x, an.z) ? vAbW.xz : (an.x > an.z ? vAbW.zy : vAbW.xy);
              vec2 cell = floor(q * ${CELLS});
              float b = abB4(cell);
              float l = max(dot(outgoingLight, vec3(0.299, 0.587, 0.114)), 1e-4);
              float sl = sqrt(l) * 14.0;
              float lq = floor(sl + (b - 0.5) * 0.12 + 0.5) / 14.0;
              float grain = 1.0;
              outgoingLight *= clamp(lq * lq / l, 0.0, 3.0) * grain;
            }
            #include <opaque_fragment>`);
        };
        m.customProgramCacheKey = () => 'ab-px' + CELLS;
        m.needsUpdate = true;
      });
    });
  };

  SP.view = function (a, yaw) {
    const dx = Math.cos(a), dz = Math.sin(a);
    const t = dx * Math.sin(yaw) + dz * Math.cos(yaw), r = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    if (Math.abs(t) > Math.abs(r) * 1.1) return { dir: t > 0 ? 'front' : 'back', flip: false };
    return { dir: 'side', flip: r < 0 };
  };
})();
