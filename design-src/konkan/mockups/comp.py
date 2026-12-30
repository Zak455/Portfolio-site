# put moving pages on the rendered laptop and phone screens (perspective warp, linear light)
import cv2,json,numpy as np,subprocess,sys
from concurrent.futures import ProcessPoolExecutor
A='../art/';W='REPO/src/assets/img/work/'
SW,SH=2400,1500;OW,OH=1200,750;FPS=30;N=240
lin=lambda x:np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4).astype(np.float32)
LUT=lin(np.arange(256)/255.)
enc=(np.clip(np.where(np.linspace(0,1,4096)<=.0031308,np.linspace(0,1,4096)*12.92,1.055*np.linspace(0,1,4096)**(1/2.4)-.055),0,1)*255+.5).astype(np.uint8)
def rd(p,w=None):
    from PIL import Image
    im=Image.open(p).convert('RGB')
    if w:im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
    return np.asarray(im)[:,:,::-1].copy()
def ease(t):t=min(1,max(0,t));return t*t*t*(t*(6*t-15)+10)
def page(im,vh,stops):
    H=im.shape[0]-vh
    def f(i):
        t=i/N;y=0;pr=0
        for a,b,p in stops:
            y+=(min(H,p*H if p<=1 else p)-pr)*ease((t-a)/(b-a));pr=min(H,p*H if p<=1 else p)
        y=min(H,max(0,y));k=int(y);fr=y-k
        x=im[k:k+vh].astype(np.float32)
        if fr>.01 and k+vh<im.shape[0]:x=x*(1-fr)+im[k+1:k+1+vh]*fr
        return x.astype(np.uint8)
    return f
def slides(ims):
    n=len(ims);L=N/n
    def f(i):
        k=int(i//L);t=(i-k*L)/L;e=ease((t-.8)/.2);w=ims[0].shape[1]
        if e<=0:return ims[k]
        s=int(round(e*w));return np.concatenate([ims[k][:,s:],ims[(k+1)%n][:,:s]],1)
    return f
ST=[(.1,.26,.36),(.38,.54,.7),(.74,.96,0)]
def srcs(k):
    if k in 'vkzsp':
        d=rd(A+f'full-{k}-d.png',1320);m=rd(A+f'full-{k}-m.png',430);vd,vm=825,round(430*14.5/6.7)
        cap=lambda im,v:im[:min(im.shape[0],v+v*3)]
        return page(cap(d,vd),vd,ST),page(cap(m,vm),vm,[(.13,.29,.36),(.42,.57,.7),(.74,.96,0)]),(1320,825),(430,vm)
    vm=round(430*14.5/6.7)
    if k=='o':
        L=[]
        for n in('dashboard-overview','dashboard-access-history','shift-roster','visitor-setup'):
            im=rd(W+'optispaces/'+n+'.webp',1320);c=np.full((825,1320,3),255,np.uint8);y=(825-im.shape[0])//2
            c[y:y+im.shape[0]]=im;c[:y]=im[0:1];c[y+im.shape[0]:]=im[-1:];L.append(c)
        return slides(L),page(rd(A+'full-o-m.png',430)[:vm],min(vm,rd(A+'full-o-m.png',430).shape[0]),ST),(1320,825),(430,min(vm,rd(A+'full-o-m.png',430).shape[0]))
    L=[rd(W+n,1320)[:825] for n in('dread-fathom/maw.webp','hearthwild/cook.webp','aetherbound/village.webp','hearthwild/title.webp')]
    def cr(n,cx):
        im=rd(W+n,None);h=im.shape[0];w=int(h*430/vm);x=int(cx*im.shape[1]-w/2);return cv2.resize(im[:,x:x+w],(430,vm),interpolation=cv2.INTER_AREA)
    P=[cr('dread-fathom/ribandar.webp',.4),cr('hearthwild/title.webp',.66),cr('aetherbound/village.webp',.5),cr('dread-fathom/pier.webp',.5)]
    return slides(L),slides(P),(1320,825),(430,vm)
def run(k):
    cv2.setNumThreads(2)
    up=lambda p:LUT[cv2.resize(cv2.imread(p),(SW,SH),interpolation=cv2.INTER_CUBIC)]
    base=up(f'out/off-{k}.png');dif=np.clip((up('out/on.png')-up('out/off-v.png')).min(2)/.72,0,1)
    q=json.load(open('out/quad.json'));fd,fm,sd,sm=srcs(k);S=[]
    for key,f,(w,h) in(('d',fd,sd),('m',fm,sm)):
        dst=np.float32([(x*SW,y*SH) for x,y in q[key]]);M=cv2.getPerspectiveTransform(np.float32([(0,0),(w,0),(w,h),(0,h)]),dst)
        pm=np.zeros((SH,SW),np.uint8);cv2.fillConvexPoly(pm,np.int32(np.round(dst)),255);pm=cv2.dilate(pm,np.ones((5,5)))/255.
        x0,y0=np.maximum(dst.min(0)-6,0).astype(int);x1,y1=(dst.max(0)+6).astype(int)
        T=np.float64([[1,0,-x0],[0,1,-y0],[0,0,1]])@M;a=(dif*pm)[y0:y1,x0:x1,None].astype(np.float32);S.append((f,T,a,(x0,y0,x1,y1)))
    out=f'out/mov-{k}.mp4'
    p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{OW}x{OH}','-r',str(FPS),'-i','-','-an','-c:v','libx264','-preset','slow','-crf','25','-pix_fmt','yuv420p','-threads','2','-movflags','+faststart',out],stdin=subprocess.PIPE)
    for i in range(N):
        c=base.copy()
        for f,T,a,(x0,y0,x1,y1) in S:
            t=cv2.warpPerspective(f(i),T,(x1-x0,y1-y0),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
            c[y0:y1,x0:x1]=c[y0:y1,x0:x1]*(1-.35*a)+LUT[t]*a
        z=1.03-.03*np.cos(2*np.pi*i/N);w,h=SW/z,SH/z;x,y=(SW-w)*.42,(SH-h)*.45
        o=cv2.warpAffine(c,np.float64([[OW/w,0,-x*OW/w],[0,OH/h,-y*OH/h]]),(OW,OH),flags=cv2.INTER_AREA) if False else cv2.resize(cv2.getRectSubPix(c,(int(w),int(h)),(x+w/2,y+h/2)),(OW,OH),interpolation=cv2.INTER_AREA)
        o=enc[(np.clip(o,0,1)*4095).astype(np.int32)]
        if i==0:cv2.imwrite(f'out/mov-{k}.png',o)
        if i in(60,120):cv2.imwrite(f'out/chk-{k}-{i}.png',o)
        p.stdin.write(o.tobytes())
    p.stdin.close();p.wait();return k
if __name__=='__main__':
    with ProcessPoolExecutor(7) as ex:print(list(ex.map(run,sys.argv[1:])))
