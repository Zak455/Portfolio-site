import { OCEAN_GLSL } from './ocean.js';
// ---------------------------------------------------------------- textures made once, at load
const NOISE = `
uvec3 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 rnd(ivec3 i){return vec3(pcg(uvec3(i+100000)))/4294967295.;}
ivec2 wrapI(ivec2 i,int p){return ((i%p)+p)%p;}
float grad(ivec2 i,int s,vec2 f){vec2 g=rnd(ivec3(i,s)).xy*2.-1.;return dot(g,f);}
float tn(vec2 u,int p,int s){vec2 x=u*float(p);ivec2 i=ivec2(floor(x));vec2 f=fract(x),e=f*f*f*(f*(f*6.-15.)+10.);
 return 1.5*mix(mix(grad(wrapI(i,p),s,f),grad(wrapI(i+ivec2(1,0),p),s,f-vec2(1,0)),e.x),mix(grad(wrapI(i+ivec2(0,1),p),s,f-vec2(0,1)),grad(wrapI(i+ivec2(1,1),p),s,f-vec2(1,1)),e.x),e.y);}
float fb(vec2 u,int p,int s,int o){float a=.5,r=0.;for(int k=0;k<o;k++){r+=a*tn(u,p,s+k*17);p*=2;a*=.5;}return r;}
vec3 cells(vec2 u,int p,int s){vec2 x=u*float(p);ivec2 i=ivec2(floor(x));vec2 f=fract(x);float a=9.,b=9.,id=0.;for(int y=-1;y<2;y++)for(int k=-1;k<2;k++){vec3 r=rnd(ivec3(wrapI(i+ivec2(k,y),p),s));float d=length(vec2(k,y)+r.xy-f);if(d<a){b=a;a=d;id=r.z;}else b=min(b,d);}return vec3(a,b,id);}
`;
const HEAD = `precision highp float;precision highp int;varying vec2 vU;uniform vec2 uPx;`;
const normalOf = (h, k) => `vec2 u=vU;float h=${h}(u).x;vec3 n=normalize(vec3(vec2(h-${h}(u+vec2(uPx.x,0.)).x,h-${h}(u+vec2(0.,uPx.x)).x)/uPx.x*${k},1.));gl_FragColor=vec4(n.xy*.5+.5,${h}(u));`;
export const BAKE = {
  noise: [512, `${HEAD}${NOISE}void main(){gl_FragColor=vec4(fb(vU,4,1,6)*.8+.5,fb(vU,8,90,5)*.8+.5,cells(vU,12,7).x,rnd(ivec3(gl_FragCoord.xy,5)).x);}`],
  // lace, bubbles, broad patches
  foam: [1024, `${HEAD}${NOISE}float film(vec2 u,int p,int s){vec3 c=cells(u,p,s);return 1.-smoothstep(0.,.36,c.y-c.x);}
   void main(){vec2 w=vU+vec2(fb(vU,5,11,4),fb(vU,5,21,4))*.09;float l=film(w,8,1)*.5+film(w,21,2)*.4+film(w,55,3)*.3,b=fb(vU,3,33,5)*.9+.5;gl_FragColor=vec4(clamp(l*.65+b*.4,0.,1.),clamp(1.-cells(vU,120,9).x*1.15,0.,1.),b,film(w,34,5));}`],
  stone: [1024, `${HEAD}${NOISE}vec2 rk(vec2 u){vec2 w=u+vec2(fb(u,4,61,4),fb(u,4,71,4))*.05;vec3 a=cells(w,7,31),b=cells(w,19,32),c=cells(w,52,33);float f=fb(w,5,41,7),crack=smoothstep(.06,0.,a.y-a.x)*.22+smoothstep(.07,0.,b.y-b.x)*.10;return vec2(clamp(.5+f*.55+(a.z-.5)*.22+(b.z-.5)*.13+(c.z-.5)*.06-crack,0.,1.),fb(u,9,51,5)*.8+.5);}void main(){${normalOf('rk', '.045')}}`],
  // drops of water: which way each one bulges, how high it stands, and how wet it must be before it shows
  drop: [512, `${HEAD}${NOISE}vec4 dr(vec2 u,int p,int s,float big){vec2 x=u*float(p);ivec2 i=ivec2(floor(x));vec2 f=fract(x);vec4 o=vec4(0.,0.,0.,1.);for(int y=-1;y<2;y++)for(int k=-1;k<2;k++){vec3 r=rnd(ivec3(wrapI(i+ivec2(k,y),p),s));vec2 v=f-vec2(k,y)-r.xy;float d=length(v),q=big*mix(.30,1.,r.z*r.z);if(d<q){float h=sqrt(1.-d*d/(q*q));if(h>o.z)o=vec4(v/q*(1.-.35*h),h,fract(r.z*91.7+r.x));}}return o;}
   void main(){vec2 w=vU+vec2(tn(vU,40,211),tn(vU,40,221))*.0035;vec4 a=dr(w,9,201,.40),b=dr(w,23,202,.36),c=dr(w,52,203,.34),d=a.z>0.?a:b.z>0.?b:c;gl_FragColor=vec4(d.xy*.5+.5,d.z,d.w);}`],
  // reptile hide: uneven many-sided scales, some broken into beads
  scale: [1024, `${HEAD}${NOISE}vec2 sc(vec2 u){vec2 w=u+vec2(fb(u,5,151,4),fb(u,5,161,4))*.03;vec3 c=cells(w,22,61),k=cells(w,66,62);float e=c.y-c.x,q=k.y-k.x,small=smoothstep(.52,.60,c.z+.35*fb(u,4,171,3)),big=pow(smoothstep(0.,.42,e),.55)*(.80+.25*c.z)-.10*c.x,bead=pow(smoothstep(0.,.5,q),.6)*(.52+.2*k.z);return vec2(clamp(mix(big,bead*smoothstep(0.,.22,e+.1),small)*.78+fb(w,48,181,3)*.10+.05,0.,1.),c.z);}void main(){${normalOf('sc', '.030')}}`],
  // wet bare skin: folds inside folds, pores
  hide: [1024, `${HEAD}${NOISE}vec2 hd(vec2 u){vec2 w=u+vec2(fb(u,4,113,4),fb(u,4,123,4))*.06;float a=1.-abs(fb(w,6,133,3))*3.2,b=1.-abs(fb(w+.31,15,143,3))*3.,d=1.-abs(fb(w+.67,38,153,2))*2.8;vec3 p=cells(w,58,91);float cr=.42*pow(clamp(a,0.,1.),5.)+.30*pow(clamp(b,0.,1.),5.)+.20*pow(clamp(d,0.,1.),4.);return vec2(clamp(.80+.25*fb(u,7,163,4)-cr-.16*smoothstep(.26,.08,p.x)*step(.45,p.z),0.,1.),fb(u,5,173,6)*.8+.5);}void main(){${normalOf('hd', '.030')}}`],
};
// unpacks a painted sky: it is stored as logarithms, so soft gradients survive in eight bits
export const UNPACK = `precision highp float;varying vec2 vU;uniform sampler2D a0;uniform vec2 uCode,uPx;float n(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec3 c=texture2D(a0,vU).rgb*.4;for(int i=0;i<4;i++)c+=.15*texture2D(a0,vU+uPx*vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*vec2(.75)).rgb;c+=(n(gl_FragCoord.xy)-.5)/400.;gl_FragColor=vec4((exp(max(c,0.)*log(1.+uCode.x*uCode.y))-1.)/uCode.x,1.);}`;
export const QUAD_VS = `varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}`;

// ---------------------------------------------------------------- shared by everything drawn in the scene
export const COMMON = `
uniform vec4 uSea;            // time of the waves, and how strong each of the three sizes runs
uniform float uT,uNight,uFear,uFog,uShOn,uMir,uLampK,uLureK,uHouseK,uDisc;
uniform vec3 uCam,uSun,uSunC,uLampP,uLampD,uLure,uHouseP,uHouseD,uSkyK,uFlash;
uniform mat4 uShM,uShN;
uniform sampler2D tNoise,tFoam,tStone,tScale,tHide,tSky0,tSky1,tSky2,tBolt,tShadow,tNear;
vec2 skyUV(vec3 d){return vec2(atan(d.x,d.z)/6.2831853+.5,sqrt(clamp(d.y,0.,1.)));}
// evening, dusk and storm, and the lightning inside the storm
vec3 skyL(vec3 d,float l){vec2 u=skyUV(d);vec3 c=vec3(0.);if(uSkyK.x>0.)c+=uSkyK.x*textureLod(tSky0,u,l).rgb;if(uSkyK.y>0.)c+=uSkyK.y*textureLod(tSky1,u,l).rgb;if(uSkyK.z>0.)c+=uSkyK.z*textureLod(tSky2,u,l).rgb*vec3(.62,.86,1.);if(uFlash.x+uFlash.y+uFlash.z>0.)c+=vec3(.74,.84,1.)*dot(textureLod(tBolt,u,max(l-1.,0.)).rgb,uFlash);return c;}
float shadowAt(vec3 p){if(uShOn<.5)return 1.;vec4 q=uShM*vec4(p,1.);vec3 s=q.xyz/q.w*.5+.5;if(any(lessThan(s,vec3(.002)))||any(greaterThan(s,vec3(.998))))return 1.;float r=0.;vec2 e=vec2(1.1/2048.);for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*e*vec2(1.,.6)+e*.4;r+=step(s.z-.0016,texture2D(tShadow,s.xy+o).r);}vec2 m=abs(s.xy-.5);return mix(r*.25,1.,smoothstep(.42,.5,max(m.x,m.y)));}
// a second, very fine shadow around the ski: hands on bars, bars on the hood
float nearShadow(vec3 p){vec4 q=uShN*vec4(p,1.);vec3 s=q.xyz*.5+.5;if(uShOn<.5||any(lessThan(s,vec3(.004)))||any(greaterThan(s,vec3(.996))))return 1.;float r=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)r+=step(s.z-.0022,texture2D(tNear,s.xy+vec2(x,y)*(1.3/1024.)).r);return r/9.;}
vec3 ambient(vec3 n){vec3 up=skyL(normalize(vec3(n.x,max(n.y,0.)+.3,n.z)),7.6);return mix(up*.14+skyL(vec3(n.x,.05,n.z+.001),7.6)*.10,up,clamp(n.y*.5+.6,0.,1.));}
vec3 hazeC(vec3 d){vec3 h=vec3(d.x,.03+max(d.y,0.)*.6,d.z),s=vec3(d.z,0.,-d.x)*.17;return skyL(normalize(h),6.2)*.44+(skyL(normalize(h+s),6.2)+skyL(normalize(h-s),6.2))*.28;}
// the ski's headlamp, the maw's lure and the lighthouse all light the air and whatever they touch
vec3 lampL(vec3 p,out vec3 L){vec3 d=uLampP-p;float r=length(d);L=d/max(r,.01);float c=dot(-L,uLampD);return vec3(1.,.90,.72)*uLampK*(smoothstep(.86,.985,c)*1.+smoothstep(.60,.95,c)*.18)*26./(3.+r*r*.075)*exp(-r*uFog*1.5);}
// the same lamp after the water has scattered it: no edge left, only a glow
vec3 lampS(vec3 p){vec3 d=uLampP-p;float r=length(d),c=dot(-d/max(r,.01),uLampD);return vec3(1.,.90,.72)*uLampK*exp((c-1.)*11.)*26./(3.+r*r*.075)*exp(-r*uFog*1.5);}
vec3 lureL(vec3 p,out vec3 L){vec3 d=uLure-p;float r=length(d);L=d/max(r,.01);return vec3(.10,.95,.80)*uLureK*7./(1.+r*r*.55);}
// the four nearest street lamps
uniform vec4 uLp[4];uniform vec3 uLc[4];
vec3 townLight(vec3 p,vec3 n,vec3 n0,vec3 V,vec3 alb,float ro,float fr){vec3 c=vec3(0.);for(int i=0;i<4;i++){if(uLp[i].w<=0.)continue;vec3 d=uLp[i].xyz-p;float q=dot(d,d);if(q>900.)continue;vec3 L=d/sqrt(q);float nl=max(dot(n,L),0.)*smoothstep(-.1,.15,dot(n0,L)),a=max(ro*ro*ro*ro,.0006),h=max(dot(n,normalize(L+V)),0.),k=h*h*(a-1.)+1.;c+=uLc[i]*uLp[i].w/(1.2+q)*(1.-smoothstep(400.,900.,q))*nl*(alb*.3183+min(a/(3.1416*k*k),30.)*.25*fr);}return c;}
float beam(vec3 p){vec3 d=p-uHouseP;float t=max(dot(d,uHouseD),0.);float w=1.5+t*.030;float q=length(d-uHouseD*t);return uHouseK*exp(-q*q/(w*w))*step(.01,t);}
// light near the river: how the open sky, and what stands around, dims toward the water
vec3 haze(vec3 c,vec3 p){vec3 v=p-uCam;float r=length(v);float k=1.-exp(-pow(r*uFog,1.25));vec3 h=hazeC(v/max(r,.01))*.92;h+=vec3(1.,.88,.68)*beam(p)*.35;return mix(c,h,k);}
// one bad pixel would bloom across the whole picture, so nothing leaves the scene below zero or absurdly bright
vec4 safe(vec3 c,float a){return vec4(any(isnan(c))||any(isinf(c))?vec3(0.):clamp(c,0.,300.),a);}
float ggx(float ro,float nh,float nl,float nv,float top){float a=max(ro*ro*ro*ro,.0003),d=nh*nh*(a-1.)+1.;return min(a/(3.1416*d*d),top)*.25/max(nl+nv-nl*nv,.1);}
`;
const FRAG = `precision highp float;precision highp int;${COMMON}`;
export const SKY = { vs: `varying vec3 vD;uniform mat4 uInv;void main(){vec4 a=uInv*vec4(position.xy,1.,1.);vD=a.xyz/a.w;gl_Position=vec4(position.xy,1.,1.);}`,
  fs: `${FRAG}varying vec3 vD;uniform float uOpen;uniform vec4 uLoom;
  // arms as high as the hill behind them. uLoom: where, how high, which pose, how clear
  float loom(vec2 p){float d=length(p*vec2(.32,1.)-vec2(0.,-.012))-.040;for(int k=0;k<6;k++){float f=float(k),h=fract(sin(f*37.1+uLoom.z*11.3)*917.),g=fract(sin(f*71.7+uLoom.z*5.1)*713.),a=(f-2.5)*.16+(h-.5)*.5;vec2 q=vec2((f-2.5)*.060+(g-.5)*.03,-.01);float L=.030+.022*h,cu=(g>.5?1.:-1.)*(.05+.16*h);for(int j=0;j<14;j++){float t=float(j)/14.;a+=cu*t*t*2.6-.10*sin(t*5.+f+uLoom.z)*(1.-t);vec2 e=q+L*(1.-.35*t)*vec2(sin(a),cos(a)),v=p-q,w=e-q;d=min(d,length(v-w*clamp(dot(v,w)/dot(w,w),0.,1.))-(.0155*pow(1.-t,.8)+.0012));q=e;}}return d;}
  void main(){vec3 d=normalize(vD-uCam);vec3 c=skyL(vec3(d.x,max(d.y,0.),d.z),0.);float m=max(dot(d,uSun),0.);
   c+=uDisc*(vec3(150.,96.,46.)*smoothstep(.99987,.99992,m)+vec3(1.5,.8,.3)*pow(m,1400.));
   // low wooded hills behind the banks, open sea past the river mouth
   {float a=atan(d.x,d.z);vec3 hz=hazeC(d);float gap=mix(1.,smoothstep(.10,.75,abs(a+.06)),uOpen);for(int i=0;i<3;i++){float k=float(i),h=(.062-.016*k)*gap*(.15+1.1*texture2D(tNoise,vec2(a*(.17+.07*k)+k*.37+.11,.13+k*.2)).x+.05*texture2D(tNoise,vec2(a*(1.9+.6*k),.7+k*.1)).y+.020*texture2D(tNoise,vec2(a*(9.+2.*k),.3+k*.1)).x);float e=fwidth(d.y)+.0005;c=mix(c,hz*mix(vec3(.66,.70,.74),vec3(.26,.30,.32),k*.5)*(1.-.12*smoothstep(0.,h,d.y)),smoothstep(e,-e,d.y-h+.010)*(.62+.15*k)*(1.-.35*uFear));}}
   if(uLoom.w>.001){float a=atan(d.x,d.z)-uLoom.x;if(abs(a)<.55&&d.y<.6){vec2 p=vec2(a,d.y)/uLoom.y;float e=fwidth(p.y)*1.5+.004;c=mix(c,c*.10+hazeC(d)*.10,smoothstep(e,-e,loom(p))*uLoom.w);}}
   c=mix(c,hazeC(d),exp(-max(d.y,0.)*(70.-1500.*min(uFog,.03)))*clamp(uFog*90.,0.,1.));
   if(uHouseK>.01){vec3 w=uCam-uHouseP;float k=dot(d,uHouseD),den=max(1.-k*k,.0004),a=dot(d,w),e=dot(uHouseD,w),s=(k*e-a)/den,t=(e-k*a)/den;if(s<0.){s=0.;t=e;}t=max(t,0.);float wd=1.5+t*.030,q=length(w+d*s-uHouseD*t);c+=vec3(1.,.88,.68)*uHouseK*exp(-q*q/(wd*wd))*min(wd/sqrt(den),40.)*.030*exp(-t*.007)*smoothstep(0.,3.,t);}
   gl_FragColor=safe(c,1.);}` };

// ---------------------------------------------------------------- everything built: houses, bridges, ships, the lighthouse
// Materials live in two stacks of pictures: colour and hollows in one, slopes in the other.
const KIT = `precision highp sampler2DArray;uniform sampler2DArray tKitC,tKitN;
const float SIZE[12]=float[12](4.,2.4,2.,6.,6.,3.,2.,4.,3.,4.,1.,1.);
// stands a bumpy surface up on the real one, using how the picture lies on it
vec3 lift(vec3 n,vec3 p,vec2 uv,vec2 b){vec3 q0=dFdx(p),q1=dFdy(p);vec2 s0=dFdx(uv),s1=dFdy(uv);vec3 q1p=cross(q1,n),q0p=cross(n,q0),T=q1p*s0.x+q0p*s1.x,B=q1p*s0.y+q0p*s1.y;float d=max(dot(T,T),dot(B,B));float k=d==0.?0.:inversesqrt(d);return normalize(T*(b.x*k)+B*(b.y*k)+n);}
`;
const LAMPS = `uniform vec4 uTown;
// is this lamp burning? The dark comes up the river one lamp at a time
float burning(float z,float ph){float d=uTown.y-z+(ph-.5)*26.,n=texture2D(tNoise,vec2(uT*2.7+ph*9.,ph*7.3)).w,f=mix(uTown.z*step(.90,ph),.75,smoothstep(26.,2.,d));return uTown.x*step(0.,d)*(1.-.85*step(n,f*.6))*(.94+.06*sin(uT*41.+ph*90.));}
`;
export const SOLID = { vs: `attribute vec3 nor;attribute vec2 tuv;attribute vec4 mk;varying vec3 vP,vN;varying vec2 vU;varying vec4 vK;flat varying float vM;flat varying vec3 vO;uniform float uMir;
  // the last row of the matrix carries what is special about this one: its paint, which lamps fail first, its own light
  void main(){vec3 w=(modelMatrix*vec4(position,1.)).xyz;vP=w;vN=mat3(modelMatrix)*nor;vU=tuv/512.;vM=mk.x;vK=mk;vO=vec3(modelMatrix[0][3],modelMatrix[1][3],modelMatrix[2][3]);gl_Position=projectionMatrix*viewMatrix*vec4(w.x,w.y*uMir,w.z,1.);}`,
  depthVs: `void main(){gl_Position=projectionMatrix*viewMatrix*vec4((modelMatrix*vec4(position,1.)).xyz,1.);}`,
  fs: `${FRAG}${KIT}${LAMPS}varying vec3 vP,vN;varying vec2 vU;varying vec4 vK;flat varying float vM;flat varying vec3 vO;uniform float uClip,uRain,uSub;
  vec3 paint(float k){int i=int(k<.5?vO.x+.5:k+.5);return i==1?vec3(.93,.66,.30):i==2?vec3(.33,.50,.72):i==3?vec3(.72,.25,.17):i==4?vec3(.50,.66,.47):i==5?vec3(.86,.53,.46):i==6?vec3(.13,.19,.28):i==7?vec3(.085,.085,.09):i==8?vec3(.80,.33,.04):i==9?vec3(.93,.87,.72):vec3(1.);}
  void main(){if(uClip>.5&&vP.y<-.35)discard;int m=int(vM+.5);vec3 n0=normalize(vN),V=normalize(uCam-vP);if(dot(n0,V)<0.)n0=-n0;float r=length(uCam-vP),ao=vK.y/255.,ro=.8,spec=.04,cav=1.;vec3 alb=vec3(.1),em=vec3(0.),n=n0,tint=paint(vK.z);float ph=fract(vK.w/255.+vO.y);vec2 al=vec2(vP.x*n0.z-vP.z*n0.x,vP.y);
   float big=texture2D(tNoise,vP.xz*.031+vP.y*.043).x,run=texture2D(tNoise,vec2(al.x*.21+vP.x*.03,al.y*.022)).x,run2=texture2D(tNoise,vec2(al.x*.9,al.y*.06+.3)).y;
   if(m<10){float L=float(m);vec2 u=vU/SIZE[m];vec4 c=texture(tKitC,vec3(u,L));vec2 g=texture(tKitN,vec3(u,L)).xy*2.-1.;
     // a second look at the same surface, turned and moved, wherever the first would start to repeat
     if(m!=2&&m!=6&&m!=1){vec2 u2=vec2(-u.y,u.x)*.83+.37;if(m==4||m==5||m==3)u2=vec2(1.-u.x,u.y)+vec2(.5,.25);float k=smoothstep(.46,.56,texture2D(tNoise,al*.021+vO.y*3.+vP.x*.007).y);if(k>0.){vec4 c2=texture(tKitC,vec3(u2,L));vec2 g2=texture(tKitN,vec3(u2,L)).xy*2.-1.;g2=m==4||m==5||m==3?vec2(-g2.x,g2.y):vec2(g2.y,-g2.x);c=mix(c,c2,k);g=mix(g,g2,k);}}
     alb=c.rgb*c.rgb;float h=c.a;n=lift(n0,vP,vU,g*(m==0?.8:m==4||m==5?.7:1.));cav=.45+.55*smoothstep(.05,.6,h);
     float bare=smoothstep(.10,.25,c.r-c.b);if(m==0||m==5)alb*=mix(tint,vec3(1.),bare);
     if(m==0){ // limewash after thirty monsoons: black where the rain runs, laterite where it has let go
       float wet=smoothstep(.50,.72,run*.62+run2*.38)*(.35+.65*smoothstep(-.2,.7,big));alb=mix(alb,alb*vec3(.20,.205,.18),wet*.72);ro=.88;}
     else if(m==1){alb=mix(alb,alb*.28,smoothstep(.50,.74,run*.6+run2*.4)*.8);ro=.86;}
     else if(m==2){alb=mix(alb,vec3(.030,.034,.020),smoothstep(.46,.70,big*.6+h*.25+run2*.2)*.6);ro=.7;}
     else if(m==3){alb=mix(alb,alb*.30,smoothstep(.48,.72,run*.7+run2*.3)*.85);ro=.85;}
     else if(m==4){ro=.72;spec=.05;}else if(m==5){ro=mix(.42,.8,bare);alb=mix(alb,vec3(.13,.050,.020),smoothstep(.56,.72,run*.6+run2*.25+(1.-h)*.2)*.6);}
     else if(m==6)ro=.8;else if(m==7)ro=.5;else if(m==8){alb*=.55;ro=.7;}
   }else if(m==10){alb=vec3(.012,.014,.015);ro=.10;spec=.05;n=normalize(n0+(texture2D(tNoise,vU*.6).xyz-.5)*.05);}
   else if(m==11){alb=tint*.5;ro=.55;}
   else{ // lamps: 12 window, 13 street lamp, 14 neon, 15 the beacons and the lighthouse
     float on=m==15?vO.z:m==12?burning(vP.z,ph)*step(ph,.62):burning(vP.z,ph);vec3 k=m==12?vec3(1.,.50,.17)*(.35+.9*texture2D(tNoise,vU*.31+ph).x)*(.6+.8*fract(ph*17.)):m==13?vec3(1.,.60,.26)*9.:m==14?(ph>.67?vec3(1.,.05,.22):ph>.33?vec3(.08,.45,1.):vec3(1.,.42,.04))*3.2:vec3(5.2,2.9,.95);em=k*on;alb=vec3(.012,.014,.015);if(m==12)ro=.12;else if(m!=15)alb=vec3(.05);}
   // the tide leaves everything black and slick near the water, with a pale line of barnacles above
   float tide=vP.y+(texture2D(tNoise,vP.xz*.11+vP.y*.09).x-.5)*1.5,wetK=max(smoothstep(1.6,.25,tide),.62*uRain*smoothstep(-.1,.5,n0.y));if(m<10){alb=mix(alb,vec3(.022,.024,.013)*(.6+.8*cav),smoothstep(1.25,.15,tide)*.88);alb=mix(alb,vec3(.30,.28,.23),smoothstep(1.0,1.5,tide)*smoothstep(2.5,1.6,tide)*.20*cav);}
   if(uSub>.5){gl_FragColor=vec4(alb*(.5+.5*max(n.y,0.))*(.5+.5*ao),0.);return;} // seen through the water only its colour counts
   alb*=1.-.42*wetK;ro=mix(ro,.20,wetK*.8);
   vec3 L=uSun,H=normalize(V+L);float nl=max(dot(n,L),0.)*smoothstep(-.1,.1,dot(n0,L)),nv=max(dot(n,V),.04),sh=shadowAt(vP+n0*.14),fr=spec+(1.-spec)*pow(1.-nv,5.)*(1.-.8*ro);vec3 low=uSunC*.05*max(0.,.4-n.y*.6)*max(L.y+.2,0.);
   vec3 c=alb*(uSunC*nl*sh*.3183*mix(cav,1.,.4)+(ambient(n)*1.15+low)*ao*cav)+uSunC*nl*sh*ggx(ro,max(dot(n,H),0.),nl,nv,12.)*fr;vec3 Rv=reflect(-V,n);vec3 er=skyL(normalize(vec3(Rv.x,max(Rv.y,.02),Rv.z)),3.+4.5*ro);c+=er*fr*ao*mix(m>=10?1.:.35,1.,wetK);
   c+=townLight(vP,n,n0,V,alb,ro,fr)*mix(ao,1.,.35);
   vec3 K,q=lampL(vP,K);float kl=max(dot(n,K),0.);c+=q*kl*(alb*.3183+ggx(ro,max(dot(n,normalize(V+K)),0.),kl,nv,10.)*fr);q=lureL(vP,K);c+=alb*q*max(dot(n,K),0.)*.4;
   c+=alb*vec3(1.,.88,.68)*beam(vP)*1.6;gl_FragColor=safe(haze(c,vP)+em*exp(-r*uFog*.55),1.);}` };
// a lamp far away is smaller than one dot of the picture, yet you still see it. Here it is, with the glow of the wet air around it
export const GLOW = { vs: `${COMMON}${LAMPS}attribute vec4 ip,iq;uniform float uPix;varying vec2 vU;varying vec3 vC;varying float vR;void main(){vU=position.xy;vec3 p=vec3(ip.x,ip.y*uMir,ip.z),d=p-uCam;float r=length(d),on=burning(ip.z,ip.w),px=r*uPix,s=max(iq.w*(1.+uFog*160.)*4.,px*2.2);vR=iq.w/s;vC=iq.rgb*on*exp(-r*uFog*.8)*min(1.,pow(iq.w*4./s,2.)*1.0+.0);vec3 V=d/r,x=normalize(vec3(V.z,0.,-V.x)),y=cross(V,x);gl_Position=projectionMatrix*viewMatrix*vec4(p-V*min(.6,r*.5)+(x*position.x+y*position.y)*s,1.);if(on<=.001||r>1200.)gl_Position=vec4(2.,2.,2.,1.);}`,
  fs: `precision highp float;varying vec2 vU;varying vec3 vC;varying float vR;void main(){float r=length(vU);if(r>1.)discard;float g=pow(1.-r,3.)*.16+exp(-r*r*26.)*.9;gl_FragColor=vec4(min(vC*g,vec3(40.)),0.);}` };
// wires: thinner than a dot of the picture almost everywhere, so they fade instead of breaking up
export const CABLE = { vs: `${COMMON}attribute vec3 dir;attribute vec2 k;uniform float uPix;varying float vA;varying vec3 vP;void main(){vec3 p=position,V=uCam-p;float r=length(V),h=max(k.y,r*uPix*.62);vA=clamp(k.y/h,0.,1.);p+=normalize(cross(dir,V/r))*k.x*h;vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p.x,p.y*uMir,p.z,1.);}`,
  fs: `${FRAG}varying float vA;varying vec3 vP;void main(){vec3 c=haze(ambient(vec3(0.,1.,0.))*.03,vP);float a=vA*.9;gl_FragColor=vec4(c*a,a);}` };

// ---------------------------------------------------------------- the land along the river
export const LAND = { vs: `varying vec3 vP,vN;uniform float uMir;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position.x,position.y*uMir,position.z,1.);}`,
  fs: `${FRAG}${KIT}varying vec3 vP,vN;uniform float uClip;void main(){if(uClip>.5&&vP.y<-.35)discard;vec3 n0=normalize(vN),V=normalize(uCam-vP);float r=length(uCam-vP);vec2 u=vP.xz;vec4 a=texture(tKitC,vec3(u/4.,7.)),c1=texture(tKitC,vec3(u/4.7+.3,9.));vec2 b=texture(tKitN,vec3(u/4.,7.)).xy,d=texture(tKitN,vec3(u/4.7+.3,9.)).xy;float g=smoothstep(.35,.95,vP.y+(texture2D(tNoise,u*.05).x-.5)*1.4+(c1.a-.5)*.5);vec3 alb=mix(a.rgb*a.rgb,c1.rgb*c1.rgb,g);vec2 bn=mix(b,d,g)*2.-1.;vec3 n=normalize(n0+vec3(bn.x,0.,bn.y)*.9);float wet=smoothstep(.9,.05,vP.y),ro=mix(.85,.20,wet),nv=max(dot(n,V),.04),cav=.5+.5*mix(a.a,c1.a,g);alb*=1.-.35*wet;
   vec3 L=uSun,H=normalize(V+L);float nl=max(dot(n,L),0.),sh=shadowAt(vP+vec3(0.,.15,0.)),fr=.04+.96*pow(1.-nv,5.)*(1.-.8*ro);vec3 c=alb*(uSunC*nl*sh*.3183+ambient(n)*cav*mix(1.,.45,g))+uSunC*nl*sh*ggx(ro,max(dot(n,H),0.),nl,nv,8.)*fr;vec3 Rv=reflect(-V,n);c+=skyL(normalize(vec3(Rv.x,max(Rv.y,.02),Rv.z)),3.+4.*ro)*fr*wet*cav;c+=townLight(vP,n,n0,V,alb,ro,fr);vec3 K,q=lampL(vP,K);c+=q*alb*max(dot(n,K),0.)*.3183;c+=alb*vec3(1.,.88,.68)*beam(vP)*1.6;gl_FragColor=safe(haze(c,vP),1.);}` };

// ---------------------------------------------------------------- trees: cards that remember how light falls on them from every side the sun can stand
export const CARD = { vs: `${COMMON}attribute vec4 ip,iq;uniform vec4 uCell[12];uniform float uFace;varying vec2 vU;varying vec3 vP,vA,vB,vC;
  float node(float f,float at){return clamp(1.-abs(f-at)/30.,0.,1.);}
  void main(){int k=int(iq.x+.5);bool pm=k>7;vec2 sz=(pm?vec2(10.5,21.):k==4||k==5?vec2(13.):vec2(10.5))*ip.w;vec2 to=uFace>.5?uSun.xz:uCam.xz-ip.xz,f=normalize(to+1e-4);vec3 rt=vec3(f.y,0.,-f.x);float h=position.y*.5+.5;vec3 p=ip.xyz+rt*position.x*.5*sz.x;p.y+=h*sz.y-.5*ip.w;
   float sway=(pm?.34:.10)*h*h;p+=rt*sway*(sin(uT*1.1+ip.x*.3+ip.z*.21)+.4*sin(uT*2.7+ip.z))*(1.+1.2*uSkyK.z);vP=p;float u=position.x*.5+.5;u=mix(u,1.-u,iq.z);vec4 c=uCell[k];vU=c.xy+vec2(mix(.004,.996,u),mix(.004,.996,h))*c.zw;
   float a=degrees(atan(uSun.x,uSun.z)-atan(-f.x,-f.y));a=mod(a+180.,360.)-180.;if(iq.z>.5)a=-a;float fr=a>90.?(a-90.)/90.:a<-30.?min(1.,(-30.-a)/110.):0.,b=clamp(a,-30.,90.);vA=vec3(node(b,-30.),node(b,0.),node(b,30.))*(1.-fr);vB=vec3(vec2(node(b,60.),node(b,90.))*(1.-fr),fr*.8);vC=iq.yzw;vC.y=h;gl_Position=projectionMatrix*viewMatrix*vec4(p.x,p.y*uMir,p.z,1.);}`,
  fs: `${FRAG}uniform sampler2D tTreeC,tTreeA,tTreeB,tTreeS;uniform float uClip,uHard;varying vec2 vU;varying vec3 vP,vA,vB,vC;void main(){vec4 a=texture2D(tTreeC,vU);float lod=clamp(log2(max(length(dFdx(vU)),length(dFdy(vU)))*2048.),0.,5.),cut=.44-.055*lod,w=max(fwidth(a.a),.001),al=uHard>.5?step(cut,a.a):clamp((a.a-cut)/w+.5,0.,1.);if(al<.02||uClip>.5&&vP.y<-.35)discard;
   vec3 l0=texture2D(tTreeA,vU).rgb,l1=texture2D(tTreeB,vU).rgb,sk=texture2D(tTreeS,vU).rgb;l0*=l0*2.;l1*=l1*2.;sk*=sk*1.25;float back=dot(vA,vec3(1.)),sun=dot(l0,vA)+dot(l1,vB),deep=mix(1.,smoothstep(-.1,.9,vC.y),vC.z);vec3 V=normalize(uCam-vP);
   vec3 alb=a.rgb*a.rgb*mix(vec3(.80,.86,.78),vec3(1.22,1.12,.95),vC.x);float sh=shadowAt(vP+uSun*4.);vec3 up=skyL(vec3(0.,1.,0.),7.6),side=skyL(normalize(vec3(V.x,.35,V.z)),7.6);
   vec3 c=alb*((up*.65+side*.55)*sk.r*deep*1.25+uSunC*.3183*sun*sh*mix(vec3(1.),vec3(1.30,1.18,.55),back)*mix(1.,deep,.7));vec3 K,q=lampL(vP,K);c+=alb*q*.3183*l1.z*1.1;q=lureL(vP,K);c+=alb*q*l1.z*.3;c+=townLight(vP,V,V,V,alb,1.,0.)*l1.z*1.2;c+=alb*vec3(1.,.88,.68)*beam(vP)*1.2*l1.z;gl_FragColor=safe(haze(c,vP),al);}` };
export const CARD_DEPTH = `precision highp float;uniform sampler2D tTreeC;varying vec2 vU;void main(){if(texture2D(tTreeC,vU).a<.45)discard;gl_FragColor=vec4(1.);}`;

// ---------------------------------------------------------------- monsters: a straight mesh bent along a row of moving points
const BEND = `attribute vec4 pos4;attribute vec4 nor4;attribute vec4 mask;uniform vec4 uF,uU,uK;uniform vec4 uS[96];uniform float uScale,uMir,uTm,uN;
varying vec3 vP,vN,vL,vLn,vAx,vUp;varying vec3 vMk;flat varying float vMt;varying float vGl;
vec3 bend(){float mt=floor(mask.x*255.+.5),ao=mask.y,jaw=pos4.w;vec3 q=pos4.xyz*uScale,n=nor4.xyz;vL=q;vLn=n;int kind=int(uK.y+.5);
 float j=jaw*uF.w,c=cos(j),s=sin(j);if(jaw>0.){float y=q.y-uK.z,z=q.z-uK.w;q.y=uK.z+y*c-z*s;q.z=uK.w+y*s+z*c;n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c);}
 if(mt==2.)q+=n*sin(uTm*7.+vL.z*1.7+vL.y*2.)*.05*(1.-ao);
 if(kind==0&&q.z<-2.){float ex=max(abs(q.x)-1.5,0.);q.y+=ex*.24*sin(uTm*3.1+q.z*.35);q.z-=ex*.10*cos(uTm*3.1+q.z*.35);}
 float t=clamp(-q.z/uK.x,0.,.9999)*uN;int i=int(t);t-=float(i);vec3 a=uS[max(i-1,0)*2].xyz,b=uS[i*2].xyz,d=uS[(i+1)*2].xyz,e=uS[min(i+2,int(uN))*2].xyz;
 vec3 k1=d-a,k2=2.*a-5.*b+4.*d-e,k3=3.*(b-d)+e-a,ce=b+.5*t*(k1+t*(k2+t*k3)),W=-normalize(k1+t*(2.*k2+3.*t*k3)+vec3(0.,1e-5,0.)),U=mix(uS[i*2+1].xyz,uS[i*2+3].xyz,t);
 if(kind<2){float w=smoothstep(-3.,.1,q.z);W=normalize(mix(W,uF.xyz,w));U=mix(U,uU.xyz,w);}
 vec3 R=normalize(cross(U,W));U=cross(W,R);vP=ce+R*q.x+U*q.y+W*max(q.z,0.);vN=R*n.x+U*n.y+W*n.z;vAx=W;vUp=U;vMk=vec3(mt,ao,jaw);vMt=mt;vGl=uU.w;return vP;}`;
export const BEAST = { vs: `${BEND}void main(){vec3 p=bend();gl_Position=projectionMatrix*viewMatrix*vec4(p.x,p.y*uMir,p.z,1.);}`,
  depthVs: `${BEND}void main(){vec3 p=bend();gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fs: `${FRAG}uniform vec4 uK;uniform float uClip,uSub;varying vec3 vP,vN,vL,vLn,vAx,vUp;varying vec3 vMk;flat varying float vMt;varying float vGl;
  struct Sk{vec3 d;float h,e;};
  Sk wrap(sampler2D t,vec3 l,vec3 w,vec2 s){vec4 a=texture2D(t,l.zy*s),b=texture2D(t,l.zx*s+.37),c=texture2D(t,l.xy*s.yy+.71);vec2 A=a.xy*2.-1.,B=b.xy*2.-1.,C=c.xy*2.-1.;return Sk(vec3(0.,A.y,A.x)*w.x+vec3(B.y,0.,B.x)*w.y+vec3(C.x,C.y,0.)*w.z,a.z*w.x+b.z*w.y+c.z*w.z,a.w*w.x+b.w*w.y+c.w*w.z);}
  void main(){if(uClip>.5&&vP.y<-.3)discard;int m=int(vMt+.5),kind=int(uK.y+.5);vec3 V=normalize(uCam-vP),L=uSun,l=vL,n=normalize(vN);float ao=vMk.y,d=length(uCam-vP);if((m==2||m==9||m==0&&kind<2&&l.z<.15)&&dot(n,V)<0.)n=-n;if(m==0&&kind==0&&vMk.z>.5&&vLn.y>.35)m=4;
   bool gul=kind<2&&(m==0||m==4)&&dot(n,V)<-.22,lin=m==4&&abs(vLn.x)>.985;if(gul){n=-n;m=4;}else if(lin&&dot(n,V)<0.)n=-n;
   vec3 W=normalize(vAx),U=normalize(vUp-W*dot(vUp,W)),R=cross(U,W),ln=normalize(vLn);if(m==9&&d<2.2)discard;l.y+=l.x<0.?7.3:0.;
   vec3 tw=pow(abs(ln),vec3(5.));tw/=tw.x+tw.y+tw.z;float up=ln.y*.5+.5,fine=smoothstep(26.,7.,d);vec4 g1=texture2D(tNoise,vec2(l.z*.045+l.x*.02,l.y*.07+l.x*.05)),g2=texture2D(tNoise,vec2(l.z*.23,(l.y+l.x)*.27));Sk hd=wrap(tHide,l,tw,vec2(.34)),hf=wrap(tHide,l+5.3,tw,vec2(1.35));
   vec3 alb=vec3(.05),em=vec3(0.),bend=vec3(0.),sss=vec3(0.);float ro=.45,film=.55,thin=0.;
   float sa=texture2D(tNoise,vec2(l.z*.05+l.y*.11,l.y*.34-l.z*.09+l.x*.3)).x,sb=texture2D(tNoise,vec2(l.z*.17-l.y*.05,l.y*.07+l.z*.12+.4)).x,scar=clamp((smoothstep(.0085,.0015,abs(sa-.47))+smoothstep(.007,.0015,abs(sb-.56))*.8)*smoothstep(.50,.66,g1.y+.1*g2.x),0.,1.);
   if(m==0&&kind==0){float head=smoothstep(-.6,.6,vL.z);Sk sc=wrap(tScale,l,tw,mix(vec2(.66,.92),vec2(.80,.90),head)),sm=wrap(tScale,l+3.1,tw,vec2(1.7));float li=up+(g1.x-.5)*.55+(g2.y-.5)*.22,bk=smoothstep(.38,.62,li),be=smoothstep(.34,.16,li+.03);
    alb=mix(vec3(.115,.118,.100),vec3(.036,.045,.049),bk);alb=mix(alb,vec3(.055,.060,.048),smoothstep(.50,.63,g2.x+.25*(hd.e-.5))*(1.-be));alb=mix(alb,vec3(.175,.165,.125),smoothstep(.58,.70,g1.y*.6+g2.y*.45)*.55*(1.-.6*bk));alb=mix(alb,mix(vec3(.33,.295,.225),vec3(.19,.175,.135),smoothstep(.42,.70,hd.e*.6+g2.x*.4))*(.75+.45*hd.e),be);
    alb*=mix(.42+.72*sc.h,.78+.26*sc.h,be)*(.86+.28*sc.e)*(.86+.24*hd.h);alb=mix(alb,vec3(.33,.29,.235),scar*.62);alb=mix(alb,vec3(.050,.058,.022),smoothstep(.60,.74,g2.y+.12*(1.-sc.h))*smoothstep(.55,.9,up)*.6);bend=sc.d*mix(.95,.30,be)+hd.d*.55+sm.d*.38*fine;ao*=mix(.55,.85,be)+mix(.45,.15,be)*smoothstep(.10,.62,sc.h);ro=mix(.56,.40,sc.h);film=.5;sss=vec3(.05,.035,.02);}
   else if(m==0&&kind==1){alb=mix(vec3(.026,.021,.020),vec3(.100,.066,.050),smoothstep(.36,.74,g1.x*.45+hd.e*.6));alb=mix(alb,vec3(.150,.108,.084),smoothstep(.55,.05,up+(g2.x-.5)*.3)*.55);alb*=(.55+.55*hd.h)*(.82+.22*hf.h);alb=mix(alb,vec3(.22,.165,.14),scar*.5);bend=hd.d*.95+hf.d*.5*fine;ao*=.45+.55*smoothstep(.25,.80,hd.h);ro=mix(.50,.34,hd.h);film=1.;sss=vec3(.085,.030,.022);}
   else if(m==0){Sk pg=wrap(tScale,l,tw,vec2(2.3));float un=smoothstep(.40,.14,up);alb=mix(vec3(.30,.125,.082),vec3(.125,.038,.034),smoothstep(.42,.64,g1.x*.5+hd.e*.55));alb=mix(alb,vec3(.36,.225,.165),smoothstep(.60,.74,g2.y*.6+g1.y*.45)*.7);alb=mix(alb,vec3(.44,.325,.26),un*.85);float dt=smoothstep(.30,.62,pg.h)*(.5+.8*pg.e);alb*=mix(1.,.55+.62*dt,fine*.9*(1.-.6*un));alb*=.58+.55*hd.h;
    bend=hd.d*.8+hf.d*.45*fine+pg.d*.20*fine;bend.z+=.30*sin(l.z*9.5+g2.x*6.)*smoothstep(.35,.65,g1.y)+.14*sin(l.z*23.+g2.y*7.)*fine;ao*=.55+.45*smoothstep(.2,.75,hd.h);ro=.40;film=.75;sss=vec3(.30,.095,.055);}
   else if(m==2){float ray=.5+.5*cos(l.y*26.+l.x*9.);alb=mix(vec3(.050,.036,.032),vec3(.125,.080,.062),g2.x)*(.55+.6*hd.h);thin=(.30+.7*ray)*(.5+.7*hf.h);if(ao<.30&&ao+(g2.y-.5)*.55<.07)discard;bend=hd.d*.9+hf.d*.5*fine;ro=.42;ao=.55+.45*ao;}
   else if(m==3){float cr=smoothstep(.45,.20,hf.h),tip=smoothstep(.35,.95,ao);alb=mix(vec3(.135,.085,.048),vec3(.50,.42,.29),smoothstep(.03,.55,ao+(g2.x-.5)*.3))*(.72+.35*hd.h)*(1.-.45*cr);if(kind==1){alb=mix(vec3(.060,.040,.026),vec3(.205,.180,.130),smoothstep(.05,.9,ao+(g2.y-.5)*.35))*(.70+.35*hd.h);thin=.35+.6*tip;}bend=hf.d*.25;ro=.3;film=.8;ao=(.30+.70*ao)*(.5+.5*smoothstep(.05,.95,dot(n,V)));sss=vec3(.16,.12,.07);}
   else if(m==4){float dp=smoothstep(kind==1?.4:.1,kind==1?2.7:3.,vL.z);if(kind==1)alb=mix(vec3(.050,.022,.022),vec3(.165,.072,.062),g2.x*.7+.3*dp)*mix(.10,1.,dp*dp);else{alb=mix(vec3(.23,.085,.080),vec3(.42,.225,.195),g2.x*.6+.4*hd.e);alb=mix(alb,vec3(.085,.050,.055),smoothstep(.55,.70,g1.y+.25*(g2.y-.5))*.65);}alb*=.55+.6*hd.h;ao*=mix(kind==1?.16:.06,1.,dp)*(.55+.45*hd.h);bend=hd.d*1.1+hf.d*.6*fine;ro=.38;film=.95;sss=kind==1?vec3(.12,.03,.03):vec3(.30,.075,.05);if(gul){ao=.03;alb*=.3;}if(lin){ao*=.45;alb*=.6;}}
   else if(m==5){float sd=sign(vL.x);vec3 ey=normalize(kind==1?vec3(.62*sd,.25,.74):vec3(.86*sd,.16,.48));float r=acos(clamp(dot(ln,ey),-1.,1.)),a=dot(ln,normalize(cross(vec3(0.,1.,0.),ey))),y=ln.y-ey.y,fib=.55+.75*texture2D(tNoise,vec2(atan(y,a)*1.3,r*.35)).x;if(kind==0){alb=mix(vec3(.05,.04,.034),mix(vec3(.060,.034,.012),vec3(.34,.205,.060),smoothstep(.60,.22,r))*fib,smoothstep(.66,.56,r));alb*=smoothstep(.075,.125,length(vec2(a,y*.42)));em=alb*.05*(1.-.6*uNight);}else{alb=mix(vec3(.030,.026,.020),vec3(.005,.007,.008),smoothstep(1.05,.80,r));em=vec3(.05,.16,.14)*smoothstep(.5,0.,r)*.08;}ro=.12;film=1.;ao=.35+.65*ao;}
   else if(m==6){float co=pow(max(dot(n,V),0.),1.6),ve=smoothstep(.30,.65,hf.h);alb=vec3(.20,.17,.15);em=mix(vec3(.01,.16,.17),vec3(.10,.92,.70),co)*(.25+1.1*co*co)*(.30+.90*ve)*(.18+1.15*vGl)*(.82+.18*sin(uT*2.3))*smoothstep(-.02,.35,ao);ro=.3;film=.9;}
   else if(m==7){alb=mix(vec3(.19,.082,.066),vec3(.50,.385,.315),smoothstep(.25,.85,ao))*(.65+.45*hf.h);bend=hf.d*.5;ro=.36;film=.85;sss=vec3(.28,.12,.08);}
   else if(m==9){alb=vec3(.075,.08,.078);thin=.8;ro=.1;film=1.;ao=1.;}
   else{alb=mix(vec3(.115,.080,.062),vec3(.030,.024,.022),smoothstep(.1,.9,ao))*(.5+.7*hd.h);bend=hd.d*.6;ro=.5;ao=.6+.4*ao;}
   if(uSub>.5){gl_FragColor=vec4(alb*(.35+.65*max(n.y,0.)),1.);return;} // only its colour is wanted when it is under the water
   float run=texture2D(tNoise,vec2((vP.x+vP.z)*.9,vP.y*.22+uT*.9)*.36).x,wet=clamp(film*(.55+.9*smoothstep(.42,.66,run+.25*(hd.h-.5))),0.,1.);vec3 n0=n;n=normalize(n+R*bend.x+U*bend.y+W*bend.z);vec3 nw=normalize(mix(n0,n,.45)+R*(run-.5)*.22);float far=smoothstep(18.,70.,d),nv=max(dot(n,V),.04),nv2=max(dot(nw,V),.04),Fr=.035+.965*pow(1.-nv,5.)*(1.-.75*ro),Fw=.022+.978*pow(1.-nv2,5.);
   vec3 Rw=reflect(-V,nw),env=mix(skyL(vec3(0.,1.,0.),7.6)*vec3(.16,.20,.15),skyL(normalize(vec3(Rw.x,max(Rw.y,.004),Rw.z)),2.+2.5*far),smoothstep(-.25,.10,Rw.y)),amb=ambient(n)*1.7+hazeC(-L)*.5*clamp(dot(n,normalize(vec3(-L.x,.45,-L.z))),0.,1.);
   vec3 H=normalize(L+V);float s=shadowAt(vP+n0*.10),nl=max(dot(n,L),0.)*smoothstep(-.15,.10,dot(n0,L)),nl2=max(dot(nw,L),0.);vec3 sun=uSunC*s;
   vec3 c=alb*(sun*nl*.3183*mix(ao,1.,.45)+amb*ao);c+=sun*nl*ggx(ro,max(dot(n,H),0.),nl,nv,12.)*Fr*ao+sun*nl2*ggx(mix(.17,.34,far),max(dot(nw,H),0.),nl2,nv2,45.)*Fw*wet*ao+env*(Fw*wet+Fr*(1.-wet)*.6)*ao;
   float wr=clamp((dot(n0,L)+.5)/1.5,0.,1.);c+=sss*sun*.3183*max(wr-nl,0.)*.45*ao;if(thin>0.)c+=(alb*.9+sss*.3)*sun*(max(dot(-n0,L),0.)*.6+.5*pow(max(dot(-V,L),0.),5.))*.55*thin;
   vec3 K,q=lampL(vP,K);float kl=max(dot(n,K),0.),kw=max(dot(nw,K),0.);c+=q*(alb*.3183*kl*mix(ao,1.,.3)+kw*ggx(.22,max(dot(nw,normalize(V+K)),0.),kw,nv2,30.)*Fw*wet*ao+sss*.10*ao);
   q=lureL(vP,K);c+=q*(alb+.02)*clamp(.3+dot(n,K)*.8,0.,1.)*(m==6?0.:1.)*ao*.6;c+=alb*vec3(1.,.88,.68)*beam(vP)*1.6;gl_FragColor=safe(haze(c,vP)+em,uClip>.5?1.:.12);}` }; // the low alpha tells the last pass to keep a monster sharp
export const DEPTH_FS = `precision highp float;void main(){gl_FragColor=vec4(1.);}`;

// ---------------------------------------------------------------- water that remembers: ripples and foam around the ski
export const TRAIL = `precision highp float;varying vec2 vU;uniform sampler2D tPrev,tNoise;uniform vec4 uAt;uniform vec4 uSki,uSkiV;uniform float uDt,uT;uniform vec4 uMo[6];
void main(){vec2 e=vec2(1./512.),o=(uAt.xy-uAt.zw)/SPAN,u=vU+o;vec4 c=texture2D(tPrev,u);vec4 a=texture2D(tPrev,u+vec2(e.x,0.)),b=texture2D(tPrev,u-vec2(e.x,0.)),d=texture2D(tPrev,u+vec2(0.,e.y)),f=texture2D(tPrev,u-vec2(0.,e.y));vec2 q=abs(vU-.5);float in_=smoothstep(.5,.46,max(q.x,q.y));
 float lap=a.x+b.x+d.x+f.x-4.*c.x,v=(c.y+lap*150.*uDt)*exp(-uDt*.9),h=(c.x+v*uDt)*exp(-uDt*.45),fm=mix(c.z,(a.z+b.z+d.z+f.z)*.25,.05)*exp(-uDt*(.20+.35*(1.-c.z)));
 vec2 p=uAt.xy+(vU-.5)*SPAN,r=p-uSki.xy,fw=uSkiV.xy,sd=vec2(fw.y,-fw.x);float s=dot(r,sd),l=dot(r,fw),k=clamp(uSkiV.z/25.,0.,1.),w=uSkiV.w,n=texture2D(tNoise,p*.21+uT*.37).x;
 float hull=smoothstep(.85,.30,abs(s))*smoothstep(1.9,1.1,abs(l))*w;h=mix(h,-.18*k-.04,hull*.5);v*=1.-hull*.5;fm=max(fm,smoothstep(.45,.8,abs(s))*smoothstep(1.35,.85,abs(s))*smoothstep(1.5,.3,abs(l+.2))*w*k*(.35+.7*n));fm=max(fm,smoothstep(.8,.1,abs(s))*smoothstep(1.7,.5,abs(l+2.3))*w*k*(.55+.55*n));v+=smoothstep(.8,.1,abs(s))*smoothstep(1.5,.4,abs(l+2.3))*w*k*(n-.45)*5.;
 for(int i=0;i<6;i++){vec4 m=uMo[i];float g=distance(p,m.xy);if(m.w<0.)h=mix(h,-m.w,smoothstep(m.z*1.5,0.,g)*.06);else if(m.w>0.){float t=smoothstep(m.z*1.3,m.z*.4,g+(n-.5)*m.z*.8)*m.w;fm=max(fm,t*(.45+.7*n));v+=t*(n-.42)*9.;h=mix(h,.8*m.w,t*.10);}}
 gl_FragColor=vec4(clamp(h,-1.,1.),clamp(v,-9.,9.),clamp(fm,0.,1.),1.)*in_;}`;

export const WATER = {
  vs: `${COMMON}${OCEAN_GLSL}uniform sampler2D tTrail;uniform vec2 uTrailAt;uniform vec4 uHP;uniform vec3 uHX,uHU,uHF;varying vec3 vP,vE;varying vec2 vQ;varying float vH;
  // a spot on the water seen from the ski: metres outside its side, metres along it, and how high the edge of the deck is there
  vec3 byHull(vec2 q){vec2 r=q-uHP.xz;float D=uHX.x*uHF.z-uHX.z*uHF.x,a=(r.x*uHF.z-r.y*uHF.x)/D,b=(uHX.x*r.y-uHX.z*r.x)/D,w=.60*sqrt(max(0.,1.-pow(clamp((b-.25)/1.52,0.,1.),2.3)));
   return vec3(max(abs(a)-w,max(b-1.77,-1.60-b)),b,uHP.y+clamp(a,-w,w)*uHX.y+clamp(b,-1.6,1.77)*uHF.y+(.43+.07*smoothstep(-1.4,.4,b)+.12*smoothstep(.5,1.7,b))*uHU.y);}
  void main(){float r=position.x,a=position.y;vec2 q=uCam.xz+vec2(sin(a),cos(a))*r;vec3 d=swell(q,max(r*.024,.02))*smoothstep(1500.,500.,r);vH=d.y;vec2 t=(q-uTrailAt)/SPAN+.5;if(r<60.)d.y+=texture2D(tTrail,t).x*smoothstep(60.,30.,r);vQ=q;vP=vec3(q.x,0.,q.y)+d;vE=vec3(9.,0.,0.);
   // the hull parts the water: near it the surface can never stand higher than the edge of the deck
   if(r<8.&&uHP.w>0.){vec3 h=byHull(vP.xz);float lid=h.z-.11-.95*clamp(-h.x,0.,.26)+.70*max(h.x,0.),x=vP.y-lid,k=.07;vE=vec3(h.xy,0.);if(x>-k){float y=x<k?vP.y-(x+k)*(x+k)/(4.*k):lid;vE.z=vP.y-y;vP.y=y;}}
   gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fs: `${FRAG}${OCEAN_GLSL}uniform sampler2D tTrail,tRefl,tSub,tSubD,tShore; // 16 pictures with these, the most every graphics card allows
uniform vec4 uHP;uniform vec3 uHF;uniform vec2 uTrailAt,uRes,uNF;uniform float uClear,uRain,uUnder,uRun,uSilt;uniform vec4 uBig,uBigA,uEye,uEyeA;varying vec3 vP,vE;varying vec2 vQ;varying float vH;
  float lin(float z){return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}
  vec2 drops(vec2 p){vec2 o=vec2(0.);for(int i=0;i<3;i++){vec2 q=p*(2.3+float(i)*1.9)+float(i)*17.3,c=floor(q);vec4 n=texture2D(tNoise,(c+.5)/512.);float a=fract(uT*1.7+n.w*7.+n.x*3.);vec2 d=fract(q)-.5-(vec2(n.w,fract(n.w*37.))-.5)*.5;float l=length(d),w=l-a*.42;o+=d/max(l,.02)*cos(w*46.)*smoothstep(.085,0.,abs(w))*(1.-a)*step(n.w,uRain);}return o;}
  // how wide the great body is, from its nose (0) to its tail (1), and how it bends as it swims
  float great(vec2 p){vec2 g=p-uBig.xy;float c=cos(uBig.z),s=sin(uBig.z),l=dot(g,vec2(s,c)),x=dot(g,vec2(c,-s)),L=uBigA.x,u=.5-l/L;x+=L*.055*sin(u*5.2-uT*.55)*smoothstep(.15,1.,u);float w=L*(.105*pow(smoothstep(-.02,.34,u),.6)*pow(1.-smoothstep(.30,.93,u),1.2)+.006);
   float d=max(abs(x)-w,(abs(u-.5)-.5)*L),fin=length((vec2(abs(x),(u-.36-abs(x)/L*1.1)*L)-vec2(L*.17,0.))*vec2(.42,1.))-L*.035,tail=length((vec2(abs(x),(u-.95-abs(x)/L*.9)*L)-vec2(L*.05,0.))*vec2(.42,1.))-L*.026;return min(d,min(fin,tail));}
  void main(){vec3 to=vP-uCam;float r=length(to);vec3 V=-to/r;vec2 q=vQ;float t=uT;
   float gust=.55+.75*smoothstep(.30,.72,texture2D(tNoise,q*.0047+t*.0035).x*.7+texture2D(tNoise,q*.017-t*.006).y*.3);
   vec4 n0=texture2D(tN0,q/TL.x+HALF),n1=texture2D(tN1,q/TL.y+HALF),n2=texture2D(tN2,q/TL.z+HALF);float k2=gust*(1.+.35*uRain);vec3 K3=uSea.yzw*vec3(1.,mix(.85,1.,gust*.6),k2);vec2 s=n0.xy*K3.x+n1.xy*K3.y+n2.xy*K3.z;
   float var=(max(n0.z-dot(n0.xy,n0.xy),0.)*K3.x*K3.x+max(n1.z-dot(n1.xy,n1.xy),0.)*K3.y*K3.y+max(n2.z-dot(n2.xy,n2.xy),0.)*K3.z*K3.z)*.5+.00030;
   vec2 tu=(q-uTrailAt)/SPAN+.5;float in_=step(max(abs(tu.x-.5),abs(tu.y-.5)),.495);vec4 T=texture2D(tTrail,tu)*in_;float e=1./512.;s+=vec2(texture2D(tTrail,tu+vec2(e,0.)).x-texture2D(tTrail,tu-vec2(e,0.)).x,texture2D(tTrail,tu+vec2(0.,e)).x-texture2D(tTrail,tu-vec2(0.,e)).x)*in_/(2.*SPAN*e)*.9;
   if(uRain>.01){float k=smoothstep(30.,5.,r);if(k>0.)s+=drops(q)*.34*k;var+=.0045*uRain*(1.-k*.7);}
   vec3 N=normalize(vec3(-s.x,1.,-s.y));
   if(uUnder>.5){vec3 I=refract(-V,-N,1.333);float win=step(.01,dot(I,I));vec3 up=win*skyL(normalize(vec3(I.x,abs(I.y),I.z)),2.)*.7;gl_FragColor=safe(up+skyL(vec3(0.,1.,0.),7.6)*vec3(.05,.13,.10)+skyL(vec3(0.,1.,0.),7.6)*T.z*.3,1.);return;}
   // facets that face away from you are hidden behind others: lean the normal back a little where it is seen edge on
   float nv0=dot(N,V);N=normalize(N+V*max(0.,.012+.9*var-nv0)*1.0);float al=clamp(sqrt(2.*var),.018,.55),nv=max(dot(N,V),.015),F=.02+.98*pow(1.-nv,5.*exp(-2.69*al))/(1.+22.7*pow(al,1.5));
   vec3 R=reflect(-V,N);R.y=.5*(R.y+sqrt(R.y*R.y+.004+var*.25));R=normalize(R);vec3 rf=skyL(R,clamp(log2(al*60.+1.)+1.,0.,7.));
   vec2 scr=gl_FragCoord.xy/uRes,off=vec2(dot(N.xz,normalize(vec2(-V.z,V.x))),abs(dot(N.xz,normalize(V.xz)))*.7)*clamp(9./r+.08,0.,.45);vec4 pr=textureLod(tRefl,scr+off,clamp(log2(al*16.+1.),0.,3.5));rf=mix(rf,pr.rgb/max(pr.a,.01),clamp(pr.a,0.,1.));
   // the hull itself stands in the way of the sky right beside it
   float hd=max(vE.x,0.),beside=exp(-hd/.26)*step(vE.x,3.)*step(.001,uHP.w);rf*=1.-.78*beside;
   float keep=0.;float sh=shadowAt(vP+vec3(0.,.3,0.))*(r<9.?nearShadow(vP+vec3(0.,.02,0.)):1.);vec3 L=uSun,up=skyL(vec3(0.,1.,0.),7.6);float pt=texture2D(tNoise,q*.011).y,near=uClear*smoothstep(48.,9.,r);
   // how close the bank is: the water there is shallow, paler and full of mud
   vec2 bk=texture2D(tShore,vec2((vP.z+200.)/3200.,.5)).rg;float land=max(min(bk.x-vP.x,vP.x-bk.y),0.);
   // light that went into the river and came back out: monsoon silt upriver, clear black water where it gets deep
   vec3 sc=mix(vec3(.0034,.0090,.0082),mix(vec3(.052,.041,.0195),vec3(.100,.077,.036),clamp(pt*1.5-.25,0.,1.)),uSilt);sc=mix(sc,vec3(.135,.104,.050),exp(-land*.16)*.7);sc*=mix(1.,.6,uFear);sc=mix(sc,vec3(.0026,.0068,.0056),near*.9);
   float thick=clamp(vH*.85+.55,0.,1.7),facing=max(dot(-V.xz,normalize(L.xz+1e-4)),0.);vec3 irr=uSunC*(.30+.9*max(L.y,0.))*sh+up*2.6*(1.-.6*beside);vec3 body=sc*irr*(.55+.45*thick);
   body+=mix(vec3(.010,.050,.045),vec3(.075,.056,.018),uSilt)*uSunC*sh*pow(thick,1.6)*(.06+.40*facing*facing*facing)*pow(clamp(.5-.5*dot(L,N)+.12,0.,1.),1.6)*pow(clamp(1.-abs(V.y)*.7,0.,1.),1.5);body*=1.-F;
   vec3 K,lp=lampL(vP,K);{float cl=texture2D(tNoise,q*.043+t*.004).x*.6+texture2D(tNoise,q*.17-t*.006).y*.4;body+=(sc+vec3(.004,.006,.005))*lampS(vP)*(.05+.62*max(K.y,0.))*mix(.45,1.45,smoothstep(.25,.75,cl))*(.65+.35*thick);}
   if(uLureK>.01){vec3 rr=refract(-V,normalize(vec3(N.x*.4,1.,N.z*.4)),.75);float dp=max(vP.y-uLure.y,.1);vec2 g=vP.xz+rr.xz/max(-rr.y,.3)*dp-uLure.xz;float g2=dot(g,g);body+=vec3(.03,.55,.48)*uLureK*(exp(-dp*.22)*2.2/(1.+g2*1.1)+exp(-dp*.13)*.28/(1.+g2*.055));}
   if(uBig.w>.001){vec3 rr=refract(-V,normalize(vec3(N.x*.45,1.,N.z*.45)),.75);vec2 g=vP.xz+rr.xz/max(-rr.y,.3)*uBigA.y;float d=great(g)+(texture2D(tNoise,g*.05).x-.5)*1.6;body*=1.-.93*uBig.w*smoothstep(1.7,-1.5,d);}
   // an eye, wide as a car, a few metres down: folds of skin, a dull bronze iris with a pupil that lies flat, and the lamp caught in it
   if(uEye.w>.001){vec3 rr=refract(-V,normalize(vec3(N.x*.26,1.,N.z*.26)),.75);vec2 g=vP.xz+rr.xz/max(-rr.y,.3)*uEye.z-uEye.xy;float cy=cos(uEyeA.x),sy=sin(uEyeA.x);g=vec2(g.x*cy-g.y*sy,g.x*sy+g.y*cy)/uEyeA.y;float R=length(g*vec2(.80,1.));if(R<3.4){
     vec4 m=texture2D(tNoise,g*.045+.31),m2=texture2D(tNoise,g*.21);float lid=uEye.w*.80*sqrt(max(0.,1.-g.x*g.x*.50))+(m.x-.5)*.16,e=abs(g.y)-lid,in1=smoothstep(.15,-.15,e)*smoothstep(1.42,1.02,abs(g.x));
     vec2 gi=g-uEyeA.zw;float ri=length(gi),an=atan(gi.y,gi.x),ray=texture2D(tNoise,vec2(an*.42,ri*.05+.2)).x*.6+texture2D(tNoise,vec2(an*1.3,ri*.11+.7)).y*.4,pu=length(vec2(gi.x*.72,gi.y*(1.55-.60*uEye.w)))-.31+(m2.x-.5)*.03;
     vec3 iris=mix(vec3(.62,.385,.115),vec3(.215,.190,.080),smoothstep(.36,.84,ri+(ray-.5)*.34))*(.24+1.30*smoothstep(.30,.74,ray));iris*=smoothstep(1.02,.78,ri)*smoothstep(-.05,.09,pu);iris+=vec3(.070,.060,.040)*smoothstep(.86,1.04,ri)+.004;iris*=smoothstep(-.02,.30,-e);
     // the skin round it: ridges that follow the lid, darker in the folds
     float fold=sin((e+(m.y-.5)*.34)*17.+(m2.y-.5)*2.4),fall=smoothstep(1.35,.0,max(e,0.))*smoothstep(3.3,1.3,R);vec3 skin=mix(vec3(.030,.024,.017),vec3(.088,.068,.046),smoothstep(-.3,.95,fold)*(.45+.8*m2.z))*fall;
     vec3 K2,l2=lampL(vec3(uEye.x,-.2,uEye.y),K2),lit=(up*.60+l2*.060+vec3(.021,.023,.014))*exp(-uEye.z*.10);float hold=smoothstep(3.3,1.5,R)*smoothstep(0.,.25,uEye.w);
     vec3 wet=lit*(smoothstep(.13,.02,length(gi-vec2(-.17,.17)))*.55+smoothstep(.30,.05,length((gi-vec2(-.24,.20))*vec2(.7,1.)))*.07);body=mix(body*(1.-.80*hold),mix(skin,iris,in1)*lit*1.75+wet*in1,hold*.92);keep=smoothstep(2.6,1.3,R)*uEye.w;}}
   // whatever is under you, seen through moving water. It fades with depth, so nothing below ever has an end
   {vec2 ro=N.xz*.055*clamp(6./r,.1,1.);float zs=lin(gl_FragCoord.z);vec2 su=scr+ro;float zd=texture2D(tSubD,su).r;if(zd<1.&&lin(zd)<=zs){su=scr;zd=texture2D(tSubD,su).r;}if(zd<1.){float th=max(lin(zd)-zs,0.)*r/zs,dp=th*max(V.y,.05);float m=exp(-th*mix(mix(.34,.62,uSilt),.10,uClear))*smoothstep(-.05,.35,th);vec4 k=texture2D(tSub,su);vec3 lit=(up*.55+uSunC*(.10+.3*max(L.y,0.))*sh+lp*.10+uFlash.x*0.)*exp(-dp*mix(.55,.19,uClear))*mix(vec3(.80,.86,.60),vec3(.42,.92,.82),1.-.6*uSilt);body=mix(body,body*.10+k.rgb*lit+k.a*0.,clamp(m*1.2,0.,1.));}}
   vec3 H=normalize(L+V);float nh=max(dot(N,H),0.),nl=max(dot(N,L),0.),a2=max(al*al,.0006),dn=nh*nh*(a2-1.)+1.,k=al*.5,vis=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.+.001),fh=.02+.98*pow(1.-max(dot(L,H),0.),5.);vec3 c=body+rf*F*(1.-.45*near)+uSunC*min(a2/(3.1416*dn*dn)*vis*fh*nl,60.)*sh;
   {vec3 h=normalize(K+V);float kl=max(dot(N,K),0.),x=max(dot(N,h),0.),d=x*x*(a2-1.)+1.;c+=lp*min(a2/(3.1416*d*d),30.)*.012*kl;}{vec3 L2,l2=lureL(vP,L2);c+=l2*.03*max(dot(N,L2),0.);}
   for(int i=0;i<4;i++){if(uLp[i].w<=0.)continue;vec3 d=uLp[i].xyz-vP;float q2=dot(d,d);vec3 l=d/sqrt(q2),h=normalize(l+V);float kl=max(dot(N,l),0.);vec3 E=uLc[i]*uLp[i].w/(1.2+q2);c+=E*(ggx(sqrt(al),max(dot(N,h),0.),max(kl,.04),nv,60.)*(.02+.98*pow(1.-max(dot(l,h),0.),5.))*kl+sc*max(l.y,0.)*(1.-F)*.8);}
   // foam: broken crests, the wash along the banks, the wake, and the water the hull tears white
   mat2 M=mat2(.8,.6,-.6,.8);vec3 f1=texture2D(tFoam,q*.085+s*.02).rgb,f2=texture2D(tFoam,M*q*.31+t*.006).rgb,f3=texture2D(tFoam,q*.93).rgb;float pat=f1.x*.45+f2.x*.38+f3.x*.17;
   float surge=.5+.5*sin(t*.9+vP.z*.11+pt*9.),shore=smoothstep(1.3+1.4*surge,.2,land+(f1.z-.5)*3.)*.45*uSea.z,go=smoothstep(5.,24.,uRun)*uHP.w,aft=smoothstep(.95,-1.4,vE.y);
   float lap;{float zs=lin(gl_FragCoord.z),zd=texture2D(tSubD,scr+N.xz*.004).r,th=zd<1.?(lin(zd)-zs)*r/zs:9.;lap=smoothstep(-.10,.03,th)*smoothstep(.62,.05,th*(.7+.6*f2.z));}
   // water that has just been under the hull is pulled into long streaks, which is what speed looks like from the saddle
   vec2 al2=normalize(uHF.xz);float along=dot(q,al2),side2=dot(q-uHP.xz,vec2(al2.y,-al2.x)),str=texture2D(tNoise,vec2(side2*.83+.03*sin(along*1.3),along*.031)).x*.62+texture2D(tNoise,vec2(side2*2.6,along*.09)).y*.38;str=smoothstep(.34,.66,str);
   float skirt=step(vE.x,3.)*step(-.3,vE.x)*(smoothstep(.22+1.35*aft,.10+.45*aft,hd+(f1.z-.5)*.9*aft)*smoothstep(1.35,.55,vE.y)*go*(.30+1.05*str)+smoothstep(.10,0.,hd)*.34*uHP.w);
   float ch=T.z*1.12,caps=min(n0.w*.75+n1.w*1.05,.92)*smoothstep(.28,.58,f1.z*.5+gust*.35)*(.45+.55*uRain)*(1.-uEye.w*smoothstep(13.,6.,distance(q,uEye.xy))),cw=max(shore,max(skirt,lap*(.52+.16*surge)))+T.z*.35,cv=clamp(max(cw,max(ch,caps*.8)),0.,1.25),fo=clamp(smoothstep(1.-cw,1.42-cw,pat*.88+.03),0.,1.)*step(.02,cw);fo*=.55+.45*smoothstep(.15,.6,f3.y*.6+f2.x*.6);
   // where something heavy broke the surface: boiling white in the middle, torn to lace at the edge
   float lace=smoothstep(.35,.65,f1.x*.30+f2.x*.42+f3.x*.28),d2=smoothstep(.38,.62,f2.x),d3=smoothstep(.40,.60,f3.x);fo=max(fo,max(smoothstep(1.-ch,1.30-ch,lace)*step(.04,ch)*(.72+.28*d3),smoothstep(1.-caps,1.62-caps,lace*.8+d3*.2)*step(.04,caps)*(.35+.50*d3)));
   vec3 fN=normalize(N+vec3(f2.z-.5,.3,f3.x-.5)*.7),fc=mix(vec3(.74,.78,.77),vec3(.78,.72,.61),uSilt)*(.30+.48*d3+.36*d2)*(hazeC(-V)*.42*pow(1.-abs(V.y),2.)*(1.-.6*beside)+uSunC*.3183*clamp(dot(fN,L)*.75+.28,0.,1.)*sh+ambient(fN)*1.05*(1.-.5*beside)+lp*.2*clamp(dot(fN,K)*.7+.3,0.,1.));c=mix(c,fc,fo*.93);c+=mix(vec3(.02,.12,.11),vec3(.09,.075,.035),uSilt)*irr*.12*smoothstep(.05,.7,cv)*(1.-fo);
   c+=vec3(1.,.88,.68)*beam(vP)*(.02+.25*fo+.10*F);gl_FragColor=safe(haze(c,vP),mix(1.,.12,keep));}` };

export const SPRAY = { // camera-facing flecks and puffs
  vs: `${COMMON}attribute vec4 ip,iv;varying vec2 vU;varying float vA,vK,vS;varying vec3 vC;uniform vec3 uFwd;uniform float uRun;void main(){vU=position.xy;vA=abs(iv.w);vK=iv.w<0.?1.:0.;vS=fract(ip.x*7.3+ip.z*3.1);vec3 p=ip.xyz,V=normalize(p-uCam);vec3 rv=(iv.xyz-uFwd*uRun*.7)*(vK>.5?.004:.014);vec3 ax=rv-V*dot(rv,V);float l=length(ax);ax=l>1e-4?ax/l:vec3(0.,1.,0.);vec3 bx=normalize(cross(ax,V));float r=distance(p,uCam),s=min(ip.w,r*.16);vec3 w=p+ax*position.y*(s+l*.5)+bx*position.x*s;
   vec3 K,q=lampL(p,K);float mu=max(dot(V,uSun),0.);vC=(uSunC*.3183*(.32+1.2*pow(mu,5.))*shadowAt(p)+skyL(vec3(0.,1.,0.),7.6)*.85+hazeC(V)*.20+min(q*.05,vec3(.040,.037,.031)))*mix(.50,1.12,fract(ip.x*3.1+ip.w*17.));vC=haze(vC,p);vA*=smoothstep(.5,1.6,r);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fs: `precision highp float;uniform sampler2D tNoise;varying vec2 vU;varying float vA,vK,vS;varying vec3 vC;void main(){float r=length(vU);if(r>1.)discard;vec4 n=texture2D(tNoise,vU*.17+vS*7.),k=texture2D(tNoise,vU*vec2(1.,.62)*mix(1.2,1.9,vS)+vS*13.);float e=smoothstep(1.,.1,r+(n.x-.5)*1.4),drops=smoothstep(.26,.06,k.z)*smoothstep(.4,.62,k.x+.25*e)*e+.22*e*e*n.y,puff=smoothstep(1.,.1,r+(n.x-.5)*1.1)*smoothstep(.40,.66,n.x*.45+k.y*.55+.10*(1.-r))*(.45+.55*smoothstep(.55,.15,k.z));float a=mix(drops,puff,vK)*vA;gl_FragColor=vec4(vC*a*(1.-.34*vK*smoothstep(.5,-.7,vU.y+(n.y-.5))),a);}` };
// the two sheets of water a planing hull throws out. Every row of the net leaves the edge of the hull at its own spot and
// flies its own arc, and the pattern on it runs outward at the speed of the water
export const SHEET = { vs: `${COMMON}uniform vec4 uHP;uniform vec3 uHX,uHU,uHF;uniform vec2 uWash;uniform float uRun;varying vec3 vP,vS;varying float vA;void main(){float s=position.x,k=position.y,g=position.z,A=g>0.?uWash.x:uWash.y,T=k*.44,R=.55+.62*A;vec4 n=texture2D(tNoise,vec2(s*.21+g*.31,uT*.83)),m=texture2D(tNoise,vec2(s*.57+g*.17,uT*1.9+.4));
   vec3 o=vec3(g*mix(.17,.585,pow(s,.55)),mix(.36,.15,pow(s,.5)),mix(1.55,-.60,s)),v=vec3(g*(2.4+5.2*n.x+2.6*(m.y-.5))*R*mix(1.12,.80,s),(.5+2.9*m.x+1.5*(n.y-.5))*R*mix(1.,.60,s),-uRun*mix(.44,.28,n.y)),p=o+v*T;vP=uHP.xyz+uHX*p.x+uHU*p.y+uHF*p.z;vP.y-=4.9*T*T;vS=vec3(s,k,g);vA=A;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fs: `${FRAG}varying vec3 vP,vS;varying float vA;void main(){float s=vS.x,k=vS.y,f=k-uT*2.27,x=s*1.9+vS.z*.37+.05*k,a=texture2D(tNoise,vec2(x,f*.16)).x-.5,b=texture2D(tNoise,vec2(x*3.3-k*.10,f*.45)).y-.5,c=texture2D(tNoise,vec2(x*9.,f*1.3)).x-.5,d=texture2D(tFoam,vec2(x*3.2,f*1.15)).y;
   // thick and white where it leaves the hull, then strands, then single drops
   float body=.5+a*1.5+b*1.0+c*.8,need=.06+.66*pow(k,.62)-.20*(vA-1.),web=smoothstep(need-.04,need+.30,body),bead=smoothstep(.50,.78,d)*smoothstep(need-.34,need+.02,body),al=clamp(web*.86+bead*.60*smoothstep(0.,.22,k),0.,.95)*smoothstep(1.,.62,k)*smoothstep(0.,.10,s)*smoothstep(1.,.66,s)*smoothstep(0.,.35,vA);
   vec3 V=uCam-vP;float r=length(V);V/=r;al*=smoothstep(.25,.80,r);if(al<.004)discard;float mu=max(dot(-V,uSun),0.);vec3 K,q=lampL(vP,K),l=uSunC*.3183*(.42+2.4*mu*mu*mu*mu)*shadowAt(vP)+skyL(vec3(0.,1.,0.),7.6)*.95+hazeC(-V)*.25+min(q*.06,vec3(.05,.046,.038))+vec3(.030,.028,.022)*uLampK;gl_FragColor=vec4(l*(.40+.85*clamp(body+c*1.4+b*.6,0.,1.3))*al,al);}` };
export const RAIN = { vs: `${COMMON}attribute vec4 ip;uniform vec3 uFwd;uniform float uRun,uRain,uPix;varying vec2 vU;varying float vA;varying vec3 vC;void main(){vU=position.xy;vec3 B=vec3(20.,13.,20.),vr=vec3(-3.,-12.-3.*ip.w,-2.),c=uCam+uFwd*8.,p0=ip.xyz*B+vr*uT,p=c+(fract((p0-c)/B)-.5)*B,rel=(vr-uFwd*uRun)*.028,V=normalize(p-uCam);float d=distance(p,uCam);vec3 bx=normalize(cross(rel,V));vec3 K,q=lampL(p,K);vC=hazeC(V)*1.15+min(q*.10,vec3(.55,.48,.36));vA=step(ip.w,uRain)*step(0.,p.y)*.26*smoothstep(1.0,3.0,d)*smoothstep(13.,8.,d);float hw=.0018+d*.0008,mn=d*uPix*.8;vA*=min(1.,hw/mn);vec3 w=p+rel*position.y*.5+bx*position.x*max(hw,mn);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fs: `precision highp float;varying vec2 vU;varying float vA;varying vec3 vC;void main(){float a=vA*(1.-vU.x*vU.x)*(1.-vU.y*vU.y);gl_FragColor=vec4(vC*a,a);}` };

// The ski and its rider. Every part is lit the same way: sun and lightning with fine shadows, the sky all round, its
// reflection in lacquer and wet rubber, the glow of the sonar, and the drops of water that sit on everything.
const GEAR = `${FRAG}uniform sampler2D tDrop;uniform mat4 uBody;uniform float uWetK,uUse;uniform vec3 uScrAt;varying vec3 vP,vL;varying float vA;
  vec3 back(vec3 v){return transpose(mat3(uBody))*v;}
  // drops come and go: each has its own moment, and more of them stay when it rains
  vec4 beads(vec2 u,float k){vec4 a=texture2D(tDrop,u),b=texture2D(tDrop,u.yx*1.31+.37);float x=step(fract(a.w*3.7+uT*.031),k)*a.z,y=step(fract(b.w*5.3+uT*.023),k)*b.z;return x>y?vec4(a.xy*2.-1.,x,1.):vec4((b.yx*2.-1.),y,step(.001,y));}
  vec3 mirror(vec3 R,float l){vec3 w=skyL(vec3(0.,1.,0.),7.6)*vec3(.15,.17,.12);return mix(w,skyL(normalize(vec3(R.x,max(R.y,.004),R.z)),l),smoothstep(-.10,.06,R.y));}
  vec3 gear(vec3 n,vec3 V,vec3 alb,float ro,float f0,float coat,float ao,vec3 nc,vec4 w){vec3 L=uSun;float sh=nearShadow(vP+n*.0045),nl=max(dot(n,L),0.),nv=max(dot(n,V),.04),so=clamp(pow(nv+ao,exp2(-9.*ro-1.))-1.+ao,0.,1.);
   vec3 H=normalize(L+V),F=vec3(f0+(max(1.-ro,f0)-f0)*pow(1.-nv,5.)),R=reflect(-V,n),day=ambient(n)*ao;
   vec3 c=alb*(1.-f0)*(uSunC*nl*sh*.3183+day*1.7)+uSunC*nl*sh*ggx(ro,max(dot(n,H),0.),nl,nv,40.)*F+mirror(R,ro*7.5)*F*so;
   if(coat>0.){float a=max(dot(nc,V),.04),fc=(.04+.96*pow(1.-a,5.))*coat,l=max(dot(nc,L),0.);c=c*(1.-fc)+mirror(reflect(-V,nc),.7)*fc*so+uSunC*l*sh*ggx(.16,max(dot(nc,H),0.),l,a,60.)*fc;}
   // water on top: a drop mirrors the sky above and gathers light at its lower edge
   if(w.z>.01){vec3 q=normalize(mix(n,nc,coat)+(vec3(w.x,0.,w.y)*mat3(1.)*.9));float a=max(dot(q,V),.05),l=max(dot(q,L),0.),k=smoothstep(0.,.35,w.z);vec3 d=c*.80+mirror(reflect(-V,q),1.2)*(.02+.9*pow(1.-a,5.))*so+uSunC*sh*ggx(.14,max(dot(q,H),0.),l,a,90.)*.035+day*.05*smoothstep(.2,-.6,dot(normalize(w.xy+1e-4),normalize(vec2(L.x,L.z))))*(1.-w.z);c=mix(c,d,k);}
   // the sonar lights the hands, the bars and the inside of its own shade
   vec3 ln=back(n),d=uScrAt-vL;float r2=dot(d,d)+.006;d/=sqrt(r2);float g=max(dot(ln,d)*.85+.15,0.)*max(dot(-d,vec3(0.,.55,-.835)),0.);c+=(alb*.9+.035)*vec3(.16,.86,.76)*uUse*g*.021/r2*(.35+.65*ao);
   vec3 K,q=lureL(vP,K);c+=(alb+.02)*q*max(dot(n,K),0.)*.6*ao+vec3(1.,.88,.68)*alb*beam(vP);c+=(alb+.012)*vec3(.062,.066,.034)*uLampK*max(.25+.75*dot(n,uLampD),0.)*ao;return c;}`;
const REACH = '2.2';
export const DECK = { vs: `attribute vec3 pos;attribute float ao;uniform mat4 uBody;varying vec3 vP,vL;varying float vA;void main(){vL=pos*${REACH};vA=ao;vec4 w=uBody*vec4(vL,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fs: `${GEAR}uniform sampler2D tSkiC,tSkiN,tSkiM;uniform float uRun;void main(){vec2 u=(vL.xz+vec2(.64,.25))/vec2(1.28,2.05);vec3 a=texture2D(tSkiC,u).rgb,t=texture2D(tSkiN,u).rgb,m=texture2D(tSkiM,u).rgb,V=normalize(uCam-vP);vec2 s=t.xy*2.-1.;vec3 l=vec3(s.x,sqrt(max(1.-dot(s,s),.0009)),s.y),n=normalize(mat3(uBody)*l);float id=floor(m.g*8.+.5),paint=1.-step(.5,id),ao=vA*t.b,wet=uWetK;
   vec4 g=texture2D(tNoise,vL.xz*3.1),f=texture2D(tNoise,vL.xz*vec2(17.,21.));
   // a thin film runs back over the hood in streaks
   float x1=texture2D(tNoise,vec2(vL.x*5.5,vL.z*.55+uT*.55)).y,x2=texture2D(tNoise,vec2(vL.x*5.5+.012,vL.z*.55+uT*.55)).y,film=smoothstep(.46,.66,x1)*wet*paint*smoothstep(4.,20.,uRun);
   vec3 nc=normalize(n+mat3(uBody)*vec3((x1-x2)*1.6*film+(f.x-.5)*.010,0.,(f.y-.5)*.010));vec4 w=beads(vL.xz*vec2(5.2,5.2),wet*mix(.42,.72,paint)*(1.-.6*film));w.xyz*=smoothstep(.15,.5,l.y);w=vec4((mat3(uBody)*vec3(w.x,0.,w.y)).xz,w.zw);
   vec3 alb=a*a*(1.-.25*m.b);float ro=clamp(m.r+(g.x-.5)*.12-.16*wet*(1.-paint),.12,1.);alb*=mix(1.,.72,wet*(1.-paint));
   gl_FragColor=safe(gear(n,V,alb,ro,.04,paint*(1.-.35*m.b),ao,nc,w),0.);}` };
export const BARS = { vs: `attribute vec3 pos,nor;attribute float ao;attribute vec2 kind,tuv;uniform mat4 uBody;uniform float uSteer;uniform vec3 uHinge,uAxis,uPiv[2],uPin[2];uniform vec2 uPull;varying vec3 vP,vL,vN;varying float vA;varying vec2 vU;flat varying int vK;
  vec3 spin(vec3 q,vec3 a,float t){float c=cos(t),s=sin(t);return q*c+cross(a,q)*s+a*dot(a,q)*(1.-c);}
  void main(){vec3 p=pos*${REACH},n=nor;int g=int(kind.y+.5);if(g>1){int i=g-2;float t=(i==0?1.:-1.)*uPull[1-i]*.20;p=uPiv[i]+spin(p-uPiv[i],uPin[i],t);n=spin(n,uPin[i],t);}if(g>0){p=uHinge+spin(p-uHinge,uAxis,uSteer);n=spin(n,uAxis,uSteer);}vL=p;vA=ao;vU=tuv;vK=int(kind.x+.5);vec4 w=uBody*vec4(p,1.);vP=w.xyz;vN=mat3(uBody)*n;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fs: `${GEAR}uniform sampler2D tSonar,tLabel;varying vec3 vN;varying vec2 vU;flat varying int vK;void main(){vec3 V=normalize(uCam-vP),n=normalize(vN);if(dot(n,V)<0.)n=normalize(n-V*dot(n,V)*1.02);vec3 l=vL,b=abs(back(n)),alb=vec3(.017,.018,.019);float ro=.5,f0=.04,coat=0.;
   vec2 u=b.x>b.y&&b.x>b.z?l.zy:b.y>b.z?l.xz:l.xy;vec4 g=texture2D(tNoise,u*4.3),f=texture2D(tNoise,u*23.);vec3 st=texture2D(tStone,u*9.).xyz;vec3 e=vec3(st.xy-.5,0.);if(dot(b,vec3(0.,1.,0.))>.6)e=e.xzy;
   if(vK==0){ro=.50+.10*(g.x-.5);n=normalize(n+e*.16);alb*=.85+.3*st.z;}else if(vK==1){alb=vec3(.0125,.0125,.013)*(.8+.4*st.z);ro=.70;n=normalize(n+e*.22);}else if(vK==2){alb=vec3(.05);f0=.52;ro=.30+.16*(g.y-.3)+.10*f.x*f.x;}else if(vK==3){alb=vec3(.007);ro=.13+.10*g.x;}
   else if(vK==4){alb=vec3(.52,.030,.018);ro=.42;}else if(vK==5||vK==9){if(vK==9&&texture2D(tLabel,vU).a<.5)discard;alb=vec3(.55,.55,.52);ro=.45;}else if(vK==6){alb=vec3(.019,.020,.022)*(.8+.4*st.z);ro=.58;n=normalize(n+e*.34);}else if(vK==8){alb=vec3(.25);ro=.06;}
   vec4 w=beads(u*6.5+float(vK)*.31,uWetK*(vK==7?.40:.55));w.xyz*=.9;w.xy*=.8;alb*=mix(1.,.75,uWetK*step(ro,.99)*(f0>.3?0.:1.));ro=mix(ro,ro*.72,uWetK);
   if(vK==7){vec3 k=texture2D(tSonar,vU+w.xy*w.z*.03).rgb;vec3 c=gear(n,V,vec3(.004,.008,.008),.08,.04,0.,vA,n,w)*.8;gl_FragColor=safe(c+k*k*uUse*1.25,0.);return;}
   vec3 c=gear(n,V,alb,clamp(ro,.05,1.),f0,coat,vA,n,w);if(vK==8)c+=vec3(9.,7.6,5.4)*uLampK;gl_FragColor=safe(c,0.);}` };
export const ARM = { vs: `attribute vec3 pos,nor,pull;attribute float ao,way;attribute vec2 tuv;uniform mat4 uBody;uniform vec4 uBone[24];uniform vec2 uPull;uniform float uDeep;varying vec3 vP,vL,vR0,vR1,vR2;varying float vA,vW;varying vec2 vU;
  void main(){int s=gl_InstanceID;float m=s==0?1.:-1.;vec3 p=pos*${REACH}+pull*uDeep*uPull[s];p.x*=m;float w=way*3.;int i=int(min(floor(w),2.)),b=(s*4+i)*3;float f=w-float(i);vec4 A=mix(uBone[b],uBone[b+3],f),B=mix(uBone[b+1],uBone[b+4],f),C=mix(uBone[b+2],uBone[b+5],f),h=vec4(p,1.);
   p=vec3(dot(A,h),dot(B,h),dot(C,h));vL=p;vA=ao;vU=tuv;vW=w;mat3 R=mat3(uBody)*transpose(mat3(A.xyz,B.xyz,C.xyz));vR0=R[0]*m;vR1=R[1];vR2=R[2];vec4 q=uBody*vec4(p,1.);vP=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
  fs: `${GEAR}uniform sampler2D tArmC,tArmN,tArmM;varying vec3 vR0,vR1,vR2;varying float vW;varying vec2 vU;void main(){vec3 a=texture2D(tArmC,vU).rgb,t=texture2D(tArmN,vU).rgb*2.-1.,m=texture2D(tArmM,vU).rgb,V=normalize(uCam-vP),n=normalize(vR0*t.x+vR1*t.y+vR2*t.z);if(dot(n,V)<0.)n=normalize(n-V*dot(n,V)*1.02);float cloth=step(.5,vU.x)*step(.25,vU.y);
   vec2 u=vU*vec2(4.2,2.8)*vec2(1.,1.12);vec4 g=texture2D(tNoise,u*.8),w=beads(u*mix(1.5,1.,cloth),uWetK*mix(.34,.55,cloth));w.xy*=.7;w.z*=.9;vec3 q=vR0*w.x+vR2*w.y;w.xy=q.xz;float soak=uWetK*mix(1.,.55,cloth);
   vec3 alb=a*a*mix(1.,.68,soak);float ro=clamp(m.r-.17*soak+(g.x-.5)*.10,.14,1.),ao=min(vA*1.15,1.)*(1.-.72*m.g);gl_FragColor=safe(gear(n,V,alb,ro,.04,0.,ao,n,w),0.);}` };

// ---------------------------------------------------------------- picture finishing
export const DOWN = `precision highp float;varying vec2 vU;uniform sampler2D a0;uniform vec2 uPx;void main(){vec4 c=texture2D(a0,vU)*4.;for(int i=0;i<4;i++)c+=texture2D(a0,vU+uPx*vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.));gl_FragColor=clamp(c/8.,vec4(0.),vec4(30.));}`;
export const UP = `precision highp float;varying vec2 vU;uniform sampler2D a0,a1;uniform vec2 uPx;void main(){vec4 c=vec4(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)c+=texture2D(a0,vU+uPx*vec2(x,y))*float((2-abs(x))*(2-abs(y)));gl_FragColor=texture2D(a1,vU)*.55+c/16.*.75;}`;
export const FINAL = `precision highp float;varying vec2 vU;uniform sampler2D a0,a1,tNoise,tFoam,tD;uniform vec2 uRes,uNF;uniform float uT,uSheet,uUnder,uNight,uFear,uExpo,uDrops,uFade,uCine;uniform vec3 uFw;uniform vec3 uUpv;uniform float uTan;uniform mat4 uVP,uIV;uniform vec3 uVel;
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
float h1(vec2 p){uvec2 q=uvec2(ivec2(floor(p)))*uvec2(1597334673u,3812015801u);uint n=(q.x^q.y)*1597334673u;n^=n>>15;return float(n*2798796415u)/4294967295.;}
void main(){float asp=uRes.x/uRes.y;vec2 u=vU;float soft=0.;vec2 p=vec2(vU.x*asp,vU.y);
 if(uSheet>.01){vec2 a=texture2D(tNoise,vec2(p.x*.6,p.y*.17+uT*.5)).xy,b=texture2D(tNoise,vec2(p.x*1.5+a.x*.2,p.y*.35+uT*.9)).xy;vec2 g=a+b-1.;u+=g*vec2(.10,.06)*uSheet*uSheet;soft=uSheet*(.3+abs(g.x)*2.);}
 for(int k=0;k<3;k++){float s=float(k)*4.+5.;vec2 q=p*s,i=floor(q);float r=h1(i+float(k)*17.),bt=uT*.25+r*9.,li=fract(bt),id=h1(i+floor(bt)+3.);if(id>uDrops*(.35-.08*float(k)))continue;vec2 c=vec2(.3+.4*h1(i+floor(bt)),.65-.35*li*li),d=fract(q)-c;d.y*=.85;float R=(.07+.13*id/max(uDrops*.35,.01))*(1.-li*.4),o=length(d);if(o<R){float w=sqrt(1.-o*o/(R*R));u-=d/s*(.9*(1.-w)+.18)*vec2(1./asp,1.)*smoothstep(1.,.8,li);soft=max(soft,.12);}}
 if(uUnder>.01){u+=(texture2D(tNoise,vU*.35+vec2(uT*.2,-uT*.13)).xy-.5)*.03*uUnder;soft=max(soft,.35*uUnder);}
 u=clamp(u,.001,.999);vec3 c=texture2D(a0,u).rgb;
 // what rushes past close to you smears, as it does on film. The ski moves with you, so it stays sharp.
 float zz=texture2D(tD,u).r,aa=texture2D(a0,u).a;if(aa>.06&&dot(uVel,uVel)>1e-4){vec4 w=uIV*vec4(u*2.-1.,zz*2.-1.,1.);vec3 wp=w.xyz/w.w;vec4 q=uVP*vec4(wp+uVel,1.);vec2 mv=q.xy/q.w*.5+.5-u;mv=q.w<.05?vec2(0.):mv*clamp(aa*1.25-.15,.12,1.);float l=length(mv);mv*=min(1.,.030/max(l,1e-5));if(l>uRes.y*0.+.0008){float j=h1(gl_FragCoord.xy)-.5,wt=1.;for(int i=0;i<9;i++){vec2 x=clamp(u+mv*((float(i)+j)/8.-.5),.001,.999);vec4 y=texture2D(a0,x);float ok=step(.06,y.a);c+=min(y.rgb,vec3(12.))*ok;wt+=ok;}c/=wt;}}
 vec3 bl=texture2D(a1,u).rgb;c=mix(c,bl,clamp(.060+soft*.45,0.,.85));
 if(uUnder>.01){float z=texture2D(tD,u).r,dz=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));vec4 w=uIV*vec4(u*2.-1.,z*2.-1.,1.);float down=max(-w.y/w.w,0.);c*=exp(-down*.15);vec2 n=(u*2.-1.)*vec2(uTan*asp,uTan);vec3 rd=normalize(uFw+normalize(cross(uFw,uUpv))*n.x+uUpv*n.y);float fog=1.-exp(-min(dz,200.)*.088-max(min(down,200.)-3.5,0.)*.34),lift=pow(clamp(rd.y*.55+.5,0.,1.),2.6);float sh=texture2D(tNoise,vec2(atan(rd.x,rd.z)*.9,uT*.03)).x;vec3 deep=mix(vec3(.0004,.0014,.0014),mix(vec3(.105,.078,.026),vec3(.022,.095,.088),clamp(uNight*1.3,0.,1.))*(.5+.9*sh),lift)*mix(1.,.30,uNight);float bu=texture2D(tFoam,vU*vec2(asp,1.)*.8-vec2(0.,uT*.3)).y;c=mix(c,mix(c*mix(vec3(.55,.42,.16),vec3(.14,.45,.42),clamp(uNight*1.3,0.,1.)),deep,fog)+vec3(.05,.10,.10)*smoothstep(.84,.98,bu)*.35*lift,uUnder);}
 float v=length((vU-.5)*vec2(1.,.82));c*=1.-(.26+.26*uFear)*smoothstep(.28-.08*uFear,.84,v);c*=uExpo;float y=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(y),c,1.02-.22*uFear);c*=mix(vec3(1.),vec3(.86,.97,1.03),max(uNight,uFear*.6));c=pow(film(c*.85),vec3(1./2.2));c*=1.-uFade;c+=(h1(gl_FragCoord.xy+floor(fract(uT)*97.)*vec2(113.,57.))-.5)*.016;gl_FragColor=vec4(c,1.);}`;
