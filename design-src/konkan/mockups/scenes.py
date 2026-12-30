import sys,os,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib
arg=sys.argv[sys.argv.index('--')+1:];Q=float(arg[0]);SP=int(arg[1]);names=arg[2:]
def wood(c=('#3a2012','#6d4022','#8a5a33')):
    return ramp(mat(r=.42),[(.3,c[0]),(.7,c[2]),(.5,c[1])],(.35,5,1),1.6,10,1.2,.12)
def wall(c,c2,b=.35):
    return ramp(mat(r=.9),[(.35,c),(.65,c2)],(1,1,1),.35,12,.3,b)
def menus():
    world('#bcd6e6',.45)
    t=wood()
    for i in range(-4,5): at(box(60,4.3,.5,t,.06),(random.uniform(-9,9),i*4.4,-.27))
    def bend(k):return lambda u,v:.02+k*(u*u)*.5+.12*k*(1-v)**2
    at(grid(9,14,24,24,mat(r=.55,img='v-front.png'),bend(.5),.05),(-6.2,.4,.06),(0,0,9))
    at(grid(9,14,24,24,mat(r=.55,img='v-in.png'),bend(.35),.05),(4.6,-1.2,.08),(0,0,-6))
    # table tent
    tm=mat(r=.5,img='v-tent.png');bk=mat('#e0452b',.5)
    at(grid(5.4,7,1,1,tm,thick=.06),(13.2,4.9,3.35),(74,0,-28))
    at(grid(5.4,7,1,1,bk,thick=.06),(14.0,6.5,3.35),(74,0,152))
    # glass of solkadhi
    st=mat('#cfd3d6',.2,metal=1)
    at(lathe([(0,0),(1.35,0),(1.4,.15),(1.75,4.6),(1.9,4.72),(1.72,4.74),(1.6,4.5),(1.45,3.9),(0,3.9)],st),(-13.4,5.6,0));at(lathe([(0,4.1),(1.52,4.1)],mat('#f7a9ba',.3)),(-13.4,5.6,0))
    sun((.62,-.42,-.72),4.3,1.8);frond((-40,20,24),(1,-.2,-.02),24,3,24);area((-20,-20,30),(0,0,0),2600,20,'#fff4e4')
    cam((1.2,-20,25.5),(.2,.2,.2),38,5.6)
def sign():
    world('#33456f',.9)
    # laterite blocks
    R=random.Random(4);cols=[ramp(mat(r=.95),[(.35,a),(.65,b)],(1,1,1),1.6,12,0,.9) for a,b in(('#6d2a18','#9a4526'),('#7a3219','#a8522f'),('#5f2415','#8c3d22'))]
    for r in range(-6,8):
        for i in range(-9,10):
            x=i*5.2+(2.6 if r%2 else 0);at(box(5.05,1,2.5,R.choice(cols),.12,2),(x+R.uniform(-.04,.04),.6+R.uniform(-.06,.06),r*2.65))
    at(box(120,1,60,mat('#5d4a3e',.95),0),(0,.75,0))
    # sign box
    at(box(34.8,1.1,8.6,mat('#0a2f31',.35),.1),(0,-.62,5));at(grid(34,7.93,1,1,mat(r=.4,img='v-sign.png')),(0,-1.2,5),(90,0,0))
    # goosenecks
    br=mat('#1a1a1a',.35,metal=1)
    for x in(-12,0,12):
        c=bpy.data.curves.new('c','CURVE');c.dimensions='3D';c.bevel_depth=.13;s=c.splines.new('BEZIER');s.bezier_points.add(2)
        for p,q in zip(s.bezier_points,[(x,0,11.2),(x,-2.6,13),(x,-4.2,11.6)]):p.co=q;p.handle_left_type=p.handle_right_type='AUTO'
        o=bpy.data.objects.new('c',c);bpy.context.collection.objects.link(o);c.materials.append(br)
        at(lathe([(.15,1.1),(.35,1),(1.35,0),(1.25,0),(.3,.9)],br),(x,-4.3,10.6),(-38,0,0))
        at(lathe([(0,.3),(.4,.3),(.42,.6),(0,.9)],mat('#ffd9a0',emit=30)),(x,-4.25,10.55),(-38,0,0))
        l=bpy.data.lights.new('sp','SPOT');l.energy=4200;l.spot_size=math.radians(100);l.spot_blend=.8;l.color=hexc('#ffcf94')[:3];l.shadow_soft_size=.4;o=bpy.data.objects.new('sp',l);bpy.context.collection.objects.link(o);o.location=(x,-4.4,10.3);o.rotation_euler=(Vector((x,-.8,3))-o.location).to_track_quat('-Z','Y').to_euler()
    # doorway and windows below
    warm=mat('#ffb65c',emit=1.05);tm=mat('#0f5c5a',.45)
    for x,w in((-10.5,8),(10.5,8)):
        at(box(w,.4,9,warm,0),(x,.02,-6));
        for dx in(-w/2,0,w/2):at(box(.45,.8,9.4,tm,.05),(x+dx,-.2,-6))
        for dz in(-1.4,-5.9,-10.6):at(box(w+.45,.8,.45,tm,.05),(x,-.2,dz))
    cu=mat('#fbe3bd',.9,emit=.42)
    for x in(-10.5,10.5):
        for h in(-1,1):at(grid(3.6,4.4,60,1,cu,lambda u,v:.16*math.sin(u*34)),(x+h*2,-.35,-8.2),(90,0,0))
        at(box(8,.1,.1,mat('#5a3a1a',.4,metal=1),0),(x,-.45,-6))
    for x in(-12.4,-8.6,8.6,12.4):at(lathe([(.1,1.1),(.9,0),(.8,0)],mat('#e0452b',.5)),(x,-.42,-3.6));at(box(.05,.05,2.2,mat('#111111',.5),0),(x,-.42,-2))
    at(box(6,.4,13,warm,0),(0,.02,-8));
    for dx in(-3,0,3):at(box(.6,.9,13,tm,.05),(dx,-.2,-8))
    at(box(6.6,.9,.6,tm,.05),(0,-.2,-1.5))
    area((-30,-40,30),(0,0,0),17000,30,'#8fa8e6');area((20,-30,-10),(0,0,-4),3000,16,'#ffb673')
    cam((-15,-46,-4),(-.2,0,2.4),35,0)
def bag(m,plain,w=7.6,d=4.4,h=10.8,seed=1):
    R=random.Random(seed);N=26;v=[];f=[];uv=[]
    # front/back skins with soft folds, pinched at the top
    def ring(t):
        k=1-.0*t;dd=d*(1-max(0,(t-.55)/.45)**1.4*.93);pts=[]
        for i in range(N+1):pts.append(((i/N-.5)*w,-dd/2))
        return dd
    for s in(-1,1):
        o0=len(v)
        for j in range(N+1):
            t=j/N;dd=ring(t)
            for i in range(N+1):
                u=i/N;wr=.09*math.sin(u*9+t*5+seed)*math.sin(t*3.1)+.05*math.sin(t*17+u*4*s);edge=min(1,min(u,1-u)*8)
                zz=t*h+(.14*(i%2) if j==N else 0);v.append(((u-.5)*w,s*(dd/2+wr*edge),zz));uv.append((u,t))
        for j in range(N):
            for i in range(N):
                a=o0+j*(N+1)+i;q=(a,a+1,a+N+2,a+N+1);f.append(q if s<0 else q[::-1])
    o=mesh('bag',v,f,m,uv,True)
    sv=[];sf=[]
    for x in(-w/2,w/2):
        b=len(sv)
        for j in range(N+1):
            dd=ring(j/N);fold=dd*.0+(d-dd)*.32;sgn=-1 if x>0 else 1
            sv+=[(x,-dd/2,j/N*h),(x+sgn*min(1.5,fold+.12),0,j/N*h),(x,dd/2,j/N*h)]
        for j in range(N):
            a=b+j*3;sf+=[(a,a+1,a+4,a+3),(a+1,a+2,a+5,a+4)]
    s=mesh('sd',sv,sf,plain,None,True);s.parent=o;return o
def cup(m,lid,s=1):
    o=lathe([(1.25*s,0),(1.75*s,5.1*s)],m);p=lathe([(0,.03),(1.24*s,.03),(1.25*s,0)],m);p.parent=o
    for x in o.data.uv_layers[0].data:x.uv=(x.uv[0]*1.0,x.uv[1])
    l=lathe([(1.86*s,5.0*s),(1.88*s,5.25*s),(1.72*s,5.3*s),(1.66*s,5.85*s),(1.5*s,5.95*s),(1.4*s,5.72*s),(0,5.72*s)],lid);l.parent=o;return o
def pack():
    world('#fff3df',.55)
    c=mat('#ff9fb2',.75);v=[];f=[]
    n=24
    prof=[(-40,0),(6,0)]+[(6+8*math.sin(a/n*math.pi/2),8-8*math.cos(a/n*math.pi/2)) for a in range(1,n+1)]+[(14,60)]
    for y,z in prof:v+=[(-70,y,z),(70,y,z)]
    for i in range(len(prof)-1):f.append((2*i,2*i+1,2*i+3,2*i+2))
    mesh('cyc',v,f,c,None,True)
    kr=mat('#ffc21f',.7,bump=.08,bs=3)
    at(bag(mat(r=.7,img='k-bag.png',bump=.08,bs=3),kr),(-6.4,1.4,0),(0,0,12))
    # box with lid
    wh=mat('#fff6ea',.6);at(box(8.6,8.6,3,mat('#26150b',.6),.05),(3.6,.4,1.5),(0,0,-16))
    at(box(9,9,1.15,mat('#ffb0bf',.6),.06),(3.6,.4,3.1),(0,0,-16));at(grid(8.94,8.94,1,1,mat(r=.6,img='k-box.png')),(3.6,.4,3.69),(0,0,-16))
    sl=mat(r=.6,img='k-cup.png');ld=mat('#1b1411',.35)
    at(cup(sl,ld),(11.8,-1.6,0),(0,0,160));at(cup(sl,ld,.82),(-.7,-6.2,0),(0,0,181))
    # sticker blade leaning
    sun((.55,.62,-.8),2.5,3,'#fff1dc');area((-14,-18,22),(0,0,3),1900,12,'#fff4e2')
    cam((1.6,-33,13.5),(1.7,0,4.9),43,0)
def bread(n):
    pass
def blade():
    world('#cfe4f0',.55)
    at(box(120,1,80,wall('#f3efe4','#ffffff',.25),0),(0,.5,0))
    bl=mat('#1a1512',.35,metal=1);
    o=lathe([(0,-.28),(5,-.28),(5.12,-.2),(5.12,.2),(5,.28),(0,.28)],mat('#ffc21f',.35));at(o,(0,-6.6,0),(90,0,0));o.rotation_euler=(math.radians(90),0,math.radians(74))
    f=lathe([(0,0),(4.98,0)],mat(r=.35,img='k-blade.png'))
    for lp in f.data.loops:
        c=f.data.vertices[lp.vertex_index].co;f.data.uv_layers[0].data[lp.index].uv=(.5+c.x/9.96,.5+c.y/9.96)
    P=Euler((math.radians(90),0,math.radians(-74+0)),'XYZ');f.rotation_euler=P;n=P.to_matrix()@Vector((0,0,1));f.location=Vector((0,-6.6,0))+n*.29
    o.rotation_euler=P
    d=Vector((n.y,-n.x,0));d=d if d.y<0 else -d
    c=Vector((0,-6.6,0))
    at(box(.35,13.4,.35,bl,.05),(0,-6.4,6.2));at(box(1.4,.3,3.6,bl,.05),(0,-.15,6.2))
    for y in(-4.2,-9):at(box(.12,.12,1.7,bl,0),(0,y,5.4))
    sun((.72,.55,-.62),4,.9);frond((-34,-14,22),(1,.2,-.25),30,7);frond((-30,-22,8),(1,.35,.1),24,9)
    # shutters
    g=mat('#1d6a63',.5)
    for x in(13,19.4):
        at(box(6,.5,16,g,.08),(x,-.2,-3))
        for i in range(18):at(box(4.8,.35,.62,g,.04),(x,-.45,-9.8+i*.8),(28,0,0))
    cam((-19,-24,-3.4),(2.4,-3,1),41,5.6,28)
def posters():
    world('#bcd3e4',.5)
    at(box(120,1,80,wall('#1f6f6d','#2f8b86',.4),0),(0,.5,0))
    R=random.Random(2)
    def pin(img,x,z,rz,w=10.8,h=13.5):
        at(grid(w,h,20,20,mat(r=.6,img=img),lambda u,v:.03+.22*(abs(u-.5)*2)**4*(1-v)*1.3,.03),(x,-.05,z),(90,0,0)).rotation_euler=(math.radians(90),math.radians(rz),0)
        for sx in(-1,1):
            t=at(grid(1.9,.75,1,1,mat('#f2ead2',.6)),(x+sx*w*.44,-.3,z+h*.47));t.rotation_euler=(math.radians(90),math.radians(rz+sx*38),0)
    pin('v-fly.png',-12.4,.4,-1.4);pin('k-post.png',0,-.3,.8);pin('v-front.png',12,.5,-.7,9,14)
    sun((.6,.62,-.55),4,1);frond((-46,-30,34),(1,.1,-.3),34,11);frond((-14,-34,40),(.7,.2,-.5),26,12)
    cam((-6,-40,-1.5),(-.2,0,.1),37,0)
def tile():
    world('#cfe0ea',.55)
    at(box(120,1,80,wall('#e9c98f','#f7dca8',.35),0),(0,.5,0))
    img=mat(r=.12,img='z-tile.png',coat=.6);W,H=15,10
    at(box(15.9,.5,10.9,mat('#e9e4d8',.8),.06),(0,-.1,0))
    for i in range(3):
        for j in range(2):
            o=box(4.94,4.94,.35,img,.09,4);me=o.data;L=me.uv_layers[0]
            for p in me.polygons:
                for li in p.loop_indices:
                    c=me.vertices[me.loops[li].vertex_index].co;L.data[li].uv=((i*5+2.5+c.x)/W,(j*5+2.5+c.y)/H)
            at(o,(-5+i*5,-.42,-2.5+j*5),(90,0,0));o.rotation_euler.x+=random.uniform(-.004,.004);o.rotation_euler.z=random.uniform(-.004,.004)
    # climbing jasmine: leaves and flowers
    R=random.Random(6);lf=[mat(c,.4) for c in('#2f6b3f','#3f8250','#25573a')];wf=mat('#ffffff',.5,emit=.28);yl=mat('#f2c14b',.5)
    def leaf(p,s,m):
        v=[];f=[];n=8
        for i in range(n+1):
            t=i/n;w=s*.34*math.sin(math.pi*t)**.8;v+=[(-w,t*s,.08*s*math.sin(t*3)),(0,t*s,0),(w,t*s,.08*s*math.sin(t*3))]
        for i in range(n):a=i*3;f+=[(a,a+1,a+4,a+3),(a+1,a+2,a+5,a+4)]
        o=mesh('lf',v,f,m,None,True);o.location=p;o.rotation_euler=(math.radians(90+R.uniform(-45,45)),R.uniform(0,6.28),R.uniform(-.5,.5));return o
    def flower(p,s):
        for k in range(5):
            o=leaf(p,s,wf);o.rotation_euler=Euler((math.radians(72),0,0));o.rotation_euler=(Euler((0,k*1.2566+R.uniform(0,.1),0)).to_matrix()@Euler((math.radians(18),0,0)).to_matrix()).to_euler()
    for i in range(420):
        a=i/420;x=-13+27*a+R.gauss(0,1.1);z=8.6+1.8*math.sin(a*5)+R.gauss(0,1.25)
        if a<.22:z-=(1-a/.22)*R.uniform(0,15);x-=1
        if abs(x)<8.2 and z<6.1:continue
        leaf((x,-.4-R.random()*1.6,z),R.uniform(1,1.9),R.choice(lf))
    for i in range(34):
        a=R.random();x=-13+27*a;z=8.4+1.8*math.sin(a*5)+R.gauss(0,1.1)
        if a<.2:z-=R.uniform(0,14);x-=1
        if abs(x)<8.4 and z<6.4:continue
        flower((x,-2.3,z),1.0)
    sun((.5,.7,-.62),3.7,1);frond((-32,-22,18),(1,.2,-.2),30,15)
    cam((5,-32,-1),(-.3,0,1.5),42,0)
def devices(tag,bg,floor,d,m,frames=0):
    md=mat(img=d,emit=1.0,r=.2);mm=mat(img=m,emit=1.0,r=.2);iz=lambda q:[x for x in q.node_tree.nodes if x.type=='TEX_IMAGE'][0].image.size
    scroll(md,min(1,.625*iz(md)[0]/iz(md)[1]),frames);scroll(mm,min(1,14.5/6.7*iz(mm)[0]/iz(mm)[1]),frames,6 if frames else 0)
    world(bg,.35)
    c=mat(floor,.35);v=[];f=[];n=24
    prof=[(-60,0),(12,0)]+[(12+10*math.sin(a/n*math.pi/2),10-10*math.cos(a/n*math.pi/2)) for a in range(1,n+1)]+[(22,70)]
    for y,z in prof:v+=[(-90,y,z),(90,y,z)]
    for i in range(len(prof)-1):f.append((2*i,2*i+1,2*i+3,2*i+2))
    mesh('cyc',v,f,c,None,True)
    al=mat('#b9bcc1',.28,metal=1);dk=mat('#0b0b0d',.18);key=mat('#17181a',.5)
    root=bpy.data.objects.new('r',None);bpy.context.collection.objects.link(root)
    b=at(box(30.4,21.2,.7,al,.28,5),(0,0,.42));b.parent=root
    for r in range(5):
        for i in range(14):k=at(box(1.72,1.62,.1,key,.05,2),((i-6.5)*1.92,5.2-r*1.82,.8));k.parent=root
    k=at(box(10.6,1.62,.1,key,.05,2),(0,-3.95,.8));k.parent=root
    k=at(box(11,6,.02,mat('#a9acb2',.22,metal=1),.0),(0,-7.4,.78));k.parent=root
    hinge=bpy.data.objects.new('h',None);bpy.context.collection.objects.link(hinge);hinge.parent=root;hinge.location=(0,10.4,.7);hinge.rotation_euler=(math.radians(-17),0,0)
    s=at(box(30.4,.42,19.8,al,.2,4),(0,0,9.9));s.parent=hinge
    s=at(box(29.9,.06,19.3,dk,.02),(0,-.23,9.95));s.parent=hinge
    s=at(grid(28.8,18,1,1,md),(0,-.28,9.95),(90,0,0));s.parent=hinge
    root.location=(-3.6,1,0);root.rotation_euler=(0,0,math.radians(9))
    # phone, leaning on a small block
    pr=bpy.data.objects.new('p',None);bpy.context.collection.objects.link(pr)
    p=at(box(7.3,.78,15.3,mat('#1a1b1e',.25,metal=1),.36,6),(0,0,7.65));p.parent=pr
    def rr(w,h,r,mt,y):
        pts=[];
        for cx,cz,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
            for i in range(13):a=math.radians(a0+i*7.5);pts.append((cx+r*math.cos(a),0,cz+r*math.sin(a)))
        o=mesh('rr',pts,[tuple(range(len(pts)))],mt,[(x/w+.5,z/h+.5) for x,_,z in pts]);o.location=(0,y,7.65);o.parent=pr
        return o
    rr(7.1,15.1,1.1,dk,-.396);rr(6.7,14.5,.95,mm,-.402);rr(1.9,.55,.27,dk,-.408).location.z=14.3
    pr.location=(15.4,-5.2,.05);pr.rotation_euler=(math.radians(-12),0,math.radians(-13))
    area((-24,-20,34),(0,0,4),6000,16,'#fff1df');area((34,-6,20),(0,0,6),2600,10,'#ffffff')
    c=cam((4.2,-62,19),(1.2,0,8.2),47,0)
    if frames:
        for i in range(0,5):
            a=i/4*2*math.pi;p=Vector((4.2+5*math.sin(a),-62+3*math.cos(a)-3,19+1.2*math.sin(a)));c.location=p;c.rotation_euler=(Vector((1.2,0,8.2))-p).to_track_quat('-Z','Y').to_euler();f=1+i/4*frames
            c.keyframe_insert('location',frame=f);c.keyframe_insert('rotation_euler',frame=f)
def tv():
    world('#6b5646',.8)
    at(box(120,1,80,wall('#11494c','#0d3c3f',.3),0),(0,.5,0))
    at(box(26.6,.9,15.2,mat('#0a0a0b',.25),.15),(0,-.9,3));at(grid(25.6,14.4,1,1,mat(img='tv.png',emit=1.25,r=.2)),(0,-1.37,3),(90,0,0))
    # counter
    at(box(80,9,1.1,wood(('#5a3218','#8a5630','#b07a48')),.08),(0,-7,-10.6));at(box(78,8,16,mat('#e0452b',.5),.05),(0,-6.6,-19.3))
    sl=mat(r=.6,img='k-cup.png')
    st=mat('#cfd3d6',.2,metal=1)
    for x in(-17,-13):at(lathe([(0,0),(1.35,0),(1.4,.15),(1.75,4.6),(1.9,4.72),(1.72,4.74),(1.6,4.5),(1.45,3.9),(0,3.9)],st),(x,-7.4,-10.05))
    at(grid(5.4,7,1,1,mat(r=.5,img='v-tent.png'),thick=.06),(15.6,-8.2,-6.8),(76,0,-14));at(grid(5.4,7,1,1,mat('#e0452b',.5),thick=.06),(16,-6.6,-6.8),(76,0,166))
    # pendant lamps
    for x in(-19.5,19.5):
        at(box(.08,.08,30,mat('#111111',.5),0),(x,-7,24.5));at(lathe([(.3,2.4),(.6,2.2),(2.7,0),(2.55,0),(.5,2)],mat('#f7b733',.35)),(x,-7,7.4));at(lathe([(0,.1),(.7,.2),(.8,.9),(0,1.5)],mat('#ffe0ae',emit=26)),(x,-7,7.4))
        l=bpy.data.lights.new('p','POINT');l.energy=1500;l.color=hexc('#ffcf94')[:3];l.shadow_soft_size=.8;o=bpy.data.objects.new('p',l);bpy.context.collection.objects.link(o);o.location=(x,-7,6.9)
    area((0,-44,24),(0,0,-6),11000,24,'#ffe0bd')
    cam((-9,-48,-1.5),(.2,-1,-1.2),37,0)
def room():
    world('#f4e3cf',.5)
    fl=ramp(mat(r=.3,coat=.35),[(.35,'#8f2c1a'),(.65,'#b34226')],(1,1,1),.5,10,.4,.05);at(box(90,90,1,fl,0),(0,0,-.5))
    gr=mat('#6d2114',.8)
    for i in range(-3,4):at(box(90,.07,.02,gr,0),(0,i*11+3,.005));at(box(.07,90,.02,gr,0),(i*11-4,0,.005))
    at(grid(10.5,14.7,24,24,mat(r=.6,img='z-card.png'),lambda u,v:.03+.5*max(0,u-.55)**2,.05),(-7.6,.6,.06),(0,0,10))
    br=mat('#d8a64a',.22,metal=1)
    def key(x,y,rz):
        r=bpy.data.objects.new('k',None);bpy.context.collection.objects.link(r)
        L=[]
        bpy.ops.mesh.primitive_torus_add(major_radius=.95,minor_radius=.2,major_segments=48);L.append(at(bpy.context.object,(0,0,.22)))
        L.append(at(box(.36,3.6,.36,br,.1),(0,2.65,.22)))
        for d,w in((3.3,1.0),(4.05,.8)):L.append(at(box(w,.42,.26,br,.05),(w/2,d,.22)))
        for o in L:
            if not o.data.materials:o.data.materials.append(br)
            for p in o.data.polygons:p.use_smooth=True
            o.parent=r
        r.location=(x,y,0);r.rotation_euler=(0,0,math.radians(rz))
    for img,x,y,rz in(('z-fob1.png',1.4,.6,-7),('z-fob2.png',7.6,-1.4,6),('z-fob3.png',13.4,1.5,-12)):
        W,H=4.7,7.14;pts=[(-W/2,-H/2),(W/2,-H/2)]+[(W/2*math.cos(math.radians(a)),H/2-W/2+W/2*math.sin(math.radians(a))) for a in range(0,181,6)]
        n=len(pts);v=[(a,b,.34) for a,b in pts]+[(a,b,0) for a,b in pts];side=mat('#f3ead8',.5)
        o=mesh('fob',v,[tuple(range(n))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)],mat(r=.35,img=img,coat=.4),[(a/W+.5,b/H+.5) for a,b in pts]*2);o.data.materials.append(side)
        for p in o.data.polygons[1:]:p.material_index=1
        at(o,(x,y,.02),(0,0,rz));m=o.matrix_basis;a=math.radians(rz)
        P=lambda u,w:(x+u*math.cos(a)-w*math.sin(a),y+u*math.sin(a)+w*math.cos(a))
        hx,hy=P(0,2.95);at(lathe([(0,0),(.34,0)],mat('#3a1008',.8)),(hx,hy,.365));
        bpy.ops.mesh.primitive_torus_add(major_radius=.95,minor_radius=.08,major_segments=64);t=bpy.context.object;t.data.materials.append(br);cx,cy=P(.05,3.7);at(t,(cx,cy,.42),(12,0,rz))
        kx,ky=P(.35,5.0);key(kx,ky,rz-24)
    sun((.6,-.45,-.7),3.6,1.6);frond((-36,24,24),(1,-.25,-.02),25,3,24);area((-16,-22,30),(0,0,0),1800,20,'#fff4e4')
    cam((2.2,-20,25),(1.7,.9,.2),36,6.3)
def scroll(m,frac,frames,phase=0):
    # window of the page shown on screen; frac = visible part of the image height
    n=m.node_tree.nodes;l=m.node_tree.links;t=[x for x in n if x.type=='TEX_IMAGE'][0];uv=n.new('ShaderNodeTexCoord');mp=n.new('ShaderNodeMapping')
    l.new(uv.outputs['UV'],mp.inputs[0]);l.new(mp.outputs[0],t.inputs[0]);mp.inputs['Scale'].default_value=(1,frac,1);L=mp.inputs['Location']
    top=1-frac;end=max(0,top-min(top,frac*2.1))
    if not frames:L.default_value=(0,top,0);return
    for f,v in((1,top),(int(frames*.14)+phase,top),(int(frames*.46)+phase,end),(int(frames*.6)+phase,end),(int(frames*.9)+phase,top),(frames+1,top)):
        L.default_value=(0,v,0);L.keyframe_insert('default_value',index=1,frame=f)
C='WORK/cap/'
S={'room':room,'menus':menus,'sign':sign,'pack':pack,'blade':blade,'posters':posters,'tile':tile,'tv':tv,
}
D={'v':('#ffd9a0','#e0452b'),'k':('#ffe6ec','#ff9fb2'),'z':('#dff0e8','#2c6b52'),'s':('#ffe9cf','#f2b431'),'p':('#ffe0d2','#1c2f7a'),'o':('#dcecff','#46b8ae')}
for k,(a,b) in D.items():
    S['dev-'+k]=lambda k=k,a=a,b=b:devices(k,a,b,f'full-{k}-d.png',f'full-{k}-m.png')
    S['mov-'+k]=lambda k=k,a=a,b=b:devices(k,a,b,f'full-{k}-d.png',f'full-{k}-m.png',192)
for n in names:
    t=time.time();random.seed(3);reset();S[n]()
    if n.startswith('mov'):
        s=bpy.context.scene;s.frame_start=1;s.frame_end=192;s.render.fps=24;s.render.resolution_x=1200;s.render.resolution_y=750;s.cycles.samples=SP;s.render.use_persistent_data=True
        s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=94;s.render.filepath=OUT+n+'/f';bpy.ops.render.render(animation=True)
    else: go(n,q=Q,spp=SP)
    print('TIME',n,round(time.time()-t,1),flush=True)
