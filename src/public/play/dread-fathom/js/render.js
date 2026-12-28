// Everything that puts the river on the screen. Each frame: the waves, the wake, the shadows, the mirror image,
// whatever is swimming below, then the scene itself, the glow and the finish.
import * as T from '../vendor/three.module.min.js';
import * as S from './shaders.js';
import { Ocean } from './ocean.js';
import { bytes, shapes, picture } from './load.js';
import { Rider } from './rider.js';
import { TREES, BEACONS, SHORE, strip } from './course.js';

export const SPAN = 112;
const PHONE = matchMedia('(pointer: coarse)').matches, HF = T.HalfFloatType, WAVES = PHONE ? 128 : 256, DEF = { SPAN: SPAN.toFixed(1), NN: WAVES.toFixed(1), HALF: (0.5 / WAVES).toFixed(7) };
const rt = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, { type: HF, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, ...o });
const depthTex = (w, h) => { const d = new T.DepthTexture(w, h, T.UnsignedIntType); d.minFilter = d.magFilter = T.NearestFilter; return d; };
const arr = (n) => new Float32Array(n);

async function model(name) {
  const b = await bytes(name + '.mesh'), h = new Uint32Array(b, 0, 2), n = h[0], scale = new Float32Array(b, 8, 1)[0], pos = new Int16Array(b, 16, n * 4), w = new Uint16Array(b, 16, n * 4);
  for (let i = 3; i < n * 4; i += 4) pos[i] = w[i] >> 1;
  const g = new T.BufferGeometry(); g.setAttribute('pos4', new T.BufferAttribute(pos, 4, true)); g.setAttribute('nor4', new T.BufferAttribute(new Int8Array(b, 16 + 8 * n, n * 4), 4, true)); g.setAttribute('mask', new T.BufferAttribute(new Uint8Array(b, 16 + 12 * n, n * 4), 4, true)); g.setIndex(new T.BufferAttribute(new Uint32Array(b, 16 + 16 * n, h[1]), 1)); g.userData.scale = scale; return g;
}
// how each painted sky was packed (tools/dread-fathom/sky/pack.py prints these)
const SKIES = { gold: [67.5131, 11.6869], dusk: [383.9636, 3.0833], storm: [81.7462, 2.0831], flash: [1800.5701, 0.1111] };

export class View {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' }); r.autoClear = false; r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.setPixelRatio(1); r.shadowMap.enabled = false;
    this.cam = new T.PerspectiveCamera(66, 1, 0.09, 1600); this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new T.Scene(); this.qs.add(this.quad); this.qc = new T.OrthographicCamera(); this.scale = 1; this.msaa = 4; this.inv = { value: new T.Matrix4() }; this.things = [];
    const u = (v) => ({ value: v });
    this.u = { uSea: u([0, 1, 1, 1]), uT: u(0), uNight: u(0), uFear: u(0), uFog: u(0.004), uShOn: u(1), uMir: u(1), uLampK: u(0), uLureK: u(0), uHouseK: u(0), uDisc: u(1), uCam: u(arr(3)), uSun: u(arr(3)), uSunC: u(arr(3)), uLampP: u(arr(3)), uLampD: u([0, 0, 1]), uLure: u([0, -99, 0]), uHouseP: u(arr(3)), uHouseD: u([0, 0, 1]), uSkyK: u([1, 0, 0]), uFlash: u([0, 0, 0]), uShM: u(new T.Matrix4()), uShN: u(new T.Matrix4()),
      uClip: u(0), uHard: u(0), uFace: u(0), uTm: u(0), uFwd: u([0, 0, 1]), uRun: u(0), uRain: u(0), uUnder: u(0), uClear: u(0), uSilt: u(1), uOpen: u(0), uTown: u([0, 0, 0, 0]), uHP: u(arr(4)), uHX: u(arr(3)), uHU: u(arr(3)), uHF: u(arr(3)), uCell: u([]),
      tNoise: u(null), tFoam: u(null), tStone: u(null), tScale: u(null), tHide: u(null), tDrop: u(null), tSky0: u(null), tSky1: u(null), tSky2: u(null), tBolt: u(null), tTreeC: u(null), tTreeA: u(null), tTreeB: u(null), tTreeS: u(null), tKitC: u(null), tKitN: u(null), tD0: u(null), tD1: u(null), tD2: u(null), tN0: u(null), tN1: u(null), tN2: u(null), tShore: u(null), tShadow: u(null), tNear: u(null), tTrail: u(null), uTrailAt: u([0, 0]), tRefl: u(null), tSub: u(null), tSubD: u(null), uRes: u([1, 1]), uNF: u([0.09, 1600]) };
  }
  mat(src, own = {}, o = {}) { return new T.ShaderMaterial({ vertexShader: src.vs, fragmentShader: src.fs, uniforms: { ...this.u, ...own }, defines: DEF, side: T.DoubleSide, ...o }); }
  pass(fs, uniforms = {}) { return new T.ShaderMaterial({ vertexShader: S.QUAD_VS, fragmentShader: fs, uniforms, defines: DEF, depthTest: false, depthWrite: false }); }
  blit(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc); }
  async load(tick = () => {}) {
    const r = this.r, aniso = Math.min(8, r.capabilities.getMaxAnisotropy()), jobs = {}, got = {}; let done = 0; for (const f of ['leviathan', 'maw', 'arm']) jobs[f] = model(f); jobs.ski = shapes('ski'); for (const f of ['sky-gold', 'sky-dusk', 'sky-storm', 'sky-flash', 'trees-c', 'trees-a', 'trees-b', 'trees-s', 'ski-c', 'ski-n', 'ski-m', 'arm-c', 'arm-n', 'arm-m']) jobs[f] = picture(f);
    const total = Object.keys(jobs).length + 3; await Promise.all(Object.entries(jobs).map(async ([k, p]) => { got[k] = await p; tick(++done / total); }));
    for (const [k, [n, fs, fl]] of Object.entries(S.BAKE)) { const t = rt(n, n, { type: fl ? HF : T.UnsignedByteType, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, anisotropy: aniso }), m = this.pass(fs, { uPx: { value: [1 / n, 1 / n] } }); this.blit(m, t); m.dispose(); this.u['t' + k[0].toUpperCase() + k.slice(1)].value = t.texture; }
    // the skies: painted offline, unpacked here to real brightness
    for (const [k, to] of [['gold', 'tSky0'], ['dusk', 'tSky1'], ['storm', 'tSky2'], ['flash', 'tBolt']]) { const img = got['sky-' + k], a = new T.Texture(img); a.generateMipmaps = false; a.minFilter = T.LinearFilter; a.wrapS = T.RepeatWrapping; a.needsUpdate = true; const W = Math.min(img.width, PHONE ? 2048 : 4096), t = rt(W, W / 4, { wrapS: T.RepeatWrapping, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), m = this.pass(S.UNPACK, { a0: { value: a }, uCode: { value: SKIES[k] }, uPx: { value: [1 / img.width, 1 / img.height] } }); this.blit(m, t); m.dispose(); a.dispose(); this.u[to].value = t.texture; } tick(++done / total);
    for (const k of 'cabs') { const t = this.u['tTree' + k.toUpperCase()].value = new T.Texture(got['trees-' + k]); t.anisotropy = k === 'c' ? aniso : 2; t.needsUpdate = true; r.initTexture(t); }
    this.ocean = new Ocean(r, WAVES); { const h = Uint16Array.from(SHORE, (x) => T.DataUtils.toHalfFloat(clampF(x))), t = new T.DataTexture(h, SHORE.length / 2, 1, T.RGFormat, HF); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; this.u.tShore.value = t; } tick(++done / total); this.world(got, aniso); this.trail = [0, 1].map(() => { const t = rt(512, 512); r.setRenderTarget(t); r.clear(); return t; }); this.tAt = [0, 0];
    this.trailM = this.pass(S.TRAIL, { tPrev: { value: null }, tNoise: this.u.tNoise, uAt: { value: arr(4) }, uSki: { value: arr(4) }, uSkiV: { value: arr(4) }, uDt: { value: 0.016 }, uT: this.u.uT, uMo: { value: arr(24) } });
    const shade = (n) => rt(n, n, { type: T.UnsignedByteType, depthBuffer: true, depthTexture: depthTex(n, n) }); this.sh = shade(2048); this.u.tShadow.value = this.sh.depthTexture; this.shCam = new T.OrthographicCamera(-62, 62, 62, -62, 1, 460); this.near = shade(1024); this.u.tNear.value = this.near.depthTexture; this.nrCam = new T.OrthographicCamera(-1.4, 1.4, 1.4, -1.4, 1, 13); this.resize(); tick(1);
  }
  // one thing in the world: a shape, how it is drawn, how it throws a shadow, and a ball around it
  add(g, m, d, c, r, o = {}) { const x = new T.Mesh(g, m); x.frustumCulled = false; x.userData = { m, d, c, r, ...o }; this.main.add(x); this.things.push(x); return x; }
  world(got, aniso) {
    this.main = new T.Scene(); const flat = this.flatM = new T.ShaderMaterial({ vertexShader: 'void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}', fragmentShader: S.DEPTH_FS, side: T.DoubleSide });
    // both banks, in lengths of 160 metres
    const land = this.mat(S.LAND); for (const side of [1, -1]) for (let z = -160; z < 2900; z += 160) { const s = strip(side, z, z + 160), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(s.p), 3)); g.setAttribute('normal', new T.BufferAttribute(Int8Array.from(s.n, (x) => Math.round(x * 127)), 3, true)); g.setIndex(s.ix); g.computeBoundingSphere(); const b = g.boundingSphere, x = this.add(g, land, null, [b.center.x, 0, b.center.z], b.radius, { land: 1 }); x.renderOrder = 2; }
    // the trees, nearest rows first, in lengths of 120 metres
    const cell = []; for (let k = 0; k < 4; k++) cell.push(new T.Vector4(k / 4, 0.75, 0.25, 0.25)); for (let k = 0; k < 4; k++) cell.push(new T.Vector4(k / 4, 0.5, 0.25, 0.25)); for (let k = 0; k < 4; k++) cell.push(new T.Vector4(k / 4, 0, 0.25, 0.5)); this.u.uCell.value = cell; const full = new T.PlaneGeometry(2, 2), inst = (n) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', full.getAttribute('position')); g.setIndex(full.index); g.instanceCount = n; return g; };
    const card = this.mat(S.CARD, {}, { alphaToCoverage: true }), cardD = this.mat({ vs: S.CARD.vs, fs: S.CARD_DEPTH }), lots = new Map(); for (const t of TREES) { const k = Math.floor(t.z / 60) * 2 + (t.x > 0 ? 1 : 0); if (!lots.has(k)) lots.set(k, []); lots.get(k).push(t); }
    for (const list of lots.values()) { list.sort((a, b) => a.deep - b.deep || a.z - b.z); const g = inst(list.length), p = arr(list.length * 4), q = arr(list.length * 4); let x0 = 0, z0 = 0; list.forEach((t, i) => { p.set([t.x, t.y, t.z, t.s], i * 4); q.set([t.c, t.tint, t.flip, t.deep], i * 4); x0 += t.x / list.length; z0 += t.z / list.length; }); g.setAttribute('ip', new T.InstancedBufferAttribute(p, 4)); g.setAttribute('iq', new T.InstancedBufferAttribute(q, 4)); this.add(g, card, cardD, [x0, 5, z0], 24 + Math.max(...list.map((t) => Math.hypot(t.x - x0, t.z - z0))), { card: 1 }).renderOrder = 1; }
    this.geo = [got.leviathan, got.maw, got.arm]; this.beasts = Array.from({ length: 6 }, () => { const own = { uF: { value: arr(4) }, uU: { value: arr(4) }, uK: { value: arr(4) }, uS: { value: arr(256) }, uScale: { value: 1 } }, m = this.mat(S.BEAST, { ...own, uSub: { value: 0 } }), s = this.mat(S.BEAST, { ...own, uSub: { value: 1 } }), d = this.mat({ vs: S.BEAST.depthVs, fs: S.DEPTH_FS }, own), x = new T.Mesh(this.geo[0], m); x.frustumCulled = false; x.visible = false; x.userData = { m, d, s, own, beast: 1 }; this.main.add(x); return x; });
    // sky, water, spray, rain
    this.sky = new T.Mesh(full, this.mat(S.SKY, { uInv: this.inv }, { depthWrite: false })); this.sky.frustumCulled = false; this.sky.renderOrder = 5;
    const rings = 330, spokes = 288, p = arr((rings + 1) * (spokes + 1) * 3), ix = new Uint32Array(rings * spokes * 6); let o = 0; for (let i = 0; i <= rings; i++) for (let j = 0; j <= spokes; j++) { p[o++] = i ? 0.35 * Math.pow(1500 / 0.35, (i - 1) / (rings - 1)) : 0; p[o++] = (j / spokes) * Math.PI * 2; p[o++] = 0; } o = 0; for (let i = 0; i < rings; i++) for (let j = 0; j < spokes; j++) { const a = i * (spokes + 1) + j, b = a + spokes + 1; ix.set([a, b, a + 1, a + 1, b, b + 1], o); o += 6; }
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.BufferAttribute(p, 3)); wg.setIndex(new T.BufferAttribute(ix, 1)); this.water = new T.Mesh(wg, this.mat(S.WATER)); this.water.frustumCulled = false; this.water.renderOrder = 10; const soft = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
    const sg = inst(0); this.ip = new T.InstancedBufferAttribute(arr(2400 * 4), 4).setUsage(T.DynamicDrawUsage); this.iv = new T.InstancedBufferAttribute(arr(2400 * 4), 4).setUsage(T.DynamicDrawUsage); sg.setAttribute('ip', this.ip); sg.setAttribute('iv', this.iv); this.spray = new T.Mesh(sg, this.mat(S.SPRAY, {}, soft)); this.spray.frustumCulled = false; this.spray.renderOrder = 20;
    const rg = inst(1500), q = arr(1500 * 4); for (let i = 0; i < q.length; i++) q[i] = Math.random(); rg.setAttribute('ip', new T.InstancedBufferAttribute(q, 4)); this.rain = new T.Mesh(rg, this.mat(S.RAIN, {}, soft)); this.rain.frustumCulled = false; this.rain.renderOrder = 21; this.fx = [this.sky, this.water, this.spray, this.rain]; this.main.add(...this.fx);
    // the ski and the rider's arms
    const { deck, bars, arm } = got.ski, tex = (f, a = aniso) => { const t = new T.Texture(got[f]); t.anisotropy = a; t.needsUpdate = true; this.r.initTexture(t); return { value: t }; }, v = (x) => ({ value: x }), q0 = bars.userData;
    const cv = this.sonar = document.createElement('canvas'); cv.width = 384; cv.height = 212; this.sonarT = new T.CanvasTexture(cv); this.sonarT.generateMipmaps = true; this.sonarT.minFilter = T.LinearMipmapLinearFilter; this.sonarT.anisotropy = 4; this.rider = new Rider(arm.userData, q0);
    this.body = v(new T.Matrix4()); this.gear = { uBody: this.body, uWetK: v(0.5), uUse: v(1), uScrAt: v(q0.screen), uSteer: v(0), uHinge: v(q0.hinge), uAxis: v(q0.axis), uPiv: v(q0.levers.map((l) => new T.Vector3(...l[0]))), uPin: v(q0.levers.map((l) => new T.Vector3(...l[1]))), uPull: v([0, 0]), uBone: v(this.rider.out), uDeep: v(arm.userData.deep), tSkiC: tex('ski-c'), tSkiN: tex('ski-n'), tSkiM: tex('ski-m', 2), tArmC: tex('arm-c'), tArmN: tex('arm-n'), tArmM: tex('arm-m', 2), tSonar: v(this.sonarT), tLabel: v(label()) };
    const two = new T.InstancedBufferGeometry(); for (const k in arm.attributes) two.setAttribute(k, arm.attributes[k]); two.setIndex(arm.index); two.instanceCount = 2;
    this.own = [[deck, S.DECK], [bars, S.BARS], [two, S.ARM]].map(([g, s]) => { const x = new T.Mesh(g, this.mat(s, this.gear)); x.frustumCulled = false; x.renderOrder = -5; x.userData = { m: x.material, d: this.mat({ vs: s.vs, fs: S.DEPTH_FS }, this.gear) }; this.main.add(x); return x; });
  }
  resize(w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2)) {
    this.r.setSize(Math.round(w * dpr), Math.round(h * dpr), false); this.css = [w, h, dpr]; const W = Math.max(2, Math.round(w * dpr * this.scale)), H = Math.max(2, Math.round(h * dpr * this.scale)); this.size = [W, H]; for (const t of [this.hdr, this.refl, this.sub, ...(this.chain ?? []), ...(this.ups ?? [])]) { t?.depthTexture?.dispose(); t?.dispose(); }
    this.hdr = rt(W, H, { samples: this.msaa, depthBuffer: true, depthTexture: depthTex(W, H) }); const a = Math.ceil(W / 2), b = Math.ceil(H / 2); this.refl = rt(a, b, { depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); this.sub = rt(a, b, { depthBuffer: true, depthTexture: depthTex(a, b) });
    this.chain = []; this.ups = []; let x = W, y = H; for (let i = 0; i < 6; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); this.chain.push(rt(x, y)); if (i < 5) this.ups.push(rt(x, y)); } this.u.tRefl.value = this.refl.texture; this.u.tSub.value = this.sub.texture; this.u.tSubD.value = this.sub.depthTexture; this.u.uRes.value = [W, H]; this.cam.aspect = W / H;
    this.down ??= this.pass(S.DOWN, { a0: { value: null }, uPx: { value: [0, 0] } }); this.up ??= this.pass(S.UP, { a0: { value: null }, a1: { value: null }, uPx: { value: [0, 0] } });
    this.fin ??= this.pass(S.FINAL, { a0: { value: null }, a1: { value: null }, tD: { value: null }, tNoise: this.u.tNoise, tFoam: this.u.tFoam, uRes: this.u.uRes, uNF: this.u.uNF, uT: this.u.uT, uUnder: this.u.uUnder, uNight: this.u.uNight, uFear: this.u.uFear, uSheet: { value: 0 }, uExpo: { value: 1 }, uDrops: { value: 0 }, uFade: { value: 0 }, uCine: { value: 0 }, uFw: { value: arr(3) }, uUpv: { value: arr(3) }, uTan: { value: 1 }, uVP: { value: new T.Matrix4() }, uIV: this.inv, uVel: { value: arr(3) } });
  }
  // f: everything the game knows this frame
  draw(f) {
    const { r, u, cam } = this, c = f.cam; u.uT.value = u.uTm.value = f.t; u.uCam.value = c.p; for (const k in f.u) u[k].value = f.u[k];
    cam.fov = c.fov; cam.position.set(...c.p); cam.up.set(...c.U); cam.lookAt(c.p[0] + c.F[0], c.p[1] + c.F[1], c.p[2] + c.F[2]); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.inv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    this.ocean.update(f.t, f.u.uSea.slice(1), f.dt, u); const k = f.ski; u.uHP.value = [...k.p, f.showSki ? 1 : 0]; u.uHX.value = k.X; u.uHU.value = k.U; u.uHF.value = k.F;
    // the wake
    const tm = this.trailM.uniforms, cell = SPAN / 512, ax = Math.round((k.p[0] + k.F[0] * 24) / cell) * cell, az = Math.round((k.p[2] + k.F[2] * 24) / cell) * cell;
    if (f.dt > 0) { if (Math.hypot(ax - this.tAt[0], az - this.tAt[1]) > SPAN) for (const t of this.trail) { r.setRenderTarget(t); r.setClearColor(0, 0); r.clear(); } tm.uAt.value.set([ax, az, this.tAt[0], this.tAt[1]]); tm.uSki.value.set([k.p[0], k.p[2], 0, 0]); const h = Math.hypot(k.F[0], k.F[2]) || 1; tm.uSkiV.value.set([k.F[0] / h, k.F[2] / h, k.speed, k.wet]); tm.uDt.value = Math.min(f.dt, 0.033); tm.uMo.value.set(f.mo); tm.tPrev.value = this.trail[0].texture; this.blit(this.trailM, this.trail[1]); this.trail.reverse(); this.tAt = [ax, az]; }
    u.tTrail.value = this.trail[0].texture; u.uTrailAt.value = this.tAt;
    let n = 0; const kinds = f.kinds, dt = f.pack; for (; n < f.n; n++) { const m = this.beasts[n], o = m.userData.own, q = n * 268; m.geometry = this.geo[kinds[n]]; o.uScale.value = m.geometry.userData.scale; o.uF.value = dt.slice(q, q + 4); o.uU.value = dt.slice(q + 4, q + 8); o.uK.value = dt.slice(q + 8, q + 12); o.uS.value = dt.slice(q + 12, q + 268); }
    this.ip.array.set(f.spray.p.subarray(0, f.spray.n * 4)); this.iv.array.set(f.spray.v.subarray(0, f.spray.n * 4)); this.ip.needsUpdate = this.iv.needsUpdate = true; this.spray.geometry.instanceCount = f.spray.n; this.body.value.set(...k.m); const G = this.gear, rd = this.rider.update(k.c, f.dt); G.uSteer.value = rd.steer; G.uPull.value = rd.pull; G.uWetK.value = k.wetK; G.uUse.value = k.screen;
    // every pass draws the same world, dressed differently: m is the picture, d a shadow, s the body of a monster under water
    const dress = (how, seen, { beasts = true, own = false, fx = false } = {}) => { for (const x of this.things) { const q = x.userData; x.visible = !!q[how] && seen(q); if (x.visible) x.material = q[how]; } this.beasts.forEach((x, i) => { x.visible = beasts && i < f.n; x.material = x.userData[how] ?? x.material; }); for (const x of this.own) x.visible = own; for (const x of this.fx) x.visible = fx; };
    const far = Math.min(1300, 3.2 / u.uFog.value), ahead = (q) => { const dx = q.c[0] - c.p[0], dz = q.c[2] - c.p[2]; return Math.hypot(dx, dz) < far + q.r && dx * c.F[0] + dz * c.F[2] > -q.r - 4; };
    // shadows: one map for the river, one very fine map for the ski itself
    u.uShOn.value = 0; if (f.shadows) { const s = u.uSun.value, sc = this.shCam, e = 124 / 2048, qx = Math.round((c.p[0] + c.F[0] * 42) / e) * e, qz = Math.round((c.p[2] + c.F[2] * 42) / e) * e; const aim = (o, x, y, z, d) => { o.position.set(x + s[0] * d, y + s[1] * d, z + s[2] * d); o.up.set(0, 1, 0); o.lookAt(x, y, z); o.updateMatrixWorld(); o.updateProjectionMatrix(); };
      aim(sc, qx, 0, qz, 230); u.uFace.value = 1; const l = Math.hypot(s[0], s[2]) || 1; dress('d', (q) => { const dx = q.c[0] - qx, dz = q.c[2] - qz, a = (dx * s[0] + dz * s[2]) / l, b = Math.abs(dx * s[2] - dz * s[0]) / l; return b < 62 + q.r && a > -90 - q.r && a < 225 + q.r; }); r.setRenderTarget(this.sh); r.clear(); r.render(this.main, sc); u.uFace.value = 0; u.uShM.value.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse);
      if (f.showSki) { const nc = this.nrCam, o = [0, 1, 2].map((i) => k.p[i] + k.F[i] * 0.62 + k.U[i] * 0.85); aim(nc, ...o, 6.5); dress('none', () => false, { beasts: false }); for (const x of this.own) { x.visible = true; x.material = x.userData.d; } r.setRenderTarget(this.near); r.clear(); r.render(this.main, nc); for (const x of this.own) x.material = x.userData.m; u.uShN.value.multiplyMatrices(nc.projectionMatrix, nc.matrixWorldInverse); } }
    // the mirror image, and what is below
    const dry = u.uUnder.value < 0.5; r.setClearColor(0, 0); if (dry) { u.uMir.value = -1; u.uClip.value = u.uHard.value = 1; dress('m', ahead); r.setRenderTarget(this.refl); r.clear(); r.render(this.main, cam); u.uMir.value = 1; u.uClip.value = u.uHard.value = 0; } r.setRenderTarget(this.sub); r.clear(); if (dry && f.n) { dress('s', () => false); r.render(this.main, cam); }
    // the scene
    u.uShOn.value = f.shadows ? 1 : 0; dress('m', ahead, { own: f.showSki, fx: true }); this.rain.visible = u.uRain.value > 0.01 && dry; r.setRenderTarget(this.hdr); r.clear(); r.render(this.main, cam);
    // glow, then finish
    let src = this.hdr; for (const t of this.chain) { this.down.uniforms.a0.value = src.texture; this.down.uniforms.uPx.value = [0.5 / t.width, 0.5 / t.height]; this.blit(this.down, t); src = t; } for (let i = 4; i >= 0; i--) { this.up.uniforms.a0.value = src.texture; this.up.uniforms.a1.value = this.chain[i].texture; this.up.uniforms.uPx.value = [1 / src.width, 1 / src.height]; this.blit(this.up, this.ups[i]); src = this.ups[i]; }
    const q = this.fin.uniforms; q.a0.value = this.hdr.texture; q.a1.value = src.texture; q.tD.value = this.hdr.depthTexture; q.uFw.value = c.F; q.uUpv.value = c.U; q.uTan.value = Math.tan((c.fov * Math.PI) / 360); q.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); q.uVel.value = f.vel; for (const k in f.fin) q[k].value = f.fin[k]; this.blit(this.fin, null);
  }
}
const clampF = (x) => Math.max(-6e4, Math.min(6e4, x));
// what is printed on the pad and the buttons
function label() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#fff'; g.textAlign = 'center'; g.font = '800 30px Inter, Arial, sans-serif'; g.fillText('MANDOVI RIVER PATROL', 256, 72, 470); g.font = '900 118px Inter, Arial, sans-serif'; g.fillText('M 07', 256, 194, 420);
  g.lineWidth = 12; g.beginPath(); g.arc(64, 448, 34, -1.05, 4.19); g.moveTo(64, 396); g.lineTo(64, 440); g.stroke(); g.beginPath(); g.arc(176, 448, 22, 1.57, 4.71); g.closePath(); g.stroke(); for (const y of [430, 448, 466]) { g.beginPath(); g.moveTo(196, y); g.lineTo(226, y); g.stroke(); }
  const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
}
