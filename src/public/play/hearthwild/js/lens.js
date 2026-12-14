// Hearthwild · the cozy lens. Every 3D scene is drawn through this small post chain so the whole
// game reads as one hand-built miniature: a tilt-shift band keeps the action sharp while the far
// woods and the near foreground melt away, warm light blooms softly, shadows lean cool blue,
// highlights lean honey, and a gentle vignette closes the frame like a storybook page.
// Look values come from each scene (D.look) and ease towards their targets every frame.
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// 9-tap Gaussian using linear sampling (5 fetches)
const BLUR = `
uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
void main() {
  vec4 c = texture2D(tSrc, vUv) * 0.2270270270;
  vec2 o1 = uDir * 1.3846153846, o2 = uDir * 3.2307692308;
  c += texture2D(tSrc, vUv + o1) * 0.3162162162; c += texture2D(tSrc, vUv - o1) * 0.3162162162;
  c += texture2D(tSrc, vUv + o2) * 0.0702702703; c += texture2D(tSrc, vUv - o2) * 0.0702702703;
  gl_FragColor = c;
}`;
// 4-tap box downsample (bilinear taps cover a 4x4 area)
const DOWN = `
uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
void main() {
  vec4 c = texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)) + texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0))
         + texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)) + texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0));
  gl_FragColor = c * 0.25;
}`;
const COMPOSE = `
uniform sampler2D tSharp, tHalf, tQuarter, tEighth;
uniform float uBand, uWidth, uSoft, uTopAmt, uBotAmt, uBloom, uThresh, uExposure, uSat, uWarm, uCool, uVig, uLift, uCon, uTime, uAspect;
uniform vec3 uBloomTint, uShadowTint, uHighTint, uVigTint;
uniform vec2 uSun; uniform float uSunAmt; uniform vec3 uSunTint;
varying vec2 vUv;
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 sharp = texture2D(tSharp, vUv).rgb;
  vec3 h = texture2D(tHalf, vUv).rgb, q = texture2D(tQuarter, vUv).rgb, e = texture2D(tEighth, vUv).rgb;
  // tilt-shift band: distance outside the sharp strip, weighted per side
  float dy = vUv.y - uBand;
  float ob = max(0.0, abs(dy) - uWidth) / max(0.001, uSoft);
  float m = clamp(ob, 0.0, 1.0) * (dy > 0.0 ? uTopAmt : uBotAmt);
  vec3 col = mix(sharp, h, clamp(m * 2.0, 0.0, 1.0));
  col = mix(col, q, clamp(m * 2.0 - 1.0, 0.0, 1.0));
  // soft bloom from the blurred levels
  vec3 b = max(q - uThresh, 0.0) * 0.55 + max(e - uThresh * 0.8, 0.0) * 1.0;
  col += b * uBloom * uBloomTint;
  // a warm sun haze where the light source sits on screen
  if (uSunAmt > 0.0) {
    vec2 d = (vUv - uSun) * vec2(uAspect, 1.0);
    float s = exp(-dot(d, d) * 5.0) * 0.6 + exp(-dot(d, d) * 40.0) * 0.4;
    col += uSunTint * s * uSunAmt;
  }
  col *= uExposure;
  #ifdef TONE_MAPPING
  col = toneMapping(col);
  #endif
  // grade (display-referred): honey highlights, blue-violet shadows, soft lifted blacks
  col = clamp((col - 0.5) * uCon + 0.5 + (uCon - 1.0) * 0.06, 0.0, 1.0);
  float l = luma(col);
  col = mix(vec3(l), col, uSat);
  float sh = 1.0 - smoothstep(0.0, 0.45, l), hi = smoothstep(0.45, 1.0, l);
  col += uShadowTint * sh * uCool + uHighTint * hi * uWarm;
  col = col * (1.0 - uLift) + uLift * vec3(0.16, 0.11, 0.08);
  // gentle storybook vignette
  vec2 v = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uAspect, 1.0) * 1.9;
  float vig = smoothstep(0.35, 1.25, length(v));
  col = mix(col, col * uVigTint, vig * uVig);
  // a whisper of dither so gradients in the sky never band
  col += (hash(vUv * 1000.0 + uTime) - 0.5) / 255.0;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  #include <colorspace_fragment>
}`;

export const LOOK_DEFAULT = {
  band: 0.5, width: 0.3, soft: 0.22, top: 0.0, bot: 0.0,
  bloom: 0.4, thresh: 0.78, exposure: 1.0, sat: 1.12, warm: 0.05, cool: 0.045, vig: 0.38, lift: 0.0, con: 1.1,
  sunX: 0.5, sunY: 0.8, sunAmt: 0.0,
  bloomTint: '#ffd9a8', shadowTint: '#3c4fa0', highTint: '#ffc070', vigTint: '#3a2012', sunTint: '#ffcf8a',
};
const NUM = ['band', 'width', 'soft', 'top', 'bot', 'bloom', 'thresh', 'exposure', 'sat', 'warm', 'cool', 'vig', 'lift', 'con', 'sunX', 'sunY', 'sunAmt'];
const COL = ['bloomTint', 'shadowTint', 'highTint', 'vigTint', 'sunTint'];

export function createLens(renderer) {
  const gl = renderer.getContext();
  const isGL2 = renderer.capabilities.isWebGL2;
  if (!isGL2 && !renderer.extensions.has('OES_texture_half_float')) return null;
  const type = THREE.HalfFloatType;
  const mk = (w, h, samples = 0) => {
    const t = new THREE.WebGLRenderTarget(w, h, { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: !!samples, samples: isGL2 ? samples : 0 });
    t.texture.generateMipmaps = false; return t;
  };
  const main = mk(4, 4, 4);
  const lv = [mk(2, 2), mk(2, 2), mk(1, 1), mk(1, 1), mk(1, 1), mk(1, 1)]; // half a/b, quarter a/b, eighth a/b

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const qScene = new THREE.Scene(); qScene.add(quad);
  const qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const sm = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const blurM = sm(BLUR, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
  const downM = sm(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
  const U = { tSharp: { value: main.texture }, tHalf: { value: lv[0].texture }, tQuarter: { value: lv[2].texture }, tEighth: { value: lv[4].texture }, uTime: { value: 0 }, uAspect: { value: 1 }, uSun: { value: new THREE.Vector2() } };
  const uName = { band: 'uBand', width: 'uWidth', soft: 'uSoft', top: 'uTopAmt', bot: 'uBotAmt', bloom: 'uBloom', thresh: 'uThresh', exposure: 'uExposure', sat: 'uSat', warm: 'uWarm', cool: 'uCool', vig: 'uVig', lift: 'uLift', con: 'uCon', sunAmt: 'uSunAmt', bloomTint: 'uBloomTint', shadowTint: 'uShadowTint', highTint: 'uHighTint', vigTint: 'uVigTint', sunTint: 'uSunTint' };
  for (const k in uName) U[uName[k]] = { value: COL.includes(k) ? new THREE.Color(LOOK_DEFAULT[k]) : LOOK_DEFAULT[k] };
  const compM = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: COMPOSE, uniforms: U, depthTest: false, depthWrite: false });
  compM.toneMapped = true; // three injects the renderer's tone map function as toneMapping()

  // current values (eased) and targets
  const cur = Object.assign({}, LOOK_DEFAULT), tgt = Object.assign({}, LOOK_DEFAULT);
  const curC = {}, tgtC = {}; COL.forEach((k) => { curC[k] = new THREE.Color(LOOK_DEFAULT[k]); tgtC[k] = new THREE.Color(LOOK_DEFAULT[k]); });
  let W = 0, H = 0, last = 0;

  function setSize(w, h, pr) {
    const fw = Math.max(1, Math.round(w * pr)), fh = Math.max(1, Math.round(h * pr));
    if (fw === W && fh === H) return; W = fw; H = fh;
    main.setSize(fw, fh);
    const s = [[2, 2], [2, 2], [4, 4], [4, 4], [8, 8], [8, 8]];
    lv.forEach((t, i) => t.setSize(Math.max(1, Math.round(fw / s[i][0])), Math.max(1, Math.round(fh / s[i][1]))));
  }
  function pass(mat, out) { quad.material = mat; renderer.setRenderTarget(out); renderer.render(qScene, qCam); }
  function down(src, out) { downM.uniforms.tSrc.value = src.texture; downM.uniforms.uTexel.value.set(0.5 / src.width, 0.5 / src.height); pass(downM, out); }
  function blur(a, b, r = 1) {
    blurM.uniforms.tSrc.value = a.texture; blurM.uniforms.uDir.value.set(r / a.width, 0); pass(blurM, b);
    blurM.uniforms.tSrc.value = b.texture; blurM.uniforms.uDir.value.set(0, r / b.height); pass(blurM, a);
  }

  return {
    set(look, snap) {
      for (const k of NUM) if (look[k] !== undefined) { tgt[k] = look[k]; if (snap) cur[k] = look[k]; }
      for (const k of COL) if (look[k] !== undefined) { tgtC[k].set(look[k]); if (snap) curC[k].copy(tgtC[k]); }
    },
    reset(look) { this.set(Object.assign({}, LOOK_DEFAULT, look || {}), true); },
    render(scene, camera) {
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now;
      const ease = 1 - Math.exp(-dt * 3);
      for (const k of NUM) cur[k] += (tgt[k] - cur[k]) * ease;
      for (const k of COL) curC[k].lerp(tgtC[k], ease);
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      setSize(size.x, size.y, 1);
      const prevTM = renderer.toneMapping;
      renderer.setRenderTarget(main); renderer.render(scene, camera);
      down(main, lv[0]); blur(lv[0], lv[1], 1.0);
      down(lv[0], lv[2]); blur(lv[2], lv[3], 1.2);
      down(lv[2], lv[4]); blur(lv[4], lv[5], 1.5); blur(lv[4], lv[5], 2.5);
      for (const k of NUM) if (uName[k]) U[uName[k]].value = cur[k];
      for (const k of COL) U[uName[k]].value.copy(curC[k]);
      U.uSun.value.set(cur.sunX, cur.sunY); U.uTime.value = (now / 1000) % 100; U.uAspect.value = size.x / size.y;
      renderer.toneMapping = prevTM;
      pass(compM, null);
    },
    dispose() { main.dispose(); lv.forEach((t) => t.dispose()); },
  };
}
