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
  // sea-worn limestone: billows inside billows, solution pits, a few tight cracks
  lime: [1024, `${HEAD}${NOISE}vec2 lm(vec2 u){vec2 w=u+vec2(fb(u,3,201,5),fb(u,3,211,5))*.10;float a=fb(w,4,221,8),b=1.-abs(fb(w+.17,5,231,5))*2.6,c=1.-abs(fb(w+.53,13,241,4))*2.4;vec3 p=cells(w+vec2(fb(w,17,251,3),fb(w,17,261,3))*.02,19,71),q=cells(w,47,72);float pit=smoothstep(.42,.05,p.x)*step(.62,p.z)+.55*smoothstep(.40,.05,q.x)*step(.55,q.z);float crack=pow(clamp(b,0.,1.),9.)*.34+pow(clamp(c,0.,1.),8.)*.16;return vec2(clamp(.56+a*.62-crack-pit*.24*smoothstep(-.1,.3,fb(u,4,271,3)+.1)+fb(w,64,281,3)*.10,0.,1.),fb(u,5,291,6)*.8+.5);}void main(){${normalOf('lm', '.050')}}`],
  stone: [1024, `${HEAD}${NOISE}vec2 rk(vec2 u){vec2 w=u+vec2(fb(u,4,61,4),fb(u,4,71,4))*.05;vec3 a=cells(w,7,31),b=cells(w,19,32),c=cells(w,52,33);float f=fb(w,5,41,7),crack=smoothstep(.06,0.,a.y-a.x)*.22+smoothstep(.07,0.,b.y-b.x)*.10;return vec2(clamp(.5+f*.55+(a.z-.5)*.22+(b.z-.5)*.13+(c.z-.5)*.06-crack,0.,1.),fb(u,9,51,5)*.8+.5);}void main(){${normalOf('rk', '.045')}}`],
  // reptile hide: uneven many-sided scales, some broken into beads
  scale: [1024, `${HEAD}${NOISE}vec2 sc(vec2 u){vec2 w=u+vec2(fb(u,5,151,4),fb(u,5,161,4))*.03;vec3 c=cells(w,22,61),k=cells(w,66,62);float e=c.y-c.x,q=k.y-k.x,small=smoothstep(.52,.60,c.z+.35*fb(u,4,171,3)),big=pow(smoothstep(0.,.42,e),.55)*(.80+.25*c.z)-.10*c.x,bead=pow(smoothstep(0.,.5,q),.6)*(.52+.2*k.z);return vec2(clamp(mix(big,bead*smoothstep(0.,.22,e+.1),small)*.78+fb(w,48,181,3)*.10+.05,0.,1.),c.z);}void main(){${normalOf('sc', '.030')}}`],
  // wet bare skin: folds inside folds, pores
  hide: [1024, `${HEAD}${NOISE}vec2 hd(vec2 u){vec2 w=u+vec2(fb(u,4,113,4),fb(u,4,123,4))*.06;float a=1.-abs(fb(w,6,133,3))*3.2,b=1.-abs(fb(w+.31,15,143,3))*3.,d=1.-abs(fb(w+.67,38,153,2))*2.8;vec3 p=cells(w,58,91);float cr=.42*pow(clamp(a,0.,1.),5.)+.30*pow(clamp(b,0.,1.),5.)+.20*pow(clamp(d,0.,1.),4.);return vec2(clamp(.80+.25*fb(u,7,163,4)-cr-.16*smoothstep(.26,.08,p.x)*step(.45,p.z),0.,1.),fb(u,5,173,6)*.8+.5);}void main(){${normalOf('hd', '.030')}}`],
};
// Two skies: a low golden sun, and the last blue light after it. Laid out by angle, horizon at the bottom edge.
export const SKY_BAKE = `${HEAD}uniform float uNightSky;uniform vec3 uSunD;${NOISE}
float n3(vec2 p,int s){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);ivec2 j=ivec2(i);return mix(mix(rnd(ivec3(j,s)).x,rnd(ivec3(j+ivec2(1,0),s)).x,f.x),mix(rnd(ivec3(j+ivec2(0,1),s)).x,rnd(ivec3(j+ivec2(1,1),s)).x,f.x),f.y);}
float cf(vec2 p,int s,int o){float a=.5,r=0.;for(int k=0;k<o;k++){r+=a*(n3(p,s+k)*2.-1.);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.52;}return r;}
// sunlight scattered once by air, haze and ozone
const float RG=6360.,RT=6420.;
vec2 dens(float h){return vec2(exp(-h/8.),exp(-h/1.1));}
float edge(vec3 p,vec3 d,float r){float b=dot(p,d);return -b+sqrt(max(b*b-dot(p,p)+r*r,0.));}
vec3 ext(vec3 o){return exp(-(vec3(5.8e-3,13.5e-3,33.1e-3)*o.x+vec3(9.0e-3)*o.y+vec3(.65e-3,1.88e-3,.085e-3)*o.z));}
vec3 toSun(vec3 p,vec3 s){float t=edge(p,s,RT)/10.;vec3 o=vec3(0.);for(int i=0;i<10;i++){float h=max(length(p+s*(float(i)+.5)*t)-RG,0.);o+=vec3(dens(h),max(0.,1.-abs(h-25.)/15.))*t;}return ext(o);}
vec3 airL(vec3 d,vec3 s){vec3 p=vec3(0.,RG+.02,0.);float T=edge(p,d,RT);vec3 o=vec3(0.),R=vec3(0.),M=vec3(0.),K=vec3(0.);float was=0.;for(int i=0;i<40;i++){float u=(float(i)+1.)/40.,t=T*u*u,dt=t-was,m=was+dt*.5;was=t;vec3 q=p+d*m;float h=max(length(q)-RG,0.);vec2 e=dens(h);o+=vec3(e,max(0.,1.-abs(h-25.)/15.))*dt;vec3 a=ext(o),l=toSun(q,s)*a;R+=l*e.x*dt;M+=l*e.y*dt;K+=a*(e.x*vec3(5.8e-3,13.5e-3,33.1e-3)+e.y*8e-3)*dt*smoothstep(-.12,.25,s.y);}
 float mu=dot(d,s),g=.78;return 24.*(R*vec3(5.8e-3,13.5e-3,33.1e-3)*.0597*(1.+mu*mu)+M*8.0e-3*.1194*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5))+K*vec3(.012,.013,.014));}
void main(){float y=vU.y*vU.y,az=(vU.x-.5)*6.2831853,c=sqrt(max(0.,1.-y*y));vec3 d=vec3(sin(az)*c,y,cos(az)*c);float mu=dot(d,uSunD),fl=max(dot(normalize(vec3(d.x,.02,d.z)),normalize(vec3(uSunD.x,.02,uSunD.z))),0.);vec3 dl=normalize(vec3(d.x,max(d.y,.004),d.z));
 vec2 q=d.xz/(y+.12);vec2 st=mat2(.82,.57,-.57,.82)*q*vec2(.34,1.);vec2 w=vec2(cf(st*.5,10,4),cf(st*.5,20,4));
 // a high thin sheet drawn out by the wind, and a lower broken layer
 float hi=cf(st*1.1+w*.9,30,7),lo=cf(q*.62+w*.8,50,7),lo2=cf(q*.62+w*.8+normalize(uSunD.xz)*.22,50,6);
 vec3 L;if(uNightSky<.5){vec3 air=airL(dl,uSunD),sun=toSun(vec3(0.,RG+4.,0.),uSunD);
  float thin=smoothstep(-.10,.55,hi)*.62*smoothstep(.0,.16,y),ck=smoothstep(.12,.46,lo+.10)*smoothstep(.02,.12,y)*.86;
  float ph=.30+1.5*pow(max(mu,0.),6.)+4.*pow(max(mu,0.),60.);vec3 am=airL(vec3(0.,1.,0.),uSunD);
  L=mix(air,sun*vec3(1.,.93,.88)*.62*ph+am*1.4+air*.45,thin);float lit=clamp(.55+(lo-lo2)*2.6,.12,1.);L=mix(L,sun*1.0*ph*lit*vec3(1.,.90,.84)+am*(1.4+.6*lo)+air*.30,ck);
 }else{ // the sun has gone: ember on the skyline, cold blue above, a moon behind torn cloud
  vec3 a=mix(vec3(.070,.095,.125),vec3(.016,.034,.066),smoothstep(0.,.5,y));a+=vec3(.42,.17,.055)*exp(-y*11.)*(.10+.9*pow(fl,3.))+vec3(.10,.045,.050)*exp(-y*4.)*(.2+.8*fl);
  float glow=pow(max(mu,0.),26.)*.55+pow(max(mu,0.),5.)*.12,deck=smoothstep(-.16,.30,lo+hi*.4)*smoothstep(.0,.14,y);vec3 cl=mix(vec3(.026,.036,.050),vec3(.060,.076,.094),clamp(.5+(lo-lo2)*2.+hi*.4,0.,1.))+vec3(.30,.115,.040)*exp(-y*7.)*pow(fl,3.)*clamp(.5+(lo2-lo)*2.5,0.,1.)+vec3(.15,.19,.22)*glow*clamp(.7+(lo-lo2)*2.,0.,1.);
  L=mix(a+vec3(.20,.25,.28)*glow,cl,deck*.90);}
 gl_FragColor=vec4(max(L,vec3(0.)),1.);}`;
export const QUAD_VS = `varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}`;

// ---------------------------------------------------------------- shared by everything drawn in the scene
export const COMMON = `
uniform vec2 uSea;            // time of the waves, how high they run
uniform float uT,uNight,uFear,uFog,uShOn,uMir,uLampK,uLureK,uHouseK;
uniform vec3 uCam,uSun,uSunC,uLampP,uLampD,uLure,uHouseP,uHouseD;
uniform mat4 uShM;uniform float uDisc;
uniform sampler2D tNoise,tFoam,tLime,tStone,tScale,tHide,tSkyA,tSkyB,tShadow;
vec2 skyUV(vec3 d){return vec2(atan(d.x,d.z)/6.2831853+.5,sqrt(clamp(d.y,0.,1.)));}
vec3 skyL(vec3 d,float l){vec2 u=skyUV(d);return textureLod(tSkyA,u,l).rgb*pow(1.-uNight,2.4)+textureLod(tSkyB,u,l).rgb*uNight;}
float shadowAt(vec3 p){if(uShOn<.5)return 1.;vec4 q=uShM*vec4(p,1.);vec3 s=q.xyz/q.w*.5+.5;if(any(lessThan(s,vec3(.002)))||any(greaterThan(s,vec3(.998))))return 1.;float r=0.;vec2 e=vec2(1.1/2048.);for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*e*vec2(1.,.6)+e*.4;r+=step(s.z-.0016,texture2D(tShadow,s.xy+o).r);}return r*.25;}
vec3 ambient(vec3 n){vec3 up=skyL(normalize(vec3(n.x,max(n.y,0.)+.3,n.z)),7.);return mix(vec3(.020,.034,.038)*(1.-.75*uNight)+up*.12,up,clamp(n.y*.5+.6,0.,1.));}
vec3 hazeC(vec3 d){return skyL(normalize(vec3(d.x,.03+max(d.y,0.)*.6,d.z)),5.);}
// the ski's headlamp, the maw's lure and the lighthouse all light the air and whatever they touch
vec3 lampL(vec3 p,out vec3 L){vec3 d=uLampP-p;float r=length(d);L=d/max(r,.01);float c=dot(-L,uLampD);return vec3(1.,.90,.72)*uLampK*(smoothstep(.86,.985,c)*1.+smoothstep(.60,.95,c)*.18)*26./(3.+r*r*.075)*exp(-r*uFog*1.5);}
vec3 lureL(vec3 p,out vec3 L){vec3 d=uLure-p;float r=length(d);L=d/max(r,.01);return vec3(.10,.95,.80)*uLureK*7./(1.+r*r*.55);}
float beam(vec3 p){vec3 d=p-uHouseP;float t=max(dot(d,uHouseD),0.);float w=1.5+t*.030;float q=length(d-uHouseD*t);return uHouseK*exp(-q*q/(w*w))*step(.01,t);}
vec3 haze(vec3 c,vec3 p){vec3 v=p-uCam;float r=length(v);float k=1.-exp(-pow(r*uFog,1.25));vec3 h=hazeC(v/max(r,.01))*.92;h+=vec3(1.,.88,.68)*beam(p)*.35;return mix(c,h,k);}
// one bad pixel would bloom across the whole picture, so nothing leaves the scene below zero or absurdly bright
vec4 safe(vec3 c,float a){return vec4(any(isnan(c))||any(isinf(c))?vec3(0.):clamp(c,0.,300.),a);}
float ggx(float ro,float nh,float nl,float nv,float top){float a=max(ro*ro*ro*ro,.0003),d=nh*nh*(a-1.)+1.;return min(a/(3.1416*d*d),top)*.25/max(nl+nv-nl*nv,.1);}
`;
const FRAG = `precision highp float;precision highp int;${COMMON}`;
export const SKY = { vs: `varying vec3 vD;uniform mat4 uInv;void main(){vec4 a=uInv*vec4(position.xy,1.,1.);vD=a.xyz/a.w;gl_Position=vec4(position.xy,1.,1.);}`,
  fs: `${FRAG}varying vec3 vD;void main(){vec3 d=normalize(vD-uCam);vec3 c=skyL(vec3(d.x,max(d.y,0.),d.z),0.);float m=max(dot(d,uSun),0.);float cl=smoothstep(.02,.10,skyL(d,3.).b);
   c+=uDisc*mix(vec3(60.,42.,24.)*smoothstep(.99982,.99990,m)+vec3(2.2,1.3,.6)*pow(m,900.),vec3(.8,.95,1.)*smoothstep(.99984,.99991,m)*2.2+vec3(.10,.13,.15)*pow(m,700.),uNight);
   {float a=atan(d.x,d.z);vec3 hz=hazeC(d);for(int i=0;i<3;i++){float k=float(i),h=(.105-.028*k)*(.10+1.15*texture2D(tNoise,vec2(a*(.16+.07*k)+k*.37+.11,.13+k*.2)).x+.10*texture2D(tNoise,vec2(a*(1.1+.5*k),.7+k*.1)).y);h*=mix(1.,.55,smoothstep(.2,.9,abs(sin(a*.5-.5))));float e=fwidth(d.y)+.0006;c=mix(c,hz*mix(vec3(.72,.76,.84),vec3(.36,.40,.50),k*.5)*(1.-.10*smoothstep(0.,h,d.y)),smoothstep(e,-e,d.y-h+.012)*(.55+.16*k)*(1.-.5*uFear));}}
   c=mix(c,hazeC(d),exp(-max(d.y,0.)*(70.-1500.*min(uFog,.03)))*clamp(uFog*90.,0.,1.));
   if(uHouseK>.01){vec3 w=uCam-uHouseP;float k=dot(d,uHouseD),den=max(1.-k*k,.0004),a=dot(d,w),e=dot(uHouseD,w),s=(k*e-a)/den,t=(e-k*a)/den;if(s<0.){s=0.;t=e;}t=max(t,0.);float wd=1.5+t*.030,q=length(w+d*s-uHouseD*t);c+=vec3(1.,.88,.68)*uHouseK*exp(-q*q/(wd*wd))*min(wd/sqrt(den),40.)*.030*exp(-t*.007)*smoothstep(0.,3.,t);}
   gl_FragColor=vec4(c,1.);}` };

export const SOLID = { vs: `attribute float mat,ao;varying vec3 vP,vN,vL;varying float vM,vA;uniform float uMir;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vL=position;vN=mat3(modelMatrix)*normal;vM=mat;vA=ao;gl_Position=projectionMatrix*viewMatrix*vec4(w.x,w.y*uMir,w.z,1.);}`,
  fs: `${FRAG}varying vec3 vP,vN,vL;varying float vM,vA;uniform float uGlow,uClip;
  vec4 lime(vec3 p,vec3 w,float s,inout vec3 b,float k){vec4 x=texture2D(tLime,p.zy*s),y=texture2D(tLime,p.xz*s+.3),z=texture2D(tLime,p.xy*s+.7);vec2 A=x.xy*2.-1.,B=y.xy*2.-1.,C=z.xy*2.-1.;b+=k*(vec3(0.,A.y,A.x)*w.x+vec3(B.x,0.,B.y)*w.y+vec3(C.x,C.y,0.)*w.z);return x*w.x+y*w.y+z*w.z;}
  vec4 tri(sampler2D t,vec3 p,vec3 w,float s){return texture2D(t,p.zy*s)*w.x+texture2D(t,p.xz*s+.3)*w.y+texture2D(t,p.xy*s+.7)*w.z;}
  vec3 bump(vec3 n,vec3 p,vec3 w,float s,float k){vec2 a=texture2D(tStone,p.zy*s).xy*2.-1.,b=texture2D(tStone,p.xz*s+.3).xy*2.-1.,c=texture2D(tStone,p.xy*s+.7).xy*2.-1.;return normalize(n+k*(vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z));}
  void main(){if(uClip>.5&&vP.y<-.35)discard;int m=int(vM+.5);vec3 n0=normalize(vN),V=normalize(uCam-vP);if(dot(n0,V)<0.&&m!=0)n0=-n0;vec3 p=m==9?vL*1.7:vP,w=pow(abs(n0),vec3(4.));w/=w.x+w.y+w.z;float r=length(uCam-vP),ro=.7,spec=1.;vec3 alb,em=vec3(0.),n=n0;
   vec4 g=tri(tNoise,p,w,.07),s1=tri(tStone,p,w,.11),s2=tri(tStone,p,w,.47);float run=texture2D(tNoise,vec2((p.x+p.z)*.23,p.y*.018)).x;
   float hol=1.,leaf=0.;
   if(m==0){vec3 b=vec3(0.);vec4 a1=lime(p,w,.043,b,.9),a2=lime(p+3.7,w,.17,b,1.0),a3=lime(p+9.1,w,.71,b,.85*smoothstep(120.,25.,r)),a4=lime(p,w,2.9,b,.6*smoothstep(22.,5.,r));n=normalize(n0+b);
    float tone=a1.w*.55+a2.w*.45,hh=a1.z*.4+a2.z*.35+a3.z*.25;alb=mix(vec3(.36,.285,.205),vec3(.62,.535,.42),smoothstep(.34,.66,tone));alb=mix(alb,vec3(.55,.33,.165),smoothstep(.52,.70,a2.w*.6+run*.5)*.55);alb=mix(alb,vec3(.70,.65,.56),smoothstep(.60,.74,a1.w*.5+g.x*.5)*.5);
    alb=mix(alb,vec3(.105,.098,.088),smoothstep(.52,.70,run*.75+a1.z*.25+.10*(1.-vA))*.60);alb*=.62+.70*smoothstep(.22,.78,hh);alb*=.80+.4*a3.w;hol=mix(.25,1.,smoothstep(.18,.62,hh))*vA*vA;alb=mix(alb,vec3(.085,.105,.040)*(.6+.8*a3.z),smoothstep(.62,.90,n0.y+.45*(g.y-.5))*smoothstep(5.,9.,p.y)*.8);ro=.86;}
   else if(m==10){leaf=1.;float t=fract(sin(dot(floor(vL*1.3),vec3(12.9,78.2,37.7)))*43758.5);alb=mix(vec3(.030,.048,.016),vec3(.115,.125,.042),t*vA)*(.7+.6*g.y);ro=.6;hol=vA;}
   else if(m==1){float row=p.y*5.;float k=fract(row),id=floor(row);float c=fract((p.x*n0.z-p.z*n0.x+p.z*.3)*2.4+mod(id,2.)*.5);alb=vec3(.070,.078,.088)*(.55+.8*texture2D(tNoise,vec2(floor((p.x+p.z)*2.4)*.37,id*.13)).x)*(.45+.55*smoothstep(0.,.16,k))*(.6+.4*smoothstep(0.,.06,c));n=normalize(n+vec3(0.,.35*(k-.5),0.)+(s2.xyx-.5)*.4);alb=mix(alb,vec3(.075,.090,.040),smoothstep(.55,.75,g.y)*.65);ro=.48;}
   else if(m==2){n=bump(n,p,w,.47,.5);alb=mix(vec3(.29,.27,.235),vec3(.13,.125,.115),smoothstep(.42,.68,run*.6+g.y*.45));float fall=smoothstep(.56,.62,s1.w*.6+g.x*.45);float br=step(.07,fract(p.y*3.4))*step(.05,fract((p.x+p.z)*1.7+floor(p.y*3.4)*.5));alb=mix(alb,vec3(.16,.085,.060)*(.5+.6*s2.z)*(.55+.45*br),fall);ro=.8;}
   else if(m==3){alb=vec3(.026,.025,.024)+vec3(.07,.028,.010)*smoothstep(.5,.7,g.y);ro=.5;}
   else if(m==4){float pl=smoothstep(.02,.0,abs(fract(p.y*.55+g.x*.1)-.5))*.5;n=bump(n,p,w,.23,.4);float ru=smoothstep(.36,.60,run*.55+g.x*.35+s2.w*.15);alb=mix(mix(vec3(.050,.075,.085),vec3(.028,.030,.032),step(.5,g.y)),mix(vec3(.17,.066,.026),vec3(.075,.034,.020),s2.z),ru)*(.6+.6*s2.z);alb*=1.-pl;ro=mix(.45,.78,ru);}
   else if(m==5){em=vec3(1.0,.50,.16)*(1.0+.12*sin(uT*7.3)+.10*sin(uT*3.1+1.))*uGlow;alb=vec3(.02);ro=.2;}
   else if(m==6){alb=mix(vec3(.42,.41,.38),vec3(.18,.13,.09),smoothstep(.46,.66,run*.7+g.x*.3))*(.75+.35*s2.z);ro=.55;}
   else if(m==7){alb=mix(vec3(.24,.032,.022),vec3(.12,.055,.035),smoothstep(.45,.7,run*.6+g.y*.4))*(.75+.35*s2.z);ro=.5;}
   else if(m==8){em=mix(vec3(.02,.014,.010),vec3(4.2,2.5,.95),uGlow);alb=vec3(.10);ro=.12;}
   else{alb=mix(vec3(.60,.32,.025),vec3(.17,.075,.030),smoothstep(.46,.66,g.x*.6+run*.4));alb=mix(alb,vec3(.03,.045,.02),smoothstep(.25,-.05,vL.y));ro=.42;}
   float tide=vP.y+(g.x-.5)*1.6,wet=smoothstep(1.5,.2,tide)*(m==9?.4:1.);alb=mix(alb,m==0?vec3(.034,.031,.020)*(.6+.8*s2.z):vec3(.030,.034,.020),smoothstep(1.1,.1,tide)*(m==9?.2:.88));alb=mix(alb,vec3(.40,.38,.33),m==0?smoothstep(.9,1.5,tide)*smoothstep(3.2,1.6,tide)*.25:0.);alb*=1.-.45*wet;ro=mix(ro,.22,wet*.8);
   vec3 L=uSun,H=normalize(V+L);float nl=max(dot(n,L),0.)*smoothstep(-.1,.1,dot(n0,L)),nv=max(dot(n,V),.04),sh=shadowAt(vP+n0*.12),ao=(m==0||m==10)?hol:(.55+.45*s1.z)*vA,fr=.04+.96*pow(1.-nv,5.)*(1.-.8*ro);
   if(leaf>.5)nl=nl*.6+.35*max(dot(-V,L),0.)+.12;vec3 bounce=m==0?uSunC*vec3(.055,.042,.028)*max(0.,.35-n.y*.4)+uSunC*.030*clamp(dot(n,normalize(vec3(-L.x,.2,-L.z))),0.,1.):vec3(0.);vec3 c=alb*(uSunC*nl*sh*.3183*(m==0?mix(ao,1.,.55):1.)+(ambient(n)*(m==0?1.7:1.25)+bounce)*ao)+uSunC*nl*sh*ggx(ro,max(dot(n,H),0.),nl,nv,12.)*fr;vec3 Rv=reflect(-V,n);c+=skyL(normalize(vec3(Rv.x,max(Rv.y,.02),Rv.z)),3.+4.*ro)*fr*ao*mix(.35,1.,wet);
   vec3 K,q=lampL(vP,K);float kl=max(dot(n,K),0.);c+=q*kl*(alb*.3183+ggx(ro,max(dot(n,normalize(V+K)),0.),kl,nv,10.)*fr);q=lureL(vP,K);c+=alb*q*max(dot(n,K),0.)*.4;
   c+=alb*vec3(1.,.88,.68)*beam(vP)*1.6;gl_FragColor=safe(haze(c,vP)+em*exp(-r*uFog*.55)*(m==8?1.+r*.02:1.),1.);}` };

// ---------------------------------------------------------------- monsters: a straight mesh bent along 32 moving points
const BEND = `attribute vec4 pos4;attribute vec4 nor4;attribute vec4 mask;uniform vec4 uF,uU,uK;uniform vec4 uS[64];uniform float uScale,uMir,uTm;
varying vec3 vP,vN,vL,vLn,vAx,vUp;varying vec3 vMk;flat varying float vMt;varying float vGl;
vec3 bend(){float mt=floor(mask.x*255.+.5),ao=mask.y,jaw=pos4.w;vec3 q=pos4.xyz*uScale,n=nor4.xyz;vL=q;vLn=n;int kind=int(uK.y+.5);
 float j=jaw*uF.w,c=cos(j),s=sin(j);if(jaw>0.){float y=q.y-uK.z,z=q.z-uK.w;q.y=uK.z+y*c-z*s;q.z=uK.w+y*s+z*c;n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c);}
 if(mt==2.)q+=n*sin(uTm*7.+vL.z*1.7+vL.y*2.)*.05*(1.-ao);
 if(kind==0&&q.z<-2.){float ex=max(abs(q.x)-1.5,0.);q.y+=ex*.24*sin(uTm*3.1+q.z*.35);q.z-=ex*.10*cos(uTm*3.1+q.z*.35);}
 float t=clamp(-q.z/uK.x,0.,.9999)*31.;int i=int(t);t-=float(i);vec3 a=uS[max(i-1,0)*2].xyz,b=uS[i*2].xyz,d=uS[(i+1)*2].xyz,e=uS[min(i+2,31)*2].xyz;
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
   else if(m==0&&kind==1){alb=mix(vec3(.085,.060,.054),vec3(.25,.17,.132),smoothstep(.34,.70,g1.x*.45+hd.e*.6));alb=mix(alb,vec3(.34,.25,.205),smoothstep(.55,.05,up+(g2.x-.5)*.3)*.65);alb*=(.55+.55*hd.h)*(.82+.22*hf.h);alb=mix(alb,vec3(.30,.22,.19),scar*.55);bend=hd.d*.8+hf.d*.4*fine;ao*=.55+.45*smoothstep(.25,.80,hd.h);ro=mix(.52,.38,hd.h);film=.9;sss=vec3(.20,.075,.052);}
   else if(m==0){Sk pg=wrap(tScale,l,tw,vec2(2.3));float un=smoothstep(.40,.14,up);alb=mix(vec3(.30,.125,.082),vec3(.125,.038,.034),smoothstep(.42,.64,g1.x*.5+hd.e*.55));alb=mix(alb,vec3(.36,.225,.165),smoothstep(.60,.74,g2.y*.6+g1.y*.45)*.7);alb=mix(alb,vec3(.44,.325,.26),un*.85);float dt=smoothstep(.30,.62,pg.h)*(.5+.8*pg.e);alb*=mix(1.,.55+.62*dt,fine*.9*(1.-.6*un));alb*=.58+.55*hd.h;
    bend=hd.d*.8+hf.d*.45*fine+pg.d*.20*fine;bend.z+=.30*sin(l.z*9.5+g2.x*6.)*smoothstep(.35,.65,g1.y)+.14*sin(l.z*23.+g2.y*7.)*fine;ao*=.55+.45*smoothstep(.2,.75,hd.h);ro=.40;film=.75;sss=vec3(.30,.095,.055);}
   else if(m==2){float ray=.5+.5*cos(l.y*26.+l.x*9.);alb=mix(vec3(.050,.036,.032),vec3(.125,.080,.062),g2.x)*(.55+.6*hd.h);thin=(.30+.7*ray)*(.5+.7*hf.h);if(ao<.30&&ao+(g2.y-.5)*.55<.07)discard;bend=hd.d*.9+hf.d*.5*fine;ro=.42;ao=.55+.45*ao;}
   else if(m==3){float cr=smoothstep(.45,.20,hf.h),tip=smoothstep(.35,.95,ao);alb=mix(vec3(.135,.085,.048),vec3(.50,.42,.29),smoothstep(.03,.55,ao+(g2.x-.5)*.3))*(.72+.35*hd.h)*(1.-.45*cr);if(kind==1){alb=mix(vec3(.17,.125,.085),vec3(.36,.33,.255),smoothstep(.02,.7,ao))*(.75+.3*hd.h);thin=.25+.6*tip;}bend=hf.d*.25;ro=.3;film=.8;ao=(.30+.70*ao)*(.5+.5*smoothstep(.05,.95,dot(n,V)));sss=vec3(.16,.12,.07);}
   else if(m==4){float dp=smoothstep(kind==1?.4:.1,kind==1?2.7:3.,vL.z);if(kind==1)alb=mix(vec3(.12,.052,.05),vec3(.31,.15,.13),g2.x*.7+.3*dp);else{alb=mix(vec3(.23,.085,.080),vec3(.42,.225,.195),g2.x*.6+.4*hd.e);alb=mix(alb,vec3(.085,.050,.055),smoothstep(.55,.70,g1.y+.25*(g2.y-.5))*.65);}alb*=.55+.6*hd.h;ao*=mix(kind==1?.16:.06,1.,dp)*(.55+.45*hd.h);bend=hd.d*1.1+hf.d*.6*fine;ro=.38;film=.95;sss=kind==1?vec3(.12,.03,.03):vec3(.30,.075,.05);if(gul){ao=.03;alb*=.3;}if(lin){ao*=.45;alb*=.6;}}
   else if(m==5){float sd=sign(vL.x);vec3 ey=normalize(kind==1?vec3(.62*sd,.25,.74):vec3(.86*sd,.16,.48));float r=acos(clamp(dot(ln,ey),-1.,1.)),a=dot(ln,normalize(cross(vec3(0.,1.,0.),ey))),y=ln.y-ey.y,fib=.55+.75*texture2D(tNoise,vec2(atan(y,a)*1.3,r*.35)).x;if(kind==0){alb=mix(vec3(.05,.04,.034),mix(vec3(.060,.034,.012),vec3(.34,.205,.060),smoothstep(.60,.22,r))*fib,smoothstep(.66,.56,r));alb*=smoothstep(.075,.125,length(vec2(a,y*.42)));em=alb*.05*(1.-.6*uNight);}else{alb=mix(vec3(.030,.026,.020),vec3(.005,.007,.008),smoothstep(1.05,.80,r));em=vec3(.05,.16,.14)*smoothstep(.5,0.,r)*.08;}ro=.12;film=1.;ao=.35+.65*ao;}
   else if(m==6){float co=pow(max(dot(n,V),0.),1.6),ve=smoothstep(.30,.65,hf.h);alb=vec3(.20,.17,.15);em=mix(vec3(.02,.22,.24),vec3(.36,1.,.88),co)*(.4+.9*co)*(.45+.55*ve)*(.5+4.*vGl)*(.85+.15*sin(uT*2.3))*smoothstep(-.02,.35,ao);ro=.3;film=.9;}
   else if(m==7){alb=mix(vec3(.19,.082,.066),vec3(.50,.385,.315),smoothstep(.25,.85,ao))*(.65+.45*hf.h);bend=hf.d*.5;ro=.36;film=.85;sss=vec3(.28,.12,.08);}
   else if(m==9){alb=vec3(.075,.08,.078);thin=.8;ro=.1;film=1.;ao=1.;}
   else{alb=mix(vec3(.115,.080,.062),vec3(.030,.024,.022),smoothstep(.1,.9,ao))*(.5+.7*hd.h);bend=hd.d*.6;ro=.5;ao=.6+.4*ao;}
   if(uSub>.5){gl_FragColor=vec4(alb*(.35+.65*max(n.y,0.)),1.);return;} // only its colour is wanted when it is under the water
   float run=texture2D(tNoise,vec2((vP.x+vP.z)*.9,vP.y*.22+uT*.9)*.36).x,wet=clamp(film*(.55+.9*smoothstep(.42,.66,run+.25*(hd.h-.5))),0.,1.);vec3 n0=n;n=normalize(n+R*bend.x+U*bend.y+W*bend.z);vec3 nw=normalize(mix(n0,n,.45)+R*(run-.5)*.22);float far=smoothstep(18.,70.,d),nv=max(dot(n,V),.04),nv2=max(dot(nw,V),.04),Fr=.035+.965*pow(1.-nv,5.)*(1.-.75*ro),Fw=.022+.978*pow(1.-nv2,5.);
   vec3 Rw=reflect(-V,nw),env=mix(skyL(vec3(0.,1.,0.),7.)*vec3(.10,.26,.29),skyL(normalize(vec3(Rw.x,max(Rw.y,.004),Rw.z)),2.+2.5*far),smoothstep(-.25,.10,Rw.y)),amb=ambient(n)*1.7+hazeC(-L)*.5*clamp(dot(n,normalize(vec3(-L.x,.45,-L.z))),0.,1.);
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
 float hull=smoothstep(.8,.25,abs(s))*smoothstep(1.9,1.,abs(l))*w;h=mix(h,-.18*k-.04,hull*.5);v*=1.-hull*.5;fm=max(fm,smoothstep(.45,.8,abs(s))*smoothstep(1.35,.85,abs(s))*smoothstep(1.5,.3,abs(l+.2))*w*k*(.35+.7*n));fm=max(fm,smoothstep(.8,.1,abs(s))*smoothstep(1.7,.5,abs(l+2.3))*w*k*(.55+.55*n));v+=smoothstep(.8,.1,abs(s))*smoothstep(1.5,.4,abs(l+2.3))*w*k*(n-.45)*5.;
 for(int i=0;i<6;i++){vec4 m=uMo[i];float g=distance(p,m.xy);if(m.w<0.)h=mix(h,-m.w,smoothstep(m.z*1.5,0.,g)*.06);else if(m.w>0.){float t=smoothstep(m.z*1.3,m.z*.4,g+(n-.5)*m.z*.8)*m.w;fm=max(fm,t*(.45+.7*n));v+=t*(n-.42)*9.;h=mix(h,.8*m.w,t*.10);}}
 gl_FragColor=vec4(clamp(h,-1.,1.),clamp(v,-9.,9.),clamp(fm,0.,1.),1.)*in_;}`;

export const WATER = {
  vs: `${COMMON}${OCEAN_GLSL}uniform sampler2D tTrail;uniform vec2 uTrailAt;varying vec3 vP;varying vec2 vQ;varying float vH;
  void main(){float r=position.x,a=position.y;vec2 q=uCam.xz+vec2(sin(a),cos(a))*r;vec3 d=swell(q,max(r*.024,.02))*smoothstep(1500.,500.,r);vH=d.y;vec2 t=(q-uTrailAt)/SPAN+.5;if(r<60.)d.y+=texture2D(tTrail,t).x*smoothstep(60.,30.,r);vQ=q;vP=vec3(q.x,0.,q.y)+d;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fs: `${FRAG}${OCEAN_GLSL}uniform sampler2D tTrail,tRefl,tSub,tSubD,tShore;uniform vec4 uRk[4];uniform vec2 uTrailAt,uRes,uNF;uniform float uClear,uRain,uUnder;varying vec3 vP;varying vec2 vQ;varying float vH;
  float lin(float z){return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}
  void main(){vec3 to=vP-uCam;float r=length(to);vec3 V=-to/r;vec2 q=vQ;float t=uT;
   float gust=.62+.62*smoothstep(.30,.72,texture2D(tNoise,q*.0047+t*.0035).x*.7+texture2D(tNoise,q*.017-t*.006).y*.3);
   vec4 n0=texture2D(tN0,q/TL.x+HALF),n1=texture2D(tN1,q/TL.y+HALF),n2=texture2D(tN2,q/TL.z+HALF);float k2=gust*(1.+.35*uRain);vec2 s=(n0.xy+n1.xy*mix(.85,1.,gust*.6)+n2.xy*k2)*uSea.y;
   float var=(max(n0.z-dot(n0.xy,n0.xy),0.)+max(n1.z-dot(n1.xy,n1.xy),0.)+max(n2.z-dot(n2.xy,n2.xy),0.)*k2*k2)*uSea.y*uSea.y*.5+.00035;
   vec2 tu=(q-uTrailAt)/SPAN+.5;float in_=step(max(abs(tu.x-.5),abs(tu.y-.5)),.495);vec4 T=texture2D(tTrail,tu)*in_;float e=1./512.;s+=vec2(texture2D(tTrail,tu+vec2(e,0.)).x-texture2D(tTrail,tu-vec2(e,0.)).x,texture2D(tTrail,tu+vec2(0.,e)).x-texture2D(tTrail,tu-vec2(0.,e)).x)*in_/(2.*SPAN*e)*.9;
   if(uRain>.01){vec4 a=texture2D(tNoise,q*.85+floor(t*13.)*.37),b=texture2D(tNoise,q*1.6-floor(t*13.+.5)*.61);s+=(a.xy+b.yx-1.)*.5*uRain*smoothstep(35.,4.,r);var+=.006*uRain;}
   vec3 N=normalize(vec3(-s.x,1.,-s.y));
   if(uUnder>.5){vec3 I=refract(-V,-N,1.333);float win=step(.01,dot(I,I));vec3 up=win*skyL(normalize(vec3(I.x,abs(I.y),I.z)),2.)*.8;gl_FragColor=vec4(up+vec3(.004,.030,.033)*(1.-.6*uNight)+vec3(.4)*T.z*.12,1.);return;}
   // facets that face away from you are hidden behind others: lean the normal back a little where it is seen edge on
   float nv0=dot(N,V);N=normalize(N+V*max(0.,.012+.9*var-nv0)*1.0);float al=clamp(sqrt(2.*var),.018,.55),nv=max(dot(N,V),.015),F=.02+.98*pow(1.-nv,5.*exp(-2.69*al))/(1.+22.7*pow(al,1.5));
   vec3 R=reflect(-V,N);R.y=.5*(R.y+sqrt(R.y*R.y+.004+var*.25));R=normalize(R);vec3 rf=skyL(R,clamp(log2(al*60.+1.),0.,6.));
   vec2 scr=gl_FragCoord.xy/uRes,off=vec2(dot(N.xz,normalize(vec2(-V.z,V.x))),abs(dot(N.xz,normalize(V.xz)))*.7)*clamp(9./r+.08,0.,.45);vec4 pr=textureLod(tRefl,scr+off,clamp(log2(al*16.+1.),0.,3.5));rf=mix(rf,pr.rgb/max(pr.a,.01),clamp(pr.a,0.,1.));
   float sh=shadowAt(vP+vec3(0.,.3,0.));vec3 L=uSun,up=skyL(vec3(0.,1.,0.),7.);float pt=texture2D(tNoise,q*.011).y,near=uClear*smoothstep(48.,9.,r);
   // how close the land is: the sea there is shallower, paler and churned up
   float land=vP.x-texture2D(tShore,vec2((vP.z+100.)/1600.,.5)).r;for(int i=0;i<4;i++)land=min(land,length(vP.xz-uRk[i].xy)-uRk[i].z);land=max(land,0.);
   // light that went into the water and came back out: blue green, strongest through the thin top of a wave with the sun behind it
   vec3 sc=mix(vec3(.0026,.0240,.0385),vec3(.0052,.0445,.0600),clamp(pt*1.2-.1,0.,1.));sc=mix(sc,vec3(.020,.125,.108),exp(-land*.10)*.45);sc*=mix(1.,.55,uFear);sc=mix(sc,vec3(.030,.140,.125),near*.7);
   float thick=clamp(vH*.85+.55,0.,1.7),facing=max(dot(-V.xz,normalize(L.xz)),0.);vec3 irr=uSunC*(.30+.9*max(L.y,0.))*sh+up*2.6;vec3 body=sc*irr*(.55+.45*thick);
   body+=vec3(.010,.135,.125)*uSunC*sh*pow(thick,1.6)*(.10+.55*facing*facing*facing)*pow(clamp(.5-.5*dot(L,N)+.12,0.,1.),1.6)*pow(clamp(1.-abs(V.y)*.7,0.,1.),1.5);body*=1.-F;
   vec3 K,lp=lampL(vP,K);body+=(sc*.5+vec3(.002))*lp*max(K.y,0.)*.35;
   if(uLureK>.01){vec3 rr=refract(-V,normalize(vec3(N.x*.4,1.,N.z*.4)),.75);float dp=max(vP.y-uLure.y,.1);vec2 g=vP.xz+rr.xz/max(-rr.y,.3)*dp-uLure.xz;float g2=dot(g,g);body+=vec3(.03,.55,.48)*uLureK*(exp(-dp*.22)*2.2/(1.+g2*1.1)+exp(-dp*.13)*.28/(1.+g2*.055));}
   // whatever is swimming under you, seen through moving water
   {vec2 ro=N.xz*.055*clamp(6./r,.1,1.);float zs=lin(gl_FragCoord.z);vec2 su=scr+ro;float zd=texture2D(tSubD,su).r;if(zd<1.&&lin(zd)<=zs){su=scr;zd=texture2D(tSubD,su).r;}if(zd<1.){float th=max(lin(zd)-zs,0.)*r/zs;float m=exp(-th*mix(.42,.085,uClear))*smoothstep(-.05,.35,th);vec3 k=texture2D(tSub,su).rgb;body=mix(body,body*.08+k*(up*.35+uSunC*.05*sh+lp*.06)*vec3(.5,.95,.9)*exp(-th*.26),clamp(m*1.15,0.,1.));}}
   vec3 H=normalize(L+V);float nh=max(dot(N,H),0.),nl=max(dot(N,L),0.),a2=max(al*al,.0006),dn=nh*nh*(a2-1.)+1.,k=al*.5,vis=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.+.001),fh=.02+.98*pow(1.-max(dot(L,H),0.),5.);vec3 c=body+rf*F*(1.-.35*near)+uSunC*min(a2/(3.1416*dn*dn)*vis*fh*nl,60.)*sh;
   {vec3 h=normalize(K+V);float kl=max(dot(N,K),0.),x=max(dot(N,h),0.),d=x*x*(a2-1.)+1.;c+=lp*min(a2/(3.1416*d*d),30.)*.012*kl;}{vec3 L2,l2=lureL(vP,L2);c+=l2*.03*max(dot(N,L2),0.);}
   // foam: broken crests, the wash along the rocks, and the wake
   mat2 M=mat2(.8,.6,-.6,.8);vec3 f1=texture2D(tFoam,q*.085+s*.02).rgb,f2=texture2D(tFoam,M*q*.31+t*.006).rgb,f3=texture2D(tFoam,q*.93).rgb;float pat=f1.x*.45+f2.x*.38+f3.x*.17;
   float cap=(n0.w*.55+n1.w*.75)*smoothstep(.35,.62,f1.z*.5+gust*.35)*(1.+.8*uRain),surge=.5+.5*sin(t*.9+vP.z*.11+pt*9.),shore=smoothstep(2.6+3.4*surge,.2,land+(f1.z-.5)*4.)*.95+smoothstep(13.,1.,land+(pt-.5)*14.)*.30;
   float cv=clamp(max(cap,shore)+T.z*1.05,0.,1.25),fo=clamp(smoothstep(1.-cv,1.42-cv,pat*.88+.03),0.,1.)*step(.02,cv);fo*=.55+.45*smoothstep(.15,.6,f3.y*.6+f2.x*.6);
   vec3 fN=normalize(N+vec3(f2.z-.5,.3,f3.x-.5)*.7),fc=vec3(.78,.82,.82)*(.42+.62*f3.x)*(uSunC*.3183*clamp(dot(fN,L)*.75+.28,0.,1.)*sh+ambient(fN)*1.05+lp*.2*clamp(dot(fN,K)*.7+.3,0.,1.));c=mix(c,fc,fo*.93);c+=vec3(.02,.12,.11)*irr*.16*smoothstep(.05,.7,cv)*(1.-fo);
   c+=vec3(1.,.88,.68)*beam(vP)*(.02+.25*fo+.10*F);gl_FragColor=safe(haze(c,vP),1.);}` };

export const SPRAY = { // camera-facing flecks and puffs
  vs: `${COMMON}attribute vec4 ip,iv;varying vec2 vU;varying float vA,vK,vS;varying vec3 vC;uniform vec3 uFwd;uniform float uRun;void main(){vU=position.xy;vA=abs(iv.w);vK=iv.w<0.?1.:0.;vS=fract(ip.x*7.3+ip.z*3.1);vec3 p=ip.xyz,V=normalize(p-uCam);vec3 rv=(iv.xyz-uFwd*uRun*.7)*(vK>.5?.004:.014);vec3 ax=rv-V*dot(rv,V);float l=length(ax);ax=l>1e-4?ax/l:vec3(0.,1.,0.);vec3 bx=normalize(cross(ax,V));float r=distance(p,uCam),s=min(ip.w,r*.16);vec3 w=p+ax*position.y*(s+l*.5)+bx*position.x*s;
   vec3 K,q=lampL(p,K);float mu=max(dot(V,uSun),0.);vC=uSunC*.3183*(.32+1.2*pow(mu,5.))*shadowAt(p)+skyL(vec3(0.,1.,0.),7.)*1.0+hazeC(V)*.25+min(q*.10,vec3(.085,.080,.068));vC=haze(vC,p);vA*=smoothstep(.5,1.6,r);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fs: `precision highp float;uniform sampler2D tNoise;varying vec2 vU;varying float vA,vK,vS;varying vec3 vC;void main(){float r=length(vU);if(r>1.)discard;vec4 n=texture2D(tNoise,vU*.17+vS*7.),k=texture2D(tNoise,vU*vec2(1.,.62)*mix(1.2,1.9,vS)+vS*13.);float e=smoothstep(1.,.1,r+(n.x-.5)*1.4),drops=smoothstep(.26,.06,k.z)*smoothstep(.4,.62,k.x+.25*e)*e+.22*e*e*n.y,puff=smoothstep(1.,.1,r+(n.x-.5)*1.1)*smoothstep(.40,.66,n.x*.45+k.y*.55+.10*(1.-r))*(.45+.55*smoothstep(.55,.15,k.z));float a=mix(drops,puff,vK)*vA;gl_FragColor=vec4(vC*a,a);}` };
export const RAIN = { vs: `${COMMON}attribute vec4 ip;uniform vec3 uFwd;uniform float uRun,uRain;varying vec2 vU;varying float vA;varying vec3 vC;void main(){vU=position.xy;vec3 B=vec3(20.,13.,20.),vr=vec3(-3.,-12.-3.*ip.w,-2.),c=uCam+uFwd*8.,p0=ip.xyz*B+vr*uT,p=c+(fract((p0-c)/B)-.5)*B,rel=(vr-uFwd*uRun)*.028,V=normalize(p-uCam);float d=distance(p,uCam);vec3 bx=normalize(cross(rel,V));vec3 K,q=lampL(p,K);vC=hazeC(V)*1.4+q*.25;vA=step(ip.w,uRain)*step(0.,p.y)*.30*smoothstep(1.3,3.5,d)*smoothstep(13.,8.,d);vec3 w=p+rel*position.y*.5+bx*position.x*(.003+d*.0011);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fs: `precision highp float;varying vec2 vU;varying float vA;varying vec3 vC;void main(){float a=vA*(1.-vU.x*vU.x)*(1.-vU.y*vU.y);gl_FragColor=vec4(vC*a,a);}` };

export const SKI = { vs: `attribute vec4 pos4;attribute vec4 nor4;attribute vec4 mask;uniform float uScale,uSteer,uArm,uOff;uniform mat4 uBody;varying vec3 vP,vN,vL;varying vec2 vM;flat varying float vMt;
  vec3 turn(vec3 p,vec3 o){vec3 ax=normalize(vec3(0.,.9,-.43)),q=p-o;float a=uSteer*.40,c=cos(a),s=sin(a);return o+q*c+cross(ax,q)*s+ax*dot(ax,q)*(1.-c);}
  void main(){vec3 p=pos4.xyz*uScale,n=nor4.xyz;vL=p;float m=floor(mask.x*255.+.5);vM=vec2(m,mask.y);vMt=m;bool bar=p.y>.73&&p.z<.30&&abs(p.x)>.02&&m!=0.;float k=0.;if(bar||m>=4.){k=m>=4.?smoothstep(-.30,-.03,p.z):step(p.z,.29);if(abs(p.x)<.16&&p.z<.2&&m==1.)k=0.;}
   p=mix(p,turn(p,vec3(0.,.79,.245)),k);n=normalize(mix(n,turn(n,vec3(0.)),k));if(m>=4.){p.y+=uArm*(1.-k);if(uOff>.5)p=vec3(0.,.2,0.);}vec4 w=uBody*vec4(p,1.);vP=w.xyz;vN=mat3(uBody)*n;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fs: `${FRAG}uniform float uWetK,uUse;varying vec3 vP,vN,vL;varying vec2 vM;flat varying float vMt;void main(){int m=int(vMt+.5);float ao=vM.y,ro=.5,f0=.04,coat=0.;vec3 V=normalize(uCam-vP),L=uSun,n=normalize(vN),l=vL,alb,em=vec3(0.);vec4 g=texture2D(tNoise,l.xz*2.6+l.y),f=texture2D(tNoise,l.xz*9.+l.y*7.),st=texture2D(tStone,vec2(l.x+l.y,l.z)*5.);vec3 b=vec3(f.x-.5,f.y-.5,g.y-.5);
   if(m==0){float ax=abs(l.x);alb=vec3(.115,.122,.130);f0=.14;float str=smoothstep(.004,-.004,abs(ax-.088)-.020);alb=mix(alb,vec3(.62,.27,.012),str);f0=mix(f0,.04,str);float gro=smoothstep(.004,.0,abs(ax-.205-.03*sin(l.z*3.)));alb*=1.-.8*gro;alb*=.94+.12*g.x;float du=smoothstep(.45,.75,g.y)*.12;ro=.50+du;coat=.45-.45*gro;b*=.012;}
   else if(m==1){alb=vec3(.020,.021,.022)*(.8+.4*st.z);ro=.68;b=vec3(st.xy-.5,0.)*.34;}else if(m==2){alb=vec3(.10,.10,.105);ro=.42+.1*g.x;f0=.42;b=vec3(f.x-.5,0.,0.)*.10;}
   else if(m==3){alb=vec3(.3);em=vec3(6.,5.,3.6)*uLampK;ro=.05;}
   else if(m==4){float w=sin(l.x*2300.)*sin(l.z*2300.)*smoothstep(1.2,.4,length(uCam-vP));alb=vec3(.030,.034,.037)*(.65+.7*st.z+.25*w);ro=.80;b=vec3(st.xy-.5,0.)*.75;}
   else if(m==5){alb=vec3(.028,.036,.042)*(.8+.4*g.x);ro=.50;b=vec3(st.xy-.5,0.)*.22;}else if(m==6){alb=vec3(.030,.030,.031);ro=.58;b=vec3(st.xy-.5,0.)*.3;}else{alb=vec3(.40,.085,.020)*(.8+.3*f.x);ro=.6;b*=.2;}
   float bead=smoothstep(.20,.07,texture2D(tNoise,l.xz*3.3+l.y*2.).z)*step(.50,g.x)*clamp(uWetK-.15,0.,1.)*(m==0||m==1?1.:.35);n=normalize(n+b);ro=mix(ro*.85,.10,bead);n=normalize(n+bead*vec3(dFdx(g.z),0.,dFdy(g.z))*2.);
   float nv=max(dot(n,V),.03),nl=max(dot(n,L),0.),sh=shadowAt(uCam+vec3(0.,.5,0.)),Fr=f0+(1.-f0)*pow(1.-nv,5.)*(1.-.6*ro);vec3 H=normalize(L+V),R=reflect(-V,n),env=mix(skyL(vec3(0.,1.,0.),7.)*vec3(.10,.26,.29),skyL(normalize(vec3(R.x,max(R.y,.004),R.z)),ro*8.),smoothstep(-.12,.05,R.y));
   vec3 c=alb*(1.-f0)*(uSunC*nl*sh*.3183*smoothstep(.1,.5,ao)+ambient(n)*ao*2.1)+uSunC*nl*sh*ggx(ro,max(dot(n,H),0.),nl,nv,40.)*Fr*ao+env*Fr*ao;if(coat>0.)c+=skyL(normalize(vec3(R.x,max(R.y,.004),R.z)),1.5)*(.04+.9*pow(1.-nv,5.))*ao*.7*coat*smoothstep(-.1,.05,R.y);
   c+=alb*vec3(.10,.42,.36)*uUse*ao*.55*smoothstep(-.1,.5,dot(n,normalize(vec3(0.,.4,0.)-0.*l+uLampD*.6)))*smoothstep(.5,.0,abs(l.x));vec3 K,q=lureL(vP,K);c+=alb*q*max(dot(n,K),0.)*.5+vec3(1.,.88,.68)*alb*beam(vP);gl_FragColor=safe(c+em,1.);}` };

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
 // what rushes past close to you smears, as it does on film. The ski is drawn nearest of all and stays sharp.
 float zz=texture2D(tD,u).r;if(zz>.0016&&dot(uVel,uVel)>1e-4){vec4 w=uIV*vec4(u*2.-1.,zz*2.-1.,1.);vec3 wp=w.xyz/w.w;vec4 q=uVP*vec4(wp+uVel,1.);vec2 mv=q.xy/q.w*.5+.5-u;mv=q.w<.05?vec2(0.):mv*clamp(texture2D(a0,u).a*1.25-.15,.12,1.);float l=length(mv);mv*=min(1.,.055/max(l,1e-5));if(l>uRes.y*0.+.0008){float j=h1(gl_FragCoord.xy)-.5,wt=1.;for(int i=0;i<9;i++){vec2 x=clamp(u+mv*((float(i)+j)/8.-.5),.001,.999);float ok=step(.0016,texture2D(tD,x).r);c+=min(texture2D(a0,x).rgb,vec3(12.))*ok;wt+=ok;}c/=wt;}}
 vec3 bl=texture2D(a1,u).rgb;c=mix(c,bl,clamp(.060+soft*.45,0.,.85));
 if(uUnder>.01){float z=texture2D(tD,u).r,dz=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));vec2 n=(u*2.-1.)*vec2(uTan*asp,uTan);vec3 rd=normalize(uFw+normalize(cross(uFw,uUpv))*n.x+uUpv*n.y);float fog=1.-exp(-min(dz,200.)*.058),lift=pow(clamp(rd.y*.55+.5,0.,1.),2.6);float sh=texture2D(tNoise,vec2(atan(rd.x,rd.z)*.9,uT*.03)).x;vec3 deep=mix(vec3(.0006,.0034,.0048),vec3(.022,.095,.098)*(.5+.9*sh),lift)*mix(1.,.40,uNight);float bu=texture2D(tFoam,vU*vec2(asp,1.)*.8-vec2(0.,uT*.3)).y;c=mix(c,mix(c*vec3(.14,.45,.48),deep,fog)+vec3(.05,.10,.10)*smoothstep(.84,.98,bu)*.35*lift,uUnder);}
 float v=length((vU-.5)*vec2(1.,.82));c*=1.-(.26+.26*uFear)*smoothstep(.28-.08*uFear,.84,v);c*=uExpo;float y=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(y),c,1.02-.22*uFear);c*=mix(vec3(1.),vec3(.86,.97,1.03),max(uNight,uFear*.6));c=pow(film(c*.85),vec3(1./2.2));c*=1.-uFade;c+=(h1(gl_FragCoord.xy+floor(fract(uT)*97.)*vec2(113.,57.))-.5)*.016;gl_FragColor=vec4(c,1.);}`;
