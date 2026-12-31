# 4. blender -b --factory-startup -P coiffe.py -- <atelier> : cheveux et lunettes, puis casino/models/gens/m030.glb et m031.glb
import bpy,os,sys,math,random,numpy as np
from mathutils import Vector,Matrix
SP=sys.argv[-1]; R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','casino','models','gens',''); TAU=math.tau
sm=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
def mesh(name,v,f,c,mat):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v],[],f); a=me.color_attributes.new('teinte','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.c_[np.array(c,'f').reshape(-1,3),np.ones(len(v),'f')].ravel()); me.color_attributes.active_color=a
    for p in me.polygons: p.use_smooth=True
    me.materials.append(bpy.data.materials.get(mat) or bpy.data.materials.new(mat)); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); return o
def strand(V,F,C,pts,rad,sides,col,groove=0.,flat=1.):
    """mèche effilée le long de points ; rayons impairs plus courts = stries ; col(t, k) -> couleur"""
    b=len(V); n=len(pts); up=None
    for i,p in enumerate(pts):
        d=(pts[min(i+1,n-1)]-pts[max(i-1,0)]).normalized(); up=(up-d*up.dot(d)).normalized() if up else d.orthogonal().normalized(); w=d.cross(up)
        for k in range(sides): a=k*TAU/sides; q=rad(i/(n-1))*(1-groove*(k%2)); V.append(p+up*math.cos(a)*q+w*math.sin(a)*q*flat); C.append(col(i/(n-1),k))
    for i in range(n-1):
        for k in range(sides): a,c=b+i*sides+k,b+i*sides+(k+1)%sides; F.append((a,c,c+sides,a+sides))
def tube(V,F,C,pts,r,col=(1,1,1),n=6,closed=False):
    b=len(V); N=len(pts); up=None
    for i,p in enumerate(pts):
        d=((pts[(i+1)%N]-pts[i-1]) if closed else pts[min(i+1,N-1)]-pts[max(i-1,0)]).normalized(); up=(up-d*up.dot(d)).normalized() if up else d.orthogonal().normalized(); w=d.cross(up)
        for k in range(n): a=k*TAU/n; V.append(p+up*math.cos(a)*r+w*math.sin(a)*r); C.append(col)
    for i in range(N if closed else N-1):
        for k in range(n): F.append((b+i*n+k,b+i*n+(k+1)%n,b+((i+1)%N)*n+(k+1)%n,b+((i+1)%N)*n+k))
def scalp(co,nn,tri,want,num,gap,rng):
    """points répartis sur le crâne, à plus de gap les uns des autres"""
    A=co[tri]; area=np.linalg.norm(np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]),axis=1); mid=A.mean(1); area=area*want(mid,nn[tri].mean(1)); out=[]; P=np.zeros((0,3))
    for t in rng.choice(len(tri),num*14,p=area/area.sum()):
        a,b=rng.random(2); 
        if a+b>1: a,b=1-a,1-b
        L=np.array([1-a-b,a,b]); p=L@co[tri[t]]
        if len(P) and np.linalg.norm(P-p,axis=1).min()<gap: continue
        n=L@nn[tri[t]]; P=np.vstack([P,p]); out.append((Vector(p),Vector(n).normalized()))
        if len(out)>=num: break
    return out
for base,code in (('m016','m030'),('m025','m031')):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=R+'hommes.glb'); rng=np.random.default_rng(5); random.seed(5)
    d=np.load(f'{SP}/{code}.npz'); src=np.load(f'{SP}/{base}.npz'); co,nn,org,w,tri=d['co'],d['n'],d['org'],d['w'],src['tri']; ez=float(d['ez']); arm=next(o for o in bpy.data.objects if o.type=='ARMATURE')
    keep=[]
    for o in list(bpy.data.objects):
        if o.type!='MESH': continue
        if o.name not in (base,base+'_loin'): bpy.data.objects.remove(o); continue
        q=np.empty(len(o.data.vertices)*3,'f'); o.data.vertices.foreach_get('co',q); q=q.reshape(-1,3); mw=np.array(o.matrix_world); g=q@mw[:3,:3].T+mw[:3,3]
        if o.name==base: new,N=co,nn
        else:
            D=((g[:,None]-org[None])**2).sum(-1); k=np.argsort(D,1)[:,:4]; W=1/(np.take_along_axis(D,k,1)+1e-9); W/=W.sum(1,keepdims=True); new=g+((co-org)[k]*W[...,None]).sum(1); N=(nn[k]*W[...,None]).sum(1)
        inv=np.linalg.inv(mw); o.data.vertices.foreach_set('co',(new@inv[:3,:3].T+inv[:3,3]).astype('f').ravel()); o.data.normals_split_custom_set_from_vertices((N@mw[:3,:3]).tolist()); o.data.update(); o.name=o.data.name=code+('_loin' if o.name!=base else ''); keep.append(o)
    H=w>.5; tri=tri[H[tri].all(1)]; bits=[]
    if code=='m030':
        front=ez+.066
        def_=lambda m,n:((m[:,2]>front+.004)|((m[:,1]>-.032)&(m[:,2]>ez+.0))|((m[:,1]>.028)&(m[:,2]>ez-.042)))*(~((np.abs(m[:,0])>.071)&(m[:,2]<ez+.012)&(m[:,1]<.03)))*1.
        V,F,C=[],[],[]
        for p,n in scalp(co,nn,tri,def_,300,.0092,rng):
            low=float(sm(ez+.03,ez-.03,np.array(p.z))) if p.z<ez+.03 else 0; brow=1 if p.y<-.055 and p.z<ez+.1 else 0; L=(.022+random.random()*.012)*(1-.55*low)*(1.12 if brow else 1); R0=(.0085+random.random()*.0045)*(1-.4*low); turns=random.uniform(1.05,1.6); way=random.choice((-1,1)); a0=random.random()*TAU
            ax=(n*(1.0-.35*brow)+Vector((0,-.35*brow+.0,-.28-.75*brow-.3*low))+Vector((random.gauss(0,.26),random.gauss(0,.26),random.gauss(0,.2)))).normalized(); u=ax.orthogonal().normalized(); v=ax.cross(u); pts=[]
            for i in range(15):
                t=i/14; a=a0+way*t*turns*TAU; q=R0*min(1,t*3.2)*(1-.42*t*t); pts.append(p-n*.003+ax*(L*t**.9)+Vector((0,-.85*brow,-1))*(.013*t*t)+Vector((0,-.004*brow,0))+u*(math.cos(a)*q)+v*(math.sin(a)*q))
            tone=random.uniform(.72,1.25); th=random.uniform(.0056,.0082)*(1-.3*low); ph=random.random()
            strand(V,F,C,pts,lambda t:th*(1-.88*t**2.4)*(.55+.45*min(1,t*5)),10,lambda t,k:tuple(c*tone*(.34+.66*min(1,t*1.9))*(1 if k%2==0 else .5) for c in (1.0+.16*t,1.0+.04*t,1.0)),.3,.62)
        bits.append(mesh('cheveux',V,F,C,'cheveux'))
        # monture ronde et fine, aux mesures de la photo
        mm=float(d['mm']); V,F,C=[],[],[]; VV,VF=[],[]; plane=None
        lens=[((70.7-95.8)*mm,(120.3-95.8)*mm)[i] for i in (0,1)]; cz=ez-(96.8-88)*mm; rx,rz=17.6*mm,16.2*mm
        near=co[H&(np.hypot(np.abs(co[:,0])-.037,co[:,2]-cz)<.02)]; yy=near[:,1].min()-.004; wrap=lambda x:yy+ (abs(x)/.06)**2*.006
        for k,cx in enumerate(lens):
            ring=[Vector((cx+math.cos(t)*rx,wrap(cx+math.cos(t)*rx),cz+math.sin(t)*rz)) for t in np.linspace(0,TAU,41)[:-1]]; tube(V,F,C,ring,.00095,closed=True)
            b=len(VV); VV+=ring; VF.append(tuple(range(b,b+40)) if True else ())
            s=-1 if k==0 else 1; e=d['ears']; ex=np.abs(e[:,0]).mean()-.004; hx=cx+s*rx; hz=cz+.0105
            pt=[Vector((cx+s*rx*.93,wrap(hx),hz)),Vector((s*(abs(hx)+.004),wrap(hx)+.001,hz+.002)),Vector((s*(ex-.003),wrap(hx)+.012,hz+.002)),Vector((s*(ex+.001),-.03,hz+.003)),Vector((s*(ex+.001),.012,hz-.001)),Vector((s*ex,.03,hz-.016)),Vector((s*(ex-.002),.036,hz-.03))]
            tube(V,F,C,pt[:3],.0013,(2.6,2.5,2.3)); tube(V,F,C,pt[2:],.00115)
            pad=[Vector((cx-s*rx*.88+s*0,wrap(cx)+.001+j*.004,cz-.004-j*.003)) for j in range(3)]; tube(V,F,C,pad,.0009)
        a,b=lens[0]+rx*.86,lens[1]-rx*.86; tube(V,F,C,[Vector((a+(b-a)*t,yy-.0015*math.sin(t*math.pi),cz+.0085+.0022*math.sin(t*math.pi))) for t in np.linspace(0,1,7)],.001)
        bits.append(mesh('monture',V,F,C,'monture')); bits.append(mesh('verres',VV,VF,[(1,1,1)]*len(VV),'verre'))
    else:
        im=bpy.data.images.load(R+'m031_hd.webp'); px=np.empty(im.size[0]*im.size[1]*4,'f'); im.pixels.foreach_get(px); px=px.reshape(im.size[1],im.size[0],4); T=src['tri']; uv=src['tuv'][H[T].all(1)].mean(1); lum=px[np.clip((uv[:,1]*im.size[1]).astype(int),0,im.size[1]-1),np.clip((uv[:,0]*im.size[0]).astype(int),0,im.size[0]-1),:3].max(1)
        dark=(lum<.3); V,F,C=[],[],[]
        for p,n in scalp(co,nn,tri,lambda m,nq:dark*(m[:,2]>ez-.05)*(~((m[:,1]<-.042)&(m[:,2]<ez+.055)))*(~((np.abs(m[:,0])>.074)&(m[:,2]<ez+.0)))*1.,2200,.0018,rng):
            fw=(Vector((0,-.5,.0)) if p.z>ez+.075 else Vector((0,.45,-.6))); fw=(fw-n*fw.dot(n)); dr=(fw*2.4+n*.42+Vector([random.gauss(0,.22) for _ in range(3)])).normalized(); L=random.uniform(.008,.013); tone=random.uniform(.6,1.35)
            strand(V,F,C,[p-n*.001,p+dr*L*.5+n*.0008,p+dr*L],lambda t:.00085*(1-.85*t),3,lambda t,k:(tone,tone,tone))
        bits.append(mesh('cheveux',V,F,C,'court'))
    hat=bits[0]; bpy.ops.object.select_all(action='DESELECT')
    for b in bits: b.select_set(True)
    bpy.context.view_layer.objects.active=hat; 
    if len(bits)>1: bpy.ops.object.join()
    hat.name=hat.data.name=code+'_coiffe'; print('##',code,'coiffe',sum(len(p.vertices)-2 for p in hat.data.polygons),'triangles'); g=hat.vertex_groups.new(name='Head'); g.add(list(range(len(hat.data.vertices))),1,'REPLACE'); m=hat.modifiers.new('a','ARMATURE'); m.object=arm; hat.parent=arm; hat.matrix_parent_inverse=arm.matrix_world.inverted()
    arm.animation_data_clear(); [bpy.data.actions.remove(a) for a in list(bpy.data.actions)]
    for b in arm.pose.bones: b.matrix_basis=Matrix()
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in (*keep,hat,arm)]
    bpy.ops.export_scene.gltf(filepath=R+code+'.glb',export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_skins=True,export_materials='EXPORT',export_image_format='NONE',export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_draco_mesh_compression_enable=True,export_draco_position_quantization=14,export_draco_normal_quantization=10,export_draco_texcoord_quantization=13,export_draco_color_quantization=8)
