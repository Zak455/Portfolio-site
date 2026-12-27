// The sea surface: a sum of trochoidal waves, evaluated here for the ski and in the shader for the picture.
const G = 9.81;
// wavelength, height, heading (radians from +z), how peaked
const SET = [[74, 0.46, 0.35, 0.55], [47, 0.33, -0.25, 0.6], [29, 0.235, 0.85, 0.7], [18.5, 0.150, -0.75, 0.75], [11.7, 0.098, 0.15, 0.8], [7.3, 0.060, 1.35, 0.8], [4.9, 0.036, -1.2, 0.75], [3.1, 0.020, 0.6, 0.7]];
export const WAVES = SET.map(([len, amp, dir, peak], i) => { const k = (2 * Math.PI) / len; return { x: Math.sin(dir) * k, z: Math.cos(dir) * k, k, amp, w: Math.sqrt(G * k), q: peak / (k * SET.length * 1.4), ph: i * 1.9 }; });
export class Sea {
  constructor() { this.t = 0; this.amp = 1; }
  // height of the water at a fixed place: undo the sideways drift of the crests, then add up
  height(x, z) {
    let u = x, v = z; for (let n = 0; n < 2; n++) { let dx = 0, dz = 0; for (const w of WAVES) { const c = Math.cos(w.x * u + w.z * v - w.w * this.t + w.ph) * w.q * this.amp; dx += (w.x / w.k) * c; dz += (w.z / w.k) * c; } u = x - dx; v = z - dz; }
    let y = 0; for (const w of WAVES) y += w.amp * Math.sin(w.x * u + w.z * v - w.w * this.t + w.ph); return y * this.amp;
  }
}
const f = (n) => { const s = n.toFixed(6); return s.includes('.') ? s : s + '.0'; };
export const WAVES_GLSL = `const int NW=${WAVES.length};
const vec4 WA[NW]=vec4[NW](${WAVES.map((w) => `vec4(${f(w.x)},${f(w.z)},${f(w.w)},${f(w.ph)})`).join(',')});
const vec3 WB[NW]=vec3[NW](${WAVES.map((w) => `vec3(${f(w.amp)},${f(w.q)},${f(w.k)})`).join(',')});
vec3 swell(vec2 p,float cell){vec3 d=vec3(0.);for(int i=0;i<NW;i++){float a=dot(WA[i].xy,p)-WA[i].z*uSea.x+WA[i].w;float f=smoothstep(2.2,.9,cell*WB[i].z);d+=vec3(WA[i].x/WB[i].z*WB[i].y*cos(a),WB[i].x*sin(a),WA[i].y/WB[i].z*WB[i].y*cos(a))*f;}return d*uSea.y;}
// slope and how squeezed the surface is (small = a breaking crest)
vec3 swellN(vec2 p,float cell){vec2 s=vec2(0.);float j=1.;for(int i=0;i<NW;i++){float a=dot(WA[i].xy,p)-WA[i].z*uSea.x+WA[i].w;float f=smoothstep(1.6,.5,cell*WB[i].z);s+=WA[i].xy*WB[i].x*cos(a)*f;j-=WB[i].z*WB[i].y*sin(a)*uSea.y;}return vec3(s*uSea.y,j);}
`;
