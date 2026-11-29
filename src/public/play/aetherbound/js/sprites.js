// Aetherbound: hand-drawn pixel sprites that stand in the 3D diorama (the "2.5D pixel art" look).
// Each character owns a tiny canvas that is redrawn only when its drawing changes (pose, frame, facing,
// tool). The canvas is shown on a camera-facing card that is lit by the scene and casts a real shadow.
// Sprites step (walk 4 frames at 8 fps, idle 2 frames); everything else in the world still glides.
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
    const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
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

  // ------------------------------------------------------------------ people (20 x 30 px)
  // look: { body, trim, hair, skin, hat: 'hair'|'cap'|'helmet'|'wizard'|'hood', small }
  const PW = 20, PH = 30;
  function drawPerson(c, look, st) {
    const g = c.ctx; g.clearRect(0, 0, PW, PH);
    const B = ramp(look.body), T = ramp(look.trim || '#e8e1d3'), Hh = ramp(look.hair || '#5a3a26'), S = ramp(look.skin || '#f2c8a2'), BOOT = ramp('#4a3428');
    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const dir = st.dir, f = st.frame | 0, walk = st.pose === 'walk', atk = st.pose === 'atk';
    const bob = st.pose === 'crouch' ? 3 : walk ? (f % 2) : (st.pose === 'idle' && f === 1 ? 1 : 0);
    const oy = 4 + bob;                         // top of head
    const lg = walk ? [0, 2, 0, -2][f] : 0;     // stride
    // legs
    if (dir === 'side') {
      px(8 - (lg > 0 ? 1 : 0), oy + 18, 2, 4 - Math.max(0, -lg) / 2, B[0]); px(10 + (lg > 0 ? 1 : 0), oy + 18, 2, 4 - Math.max(0, lg) / 2, B[0]);
      px(7 - lg / 2, oy + 21, 3, 2, BOOT[1]); px(10 + lg / 2, oy + 21, 3, 2, BOOT[0]);
    } else {
      px(7, oy + 18, 2, 3 - (lg > 0 ? 1 : 0), B[0]); px(11, oy + 18, 2, 3 - (lg < 0 ? 1 : 0), B[0]);
      px(6, oy + 21 - (lg > 0 ? 1 : 0), 3, 2, BOOT[1]); px(11, oy + 21 - (lg < 0 ? 1 : 0), 3, 2, BOOT[1]);
    }
    // tool on the back (drawn behind the body for front and side views)
    const back = (tool) => {
      if (!tool) return;
      if (tool === 'axe') { if (dir === 'front') { px(4, oy + 5, 1, 7, '#7a5238'); px(2, oy + 4, 3, 2, '#9aa2aa'); } else if (dir === 'side') { px(6, oy + 6, 1, 8, '#7a5238'); px(5, oy + 5, 3, 2, '#9aa2aa'); } }
      else { const bl = tool === 'iron' ? ['#c9ccd1', '#8c9096'] : ['#d6a66a', '#a07648']; if (dir === 'front') { px(14, oy + 4, 2, 2, '#7a5238'); px(13, oy + 6, 4, 1, '#5a3a26'); } else if (dir === 'side') { px(5, oy + 3, 1, 3, '#7a5238'); px(5, oy + 6, 1, 9, bl[0]); px(6, oy + 7, 1, 7, bl[1]); } }
    };
    if (dir !== 'back') { back(st.backA); back(st.backB); }
    // body / tunic
    if (dir === 'side') { px(7, oy + 9, 6, 9, B[1]); px(7, oy + 9, 1, 9, B[0]); px(12, oy + 10, 1, 7, B[2]); px(7, oy + 15, 6, 1, T[1]); }
    else { px(5, oy + 9, 10, 9, B[1]); px(5, oy + 9, 1, 9, B[0]); px(14, oy + 9, 1, 9, B[0]); px(6, oy + 10, 2, 6, B[2]); px(5, oy + 15, 10, 1, T[1]); if (dir === 'front') px(9, oy + 9, 2, 2, T[2]); }
    // arms
    const sw = walk ? [0, 1, 0, -1][f] : 0;
    if (dir === 'side') {
      if (atk) { px(12, oy + 10, 4, 2, B[1]); px(16, oy + 10, 1, 2, S[1]); }
      else { px(9, oy + 10 + sw, 2, 5, B[0]); px(9, oy + 15 + sw, 2, 1, S[1]); }
    } else {
      px(3, oy + 10 - sw, 2, 6, B[0]); px(3, oy + 16 - sw, 2, 1, S[1]);
      if (atk && dir === 'front') { px(15, oy + 9, 2, 4, B[0]); px(15, oy + 8, 2, 1, S[1]); }
      else { px(15, oy + 10 + sw, 2, 6, B[0]); px(15, oy + 16 + sw, 2, 1, S[1]); }
    }
    // head
    if (dir === 'back') { px(6, oy, 8, 9, Hh[1]); px(6, oy, 8, 1, Hh[2]); px(6, oy + 8, 8, 1, Hh[0]); px(7, oy + 9, 6, 1, S[0]); }
    else if (dir === 'side') { px(7, oy, 7, 9, S[1]); px(7, oy + 7, 7, 2, S[0]); px(12, oy + 4, 1, 2, '#2a1d1a'); px(7, oy, 7, 3, Hh[1]); px(7, oy, 3, 7, Hh[1]); px(8, oy, 5, 1, Hh[2]); }
    else { px(6, oy, 8, 9, S[1]); px(6, oy + 7, 8, 2, S[0]); px(7, oy + 4, 2, 2, '#2a1d1a'); px(11, oy + 4, 2, 2, '#2a1d1a'); px(7, oy + 4, 1, 1, '#ffffff'); px(11, oy + 4, 1, 1, '#ffffff'); px(9, oy + 7, 2, 1, S[0]); px(6, oy, 8, 3, Hh[1]); px(6, oy, 1, 6, Hh[1]); px(13, oy, 1, 6, Hh[1]); px(7, oy, 6, 1, Hh[2]); }
    // headwear
    if (look.hat === 'cap') { const C = ramp(look.body); px(5, oy - 1, 10, 3, C[1]); px(6, oy - 2, 8, 1, C[2]); if (dir === 'front') px(5, oy + 2, 10, 1, C[0]); else if (dir === 'side') px(12, oy + 2, 4, 1, C[0]); }
    if (look.hat === 'helmet') { const M = ramp('#9aa3ad'); px(5, oy - 1, 10, 4, M[1]); px(6, oy - 2, 8, 1, M[2]); px(5, oy + 2, 10, 1, M[0]); }
    if (look.hat === 'wizard') { const W = ramp('#4a3f6b'); px(4, oy, 12, 2, W[1]); px(6, oy - 3, 8, 3, W[1]); px(8, oy - 6, 5, 3, W[1]); px(10, oy - 8, 3, 2, W[2]); px(6, oy - 1, 8, 1, ramp('#c8a038')[1]); }
    if (look.hat === 'long') { if (dir === 'back') px(6, oy + 8, 8, 4, Hh[1]); else if (dir === 'side') px(7, oy + 3, 3, 9, Hh[1]); else { px(5, oy + 1, 2, 11, Hh[1]); px(13, oy + 1, 2, 11, Hh[1]); px(5, oy + 11, 2, 1, Hh[0]); px(13, oy + 11, 2, 1, Hh[0]); } }
    if (look.hat === 'hood') { px(5, oy - 1, 10, 4, B[0]); px(5, oy, 2, 8, B[0]); px(13, oy, 2, 8, B[0]); }
    if (dir === 'back') { back(st.backA); back(st.backB); }
    // things carried in the arms (the opening): a swaddled baby, a lit phone
    if (st.carry === 'baby' && dir !== 'back') { const P = ramp('#f2a7c0'), x = dir === 'side' ? 9 : 6, wd = dir === 'side' ? 6 : 8; px(x, oy + 11, wd, 4, P[1]); px(x, oy + 11, wd, 1, P[2]); px(x, oy + 14, wd, 1, P[0]); px(x + (dir === 'side' ? 3 : 1), oy + 11, 3, 2, S[1]); }
    if (st.carry === 'phone' && dir !== 'back') { px(dir === 'side' ? 13 : 8, oy + 12, 3, 4, '#2a2f3a'); px(dir === 'side' ? 13 : 8, oy + 12, 2, 3, '#d8efff'); }
    // tool in hand
    if (st.held) {
      const metal = st.held === 'iron' || st.held === 'axe', blade = st.held === 'iron' ? ['#e4e7ea', '#9aa0a6'] : ['#d6a66a', '#a07648'];
      if (atk) {
        const k = st.atk || 0;  // 0 = raised, 1 = follow-through
        if (dir === 'side') {
          if (k < 0.5) { px(15, oy - 3, 1, 12, blade[0]); px(16, oy - 2, 1, 10, blade[1]); }
          else { px(16, oy + 10, 4, 1, blade[0]); px(16, oy + 11, 4, 1, blade[1]); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(14, oy + 3, 1, 7); g.fillRect(15, oy + 2, 3, 1); }
          if (st.held === 'axe') px(k < 0.5 ? 14 : 19, k < 0.5 ? oy - 4 : oy + 9, 3, 3, '#9aa2aa');
        } else if (dir === 'front') {
          if (k < 0.5) { px(16, oy - 4, 1, 12, blade[0]); px(17, oy - 3, 1, 10, blade[1]); }
          else { px(10, oy + 17, 9, 1, blade[0]); px(10, oy + 18, 9, 1, blade[1]); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(17, oy + 6, 1, 10); }
          if (st.held === 'axe') px(k < 0.5 ? 15 : 9, k < 0.5 ? oy - 5 : oy + 16, 3, 3, '#9aa2aa');
        } else { px(9, oy - 6, 2, 7, blade[0]); }
      } else if (dir !== 'back') {
        const hx = dir === 'side' ? 10 : 15, hy = oy + 15;
        if (st.held === 'axe') { px(hx, hy - 2, 1, 7, '#7a5238'); px(hx + 1, hy + 3, 2, 2, '#9aa2aa'); }
        else { px(hx, hy, 1, 1, '#5a3a26'); px(hx + (dir === 'side' ? 1 : 0), hy + 1, 1, 6, blade[0]); }
      }
      void metal;
    }
    if (st.flash) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(0, 0, PW, PH); g.globalCompositeOperation = 'source-over'; }
    outline(g, PW, PH);
  }

  // ------------------------------------------------------------------ slime (18 x 14 px)
  function drawSlime(c, look, st) {
    const g = c.ctx, w = 18, h = 14; g.clearRect(0, 0, w, h);
    const G = ramp(look.body || '#7cc46a'), f = st.frame | 0, sq = f % 2;
    const px = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); };
    px(3 - sq, 5 + sq, 12 + 2 * sq, 7 - sq, G[1]); px(4 - sq, 3 + sq, 10 + 2 * sq, 2, G[1]); px(6, 2 + sq, 6, 1, G[1]);
    px(3 - sq, 10, 12 + 2 * sq, 2, G[0]); px(5, 4 + sq, 3, 2, G[2]); px(5, 4 + sq, 1, 1, '#ffffff');
    const ex = st.dir === 'side' ? 2 : 0, eye = st.dir === 'back' ? null : '#1d2530';
    if (eye) { px(6 + ex, 7 + sq, 2, 2, '#ffffff'); px(10 + ex, 7 + sq, 2, 2, '#ffffff'); px(7 + ex, 8 + sq, 1, 1, eye); px(11 + ex, 8 + sq, 1, 1, eye); }
    if (st.flash) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; }
    outline(g, w, h);
  }

  // ------------------------------------------------------------------ wolf, side view facing right (28 x 18 px)
  function drawWolf(c, look, st) {
    const g = c.ctx, w = 28, h = 18; g.clearRect(0, 0, w, h);
    const Wc = ramp(look.body || '#6d6f7c'), f = st.frame | 0, run = st.pose === 'walk', lunge = st.pose === 'atk';
    const px = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); };
    const lift = lunge ? -1 : run ? [0, -1, 0, -1][f] : 0;
    // legs (4 frame gallop)
    const L = run ? [[0, 2], [2, 0], [0, -2], [-2, 0]][f] : [0, 0];
    px(7 + L[0], 12, 2, 4, Wc[0]); px(10 - L[0], 12, 2, 4, Wc[1]); px(17 + L[1], 12, 2, 4, Wc[0]); px(20 - L[1], 12, 2, 4, Wc[1]);
    // body, belly, tail
    px(6, 6 + lift, 16, 7, Wc[1]); px(7, 11 + lift, 14, 2, Wc[0]); px(8, 6 + lift, 12, 1, Wc[2]);
    px(2, 4 + lift, 4, 2, Wc[1]); px(1, 3 + lift, 2, 2, Wc[2]);
    // head and ears
    px(21, 3 + lift, 6, 6, Wc[1]); px(25, 6 + lift, 3, 3, Wc[1]); px(22, 1 + lift, 2, 2, Wc[0]); px(25, 1 + lift, 2, 2, Wc[0]);
    px(24, 4 + lift, 1, 1, look.eye || '#ffd04a'); px(27, 7 + lift, 1, 1, '#1d2530');
    if (lunge) px(24, 9 + lift, 4, 1, '#ffffff');
    if (st.flash) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; }
    outline(g, w, h);
  }

  const KINDS = {
    person: { pw: PW, ph: PH, w: 0.72, h: 1.08, draw: drawPerson },
    slime: { pw: 18, ph: 14, w: 0.78, h: 0.6, draw: drawSlime },
    wolf: { pw: 28, ph: 18, w: 1.3, h: 0.84, draw: drawWolf },
  };

  // SP.make(THREE, kind, look, scale) -> { mesh, set(state) }
  SP.make = function (THREE, kind, look, scale = 1) {
    const K = KINDS[kind], c = card(THREE, K.w * scale, K.h * scale, K.pw, K.ph);
    c.kind = kind; c.look = look || {};
    c.set = function (st) {
      const key = JSON.stringify(st);
      if (key === c.key) return;
      c.key = key; K.draw(c, c.look, st);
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
              float sl = sqrt(l) * 8.0;
              float lq = floor(sl + (b - 0.5) * 0.34 + 0.5) / 8.0;
              float grain = 0.965 + 0.07 * fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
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
