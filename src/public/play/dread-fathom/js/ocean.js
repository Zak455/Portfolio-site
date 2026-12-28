// The same sea on the graphics card, at full detail: 256 x 256 waves in each of three tiles, every frame.
import * as T from '../vendor/three.module.min.js';
import { TILES, PULLS, spectrum } from './waves.js';
const f = (x) => x.toFixed(5), VS = 'void main(){gl_Position=vec4(position.xy,0.,1.);}', TWO = 'precision highp float;precision highp int;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;';
const EVOLVE = `${TWO}uniform sampler2D tH;uniform float uT;const float DK[3]=float[3](${TILES.map((l) => f((2 * Math.PI) / l)).join(',')});
vec2 mul(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}vec2 I(vec2 a){return vec2(-a.y,a.x);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);int c=p.x/NN,x=p.x-c*NN;vec2 k=vec2(x<NN/2?x:x-NN,p.y<NN/2?p.y:p.y-NN)*DK[c];float l=length(k);if(l<1e-5){o0=o1=vec4(0.);return;}
 vec4 h0=texelFetch(tH,p,0);float w=sqrt(9.81*l)*uT;vec2 e=vec2(cos(w),-sin(w)),h=mul(h0.xy,e)+mul(vec2(h0.z,-h0.w),vec2(e.x,-e.y));vec2 u=k/l;
 o0=vec4(h*(1.-u.x),I(h)*u.y-h*k.x);o1=vec4(I(h)*(k.y-k.x*u.x),-h*k.y*u.y-I(h)*k.x*u.y);}`;
const STEP = `${TWO}uniform sampler2D a0,a1;uniform int uS;uniform bool uDown;vec4 tw(vec4 b,vec2 w){return vec4(b.x*w.x-b.y*w.y,b.x*w.y+b.y*w.x,b.z*w.x-b.w*w.y,b.z*w.y+b.w*w.x);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);int c=p.x/NN,x=p.x-c*NN,j=uDown?p.y:x,b=(j/(2*uS))*uS+j%uS;float a=6.28318530718*float(j%(2*uS))/float(2*uS);vec2 w=vec2(cos(a),sin(a));ivec2 q=uDown?ivec2(p.x,b):ivec2(c*NN+b,p.y),r=uDown?ivec2(p.x,b+NN/2):ivec2(c*NN+b+NN/2,p.y);
 o0=texelFetch(a0,q,0)+tw(texelFetch(a0,r,0),w);o1=texelFetch(a1,q,0)+tw(texelFetch(a1,r,0),w);}`;
// out: how far the water moves; its slope, how rough that slope is, and the foam left by folding crests
// (TIP: how far a crest of each tile must fold before it breaks white, and where it is all white)
const SPLIT = `${TWO}const vec2 TIP[3]=vec2[3](vec2(.86,.74),vec2(.72,.52),vec2(.62,.10));uniform sampler2D a0,a1,tOld;uniform int uC;uniform float uPull,uDt,uAmp;void main(){ivec2 p=ivec2(gl_FragCoord.xy),q=p+ivec2(uC*NN,0);vec4 a=texelFetch(a0,q,0),b=texelFetch(a1,q,0);float L=uPull*uAmp,jx=1.+L*b.y,jz=1.+L*b.z,j=jx*jz-L*L*b.w*b.w;vec2 s=vec2(a.w/max(jx,.35),b.x/max(jz,.35));
 float old=texelFetch(tOld,p,0).w;o0=vec4(a.y*uPull,a.x,a.z*uPull,j);o1=vec4(s,dot(s,s),clamp(max(old*exp(-uDt*(.35+.5*(1.-old))),smoothstep(TIP[uC].x,TIP[uC].y,j)),0.,1.));}`;
export class Ocean {
  constructor(r, n = 256) {
    this.r = r; this.n = n; const FT = T.FloatType, near = { type: r.extensions.has('EXT_color_buffer_float') ? FT : T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }, d = { NN: n }, v = (value) => ({ value });
    this.h0 = new T.DataTexture(spectrum(n), 3 * n, n, T.RGBAFormat, FT); this.h0.needsUpdate = true; const mat = (fs, uniforms) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, defines: d, glslVersion: T.GLSL3, depthTest: false, depthWrite: false });
    this.ab = [0, 1].map(() => new T.WebGLMultipleRenderTargets(3 * n, n, 2, near)); const soft = { type: T.HalfFloatType, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, generateMipmaps: true, depthBuffer: false, anisotropy: Math.min(8, r.capabilities.getMaxAnisotropy()) };
    this.out = [0, 1, 2].map(() => [0, 1].map(() => { const t = new T.WebGLMultipleRenderTargets(n, n, 2, soft); r.setRenderTarget(t); r.setClearColor(0, 0); r.clear(); return t; })); this.flip = 0;
    this.evolve = mat(EVOLVE, { tH: v(this.h0), uT: v(0) }); this.step = mat(STEP, { a0: v(null), a1: v(null), uS: v(1), uDown: v(false) }); this.split = mat(SPLIT, { a0: v(null), a1: v(null), tOld: v(null), uC: v(0), uPull: v(1), uDt: v(0.016), uAmp: v(1) });
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new T.Scene(); this.sc.add(this.quad); this.cam = new T.OrthographicCamera();
  }
  go(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  update(t, amp, dt, u) {
    let [a, b] = this.ab; this.evolve.uniforms.uT.value = t; this.go(this.evolve, a); const s = this.step.uniforms;
    for (const down of [false, true]) for (let k = 1; k < this.n; k *= 2) { s.a0.value = a.texture[0]; s.a1.value = a.texture[1]; s.uS.value = k; s.uDown.value = down; this.go(this.step, b); [a, b] = [b, a]; }
    const q = this.split.uniforms, was = this.flip; this.flip ^= 1; q.a0.value = a.texture[0]; q.a1.value = a.texture[1]; q.uDt.value = dt;
    for (let c = 0; c < 3; c++) { q.uC.value = c; q.uAmp.value = amp[c]; q.uPull.value = PULLS[c]; q.tOld.value = this.out[c][was].texture[1]; const o = this.out[c][this.flip]; this.go(this.split, o); u['tD' + c].value = o.texture[0]; u['tN' + c].value = o.texture[1]; }
  }
}
export const OCEAN_GLSL = `uniform sampler2D tD0,tD1,tD2,tN0,tN1,tN2;const vec3 TL=vec3(${TILES.map((l) => f(l)).join(',')});
vec3 swell(vec2 p,float cell){vec3 d=uSea.y*textureLod(tD0,p/TL.x+HALF,max(log2(cell/TL.x*NN),0.)).xyz;d+=uSea.z*textureLod(tD1,p/TL.y+HALF,max(log2(cell/TL.y*NN),0.)).xyz;if(cell<.3)d+=uSea.w*textureLod(tD2,p/TL.z+HALF,max(log2(cell/TL.z*NN),0.)).xyz;return d;}
`;
