import { WAVES_GLSL } from './waves.js';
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
  // small wind ripples: many short waves that fit the tile
  ripple: [512, `${HEAD}${NOISE}void main(){vec3 s=vec3(0.);for(int i=0;i<72;i++){vec3 r=rnd(ivec3(i,3,1)),q=rnd(ivec3(i,8,2));float m=3.+34.*r.x*r.x,a=(r.y-.5)*2.7+.4;vec2 k=floor(vec2(sin(a),cos(a))*m+.5);float l=max(length(k),1.),p=dot(k,vU)*6.2831853+q.x*6.2831853,h=1./pow(l,1.15);s+=vec3(k/l*cos(p)*h*l*.055,sin(p)*h*.12);}gl_FragColor=vec4(s,dot(s.xy,s.xy));}`, true],
  stone: [1024, `${HEAD}${NOISE}vec2 rk(vec2 u){vec2 w=u+vec2(fb(u,4,61,4),fb(u,4,71,4))*.05;vec3 a=cells(w,7,31),b=cells(w,19,32),c=cells(w,52,33);float f=fb(w,5,41,7),crack=smoothstep(.06,0.,a.y-a.x)*.22+smoothstep(.07,0.,b.y-b.x)*.10;return vec2(clamp(.5+f*.55+(a.z-.5)*.22+(b.z-.5)*.13+(c.z-.5)*.06-crack,0.,1.),fb(u,9,51,5)*.8+.5);}void main(){${normalOf('rk', '.045')}}`],
  // reptile hide: uneven many-sided scales, some broken into beads
  scale: [1024, `${HEAD}${NOISE}vec2 sc(vec2 u){vec2 w=u+vec2(fb(u,5,151,4),fb(u,5,161,4))*.03;vec3 c=cells(w,22,61),k=cells(w,66,62);float e=c.y-c.x,q=k.y-k.x,small=smoothstep(.52,.60,c.z+.35*fb(u,4,171,3)),big=pow(smoothstep(0.,.42,e),.55)*(.80+.25*c.z)-.10*c.x,bead=pow(smoothstep(0.,.5,q),.6)*(.52+.2*k.z);return vec2(clamp(mix(big,bead*smoothstep(0.,.22,e+.1),small)*.78+fb(w,48,181,3)*.10+.05,0.,1.),c.z);}void main(){${normalOf('sc', '.030')}}`],
  // wet bare skin: folds inside folds, pores
  hide: [1024, `${HEAD}${NOISE}vec2 hd(vec2 u){vec2 w=u+vec2(fb(u,4,113,4),fb(u,4,123,4))*.06;float a=1.-abs(fb(w,6,133,3))*3.2,b=1.-abs(fb(w+.31,15,143,3))*3.,d=1.-abs(fb(w+.67,38,153,2))*2.8;vec3 p=cells(w,58,91);float cr=.42*pow(clamp(a,0.,1.),5.)+.30*pow(clamp(b,0.,1.),5.)+.20*pow(clamp(d,0.,1.),4.);return vec2(clamp(.80+.25*fb(u,7,163,4)-cr-.16*smoothstep(.26,.08,p.x)*step(.45,p.z),0.,1.),fb(u,5,173,6)*.8+.5);}void main(){${normalOf('hd', '.030')}}`],
};
// Two skies, dusk and night; the game fades from one to the other. Laid out by angle, horizon at the bottom edge.
export const SKY_BAKE = `${HEAD}uniform float uNightSky;uniform vec3 uSunD;${NOISE}
float n3(vec2 p,int s){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);ivec2 j=ivec2(i);return mix(mix(rnd(ivec3(j,s)).x,rnd(ivec3(j+ivec2(1,0),s)).x,f.x),mix(rnd(ivec3(j+ivec2(0,1),s)).x,rnd(ivec3(j+ivec2(1,1),s)).x,f.x),f.y);}
float cf(vec2 p,int s,int o){float a=.5,r=0.;for(int k=0;k<o;k++){r+=a*(n3(p,s+k)*2.-1.);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.52;}return r;}
void main(){float y=vU.y*vU.y,az=(vU.x-.5)*6.2831853,c=sqrt(max(0.,1.-y*y));vec3 d=vec3(sin(az)*c,y,cos(az)*c);float mu=dot(d,uSunD),fl=max(dot(normalize(vec3(d.x,.02,d.z)),normalize(vec3(uSunD.x,.02,uSunD.z))),0.);
 vec2 q=d.xz/(y+.09);vec2 w=vec2(cf(q*.32,10,4),cf(q*.32,20,4));float a=cf(q*.42+w*1.3,30,7),b=cf(q*1.25+w*2.1,40,6),deck=smoothstep(-.28,.34,a+b*.35);
 // dusk: a last band of ember light under a closing lid of cloud
 vec3 air=mix(vec3(.30,.335,.36),vec3(.060,.095,.135),smoothstep(0.,.55,y));air+=vec3(1.25,.50,.17)*exp(-y*13.)*(.16+1.15*pow(fl,4.))+vec3(.85,.22,.10)*exp(-y*5.)*pow(fl,6.)*.7;
 vec3 under=mix(vec3(.042,.054,.066),vec3(.165,.185,.200),clamp(.45+b*1.1+a*.4,0.,1.));under+=vec3(1.5,.46,.16)*pow(fl,5.)*exp(-y*6.5)*clamp(.35+b*1.6,0.,1.2);
 vec3 dusk=mix(air,under,deck*smoothstep(.0,.16,y+.05)*.94);
 // night: moon behind torn cloud
 float glow=pow(max(mu,0.),22.)*1.0+pow(max(mu,0.),4.)*.22;vec3 nt=mix(vec3(.0125,.020,.026),vec3(.0045,.0075,.0115),smoothstep(0.,.5,y));nt+=vec3(.12,.165,.19)*glow*mix(1.,.30+.55*clamp(.5+b*1.4,0.,1.),deck);nt+=vec3(.020,.028,.032)*deck*clamp(.4+b*1.3,0.,1.)*(.25+glow*2.5);
 vec3 L=mix(dusk,nt,uNightSky);gl_FragColor=vec4(max(L,vec3(0.)),1.);}`;
export const QUAD_VS = `varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}`;

// ---------------------------------------------------------------- shared by everything drawn in the scene
export const COMMON = `
uniform vec2 uSea;            // time of the waves, how high they run
uniform float uT,uNight,uFear,uFog,uShOn,uMir,uLampK,uLureK,uHouseK;
uniform vec3 uCam,uSun,uSunC,uLampP,uLampD,uLure,uHouseP,uHouseD;
uniform mat4 uShM;uniform float uDisc;
uniform sampler2D tNoise,tFoam,tRipple,tStone,tScale,tHide,tSkyA,tSkyB,tShadow;
vec2 skyUV(vec3 d){return vec2(atan(d.x,d.z)/6.2831853+.5,sqrt(clamp(d.y,0.,1.)));}
vec3 skyL(vec3 d,float l){vec2 u=skyUV(d);return mix(textureLod(tSkyA,u,l).rgb,textureLod(tSkyB,u,l).rgb,uNight);}
float shadowAt(vec3 p){if(uShOn<.5)return 1.;vec4 q=uShM*vec4(p,1.);vec3 s=q.xyz/q.w*.5+.5;if(any(lessThan(s,vec3(.002)))||any(greaterThan(s,vec3(.998))))return 1.;float r=0.;vec2 e=vec2(1.1/2048.);for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*e*vec2(1.,.6)+e*.4;r+=step(s.z-.0016,texture2D(tShadow,s.xy+o).r);}return r*.25;}
vec3 ambient(vec3 n){vec3 up=skyL(normalize(vec3(n.x,max(n.y,0.)+.3,n.z)),7.);return mix(vec3(.020,.034,.038)*(1.-.75*uNight)+up*.12,up,clamp(n.y*.5+.6,0.,1.));}
vec3 hazeC(vec3 d){return skyL(normalize(vec3(d.x,.03+max(d.y,0.)*.6,d.z)),5.);}
// the ski's headlamp, the maw's lure and the lighthouse all light the air and whatever they touch
vec3 lampL(vec3 p,out vec3 L){vec3 d=uLampP-p;float r=length(d);L=d/max(r,.01);float c=dot(-L,uLampD);return vec3(1.,.90,.72)*uLampK*(smoothstep(.86,.985,c)*1.+smoothstep(.60,.95,c)*.18)*26./(3.+r*r*.075)*exp(-r*uFog*1.5);}
vec3 lureL(vec3 p,out vec3 L){vec3 d=uLure-p;float r=length(d);L=d/max(r,.01);return vec3(.10,.95,.80)*uLureK*7./(1.+r*r*.55);}
float beam(vec3 p){vec3 d=p-uHouseP;float t=max(dot(d,uHouseD),0.);float w=1.5+t*.030;float q=length(d-uHouseD*t);return uHouseK*exp(-q*q/(w*w))*step(.01,t);}
vec3 haze(vec3 c,vec3 p){vec3 v=p-uCam;float r=length(v);float k=1.-exp(-pow(r*uFog,1.25));vec3 h=hazeC(v/max(r,.01))*.92;h+=vec3(1.,.88,.68)*beam(p)*.35;return mix(c,h,k);}
float ggx(float ro,float nh,float nl,float nv,float top){float a=max(ro*ro*ro*ro,.0003),d=nh*nh*(a-1.)+1.;return min(a/(3.1416*d*d),top)*.25/max(nl+nv-nl*nv,.1);}
`;
const FRAG = `precision highp float;precision highp int;${COMMON}`;
export const SKY = { vs: `varying vec3 vD;uniform mat4 uInv;void main(){vec4 a=uInv*vec4(position.xy,1.,1.);vD=a.xyz/a.w;gl_Position=vec4(position.xy,1.,1.);}`,
  fs: `${FRAG}varying vec3 vD;void main(){vec3 d=normalize(vD-uCam);vec3 c=skyL(vec3(d.x,max(d.y,0.),d.z),0.);float m=max(dot(d,uSun),0.);float cl=smoothstep(.02,.10,skyL(d,3.).b);
   c+=uDisc*mix(vec3(9.,2.6,.7)*smoothstep(.99945,.99975,m)*.55+vec3(.9,.3,.10)*pow(m,420.),vec3(.8,.95,1.)*smoothstep(.99965,.9998,m)*1.1+vec3(.10,.13,.15)*pow(m,700.),uNight);
   c=haze(c,uCam+d*min(40./max(d.y,.02),1200.));
   if(uHouseK>.01){vec3 w=uCam-uHouseP;float k=dot(d,uHouseD),den=max(1.-k*k,.0004),a=dot(d,w),e=dot(uHouseD,w),s=(k*e-a)/den,t=(e-k*a)/den;if(s<0.){s=0.;t=e;}t=max(t,0.);float wd=1.5+t*.030,q=length(w+d*s-uHouseD*t);c+=vec3(1.,.88,.68)*uHouseK*exp(-q*q/(wd*wd))*min(wd/sqrt(den),40.)*.030*exp(-t*.007)*smoothstep(0.,3.,t);}
   gl_FragColor=vec4(c,1.);}` };

export const SOLID = { vs: `attribute float mat;varying vec3 vP,vN,vL;varying float vM;uniform float uMir;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vL=position;vN=mat3(modelMatrix)*normal;vM=mat;gl_Position=projectionMatrix*viewMatrix*vec4(w.x,w.y*uMir,w.z,1.);}`,
  fs: `${FRAG}varying vec3 vP,vN,vL;varying float vM;uniform float uGlow,uClip;
  vec4 tri(sampler2D t,vec3 p,vec3 w,float s){return texture2D(t,p.zy*s)*w.x+texture2D(t,p.xz*s+.3)*w.y+texture2D(t,p.xy*s+.7)*w.z;}
  vec3 bump(vec3 n,vec3 p,vec3 w,float s,float k){vec2 a=texture2D(tStone,p.zy*s).xy*2.-1.,b=texture2D(tStone,p.xz*s+.3).xy*2.-1.,c=texture2D(tStone,p.xy*s+.7).xy*2.-1.;return normalize(n+k*(vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z));}
  void main(){if(uClip>.5&&vP.y<-.35)discard;int m=int(vM+.5);vec3 n0=normalize(vN),V=normalize(uCam-vP);if(dot(n0,V)<0.&&m!=0)n0=-n0;vec3 p=m==9?vL*1.7:vP,w=pow(abs(n0),vec3(4.));w/=w.x+w.y+w.z;float r=length(uCam-vP),ro=.7,spec=1.;vec3 alb,em=vec3(0.),n=n0;
   vec4 g=tri(tNoise,p,w,.07),s1=tri(tStone,p,w,.11),s2=tri(tStone,p,w,.47);float run=texture2D(tNoise,vec2((p.x+p.z)*.23,p.y*.018)).x;
   if(m==0){n=bump(n,p,w,.11,1.0);n=bump(n,p,w,.47,.8);if(r<50.)n=bump(n,p,w,1.9,.5*(1.-r/50.));alb=mix(vec3(.105,.108,.110),vec3(.215,.205,.185),smoothstep(.35,.7,g.x))*(.45+.8*s1.z)*(.65+.55*s2.z);alb=mix(alb,vec3(.040,.040,.038),smoothstep(.50,.70,run)*.7);alb=mix(alb,vec3(.52,.51,.47),smoothstep(.62,.74,run+.2*s2.w-.1)*smoothstep(8.,16.,p.y)*.55);alb=mix(alb,vec3(.070,.085,.035),smoothstep(.55,.9,n0.y+.3*(g.y-.5))*.7);ro=.72;}
   else if(m==1){float row=p.y*5.;float k=fract(row),id=floor(row);float c=fract((p.x*n0.z-p.z*n0.x+p.z*.3)*2.4+mod(id,2.)*.5);alb=vec3(.070,.078,.088)*(.55+.8*texture2D(tNoise,vec2(floor((p.x+p.z)*2.4)*.37,id*.13)).x)*(.45+.55*smoothstep(0.,.16,k))*(.6+.4*smoothstep(0.,.06,c));n=normalize(n+vec3(0.,.35*(k-.5),0.)+(s2.xyx-.5)*.4);alb=mix(alb,vec3(.075,.090,.040),smoothstep(.55,.75,g.y)*.65);ro=.48;}
   else if(m==2){n=bump(n,p,w,.47,.5);alb=mix(vec3(.29,.27,.235),vec3(.13,.125,.115),smoothstep(.42,.68,run*.6+g.y*.45));float fall=smoothstep(.56,.62,s1.w*.6+g.x*.45);float br=step(.07,fract(p.y*3.4))*step(.05,fract((p.x+p.z)*1.7+floor(p.y*3.4)*.5));alb=mix(alb,vec3(.16,.085,.060)*(.5+.6*s2.z)*(.55+.45*br),fall);ro=.8;}
   else if(m==3){alb=vec3(.026,.025,.024)+vec3(.07,.028,.010)*smoothstep(.5,.7,g.y);ro=.5;}
   else if(m==4){float pl=smoothstep(.02,.0,abs(fract(p.y*.55+g.x*.1)-.5))*.5;n=bump(n,p,w,.23,.4);float ru=smoothstep(.36,.60,run*.55+g.x*.35+s2.w*.15);alb=mix(mix(vec3(.050,.075,.085),vec3(.028,.030,.032),step(.5,g.y)),mix(vec3(.17,.066,.026),vec3(.075,.034,.020),s2.z),ru)*(.6+.6*s2.z);alb*=1.-pl;ro=mix(.45,.78,ru);}
   else if(m==5){em=vec3(1.0,.50,.16)*(1.0+.12*sin(uT*7.3)+.10*sin(uT*3.1+1.))*uGlow;alb=vec3(.02);ro=.2;}
   else if(m==6){alb=mix(vec3(.42,.41,.38),vec3(.18,.13,.09),smoothstep(.46,.66,run*.7+g.x*.3))*(.75+.35*s2.z);ro=.55;}
   else if(m==7){alb=mix(vec3(.24,.032,.022),vec3(.12,.055,.035),smoothstep(.45,.7,run*.6+g.y*.4))*(.75+.35*s2.z);ro=.5;}
   else if(m==8){em=mix(vec3(.02,.014,.010),vec3(4.2,2.5,.95),uGlow);alb=vec3(.10);ro=.12;}
   else{alb=mix(vec3(.60,.32,.025),vec3(.17,.075,.030),smoothstep(.46,.66,g.x*.6+run*.4));alb=mix(alb,vec3(.03,.045,.02),smoothstep(.25,-.05,vL.y));ro=.42;}
   float tide=vP.y+(g.x-.5)*1.6,wet=smoothstep(1.5,.2,tide)*(m==9?.4:1.);alb=mix(alb,vec3(.030,.034,.020),smoothstep(1.2,.2,tide)*(m==9?.2:.8));alb*=1.-.45*wet;ro=mix(ro,.22,wet*.8);
   vec3 L=uSun,H=normalize(V+L);float nl=max(dot(n,L),0.)*smoothstep(-.1,.1,dot(n0,L)),nv=max(dot(n,V),.04),sh=shadowAt(vP+n0*.12),ao=.55+.45*s1.z,fr=.04+.96*pow(1.-nv,5.)*(1.-.8*ro);
   vec3 c=alb*(uSunC*nl*sh*.3183+ambient(n)*ao*1.25)+uSunC*nl*sh*ggx(ro,max(dot(n,H),0.),nl,nv,12.)*fr;vec3 Rv=reflect(-V,n);c+=skyL(normalize(vec3(Rv.x,max(Rv.y,.02),Rv.z)),3.+4.*ro)*fr*ao*mix(.35,1.,wet);
   vec3 K,q=lampL(vP,K);float kl=max(dot(n,K),0.);c+=q*kl*(alb*.3183+ggx(ro,max(dot(n,normalize(V+K)),0.),kl,nv,10.)*fr);q=lureL(vP,K);c+=alb*q*max(dot(n,K),0.)*.4;
   c+=alb*vec3(1.,.88,.68)*beam(vP)*1.6;gl_FragColor=vec4(haze(c,vP)+em*exp(-r*uFog*.55)*(m==8?1.+r*.02:1.),1.);}` };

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
   vec3 Rw=reflect(-V,nw),env=mix(vec3(.010,.022,.026)*(1.-.7*uNight),skyL(normalize(vec3(Rw.x,max(Rw.y,.004),Rw.z)),2.+2.5*far),smoothstep(-.25,.10,Rw.y)),amb=ambient(n)*1.7+hazeC(-L)*.5*clamp(dot(n,normalize(vec3(-L.x,.45,-L.z))),0.,1.);
   vec3 H=normalize(L+V);float s=shadowAt(vP+n0*.10),nl=max(dot(n,L),0.)*smoothstep(-.15,.10,dot(n0,L)),nl2=max(dot(nw,L),0.);vec3 sun=uSunC*s;
   vec3 c=alb*(sun*nl*.3183*mix(ao,1.,.45)+amb*ao);c+=sun*nl*ggx(ro,max(dot(n,H),0.),nl,nv,12.)*Fr*ao+sun*nl2*ggx(mix(.17,.34,far),max(dot(nw,H),0.),nl2,nv2,45.)*Fw*wet*ao+env*(Fw*wet+Fr*(1.-wet)*.6)*ao;
   float wr=clamp((dot(n0,L)+.5)/1.5,0.,1.);c+=sss*sun*.3183*max(wr-nl,0.)*.45*ao;if(thin>0.)c+=(alb*.9+sss*.3)*sun*(max(dot(-n0,L),0.)*.6+.5*pow(max(dot(-V,L),0.),5.))*.55*thin;
   vec3 K,q=lampL(vP,K);float kl=max(dot(n,K),0.),kw=max(dot(nw,K),0.);c+=q*(alb*.3183*kl*mix(ao,1.,.3)+kw*ggx(.22,max(dot(nw,normalize(V+K)),0.),kw,nv2,30.)*Fw*wet*ao+sss*.10*ao);
   q=lureL(vP,K);c+=q*(alb+.02)*clamp(.3+dot(n,K)*.8,0.,1.)*(m==6?0.:1.)*ao*.6;c+=alb*vec3(1.,.88,.68)*beam(vP)*1.6;gl_FragColor=vec4(haze(c,vP)+em,1.);}` };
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
  vs: `${COMMON}${WAVES_GLSL}uniform sampler2D tTrail;uniform vec2 uTrailAt;varying vec3 vP;varying vec2 vQ;varying float vCell;
  void main(){float r=position.x,a=position.y;vec2 q=uCam.xz+vec2(sin(a),cos(a))*r;vCell=max(r*.030,.02);vec3 d=swell(q,vCell);vec2 t=(q-uTrailAt)/SPAN+.5;if(r<60.)d.y+=texture2D(tTrail,t).x*smoothstep(60.,30.,r);vQ=q;vP=vec3(q.x,0.,q.y)+d;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fs: `${FRAG}${WAVES_GLSL}uniform sampler2D tTrail,tRefl,tSub,tSubD;uniform vec2 uTrailAt,uRes,uNF;uniform float uClear,uRain,uUnder;varying vec3 vP;varying vec2 vQ;varying float vCell;
  float lin(float z){return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}
  void main(){vec3 to=vP-uCam;float r=length(to);vec3 V=-to/r;vec2 q=vQ;vec3 sw=swellN(q,r*.0022);vec2 s=sw.xy;float t=uT;
   mat2 M=mat2(.8,.6,-.6,.8);vec4 r1=texture2D(tRipple,q/17.+vec2(.021,.034)*t),r2=texture2D(tRipple,M*q/6.7-vec2(.05,.031)*t),r3=texture2D(tRipple,q.yx/2.3+vec2(.11,-.07)*t);float gust=.45+1.0*smoothstep(.3,.72,texture2D(tNoise,q*.0055+t*.004).x);
   float rk=mix(1.,.30,smoothstep(6.,90.,r));s+=(r1.xy*1.0+(r2.xy*M)*.85*gust+r3.xy*.55*gust)*(1.+.4*uFear)*rk;float var=(max(r2.w-dot(r2.xy,r2.xy),0.)+max(r1.w-dot(r1.xy,r1.xy),0.)+max(r3.w-dot(r3.xy,r3.xy),0.)*.5)*gust+.0004*min(r,60.)+(1.-rk*rk)*.012;
   vec2 tu=(q-uTrailAt)/SPAN+.5;float in_=step(max(abs(tu.x-.5),abs(tu.y-.5)),.495);vec4 T=texture2D(tTrail,tu)*in_;float e=1./512.;s+=vec2(texture2D(tTrail,tu+vec2(e,0.)).x-texture2D(tTrail,tu-vec2(e,0.)).x,texture2D(tTrail,tu+vec2(0.,e)).x-texture2D(tTrail,tu-vec2(0.,e)).x)*in_/(2.*SPAN*e)*.9;
   if(uRain>.01){vec4 a=texture2D(tNoise,q*.85+floor(t*13.)*.37),b=texture2D(tNoise,q*1.6-floor(t*13.+.5)*.61);s+=(a.xy+b.yx-1.)*.6*uRain*smoothstep(45.,4.,r);var+=.01*uRain;}
   vec3 N=normalize(vec3(-s.x,1.,-s.y));
   if(uUnder>.5){vec3 I=refract(-V,-N,1.333);float win=step(.01,dot(I,I));vec3 up=win*skyL(normalize(vec3(I.x,abs(I.y),I.z)),2.)*.8;gl_FragColor=vec4(up+vec3(.004,.020,.023)*(1.-.6*uNight)+vec3(.4)*T.z*.12,1.);return;}
   float nv0=dot(N,V);float al=clamp(sqrt(2.*var)+.02,.02,.5);N=normalize(N+V*(sqrt(nv0*nv0+.004+.35*al*al)-nv0));float nv=max(dot(N,V),.02),F=.02+.98*pow(1.-nv,5.*exp(-2.4*al))/(1.+18.*pow(al,1.5));vec3 R=reflect(-V,N);R.y=.5*(R.y+sqrt(R.y*R.y+.012))+.004;R=normalize(R);
   vec3 rf=skyL(R,clamp(log2(al*70.+1.),0.,6.));vec2 scr=gl_FragCoord.xy/uRes;vec2 off=vec2(dot(N.xz,normalize(vec2(-V.z,V.x))),abs(dot(N.xz,normalize(V.xz)))*.7)*clamp(9./r+.10,0.,.45);vec4 pr=textureLod(tRefl,scr+off,clamp(log2(al*16.+1.),0.,3.));rf=mix(rf,pr.rgb/max(pr.a,.01),clamp(pr.a,0.,1.));
   float sh=shadowAt(vP+vec3(0.,.3,0.));vec3 L=uSun,up=skyL(vec3(0.,1.,0.),7.);float pt=texture2D(tNoise,q*.02).y,near=uClear*smoothstep(48.,9.,r);
   vec3 sc=mix(vec3(.0042,.0175,.0220),vec3(.010,.042,.043),pt)*mix(1.,.42,uFear);sc=mix(sc,vec3(.022,.088,.084)*(.7+.6*pt),near*.8);vec3 body=sc*(up*mix(3.7,2.5,uNight)+uSunC*.16*sh+.03*(1.-uNight));
   float ts=pow(max(dot(L,-normalize(vec3(V.x,V.y*.4,V.z))),0.),3.);body+=vec3(.010,.085,.070)*uSunC*clamp(vP.y*.9+.1,0.,1.2)*ts*pow(clamp(.6-.5*dot(L,N),0.,1.),2.)*sh;
   // light going down into the water
   vec3 K,lp=lampL(vP,K);body+=(sc+vec3(.0045,.0085,.0075))*lp*max(K.y,0.)*1.1;
   if(uLureK>.01){vec3 rr=refract(-V,normalize(vec3(N.x*.4,1.,N.z*.4)),.75);float dp=max(vP.y-uLure.y,.1);vec2 g=vP.xz+rr.xz/max(-rr.y,.3)*dp-uLure.xz;float g2=dot(g,g);body+=vec3(.03,.55,.48)*uLureK*(exp(-dp*.22)*2.2/(1.+g2*1.1)+exp(-dp*.13)*.28/(1.+g2*.055));}
   // whatever is swimming under you, seen through moving water
   {vec2 ro=N.xz*.055*clamp(6./r,.1,1.)*vec2(1.,1.);float zs=lin(gl_FragCoord.z);vec2 su=scr+ro;float zd=texture2D(tSubD,su).r;if(zd<1.&&lin(zd)<=zs){su=scr;zd=texture2D(tSubD,su).r;}if(zd<1.){float th=max(lin(zd)-zs,0.)*r/zs;float m=exp(-th*mix(.42,.085,uClear))*smoothstep(-.05,.35,th);vec3 k=texture2D(tSub,su).rgb;body=mix(body,body*.06+k*(up*.35+lp*.10)*exp(-th*.30),clamp(m*1.15,0.,1.));}}
   vec3 H=normalize(L+V);float nh=max(dot(N,H),0.),nl=max(dot(N,L),0.),a2=max(al*al,.0006),dn=nh*nh*(a2-1.)+1.,k=al*.5,vis=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.+.001),fh=.02+.98*pow(1.-max(dot(L,H),0.),5.);vec3 c=mix(body,rf,F*(1.-.45*near))+uSunC*min(a2/(3.1416*dn*dn)*vis*fh*nl,90.)*sh;
   {vec3 h=normalize(K+V);float kl=max(dot(N,K),0.),x=max(dot(N,h),0.),d=x*x*(a2-1.)+1.;c+=lp*min(a2/(3.1416*d*d),30.)*.02*kl;}{vec3 L2,l2=lureL(vP,L2);c+=l2*.03*max(dot(N,L2),0.);}
   vec3 f1=texture2D(tFoam,q*.11+s*.02).rgb,f2=texture2D(tFoam,M*q*.36+t*.006).rgb;float pat=f1.x*.55+f2.x*.45;float cap=smoothstep(.70,.34,sw.z)*.75+smoothstep(.60,1.25,vP.y)*.22;float cv=clamp(cap*(.6+.8*gust)*smoothstep(.36,.66,f1.z)+T.z*1.02,0.,1.2),fo=clamp(smoothstep(1.-cv,1.36-cv,pat*.86+.03)*(.55+.6*texture2D(tFoam,q*1.3).y),0.,1.)*step(.02,cv);
   vec3 fN=normalize(N+vec3(f2.z-.5,.3,f1.z-.5)*.6),fc=vec3(.80,.84,.85)*(.32+.75*f2.x)*(uSunC*.3183*clamp(dot(fN,L)*.75+.25,0.,1.)*sh+ambient(fN)*1.1+lp*.3183*clamp(dot(fN,K)*.7+.3,0.,1.));c=mix(c,fc,fo*.92);c+=vec3(1.,.88,.68)*beam(vP)*(.02+.25*fo+.10*F);
   gl_FragColor=vec4(haze(c,vP),1.);}` };

export const SPRAY = { // camera-facing flecks and puffs
  vs: `${COMMON}attribute vec4 ip,iv;varying vec2 vU;varying float vA,vK,vS;varying vec3 vC;uniform vec3 uFwd;uniform float uRun;void main(){vU=position.xy;vA=abs(iv.w);vK=iv.w<0.?1.:0.;vS=fract(ip.x*7.3+ip.z*3.1);vec3 p=ip.xyz,V=normalize(p-uCam);vec3 rv=(iv.xyz-uFwd*uRun*.7)*(vK>.5?.004:.014);vec3 ax=rv-V*dot(rv,V);float l=length(ax);ax=l>1e-4?ax/l:vec3(0.,1.,0.);vec3 bx=normalize(cross(ax,V));float r=distance(p,uCam),s=min(ip.w,r*.16);vec3 w=p+ax*position.y*(s+l*.5)+bx*position.x*s;
   vec3 K,q=lampL(p,K);float mu=max(dot(V,uSun),0.);vC=uSunC*.3183*(.5+1.8*pow(mu,5.))*shadowAt(p)+skyL(vec3(0.,1.,0.),7.)*1.0+hazeC(V)*.25+min(q*.10,vec3(.085,.080,.068));vC=haze(vC,p);vA*=smoothstep(.5,1.6,r);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fs: `precision highp float;uniform sampler2D tNoise;varying vec2 vU;varying float vA,vK,vS;varying vec3 vC;void main(){float r=length(vU);if(r>1.)discard;vec4 n=texture2D(tNoise,vU*.17+vS*7.),k=texture2D(tNoise,vU*vec2(1.,.62)*mix(1.2,1.9,vS)+vS*13.);float e=smoothstep(1.,.1,r+(n.x-.5)*1.4),drops=smoothstep(.26,.06,k.z)*smoothstep(.4,.62,k.x+.25*e)*e+.22*e*e*n.y,puff=smoothstep(1.,0.,r)*smoothstep(.32,.72,n.x*.6+k.y*.4+.12*(1.-r));float a=mix(drops,puff,vK)*vA;gl_FragColor=vec4(vC*a,a);}` };
export const RAIN = { vs: `${COMMON}attribute vec4 ip;uniform vec3 uFwd;uniform float uRun,uRain;varying vec2 vU;varying float vA;varying vec3 vC;void main(){vU=position.xy;vec3 B=vec3(20.,13.,20.),vr=vec3(-3.,-12.-3.*ip.w,-2.),c=uCam+uFwd*8.,p0=ip.xyz*B+vr*uT,p=c+(fract((p0-c)/B)-.5)*B,rel=(vr-uFwd*uRun)*.028,V=normalize(p-uCam);float d=distance(p,uCam);vec3 bx=normalize(cross(rel,V));vec3 K,q=lampL(p,K);vC=hazeC(V)*1.4+q*.25;vA=step(ip.w,uRain)*step(0.,p.y)*.30*smoothstep(1.3,3.5,d)*smoothstep(13.,8.,d);vec3 w=p+rel*position.y*.5+bx*position.x*(.003+d*.0011);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fs: `precision highp float;varying vec2 vU;varying float vA;varying vec3 vC;void main(){float a=vA*(1.-vU.x*vU.x)*(1.-vU.y*vU.y);gl_FragColor=vec4(vC*a,a);}` };

export const SKI = { vs: `attribute vec4 pos4;attribute vec4 nor4;attribute vec4 mask;uniform float uScale,uSteer,uArm,uOff;uniform mat4 uBody;varying vec3 vP,vN,vL;varying vec2 vM;flat varying float vMt;
  vec3 turn(vec3 p,vec3 o){vec3 ax=normalize(vec3(0.,.9,-.43)),q=p-o;float a=uSteer*.40,c=cos(a),s=sin(a);return o+q*c+cross(ax,q)*s+ax*dot(ax,q)*(1.-c);}
  void main(){vec3 p=pos4.xyz*uScale,n=nor4.xyz;vL=p;float m=floor(mask.x*255.+.5);vM=vec2(m,mask.y);vMt=m;bool bar=p.y>.73&&p.z<.30&&abs(p.x)>.02&&m!=0.;float k=0.;if(bar||m>=4.){k=m>=4.?smoothstep(-.30,-.03,p.z):step(p.z,.29);if(abs(p.x)<.16&&p.z<.2&&m==1.)k=0.;}
   p=mix(p,turn(p,vec3(0.,.79,.245)),k);n=normalize(mix(n,turn(n,vec3(0.)),k));if(m>=4.){p.y+=uArm*(1.-k);if(uOff>.5)p=vec3(0.,.2,0.);}vec4 w=uBody*vec4(p,1.);vP=w.xyz;vN=mat3(uBody)*n;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fs: `${FRAG}uniform float uWetK,uUse;varying vec3 vP,vN,vL;varying vec2 vM;flat varying float vMt;void main(){int m=int(vMt+.5);float ao=vM.y,ro=.5,f0=.04,coat=0.;vec3 V=normalize(uCam-vP),L=uSun,n=normalize(vN),l=vL,alb,em=vec3(0.);vec4 g=texture2D(tNoise,l.xz*2.6+l.y),f=texture2D(tNoise,l.xz*9.+l.y*7.),st=texture2D(tStone,vec2(l.x+l.y,l.z)*5.);vec3 b=vec3(f.x-.5,f.y-.5,g.y-.5);
   if(m==0){float ax=abs(l.x);alb=vec3(.66,.34,.018);float st1=step(fract((l.z+ax*1.1)*4.2),.5)*step(1.30,l.z)*step(l.z,1.66);alb=mix(alb,vec3(.014),st1);alb=mix(alb,vec3(.016),smoothstep(.006,.0,abs(ax-.075))*step(.62,l.z));alb*=.82+.3*g.x;float sc=smoothstep(.60,.66,st.w*.6+g.y*.45);alb=mix(alb,vec3(.10,.06,.03),sc*.6);ro=.30+.3*sc;coat=1.-sc;b*=.03;}
   else if(m==1){alb=vec3(.017,.018,.019);ro=.56;b=vec3(st.xy-.5,0.)*.30;}else if(m==2){alb=vec3(.25,.255,.26);ro=.30;f0=.5;b*=.06;}
   else if(m==3){alb=vec3(.3);em=vec3(6.,5.,3.6)*uLampK;ro=.05;}
   else if(m==4){float w=sin(l.x*2300.)*sin(l.z*2300.)*smoothstep(1.2,.4,length(uCam-vP));alb=vec3(.030,.034,.037)*(.75+.5*st.z+.25*w);ro=.66;b=vec3(st.xy-.5,0.)*.55;}
   else if(m==5){alb=vec3(.028,.036,.042)*(.8+.4*g.x);ro=.50;b=vec3(st.xy-.5,0.)*.22;}else if(m==6){alb=vec3(.020);ro=.32;b*=.05;}else{alb=vec3(.42,.040,.018)*(.8+.3*f.x);ro=.6;b*=.2;}
   float bead=smoothstep(.20,.07,texture2D(tNoise,l.xz*3.3+l.y*2.).z)*step(.42,g.x)*clamp(.4+uWetK,0.,1.);n=normalize(n+b);ro=mix(ro*.85,.10,bead);n=normalize(n+bead*vec3(dFdx(g.z),0.,dFdy(g.z))*2.);
   float nv=max(dot(n,V),.03),nl=max(dot(n,L),0.),sh=shadowAt(uCam+vec3(0.,.5,0.)),Fr=f0+(1.-f0)*pow(1.-nv,5.)*(1.-.6*ro);vec3 H=normalize(L+V),R=reflect(-V,n),env=mix(vec3(.008,.018,.021)*(1.-.6*uNight),skyL(normalize(vec3(R.x,max(R.y,.004),R.z)),ro*8.),smoothstep(-.12,.05,R.y));
   vec3 c=alb*(1.-f0)*(uSunC*nl*sh*.3183*smoothstep(.1,.5,ao)+ambient(n)*ao*1.2)+uSunC*nl*sh*ggx(ro,max(dot(n,H),0.),nl,nv,40.)*Fr*ao+env*Fr*ao;if(coat>0.)c+=skyL(normalize(vec3(R.x,max(R.y,.004),R.z)),1.5)*(.04+.9*pow(1.-nv,5.))*ao*.7*coat*smoothstep(-.1,.05,R.y);
   c+=alb*vec3(.10,.42,.36)*uUse*ao*.55*smoothstep(-.1,.5,dot(n,normalize(vec3(0.,.4,0.)-0.*l+uLampD*.6)))*smoothstep(.5,.0,abs(l.x));vec3 K,q=lureL(vP,K);c+=alb*q*max(dot(n,K),0.)*.5+vec3(1.,.88,.68)*alb*beam(vP);gl_FragColor=vec4(c+em,1.);}` };

// ---------------------------------------------------------------- picture finishing
export const DOWN = `precision highp float;varying vec2 vU;uniform sampler2D a0;uniform vec2 uPx;void main(){vec4 c=texture2D(a0,vU)*4.;for(int i=0;i<4;i++)c+=texture2D(a0,vU+uPx*vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.));gl_FragColor=min(c/8.,vec4(30.));}`;
export const UP = `precision highp float;varying vec2 vU;uniform sampler2D a0,a1;uniform vec2 uPx;void main(){vec4 c=vec4(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)c+=texture2D(a0,vU+uPx*vec2(x,y))*float((2-abs(x))*(2-abs(y)));gl_FragColor=texture2D(a1,vU)*.55+c/16.*.75;}`;
export const FINAL = `precision highp float;varying vec2 vU;uniform sampler2D a0,a1,tNoise,tFoam,tD;uniform vec2 uRes,uNF;uniform float uT,uSheet,uUnder,uNight,uFear,uExpo,uDrops,uFade,uCine;uniform vec3 uFw;uniform vec3 uUpv;uniform float uTan;
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
float h1(vec2 p){uvec2 q=uvec2(ivec2(floor(p)))*uvec2(1597334673u,3812015801u);uint n=(q.x^q.y)*1597334673u;n^=n>>15;return float(n*2798796415u)/4294967295.;}
void main(){float asp=uRes.x/uRes.y;vec2 u=vU;float soft=0.;vec2 p=vec2(vU.x*asp,vU.y);
 if(uSheet>.01){vec2 a=texture2D(tNoise,vec2(p.x*.6,p.y*.17+uT*.5)).xy,b=texture2D(tNoise,vec2(p.x*1.5+a.x*.2,p.y*.35+uT*.9)).xy;vec2 g=a+b-1.;u+=g*vec2(.10,.06)*uSheet*uSheet;soft=uSheet*(.3+abs(g.x)*2.);}
 for(int k=0;k<3;k++){float s=float(k)*4.+5.;vec2 q=p*s,i=floor(q);float r=h1(i+float(k)*17.),bt=uT*.25+r*9.,li=fract(bt),id=h1(i+floor(bt)+3.);if(id>uDrops*(.35-.08*float(k)))continue;vec2 c=vec2(.3+.4*h1(i+floor(bt)),.65-.35*li*li),d=fract(q)-c;d.y*=.85;float R=(.07+.13*id/max(uDrops*.35,.01))*(1.-li*.4),o=length(d);if(o<R){float w=sqrt(1.-o*o/(R*R));u-=d/s*(.9*(1.-w)+.18)*vec2(1./asp,1.)*smoothstep(1.,.8,li);soft=max(soft,.12);}}
 if(uUnder>.01){u+=(texture2D(tNoise,vU*.35+vec2(uT*.2,-uT*.13)).xy-.5)*.03*uUnder;soft=max(soft,.35*uUnder);}
 u=clamp(u,.001,.999);vec3 c=texture2D(a0,u).rgb,bl=texture2D(a1,u).rgb;c=mix(c,bl,clamp(.075+soft*.45,0.,.85));
 if(uUnder>.01){float z=texture2D(tD,u).r,dz=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));vec2 n=(u*2.-1.)*vec2(uTan*asp,uTan);vec3 rd=normalize(uFw+normalize(cross(uFw,uUpv))*n.x+uUpv*n.y);float fog=1.-exp(-min(dz,200.)*.058),lift=pow(clamp(rd.y*.55+.5,0.,1.),2.6);float sh=texture2D(tNoise,vec2(atan(rd.x,rd.z)*.9,uT*.03)).x;vec3 deep=mix(vec3(.0006,.0034,.0048),vec3(.022,.095,.098)*(.5+.9*sh),lift)*mix(1.,.40,uNight);float bu=texture2D(tFoam,vU*vec2(asp,1.)*.8-vec2(0.,uT*.3)).y;c=mix(c,mix(c*vec3(.14,.45,.48),deep,fog)+vec3(.05,.10,.10)*smoothstep(.84,.98,bu)*.35*lift,uUnder);}
 float v=length((vU-.5)*vec2(1.,.82));c*=1.-(.42+.26*uFear)*smoothstep(.26-.08*uFear,.80,v);c*=uExpo;float y=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(y),c,1.02-.22*uFear);c*=mix(vec3(1.),vec3(.86,.97,1.03),max(uNight,uFear*.6));c=pow(film(c*.85),vec3(1./2.2));c*=1.-uFade;c+=(h1(gl_FragCoord.xy+floor(fract(uT)*97.)*vec2(113.,57.))-.5)*.028;gl_FragColor=vec4(c,1.);}`;
