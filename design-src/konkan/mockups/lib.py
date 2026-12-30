import bpy,math,random,sys
from mathutils import Vector,Euler
A='WORK/art/'
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene;s.render.engine='CYCLES'
    p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices()
    for d in p.devices:d.use=d.type=='OPTIX'
    s.cycles.device='GPU';s.cycles.use_denoising=True;s.cycles.denoiser='OPENIMAGEDENOISE'
    s.view_settings.view_transform='Khronos PBR Neutral'
    w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True
    return s
def hexc(h):
    h=h.lstrip('#');f=lambda c:(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4)
    return tuple(f(int(h[i:i+2],16)/255) for i in(0,2,4))+(1,)
def world(c,s):
    b=bpy.context.scene.world.node_tree.nodes['Background'];b.inputs[0].default_value=hexc(c);b.inputs[1].default_value=s
def mat(c='#ffffff',r=.6,img=None,metal=0,emit=0,bump=0,bs=40,trans=0,coat=0):
    m=bpy.data.materials.new('m');m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF']
    b.inputs['Base Color'].default_value=hexc(c);b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=metal
    b.inputs['Transmission Weight'].default_value=trans;b.inputs['Coat Weight'].default_value=coat
    if img:
        t=n.new('ShaderNodeTexImage');t.image=bpy.data.images.load(img if ':' in img else A+img);t.extension='EXTEND'
        if emit:
            l.new(t.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=emit;b.inputs['Base Color'].default_value=(0,0,0,1)
        else:l.new(t.outputs[0],b.inputs['Base Color'])
    elif emit:
        b.inputs['Emission Color'].default_value=hexc(c);b.inputs['Emission Strength'].default_value=emit
    if bump:
        z=n.new('ShaderNodeTexNoise');z.inputs['Scale'].default_value=bs;z.inputs['Detail'].default_value=8
        co=n.new('ShaderNodeTexCoord');l.new(co.outputs['Object'],z.inputs['Vector'])
        u=n.new('ShaderNodeBump');u.inputs['Strength'].default_value=bump;u.inputs['Distance'].default_value=.05;l.new(z.outputs[0],u.inputs['Height']);l.new(u.outputs[0],b.inputs['Normal'])
    return m
def ramp(m,cols,scale=(1,1,1),ns=3,det=8,dist=0,bump=.15):
    n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF']
    co=n.new('ShaderNodeTexCoord');mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=scale
    z=n.new('ShaderNodeTexNoise');z.inputs['Scale'].default_value=ns;z.inputs['Detail'].default_value=det;z.inputs['Distortion'].default_value=dist
    r=n.new('ShaderNodeValToRGB');e=r.color_ramp.elements
    for i,(p,c) in enumerate(cols):
        if i<2:x=e[i];x.position=p
        else:x=e.new(p)
        x.color=hexc(c)
    l.new(co.outputs['Object'],mp.inputs[0]);l.new(mp.outputs[0],z.inputs[0]);l.new(z.outputs[0],r.inputs[0]);l.new(r.outputs[0],b.inputs['Base Color'])
    u=n.new('ShaderNodeBump');u.inputs['Strength'].default_value=bump;u.inputs['Distance'].default_value=.04;l.new(z.outputs[0],u.inputs['Height']);l.new(u.outputs[0],b.inputs['Normal'])
    return m
def mesh(name,v,f,m=None,uv=None,smooth=False):
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update()
    if uv:
        L=me.uv_layers.new()
        for p in me.polygons:
            for li in p.loop_indices:L.data[li].uv=uv[me.loops[li].vertex_index]
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
    if m:me.materials.append(m)
    if smooth:
        for p in me.polygons:p.use_smooth=True
    return o
def grid(w,h,nx,ny,m,fz=lambda u,v:0,thick=0):
    v=[];uv=[];f=[]
    for j in range(ny+1):
        for i in range(nx+1):
            u,t=i/nx,j/ny;v.append(((u-.5)*w,(t-.5)*h,fz(u,t)));uv.append((u,t))
    for j in range(ny):
        for i in range(nx):
            a=j*(nx+1)+i;f.append((a,a+1,a+nx+2,a+nx+1))
    o=mesh('g',v,f,m,uv,nx>1)
    if thick:
        s=o.modifiers.new('s','SOLIDIFY');s.thickness=thick;s.offset=-1
    return o
def box(x,y,z,m,bev=.02,seg=3):
    bpy.ops.mesh.primitive_cube_add(size=1);o=bpy.context.object;o.scale=(x,y,z);bpy.ops.object.transform_apply(scale=True)
    if m:o.data.materials.append(m)
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=seg
        for p in o.data.polygons:p.use_smooth=True
        b.harden_normals=True if hasattr(b,'harden_normals') else False
    return o
def lathe(pts,m,n=96,uvw=False,capb=False):
    v=[];f=[];uv=[]
    H=[p[1] for p in pts];lo,hi=min(H),max(H)
    for i in range(n+1):
        a=i/n*2*math.pi
        for r,z in pts:v.append((r*math.cos(a),r*math.sin(a),z));uv.append((i/n,(z-lo)/((hi-lo) or 1)))
    k=len(pts)
    for i in range(n):
        for j in range(k-1):
            a=i*k+j;f.append((a,a+k,a+k+1,a+1))
    o=mesh('l',v,f,m,uv,True)
    import bmesh
    b=bmesh.new();b.from_mesh(o.data);bmesh.ops.remove_doubles(b,verts=b.verts,dist=.0004);bmesh.ops.recalc_face_normals(b,faces=b.faces);b.to_mesh(o.data);b.free()
    return o
def at(o,l=(0,0,0),r=(0,0,0)):
    o.location=l;o.rotation_euler=[math.radians(a) for a in r];return o
# iPhone Pro shell, in cm. Corner curve, border and proportions measured from a front-on iPhone Pro image.
PW,PH,PT=7.15,14.96,.825;PB=.239;SW_,SH_=PW-2*PB,PH-2*PB
def iphone(screen):
    r=.222*PW;ex=2.6;N=40;hw,hh=PW/2,PH/2;band=[hh-1.95,-(hh-1.95)];O=[];tag=[]
    def corner(sx,sz,rev):
        q=[]
        for i in range(N+1):
            a=i/N*math.pi/2;q.append((sx*(hw-r+r*math.cos(a)**(2/ex)),sz*(hh-r+r*math.sin(a)**(2/ex))))
        return q[::-1] if rev else q
    side=lambda x,zs:[(x,z) for z in zs]
    O+=side(hw,[band[1]-.03,band[1]+.03,band[0]-.03,band[0]+.03])+corner(1,1,False)+corner(-1,1,True)+side(-hw,[band[0]+.03,band[0]-.03,band[1]+.03,band[1]-.03])+corner(-1,-1,False)+corner(1,-1,True)
    P=[]
    for q in O:
        if not P or (Vector(q)-Vector(P[-1])).length>1e-4:P.append(q)
    if (Vector(P[0])-Vector(P[-1])).length<1e-4:P.pop()
    n=len(P);nor=[]
    for i in range(n):
        t=(Vector(P[(i+1)%n])-Vector(P[i-1])).normalized();nor.append(Vector((-t.y,t.x)))
    # superellipse ends meet straight edges, so the averaged normals stay smooth
    ring=lambda ins,y:[(P[i][0]+nor[i].x*ins,y,P[i][1]+nor[i].y*ins) for i in range(n)]
    def skin(rings,m,cap=False,band_m=None):
        v=[p for R in rings for p in R];f=[];mi=[]
        for k in range(len(rings)-1):
            for i in range(n):
                j=(i+1)%n;f.append((k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i));z0,z1=P[i][1],P[j][1]
                mi.append(1 if band_m and abs(P[i][0])>hw-1e-4 and abs(P[j][0])>hw-1e-4 and any(abs((z0+z1)/2-b)<.01 for b in band) else 0)
        if cap:f.append(tuple(range((len(rings)-1)*n,len(rings)*n)));mi.append(0)
        uv=[(x/SW_+.5,z/SH_+.5) for x,_,z in v];o=mesh('ph',v,f,m,uv,True)
        if band_m:
            o.data.materials.append(band_m)
        for p,i in zip(o.data.polygons,mi):p.material_index=i
        if cap:o.data.polygons[-1].use_smooth=False
        import bmesh
        b=bmesh.new();b.from_mesh(o.data);bmesh.ops.recalc_face_normals(b,faces=b.faces);b.to_mesh(o.data);b.free();return o
    ti=mat('#c9a48c',.24,metal=1);bd=mat('#8d7464',.5,metal=.3);bk=mat('#050506',.12,coat=.6);gap=mat('#0a0908',.6)
    F=-PT/2;e=.085;c=8
    front=[(e*(1-math.sin(a/c*math.pi/2)),F+e*(1-math.cos(a/c*math.pi/2))) for a in range(c+1)]
    R=[ring(i,y) for i,y in [(e+.012,F+.03)]+front+[(i,-y) for i,y in front[::-1]]]
    L=[skin(R,ti,False,bd),skin([ring(e+.004,F+.012),ring(e+.03,F+.012)],gap)]
    L.append(skin([ring(e+.014,F+.02),ring(e+.014,F-.002),ring(e+.022,F-.014),ring(e+.04,F-.02)],bk,True))
    L.append(skin([ring(e,PT/2),ring(e+.02,PT/2+.01)],mat('#b99a86',.45),True))
    s=skin([ring(PB,F-.0212)],screen,True);s.name='phone-screen';L.append(s)
    def pill(w,h,x,z,y,m):
        q=[(x+(w-h)/2*(1 if math.cos(a)>=0 else -1)+h/2*math.cos(a),y,z+h/2*math.sin(a)) for a in [i/48*2*math.pi for i in range(48)]]
        o=mesh('pill',q,[tuple(range(48))],m);L.append(o);return o
    iz=hh-PB-.52
    pill(1.98,.56,0,iz,F-.0224,mat('#000000',.25));pill(.3,.3,.7,iz,F-.0234,mat('#0c1230',.08,coat=1));pill(.13,.13,.7,iz,F-.0240,mat('#27418f',.05,coat=1))
    btn=mat('#c9a48c',.2,metal=1);slot=mat('#5c483c',.5,metal=.6)
    for sx,z,l,w,h in((1,1.95,1.78,.27,.045),(-1,4.55,.72,.27,.045),(-1,2.95,1.25,.27,.045),(-1,1.25,1.25,.27,.045)):
        L.append(at(box(.02,w+.06,l+.06,slot,.01),(sx*hw,0,z)));L.append(at(box(.12,w,l,btn,.05,4),(sx*(hw+h-.06),0,z)))
    L.append(at(box(.012,.31,2.06,slot,.004),(hw,0,-2.1)));L.append(at(box(.02,.25,2.0,mat('#b8937c',.12,metal=1,coat=1),.006),(hw,0,-2.1)))
    root=bpy.data.objects.new('p',None);bpy.context.collection.objects.link(root)
    for o in L:o.parent=root
    return root
def sun(d,e,ang=1.2,c='#fff0d8'):
    l=bpy.data.lights.new('s','SUN');l.energy=e;l.angle=math.radians(ang);l.color=hexc(c)[:3];o=bpy.data.objects.new('s',l);bpy.context.collection.objects.link(o)
    o.rotation_euler=Vector(d).to_track_quat('-Z','Y').to_euler();return o
def area(p,t,e,size=5,c='#ffffff'):
    l=bpy.data.lights.new('a','AREA');l.energy=e;l.size=size;l.color=hexc(c)[:3];o=bpy.data.objects.new('a',l);bpy.context.collection.objects.link(o);o.location=p
    o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();return o
def cam(p,t,lens=50,f=0,fd=None,roll=0):
    c=bpy.data.cameras.new('c');c.lens=lens;o=bpy.data.objects.new('c',c);bpy.context.collection.objects.link(o);o.location=p
    o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler()
    if roll:o.rotation_euler.rotate_axis('Z',math.radians(roll))
    if f:c.dof.use_dof=True;c.dof.aperture_fstop=f;c.dof.focus_distance=fd or (Vector(t)-Vector(p)).length
    bpy.context.scene.camera=o;return o
def frond(p,d,length=22,seed=1,n=34,m=None):
    """palm frond: a curved stem with thin blades, used mostly for its shadow"""
    R=random.Random(seed);m=m or mat('#2f6a3c',.5);v=[];f=[];D=Vector(d).normalized();S=D.cross(Vector((0,0,1)))
    if S.length<.1:S=D.cross(Vector((0,1,0)))
    S.normalize();N=S.cross(D)
    P=lambda t:Vector(p)+D*length*t-N*length*.28*t*t
    for i in range(n):
        t=.12+.86*i/n;L=length*(.42*math.sin(math.pi*(.12+.84*t))**.8)
        for s in(-1,1):
            a=P(t);e=a+S*s*L*.86+D*L*.5-N*L*(.12+.25*R.random())+Vector((R.uniform(-.3,.3),)*3);w=D*length*.011
            mid=(a+e)/2+N*L*.05;k=len(v);v+=[a-w,a+w,mid+w*1.3,e,mid-w*1.3];f.append((k,k+1,k+2,k+3,k+4))
    for i in range(20):
        a,b=P(i/20),P((i+1)/20);k=len(v);v+=[a-S*.12,a+S*.12,b+S*.12,b-S*.12];f.append((k,k+1,k+2,k+3))
    return mesh('fr',[tuple(x) for x in v],f,m)
def go(name,w=1600,h=1000,spp=160,q=1):
    s=bpy.context.scene;s.render.resolution_x=int(w*q);s.render.resolution_y=int(h*q);s.cycles.samples=spp
    s.render.image_settings.file_format='PNG';s.render.filepath=OUT+name+'.png';bpy.ops.render.render(write_still=True);print('DONE',name)
OUT='WORK/bl/out/'
