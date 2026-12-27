// Everything that puts the sea on the screen. Each frame: the wake, the shadows, the mirror image,
// whatever is swimming below, then the scene itself, the glow and the finish.
import * as T from '../vendor/three.module.min.js';
import * as S from './shaders.js';
import { Ocean } from './ocean.js';
import { buildSolids, buildBuoy, BEACONS, SHORE, ROCKS } from './course.js';

export const SPAN = 112;
const HF = T.HalfFloatType, WAVES = matchMedia('(pointer: coarse)').matches ? 128 : 256, DEF = { SPAN: SPAN.toFixed(1), NN: WAVES.toFixed(1), HALF: (0.5 / WAVES).toFixed(7) };
const rt = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, { type: HF, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, ...o });
const depthTex = (w, h) => { const d = new T.DepthTexture(w, h, T.UnsignedIntType); d.minFilter = d.magFilter = T.NearestFilter; return d; };
const arr = (n) => new Float32Array(n);

async function model(name) {
  const res = await fetch(new URL(`../assets/${name}.mesh`, import.meta.url)); if (!res.ok) throw new Error('Could not load ' + name);
  let b = await res.arrayBuffer(); if (new Uint16Array(b, 0, 1)[0] === 0x8b1f) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); // some servers unpack it for us
  const h = new Uint32Array(b, 0, 2), n = h[0], scale = new Float32Array(b, 8, 1)[0], pos = new Int16Array(b, 16, n * 4), w = new Uint16Array(b, 16, n * 4);
  for (let i = 3; i < n * 4; i += 4) pos[i] = w[i] >> 1;
  const g = new T.BufferGeometry(); g.setAttribute('pos4', new T.BufferAttribute(pos, 4, true)); g.setAttribute('nor4', new T.BufferAttribute(new Int8Array(b, 16 + 8 * n, n * 4), 4, true)); g.setAttribute('mask', new T.BufferAttribute(new Uint8Array(b, 16 + 12 * n, n * 4), 4, true)); g.setIndex(new T.BufferAttribute(new Uint32Array(b, 16 + 16 * n, h[1]), 1)); g.userData.scale = scale; return g;
}

export class View {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' }); r.autoClear = false; r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.setPixelRatio(1); r.shadowMap.enabled = false;
    this.cam = new T.PerspectiveCamera(66, 1, 0.09, 1500); this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new T.Scene(); this.qs.add(this.quad); this.qc = new T.OrthographicCamera(); this.scale = 1; this.msaa = 4; this.inv = { value: new T.Matrix4() };
    const u = (v) => ({ value: v });
    this.u = { uSea: u([0, 1]), uT: u(0), uNight: u(0), uFear: u(0), uFog: u(0.004), uShOn: u(1), uMir: u(1), uLampK: u(0), uLureK: u(0), uHouseK: u(0), uCam: u(arr(3)), uSun: u(arr(3)), uSunC: u(arr(3)), uLampP: u(arr(3)), uLampD: u([0, 0, 1]), uLure: u([0, -99, 0]), uHouseP: u(arr(3)), uHouseD: u([0, 0, 1]), uShM: u(new T.Matrix4()), uDisc: u(1), uClip: u(0), uTm: u(0), uFwd: u([0, 0, 1]), uRun: u(0), uRain: u(0), uUnder: u(0), uClear: u(0),
      tNoise: u(null), tFoam: u(null), tLime: u(null), tD0: u(null), tD1: u(null), tD2: u(null), tN0: u(null), tN1: u(null), tN2: u(null), tShore: u(null), uRk: u(arr(16).fill(1e5)), tStone: u(null), tScale: u(null), tHide: u(null), tSkyA: u(null), tSkyB: u(null), tShadow: u(null), tTrail: u(null), uTrailAt: u([0, 0]), tRefl: u(null), tSub: u(null), tSubD: u(null), uRes: u([1, 1]), uNF: u([0.09, 1500]) };
  }
  mat(src, own = {}, o = {}) { return new T.ShaderMaterial({ vertexShader: src.vs, fragmentShader: src.fs, uniforms: { ...this.u, ...own }, defines: DEF, side: T.DoubleSide, ...o }); }
  pass(fs, uniforms = {}) { return new T.ShaderMaterial({ vertexShader: S.QUAD_VS, fragmentShader: fs, uniforms, defines: DEF, depthTest: false, depthWrite: false }); }
  blit(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc); }
  async load(tick = () => {}) {
    const files = ['leviathan', 'maw', 'arm', 'ski']; let done = 0; const geo = await Promise.all(files.map((f) => model(f).then((g) => { tick(++done / 6); return g; })));
    const r = this.r, aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
    for (const [k, [n, fs, fl]] of Object.entries(S.BAKE)) { const t = rt(n, n, { type: fl ? HF : T.UnsignedByteType, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, anisotropy: aniso }), m = this.pass(fs, { uPx: { value: [1 / n, 1 / n] } }); this.blit(m, t); m.dispose(); this.u['t' + k[0].toUpperCase() + k.slice(1)].value = t.texture; }
    for (const [k, n] of [['tSkyA', 0], ['tSkyB', 1]]) { const t = rt(2048, 1024, { wrapS: T.RepeatWrapping, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), m = this.pass(S.SKY_BAKE, { uPx: { value: [1 / 2048, 1 / 1024] }, uNightSky: { value: n }, uSunD: { value: n ? MOON : SUN } }); this.blit(m, t); m.dispose(); this.u[k].value = t.texture; }
    this.ocean = new Ocean(r, WAVES); { const t = new T.DataTexture(SHORE, SHORE.length, 1, T.RedFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; this.u.tShore.value = t; } tick(5 / 6); this.world(geo); this.trail = [0, 1].map(() => { const t = rt(512, 512); r.setRenderTarget(t); r.clear(); return t; }); this.tAt = [0, 0];
    this.trailM = this.pass(S.TRAIL, { tPrev: { value: null }, tNoise: this.u.tNoise, uAt: { value: arr(4) }, uSki: { value: arr(4) }, uSkiV: { value: arr(4) }, uDt: { value: 0.016 }, uT: this.u.uT, uMo: { value: arr(24) } });
    this.sh = rt(2048, 2048, { type: T.UnsignedByteType, depthBuffer: true, depthTexture: depthTex(2048, 2048) }); this.u.tShadow.value = this.sh.depthTexture; this.shCam = new T.OrthographicCamera(-62, 62, 62, -62, 1, 420); this.resize(); tick(1);
  }
  world(geo) {
    const glow = { value: 1 }, solid = this.solidM = this.mat(S.SOLID, { uGlow: glow }); this.lit = glow; const depth = this.depthM = new T.ShaderMaterial({ vertexShader: 'void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}', fragmentShader: S.DEPTH_FS, side: T.DoubleSide });
    const geom = (b) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(b.p), 3)); const n = Int8Array.from(b.n, (x) => Math.round(x * 127)); g.setAttribute('normal', new T.BufferAttribute(n, 3, true)); g.setAttribute('mat', new T.BufferAttribute(new Uint8Array(b.m), 1)); g.setAttribute('ao', new T.BufferAttribute(b.a ? new Uint8Array(b.a) : new Uint8Array(b.m.length).fill(255), 1, true)); if (b.i) g.setIndex(new T.BufferAttribute(new Uint32Array(b.i), 1)); g.computeBoundingSphere(); return g; };
    this.main = new T.Scene(); this.solids = buildSolids().map((b) => { const m = new T.Mesh(geom(b), solid); m.frustumCulled = false; m.userData = { m: solid, d: depth, c: m.geometry.boundingSphere.center, r: m.geometry.boundingSphere.radius }; this.main.add(m); return m; });
    this.houseM = this.mat(S.SOLID, { uGlow: { value: 0 } }); const h = this.solids.at(-1); h.material = h.userData.m = this.houseM;
    const bg = geom(buildBuoy()); this.buoys = BEACONS.map((b) => { const mt = this.mat(S.SOLID, { uGlow: { value: 0 } }), m = new T.Mesh(bg, mt); m.frustumCulled = false; m.position.set(b.x, 0, b.z); m.userData = { m: mt, d: depth, c: m.position, r: 4 }; this.main.add(m); return m; });
    this.geo = geo; this.beasts = Array.from({ length: 6 }, () => { const own = { uF: { value: arr(4) }, uU: { value: arr(4) }, uK: { value: arr(4) }, uS: { value: arr(256) }, uScale: { value: 1 } }, m = this.mat(S.BEAST, { ...own, uSub: { value: 0 } }), s = this.mat(S.BEAST, { ...own, uSub: { value: 1 } }), d = this.mat({ vs: S.BEAST.depthVs, fs: S.DEPTH_FS }, own), x = new T.Mesh(geo[0], m); x.frustumCulled = false; x.visible = false; x.userData = { m, d, s, own, beast: 1 }; this.main.add(x); return x; });
    // sky, water, spray, rain
    const full = new T.PlaneGeometry(2, 2); this.sky = new T.Mesh(full, this.mat(S.SKY, { uInv: this.inv }, { depthWrite: false })); this.sky.frustumCulled = false; this.sky.renderOrder = 5;
    const rings = 330, spokes = 288, p = arr((rings + 1) * (spokes + 1) * 3), ix = new Uint32Array(rings * spokes * 6); let o = 0; for (let i = 0; i <= rings; i++) for (let j = 0; j <= spokes; j++) { p[o++] = i ? 0.35 * Math.pow(1500 / 0.35, (i - 1) / (rings - 1)) : 0; p[o++] = (j / spokes) * Math.PI * 2; p[o++] = 0; } o = 0; for (let i = 0; i < rings; i++) for (let j = 0; j < spokes; j++) { const a = i * (spokes + 1) + j, b = a + spokes + 1; ix.set([a, b, a + 1, a + 1, b, b + 1], o); o += 6; }
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.BufferAttribute(p, 3)); wg.setIndex(new T.BufferAttribute(ix, 1)); this.water = new T.Mesh(wg, this.mat(S.WATER)); this.water.frustumCulled = false; this.water.renderOrder = 10;
    const inst = (n) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', full.getAttribute('position')); g.setIndex(full.index); g.instanceCount = n; return g; }, soft = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
    const sg = inst(0); this.ip = new T.InstancedBufferAttribute(arr(2400 * 4), 4).setUsage(T.DynamicDrawUsage); this.iv = new T.InstancedBufferAttribute(arr(2400 * 4), 4).setUsage(T.DynamicDrawUsage); sg.setAttribute('ip', this.ip); sg.setAttribute('iv', this.iv); this.spray = new T.Mesh(sg, this.mat(S.SPRAY, {}, soft)); this.spray.frustumCulled = false; this.spray.renderOrder = 20;
    const rg = inst(1500), q = arr(1500 * 4); for (let i = 0; i < q.length; i++) q[i] = Math.random(); rg.setAttribute('ip', new T.InstancedBufferAttribute(q, 4)); this.rain = new T.Mesh(rg, this.mat(S.RAIN, {}, soft)); this.rain.frustumCulled = false; this.rain.renderOrder = 21; this.fx = [this.sky, this.water, this.spray, this.rain]; this.main.add(...this.fx);
    // the ski, and the sonar screen in its console
    this.body = { value: new T.Matrix4() }; this.skiU = { uBody: this.body, uScale: { value: geo[3].userData.scale }, uSteer: { value: 0 }, uArm: { value: 0 }, uOff: { value: 0 }, uWetK: { value: 0.5 }, uUse: { value: 0.6 } }; this.skiS = new T.Scene(); this.ski = new T.Mesh(geo[3], this.mat(S.SKI, this.skiU)); this.ski.frustumCulled = false; this.skiS.add(this.ski);
    const cv = this.sonar = document.createElement('canvas'); cv.width = 384; cv.height = 212; this.sonarT = new T.CanvasTexture(cv); this.sonarT.generateMipmaps = true; this.sonarT.minFilter = T.LinearMipmapLinearFilter; this.sonarT.anisotropy = 4;
    this.screen = new T.Mesh(new T.PlaneGeometry(0.272, 0.150), new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { t: { value: this.sonarT }, uBody: this.body, uK: this.screenK = { value: 1 } }, vertexShader: `uniform mat4 uBody;varying vec2 vU;void main(){vU=vec2(uv.x,uv.y);float z=${SCR_Z},y=.945+position.y;vec3 p=vec3(-position.x,.92*y-.39*z,.39*y+.92*z);gl_Position=projectionMatrix*viewMatrix*uBody*vec4(p,1.);}`, fragmentShader: `varying vec2 vU;uniform sampler2D t;uniform float uK;void main(){vec2 q=abs(vU-.5)*2.;vec2 c=max(q-vec2(.90,.84),0.)/vec2(.10,.16);if(dot(c,c)>1.)discard;vec3 k=texture2D(t,vU).rgb;gl_FragColor=vec4(k*k*uK,1.);}` })); this.screen.frustumCulled = false; this.skiS.add(this.screen);
  }
  resize(w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2)) {
    this.r.setSize(Math.round(w * dpr), Math.round(h * dpr), false); this.css = [w, h, dpr]; const W = Math.max(2, Math.round(w * dpr * this.scale)), H = Math.max(2, Math.round(h * dpr * this.scale)); this.size = [W, H]; for (const t of [this.hdr, this.refl, this.sub, ...(this.chain ?? []), ...(this.ups ?? [])]) { t?.depthTexture?.dispose(); t?.dispose(); }
    this.hdr = rt(W, H, { samples: this.msaa, depthBuffer: true, depthTexture: depthTex(W, H) }); const a = Math.ceil(W / 2), b = Math.ceil(H / 2); this.refl = rt(a, b, { depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); this.sub = rt(a, b, { depthBuffer: true, depthTexture: depthTex(a, b) });
    this.chain = []; this.ups = []; let x = W, y = H; for (let i = 0; i < 6; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); this.chain.push(rt(x, y)); if (i < 5) this.ups.push(rt(x, y)); } this.u.tRefl.value = this.refl.texture; this.u.tSub.value = this.sub.texture; this.u.tSubD.value = this.sub.depthTexture; this.u.uRes.value = [W, H]; this.cam.aspect = W / H;
    this.down ??= this.pass(S.DOWN, { a0: { value: null }, uPx: { value: [0, 0] } }); this.up ??= this.pass(S.UP, { a0: { value: null }, a1: { value: null }, uPx: { value: [0, 0] } });
    this.fin ??= this.pass(S.FINAL, { a0: { value: null }, a1: { value: null }, tD: { value: null }, tNoise: this.u.tNoise, tFoam: this.u.tFoam, uRes: this.u.uRes, uNF: this.u.uNF, uT: this.u.uT, uUnder: this.u.uUnder, uNight: this.u.uNight, uFear: this.u.uFear, uSheet: { value: 0 }, uExpo: { value: 1 }, uDrops: { value: 0 }, uFade: { value: 0 }, uCine: { value: 0 }, uFw: { value: arr(3) }, uUpv: { value: arr(3) }, uTan: { value: 1 }, uVP: { value: new T.Matrix4() }, uIV: this.inv, uVel: { value: arr(3) } });
  }
  swap(k) { for (const m of this.main.children) if (m.userData.m) { m.material = m.userData[k]; } }
  // f: everything the game knows this frame
  draw(f) {
    const { r, u, cam } = this, c = f.cam; u.uT.value = u.uTm.value = f.t; u.uCam.value = c.p; for (const k in f.u) u[k].value = f.u[k];
    cam.fov = c.fov; cam.position.set(...c.p); cam.up.set(...c.U); cam.lookAt(c.p[0] + c.F[0], c.p[1] + c.F[1], c.p[2] + c.F[2]); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.inv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    this.ocean.update(f.t, f.u.uSea[1], f.dt, u); { const k = ROCKS.map((q) => [Math.hypot(q.x - c.p[0] - c.F[0] * 30, q.z - c.p[2] - c.F[2] * 30), q]).sort((a, b) => a[0] - b[0]); for (let i = 0; i < 4; i++) u.uRk.value.set([k[i][1].x, k[i][1].z, k[i][1].r * 1.02, 0], i * 4); }
    // the wake
    const tm = this.trailM.uniforms, cell = SPAN / 512, ax = Math.round((f.ski.p[0] + f.ski.F[0] * 24) / cell) * cell, az = Math.round((f.ski.p[2] + f.ski.F[2] * 24) / cell) * cell;
    if (f.dt > 0) { if (Math.hypot(ax - this.tAt[0], az - this.tAt[1]) > SPAN) for (const t of this.trail) { r.setRenderTarget(t); r.setClearColor(0, 0); r.clear(); } tm.uAt.value.set([ax, az, this.tAt[0], this.tAt[1]]); tm.uSki.value.set([f.ski.p[0], f.ski.p[2], 0, 0]); const h = Math.hypot(f.ski.F[0], f.ski.F[2]) || 1; tm.uSkiV.value.set([f.ski.F[0] / h, f.ski.F[2] / h, f.ski.speed, f.ski.wet]); tm.uDt.value = Math.min(f.dt, 0.033); tm.uMo.value.set(f.mo); tm.tPrev.value = this.trail[0].texture; this.blit(this.trailM, this.trail[1]); this.trail.reverse(); this.tAt = [ax, az]; }
    u.tTrail.value = this.trail[0].texture; u.uTrailAt.value = this.tAt;
    // what can be seen from here
    const far = Math.min(900, 2.9 / u.uFog.value); for (const m of [...this.solids, ...this.buoys]) { const s = m.userData, dx = s.c.x - c.p[0], dz = s.c.z - c.p[2], d = Math.hypot(dx, dz); m.visible = d < far + s.r && dx * c.F[0] + dz * c.F[2] > -s.r - 6 || m === this.solids.at(-1) && f.house; }
    f.buoys.forEach((b, i) => { const m = this.buoys[i]; m.position.y = b.y; m.rotation.set(b.tx, 0, b.tz); m.userData.m.uniforms.uGlow.value = b.lit; }); this.houseM.uniforms.uGlow.value = u.uHouseK.value;
    let n = 0; const kinds = f.kinds, dt = f.pack; for (; n < f.n; n++) { const m = this.beasts[n], o = m.userData.own, q = n * 268; m.geometry = this.geo[kinds[n]]; o.uScale.value = m.geometry.userData.scale; o.uF.value = dt.slice(q, q + 4); o.uU.value = dt.slice(q + 4, q + 8); o.uK.value = dt.slice(q + 8, q + 12); o.uS.value = dt.slice(q + 12, q + 268); m.visible = true; } for (; n < 6; n++) this.beasts[n].visible = false;
    this.ip.array.set(f.spray.p.subarray(0, f.spray.n * 4)); this.iv.array.set(f.spray.v.subarray(0, f.spray.n * 4)); this.ip.needsUpdate = this.iv.needsUpdate = true; this.spray.geometry.instanceCount = f.spray.n; for (const x of this.fx) x.visible = false;
    // shadows
    u.uShOn.value = 0; if (f.shadows) { const s = u.uSun.value, sc = this.shCam, e = 124 / 2048, qx = Math.round((c.p[0] + c.F[0] * 42) / e) * e, qz = Math.round((c.p[2] + c.F[2] * 42) / e) * e; sc.position.set(qx + s[0] * 200, s[1] * 200, qz + s[2] * 200); sc.lookAt(qx, 0, qz); sc.updateMatrixWorld(); sc.updateProjectionMatrix(); this.swap('d'); r.setRenderTarget(this.sh); r.clear(); r.render(this.main, sc); u.uShM.value.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse); }
    // the mirror image, and what is below
    const dry = u.uUnder.value < 0.5; r.setClearColor(0, 0); if (dry) { this.swap('m'); u.uMir.value = -1; u.uClip.value = 1; r.setRenderTarget(this.refl); r.clear(); r.render(this.main, cam); u.uMir.value = 1; u.uClip.value = 0; } r.setRenderTarget(this.sub); r.clear(); if (dry && f.n) { this.swap('s'); const v = this.solids.concat(this.buoys).filter((m) => m.visible); for (const m of v) m.visible = false; r.render(this.main, cam); for (const m of v) m.visible = true; }
    // the scene
    this.swap('m'); u.uShOn.value = f.shadows ? 1 : 0; for (const x of this.fx) x.visible = true; this.rain.visible = u.uRain.value > 0.01 && dry; r.setRenderTarget(this.hdr); r.clear(); r.render(this.main, cam);
    const gl = r.getContext(); if (f.showSki) { gl.depthRange(0, 0.0015); this.body.value.set(...f.ski.m); this.skiU.uSteer.value = f.ski.steer; this.skiU.uArm.value = f.ski.arm; this.skiU.uWetK.value = f.ski.wetK; this.screenK.value = f.ski.screen; r.render(this.skiS, cam); gl.depthRange(0, 1); }
    // glow, then finish
    let src = this.hdr; for (const t of this.chain) { this.down.uniforms.a0.value = src.texture; this.down.uniforms.uPx.value = [0.5 / t.width, 0.5 / t.height]; this.blit(this.down, t); src = t; } for (let i = 4; i >= 0; i--) { this.up.uniforms.a0.value = src.texture; this.up.uniforms.a1.value = this.chain[i].texture; this.up.uniforms.uPx.value = [1 / src.width, 1 / src.height]; this.blit(this.up, this.ups[i]); src = this.ups[i]; }
    const q = this.fin.uniforms; q.a0.value = this.hdr.texture; q.a1.value = src.texture; q.tD.value = this.hdr.depthTexture; q.uFw.value = c.F; q.uUpv.value = c.U; q.uTan.value = Math.tan((c.fov * Math.PI) / 360); q.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); q.uVel.value = f.vel; for (const k in f.fin) q[k].value = f.fin[k]; this.blit(this.fin, null);
  }
}
const unit = (a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
export const SUN = unit(0.66, 0.135), MOON = unit(0.42, 0.40);
const SCR_Z = '(.070-.0315)';
