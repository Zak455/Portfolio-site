# one still per colour with the screens switched off, plus a mask and the screen corners
import sys,os,json
sys.argv=[sys.argv[0],'--','1','96'];sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'scenes.py')).read())
from bpy_extras.object_utils import world_to_camera_view as w2c
D['g']=('#ffe6c9','#2b3a4a')
def emis(v):
    for m in bpy.data.materials:
        if not m.node_tree:continue
        ti=[x for x in m.node_tree.nodes if x.type=='TEX_IMAGE']
        if ti:
            b=m.node_tree.nodes['Principled BSDF'];l=b.inputs['Emission Color'].links
            if l:m.node_tree.links.remove(l[0])
            b.inputs['Emission Color'].default_value=(1,1,1,1);b.inputs['Emission Strength'].default_value=v
# KEYS=vk picks colours, so two halves can run side by side; 'v' also writes the mask and corners
for k,(a,b) in D.items():
    if k not in os.environ.get('KEYS','vkzspog'):continue
    random.seed(3);reset();devices(k,a,b,'full-k-d.png','full-k-m.png')
    emis(0);go('off-'+k,1600,1000,96,1.5)
    if k=='v':
        emis(1);go('on',1600,1000,48,1.5)
        s=bpy.context.scene;bpy.context.view_layer.update();out={}
        for o in bpy.data.objects:
            if o.type!='MESH':continue
            ms=[m for m in o.data.materials if m and m.node_tree and any(x.type=='TEX_IMAGE' for x in m.node_tree.nodes)]
            if not ms:continue
            big=o.name!='phone-screen';x,z=SW_/2,SH_/2;y=o.data.vertices[0].co.y
            c=[(-14.4,9,0),(14.4,9,0),(14.4,-9,0),(-14.4,-9,0)] if big else [(-x,y,z),(x,y,z),(x,y,-z),(-x,y,-z)]
            q=[w2c(s,s.camera,o.matrix_world@Vector(p)) for p in c];out['d' if big else 'm']=[(p.x,1-p.y) for p in q]
        json.dump(out,open(OUT+'quad.json','w'));print(out)
